// Checks the Study Companion routes against a production build: token auth, issued-package gate, the
// work instruction, review evidence storage and the VSIX download. Usage: npm run test:extension-api
// (after npm run build). Uses temporary package and evidence folders.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash, createHmac } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const portal = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(portal, '..');
const temp = mkdtempSync(join(tmpdir(), 'extension-api-'));
const packages = join(temp, 'packages'); const evidence = join(temp, 'evidence');
mkdirSync(packages);
const secret = 'test-secret';
const taskId = 'P00000042-T1';
const token = createHmac('sha256', secret).update(`study-extension:${taskId}`).digest('base64url');
const api = createServer((request, response) => {
  response.writeHead(request.headers.authorization === 'Bearer participant' ? 200 : 401, { 'content-type': 'application/json' });
  response.end(JSON.stringify({ id: 'test', email: 'test@example.invalid', role: 'participant' }));
});
await new Promise((done) => api.listen(0, '127.0.0.1', done));
const webPort = 32000 + Math.floor(Math.random() * 10000);
const web = spawn(process.execPath, ['../../node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', String(webPort)], {
  cwd: resolve(portal, 'apps/web'), stdio: 'ignore',
  env: { ...process.env, NODE_ENV: 'production', STUDY_PROTOCOL: 'natural', STUDY_STIMULUS: 'v3', STUDY_EXTENSION_SECRET: secret,
    STUDY_PACKAGE_ROOT: packages, STUDY_EVIDENCE_ROOT: evidence, RESEARCH_DOCS_ROOT: root, API_INTERNAL_URL: `http://127.0.0.1:${api.address().port}` }
});
const base = `http://127.0.0.1:${webPort}`;
const call = (path, { auth = token, method = 'GET', body, headers = {} } = {}) => fetch(`${base}${path}`, { method, body,
  headers: { ...(auth ? { authorization: `Bearer ${auth}` } : {}), ...headers } });
try {
  for (let attempt = 0; ; attempt += 1) {
    if (web.exitCode !== null) throw new Error('Next.js stopped before becoming ready');
    try { if ((await fetch(`${base}/login`)).ok) break; } catch {}
    if (attempt > 60) throw new Error('Next.js did not become ready');
    await delay(250);
  }
  const taskPath = `/api/extension/tasks/${taskId}`;
  assert.equal((await call(taskPath, { auth: null })).status, 401, 'no token');
  assert.equal((await call(taskPath, { auth: 'x'.repeat(43) })).status, 401, 'wrong token');
  assert.equal((await call(`/api/extension/tasks/P00000042-T2`)).status, 401, 'token is bound to one task');
  assert.equal((await call('/api/extension/tasks/..%2Fetc')).status, 404, 'malformed task id');
  assert.equal((await call(taskPath)).status, 404, 'package not issued yet');
  writeFileSync(join(packages, `${taskId}.json`), JSON.stringify({ taskId, orientation: '# Work orientation\n\nWork in explore-first mode.\n' }));
  const task = await call(taskPath);
  assert.equal(task.status, 200);
  const body = await task.json();
  assert.match(body.workflow, /explore-first/);
  assert.ok(body.evidence.missing.includes('review_json'), 'v3 tasks require the review files');
  const upload = (kind, data) => call(`${taskPath}/evidence?kind=${kind}`, { method: 'PUT', body: data, headers: { 'x-filename': encodeURIComponent(`${kind}.json`) } });
  assert.equal((await upload('screen_recording', 'x')).status, 400);
  assert.equal((await upload('review_json', JSON.stringify({ participant_task_id: 'P00000042-T2', edits: [] }))).status, 400, 'review for another task');
  const review = JSON.stringify({ participant_task_id: taskId, edits: [{ id: 'R-SQL', decision: 'reject' }], review_snapshot_sha256: `sha256:${'a'.repeat(64)}` });
  const first = await upload('review_json', review);
  assert.equal(first.status, 200, await first.clone().text());
  assert.equal((await first.json()).sha256, createHash('sha256').update(review).digest('hex'));
  assert.equal((await upload('review_json', review)).status, 200, 'same bytes again return the receipt');
  assert.equal((await upload('review_json', review.replace('reject', 'accept'))).status, 409, 'different bytes are refused');
  assert.equal((await upload('extension_events', '{"type":"activated"}\n')).status, 200);
  assert.equal((await upload('review_zip', 'not a zip')).status, 400);
  assert.equal((await fetch(`${base}/api/participant/extension`)).status, 401, 'VSIX needs a portal session');
  const vsix = await fetch(`${base}/api/participant/extension`, { headers: { cookie: 'study_sid=participant' } });
  assert.equal(vsix.status, 200);
  const bytes = Buffer.from(await vsix.arrayBuffer());
  assert.equal(bytes.subarray(0, 4).toString('hex'), '504b0304');
  assert.ok(bytes.includes(Buffer.from('extension/package.json')));
  assert.ok(!bytes.includes(Buffer.from('"vulnerable"')), 'VSIX does not reveal the planted edit');
  console.log('Extension API checks passed.');
} finally {
  web.kill(); api.close(); rmSync(temp, { recursive: true, force: true });
}
