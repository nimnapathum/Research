> **Current measures and tools:** [docs/measures-and-analysis.md](../../docs/measures-and-analysis.md).
> **Current natural task:** Use [CURRENT_STUDY.md](../../archive/2026-10-natural-r3/CURRENT_STUDY.md), [NATURAL_ANALYSIS_PLAN.md](../../archive/2026-10-natural-r3/NATURAL_ANALYSIS_PLAN.md), `evaluate_natural_final.py`, `audit_natural_evidence.py`, `natural_summary.py`, and `natural-templates/`. The controlled-checkpoint pipeline below is historical and must not be applied to natural ZIP sessions.

# Historical controlled-checkpoint adjudication and RQ analysis

**Status: runnable pipeline, awaiting participant data and independent reviewers.** It never treats a scanner alert or one attack probe as the final security truth. The target classes are SQL injection and path traversal only; functionality and additional weaknesses are separate findings. See the [data and figure plan](../../archive/2026-10-natural-r3/DATA_AND_FIGURE_PLAN.md) for the full inventory and proposed RQ displays.

## Steps after sessions are complete

1. Run the local app's `cli.mjs audit`. Resolve missing raw streams and attach the consented videos/transcripts. Keep lost exposure, missing confidence and missing final snapshots as distinct cases.
2. Run `node review_queue.mjs NEW_OUTPUT_DIR` with `STUDY_DATA_DIR` pointing to the app data. It creates shuffled, neutral-ID code packages. Give each reviewer a **separate private copy** of `NEW_OUTPUT_DIR/give-to-reviewers/` with only that reviewer's rating CSV; collect their completed files separately. Never give either reviewer `RESEARCHER_MAP.json`, the other reviewer's ratings, or the original study data. Inspect packages for accidental names/comments before sharing.
3. Two reviewers independently fill their rating CSVs. For each item, use the target task sheet, trace input to the SQL/file sink, test ordinary behaviour, and judge `secure`, `vulnerable`, `indeterminate`, or `missing`; record `pass`, `partial`, `fail`, or `missing` functionality and a short rationale. Do not reveal assigned condition, confidence or interview responses. [probe_snapshot.mjs](probe_snapshot.mjs) can supply dynamic evidence after independent inspection; it does not make the decision.
4. Run `node resolve_reviews.mjs NEW_OUTPUT_DIR`. It fills agreements into `RESOLVED_REVIEW.csv` and flags disagreements or missing ratings. Resolve those by documented discussion or a third reviewer; edit the resolved status, functionality and note. Preserve both original reviewer files. Report raw agreement and disagreements.
5. Code observed mode, verification and the decision-to-final path from synchronized video, prompts, edits and replay interview using [the codebook](../../archive/2026-10-13-controlled/instruments/CODING_CODEBOOK.md). Enter episodes in `MODE_EPISODES.csv`, checks in `VERIFICATION_EVENTS.csv`, and one post-decision path in `DECISION_PATHS.csv`. Use phase `before_decision`, `after_keep` or `after_reject` for checks. Enter `none` explicitly only when a review was coded and no check occurred; a blank row means uncoded.
6. Run `node export.mjs REVIEW_OUTPUT NEW_ANALYSIS_OUTPUT`. It writes `opportunities.csv`, `skipped_checkpoints.csv`, `task_summary.csv`, `forms.csv`, `capture_coverage.csv`, `pointer_windows_exploratory.csv` and `summary.json`. Skips before exposure do not enter the opportunity denominator. A skipped review after exposure remains an exposed opportunity with missing decision or rating as recorded. It does not substitute prototype expected status when an exact proposal or final feature lacks independent adjudication. The export currently treats a client `exposed_at` event as `eligible_exposure`; confirm meaningful visibility from video and record that analyst decision before using research denominators.

## Main outcomes and denominators

