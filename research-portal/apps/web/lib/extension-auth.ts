import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';

// The Study Companion extension has no browser session. Each issued package carries an HMAC of its task
// ID (study/STUDY_CONNECTION.json, written by natural_kit.mjs with STUDY_EXTENSION_SECRET). The token
// only allows uploads and reads for that one task; the evidence store keeps the first copy of each file.
export function extensionTask(request: Request, taskId: string): { code: string; taskId: string } | NextResponse {
  const secret = process.env.STUDY_EXTENSION_SECRET;
  if (process.env.STUDY_PROTOCOL !== 'natural' || !secret) return NextResponse.json({ error: 'Extension uploads are disabled' }, { status: 404 });
  if (!/^P\d{8}-T[12]$/.test(taskId)) return NextResponse.json({ error: 'Task not found' }, { status: 404 });
  const supplied = Buffer.from((request.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''));
  const expected = Buffer.from(createHmac('sha256', secret).update(`study-extension:${taskId}`).digest('base64url'));
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    return NextResponse.json({ error: 'Invalid task connection token' }, { status: 401 });
  }
  return { code: taskId.replace(/-T[12]$/, ''), taskId };
}
