import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path, { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const CAPTURE_REVISION = '2026-12-05-live-check-v1';
// Editors and agents briefly lock or replace files while saving (especially on Windows with antivirus
// scanning). These codes mean "try again next tick", not a capture failure.
const transientCodes = new Set(['EBUSY', 'EPERM', 'EACCES', 'ENOENT', 'EMFILE', 'ENFILE']);
export function isTransient(error) { return transientCodes.has(error?.code); }
function pathKey(value) {
  return process.platform === 'win32' ? path.win32.normalize(value).replace(/[\\/]+$/, '').toLowerCase() : value;
}
export function isInside(parent, child) {
  const rel = relative(pathKey(parent), pathKey(child));
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel));
}
function canonical(value) { try { return realpathSync.native(value); } catch { return realpathSync(value); } }
function isMainModule(moduleUrl) {
  if (!process.argv[1]) return false;
  try { return pathKey(canonical(process.argv[1])) === pathKey(canonical(fileURLToPath(moduleUrl))); } catch { return false; }
}

const ignored = new Set(['.git', 'node_modules', '.DS_Store', '.study-capture']);
const sensitive = /(^\.|\.env|secret|credential|private|token|password|\.pem$|\.key$|\.p12$|\.pfx$|id_rsa|id_ed25519)/i;
const allowedExtensions = /\.(mjs|cjs|js|jsx|ts|tsx|json|md|txt|html|css|sql|yaml|yml)$/i;
const MAX_FILES = 300;
const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MAX_SNAPSHOT_BYTES = 20 * 1024 * 1024;
const MAX_WATCH_SNAPSHOTS = 250;

function fail(message) { throw new Error(message); }
function identity(workspace) {
  const infoPath = join(workspace, 'study', 'SESSION_INFO.json');
  if (!existsSync(infoPath)) return { task_id: basename(workspace), protocol_version: 'unspecified' };
  const info = JSON.parse(readFileSync(infoPath, 'utf8'));
  if (!/^[A-Z0-9-]{3,30}-T[12]$/.test(info.task_id ?? '')) fail('Invalid task identity in SESSION_INFO.json');
  return info;
}
export function walkFiles(directory) {
  const files = [];
  function walk(folder) {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      if (ignored.has(entry.name)) continue;
      if (sensitive.test(entry.name)) continue;
      const path = join(folder, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isSymbolicLink()) continue;
      else if (entry.isFile() && allowedExtensions.test(entry.name)) files.push(path);
    }
  }
  walk(directory);
  if (files.length > MAX_FILES) fail(`Capture limit exceeded: more than ${MAX_FILES} files`);
  let bytes = 0;
  for (const path of files) {
    const size = statSync(path).size;
    if (size > MAX_FILE_BYTES) fail(`Capture limit exceeded: ${relative(directory, path)} is over 2 MiB`);
    bytes += size;
  }
  if (bytes > MAX_SNAPSHOT_BYTES) fail('Capture limit exceeded: project files total over 20 MiB');
  return files.sort((a, b) => {
    const left = relative(directory, a).replaceAll('\\', '/');
    const right = relative(directory, b).replaceAll('\\', '/');
    return left < right ? -1 : left > right ? 1 : 0;
  });
}
function snapshot(workspace, output) {
  if (!existsSync(workspace) || !statSync(workspace).isDirectory()) fail('Workspace directory is missing');
  if (isInside(workspace, output)) fail('Snapshot output must be outside the workspace');
  if (existsSync(output)) fail('Snapshot destination already exists; use a fresh destination');
  const files = walkFiles(workspace);
  const hash = createHash('sha256');
  // Stage beside the destination and rename at the end, so an interrupted or locked read never leaves
  // a half-written snapshot that looks complete.
  mkdirSync(dirname(output), { recursive: true, mode: 0o700 });
  const staging = join(dirname(output), `.${basename(output)}.partial-${randomUUID()}`);
  mkdirSync(staging, { mode: 0o700 });
  try {
    const manifest = [];
    for (const file of files) {
      const name = relative(workspace, file).replaceAll('\\', '/');
      const data = readFileSync(file);
      hash.update(name).update('\0').update('file\0').update(data).update('\0');
      const destination = join(staging, name);
      mkdirSync(dirname(destination), { recursive: true, mode: 0o700 });
      writeFileSync(destination, data, { mode: 0o600 });
      manifest.push({ path: name, kind: 'file', sha256: createHash('sha256').update(data).digest('hex') });
    }
    const info = identity(workspace);
    const result = { workspace: info.task_id, protocol_version: info.protocol_version, capture_revision: CAPTURE_REVISION,
      captured_at: new Date().toISOString(), os: process.platform,
      snapshot_sha256: `sha256:${hash.digest('hex')}`, files: manifest };
    writeFileSync(join(staging, 'SNAPSHOT_MANIFEST.json'), JSON.stringify(result, null, 2) + '\n', { mode: 0o600 });
    renameSync(staging, output);
    console.log(JSON.stringify({ output, snapshot_sha256: result.snapshot_sha256, file_count: files.length }, null, 2));
    return result;
  } finally { if (existsSync(staging)) rmSync(staging, { recursive: true, force: true }); }
}
function treeHash(workspace) {
  const hash = createHash('sha256');
  for (const path of walkFiles(workspace)) {
    hash.update(relative(workspace, path).replaceAll('\\', '/')).update('\0')
      .update('file\0').update(readFileSync(path)).update('\0');
  }
  return hash.digest('hex');
}


