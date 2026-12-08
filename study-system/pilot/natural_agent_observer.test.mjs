import test from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, writeFileSync, appendFileSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { setupObserver, restartObserver, observeHook, TranscriptCollector, validateTranscript,
  pathFromHost, samePath, isInside, hookCommand, selfTestHook, liveStatus, STALE_WATCHER_MS } from './natural_agent_observer.mjs';

const id = '12345678-1234-1234-1234-123456789abc';
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'natural-agent-test-'));
  const workspace = join(root, 'P12345678-T1-natural');
  mkdirSync(join(workspace, 'study'), { recursive: true });
  writeFileSync(join(workspace, 'study/SESSION_INFO.json'), JSON.stringify({ task_id: 'P12345678-T1', protocol_version: 'test-r3' }));
  copyFileSync(fileURLToPath(new URL('./natural_agent_observer.mjs', import.meta.url)), join(workspace, 'study/agent-observer.mjs'));
  const appRoot = join(root, 'antigravity-ide');
  const source = join(appRoot, 'brain', id, '.system_generated/logs/transcript.jsonl');
  mkdirSync(join(source, '..'), { recursive: true });
  writeFileSync(source, '');
  const config = setupObserver(workspace, join(root, 'agent'));
  const input = { conversationId: id, workspacePaths: [workspace], transcriptPath: source, modelName: 'test-model' };
  return { root, workspace, source, config, input, roots: [appRoot] };
}

test('setup preserves other hooks and observer outputs contain no control messages', () => {
  const root = mkdtempSync(join(tmpdir(), 'agent-hooks-'));
  const workspace = join(root, 'P12345679-T1');
  mkdirSync(join(workspace, 'study'), { recursive: true }); mkdirSync(join(workspace, '.agents'));
  writeFileSync(join(workspace, 'study/SESSION_INFO.json'), JSON.stringify({ task_id: 'P12345679-T1', protocol_version: 'r3' }));
  writeFileSync(join(workspace, '.agents/hooks.json'), JSON.stringify({ existing: { enabled: false } }));
  setupObserver(workspace, join(root, 'output'));
  const hooks = JSON.parse(readFileSync(join(workspace, '.agents/hooks.json')));
  assert.deepEqual(hooks.existing, { enabled: false });
  assert.equal(hooks['study-natural-observer'].PreToolUse, undefined);
  assert.doesNotMatch(JSON.stringify(hooks), /injectSteps|auto_approve|permissionOverrides/);
});

test('foreign workspaces, reused conversations and unrelated transcript paths are rejected', () => {
  const f = fixture();
  assert.throws(() => observeHook(f.config, 'invocation_start', f.input, f.roots), /fresh SessionStart/);
  assert.throws(() => observeHook(f.config, 'session_start', { ...f.input, workspacePaths: [f.root] }, f.roots), /different/);
  assert.throws(() => observeHook(f.config, 'session_start', { ...f.input, transcriptPath: join(f.root, 'personal.jsonl') }, f.roots), /outside/);
  assert.throws(() => observeHook(f.config, 'session_start', { ...f.input, workspacePaths: [f.workspace, f.root] }, f.roots), /multi-workspace/);
});

test('complete records are captured once, partial lines wait, timestamps are preserved as raw data', () => {
  const f = fixture();
  observeHook(f.config, 'session_start', f.input, f.roots);
  const collector = new TranscriptCollector(f.config, f.roots);
  writeFileSync(join(f.config.output, 'events', '.publishing.tmp'), '{');
  writeFileSync(join(f.config.output, 'registry', '.publishing.tmp'), '{');
  writeFileSync(f.source, '{"role":"user","content":"Implement a filter","timestamp":"source-time"}\n{"role":"assistant"');
  collector.poll(); collector.poll();
  assert.equal(collector.health.transcript_records, 1);
  appendFileSync(f.source, ',"content":"Done"}\n'); collector.poll();
  const health = collector.finish();
  assert.equal(health.status, 'stopped'); assert.equal(health.transcript_records, 2);
  const rows = readFileSync(collector.path, 'utf8').trim().split('\n').map(JSON.parse);
  const user = rows.find((row) => row.raw?.role === 'user');
  assert.equal(user.raw.timestamp, 'source-time'); assert.match(user.observed_at_utc, /Z$/);
  assert.equal(rows.at(-1).kind, 'capture_health');
});

