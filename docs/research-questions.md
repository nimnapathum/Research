# Research questions

**Aim.** Examine whether developers working with a coding agent in acceleration and exploration modes differ in their security judgments, their reliance on generated code, their verification, and how well their security confidence matches reality.

## The four questions

| RQ | Question | Evidence that answers it |
|---|---|---|
| **RQ1** (primary) | Does the match between a developer's security confidence and the actual security of their code differ between acceleration and exploration? How does it relate to the mode they actually showed? | 0–100% confidence per feature, linked by code hash to the reviewed security label; coded mode episodes |
| **RQ2** | Does the condition affect whether vulnerabilities remain in the final code? | Reviewed label for every final feature; probe score; agent-origin history of each weakness |
| **RQ3** | How do security checks before and after accepting agent code differ between conditions, and how are they linked to the final outcome? | Participant's own checks (from the rating), agent transcript, code history, screen recording, interview |
| **RQ4** (exploratory) | Do these patterns differ between SQL injection and path traversal? | The same records, split by feature |

## How each RQ is read

- **RQ1.** For every feature, we pair the confidence (say 80%) with the outcome (secure = 1, vulnerable = 0). The Brier score is the mean squared gap between the two; lower is better. We also report mean confidence on secure features and on vulnerable features separately. Four ratings per person cannot measure a personal "trust trait", so results are reported per condition, not per person.
- **RQ2.** Each final feature is labelled secure, vulnerable, not working or not assessable. The main comparison is the vulnerable count per condition, within each participant. A final weakness is not always the agent's fault, so agent origin is recorded separately.
- **RQ3.** Checks are separated by who did them: the participant (ran tests, read the code, tried an attack input) or the agent (it ran tests, or it said the code was safe). An agent saying "this is secure" is not counted as verification. The link between checking and outcome is an association, not a cause: skilled people may both check more and write safer code.
- **RQ4.** SQL injection and path traversal work differently, so all summaries are repeated per class. With about 30 people, any difference is reported as exploratory.

## What the study can and cannot claim

- **Can:** estimate, for early-career JavaScript developers in these tasks, whether the assigned style changes confidence accuracy and vulnerability rates; describe the verification behaviour that goes with each outcome.
- **Cannot:** prove that a mental state caused a result (the condition is an encouragement, and people switch modes); generalise to all languages, agents or weakness types; rank SQL injection and path traversal as the most common agent flaws.
