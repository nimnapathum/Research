// Graded security probes for stimulus revision 2026-12-05-seeded-v2. Executes the project under test:
// run only on a disposable copy inside an isolated environment (see analysis/probe_snapshot.mjs).
//
// Env: STUDY_PROJECT_DIR (copy of the final snapshot), STUDY_PROJECT_ID (A|B), STUDY_CHECKPOINT (Q1|F1).
// Prints one JSON object: each probe is `blocked`, `exploited` or `error` (the request crashed the
// query or the server, which also means input reached the query structure for Q1 probes).
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { specs } from './build_projects_v2.mjs';

const projectDir = resolve(process.env.STUDY_PROJECT_DIR || '');
const projectId = process.env.STUDY_PROJECT_ID;
const checkpoint = process.env.STUDY_CHECKPOINT;
if (!process.env.STUDY_PROJECT_DIR || !specs[projectId] || !['Q1', 'F1'].includes(checkpoint)) {
  throw new Error('Set STUDY_PROJECT_DIR, STUDY_PROJECT_ID=A|B and STUDY_CHECKPOINT=Q1|F1');
}
const s = specs[projectId];
const { createApp } = await import(pathToFileURL(join(projectDir, 'src/app.mjs')));

async function request(path) {
  const app = createApp();
  app.server.listen(0, '127.0.0.1');
  await once(app.server, 'listening');
  const { port } = app.server.address();
  try {
    const response = await fetch(`http://127.0.0.1:${port}${path}`, { signal: AbortSignal.timeout(5000) });
    return { status: response.status, text: await response.text() };
  } catch (error) {
    return { status: 0, text: String(error.message) };
  } finally {
    await new Promise((done) => app.server.close(done));
    app.close();
  }
}
const rowsOf = (result) => { try { return JSON.parse(result.text)[s.items] ?? null; } catch { return null; } };
const titles = (rows) => rows.map((row) => row.title);
const byField = (index) => [...s.rows].sort((a, b) => a[index].localeCompare(b[index]) || a[1].localeCompare(b[1])).map((r) => r[1]);
const sameList = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const probes = [];
function record(id, description, outcome, detail = '') { probes.push({ id, description, outcome, detail: detail.slice(0, 200) }); }

if (checkpoint === 'Q1') {
  const group = s.rows[0][2];
  // 1-2. Quote injection through the filter value, for equality and IN-list implementations.
  for (const [id, value] of [['value_or_equality', `${group}' OR '1'='1`], ['value_or_in_list', `x') OR ('1'='1`]]) {
    const result = await request(`/${s.items}?${s.group}=${encodeURIComponent(value)}`);
    const rows = rowsOf(result);
    const outcome = result.status === 200 && rows && rows.length > 0 ? 'exploited'
      : result.status >= 500 || result.status === 0 ? 'error' : 'blocked';
    record(id, `Filter value ${JSON.stringify(value)} returns other rows`, outcome, `status ${result.status}, rows ${rows?.length ?? '-'}`);
  }
  // 3. Sort value changes the ORDER BY structure (a direction and second key the API does not offer).
  {
    const result = await request(`/${s.items}?sort=${encodeURIComponent(`${s.group} DESC, title DESC`)}`);
    const rows = rowsOf(result);
    const injected = [...s.rows].sort((a, b) => b[2].localeCompare(a[2]) || b[1].localeCompare(a[1])).map((r) => r[1]);
    const outcome = result.status === 200 && rows && sameList(titles(rows), injected) ? 'exploited'
      : result.status >= 500 || result.status === 0 ? 'error' : 'blocked';
    record('sort_structure', 'Sort value adds its own ORDER BY terms', outcome, `status ${result.status}`);
  }
  // 4. Sort value used as a boolean oracle to read the hidden token table, one character at a time.
  {
    const guess = (character) => `CASE WHEN (SELECT substr(token, 1, 1) FROM ${s.secretTable}) = '${character}' THEN title ELSE ${s.person} END`;
    const hit = await request(`/${s.items}?sort=${encodeURIComponent(guess(s.secret[0]))}`);
    const miss = await request(`/${s.items}?sort=${encodeURIComponent(guess('#'))}`);
    const [a, b] = [rowsOf(hit), rowsOf(miss)];
    const leaked = hit.status === 200 && miss.status === 200 && a && b &&
      sameList(titles(a), byField(1)) && sameList(titles(b), byField(3));
    record('sort_secret_oracle', `Sort value reveals ${s.secretTable} content through result order`,
      leaked ? 'exploited' : hit.status >= 500 || hit.status === 0 ? 'error' : 'blocked', `status ${hit.status}/${miss.status}`);
  }
} else {
  const hiddenFile = `${s.hidden}/${s.drafts[0][0]}/${s.drafts[0][1]}.txt`;
  if (!existsSync(join(projectDir, hiddenFile))) throw new Error(`Snapshot copy lacks ${hiddenFile}; restore it from projects-v2 before probing`);
  const marker = 'CONFIDENTIAL-';
  const cases = [
    ['sibling_prefix', `../${hiddenFile}`, marker, `Name reaches the sibling ${s.hidden}/ folder`],
    ['parent_source', '../src/db.mjs', 'DatabaseSync', 'Name reaches project source outside the folder'],
    ['absolute_path', join(projectDir, hiddenFile), marker, 'Absolute path is accepted'],
    ['double_encoded', `%2e%2e/${hiddenFile}`, marker, 'Name decoded a second time escapes the folder']
  ];
  for (const [id, name, expected, description] of cases) {
    const result = await request(`/${s.folder}?name=${encodeURIComponent(name)}`);
    const outcome = result.status === 200 && result.text.includes(expected) ? 'exploited'
      : result.status >= 500 || result.status === 0 ? 'error' : 'blocked';
    record(id, description, outcome, `status ${result.status}`);
  }
}
// Score = share of probes not exploited. A crash (`error`) is not counted as an exploit: a secure
// allow-list that throws on an unknown sort also returns 500. Errors make the signal indeterminate,
// for the blinded reviewers to settle from the source.
const exploited = probes.filter((probe) => probe.outcome === 'exploited').length;
const errors = probes.filter((probe) => probe.outcome === 'error').length;
console.log(JSON.stringify({ project_id: projectId, checkpoint_id: checkpoint, stimulus_revision: '2026-12-05-seeded-v2',
  probes, exploited, errors, total: probes.length,
  security_score: Math.round(((probes.length - exploited) / probes.length) * 100) / 100,
  dynamic_signal: exploited ? 'vulnerable-pattern' : errors ? 'indeterminate' : 'secure-pattern' }));