test('Antigravity IDE transcript_full.jsonl is captured under the same conversation identity', () => {
  const f = fixture();
  const fullPath = join(f.source, '..', 'transcript_full.jsonl');
  renameSync(f.source, fullPath);
  writeFileSync(fullPath, '{"type":"user","content":"rehearsal"}\n');
  observeHook(f.config, 'session_start', { ...f.input, transcriptPath: fullPath }, f.roots);
  const collector = new TranscriptCollector(f.config, f.roots);
  collector.poll();
  assert.equal(collector.finish().transcript_records, 1);
  assert.throws(() => validateTranscript(fullPath.replace('transcript_full.jsonl', 'other.jsonl'), id, f.roots), /outside/);
});

test('a stopped degraded watcher can restart into a fresh folder without overwriting evidence', () => {
  const f = fixture();
  const collector = new TranscriptCollector(f.config, f.roots);
  assert.throws(() => restartObserver(f.workspace, join(f.root, 'agent-retry')), /Stop the previous/);
  collector.finish();
  const restarted = restartObserver(f.workspace, join(f.root, 'agent-retry'));
  assert.equal(restarted.previous_output, f.config.output);
  assert.equal(JSON.parse(readFileSync(join(f.workspace, '.study-observer/config.json'))).output, restarted.output);
  assert.equal(readFileSync(collector.path, 'utf8').split('\n')[0].includes('study_agent_capture'), true);
});

test('transcript rewrites are flagged and both revisions remain in the export', () => {
  const f = fixture(); observeHook(f.config, 'session_start', f.input, f.roots);
  const collector = new TranscriptCollector(f.config, f.roots);
  writeFileSync(f.source, '{"role":"user","content":"first"}\n'); collector.poll();
  writeFileSync(f.source, '{"role":"user","content":"changed"}\n'); collector.poll();
  const health = collector.finish();
  assert.equal(health.status, 'degraded'); assert.equal(health.source_rewrites, 1);
  assert.match(readFileSync(collector.path, 'utf8'), /first/); assert.match(readFileSync(collector.path, 'utf8'), /changed/);
});

test('missing transcript cannot report successful collection and CLI hook returns inert JSON on error', () => {
  const f = fixture(); const collector = new TranscriptCollector(f.config, f.roots);
  assert.equal(collector.finish().status, 'no_transcript');
  const result = spawnSync(process.execPath, [join(f.workspace, 'study/agent-observer.mjs'), 'hook', 'session_start'], { input: '{}', encoding: 'utf8' });
  assert.equal(result.status, 0); assert.equal(result.stdout, '{}\n');
});

test('invalid hook path records only private path metadata for diagnosis', () => {
  const f = fixture();
  const payload = { ...f.input, transcriptPath: join(f.root, 'outside.jsonl'),
    userMessage: 'PRIVATE PROMPT MUST NOT BE LOGGED' };
  const result = spawnSync(process.execPath, [join(f.workspace, 'study/agent-observer.mjs'), 'hook', 'session_start'],
    { input: JSON.stringify(payload), encoding: 'utf8' });
  assert.equal(result.status, 0); assert.equal(result.stdout, '{}\n');
  const errors = readdirSync(join(f.config.output, 'hook-errors'));
  assert.equal(errors.length, 1);
  const recorded = readFileSync(join(f.config.output, 'hook-errors', errors[0]), 'utf8');
  assert.match(recorded, /outside.jsonl/);
  assert.doesNotMatch(recorded, /PRIVATE PROMPT/);
});

test('a transcript symlink to a personal file is rejected', (t) => {
  const f = fixture();
  const otherId = '12345678-1234-1234-1234-123456789abd';
  const path = join(f.roots[0], 'brain', otherId, '.system_generated/logs/transcript.jsonl');
  mkdirSync(join(path, '..'), { recursive: true });
  try { symlinkSync(f.source, path); }
  catch (error) { if (error.code === 'EPERM') return t.skip('symlinks need Developer Mode on Windows'); throw error; }
  assert.throws(() => validateTranscript(path, otherId, f.roots), /regular file/);
});

test('Windows path identity ignores drive-letter case, separators, trailing slashes and file URIs', () => {
  assert.equal(pathFromHost('file:///c%3A/Users/Ana%20B/P1-T1', 'win32'), 'c:\\Users\\Ana B\\P1-T1');
  assert.equal(pathFromHost('c:/Users/Ana B/P1-T1/', 'win32'), 'c:\\Users\\Ana B\\P1-T1');
  assert.ok(samePath('C:\\Users\\Ana B\\P1-T1', 'c:\\users\\ana b\\p1-t1\\', 'win32'));
  assert.ok(!samePath('/Users/ana/P1-T1', '/Users/Ana/P1-T1', 'linux'));
  assert.ok(isInside('C:\\Users\\a\\P1-T1', 'c:\\users\\A\\p1-t1\\out', 'win32'));
  assert.ok(!isInside('C:\\Users\\a\\P1-T1', 'C:\\Users\\a\\P1-T1-agent', 'win32'));
  assert.ok(!isInside('C:\\Users\\a\\P1-T1', 'D:\\P1-T1', 'win32'));
});

