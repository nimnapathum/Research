# Measures and analysis

The unit of analysis is a **feature**: 2 features × 2 tasks = 4 per participant. Every record is linked through the task ID and the SHA-256 hash of the frozen final code.

## Measures

| Measure | Source | Used for |
|---|---|---|
| Security confidence, 0–100% per feature | `study/rate.mjs`, after freezing the code | RQ1 |
| Own checks per feature (ran tests, read code, tried an attack input, asked the agent, nothing) and what leaves them unsure | Same rating | RQ3 |
| Submit as-is; which parts the agent shaped | Same rating | Reliance context |
| Security label: secure / vulnerable / not working / not assessable | Two blinded reviewers | RQ1, RQ2, RQ4 |
| Probe score 0–1 | `oracle_v2.mjs` on an isolated copy | Supporting evidence for the label |
| Functional pass/fail | Feature tests on the final code | Separates "insecure" from "unfinished" |
| Agent actions: prompts, edits, tool runs, test runs | Agent transcript | RQ3, agent origin of weaknesses |
| Code timeline | Snapshots every 2 s | When weaknesses appeared and were removed |
| Observed mode episodes (acceleration / exploration) | Coding of recording + transcript with `study-system/instruments/NATURAL_CODEBOOK.md` | RQ1 (mode link), manipulation check |
| Self-reported mode per feature | After-task form | Manipulation check |
| Time to final code, difficulty, familiarity, time pressure | Kit timestamps, after-task form | Covariates and workload |
| Background (experience, training, agent use) | Pre-task form | Cohort description, covariates |

**Added in protocol r5 (not yet piloted):**

| Measure | Source | Used for |
|---|---|---|
| Review decision per part (accept / accept and edit / reject) with reason and time | `TASK-review.json` from the extension | RQ2 (does the person catch the planted flaw), RQ3 |
| Review outcome per part: secure / vulnerable / absent | `oracle_review_v3.mjs` on the review snapshot, plus blinded reviewers | RQ2 |
| Works / secure / maintainable per rated item | Extension rating (`rating_revision 2026-12-09-three-dim-v1`) | RQ1. Separates security trust from general trust |
| Workflow compliance (asked for 2+ approaches before code changed?) | Transcript coding | Manipulation check |
| Terminal commands with exit codes, code ranges viewed ≥ 2 s, saves, focus | `EVENTS.jsonl` from the extension | RQ3: what the person actually checked |

In r5 the review part gives one planted flaw per task, so **the planted flaw is the same for everyone**. Analysis uses mixed models with participants and items as crossed random effects. The rating keeps the r4 field names (`sql_probability_pct`, `path_probability_pct`) for the built features, so the existing workbook reads them unchanged.

## Scoring

- **Brier score** per feature = (confidence − outcome)², with confidence as a proportion and outcome 1 = secure, 0 = vulnerable. Averaged per condition, then compared within each person. Lower is better.
- **Over-confidence** = mean confidence on features that turned out vulnerable. This is the key trust signal.
- **Vulnerable count** per task (0–2), compared between each person's two tasks.
- **Verification** is split by actor: the participant's own checks versus checks the agent ran. Agent reassurance is never counted as verification.

## Planned analyses

| Analysis | Question | When |
|---|---|---|
| Descriptive tables per condition and class, with counts and missing data | All RQs | Every phase |
| Paired comparison of Brier score and vulnerable count | RQ1, RQ2 | Main study |
| Mixed-effects logistic model: vulnerable ~ condition + order + project + (1 \| participant) | RQ2 | Main study |
| Calibration model: outcome ~ confidence × condition + (1 \| participant) | RQ1 | Main study |
| Path model: condition → own checks → outcome and calibration | RQ3 | Main study, exploratory |
| Each of the above split by SQL and path | RQ4 | Exploratory |

With about 30 participants and sparse events, the models are reported with uncertainty intervals and treated as estimates, not tests of a fixed hypothesis. `study-system/analysis/precision_simulation.py` sets the expected precision, using the agent-only baseline as the starting vulnerable rate.

## Tools

- **Analysis workbook:** in the portal, *Analytics → Download analysis workbook (Excel)* builds an `.xlsx` for one phase (`study-system/analysis/natural_workbook.py`). Sheets: Summary, Tasks, Confidence (rating vs outcome, own checks, probe score), Paired by condition, Participants, Prompts, Agent commands, Code timeline, Open answers, Data quality (missing transcripts, mixed models) and About.
- **Probing a final snapshot:** `node study-system/analysis/probe_snapshot.mjs` (inside the isolated assessment VM only).
- **Evidence audit:** `python3 study-system/analysis/audit_natural_evidence.py TASK_FOLDER` checks that hashes, files and transcript coverage agree.
- **Behaviour coding import:** after the video and transcript coding is reconciled, import the coding CSVs on the Analytics page.

## Data rules

- Pilot, rehearsal and main data are never pooled. Neither are v1 and v2 data.
- Keep incomplete sessions and record why. A session can be usable for final-code outcomes but not for timing analysis.
- Preserve negative and inconclusive results. Do not drop sessions to make a result look cleaner.
