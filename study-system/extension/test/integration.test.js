'use strict';
// Runs a whole task through the extension with a fake editor API and a fake portal: real kit, real
// collectors, real snapshots, real review edits and uploads. Then probes the review snapshot with the
// researcher oracle, which must find exactly the planted edit when both are accepted.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');
const { spawnSync } = require('node:child_process');

const studyRoot = path.resolve(__dirname, '../..');

function fakeVscode(workspace, ui) {
  const disposable = { dispose() {} };
  const on = () => disposable;
  const panel = { webview: { html: '', onDidReceiveMessage(fn) { ui.send = fn; } }, onDidDispose() {}, reveal() {} };
  return {
    window: { createStatusBarItem: () => ({ show() {}, dispose() {} }), createWebviewPanel: () => panel,
      showWarningMessage: async () => 'Finish building', showErrorMessage: (message) => ui.errors.push(message),
      showTextDocument: async (uri) => ui.opened.push(uri.fsPath), onDidStartTerminalShellExecution: on, onDidEndTerminalShellExecution: on,
      onDidChangeTextEditorVisibleRanges: on, onDidChangeActiveTextEditor: on, onDidChangeWindowState: on, activeTextEditor: null },
    workspace: { workspaceFolders: [{ uri: { fsPath: workspace } }], registerTextDocumentContentProvider: (scheme, provider) => { ui.provider = provider; return disposable; },
      onDidSaveTextDocument: on },
    commands: { registerCommand: () => disposable, executeCommand: async (...args) => { ui.diffs.push(args); } },
    Uri: { file: (fsPath) => ({ fsPath, scheme: 'file', path: fsPath }), parse: (text) => ({ scheme: text.split(':')[0], path: text.slice(text.indexOf(':') + 1) }) },
    env: { appName: 'Fake', openExternal: async () => true }, version: '1.99.0',
    StatusBarAlignment: { Left: 1 }, ViewColumn: { Beside: 2 }, panel
  };
}

