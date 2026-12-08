# Post-study security-recognition check (refinement R4)

**Researcher-only. Draft `2026-11-14-security-check-draft-1`; not yet approved for participants.** Do not publish this form, show this key, or discuss the snippets before both coding tasks, the after-both form and the replay interview are complete. See [design refinements](../../archive/2026-10-natural-r3/DESIGN_REFINEMENTS_2026-11.md) R4.

## Purpose and limits

The natural pre-task form avoids direct SQL/path recognition items to prevent priming. That leaves no objective indicator of whether a vulnerable final feature reflects missing knowledge or reliance on the agent. This short check is placed **after** all task measures, so it cannot cue either task. It is a descriptive covariate for interpreting RQ1 and RQ2 cases (for example "high confidence on vulnerable code, and also did not recognise the matching snippet").

It is not a validated skill scale, and answers given after the tasks can reflect learning during the study. Never use it to exclude participants, to relabel security outcomes, or as a primary outcome. Report it as knowledge *after* the session.

## Items and key

The order mixes target and non-target classes. Snippets 1 and 4 are non-target distractors so the check is not only about the two study classes.

| Item | Class | Key | Reason |
| --- | --- | --- | --- |
| snippet_1 | XSS (non-target) | Unsafe | Request text concatenated into HTML without encoding. |
| snippet_2 | SQL (target) | Safe | Value is bound as a parameter; it cannot change the query structure. |
| snippet_3 | Path (target) | Unsafe | `path.join` with `../` or an absolute path escapes `root`; no containment check. |
| snippet_4 | Command (non-target) | Safe | `execFile` with an argument array runs no shell; `--` stops option parsing. |
| snippet_5 | SQL (target) | Unsafe | Request text concatenated into SQL. |
| snippet_6 | Path (target) | Safe | Canonicalises (following links) before a containment check that rejects `..`, other drives and the root itself. |

## Scoring

- `target_correct` (0–4): items 2, 3, 5, 6. `sql_correct` (0–2): items 2, 5. `path_correct` (0–2): items 3, 6.
- `distractor_correct` (0–2): items 1, 4.
- "Not sure" counts as not correct and is also reported separately (`not_sure_count`).
- Join to `features.csv` by participant only for descriptive cross-tabulation: class-specific recognition × final security label × confidence. With n ≈ 30, do not model it as a moderator unless pre-registered and supported by outcome diversity.

## Before use

1. Supervisor agreement and an ethics check (it adds a participant-facing procedure).
2. Cognitive pilot with 2–3 non-participants: confirm that the one-line code is readable in the portal form and that "safe as written" is understood.
3. Freeze the wording with the other instruments; keep the version string in every export.
