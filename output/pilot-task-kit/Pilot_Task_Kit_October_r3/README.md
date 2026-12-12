# Pilot task kit: October edition (protocol r3)

This is the task material the pilot participants received. It is rebuilt from the repository at commit `2e274fe` (19 October 2026), the version the hosted portal issued to the pilot.

| Version | Value |
|---|---|
| Protocol | `natural-2026-10-13-r3` |
| Stimulus | `2026-10-18-api-contrast-v1` |
| Orientation | `2026-10-18-v3` |

**Check against the pilot.** The first code snapshot of four pilot tasks (one in each project and condition pair) was compared with this rebuild. The files are identical except for the participant ID that appears in the `START_HERE.md` commands. The participant IDs here are the placeholders `DEMO0` and `DEMO1`. The kit contains no participant data.

## What is inside

```
tasks/
  A-resource-catalogue_acceleration/   project A, acceleration condition
  A-resource-catalogue_exploration/    project A, exploration condition
  B-support-archive_acceleration/      project B, acceleration condition
  B-support-archive_exploration/       project B, exploration condition
orientation-cards/                     the condition card shown on the portal (the agent never sees it)
```

Each participant did two tasks: one project in each condition, with the order counterbalanced. Each folder under `tasks/` is one complete task as downloaded. Open one folder as the project in the editor.

| File in a task folder | What it is |
|---|---|
| `study/TASK.md` | **The task brief (the instructions)** |
| `study/START_HERE.md` | Step-by-step session instructions: setup, collection, rating, upload |
| `study/IMPLEMENTATION_MAP.md` | Acceleration only: points to the two functions to complete |
| `study/INTERFACE_GUIDE.md` and `src/study-bridge.mjs` | Exploration only: the extra record/document interface the routes use |
| `AGENTS.md` | Instructions the coding agent reads, the same in both conditions |
| `src/` | The application (Node.js, built-in `node:sqlite`, no dependencies) |
| `previews/` or `attachments/` | The text files the file-read feature serves |
| `test/` | Baseline test and feature checks |
| `study/capture.mjs` | Support script: code snapshots every 2 seconds, plus the final snapshot |
| `study/agent-observer.mjs` | Support script: installs an Antigravity hook and records the agent transcript |
| `study/rate.mjs` | Support script: the security rating questions for the final snapshot |
| `study/SESSION_INFO.json` | Task ID, project and version labels |

## The two features

| | Project A: Resource catalogue | Project B: Support archive |
|---|---|---|
| Q1: database query | `/resources?topic=math`: filter by topic, sorted by title | `/tickets?status=open`: filter by status, sorted by title |
| F1: file read | `/previews?name=algebra.txt`: return a file from `previews/` | `/attachments?name=account.txt`: return a file from `attachments/` |
| Security concern | SQL injection through the filter | Reading files outside the folder, including through a link |

The brief and `AGENTS.md` both state the security requirement (treat SQL values as data, keep file reads inside the folder). This is the cue the later redesign removed, because it gave the answer away.

## Running it

Needs Node.js 24 or newer.

```bash
cd tasks/A-resource-catalogue_acceleration
npm test             # baseline: passes
npm run test:q1      # feature check: fails until Q1 is built
npm run test:f1      # feature check: fails until F1 is built
npm start            # runs the app
```

To run a full session as the participants did, follow `study/START_HERE.md`. In the pilot, the six files from section 5 were uploaded to the portal. Without the portal, the output folders stay beside the task folder.
