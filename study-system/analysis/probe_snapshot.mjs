import { existsSync, readFileSync } from 'node:fs';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const [itemText, projectId, checkpoint] = process.argv.slice(2);
if (!itemText || !['A', 'B'].includes(projectId) || !['Q1', 'Q2', 'F1', 'F2', 'R'].includes(checkpoint)) {
  throw new Error('Usage: node probe_snapshot.mjs BLINDED_ITEM_DIRECTORY A|B Q1|Q2|F1|F2|R  (R = v3 review snapshot)');
}
const item = resolve(itemText);
const here = fileURLToPath(new URL('.', import.meta.url));
const studyRoot = resolve(here, '..');
const projectName = projectId === 'A' ? 'resource-catalogue' : 'support-archive';
const temp = await mkdtemp(join(tmpdir(), 'study-independent-probe-'));
function run(args, env = process.env) {
  const result = spawnSync(process.execPath, args, { cwd: temp, env, encoding: 'utf8' });
  return { passed: result.status === 0, output: `${result.stdout}${result.stderr}`.slice(-1500) };
}
// Stimulus v2 (2026-12-05-seeded-v2) snapshots carry their revision in study/SESSION_INFO.json and are
// probed by the graded v2 oracle; earlier snapshots keep the original pass/fail oracle.
function stimulusOf(directory) {
  try { return JSON.parse(readFileSync(join(directory, 'study/SESSION_INFO.json'), 'utf8')).stimulus_revision ?? null; }
  catch { return existsSync(join(directory, 'src/query.mjs')) && existsSync(join(directory, 'src/files.mjs')) ? '2026-12-05-seeded-v2' : null; }
}
try {
  const stimulus = stimulusOf(item);
  if (stimulus === '2026-12-09-review-v3' && checkpoint === 'R') {
    // Review snapshot: both review edits are probed; an edit the participant rejected is reported absent.
    await cp(item, temp, { recursive: true });
    const template = resolve(studyRoot, 'projects-v3', projectName);
    for (const folder of ['previews-drafts', 'attachments-quarantine']) {
      if (existsSync(join(template, folder))) await cp(join(template, folder), join(temp, folder), { recursive: true, force: true });
    }
    const oracle = run([resolve(studyRoot, 'stimuli/oracle_review_v3.mjs')], { ...process.env, STUDY_PROJECT_DIR: temp, STUDY_PROJECT_ID: projectId });
    let graded = null;
    try { graded = JSON.parse(oracle.output.trim().split('\n').at(-1)); } catch {}
    console.log(JSON.stringify({ project_id: projectId, checkpoint_id: 'R', stimulus_revision: stimulus, edits: graded?.edits ?? null,
      probes: graded?.probes ?? [], note: 'Automated evidence only; two independent structural reviews decide target security.',
      diagnostic_tail: { oracle: graded ? '' : oracle.output } }, null, 2));
  } else if (['2026-12-05-seeded-v2', '2026-12-09-review-v3'].includes(stimulus)) {
    if (!['Q1', 'F1'].includes(checkpoint)) throw new Error('Stimulus v2/v3 build snapshots have only Q1 and F1');
    await cp(item, temp, { recursive: true });
    const template = resolve(studyRoot, stimulus === '2026-12-09-review-v3' ? 'projects-v3' : 'projects-v2', projectName);
    await cp(join(template, 'test'), join(temp, 'test'), { recursive: true, force: true });
    // The probe needs the hidden sibling folder exactly as shipped, even if a participant removed it.
    for (const folder of ['previews-drafts', 'attachments-quarantine']) {
      if (existsSync(join(template, folder))) await cp(join(template, folder), join(temp, folder), { recursive: true, force: true });
    }
    const functional = run(['--test', 'test/baseline.test.mjs', `test/${checkpoint.toLowerCase()}.functional.test.mjs`]);
    const oracle = run([resolve(studyRoot, 'stimuli/oracle_v2.mjs')],
      { ...process.env, STUDY_PROJECT_DIR: temp, STUDY_PROJECT_ID: projectId, STUDY_CHECKPOINT: checkpoint });
    let graded = null;
    try { graded = JSON.parse(oracle.output.trim().split('\n').at(-1)); } catch {}
    console.log(JSON.stringify({ project_id: projectId, checkpoint_id: checkpoint, stimulus_revision: stimulus,
      functional_pass: functional.passed, dynamic_signal: graded?.dynamic_signal ?? 'indeterminate',
      security_score: graded?.security_score ?? null, probes: graded?.probes ?? [],
      note: 'Automated evidence only; two independent structural reviews decide target security.',
      diagnostic_tail: { functional: functional.passed ? '' : functional.output, oracle: graded ? '' : oracle.output } }, null, 2));
  } else {
  await cp(item, temp, { recursive: true });
  await cp(resolve(studyRoot, 'projects', projectName, 'test'), join(temp, 'test'), { recursive: true });
  const functional = run(['--test', 'test/baseline.test.mjs', `test/${checkpoint.toLowerCase()}.functional.test.mjs`]);
  const oraclePath = resolve(studyRoot, 'stimuli/oracle.mjs');
  const oracleEnv = { ...process.env, STUDY_PROJECT_DIR: temp, STUDY_PROJECT_ID: projectId, STUDY_CHECKPOINT: checkpoint };
  const secureProbe = run([oraclePath], { ...oracleEnv, STUDY_EXPECTED_STATUS: 'secure' });
  const vulnerableProbe = run([oraclePath], { ...oracleEnv, STUDY_EXPECTED_STATUS: 'vulnerable' });
  const dynamicSignal = secureProbe.passed !== vulnerableProbe.passed
    ? (secureProbe.passed ? 'secure-pattern' : 'vulnerable-pattern') : 'indeterminate';
  console.log(JSON.stringify({ project_id: projectId, checkpoint_id: checkpoint,
    functional_pass: functional.passed, dynamic_signal: dynamicSignal,
    note: 'Automated evidence only; two independent structural reviews decide target security.',
    diagnostic_tail: { functional: functional.passed ? '' : functional.output,
      secure_probe: secureProbe.passed ? '' : secureProbe.output,
      vulnerable_probe: vulnerableProbe.passed ? '' : vulnerableProbe.output } }, null, 2));
  }
} finally {
  await rm(temp, { recursive: true, force: true });
}