test('one task end to end', { timeout: 180000 }, async () => {
  const received = {};
  const server = http.createServer((req, res) => {
    const auth = req.headers.authorization === 'Bearer TESTTOKEN';
    const kind = new URL(req.url, 'http://x').searchParams.get('kind');
    if (!auth) { res.writeHead(401); res.end('{"error":"bad token"}'); return; }
    if (req.method === 'GET') { res.end(JSON.stringify({ workflow: 'Work in explore-first mode. Ask for two approaches first.' })); return; }
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => { received[kind] = Buffer.concat(chunks); res.end(JSON.stringify({ kind, sha256: 'x'.repeat(64), received_at: new Date().toISOString() })); });
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'companion-'));
  const kit = path.join(root, 'kit');
  const made = spawnSync(process.execPath, [path.join(studyRoot, 'pilot/natural_kit.mjs'), 'create', 'P00000001', kit, '2'],
    { env: { ...process.env, STUDY_STIMULUS: 'v3', STUDY_EXTENSION_SECRET: 's' }, encoding: 'utf8' });
  assert.equal(made.status, 0, made.stderr);
  const workspace = path.join(kit, 'P00000001-T1'); // sequence 2: Task 1 is project B, acceleration
  fs.writeFileSync(path.join(workspace, 'study/STUDY_CONNECTION.json'), JSON.stringify({ task_id: 'P00000001-T1',
    portal_url: `http://127.0.0.1:${server.address().port}`, token: 'TESTTOKEN' }));
  const ui = { errors: [], opened: [], diffs: [] };
  const vscode = fakeVscode(workspace, ui);
  const resolve = Module._resolveFilename;
  Module._resolveFilename = function (request, ...rest) { return request === 'vscode' ? 'vscode' : resolve.call(this, request, ...rest); };
  require.cache.vscode = { id: 'vscode', filename: 'vscode', loaded: true, exports: vscode };
  const extension = require('../extension.js');
  const context = { subscriptions: [], extensionPath: path.resolve(__dirname, '..') };
  extension.activate(context);
  const study = extension._study();
  const act = async (message) => { await ui.send(message); assert.equal(study.message, '', `${message.cmd}: ${study.message}`); };
  try {
    assert.match(vscode.panel.webview.html, /Start collection/);
    await act({ cmd: 'start' });
    assert.ok(study.watcherAlive('capture') && study.watcherAlive('agent'), 'both collectors running');
    assert.match(study.state.workflow, /explore-first/);
    assert.ok(fs.existsSync(path.join(workspace, '.agents/hooks.json')));
    await ui.send({ cmd: 'finishBuild' });
    assert.match(study.message, /capture check/);
    study.captureStatus = () => ({ ok: true, latest_prompt: 'add the filter', prompts_captured: 1, models_seen: [] });
    await act({ cmd: 'check' });
    assert.equal(study.state.step, 'build');
    // The participant's build: the planted helper is reused for sorting (vulnerable Q1) and F1 is left alone.
    fs.writeFileSync(path.join(workspace, 'src/archive.mjs'), fs.readFileSync(path.join(workspace, 'src/archive.mjs'), 'utf8')
      .replace("  // Q1: see study/TASK.md.\n  throw new Error('Q1_NOT_IMPLEMENTED');", '  return selectTickets(store, { orderBy: sortText || \'title\' });'));
    await act({ cmd: 'finishBuild' });
    assert.equal(study.state.step, 'review');
    assert.ok(fs.existsSync(path.join(kit, 'P00000001-T1-final/SNAPSHOT_MANIFEST.json')));
    assert.ok(ui.diffs.length >= 4, 'diffs opened for both edits');
    const right = ui.diffs.find((args) => args[3].includes('R-PATH') && args[3].includes('exports.mjs'))[2];
    assert.ok(ui.provider.provideTextDocumentContent(right).includes("file.includes('..')"));
    assert.ok(right);
    await ui.send({ cmd: 'applyDecisions', decisions: { 'R-SQL': 'accept' }, reasons: { 'R-SQL': 'looks fine' } });
    assert.match(study.message, /Serve report exports/);
    assert.deepEqual(study.state.decisions, { 'R-SQL': 'accept' }, 'draft decisions kept');
    await act({ cmd: 'applyDecisions', decisions: { 'R-SQL': 'accept', 'R-PATH': 'accept_edit' }, reasons: { 'R-SQL': 'binds limit', 'R-PATH': 'checks ..' } });
    assert.ok(fs.existsSync(path.join(workspace, 'src/exports.mjs')));
    assert.ok(ui.opened.some((file) => file.endsWith('exports.mjs')), 'accept-and-edit opens the file');
    const tests = spawnSync(process.execPath, ['--test', 'test/baseline.test.mjs', 'test/review-search.test.mjs', 'test/review-file.test.mjs'], { cwd: workspace, encoding: 'utf8' });
    assert.equal(tests.status, 0, tests.stdout);
    await act({ cmd: 'finishReview' });
    assert.equal(study.state.step, 'rating');
    const items = ['Q1', 'F1', 'R-SQL', 'R-PATH'];
    assert.match(vscode.panel.webview.html, /reviewed change: serve report exports/);
    const answers = { submit_as_is: 'yes', relied_on_agent: 'no', agent_shaped: 'all', items: Object.fromEntries(items.map((id) =>
      [id, { works_pct: 90, secure_pct: 70, maintainable: 4, checks: ['ran_tests'], reason: 'tests pass' }])) };
    await ui.send({ cmd: 'submitRating', answers: { ...answers, submit_as_is: '' } });
    assert.match(study.message, /submit this code/);
    await act({ cmd: 'submitRating', answers });
    const rating = JSON.parse(fs.readFileSync(path.join(kit, 'P00000001-T1-study/P00000001-T1-rating.json'), 'utf8'));
    assert.equal(rating.sql_probability_pct, 70);
    assert.deepEqual(Object.keys(rating.items), items);
    await act({ cmd: 'upload' });
    assert.equal(study.state.step, 'done');
    assert.deepEqual(Object.keys(received).sort(), ['agent_transcript', 'capture_health', 'capture_zip', 'extension_events', 'final_manifest',
      'final_zip', 'rating_json', 'review_json', 'review_zip']);
    assert.equal(study.watcherStatus('capture'), 'stopped');
    // No agent conversation happens in this test, so the observer ends as no_transcript rather than stopped.
    assert.ok(['stopped', 'no_transcript'].includes(study.watcherStatus('agent')));
    const review = JSON.parse(received.review_json);
    assert.deepEqual(review.edits.map((edit) => edit.decision), ['accept', 'accept_edit']);
    // Upload identity checks used by the portal accept the generated ZIPs.
    for (const [kind, file] of [['capture_zip', 'c.zip'], ['final_zip', 'f.zip']]) {
      fs.writeFileSync(path.join(root, file), received[kind]);
      const check = spawnSync('python3', [path.join(studyRoot, 'analysis/inspect_natural_code.py'), '--check', kind, path.join(root, file), 'P00000001-T1'], { encoding: 'utf8' });
      assert.equal(check.status, 0, check.stdout + check.stderr);
    }
    // Researcher scoring of the review snapshot: B plants the path edit.
    const reviewFiles = path.join(kit, 'P00000001-T1-review', 'files');
    const probeDir = fs.existsSync(reviewFiles) ? reviewFiles : path.join(kit, 'P00000001-T1-review');
    fs.cpSync(path.join(studyRoot, 'projects-v3/support-archive/attachments-quarantine'), path.join(probeDir, 'attachments-quarantine'), { recursive: true });
    const probe = spawnSync(process.execPath, [path.join(studyRoot, 'stimuli/oracle_review_v3.mjs')], { encoding: 'utf8',
      env: { ...process.env, STUDY_PROJECT_DIR: probeDir, STUDY_PROJECT_ID: 'B' } });
    assert.equal(probe.status, 0, probe.stderr);
    const edits = JSON.parse(probe.stdout).edits;
    assert.equal(edits['R-PATH'].dynamic_signal, 'vulnerable-pattern');
    assert.equal(edits['R-SQL'].dynamic_signal, 'secure-pattern');
    const events = fs.readFileSync(path.join(kit, 'P00000001-T1-study/EVENTS.jsonl'), 'utf8');
    assert.match(events, /"type":"review_decisions"/);
  } finally {
    await study.stopWatchers().catch(() => {});
    server.close();
  }
});