export function runCapture(command, args) {
if (command === 'snapshot') {
  const [workspaceText, outputText] = args;
  if (!workspaceText || !outputText) fail('Usage: natural_kit.mjs snapshot WORKSPACE NEW_OUTPUT_DIRECTORY');
  snapshot(resolve(workspaceText), resolve(outputText));
} else if (command === 'watch') {
  const [workspaceText, outputText] = args;
  if (!workspaceText || !outputText) fail('Usage: natural_kit.mjs watch WORKSPACE NEW_OUTPUT_DIRECTORY');
  const workspace = resolve(workspaceText), output = resolve(outputText);
  if (!existsSync(workspace) || !statSync(workspace).isDirectory()) fail('Workspace directory is missing');
  if (isInside(workspace, output)) fail('Capture output must be outside the participant workspace');
  if (existsSync(output)) fail('Use a fresh capture output directory');
  mkdirSync(output, { recursive: true, mode: 0o700 });
  let last = '', count = 0, busy = false, consecutiveTransient = 0;
  const info = identity(workspace);
  const health = { started_at: new Date().toISOString(), workspace: info.task_id,
    protocol_version: info.protocol_version, capture_revision: CAPTURE_REVISION, os: process.platform,
    sampling_interval_ms: 2000, status: 'running', snapshot_count: 0, last_snapshot_at: null,
    last_check_at: null, transient_retries: 0, last_transient: null, errors: [] };
  const saveHealth = () => {
    const file = join(output, 'CAPTURE_HEALTH.json');
    const temporary = `${file}.${randomUUID()}.tmp`;
    try {
      writeFileSync(temporary, JSON.stringify(health, null, 2) + '\n', { mode: 0o600 });
      renameSync(temporary, file);
    } catch (error) {
      // A reader holding the file open on Windows blocks replacement; the next tick writes it again.
      if (existsSync(temporary)) rmSync(temporary, { force: true });
      if (!isTransient(error)) throw error;
    }
  };
  saveHealth();
  const check = () => {
    if (busy) return;
    busy = true;
    try {
      const current = treeHash(workspace);
      if (current !== last) {
        if (count >= MAX_WATCH_SNAPSHOTS) fail(`Capture stopped at ${MAX_WATCH_SNAPSHOTS} snapshots; notify researcher`);
        const folder = join(output, `S${String(count + 1).padStart(4, '0')}`);
        snapshot(workspace, folder);
        count += 1;
        last = current;
        health.snapshot_count = count;
        health.last_snapshot_at = new Date().toISOString();
        health.status = 'running';
      }
      consecutiveTransient = 0;
    } catch (error) {
      if (isTransient(error) && consecutiveTransient < 30) {
        // Retry on the next tick; only a lock lasting a full minute becomes a recorded capture error.
        consecutiveTransient += 1;
        health.transient_retries += 1;
        health.last_transient = { at: new Date().toISOString(), code: error.code, message: error.message };
      } else {
        health.status = 'error';
        health.errors.push({ at: new Date().toISOString(), message: error.message });
        console.error(`Capture warning: ${error.message}`);
        consecutiveTransient = 0;
      }
    }
    health.last_check_at = new Date().toISOString();
    try { saveHealth(); } catch (error) { console.error(`Capture warning: ${error.message}`); }
    busy = false;
  };
  check();
  // The study extension stops the watcher by creating this file (signals do not reach children on Windows).
  const stopFile = process.env.STUDY_STOP_FILE;
  const timer = setInterval(() => { if (stopFile && existsSync(stopFile)) stop(); else check(); }, 2000);
  let stopping = false;
  const stop = () => {
    if (stopping) return; stopping = true;
    clearInterval(timer);
    health.stopped_at = new Date().toISOString();
    if (health.status === 'running') health.status = 'stopped';
    try { saveHealth(); } catch {}
    process.exit(0);
  };
  // SIGHUP is raised when the terminal window is closed (Windows allows ~10 s to finish); SIGBREAK is Ctrl+Break.
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) { try { process.once(signal, stop); } catch {} }
  console.log(`Watching ${workspace}. Save this terminal output and stop with Ctrl+C after the task.`);
} else fail('Usage: capture.mjs watch WORKSPACE NEW_OUTPUT_DIRECTORY | snapshot WORKSPACE NEW_OUTPUT_DIRECTORY');
}

if (isMainModule(import.meta.url)) {
  runCapture(process.argv[2], process.argv.slice(3));
}
