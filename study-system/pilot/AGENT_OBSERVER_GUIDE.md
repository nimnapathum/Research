# Natural-task Antigravity conversation observer

Introduced in **natural-2026-10-13-r3**. The r3 ZIP contains `study/agent-observer.mjs`; r2 packages remain frozen and do not gain this script on redownload. Create a fresh synthetic participant for the observer rehearsal.

## Participant steps

From the extracted project terminal, replacing TASK-ID with the portal's exact task ID:

```sh
node study/agent-observer.mjs setup ../TASK-ID-agent
```

This adds `study-natural-observer` to workspace `.agents/hooks.json`, preserving other named hooks. It does not change global hooks. Confirm it is enabled in the agent panel's Customizations → Hooks view. If the running IDE does not recognise the new workspace configuration, use its normal reload/reopen procedure before coding and verify the hook in the UI.

Run this in that terminal and leave it open:

```sh
node study/agent-observer.mjs watch
```

Start a **fresh task conversation after setup**, start the code watcher in another terminal, and start screen recording before the first prompt. After the first response, check:

```sh
node study/agent-observer.mjs status
```

`transcript_records` should be above zero and `errors` should be empty. Read the captured sample and confirm it includes the actual prompt and response. Records can include system/tool material, so a nonzero record count alone does not prove prompt coverage. If no records arrive, tell the researcher, preserve the conversation through the approved fallback, and record the gap.

At completion stop editing and wait for the agent to be idle. Save final code and the rating as usual, then stop both watchers with Ctrl+C. Inspect `TASK-ID-agent/AGENT_CAPTURE_HEALTH.json`. Upload `TASK-ID-agent/AGENT_TRANSCRIPT.jsonl` in the portal's **Agent transcript** slot. Keep the whole agent folder until the researcher verifies it; it contains source transcript revisions and manifests for cross-checking.

## What the observer collects

- Raw records from the transcript paths supplied by hooks for fresh registered study conversations. Original fields, including any source timestamps, stay inside `raw`; the implementation does not guess an undocumented prompt schema.
- `observed_at_utc`: when the local observer collected a record or hook event. This is not automatically the user's submission/typing timestamp.
- Conversation/task/version IDs, byte offsets, source-line hashes and revision segment numbers.
- Session start, model invocation start/end, completed tool names, step/invocation numbers, model identifier and idle/stop signals where supplied.
- Counts, errors, rewrites and stopped/no-transcript/degraded status. Transcript record count is not user prompt count; model invocation count is not user prompt count either.

