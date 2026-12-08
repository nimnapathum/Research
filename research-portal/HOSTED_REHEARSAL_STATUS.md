> **Short version:** [docs/portal-and-deployment.md](../docs/portal-and-deployment.md).

# Hosted natural-study rehearsal and pilot gate

Updated 18 October 2026. The hosted portal at **https://nimnapathum.tech** is running the natural-task protocol (`natural-2026-10-13-r3`) from isolated release `/srv/security-trust/releases/f83c14b-r1` (application commit `f83c14b`). Newly generated task packages use work-orientation revision `2026-10-18-v3` and stimulus revision `2026-10-18-api-contrast-v1`; previously downloaded packages remain frozen. The older checkout at `/srv/security-trust/Research` and prior release `/srv/security-trust/releases/2115b65` remain available.

The current release includes the revised task contrast, researcher code timeline, phase-specific cohort analytics, participant analysis, and append-only reviewed security outcomes. Existing participant accounts were labelled `legacy` by migration `004`; new accounts choose `rehearsal`, `pilot`, or `main`. Migration `005` stores reviewed outcomes. Use a new participant assignment to receive the revised package; an existing cached ZIP cannot change. See [CURRENT_STUDY.md](../archive/2026-10-natural-r3/CURRENT_STUDY.md).

## Next release: November 2026 refinements (prepared, not yet deployed)

Prepared 4 December 2026 from the design refinements in [DESIGN_REFINEMENTS_2026-11.md](../archive/2026-10-natural-r3/DESIGN_REFINEMENTS_2026-11.md). Not live until it is merged to `origin/main` and `scripts/deploy-hosted.sh` reports success. It contains:

- Migration `006_post_study_stage.sql`, which adds a `post_study` questionnaire stage. The deploy script applies it with `npm run db:migrate`. It only widens a check constraint; existing rows are unchanged.
- Post-study forms open only after the participant's after-both form is saved, both in the API and on the dashboard and forms pages.
- A draft `security-recognition-check` form (R4). The deploy script does **not** seed forms. After a successful deploy, run `npm run db:seed` once as `studyapp` in the new release's `research-portal` directory. The seed is idempotent. The form stays a **draft** and participants never see it until a researcher publishes it, which should happen only after supervisor/ethics agreement. The answer key stays in `study-system/instruments/NATURAL_SECURITY_CHECK.md`.
- Task packages with capture revision `2026-11-14-windows-v1` (superseded by `2026-12-05-live-check-v1` below), which adds Windows-safe hooks, a hook self-test, stale-watcher restart and lock-tolerant snapshots, plus the `STUDY_AGENT_SECURITY_GUIDANCE` switch (default `include`). ZIPs that were already generated stay frozen with the old scripts, so give a new assignment to anyone who needs the Windows kit.

Added 5 December 2026 after the pilot data review (same release, also not yet deployed):

