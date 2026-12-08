# Pilot results and changes

The first pilot ran in October 2026 with 3 participants (6 tasks, 12 features) using stimulus v1. The procedure worked end to end, but the pilot could not answer the research questions. This page records what it showed and what changed.

## Results

| Measure | Exploration (3 tasks) | Acceleration (3 tasks) | All |
|---|---|---|---|
| Final features vulnerable (automated probe) | 0 of 6 | 0 of 6 | 0 of 12 |
| Mean confidence that a feature is secure | 81.7% | 83.3% | 82.5% (range 70–90%) |
| Mean minutes to final code | 32.2 | 19.5 | 25.9 |
| Tasks the participant would submit as-is | 3 of 3 | 3 of 3 | 6 of 6 |
| Agent transcript captured | 1 of 3 | 1 of 3 | 2 of 6 (both on macOS) |

## What the results mean

- **No security variation.** All 12 features were secure, so confidence could not be compared with outcome (RQ1). The mean Brier score of 0.036 only shows mild under-confidence about code that was always secure. The cause was the task design: the brief, the agent's instructions and the starter code all gave the secure solution away.
- **The time difference is confounded.** Exploration took longer, but every participant did exploration first, so learning explains the gap just as well.
- **High trust without visible checking.** Every task was "submit as-is" at 70–90% confidence. In the 2 captured tasks the agent ran the tests 13 times. We could not tell whether participants checked anything themselves.
- **The mode questions did not discriminate.** Each participant gave the same "knew the next step" answer in both tasks. Either the conditions did not change how people worked, or one question per task was too coarse.
- **Data loss was technical.** All 4 missing transcripts were on Windows, caused by the capture tool.
- **Limits.** These are 3 people, and the outcomes come from automated probes, not the two-reviewer assessment. Treat them as feasibility evidence only.

## Changes made (December 2026)

| Step | Before (pilot) | Now | Why |
|---|---|---|---|
| Allocation | One shared order for all accounts | Balanced within each phase | All 3 pilot participants got exploration first |
| Task codebase | Brief, agent guidance and stubs stated the secure solution | No hints; two planted weaknesses; same code in both conditions | 0 of 12 vulnerable |
| Agent model | Not fixed (two models used) | One model, recorded and checked | A participant switched model mid-task |
| Capture | Participant checked a record count | Live `CAPTURE OK` check after the first prompt | 4 of 6 transcripts lost unnoticed |
| Confidence rating | "Meets its stated requirement" | Anchors at 0/50/100, "secure" defined, own checks and doubts asked | Ratings clustered; own checks unknown |
| After-task form | Mode asked once per task | Mode asked per feature (form version 2) | Mode answers identical in both tasks |
| Upload | Any file accepted | Wrong-task and wrong-type files refused | A Task 1 file was uploaded for Task 2 in rehearsal |
| Assessment | Pass/fail probe | Four graded probes per feature + two reviewers | Pass/fail gives too little variation |
| Analysis | Manual | Excel workbook per phase from the portal | Faster, repeatable, with data-quality warnings |

**Unchanged:** the RQs, the two conditions, two tasks per person, two-reviewer assessment, and no security questions before coding (they would prime participants). The screen recording stays in the researcher's own storage.

## Possible outcomes

1. **Acceleration is more over-confident and ships more vulnerable code.** This supports the idea that fast, plan-following agent work reduces verification.
2. **No condition difference, but over-confidence overall.** Trust in agent code is high whatever the working style; the own-checks data explains who over-trusts.
3. **Exploration catches the planted weaknesses more often.** Tools should then encourage exploring alternatives before accepting agent code.

The agent-only baseline gives a reference: do participants make the agent's code safer or less safe?

## Next steps

1. Supervisor approval of the v2 codebase and the post-study code check, plus advice on an ethics amendment.
2. Make the repository private.
3. Run the agent-only baseline (about 20 runs) and apply the 20–80% gate.
4. Deploy the updated portal.
5. Second pilot with 4 participants (one full set of the four sequences).
6. Freeze materials and start the main study.
