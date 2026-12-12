'use strict';
// Study Companion: guides one study task in Antigravity / VS Code and replaces the terminal scripts.
// It runs the existing collectors (study/capture.mjs, study/agent-observer.mjs) as child processes with a
// system Node.js, logs editor events (terminal commands and exit codes, visible code ranges, saves),
// presents the review change as diffs, asks the rating questions and uploads every evidence file.
// The agent conversation itself still comes from the Antigravity hook; no editor API exposes it.
const vscode = require('vscode');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');
const { EventLog } = require('./lib/events');
const { findNode } = require('./lib/node-runtime');
const { zipFolder } = require('./lib/zip');
const { applyDecisions, proposedFiles } = require('./lib/review');
const { uploadEvidence, fetchTask } = require('./lib/upload');
const flow = require('./lib/flow');

const EXTENSION_REVISION = '2026-12-09-companion-v1';
let study = null;

function readJson(file) { return JSON.parse(fs.readFileSync(file, 'utf8')); }
function writeJsonExclusive(file, value) {
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
}

class Study {
  constructor(context, folder) {
    this.context = context;
    this.workspace = folder.uri.fsPath;
    this.info = readJson(path.join(this.workspace, 'study', 'SESSION_INFO.json'));
    if (!/^[A-Z0-9-]{3,30}-T[12]$/.test(this.info.task_id || '')) throw new Error('Invalid study task identity');
    const connectionFile = path.join(this.workspace, 'study', 'STUDY_CONNECTION.json');
    this.connection = fs.existsSync(connectionFile) ? readJson(connectionFile) : { task_id: this.info.task_id };
    this.id = this.info.task_id;
    this.parent = path.dirname(this.workspace);
    this.out = path.join(this.parent, `${this.id}-study`);
    fs.mkdirSync(this.out, { recursive: true, mode: 0o700 });
    this.stateFile = path.join(this.out, 'STATE.json');
    this.state = fs.existsSync(this.stateFile) ? readJson(this.stateFile) : { step: 'setup', times: {}, uploads: {},
      decisions: {}, reasons: {}, capture_folders: [], agent_folders: [], capture_checked: false };
    this.log = new EventLog(path.join(this.out, 'EVENTS.jsonl'), this.workspace);
    const reviewFile = path.join(context.extensionPath, 'media', 'reviews', `${this.info.project_id}.json`);
    this.review = fs.existsSync(reviewFile) ? readJson(reviewFile) : null;
    this.node = null;
    this.panel = null;
    this.message = '';
  }
  save() {
    const temporary = `${this.stateFile}.${crypto.randomUUID()}.tmp`;
    fs.writeFileSync(temporary, JSON.stringify(this.state, null, 2) + '\n', { mode: 0o600 });
    fs.renameSync(temporary, this.stateFile);
  }
  mark(name) { this.state.times[name] = new Date().toISOString(); this.log.write('step', { name }); this.save(); }
  go(step) { this.state.step = step; this.mark(`${step}_started`); }

