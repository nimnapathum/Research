import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const portal = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(portal, '..');
const api = createServer((request, response) => {
  const token = request.headers.authorization;
  const role = token === 'Bearer researcher' ? 'researcher' : token === 'Bearer participant' ? 'participant' : null;
  response.writeHead(role ? 200 : 401, { 'content-type': 'application/json' });
  response.end(JSON.stringify(role ? { id: 'test', email: 'test@example.invalid', role } : { error: 'Unauthorized' }));
});
await new Promise((resolveListen) => api.listen(0, '127.0.0.1', resolveListen));
const apiPort = api.address().port;
const webPort = 32000 + Math.floor(Math.random() * 10000);
const web = spawn(process.execPath, ['../../node_modules/next/dist/bin/next', 'start',
  '--hostname', '127.0.0.1', '--port', String(webPort)], {
  cwd: resolve(portal, 'apps/web'),
  env: { ...process.env, API_INTERNAL_URL: `http://127.0.0.1:${apiPort}`,
    RESEARCH_DOCS_ROOT: root, NODE_ENV: 'production' },
  stdio: 'ignore'
});
const base = `http://127.0.0.1:${webPort}`;

try {
  let ready = false;
  for (let attempt = 0; attempt < 50; attempt++) {
    if (web.exitCode !== null) throw new Error('Next.js stopped before becoming ready');
    try {
      const response = await fetch(`${base}/login`);
      if (response.ok) { ready = true; break; }
    } catch { /* Wait for startup. */ }
    await delay(200);
  }
  if (!ready) throw new Error('Next.js did not become ready');

  async function expectStatus(path, cookie, status) {
    const response = await fetch(`${base}${path}`, { headers: cookie ? { cookie } : {} });
    if (response.status !== status) throw new Error(`${path}: expected ${status}, got ${response.status}`);
    return response;
  }
  const rq = '/api/research/docs?doc=docs%2Fresearch-questions.md';
  await expectStatus(rq, '', 401);
  await expectStatus(rq, 'study_sid=participant', 403);
  await expectStatus('/api/research/docs?doc=../.env', 'study_sid=researcher', 404);
  const document = await expectStatus(rq, 'study_sid=researcher', 200);
  if (!(await document.json()).source.includes('RQ1')) throw new Error('Markdown content missing');
  const overview = await expectStatus('/api/research/docs?doc=docs%2FREADME.md', 'study_sid=researcher', 200);
  const overviewSource = (await overview.json()).source;
  for (const page of ['research-questions.md', 'study-procedure.md', 'task-materials.md', 'measures-and-analysis.md',
    'pilot-results-and-changes.md', 'running-a-session.md', 'portal-and-deployment.md', 'references.md']) {
    if (!overviewSource.includes(`](${page})`)) throw new Error(`Overview does not link ${page}`);
    await expectStatus(`/api/research/docs?doc=docs%2F${page}`, 'study_sid=researcher', 200);
  }
  // Only the curated docs/ set is served; archived and code-side Markdown is not.
  for (const hidden of ['archive%2F2026-10-natural-r3%2FSTUDY_GUIDE.md', 'study-system%2Fstimuli%2FSTIMULUS_V2.md', 'README.md']) {
    await expectStatus(`/api/research/docs?doc=${hidden}`, 'study_sid=researcher', 404);
  }
  const page = await expectStatus('/researcher/research?doc=docs%2Fresearch-questions.md', 'study_sid=researcher', 200);
  if (!(await page.text()).includes('Study documents')) throw new Error('Research page missing');
  const landing = await expectStatus('/researcher/research', 'study_sid=researcher', 200);
  const landingSource = await landing.text();
  if (!landingSource.includes('Study overview (start here)') || !landingSource.includes('Pilot results and changes') ||
      landingSource.includes('Historical designs and status')) {
    throw new Error('Research landing does not show the curated document set');
  }
  const old = await fetch(`${base}/researcher/research?doc=STUDY_GUIDE.md`, { headers: { cookie: 'study_sid=researcher' }, redirect: 'manual' });
  if (![303, 307, 308].includes(old.status)) throw new Error(`Archived document link should redirect, got ${old.status}`);
  console.log('PASS: research document loading and access controls');
} finally {
  web.kill('SIGTERM');
  api.close();
}