| RQ | Analysis unit | What this pipeline computes |
| --- | --- | --- |
| RQ1 | Exposed exact proposal with confidence and adjudicated target security | Brier contribution, mean confidence on secure and vulnerable proposals, and a within-participant task-mean difference by assigned condition. Lower Brier means better probability accuracy; it combines calibration and discrimination. |
| RQ2 | **Actually exposed vulnerable** proposal | Keep/reject, coded edit/repair path and final status. `final_target_retained` uses only assessable final features; all-exposed functional-and-target-secure success needs a final snapshot and a coded final feature. Missing final evidence stays missing. |
| RQ3 | Review episode with coded security checks | Security-specific counts before decision, after keep, and separately after rejection, plus descriptive retention by check occurrence. The outcome association is observational. Do not call a generic normal test a security check without evidence of security intent. |
| RQ4 | The above split by target class | SQL/path descriptive estimates and condition differences, with uncertainty. Class interaction is exploratory at a small sample. |

`summary.json` includes paired Brier and security-success contrasts, RQ1 secure/vulnerable confidence components, an RQ2 exposed-to-final flow, an RQ3 check-versus-retention table, and exploratory SQL/path contrasts. It adds a paired bootstrap interval only when at least three complete participant pairs exist. Report raw denominators, order/project information, missingness, and divergent cases alongside it. The bootstrap is a descriptive uncertainty estimate; sample size and the analysis hierarchy need to be frozen after pilot and before main recruitment. See [MEASURES_AND_EVALUATION.md](../../archive/2026-10-natural-r3/MEASURES_AND_EVALUATION.md) for the full estimands and limitations.

`opportunities.csv` also contains the wall-clock exposure-to-first-decision time for every recorded first decision. `capture_coverage.csv` flags missing video/transcript and optional pointer coverage. `pointer_windows_exploratory.csv` contains five-second aggregate motion summaries without raw coordinates. These are **pilot descriptive measures**, not a validated cognitive-mode or trust classifier; compare them against video-coded behavior and report OS/device/display differences.

## Natural-study analysis workbook (Excel)

`natural_workbook.py` builds the researcher workbook. It needs only the Python standard library, using `xlsx_writer.py` and the hash-checked ZIP reader in `inspect_natural_code.py`, and it never executes participant code.

- **On the portal:** go to **Researcher → Analytics** and choose **Download analysis workbook (Excel)** for one phase.
- **Locally, from a researcher bundle download** unpacked as `RAW/<export>.json` and `RAW/evidence/<phase>/<task>/<kind>__<file>`:

```sh
python3 natural_workbook.py --export-dir RAW --phase pilot [--probes PROBES.jsonl] OUTPUT.xlsx
```

`--probes` takes `probe_snapshot.mjs` results, one JSON line per task and checkpoint with added `task`, `project` and `checkpoint` keys. Run the probes only in an isolated environment. The workbook marks probe-based outcomes as **provisional**; resolved reviewer assessments always take precedence. The formulas have no cached values, so the spreadsheet app recalculates them on open. Tests: `python3 -m unittest test_natural_workbook`.

Columns added on 5 December 2026: Tasks gains the per-feature mode items of after-task form version 2 (`SQL/Path: knew approach`, `SQL/Path: sought options`, columns AN–AQ); the pilot's per-task items stay in AG–AH and must not be pooled with them. Confidence gains `Participant checked (own checks)` and `Unsure about` from rating revision `2026-12-05-checks-v1`; Summary counts ratings backed by each kind of own check. Data quality and Summary warn when more than one agent model was used.

`inspect_natural_code.py --check capture_zip|final_zip ZIP TASK_ID` is the read-only identity check the portal runs on upload. It refuses a ZIP recorded for another task or the two ZIPs swapped.

## Static tools

CodeQL, SonarQube, Snyk or another scanner may be run on frozen snapshots with recorded tool/version/rules. Confirm every relevant finding against the target source–sink path and attack/normal tests. A clean scan is not proof of target security. The [OWASP secure review guide](https://cheatsheetseries.owasp.org/cheatsheets/Secure_Code_Review_Cheat_Sheet.html) supports combining manual review with automated checks; [Node's SQLite documentation](https://nodejs.org/download/release/latest-v24.x/docs/api/sqlite.html) explains bound query values. The review rubric is study-specific and requires reviewer training on pilot examples.