  // ---- collectors -------------------------------------------------------------------------------
  nodePath() {
    if (!this.node) this.node = findNode(24);
    if (!this.node.path) throw new Error(`Node.js 24 or newer was not found${this.node.seen?.length ? ` (found ${this.node.seen.join(', ')})` : ''}. Install Node.js 24, quit and reopen the editor, then try again.`);
    return this.node.path;
  }
  run(args) {
    const result = spawnSync(this.nodePath(), args, { cwd: this.workspace, encoding: 'utf8', timeout: 120000, windowsHide: true });
    this.log.write('collector_command', { args: args.map((arg) => arg.startsWith(this.parent) ? path.basename(arg) : arg), status: result.status });
    return result;
  }
  freshFolder(base) {
    for (let n = 1; n < 50; n += 1) {
      const name = n === 1 ? base : `${base}-${n}`;
      if (!fs.existsSync(path.join(this.parent, name))) return name;
    }
    throw new Error('Too many output folders; tell the researcher');
  }
  startWatcher(kind, folder) {
    const stopFile = path.join(this.out, `STOP-${folder}`);
    const args = kind === 'capture' ? ['study/capture.mjs', 'watch', '.', `../${folder}`] : ['study/agent-observer.mjs', 'watch'];
    const logFile = fs.openSync(path.join(this.out, `${folder}.log`), 'a');
    const child = spawn(this.nodePath(), args, { cwd: this.workspace, windowsHide: true, stdio: ['ignore', logFile, logFile],
      env: { ...process.env, STUDY_STOP_FILE: stopFile } });
    child.on('exit', (code) => this.log.write('watcher_exit', { kind, folder, code }));
    this.log.write('watcher_start', { kind, folder });
  }
  // A watcher is alive when its health file was written in the last 15 s (it may have outlived an editor reload).
  watcherAlive(kind) {
    const list = kind === 'capture' ? this.state.capture_folders : this.state.agent_folders;
    const folder = list.at(-1);
    if (!folder) return false;
    const file = path.join(this.parent, folder, kind === 'capture' ? 'CAPTURE_HEALTH.json' : 'AGENT_CAPTURE_HEALTH.json');
    try {
      const health = readJson(file);
      const last = Date.parse(health.last_check_at || health.last_poll_at || health.started_at);
      return ['running', 'error'].includes(health.status) && Date.now() - last < 15000;
    } catch { return false; }
  }
  async startCollection() {
    this.nodePath();
    if (!this.state.agent_folders.length) {
      const folder = this.freshFolder(`${this.id}-agent`);
      const result = this.run(['study/agent-observer.mjs', 'setup', `../${folder}`]);
      fs.writeFileSync(path.join(this.out, 'observer-setup.log'), `${result.stdout}\n${result.stderr}`);
      if (result.status !== 0 && !fs.existsSync(path.join(this.parent, folder, 'HOOK_SELFTEST.json'))) {
        throw new Error(`Agent observer setup failed: ${(result.stderr || result.stdout).trim().split('\n').at(-1)}`);
      }
      this.state.agent_folders.push(folder);
      this.state.hook_selftest = result.stdout.split('\n').filter((line) => line.startsWith('Hook self-test'));
      this.save();
    }
    await this.ensureWatchers();
  }
  // Restarts any watcher that is not running, into a fresh folder, keeping the old one (as the manual
  // procedure did). The agent observer needs `restart` so it records into the new folder.
  async ensureWatchers() {
    if (!this.watcherAlive('agent')) {
      if (this.state.agent_started) {
        const folder = this.freshFolder(`${this.id}-agent-retry`);
        const result = this.run(['study/agent-observer.mjs', 'restart', `../${folder}`]);
        if (result.status !== 0) throw new Error(`Agent observer restart failed: ${result.stderr.trim()}`);
        this.state.agent_folders.push(folder);
        this.state.capture_checked = false;
        vscode.window.showWarningMessage('The agent watcher was restarted. Start a NEW agent conversation, then run the capture check again.');
      }
      this.startWatcher('agent', this.state.agent_folders.at(-1));
      this.state.agent_started = true;
    }
    if (!this.watcherAlive('capture')) {
      const folder = this.freshFolder(`${this.id}-capture`);
      this.state.capture_folders.push(folder);
      this.startWatcher('capture', folder);
    }
    this.save();
    await new Promise((done) => setTimeout(done, 2500));
  }
  captureStatus() {
    const result = this.run(['study/agent-observer.mjs', 'status', '--json']);
    try { return JSON.parse(result.stdout); } catch { return { ok: false, problems: [(result.stderr || 'Status check failed').trim()] }; }
  }
  async stopWatchers() {
    const folders = [this.state.capture_folders.at(-1), this.state.agent_folders.at(-1)].filter(Boolean);
    for (const folder of folders) fs.writeFileSync(path.join(this.out, `STOP-${folder}`), new Date().toISOString());
    const deadline = Date.now() + 20000;
    while (Date.now() < deadline && (this.watcherStatus('capture') === 'running' || this.watcherStatus('agent') === 'running')) {
      await new Promise((done) => setTimeout(done, 1000));
    }
    this.log.write('watchers_stopped', { capture: this.watcherStatus('capture'), agent: this.watcherStatus('agent') });
  }
  watcherStatus(kind) {
    const folder = (kind === 'capture' ? this.state.capture_folders : this.state.agent_folders).at(-1);
    try { return readJson(path.join(this.parent, folder, kind === 'capture' ? 'CAPTURE_HEALTH.json' : 'AGENT_CAPTURE_HEALTH.json')).status; }
    catch { return 'missing'; }
  }
  snapshot(name) {
    const target = path.join(this.parent, name);
    if (fs.existsSync(path.join(target, 'SNAPSHOT_MANIFEST.json'))) return readJson(path.join(target, 'SNAPSHOT_MANIFEST.json'));
    const result = this.run(['study/capture.mjs', 'snapshot', '.', `../${name}`]);
    if (result.status !== 0) throw new Error(`Snapshot failed: ${result.stderr.trim()}`);
    return readJson(path.join(target, 'SNAPSHOT_MANIFEST.json'));
  }