- **Researcher analysis workbook.** *Analytics → Download analysis workbook (Excel)* builds an .xlsx for one study phase with `study-system/analysis/natural_workbook.py` (python3 on the host, read-only over the evidence).
- **Counterbalancing per phase.** All three pilot participants got exploration first, because two rehearsal (legacy) accounts had used the first slots of the shared allocation group. The allocator now stores each session's study phase and gives each new participant the least-used project/condition sequence **within that phase**, so every four participants of a phase receive all four sequences. The portal passes the phase and earlier same-phase accounts; older bridge sessions are labelled on the first new reservation.
- **Capture revision `2026-12-05-live-check-v1`.** `node study/agent-observer.mjs status` is now a live go/no-go check: `CAPTURE OK` needs a watcher that polled in the last 15 s, a registered conversation, hook events, at least one captured prompt (shown so the participant can match it), no hook errors and only the study model. START_HERE makes the check required after the first prompt. Four of six pilot tasks (all Windows) had no transcript; this check would have stopped each of them at the first prompt.
- **One fixed agent model.** Kits record `agent_model` in `SESSION_INFO.json` (default `gemini-3.8-flash-high`, override with `STUDY_AGENT_MODEL` in the portal environment). START_HERE names it, `status` refuses other models, and the workbook flags tasks or phases with more than one model. The pilot mixed flash-high and flash-low.
- **Rating revision `2026-12-05-checks-v1`.** `rate.mjs` prints anchors for 0/50/100, and per feature asks what the participant checked personally (tests, read code, attack input, asked the agent, nothing) and what leaves them unsure. The workbook adds these to the Confidence and Open answers sheets.
- **After-task form version 2.** The mode items are asked per feature. `npm run db:seed` now publishes a changed default form as a new version and archives the old one (responses keep the version they answered). Answers to an earlier version of the same stage still count, so a participant mid-study is not asked again. Run the seed **between sessions**, never while a participant is filling in a form.
- **Wrong-task uploads are refused.** Code-history and final ZIPs are checked read-only against the task before a receipt is issued (other task, swapped ZIPs, final ZIP not matching the uploaded manifest). A transcript slot refuses `AGENT_CAPTURE_MANIFEST.json`, health files, manifests, ratings and a transcript recorded for another task. This needs `python3` on the web host (already required by the workbook); without it the ZIP check is skipped.
- **Task stimulus v2 (`2026-12-05-seeded-v2`, protocol `natural-2026-12-05-r4`).** New kits use the starters in `study-system/projects-v2/`: no security cues in the brief, `AGENTS.md` or stubs, and planted weaknesses in existing helpers (a query helper that pastes `ORDER BY`, a folder check without a separator). Both conditions get identical code. Graded probes (`stimuli/oracle_v2.mjs`) feed a probe score into the workbook. **Do not give v2 kits to participants until the agent-only baseline, supervisor agreement and an ethics check are done** (see [STIMULUS_V2.md](../study-system/stimuli/STIMULUS_V2.md)). If the VM environment file sets `STUDY_AGENT_SECURITY_GUIDANCE=include`, remove that line, or v2 kits will tell the agent the answer. Set `STUDY_STIMULUS=v1` only to reproduce October pilot kits.
- Also not changed on purpose: the pre-task SQL/path recognition items stay hidden in natural mode to avoid priming; the post-study code-reading check covers them once published. The nothing-vulnerable outcome problem is addressed by stimulus v2 above.

After deploying, run `npm run db:seed` (as above) so after-task version 2 is published, then run the smoke checks below from the new release directory. Download one new package and check that `study/SESSION_INFO.json` shows `capture_revision: 2026-12-05-live-check-v1` and the expected `agent_model`. Finally, update the first paragraph of this file with the release path and commit.

## What is working now

The API and web services are active. Public login returns HTTP 200 and private researcher routes redirect without a session. A disposable hosted test passed both task ZIP downloads, package freezing, both after-task forms, **six evidence receipts per task**, both submissions, the final form, researcher Drive-link entry, code-inspection page, cohort and participant analytics pages, and archive/hash audits. The assessment API is registered and local validation tests pass; no real reviewed outcomes have been entered for hosted participants. The portal did not execute participant code. The test does not establish the quality of a real Google Meet recording or actual Antigravity capture.

The services use private directories `/srv/security-trust/study-data`, `/srv/security-trust/evidence`, and `/srv/security-trust/packages` owned by `studyapp`. The latest pre-deployment PostgreSQL dump, private data archive, environment file, and service overrides are in `/srv/security-trust/backups/20261018-analytics-predeploy` (root-only). Evidence and SQLite state must be included in later backups; the database dump alone is incomplete.

## Your self-rehearsal on the real participant computer

1. Sign in at the hosted site with a researcher username (for example `firstuser`; the login field is a **username**, not an email address). If the password is forgotten, use `npm run admin:reset-password -- firstuser` from the deployed `research-portal` directory as `studyapp`; read the generated mode-0600 credential file over SSH, sign in, and change the password. Do not send the password through chat or add it to Git.
2. In **Researcher → Participants**, create one account clearly labelled `SELF REHEARSAL`. Record its assigned code and temporary password in the approved private researcher log. This account and its data must stay out of pilot analysis. Do not reuse its code for a real participant.
3. On the actual participant computer, sign in as that participant. Complete the neutral pre-task form. Start Task 1, download its `-natural.zip`, and extract it. Open **only the extracted project folder** in Antigravity. Follow `study/START_HERE.md` and the task page. Use the neutral practice first, as described in [NATURAL_PRACTICE.md](../study-system/pilot/NATURAL_PRACTICE.md).
4. Set up the workspace observer, then start its watcher and the code watcher; the researcher starts Google Meet recording **before the first measured prompt**. Use a fresh agent conversation and a small natural edit. After the first response, inspect a raw observer sample for the actual prompt and reply. Run at least one code check. Record the installed IDE/model/OS/Node versions and any setup help or gaps. Follow [AGENT_OBSERVER_GUIDE.md](../study-system/pilot/AGENT_OBSERVER_GUIDE.md).
5. Freeze final code with `study/capture.mjs snapshot`, rate that exact final hash with `study/rate.mjs` before seeing hidden test results, stop the watchers after the agent is idle, and tell the researcher to mark the recording boundary. Upload the six named files shown on the task page. Submit the after-task form and Task 1. Repeat with a new workspace and conversation for Task 2, then complete the final form and interview rehearsal.
6. As researcher, open **Evidence** and download both task records. Compare hashes, add and verify the restricted Drive link, open and play the *real* Meet recording, read the actual conversation and tool actions, inspect initial/changed/final snapshots, and run `python3 study-system/analysis/audit_natural_evidence.py EVIDENCE_TASK_FOLDER`. Log whether agent-origin edits, human checks and final code can actually be reconstructed. The synthetic portal test cannot establish this.

