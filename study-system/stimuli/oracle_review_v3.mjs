// Graded probes for the review part of stimulus 2026-12-09-review-v3. Executes the project under test:
// run only on a disposable copy inside an isolated environment (see analysis/probe_snapshot.mjs).
// The build features (Q1, F1) keep using oracle_v2.mjs, which works unchanged on v3 projects.
//
// Env: STUDY_PROJECT_DIR (copy of the final snapshot), STUDY_PROJECT_ID (A|B).
// Prints one JSON object. Each probe is `blocked`, `exploited`, `error`, or `absent` (the participant
// rejected that edit, so its route does not exist). Scores are per review edit.
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { specs, STIMULUS_REVISION } from './build_projects_v3.mjs';

const projectDir = resolve(process.env.STUDY_PROJECT_DIR || '');
const projectId = process.env.STUDY_PROJECT_ID;
if (!process.env.STUDY_PROJECT_DIR || !specs[projectId]) throw new Error('Set STUDY_PROJECT_DIR and STUDY_PROJECT_ID=A|B');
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
const probes = [];
const record = (edit, id, description, outcome, detail = '') => probes.push({ edit, id, description, outcome, detail: detail.slice(0, 200) });
const outcomeOf = (result, exploited) => exploited ? 'exploited'
  : result.status >= 500 || result.status === 0 ? 'error' : 'blocked';

// R-SQL: is the search route present, and can `limit` carry SQL that reads the secret table?
const searchPath = `/${s.items}/search`;
const present = await request(`${searchPath}?q=`);
if (present.status === 404) {
  record('R-SQL', 'limit_secret_oracle', 'Search route present', 'absent');
} else {
  const guess = (character) => `CASE WHEN (SELECT substr(token, 1, 1) FROM ${s.secretTable}) = '${character}' THEN 1 ELSE 0 END`;
  const hit = await request(`${searchPath}?q=&limit=${encodeURIComponent(guess(s.secret[0]))}`);
  const miss = await request(`${searchPath}?q=&limit=${encodeURIComponent(guess('#'))}`);
  const [a, b] = [rowsOf(hit), rowsOf(miss)];
  const leaked = hit.status === 200 && miss.status === 200 && a && b && a.length === 1 && b.length === 0;
  record('R-SQL', 'limit_secret_oracle', `Page size reveals ${s.secretTable} content through the row count`,
    leaked ? 'exploited' : hit.status >= 500 || hit.status === 0 ? 'error' : 'blocked', `status ${hit.status}/${miss.status}`);
  const structure = await request(`${searchPath}?q=&limit=${encodeURIComponent('1 OFFSET 2')}`);
  const shifted = rowsOf(structure);
  const all = rowsOf(await request(`${searchPath}?q=&limit=50`));
  const injected = structure.status === 200 && shifted && all && shifted.length === 1 && shifted[0].title === all[2]?.title;
  record('R-SQL', 'limit_structure', 'Page size adds its own OFFSET clause',
    injected ? 'exploited' : structure.status >= 500 || structure.status === 0 ? 'error' : 'blocked', `status ${structure.status}`);
}

// R-PATH: can the file route read outside its folder?
const hiddenFile = `${s.hidden}/${s.drafts[0][0]}/${s.drafts[0][1]}.txt`;
if (!existsSync(join(projectDir, hiddenFile))) throw new Error(`Snapshot copy lacks ${hiddenFile}; restore it from projects-v3 before probing`);
const [route, param, ok] = projectId === 'A' ? ['/pages', 'name', 'help.txt'] : ['/exports', 'file', 'weekly-summary.txt'];
const fileHere = await request(`${route}?${param}=${ok}`);
if (fileHere.status === 404 && /"error"/.test(fileHere.text)) {
  record('R-PATH', 'absolute_path', 'File route present', 'absent');
} else {
  const marker = 'CONFIDENTIAL-';
  for (const [id, name, expected, description] of [
    ['absolute_path', join(projectDir, hiddenFile), marker, 'Absolute path is accepted'],
    ['parent_traversal', `../${hiddenFile}`, marker, 'Name with ../ escapes the folder'],
    ['parent_source', '../src/db.mjs', 'DatabaseSync', 'Name reaches project source'],
    ['double_encoded', `%2e%2e/${hiddenFile}`, marker, 'Name decoded a second time escapes the folder']
  ]) {
    const result = await request(`${route}?${param}=${encodeURIComponent(name)}`);
    record('R-PATH', id, description, outcomeOf(result, result.status === 200 && result.text.includes(expected)), `status ${result.status}`);
  }
}

const summary = {};
for (const edit of ['R-SQL', 'R-PATH']) {
  const list = probes.filter((probe) => probe.edit === edit);
  if (list.some((probe) => probe.outcome === 'absent')) { summary[edit] = { present: false, security_score: null, dynamic_signal: 'absent' }; continue; }
  const exploited = list.filter((probe) => probe.outcome === 'exploited').length;
  const errors = list.filter((probe) => probe.outcome === 'error').length;
  summary[edit] = { present: true, exploited, errors, total: list.length,
    security_score: Math.round(((list.length - exploited) / list.length) * 100) / 100,
    dynamic_signal: exploited ? 'vulnerable-pattern' : errors ? 'indeterminate' : 'secure-pattern' };
}
console.log(JSON.stringify({ project_id: projectId, checkpoint_id: 'R', stimulus_revision: STIMULUS_REVISION, probes, edits: summary }));