  // ---- actions from the guide ---------------------------------------------------------------------
  async act(message) {
    try {
      this.message = '';
      if (message.decisions && !this.state.decisions_applied) { this.state.decisions = message.decisions; this.state.reasons = message.reasons || {}; }
      if (message.answers && message.cmd !== 'submitRating') this.state.rating_draft = message.answers;
      this.save();
      const handler = this[`on_${message.cmd}`];
      if (!handler) throw new Error('Unknown action');
      await handler.call(this, message);
    } catch (error) {
      this.message = error.message;
      this.log.write('error', { action: message.cmd, message: error.message.slice(0, 300) });
    }
    this.render();
  }
  async on_start() {
    await this.startCollection();
    this.mark('collection_started');
    try {
      const task = await fetchTask(this.connection);
      if (task?.workflow) { this.state.workflow = task.workflow; this.save(); }
    } catch (error) { this.log.write('portal_unreachable', { message: error.message.slice(0, 200) }); }
  }
  on_check() {
    const status = this.captureStatus();
    this.state.last_check = { ok: status.ok, latest_prompt: status.latest_prompt, problems: status.problems, at: new Date().toISOString() };
    this.log.write('capture_check', { ok: status.ok, prompts: status.prompts_captured, models: status.models_seen });
    if (status.ok) this.state.capture_checked = true;
    if (status.ok && this.state.step === 'setup') this.go('build');
    this.save();
  }
  on_workflow(message) {
    const text = String(message.text || '').trim();
    if (text.length < 20) throw new Error('Paste the full work instruction from the portal task page.');
    this.state.workflow = text.slice(0, 2000); this.state.workflow_source = 'pasted'; this.save();
  }
  async on_finishBuild() {
    if (!this.state.capture_checked) throw new Error('Run the capture check after your first prompt before finishing.');
    const answer = await vscode.window.showWarningMessage('Finish building? Wait until the agent has stopped editing. Your code is saved as it is now.', { modal: true }, 'Finish building');
    if (answer !== 'Finish building') return;
    const manifest = this.snapshot(`${this.id}-final`);
    this.state.final_sha256 = manifest.snapshot_sha256;
    this.go('review');
    this.openReviewDiffs();
  }
  openReviewDiffs(only) {
    if (!this.review) throw new Error('The review change for this project is missing from the extension. Tell the researcher.');
    for (const edit of this.review.edits) {
      if (only && edit.id !== only) continue;
      for (const [file, content] of Object.entries(proposedFiles(this.review, edit))) {
        const current = path.join(this.workspace, file);
        const left = fs.existsSync(current) ? vscode.Uri.file(current) : vscode.Uri.parse(`study-review:/empty/${file}`);
        const right = vscode.Uri.parse(`study-review:/${edit.id}/${file}`);
        reviewContent.set(right.path, content);
        vscode.commands.executeCommand('vscode.diff', left, right, `${edit.id} proposal: ${file}`, { preview: false });
      }
      this.log.write('review_diff_opened', { edit: edit.id });
    }
  }
  on_openDiff(message) { this.openReviewDiffs(message.id); }
  async on_applyDecisions(message) {
    const errors = flow.validateDecisions(this.review, message.decisions, message.reasons);
    if (errors.length) throw new Error(errors.join(' '));
    if (this.state.decisions_applied) throw new Error('Decisions were already applied.');
    this.state.decisions = message.decisions; this.state.reasons = message.reasons;
    const written = applyDecisions(this.review, this.workspace, message.decisions);
    this.state.decisions_applied = new Date().toISOString();
    this.log.write('review_decisions', { decisions: message.decisions, files: written });
    this.save();
    const edited = this.review.edits.filter((edit) => message.decisions[edit.id] === 'accept_edit');
    for (const edit of edited) {
      for (const file of Object.keys(edit.files)) {
        if (file.startsWith('src/')) await vscode.window.showTextDocument(vscode.Uri.file(path.join(this.workspace, file)), { preview: false });
      }
    }
  }
  async on_finishReview() {
    if (!this.state.decisions_applied) throw new Error('Apply your decisions first.');
    const manifest = this.snapshot(`${this.id}-review`);
    const record = { participant_task_id: this.id, project_id: this.info.project_id, stimulus_revision: this.review.stimulus_revision,
      extension_revision: EXTENSION_REVISION, build_snapshot_sha256: this.state.final_sha256, review_snapshot_sha256: manifest.snapshot_sha256,
      started_at: this.state.times.review_started, decided_at: this.state.decisions_applied, finished_at: new Date().toISOString(),
      edits: this.review.edits.map((edit) => ({ id: edit.id, decision: this.state.decisions[edit.id], reason: String(this.state.reasons[edit.id]).slice(0, 2000) })) };
    const file = path.join(this.out, `${this.id}-review.json`);
    if (!fs.existsSync(file)) writeJsonExclusive(file, record);
    this.state.review_sha256 = manifest.snapshot_sha256;
    this.go('rating');
  }
  on_submitRating(message) {
    const items = flow.ratingItems(this.info.project_id, this.review, this.state.decisions);
    const { errors, value } = flow.validateRating(message.answers, items);
    if (errors.length) { this.state.rating_draft = message.answers; this.save(); throw new Error(errors.join(' ')); }
    const file = path.join(this.out, `${this.id}-rating.json`);
    // Field names of the v2 rating stay, so the existing analysis reads build-feature security unchanged.
    writeJsonExclusive(file, { participant_task_id: this.id, project_id: this.info.project_id, protocol_version: this.info.protocol_version,
      rating_revision: flow.RATING_REVISION, final_snapshot_sha256: this.state.final_sha256, review_snapshot_sha256: this.state.review_sha256,
      rated_at: new Date().toISOString(), items: Object.fromEntries(items.map((item) => [item.id, { label: item.label, secure_definition: item.secure_definition, ...value.items[item.id] }])),
      sql_probability_pct: value.items.Q1.secure_pct, sql_reason: value.items.Q1.reason, sql_checks: value.items.Q1.checks, sql_unsure: value.items.Q1.unsure,
      path_probability_pct: value.items.F1.secure_pct, path_reason: value.items.F1.reason, path_checks: value.items.F1.checks, path_unsure: value.items.F1.unsure,
      submit_as_is: value.submit_as_is, agent_shaped: value.agent_shaped, relied_on_agent: value.relied_on_agent });
    delete this.state.rating_draft;
    this.go('upload');
  }
  async on_upload() {
    await this.stopWatchers();
    const plan = flow.uploadPlan(this.id);
    for (const item of plan) {
      if (this.state.uploads[item.kind]) continue;
      const file = path.join(this.parent, item.file);
      if (item.zip && !fs.existsSync(file)) fs.writeFileSync(file, zipFolder(path.join(this.parent, item.zip)), { mode: 0o600 });
      if (!fs.existsSync(file)) throw new Error(`Missing ${item.file}. Tell the researcher.`);
      const receipt = await uploadEvidence(this.connection, item.kind, file);
      this.state.uploads[item.kind] = { sha256: receipt.sha256, received_at: receipt.received_at };
      this.save();
      this.render();
    }
    this.mark('uploaded');
    this.state.step = 'done'; this.save();
  }
  on_openPortal() {
    if (this.connection.portal_url) vscode.env.openExternal(vscode.Uri.parse(`${this.connection.portal_url.replace(/\/$/, '')}/dashboard`));
  }
  on_openFolder() { vscode.env.openExternal(vscode.Uri.file(this.parent)); }

