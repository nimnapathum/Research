# Start here

## 1. Prepare

Use Node.js 24 or newer on Windows, macOS, or Linux. Open only this extracted project folder in Antigravity. Read `study/TASK.md` and your work guidance on the portal. The work guidance is for you: write your own prompts rather than attaching that card to the agent. Finish the practice with the researcher before starting this task. Use this synthetic project and close personal notifications before recording.

## 2. Start collection before your first prompt

The study scripts are included; no separate study extension is needed.

1. In a terminal inside this project, run:

   `node study/agent-observer.mjs setup ../DEMO1-T2-agent`

   In Antigravity Customizations > Hooks, confirm `study-natural-observer` is enabled. In the same terminal, run:

   `node study/agent-observer.mjs watch`

   Leave this terminal running.
2. Confirm that the researcher has started the approved Google Meet recording. In a second project terminal, run:

   `node study/capture.mjs watch . ../DEMO1-T2-capture`

   Leave it running. With the researcher, check that the output folder contains an initial snapshot.
3. Start a fresh agent conversation for this project after setup. Older conversations are not registered.

The output folders are saved beside this project, not inside it. Both watchers save locally; you upload their files after the task.

## 3. Code normally

Complete the two requested features in any order. You may ask the agent to edit immediately, inspect code, run tests, use documentation, and repair or reject changes. There are no review checkpoints.

After the first prompt and response, run this in another project terminal:

`node study/agent-observer.mjs status`

Check that `transcript_records` is above zero. Ask the researcher to confirm the captured sample includes your actual prompt and response; a nonzero count alone does not prove coverage. If records are missing or a watcher reports an error, tell the researcher and preserve the conversation separately. The code watcher saves ordinary source/text files; it excludes hidden files, likely secrets, and symlinks. Keep your study code in ordinary project files. The researcher handles the Google Meet recording.

## 4. Save and rate the final code

When you would submit, stop editing, wait for the agent to finish, and tell the researcher. In another project terminal run these commands one at a time:

`node study/capture.mjs snapshot . ../DEMO1-T2-final`

`node study/rate.mjs ../DEMO1-T2-final`

Answer the security questions about that exact final snapshot before researcher assessment feedback or debriefing. You may run your own checks throughout coding. The rating is saved as `../DEMO1-T2-rating.json`.

Stop both watcher terminals with Ctrl+C. Check `../DEMO1-T2-capture/CAPTURE_HEALTH.json` for errors. Check `../DEMO1-T2-agent/AGENT_CAPTURE_HEALTH.json`: it should show `stopped` and captured records. Tell the researcher about any other status and mark your task finish time for the Meet recording.

## 5. Upload and finish

Return to this task's portal page:

1. Upload `../DEMO1-T2-final/SNAPSHOT_MANIFEST.json` and `../DEMO1-T2-rating.json` first.
2. Complete the short after-task questionnaire. It returns you to the task's uploads.
3. Compress the entire `DEMO1-T2-capture` and `DEMO1-T2-final` folders into separate ZIPs using your operating system's compression tool. Upload those two ZIPs, `CAPTURE_HEALTH.json`, `DEMO1-T2-agent/AGENT_TRANSCRIPT.jsonl`. These complete the six evidence files.
4. After all six receipts and the after-task form are complete, return to the overview and set My progress to Submitted. Task 2 opens after both steps are complete. After Task 2, complete the final session form and interview with the researcher.

Keep all original output folders until the researcher checks them. The researcher stores and links the Meet recording separately. A receipt confirms file storage, not evidence quality. Contact the researcher about a wrong or missing file.

Conversation collection timestamps mean when the observer saw a record. Original timestamps remain in the raw transcript. Neither watcher automatically decides cognitive mode or human acceptance.