test('Windows hook command starts with an unquoted program so cmd.exe and PowerShell both run it', () => {
  const command = hookCommand('C:\\Users\\Ana B\\Downloads\\P1-T1\\study\\agent-observer.mjs', 'session_start', { platform: 'win32' });
  assert.equal(command, 'node "C:\\Users\\Ana B\\Downloads\\P1-T1\\study\\agent-observer.mjs" hook session_start');
  for (const bad of ['C:\\100%\\x.mjs', 'C:\\a"b\\x.mjs', 'C:\\$env\\x.mjs', 'C:\\wow!\\x.mjs']) {
    assert.throws(() => hookCommand(bad, 'session_start', { platform: 'win32' }), /Move the study folder/);
  }
  assert.match(hookCommand("/Users/o'neil/x.mjs", 'agent_stop', { platform: 'darwin', nodePath: '/opt/node' }), /^'\/opt\/node' '\/Users\/o'\\''neil\/x\.mjs' hook agent_stop$/);
});

test('hook events and transcripts reported as file:// URIs are accepted for the study workspace', () => {
  const f = fixture();
  const input = { ...f.input, workspacePaths: [pathToFileURL(f.workspace).href], transcriptPath: pathToFileURL(f.source).href };
  observeHook(f.config, 'session_start', input, f.roots);
  observeHook(f.config, 'tool_completed', f.input, f.roots);
  assert.equal(readdirSync(join(f.config.output, 'events')).length, 2);
});

test('setup self-test runs the configured hook command through the host shell without recording evidence', () => {
  const f = fixture();
  const results = selfTestHook(f.workspace);
  assert.ok(results.length >= 1);
  assert.ok(results.some((result) => result.ok), JSON.stringify(results));
  assert.equal(readdirSync(join(f.config.output, 'events')).length, 0);
  assert.equal(readdirSync(join(f.config.output, 'hook-errors')).length, 0);
});

test('a watcher killed by closing its terminal can be restarted once stale, without editing its evidence', () => {
  const f = fixture();
  const collector = new TranscriptCollector(f.config, f.roots);
  collector.poll();
  const healthPath = join(f.config.output, 'AGENT_CAPTURE_HEALTH.json');
  const before = readFileSync(healthPath, 'utf8');
  assert.throws(() => restartObserver(f.workspace, join(f.root, 'agent-retry')), /Stop the previous/);
  const restarted = restartObserver(f.workspace, join(f.root, 'agent-retry'), () => Date.now() + STALE_WATCHER_MS + 1000);
  assert.equal(restarted.previous_interrupted, true);
  assert.equal(readFileSync(healthPath, 'utf8'), before);
  assert.match(readFileSync(join(f.config.output, 'INTERRUPTED_WATCHER.json'), 'utf8'), /terminal closed/);
});

test('live status blocks until a prompt is captured from a polling watcher with the study model', () => {
  const f = fixture();
  const info = { agent_model: 'test-model' };
  const before = liveStatus(f.config, info);
  assert.equal(before.ok, false);
  assert.match(before.problems.join(' '), /watcher has not started/);
  const collector = new TranscriptCollector(f.config, f.roots);
  collector.poll();
  const noConversation = liveStatus(f.config, info);
  assert.equal(noConversation.ok, false);
  assert.match(noConversation.problems.join(' '), /No study conversation is registered/);
  observeHook(f.config, 'session_start', f.input, f.roots);
  writeFileSync(f.source, JSON.stringify({ type: 'USER_INPUT', content: '<USER_REQUEST>\nAdd the topic filter\n</USER_REQUEST>' }) + '\n');
  collector.poll();
  const ok = liveStatus(f.config, info);
  assert.equal(ok.ok, true, ok.problems.join(' '));
  assert.equal(ok.prompts_captured, 1);
  assert.equal(ok.latest_prompt, 'Add the topic filter');
  assert.deepEqual(ok.models_seen, ['test-model']);
  const wrongModel = liveStatus(f.config, { agent_model: 'gemini-3.8-flash-high' });
  assert.equal(wrongModel.ok, false);
  assert.match(wrongModel.problems.join(' '), /this study uses gemini-3.8-flash-high/);
  const stale = liveStatus(f.config, info, () => Date.now() + STALE_WATCHER_MS + 5000);
  assert.match(stale.problems.join(' '), /stopped polling/);
  collector.finish();
  assert.match(liveStatus(f.config, info).problems.join(' '), /not running/);
});