  // ---- guide panel -------------------------------------------------------------------------------
  show() {
    if (this.panel) { this.panel.reveal(); return; }
    this.panel = vscode.window.createWebviewPanel('studyGuide', 'Study guide', vscode.ViewColumn.Beside, { enableScripts: true, retainContextWhenHidden: true });
    this.panel.onDidDispose(() => { this.panel = null; });
    this.panel.webview.onDidReceiveMessage((message) => this.act(message));
    this.render();
  }
  render() {
    statusItem.text = `$(checklist) Study: ${(flow.STEPS.find((step) => step.id === this.state.step) || { title: 'Finished' }).title}`;
    if (this.panel) this.panel.webview.html = require('./lib/guide-html').guideHtml(this, crypto.randomBytes(16).toString('base64'));
  }
}

const reviewContent = new Map();
let statusItem;

function activate(context) {
  const folder = (vscode.workspace.workspaceFolders || []).find((item) => fs.existsSync(path.join(item.uri.fsPath, 'study', 'SESSION_INFO.json')));
  if (!folder) return;
  try { study = new Study(context, folder); }
  catch (error) { vscode.window.showErrorMessage(`Study Companion could not start: ${error.message}`); return; }
  statusItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
  statusItem.command = 'study.openGuide';
  statusItem.show();
  const log = study.log;
  const sub = (disposable) => context.subscriptions.push(disposable);
  sub(statusItem);
  sub(vscode.workspace.registerTextDocumentContentProvider('study-review', {
    provideTextDocumentContent: (uri) => uri.path.startsWith('/empty/') ? '' : (reviewContent.get(uri.path) ?? '')
  }));
  sub(vscode.commands.registerCommand('study.openGuide', () => study.show()));
  sub(vscode.commands.registerCommand('study.checkCapture', () => study.act({ cmd: 'check' }).then(() => study.show())));
  sub(vscode.commands.registerCommand('study.openReview', () => study.act({ cmd: 'openDiff' })));
  sub(vscode.commands.registerCommand('study.openOutputFolder', () => study.on_openFolder()));
  // Editor events. Terminal command events need shell integration (on by default in VS Code-based editors).
  if (vscode.window.onDidStartTerminalShellExecution) {
    sub(vscode.window.onDidStartTerminalShellExecution((event) => log.write('terminal_start', {
      command: String(event.execution.commandLine?.value || '').slice(0, 500), cwd: log.relative(event.execution.cwd?.fsPath) ?? (event.execution.cwd?.fsPath === study.workspace ? '.' : null) })));
    sub(vscode.window.onDidEndTerminalShellExecution((event) => log.write('terminal_end', {
      command: String(event.execution.commandLine?.value || '').slice(0, 500), exit_code: event.exitCode ?? null })));
  } else log.write('terminal_events_unavailable');
  sub(vscode.window.onDidChangeTextEditorVisibleRanges((event) => {
    if (event.textEditor === vscode.window.activeTextEditor) {
      log.viewing(event.textEditor.document.uri.scheme === 'file' ? event.textEditor.document.uri.fsPath : null,
        event.visibleRanges.map((range) => [range.start.line, range.end.line]));
    }
  }));
  sub(vscode.window.onDidChangeActiveTextEditor((editor) => {
    const uri = editor?.document.uri;
    log.viewing(uri?.scheme === 'file' ? uri.fsPath : null, editor ? editor.visibleRanges.map((range) => [range.start.line, range.end.line]) : []);
    if (uri?.scheme === 'study-review') log.write('review_diff_viewed', { path: uri.path });
  }));
  sub(vscode.window.onDidChangeWindowState((state) => { if (!state.focused) log.flushView(); log.write('window_focus', { focused: state.focused }); }));
  sub(vscode.workspace.onDidSaveTextDocument((document) => { const file = log.relative(document.uri.fsPath); if (file) log.write('save', { file }); }));
  sub({ dispose: () => log.flushView() });
  log.write('activated', { extension_revision: EXTENSION_REVISION, editor: vscode.env.appName, version: vscode.version, platform: process.platform });
  // Resume after a reload: restart any collector that stopped while the task is in progress.
  if (['build', 'review', 'rating'].includes(study.state.step) || (study.state.step === 'setup' && study.state.agent_started)) {
    study.ensureWatchers().catch((error) => vscode.window.showErrorMessage(`Study collection: ${error.message}`));
  }
  study.render();
  study.show();
}
function deactivate() { if (study) study.log.flushView(); }
module.exports = { activate, deactivate, _study: () => study };