Use [NATURAL_SESSION_RUNBOOK.md](../study-system/pilot/NATURAL_SESSION_RUNBOOK.md) for timing, neutral facilitator wording, data-quality decisions and session closure. Record pass/fail with observed file or timestamp on the actual host. If the tested IDE/OS combination changes, repeat its capture check.

## Gate before inviting pilot participants

The web path is ready for **self-rehearsal**. Real participant pilots require these remaining checks:

- Complete and log the real Antigravity/recording rehearsal above, including Meet recording playback and restricted link access, actual prompt/reply coverage, tool activity, and correct task timestamps.
- Run the security adjudication rehearsal on secure and vulnerable SQL-injection and path-traversal reference implementations, then on the self-rehearsal final code. Keep attack fixtures and expected labels outside participant packages. Record reviewer disagreements and tool blind spots.
- Confirm the approved consent and data-retention wording covers this natural workflow, screen/video, raw agent transcript, local snapshots, hosted storage, interview and withdrawal. The researcher has reported ethics approval; check the exact approved materials against the deployed flow.
- Freeze the pilot version of task cards, forms, IDE/model settings and allowed variation. Separate rehearsal records from pilot analysis. Treat observed interaction mode as coded evidence, not as a fact proved by the assigned condition.
- Put the hosted VM on a supported security-update path before collecting identifiable recordings: it is Ubuntu 20.04 and `pro status` reports **not attached** to Ubuntu Pro. [Canonical says 20.04 standard security maintenance ended in May 2025](https://ubuntu.com/20-04). Upgrade/rebuild the VM or attach an eligible Ubuntu Pro subscription, then repeat the hosted smoke checks.
- Establish and test an encrypted backup and restore procedure covering PostgreSQL, `study-data`, `evidence`, `packages`, and the secret environment file under the approved retention rules. A local one-time dump is not a recovery plan.

Do not treat the portal **Analytics** page as the final research analysis. Natural-task outcomes require independent, metadata-masked final-code adjudication and the analysis tables in [study-system/analysis/README.md](../study-system/analysis/README.md). If a recording or upload needs replacement, keep the original and log the correction; the portal has no fully audited replacement/waiver flow yet.

## Repeatable hosted checks and rollback

For future pushed releases, use [HOSTED_DEPLOY_SCRIPT.md](HOSTED_DEPLOY_SCRIPT.md) to stage the update, restart the services, and check the hosted login.

Run when no participant is active. The scripts use disposable accounts and remove their evidence; the assignment check briefly reserves and cancels the newest SQLite allocation, so do not create another account concurrently.

```sh
cd /srv/security-trust/releases/CURRENT_RELEASE/research-portal   # the path printed by deploy-hosted.sh
PORTAL_BASE_URL=https://nimnapathum.tech node --env-file=.env scripts/smoke-assignment.mjs
PORTAL_BASE_URL=https://nimnapathum.tech node --env-file=.env scripts/smoke-natural.mjs
```

Run those as `studyapp` on the VM. If deployment fails, the previous checkout and the pre-deployment config copies remain available. Repoint the two systemd release overrides to the previous checkout and restore its environment and Nginx config, then `daemon-reload`, `nginx -t`, and restart/reload services. Do **not** restore the pre-deployment database dump over newer participant data. Reconcile files and schema first.
