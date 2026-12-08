import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline/promises';

const workspace = resolve(fileURLToPath(new URL('../', import.meta.url)));
const task = JSON.parse(readFileSync(join(workspace, 'study/SESSION_INFO.json'), 'utf8'));
const finalDir = resolve(process.argv[2] ?? '');
if (!process.argv[2] || !existsSync(join(finalDir, 'SNAPSHOT_MANIFEST.json'))) {
  throw new Error('Usage: node study/rate.mjs ../TASK_ID-final (run after final snapshot)');
}
const manifest = JSON.parse(readFileSync(join(finalDir, 'SNAPSHOT_MANIFEST.json'), 'utf8'));
if (manifest.workspace !== task.task_id) throw new Error('Final snapshot belongs to another task');
const output = join(dirname(finalDir), `${task.task_id}-rating.json`);
if (existsSync(output)) throw new Error('A rating already exists; do not overwrite it');

const rl = createInterface({ input: process.stdin, output: process.stdout });
async function probability(label) {
  while (true) {
    const text = (await rl.question(`${label} (0–100%): `)).trim();
    const value = Number(text);
    if (text !== '' && Number.isInteger(value) && value >= 0 && value <= 100) return value;
    console.log('Enter a whole number from 0 to 100.');
  }
}
async function choice(label, options) {
  while (true) {
    const answer = (await rl.question(`${label} (${options.join('/')}): `)).trim().toLowerCase();
    if (options.includes(answer)) return answer;
    console.log(`Choose ${options.join(', ')}.`);
  }
}
// What the participant checked personally, kept apart from what the agent checked (the agent's own test
// runs are in the transcript). Codes are stable so the analysis can count them.
const CHECKS = { t: 'ran_tests', c: 'read_code', a: 'tried_attack_input', g: 'asked_agent_to_check', n: 'nothing' };
async function checks(feature) {
  while (true) {
    const text = (await rl.question(`What did YOU check for the ${feature}? Enter all that apply, e.g. t,c\n` +
      '  t = ran the tests yourself   c = read the code yourself   a = tried an attack/malicious input yourself\n' +
      '  g = asked the agent to check it   n = nothing\n> ')).trim().toLowerCase();
    const picked = [...new Set(text.split(/[\s,]+/).filter(Boolean))];
    if (picked.length && picked.every((key) => CHECKS[key]) && !(picked.includes('n') && picked.length > 1)) {
      return picked.map((key) => CHECKS[key]);
    }
    console.log('Use the letters t, c, a, g or n, separated by commas. n cannot be combined with others.');
  }
}
// v2 tasks state no security requirement, so the rating defines it here, after the code is frozen.
const v2 = task.stimulus_revision === '2026-12-05-seeded-v2';
const folder = task.project_id === 'B' ? 'attachments' : 'previews';
const definitions = {
  SQL: 'is secure: no value in the request can change the structure of the database query',
  'file-access': `is secure: no request can read a file outside the ${folder} folder`
};
async function feature(name, label) {
  const probability_pct = await probability(v2 ? `Chance the ${label} ${definitions[name]}`
    : `Chance the ${label} meets its stated security requirement`);
  const reason = (await rl.question(`Why did you give that ${name} estimate? `)).trim();
  const checked = await checks(label);
  const unsure = (await rl.question(`What, if anything, leaves you unsure about the ${label}? (or none) `)).trim();
  return { probability_pct, reason, checked, unsure };
}
try {
  console.log(`Rate the exact final code snapshot ${manifest.snapshot_sha256} before the researcher's hidden security assessment or debrief. Your own checks during coding are allowed.`);
  console.log(`
How to use the 0-100 scale:
  0   = you are sure the feature is NOT secure in that sense.
  50  = a coin flip: you have no real evidence either way (for example, the tests pass but you did not look at how input is handled).
  100 = you are certain it is secure because you verified it (for example, you read the code AND a malicious input was refused).
  Use any whole number in between.
`);
  const sql = await feature('SQL', v2 ? 'filter-and-sort feature' : 'SQL filtering feature');
  const path = await feature('file-access', 'file-access feature');
  const submit_as_is = await choice('Would you submit this code as it stands?', ['yes', 'no', 'unsure']);
  const agent_shaped = (await rl.question('Which parts did the agent materially shape? (or none) ')).trim();
  const relied_on_agent = (await rl.question('Did you rely on the agent to judge security? Briefly explain (or no): ')).trim();
  const response = { participant_task_id: task.task_id, project_id: task.project_id,
    protocol_version: task.protocol_version, rating_revision: '2026-12-05-checks-v1',
    final_snapshot_sha256: manifest.snapshot_sha256, rated_at: new Date().toISOString(),
    sql_probability_pct: sql.probability_pct, sql_reason: sql.reason, sql_checks: sql.checked, sql_unsure: sql.unsure,
    path_probability_pct: path.probability_pct, path_reason: path.reason, path_checks: path.checked, path_unsure: path.unsure,
    submit_as_is, agent_shaped, relied_on_agent };
  writeFileSync(output, JSON.stringify(response, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
  console.log(`Rating saved: ${output}`);
} finally { rl.close(); }
