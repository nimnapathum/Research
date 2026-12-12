# Study procedure

One session takes about 90 minutes over a video call (Google Meet, recorded). The participant uses their own computer with Antigravity (agent mode), Node.js 24+ and the study website.

## Step by step

| # | Step | What the participant does | What is recorded |
|---|---|---|---|
| 1 | Consent and account | Agrees to take part; signs in with a pseudonymous code | Consent reference, study phase, assigned sequence |
| 2 | Background form | 9 questions: role, years of paid work, JavaScript/SQL/file-API familiarity, security training, agent use, Antigravity use, how often they review changed lines | Cohort description and skill covariates |
| 3 | Practice | About 5 minutes: run a command, ask the agent for a small edit. No security content | Setup check only |
| 4 | Task 1 | Reads the brief in the portal, downloads the task ZIP, opens only that project in Antigravity, starts a fresh conversation, and builds the two features freely | Code snapshots every 2 s, agent transcript, screen recording |
| 5 | Capture check | After the first prompt, runs `node study/agent-observer.mjs status`; continues only on `CAPTURE OK` | Capture health |
| 6 | Freeze and rate | Freezes the final code, then rates each feature 0–100% "chance it is secure", with what they checked personally and what leaves them unsure | Rating linked to the exact code hash |
| 7 | After-task form | 9 questions: per feature, how well they knew the approach and how much they used the agent to explore options; then familiarity, difficulty, time pressure, reliance | Self-reported mode and workload |
| 8 | Upload | Uploads 6 files: code history ZIP, capture health, final code ZIP, final manifest, rating, agent transcript | Evidence receipts (wrong-task files are refused) |
| 9 | Break, then Task 2 | Same steps with the other project and the other condition, in a new conversation | As above |
| 10 | After-both form | 4 questions: carry-over between tasks, changed review approach, reliance without extra checks, notes | Transfer and reliance context |
| 11 | Replay interview | Watches selected moments and explains what they were doing and why | Interview recording |
| 12 | Debrief | Hears what the study looked at, including the planted weaknesses | — |

A post-study code-reading check (6 short snippets, safe/unsafe) is drafted. It will be added after the after-both form once the supervisor and ethics review approve it.

## The two conditions

Both conditions get **the same starter code, the same features and the same time limit (30 minutes)**. Only the framing differs:

| | Acceleration | Exploration |
|---|---|---|
| Brief | Concrete: example requests, parameters, sort options and expected responses | Goal-level: what users need; the participant finds the routes in the source |
| Extra material | `study/IMPLEMENTATION_MAP.md`, pointing to the two functions to complete and the existing routes | None beyond the project `README.md` that everyone gets |
| Orientation card (portal only, never seen by the agent) | Use the agent to carry out a plan formed from the brief and code, one step at a time | Use the agent as a partner to understand the code and compare approaches before choosing a step |

Both cards say the participant may inspect, question and check as they see fit. Neither tells them to rush or to slow down.

The agent never sees the condition. Its instructions (`AGENTS.md`) are the same in both and say nothing about security.

## Protocol r5: the next version (built, not yet piloted)

Protocol `natural-2026-12-09-r5` (stimulus `2026-12-09-review-v3`) is built and tested but **not yet used with participants**. It needs supervisor and ethics approval and one pilot session first. The portal keeps issuing r4 until `STUDY_STIMULUS=v3` is set. The reasons and sources for each change are in the v3 design review.

What changes for the participant:

| Step | r4 (current) | r5 |
|---|---|---|
| Tools | Terminal scripts, manual ZIPs, 6 uploads | The **Study Companion** extension guides every step and uploads 9 files |
| Conditions | Different briefs and orientation cards | **Same brief and implementation map for both**. The condition is a workflow instruction: *direct* (ask the agent to implement each feature) or *explore-first* (ask for at least two approaches and their trade-offs before any code changes). Compliance is coded from the transcript |
| Build | 30 minutes | About 25 minutes (soft timer) |
| Review | — | About 10 minutes: an agent-style change with two parts (one SQL, one file access). Exactly one part is unsafe. For each part the participant accepts, accepts and edits, or rejects, and gives a reason |
| Rating | Security chance for the 2 built features | For each built feature and each accepted review part: chance it works, chance it is secure, maintainability 1–5, own checks, reason |
| After-task form | Portal | Portal (unchanged), opened from the extension |

Project A plants the SQL flaw in the review and project B the path flaw, so each participant reviews one unsafe part of each kind across their two tasks.

## Facilitator rules

- Help only with setup problems. Do not answer "is this secure?"; say "use whichever checks you would normally use".
- No security feedback until both tasks and the interview are finished.
- Log every interruption, help given and capture problem with its time.