Antigravity documents camelCase metadata including `conversationId`, `workspacePaths` and `transcriptPath`, plus the listed lifecycle events. The observer uses those fields and emits empty JSON to preserve normal execution. [Official hooks documentation](https://www.antigravity.google/docs/hooks/).

## Scope, limits and integrity

The hook performs small metadata writes only. A separate watcher polls transcripts every second; there is no network call from the hook, no permission override and no message injection. It accepts one mounted study workspace and requires a fresh SessionStart. It reads only the reported UUID-specific transcript under the documented Antigravity data roots; it does not scan personal conversation history. Other/custom transcript locations fail with a recorded gap until individually tested and approved.

Complete JSONL lines are captured once by offset. Partial lines wait for completion; a valid final line without a newline is flushed on stop. Rewrites/truncations create separate segments and a warning. Raw source revisions remain in the local conversation folders. A 20 MiB per-source cap, 40 MiB aggregate export cap and ten-conversation cap limit volume; errors affect coverage but never instruct the agent to stop coding. Missing hooks/transcripts cannot report successful collection.

The portal checks task/version linkage and a final health footer/counts for observer exports, shows capture status and saves a SHA-256 receipt. The independent evidence audit also reads that footer. A receipt or healthy record count does not establish that all visible prompts, replies and tools are present. Screen recording and actual-host inspection remain necessary for provenance and verification coding. Raw transcripts may include internal/system/tool records and personal paths; do not treat them as content the participant saw or publish them unreviewed.

## Verification before participant pilots

Synthetic tests cover registration/scope rejection, preserving other hooks, inert output on error, partial-line handling, duplicate prevention, timestamp preservation, rewrites and missing-source status. They do not prove compatibility with the installed Antigravity version or Windows/Linux.

On each intended host, use a synthetic task to make two distinct prompts, get an agent edit and a test run, then stop. Confirm the exact prompts/replies in `raw`, hook timing against the video, source revisions/hashes, final health, portal receipt and researcher retrieval. Record IDE/model/OS versions, source schema and any missing events. Quantitative user-prompt timing requires identifying the actual source timestamp semantics in that rehearsal; use collection time as an interval/proxy only when appropriate. Do not claim precise acceptance latency or automatic mode recognition.

### Live capture check (capture revision `2026-12-05-live-check-v1`)

In the December 2026 pilot, four of six tasks (all on Windows) finished with no agent transcript, and nobody noticed until upload. `status` now checks the live folder instead of printing the health file:

- the watcher polled within the last 15 seconds (a closed terminal fails this);
- a fresh conversation is registered and has hook events (a disabled hook or a missing `node` fails this);
- at least one user prompt is in `AGENT_TRANSCRIPT.jsonl`; the latest one is printed so the participant can confirm it is the prompt they just sent;
- no hook errors were recorded;
- every model in the hook events equals `agent_model` from `SESSION_INFO.json`.

It prints `CAPTURE OK` (exit 0) or `CAPTURE NOT CONFIRMED` with the fixes (exit 1); `status --json` gives the full result. START_HERE makes the check required after the first prompt and again after any restart. The facilitator should see the `CAPTURE OK` line before the participant continues.

### Windows support (capture revision `2026-11-14-windows-v1`)

Packages generated from this revision record `capture_revision` in `SESSION_INFO.json` and in every health file. Earlier ZIPs keep their frozen scripts.

- **Hook command.** Antigravity does not document which shell runs hook commands on Windows. A command beginning with a quoted program path breaks under `cmd.exe /c` without `/s` (outer quotes stripped) and under PowerShell (a quoted string is a value, not a command). Windows hooks therefore run `node "<workspace>\study\agent-observer.mjs" hook <event>`: an unquoted first token plus a quoted script path, which works in `cmd.exe /s`, `cmd.exe` and PowerShell. `node` must be on Antigravity's `PATH`. If Node was installed after Antigravity opened, restart Antigravity. Folder paths containing `" % ! $ \` ^` are refused, because cmd/PowerShell would expand them.
- **Setup self-test.** `setup` runs the configured command through each plausible shell with a harmless `selftest` event and saves `HOOK_SELFTEST.json` in the agent evidence folder. At least one shell must report OK and Node ≥ 24. This proves the command line works, not that Antigravity used that shell; the first-prompt `status` check still confirms real hook events.
- **Path identity.** Hook `workspacePaths` and `transcriptPath` are accepted as plain paths or `file://` URIs. On Windows they are compared case-insensitively, ignoring separator style and trailing slashes. Unrelated paths are still rejected.
- **Closed terminals.** Closing a terminal window kills a watcher without Ctrl+C. The watchers now also stop cleanly on console-close and Ctrl+Break signals where Windows delivers them. If a watcher was killed outright, its health stays `running`. Once it has not polled for 15 seconds, `restart` accepts it and writes `INTERRUPTED_WATCHER.json` beside the old evidence without editing it.
- **File locks.** Editors and antivirus scanners briefly lock files on Windows. The code watcher retries locked/vanishing files on the next tick and records `transient_retries`; only a lock lasting a minute becomes an error. Snapshots are staged and renamed, so a failed copy never leaves a folder that looks complete. JSON writes retry briefly when a reader holds the file.
- **CI.** The `natural-kit` job in `.github/workflows/cross-platform-capture.yml` runs these tests on `windows-latest`, macOS and Ubuntu, including the real cmd/PowerShell launch paths. A real Antigravity-on-Windows rehearsal (P0 gate 1) is still required.

### 18 October 2026 macOS rehearsal finding

The installed Antigravity IDE reported `transcript_full.jsonl` in the same UUID-specific `brain/<conversationId>/.system_generated/logs/` directory where the published hooks example shows `transcript.jsonl`. The original observer rejected that path, yielding zero conversations and records despite working code snapshots. The observer now accepts either exact basename under the registered conversation directory; it still rejects unrelated paths and symlinks. This is a compatibility observation from the actual host, not evidence that every Antigravity build uses the full filename.

If a watcher has already failed, stop it with Ctrl+C and keep its evidence folder. Update the study script only from the tested release, then run `node study/agent-observer.mjs restart ../TASK-ID-agent-retry` from the extracted project. Start `watch` again and use a **fresh** Antigravity conversation. Check that the new health file reports records and no errors, and inspect a private sample against the visible prompts. The earlier conversation has a capture gap and remains a rehearsal deviation; restarting does not retroactively establish its hook events.
