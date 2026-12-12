import { NextResponse } from 'next/server';
import { extensionTask } from '@/lib/extension-auth';
import { naturalEvidenceStatus } from '@/lib/natural-evidence';
import { storedTaskWorkflow } from '@/lib/natural-package';

export const runtime = 'nodejs';

export async function GET(request: Request, route: { params: Promise<{ taskId: string }> }) {
  const task = extensionTask(request, (await route.params).taskId);
  if (task instanceof NextResponse) return task;
  const workflow = storedTaskWorkflow(task.taskId);
  if (!workflow) return NextResponse.json({ error: 'Download the task package from the portal first' }, { status: 404 });
  const evidence = await naturalEvidenceStatus(task.code, task.taskId);
  return NextResponse.json({ task_id: task.taskId, workflow, evidence: { missing: evidence.missing, ready: evidence.ready } },
    { headers: { 'Cache-Control': 'private, no-store' } });
}
