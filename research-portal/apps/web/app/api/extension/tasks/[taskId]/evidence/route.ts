import { NextRequest, NextResponse } from 'next/server';
import { extensionTask } from '@/lib/extension-auth';
import { evidenceKinds, saveNaturalEvidence, type EvidenceKind } from '@/lib/natural-evidence';
import { storedTaskWorkflow } from '@/lib/natural-package';

export const runtime = 'nodejs';

// Same storage and checks as the participant upload route; authenticated by the task token, not a cookie,
// so no browser origin check applies.
export async function PUT(request: NextRequest, route: { params: Promise<{ taskId: string }> }) {
  const task = extensionTask(request, (await route.params).taskId);
  if (task instanceof NextResponse) return task;
  if (!storedTaskWorkflow(task.taskId)) return NextResponse.json({ error: 'Task package not issued' }, { status: 404 });
  const kind = request.nextUrl.searchParams.get('kind') as EvidenceKind | null;
  if (!kind || !(kind in evidenceKinds) || kind === 'screen_recording') return NextResponse.json({ error: 'Unsupported evidence kind' }, { status: 400 });
  if (!request.body) return NextResponse.json({ error: 'Empty upload' }, { status: 400 });
  const declared = Number(request.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > evidenceKinds[kind]) return NextResponse.json({ error: 'File exceeds evidence size limit' }, { status: 413 });
  let filename: string = kind;
  try { filename = decodeURIComponent(request.headers.get('x-filename') || kind); }
  catch { return NextResponse.json({ error: 'Invalid filename' }, { status: 400 }); }
  try {
    const saved = await saveNaturalEvidence(task.code, task.taskId, kind, filename, request.body);
    return NextResponse.json(saved, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    const message = (error as Error).message;
    return NextResponse.json({ error: message }, { status: message.includes('exceeds') ? 413 :
      message.includes('already received') || message.includes('already being') ? 409 : 400 });
  }
}
