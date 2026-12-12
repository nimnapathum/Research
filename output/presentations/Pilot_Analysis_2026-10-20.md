# Hosted pilot analysis — 20 October 2026

## Scope

Three pseudonymous participants in the hosted **pilot** phase submitted both tasks on 19 October 2026. The analysis uses hosted task metadata, questionnaires, rating files, manifests, final code archives, transcript health summaries, and the local integrity audit of the six downloaded task evidence folders. The researcher said the recordings are stored locally; they were not inspected here. No independent final-code security reviews or replay coding were available in the hosted portal.

All six task packages used `natural-2026-10-13-r3` with stimulus `2026-10-18-api-contrast-v1`. These sessions do **not** validate the newer local `2026-10-19-abstract-brief-v2` task contrast described in the proposed main method.

## What is present

| Measure | Observed |
| --- | ---: |
| Pilot participants | 3 |
| Submitted tasks | 6 / 6 |
| Required uploaded evidence receipts | 36 / 36 |
| Final code and rating hash linked | 6 / 6 tasks |
| Agent transcripts with records and passing automatic audit | 2 / 6 tasks |
| Agent transcripts with zero records | 4 / 6 tasks |
| Recording links entered in the portal | 0 / 3 participants |
| Independent SQL/path feature reviews entered | 0 / 12 features |
| Pre-task, after-task, after-both questionnaires | 3 / 3, 6 / 6, 3 / 3 |

The uploaded ZIPs, snapshot manifests, and rating hashes are intact in all six tasks. Four tasks fail the full automatic evidence audit only because their agent transcript exports contain no transcript records. A receipt proves transfer, not observation quality. Portal recording links are absent; this does not imply local recordings are absent.

## Assignment and self-report

All three participants completed **exploration first** and **acceleration second**. Two used Project A then B; one used B then A. All three mentioned Task 1 carryover in the after-both form. This pilot cannot separate a condition difference from order or learning.

Each value below is a mean of **three paired participants** on a study-created 1–7 item. These are descriptive pilot checks, not validated cognitive-mode scores.

| After-task item | Exploration | Acceleration |
| --- | ---: | ---: |
| Knew the next step | 4.00 | 4.00 |
| Sought alternative approaches | 4.33 | 4.00 |
| Task difficulty | 2.33 | 4.33 |
| Time pressure | 4.33 | 2.00 |
| Initial familiarity | 4.33 | 5.00 |
| Agent reliance | 5.67 | 6.33 |

The intended contrast is not clear in these self-reports: two participants gave the same known-step and option-seeking scores across conditions; the third changed option-seeking by one point. This result applies only to the older hosted stimulus. Difficulty and time-pressure reports differ in opposite directions, so they require individual inspection and cannot be attributed to the package while order is fixed.

## Security confidence

All six ratings match the exact final code hash; all six task responses say the participant would submit the code as is. Confidence in meeting the stated security rule was:

| Feature | Exploration mean | Acceleration mean | Individual range |
| --- | ---: | ---: | ---: |
| SQL | 80% | 86.7% | 70–90% |
| Restricted file read | 83.3% | 80% | 70–90% |

These numbers describe **belief only**. There are no independent security labels, so Brier scores, overconfidence, vulnerability counts, and RQ1/RQ2 answers are unavailable. Agent-origin vulnerability exposure and human security checks also remain uncoded.

## Pilot decisions supported by these data

1. **Repair capture before the remaining sessions.** Verify a real prompt, reply, and tool action in the observer after the first agent exchange. Four of six hosted exports contain zero agent records. Keep the local recording and session time range linked to the task record for later replay.
2. **Test the actual proposed stimulus.** The three hosted sessions used `2026-10-18-api-contrast-v1`; the `2026-10-19-abstract-brief-v2` contrast still needs its own feasibility evidence. Do not pool revision-specific manipulation checks without a stated compatibility rule.
3. **Cover the missing assignment sequences.** The remaining pilot sessions should exercise acceleration first where feasible. Freeze a fresh four-sequence allocation for the main study and retain the order/carryover fields.
4. **Complete independent final-code review.** Two masked reviewers and the planned SQL/path probes are required before presenting security or confidence-alignment results. The current pilot supports a feasibility discussion, not a security effect.

The charts in the accompanying presentation show individual pilot values wherever possible. With three people, no inferential test or general population claim is justified.
