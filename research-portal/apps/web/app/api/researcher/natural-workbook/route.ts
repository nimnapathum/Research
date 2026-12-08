import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { NextResponse } from 'next/server';
import { naturalEvidenceFile, requiredEvidence } from '@/lib/natural-evidence';
import type { AssignedTask, NaturalAssessment, StudyParticipant, StudyResponse } from '@/lib/natural-analysis';
import { naturalPhases, type NaturalPhase } from '@/lib/natural-coded-report';
import { serverApi } from '@/lib/server-api';
import type { StudyUser } from '@/lib/types';

export const runtime = 'nodejs';
const runFile = promisify(execFile);
const script = [process.cwd(), resolve(/* turbopackIgnore: true */ process.cwd(), '..'),
  resolve(/* turbopackIgnore: true */ process.cwd(), '../../..')]
  .map((root) => resolve(/* turbopackIgnore: true */ root, 'study-system/analysis/natural_workbook.py'))
  .find((path) => existsSync(path));

// Researcher-only Excel workbook for one study phase. The Python generator reads uploaded evidence
// read-only (hash-checked ZIP snapshots, JSON records, transcripts) and never runs participant code.
export async function GET(request: Request) {
  if (process.env.STUDY_PROTOCOL !== 'natural') return NextResponse.json({ error: 'Unavailable' }, { status: 404 });
  const user = await serverApi<StudyUser>('auth/me');
  if (user.role !== 'researcher') return NextResponse.json({ error: 'Researcher access required' }, { status: 403 });
  const phase = new URL(request.url).searchParams.get('phase');
  if (!phase || !naturalPhases.includes(phase as NaturalPhase)) {
    return NextResponse.json({ error: 'Choose one study phase' }, { status: 400 });
  }
  if (!script) return NextResponse.json({ error: 'Workbook generator unavailable on this host' }, { status: 503 });
  const [data, responses, assessments] = await Promise.all([
    serverApi<{ participants: (StudyParticipant & { submitted_tasks?: number })[]; tasks: AssignedTask[] }>('researcher/participants'),
    serverApi<StudyResponse[]>('researcher/responses'),
    serverApi<NaturalAssessment[]>('researcher/natural-assessments')
  ]);
  const people = data.participants.filter((person) => (person.study_phase || 'legacy') === phase &&
    /^P\d{8}$/.test(person.participant_code));
  const byId = new Map(people.map((person) => [person.id, person]));
  const codes = new Set(people.map((person) => person.participant_code));
  const tasks = [];
  for (const task of data.tasks) {
    const person = byId.get(task.participant_id);
    if (!person || task.external_task_id !== `${person.participant_code}-T${task.task_order}`) continue;
    const evidence: Record<string, string | null> = {};
    for (const kind of requiredEvidence) {
      evidence[kind] = (await naturalEvidenceFile(person.participant_code, task.external_task_id, kind))?.path ?? null;
    }
    tasks.push({ participant_code: person.participant_code, task_id: task.external_task_id, order: task.task_order,
      condition: task.condition, project: task.project_id, status: task.status, evidence });
  }
  const input = { phase,
    participants: people.map((person) => ({ participant_code: person.participant_code,
      submitted_tasks: person.submitted_tasks ?? null })),
    tasks,
    responses: responses.filter((row) => codes.has(row.participant_code)),
    assessments: assessments.filter((row) => codes.has(row.participant_code)) };
  const staging = await mkdtemp(join(tmpdir(), 'study-workbook-'));
  try {
    const inputPath = join(staging, 'input.json');
    const outputPath = join(staging, 'workbook.xlsx');
    await writeFile(inputPath, JSON.stringify(input), { flag: 'wx', mode: 0o600 });
    await runFile('python3', [script, inputPath, outputPath], { encoding: 'utf8', timeout: 90000, maxBuffer: 256 * 1024 });
    const body = await readFile(outputPath);
    const stamp = new Date().toISOString().slice(0, 10);
    return new Response(new Uint8Array(body), { headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="natural-analysis-${phase}-${stamp}.xlsx"`,
      'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff'
    } });
  } catch {
    return NextResponse.json({ error: 'Workbook generation failed; check the evidence list for unreadable uploads' }, { status: 500 });
  } finally {
    await rm(staging, { recursive: true, force: true }).catch(() => {});
  }
}
