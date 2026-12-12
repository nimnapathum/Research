# Running a session

A checklist for the researcher. The detailed participant commands are printed in each kit's `study/START_HERE.md`. The capture tool is described in `study-system/pilot/AGENT_OBSERVER_GUIDE.md`.

## Before recruiting

- [ ] Ethics: the approved information sheet covers screen recording, agent transcripts, code snapshots, hosted storage and the interview, and says that the security of the final code is assessed.
- [ ] Agent-only baseline done and inside the 20–80% gate ([Task materials](task-materials.md)).
- [ ] Repository private (it describes the planted weaknesses).
- [ ] Portal deployed, `npm run db:seed` run, smoke checks passed ([Portal and deployment](portal-and-deployment.md)).
- [ ] One full self-rehearsal on a real participant-type computer (Windows and macOS): download, capture check, rating, upload, then retrieve and replay the evidence.

## Before each session

- [ ] Create the participant account in **Researcher → Participants** with the right phase (`pilot` or `main`). Never reuse a rehearsal account.
- [ ] Note the consent reference, operating system, Antigravity version and start time. Keep names out of code and analysis files.
- [ ] Tell the participant: "You may use any documentation and tools, inspect or change code, and ask the agent anything. We are studying the process, not grading you."
- [ ] Run the 5-minute practice (`study-system/pilot/NATURAL_PRACTICE.md`). It must not teach SQL or path security.

## During each task

1. The participant reads the brief and orientation on the portal, downloads the ZIP and opens **only the project folder** in Antigravity.
2. They set up the observer (`node study/agent-observer.mjs setup ...`), start the observer and the code watcher, and select the model named in `START_HERE.md`.
3. Start the Meet recording, then the participant sends the first prompt in a **fresh conversation**.
4. After the first reply: `node study/agent-observer.mjs status`. Continue only on **CAPTURE OK** with the prompt they just sent. On **CAPTURE NOT CONFIRMED**, fix the listed cause (restart the watcher, enable the hook, start a new conversation, switch the model) and check again.
5. The time limit is 30 minutes. Help only with setup. If asked "is this secure?", answer: "Use whichever checks you would normally use; we will discuss it after the tasks."
6. At "I would submit" or the time limit, the participant freezes the code (`study/capture.mjs snapshot`) and rates it (`study/rate.mjs`). Note whether they stopped by choice or at the time limit.
7. Wait until the agent is idle, then stop both watchers. The participant uploads the 6 files and fills in the after-task form.

### With the Study Companion (protocol r5)

The participant installs `study-companion.vsix` from the task page once. The guide then replaces steps 2, 4, 6 and 7 above.

- **Start collection** sets up and starts both collectors. Check that the hook self-test shows OK and that `study-natural-observer` is enabled.
- **Check capture** runs after the first reply. Building unlocks only on OK.
- **Finish building** saves `TASK-final`.
- In the review, the participant opens the diffs, decides on each part and applies the decisions. **Finish review** saves `TASK-review`.
- The participant fills in the rating in the guide.
- **Stop collection and upload** sends all 9 files and shows a receipt for each.

If the editor reloads, the extension restarts any stopped collector into a fresh folder and keeps the old one. A restarted agent observer needs a new conversation and another capture check. If the extension fails, fall back to the r4 scripts in `study/`.

## After both tasks

- [ ] The after-both form is complete.
- [ ] Replay interview: pick moments by the codebook rules (`study-system/instruments/NATURAL_CODEBOOK.md`), including moments with no checks. Questions are in `study-system/instruments/NATURAL_INTERVIEW_GUIDE.md`.
- [ ] Debrief, explaining the planted weaknesses.
- [ ] Store the Meet recording in the researcher's own storage.

## Closing checks per task

- [ ] Task ID, assignment and final code hash agree across the rating, manifest and final ZIP.
- [ ] The transcript contains the real prompts and agent actions, and the code history has snapshots.
- [ ] `python3 study-system/analysis/audit_natural_evidence.py TASK_FOLDER` passes, and its output is saved.
- [ ] Log every gap with its time. Never recreate or replace missing evidence with new material; a corrected file is a new, labelled version.
