import { createHash, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, linkSync, lstatSync, mkdirSync, readFileSync, readdirSync,
  realpathSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path, { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Capture-script revision, independent of the frozen research protocol version.
export const CAPTURE_REVISION = '2026-12-05-live-check-v1';
const MAX_SOURCE_BYTES = 20 * 1024 * 1024;
const MAX_OUTPUT_BYTES = 40 * 1024 * 1024;
const MAX_CONVERSATIONS = 10;
// A running watcher rewrites its health file every second; this long without a poll means it was killed.
export const STALE_WATCHER_MS = 15_000;
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const now = () => new Date().toISOString();
const hash = (data) => createHash('sha256').update(data).digest('hex');
const roots = () => ['antigravity', 'antigravity-ide', 'antigravity-cli'].map((name) => join(homedir(), '.gemini', name));
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const transientCodes = new Set(['EPERM', 'EBUSY', 'EACCES']);
function privateDirectory(folder) { mkdirSync(folder, { recursive: true, mode: 0o700 }); }
function pause(ms) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); }
// Windows refuses to replace a file another process (antivirus, a `status` reader) has open; retry briefly.
function renameWithRetry(from, to) {
  for (let attempt = 0; ; attempt += 1) {
    try { return renameSync(from, to); }
    catch (error) { if (!transientCodes.has(error.code) || attempt >= 9) throw error; pause(25 * (attempt + 1)); }
  }
}
function atomicJson(file, value) {
  const temporary = `${file}.${randomUUID()}.tmp`;
  writeFileSync(temporary, JSON.stringify(value, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
  try { renameWithRetry(temporary, file); }
  finally { if (existsSync(temporary)) try { unlinkSync(temporary); } catch {} }
}
function publishOnce(file, value) {
  const text = JSON.stringify(value) + '\n';
  const temporary = `${file}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temporary, text, { flag: 'wx', mode: 0o600 });
    try { linkSync(temporary, file); }
    catch (error) {
      if (error.code === 'EEXIST') return;
      // Hard links are unavailable on FAT/exFAT drives and some network shares: fall back to exclusive create.
      if (!['EPERM', 'ENOTSUP', 'EXDEV', 'EINVAL', 'ENOSYS'].includes(error.code)) throw error;
      try { writeFileSync(file, text, { flag: 'wx', mode: 0o600 }); }
      catch (fallback) { if (fallback.code !== 'EEXIST') throw fallback; }
    }
  } finally { if (existsSync(temporary)) try { unlinkSync(temporary); } catch {} }
}

// --- Cross-platform path identity ---------------------------------------------------------------
// Antigravity may report workspace/transcript paths as file:// URIs, with forward slashes, or with a
// different drive-letter case from Node's own paths. Windows file names are case-insensitive.
export function pathFromHost(value, platform = process.platform) {
  if (typeof value !== 'string' || value === '') throw new Error('Missing path from host');
  const api = platform === 'win32' ? path.win32 : path.posix;
  let text = value;
  if (/^file:/i.test(text)) text = fileURLToPath(text, { windows: platform === 'win32' });
  return api.resolve(text);
}
export function pathKey(value, platform = process.platform) {
  if (platform !== 'win32') return path.posix.normalize(value);
  return path.win32.normalize(value).replace(/[\\/]+$/, '').toLowerCase();
}
export function samePath(left, right, platform = process.platform) {
  return pathKey(left, platform) === pathKey(right, platform);
}
function canonical(value) {
  try { return realpathSync.native(value); } catch { return realpathSync(value); }
}
export function isInside(parent, child, platform = process.platform) {
  const api = platform === 'win32' ? path.win32 : path.posix;
  const rel = api.relative(pathKey(parent, platform), pathKey(child, platform));
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${api.sep}`) && !api.isAbsolute(rel));
}
function outside(workspace, output) {
  if (isInside(workspace, output)) throw new Error('Agent capture output must be outside the coding workspace');
}
export function isMainModule(moduleUrl, argv1 = process.argv[1]) {
  if (!argv1) return false;
  try { return samePath(canonical(argv1), canonical(fileURLToPath(moduleUrl))); } catch { return false; }
}
function freshOutput(workspace, outputText) {
  let output = resolve(outputText);
  outside(workspace, output);
  if (existsSync(output)) throw new Error('Use a fresh agent capture directory; existing evidence will not be overwritten');
  privateDirectory(output);
  output = realpathSync(output);
  outside(workspace, output);
  for (const folder of ['events', 'registry', 'hook-errors', 'conversations']) privateDirectory(join(output, folder));
  return output;
}
function expandHome(text) {
  if (text.startsWith('~/') || text.startsWith('~\\')) return join(homedir(), text.slice(2));
  const resolved = /^file:/i.test(text) ? pathFromHost(text) : text;
  if (!isAbsolute(resolved)) throw new Error('Transcript path must be absolute');
  return resolve(resolved);
}
export function validateTranscript(transcriptPath, conversationId, allowedRoots = roots()) {
  if (typeof transcriptPath !== 'string' || !uuid.test(conversationId || '')) throw new Error('Invalid conversation/transcript identity');
  const reported = expandHome(transcriptPath);
  const candidates = allowedRoots.flatMap((root) => ['transcript.jsonl', 'transcript_full.jsonl'].map((filename) =>
    ({ root, file: join(resolve(root), 'brain', conversationId, '.system_generated', 'logs', filename) })));
  const match = candidates.find((candidate) => samePath(candidate.file, reported));
  if (!match) throw new Error('Transcript is outside the registered Antigravity conversation path');
  // Use our own spelling of the path so registrations compare equal across drive-letter/URI variants.
  const expanded = match.file;
  if (existsSync(expanded)) {
    if (!lstatSync(expanded).isFile() || lstatSync(expanded).isSymbolicLink()) throw new Error('Transcript is not a regular file');
    if (!isInside(canonical(match.root), canonical(expanded))) throw new Error('Transcript resolves outside its approved root');
  }
  return expanded;
}
function taskInfo(workspace) {
  const info = json(join(workspace, 'study', 'SESSION_INFO.json'));
  if (!/^[A-Z0-9-]{3,30}-T[12]$/.test(info.task_id || '')) throw new Error('Invalid study task identity');
  return info;
}
// The hook runner's shell is not documented per OS. On Windows it may be cmd.exe (with or without /s)
// or PowerShell. A command whose first token is unquoted works in all three: cmd only strips quotes
// when the line *starts* with one, and PowerShell treats a leading quoted string as a value, not a
// program. So Windows uses `node` from PATH plus a quoted script path; setup self-tests it.
const windowsUnsafe = /["%!$`^\r\n]/;
function posixQuote(text) { return `'${text.replaceAll("'", "'\\''")}'`; }
export function hookCommand(script, event, { platform = process.platform, nodePath = process.execPath } = {}) {
  if (platform === 'win32') {
    if (windowsUnsafe.test(script)) throw new Error('Move the study folder to a path without " % ! $ ` ^ characters, then run setup again');
    return `node "${script}" hook ${event}`;
  }
  return `${posixQuote(nodePath)} ${posixQuote(script)} hook ${event}`;
}
function shellVariants(command, platform) {
  if (platform !== 'win32') return [{ shell: 'sh -c', file: '/bin/sh', args: ['-c', command] }];
  const system = process.env.SystemRoot || 'C:\\Windows';
  return [
    { shell: 'cmd.exe /d /s /c', file: process.env.ComSpec || join(system, 'System32', 'cmd.exe'), args: ['/d', '/s', '/c', `"${command}"`], verbatim: true },
    { shell: 'cmd.exe /c', file: process.env.ComSpec || join(system, 'System32', 'cmd.exe'), args: ['/d', '/c', command], verbatim: true },
    { shell: 'powershell -Command', file: 'powershell.exe', args: ['-NoProfile', '-NonInteractive', '-Command', command] }
  ];
}
// Runs the configured hook command through each plausible host shell with a harmless `selftest` event.
export function selfTestHook(workspaceText, platform = process.platform) {
  const workspace = canonical(resolve(workspaceText));
  const command = hookCommand(join(workspace, 'study', 'agent-observer.mjs'), 'selftest', { platform });
  return shellVariants(command, platform).map((variant) => {
    const result = spawnSync(variant.file, variant.args, { cwd: workspace, input: '{}', encoding: 'utf8',
      timeout: 10_000, windowsVerbatimArguments: Boolean(variant.verbatim), windowsHide: true });
    let parsed = null;
    try { parsed = JSON.parse((result.stdout || '').trim().split('\n').at(-1)); } catch {}
    const major = Number(/^v(\d+)/.exec(parsed?.node_version || '')?.[1]);
    return { shell: variant.shell, ok: parsed?.study_observer_selftest === 'ok' && major >= 24,
      node_version: parsed?.node_version ?? null,
      detail: result.error?.message || (parsed ? (major >= 24 ? null : 'node on PATH is older than 24') : (result.stderr || '').trim().slice(0, 300) || `exit ${result.status}`) };
  });
}
export function setupObserver(workspaceText, outputText, nodePath = process.execPath, platform = process.platform) {
  const workspace = canonical(resolve(workspaceText));
  const info = taskInfo(workspace);
  const hooksPath = join(workspace, '.agents', 'hooks.json');
  if (existsSync(join(workspace, '.agents')) && lstatSync(join(workspace, '.agents')).isSymbolicLink()) throw new Error('Hooks directory cannot be a symlink');
  if (existsSync(hooksPath) && lstatSync(hooksPath).isSymbolicLink()) throw new Error('Hooks file cannot be a symlink');
  const hooks = existsSync(hooksPath) ? json(hooksPath) : {};
  if (!hooks || typeof hooks !== 'object' || Array.isArray(hooks)) throw new Error('Existing hooks configuration is not an object');
  if (hooks['study-natural-observer']) throw new Error('Study observer already configured; use a fresh study project for a new session');
  const script = join(workspace, 'study', 'agent-observer.mjs');
  const command = (event) => ({ type: 'command', command: hookCommand(script, event, { platform, nodePath }), timeout: 2 });
  hooks['study-natural-observer'] = {
    SessionStart: [command('session_start')], PreInvocation: [command('invocation_start')],
    PostInvocation: [command('invocation_end')],
    PostToolUse: [{ matcher: '*', hooks: [command('tool_completed')] }], Stop: [command('agent_stop')]
  };
  const output = freshOutput(workspace, outputText);
  privateDirectory(join(workspace, '.study-observer'));
  const config = { task_id: info.task_id, protocol_version: info.protocol_version, capture_revision: CAPTURE_REVISION,
    workspace, output, configured_at: now(), os: platform, capture_scope: 'fresh registered study conversations only' };
  atomicJson(join(workspace, '.study-observer', 'config.json'), config);
  privateDirectory(dirname(hooksPath));
  atomicJson(hooksPath, hooks);
  return config;
}
export function restartObserver(workspaceText, outputText, clock = Date.now) {
  const workspace = canonical(resolve(workspaceText));
  const info = taskInfo(workspace);
  const configPath = join(workspace, '.study-observer', 'config.json');
  const previous = json(configPath);
  if (!samePath(previous.workspace, workspace) || previous.task_id !== info.task_id ||
      previous.protocol_version !== info.protocol_version) throw new Error('Observer setup does not match this workspace');
  const healthPath = join(previous.output, 'AGENT_CAPTURE_HEALTH.json');
  if (!existsSync(healthPath)) throw new Error('Stop the previous agent watcher with Ctrl+C before restarting');
  const previousHealth = json(healthPath);
  let interrupted = null;
  if (previousHealth.status === 'running') {
    // A closed terminal window (common on Windows) kills the watcher without Ctrl+C. If it has not
    // polled recently it is not running: record that separately and leave its evidence untouched.
    const lastPoll = Date.parse(previousHealth.last_poll_at || previousHealth.started_at || '');
    const age = clock() - lastPoll;
    if (!Number.isFinite(age) || age < STALE_WATCHER_MS) throw new Error('Stop the previous agent watcher with Ctrl+C before restarting');
    interrupted = { detected_at: now(), last_poll_at: previousHealth.last_poll_at ?? null, seconds_since_poll: Math.round(age / 1000),
      note: 'Watcher stopped without Ctrl+C (terminal closed or process killed). Its health file was left unchanged; records after last_poll_at may be missing from this folder.' };
    publishOnce(join(previous.output, 'INTERRUPTED_WATCHER.json'), interrupted);
  }
  const hooks = json(join(workspace, '.agents', 'hooks.json'));
  if (!hooks['study-natural-observer']) throw new Error('Study observer hook is not configured');
  const output = freshOutput(workspace, outputText);
  const config = { ...previous, output, previous_output: previous.output, capture_revision: CAPTURE_REVISION,
    previous_interrupted: Boolean(interrupted), restarted_at: now(), capture_scope: 'fresh registered study conversations only' };
  atomicJson(configPath, config);
  return config;
}
export function observeHook(config, event, input, allowedRoots = roots()) {
  if (!['session_start', 'invocation_start', 'invocation_end', 'tool_completed', 'agent_stop'].includes(event)) throw new Error('Unsupported observer event');
  if (!Array.isArray(input.workspacePaths) || input.workspacePaths.length !== 1) {
    throw new Error('Hook belongs to a different or multi-workspace conversation');
  }
  let reported;
  try { reported = canonical(pathFromHost(input.workspacePaths[0])); }
  catch { throw new Error('Hook belongs to a different or multi-workspace conversation'); }
  if (!samePath(reported, canonical(config.workspace))) throw new Error('Hook belongs to a different or multi-workspace conversation');
  const id = input.conversationId;
  const path = validateTranscript(input.transcriptPath, id, allowedRoots);
  const registrationPath = join(config.output, 'registry', `${id}.json`);
  if (!existsSync(registrationPath)) {
    if (event !== 'session_start') throw new Error('No fresh SessionStart observed; start a new study conversation');
    if (readdirSync(join(config.output, 'registry')).filter((file) => file.endsWith('.json')).length >= MAX_CONVERSATIONS) throw new Error('Conversation capture limit reached');
    publishOnce(registrationPath, { conversation_id: id, transcript_path: path,
      task_id: config.task_id, registered_at: now() });
  }
  if (json(registrationPath).transcript_path !== path) throw new Error('Registered conversation transcript changed path');
  const recorded = { kind: 'hook_event', event_id: randomUUID(), task_id: config.task_id,
    conversation_id: id, observed_at_utc: now(), event, model_name: input.modelName || null,
    step_index: Number.isInteger(input.stepIdx) ? input.stepIdx : null,
    invocation_number: Number.isInteger(input.invocationNum) ? input.invocationNum : null,
    tool_name: input.toolCall?.name || null, tool_failed: Boolean(input.error), fully_idle: input.fullyIdle ?? null };
  // Never return decisions, injected messages, permissions or source data to the agent.
  publishOnce(join(config.output, 'events', `${recorded.event_id}.json`), recorded);
  return recorded;
}

export class TranscriptCollector {
  constructor(config, allowedRoots = roots()) {
    this.config = config; this.allowedRoots = allowedRoots; this.states = new Map(); this.events = new Set(); this.hookErrors = new Set();
    this.path = join(config.output, 'AGENT_TRANSCRIPT.jsonl');
    if (existsSync(this.path)) throw new Error('Agent transcript output already exists; preserve it and use a fresh session');
    this.health = { task_id: config.task_id, protocol_version: config.protocol_version, started_at: now(),
      capture_revision: CAPTURE_REVISION, status: 'running', poll_interval_ms: 1000, conversations: 0, transcript_records: 0, hook_events: 0,
      source_rewrites: 0, last_poll_at: null, os: process.platform, node_version: process.version,
      errors: [], timestamp_semantics: 'observed_at_utc is collection time; original timestamps remain inside raw transcript records' };
    this.write({ kind: 'study_agent_capture', task_id: config.task_id, protocol_version: config.protocol_version,
      started_at: this.health.started_at, schema_version: 1, timestamp_semantics: this.health.timestamp_semantics });
  }
  write(record) {
    const text = JSON.stringify(record) + '\n';
    const size = existsSync(this.path) ? statSync(this.path).size : 0;
    if (size + Buffer.byteLength(text) > MAX_OUTPUT_BYTES) throw new Error('Agent export reached 40 MiB limit; notify researcher');
    appendFileSync(this.path, text, { mode: 0o600 });
  }
  warning(code, detail, conversationId = null) {
    const item = { at: now(), code, detail, conversation_id: conversationId };
    if (!this.health.errors.some((existing) => existing.code === code && existing.detail === detail && existing.conversation_id === conversationId)) {
      this.health.errors.push(item);
      try { this.write({ kind: 'capture_warning', ...item }); } catch {}
      console.error(`Agent capture warning: ${detail}`);
    }
  }
  poll(final = false) {
    for (const file of readdirSync(join(this.config.output, 'events')).filter((name) => name.endsWith('.json')).sort()) {
      if (this.events.has(file)) continue;
      try { this.write(json(join(this.config.output, 'events', file))); this.events.add(file); this.health.hook_events += 1; }
      catch (error) { this.warning('hook_event', error.message); }
    }
    for (const file of readdirSync(join(this.config.output, 'hook-errors')).filter((name) => name.endsWith('.json'))) {
      if (this.hookErrors.has(file)) continue;
      try { const error = json(join(this.config.output, 'hook-errors', file)); this.warning('hook_error', error.message); this.hookErrors.add(file); }
      catch (error) { this.warning('hook_error_read', error.message); }
    }
    for (const file of readdirSync(join(this.config.output, 'registry')).filter((name) => name.endsWith('.json'))) {
      let id;
      try {
        const registration = json(join(this.config.output, 'registry', file));
        id = registration.conversation_id;
        if (registration.task_id !== this.config.task_id) throw new Error('Registered task mismatch');
        const source = validateTranscript(registration.transcript_path, id, this.allowedRoots);
        if (!existsSync(source)) { if (final) this.warning('source_missing', 'Registered transcript file never became readable', id); continue; }
        if (statSync(source).size > MAX_SOURCE_BYTES) throw new Error('Conversation transcript exceeds 20 MiB limit');
        const data = readFileSync(source);
        if (data.length > MAX_SOURCE_BYTES) throw new Error('Conversation transcript exceeds 20 MiB limit');
        let state = this.states.get(id);
        if (!state) { state = { offset: 0, prefixHash: hash(Buffer.alloc(0)), segment: 0 }; this.states.set(id, state); }
        if (data.length < state.offset || hash(data.subarray(0, state.offset)) !== state.prefixHash) {
          this.warning('source_rewritten', 'Transcript was truncated or rewritten; revisions retained as separate segments', id);
          this.health.source_rewrites += 1; state.offset = 0; state.prefixHash = hash(Buffer.alloc(0)); state.segment += 1;
        }
        let end = data.lastIndexOf(10) + 1;
        if (final && data.length > end) {
          try { JSON.parse(data.subarray(end).toString('utf8')); end = data.length; }
          catch { this.warning('partial_record', 'Transcript ends with an incomplete record', id); }
        }
        try { while (state.offset < end) {
          const start = state.offset;
          const newline = data.indexOf(10, start);
          const stop = newline >= 0 && newline < end ? newline + 1 : end;
          const line = data.subarray(start, stop).toString('utf8').trim();
          if (Buffer.byteLength(line) > 1024 * 1024) throw new Error('Transcript record exceeds 1 MiB limit');
          if (line) {
            let raw;
            try { raw = JSON.parse(line); }
            catch { this.warning('invalid_json', 'Transcript includes a non-JSON record; raw line preserved', id); }
            this.write({ kind: 'transcript_record', task_id: this.config.task_id, conversation_id: id,
              observed_at_utc: now(), source_segment: state.segment, source_byte_start: start, source_byte_end: stop,
              source_line_sha256: hash(data.subarray(start, stop)), ...(raw === undefined ? { raw_line: line } : { raw }) });
            this.health.transcript_records += 1;
          }
          state.offset = stop;
        } } finally { state.prefixHash = hash(data.subarray(0, state.offset)); }
        const folder = join(this.config.output, 'conversations', id); privateDirectory(folder);
        const rawPath = join(folder, `transcript-segment-${state.segment}.jsonl`);
        const rawHash = hash(data);
        if (state.rawHash !== rawHash) {
          writeFileSync(rawPath, data, { mode: 0o600 });
          atomicJson(join(folder, 'SOURCE_MANIFEST.json'), { conversation_id: id, task_id: this.config.task_id,
            segment: state.segment, observed_at_utc: now(), size_bytes: data.length, sha256: rawHash });
          state.rawHash = rawHash;
        }
      } catch (error) { this.warning('transcript_read', error.message, id); }
    }
    this.health.conversations = this.states.size;
    this.health.last_poll_at = now();
    atomicJson(join(this.config.output, 'AGENT_CAPTURE_HEALTH.json'), this.health);
  }
  finish() {
    this.poll(true);
    this.health.stopped_at = now();
    this.health.status = this.health.errors.length ? 'degraded' : this.health.transcript_records === 0 ? 'no_transcript' : 'stopped';
    try { this.write({ kind: 'capture_health', ...this.health }); }
    catch (error) { this.health.status = 'degraded'; this.health.errors.push({ code: 'output_limit', detail: error.message, at: now() }); }
    atomicJson(join(this.config.output, 'AGENT_CAPTURE_HEALTH.json'), this.health);
    atomicJson(join(this.config.output, 'AGENT_CAPTURE_MANIFEST.json'), { task_id: this.config.task_id,
      protocol_version: this.config.protocol_version, stopped_at: this.health.stopped_at,
      filename: 'AGENT_TRANSCRIPT.jsonl', sha256: hash(readFileSync(this.path)), size_bytes: statSync(this.path).size });
    return this.health;
  }
}

// Live go/no-go check for the participant and researcher after the first prompt. A health file alone is
// not enough: in the 2026-12 pilot four Windows tasks ran to the end with no transcript. The check needs
// (1) a watcher that polled in the last 15 s, (2) agent hook events, (3) at least one captured user prompt,
// (4) no hook errors and (5) only the study's fixed agent model.
export function liveStatus(config, info = {}, clock = Date.now) {
  const problems = [];
  const healthPath = join(config.output, 'AGENT_CAPTURE_HEALTH.json');
  const health = existsSync(healthPath) ? json(healthPath) : null;
  if (!health) problems.push('The agent watcher has not started. Run `node study/agent-observer.mjs watch` in its own terminal.');
  else if (health.status !== 'running') problems.push(`The agent watcher is not running (status: ${health.status}).`);
  else {
    const age = clock() - Date.parse(health.last_poll_at || health.started_at || '');
    if (!Number.isFinite(age) || age > STALE_WATCHER_MS) problems.push('The agent watcher stopped polling. Was its terminal closed? Use `restart`, then `watch`.');
  }
  const prompts = []; const models = new Set(); let records = 0; let hookEvents = 0;
  const transcript = join(config.output, 'AGENT_TRANSCRIPT.jsonl');
  if (existsSync(transcript)) {
    for (const line of readFileSync(transcript, 'utf8').split('\n')) {
      if (!line.trim()) continue;
      let record; try { record = JSON.parse(line); } catch { continue; }
      if (record.kind === 'hook_event') { hookEvents += 1; if (record.model_name) models.add(record.model_name); }
      if (record.kind !== 'transcript_record') continue;
      records += 1;
      if (record.raw?.type === 'USER_INPUT') {
        const text = String(record.raw.content ?? '').replace(/<\/?USER_REQUEST>/g, '').trim();
        prompts.push(text.length > 80 ? `${text.slice(0, 77)}...` : text);
      }
    }
  }
  const registry = join(config.output, 'registry');
  const conversations = existsSync(registry) ? readdirSync(registry).filter((file) => file.endsWith('.json')).length : 0;
  const hookErrors = existsSync(join(config.output, 'hook-errors')) ? readdirSync(join(config.output, 'hook-errors')).filter((file) => file.endsWith('.json')).length : 0;
  if (!conversations) problems.push('No study conversation is registered. Start a NEW agent conversation in this project after `watch` is running, and check that study-natural-observer is enabled in Antigravity Hooks.');
  else if (!hookEvents) problems.push('The conversation registered but no agent hook events were collected yet. Wait a few seconds and run status again.');
  if (conversations && !prompts.length) problems.push('No prompt has been captured yet. Wait for the agent to reply, then run status again. If it stays at zero, tell the researcher before continuing.');
  if (hookErrors) problems.push(`${hookErrors} hook error(s) were recorded. Tell the researcher.`);
  const expected = info.agent_model || null;
  const otherModels = expected ? [...models].filter((model) => model !== expected) : [];
  if (otherModels.length) problems.push(`The agent used ${otherModels.join(', ')}; this study uses ${expected}. Switch the model in the agent panel and keep it for the whole task.`);
  return { ok: problems.length === 0, task_id: config.task_id, checked_at: now(), watcher_status: health?.status ?? 'not_started',
    conversations, transcript_records: records, hook_events: hookEvents, prompts_captured: prompts.length,
    latest_prompt: prompts.at(-1) ?? null, models_seen: [...models], expected_model: expected, hook_errors: hookErrors, problems };
}

async function main() {
  const workspace = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const [command, argument] = process.argv.slice(2);
  if (command === 'setup') {
    if (!argument) throw new Error('Usage: node study/agent-observer.mjs setup ../TASK-ID-agent');
    const config = setupObserver(workspace, argument);
    const results = selfTestHook(workspace);
    atomicJson(join(config.output, 'HOOK_SELFTEST.json'), { tested_at: now(), os: process.platform,
      capture_revision: CAPTURE_REVISION, results });
    for (const result of results) console.log(`Hook self-test via ${result.shell}: ${result.ok ? 'OK' : `FAILED (${result.detail})`}`);
    if (!results.some((result) => result.ok)) {
      console.error(process.platform === 'win32'
        ? 'The hook command could not start Node.js 24. Check that `node --version` works in a NEW terminal; if you installed Node after opening Antigravity, quit and reopen Antigravity. Tell the researcher before coding.'
        : 'The hook command could not start Node.js 24. Tell the researcher before coding.');
      process.exitCode = 2;
    } else if (!results.every((result) => result.ok)) {
      console.log('At least one shell works. Tell the researcher which self-test failed; the agent-hook check after your first prompt confirms the one Antigravity uses.');
    }
    console.log(`Observer configured for ${config.task_id}. Confirm study-natural-observer is enabled in Antigravity Hooks, then run node study/agent-observer.mjs watch before starting a fresh conversation.`);
    console.log(`Agent evidence directory: ${config.output}`);
  } else if (command === 'restart') {
    if (!argument) throw new Error('Usage: node study/agent-observer.mjs restart ../TASK-ID-agent-retry');
    const config = restartObserver(workspace, argument);
    console.log(`Observer restarted with fresh evidence directory: ${config.output}`);
    console.log('Run node study/agent-observer.mjs watch, then start a fresh Antigravity conversation. Keep the previous evidence directory.');
  } else if (command === 'hook' && argument === 'selftest') {
    // Used only by setup to prove the configured command line reaches this script; records nothing and
    // does not wait on stdin (a shell that does not forward stdin would otherwise hang the test).
    process.stdout.write(JSON.stringify({ study_observer_selftest: 'ok', node_version: process.version }) + '\n');
  } else if (command === 'hook') {
    // Fail open to agent operation; retain diagnostic errors for the researcher.
    let config;
    let input;
    try {
      config = json(join(workspace, '.study-observer', 'config.json'));
      let text = '';
      for await (const chunk of process.stdin) { text += chunk; if (Buffer.byteLength(text) > 1024 * 1024) throw new Error('Hook input too large'); }
      input = JSON.parse(text);
      observeHook(config, argument, input);
    } catch (error) {
      if (config) try {
        const pathDiagnostic = error.message === 'Transcript is outside the registered Antigravity conversation path' &&
          input && typeof input === 'object' ? {
            conversation_id: typeof input.conversationId === 'string' ? input.conversationId : null,
            transcript_path: typeof input.transcriptPath === 'string' ? input.transcriptPath : null
          } : {};
        atomicJson(join(config.output, 'hook-errors', `${randomUUID()}.json`),
          { at: now(), message: error.message, ...pathDiagnostic });
      } catch {}
    } finally { process.stdout.write('{}\n'); }
  } else if (command === 'watch') {
    const config = json(join(workspace, '.study-observer', 'config.json'));
    const collector = new TranscriptCollector(config);
    const safePoll = () => { try { collector.poll(); } catch (error) { collector.warning('poll', error.message); } };
    safePoll();
    // The study extension stops the watcher by creating this file (signals do not reach children on Windows).
    const stopFile = process.env.STUDY_STOP_FILE;
    const timer = setInterval(() => { if (stopFile && existsSync(stopFile)) stop(); else safePoll(); }, 1000);
    let stopping = false;
    const stop = () => {
      if (stopping) return; stopping = true; clearInterval(timer);
      const health = collector.finish(); console.log(JSON.stringify(health, null, 2));
      process.exit(health.status === 'stopped' ? 0 : 1);
    };
    // SIGHUP: terminal window closed (Windows gives ~10 s before termination). SIGBREAK: Ctrl+Break on Windows.
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) { try { process.once(signal, stop); } catch {} }
    console.log('Waiting for a fresh study conversation. Leave this terminal running; stop with Ctrl+C after the agent is idle and the final rating is saved.');
  } else if (command === 'status') {
    const config = json(join(workspace, '.study-observer', 'config.json'));
    const result = liveStatus(config, taskInfo(workspace));
    if (argument === '--json') console.log(JSON.stringify(result, null, 2));
    else if (result.ok) {
      console.log(`CAPTURE OK for ${result.task_id}: ${result.prompts_captured} prompt(s), ${result.transcript_records} transcript records, model ${result.models_seen.join(', ') || 'not reported yet'}.`);
      console.log(`Latest captured prompt: "${result.latest_prompt}"`);
      console.log('Check that this is the prompt you just sent, then continue.');
    } else {
      console.log(`CAPTURE NOT CONFIRMED for ${result.task_id}. Do not continue the task yet.`);
      for (const problem of result.problems) console.log(`- ${problem}`);
    }
    process.exitCode = result.ok ? 0 : 1;
  } else throw new Error('Usage: agent-observer.mjs setup NEW_OUTPUT_DIRECTORY | restart NEW_OUTPUT_DIRECTORY | watch | status [--json]');
}
if (isMainModule(import.meta.url)) await main();
