# Interim defense: what to emphasize on each slide

Use these as speaking cues. You do not need to read every line on a slide. The pilot slides describe work done so far; the main-study slides describe the plan.

## Problem, gap, and questions

### Slide 1 — Title
**Focus:** My study asks how developers judge and check the security of code made with an AI coding agent. I compare two ways of setting up the coding task.

### Slide 2 — AI tools are common in development
**Focus:** Many developers have tried or plan to use AI tools. These survey numbers show that the topic matters, but they do not tell us whether submitted code is secure.

### Slide 3 — The concern is how secure code gets submitted
**Focus:** Earlier studies found security problems and limited checking in some AI-assisted work. The evidence is mixed about confidence: some developers' confidence can track real security. I need to measure belief and final code together.

### Slide 4 — Can a developer feel confident while insecure code survives?
**Focus:** Working code can still contain SQL injection or path traversal. The important question is whether a developer notices the risk before submitting it.

### Slide 5 — Why security confidence matters
**Focus:** The developer makes the final submission decision. I ask how sure they are about the exact code they submitted, then compare that answer with an independent security review.

### Slide 6 — Why acceleration and exploration may matter
**Focus:** Sometimes the developer knows the next step and uses AI to do it. Sometimes they use AI to find an approach. I propose that these different purposes may change security checking; this is a hypothesis, not a finding.

### Slide 7 — Closest studies and their boundaries
**Focus:** These studies already cover AI coding behavior, security outcomes, and how developers assess suggestions. My study brings these questions together in a different setting: two assigned task packages during free agent coding.

### Slide 8 — The unanswered link in free agent coding
**Focus:** The gap is the link between the assigned task setup, what the developer actually does, what they check, how confident they feel, and the security of their final code. I will study all of these for the same person and task.

### Slide 9 — Aim and claim we can test
**Focus:** I compare two *packages* of task instructions and interfaces. I can estimate the effect of that assigned package. I cannot claim that I randomly assigned a person's internal thinking mode.

### Slide 10 — What is assigned, observed and assessed
**Focus:** Keep these measures separate. I assign the package; I observe the actual work and checks; I collect confidence; and reviewers assess final security.

### Slide 11 — Research Questions
**Focus:** Read the four questions as the roadmap: confidence versus security, final vulnerabilities, verification behavior, and whether SQL injection differs from path traversal. The next sections show how each question will be answered.

### Slide 12 — How the pieces connect
**Focus:** This is the study logic. The assigned package comes first, and the recorded work, checks, judgment, and final code follow. This diagram shows what I will measure; it does not prove a causal chain.

## Methodology

### Slide 13 — Methodology overview
**Focus:** Give the audience the full journey in one sentence: recruit developers, give each person two tasks, collect their work and final judgments, review the code, then compare the paired results.

### Slide 14 — Methodology timeline
**Focus:** The pilot must validate the tasks and capture first. After that, each main participant completes both conditions, submits exact code snapshots and confidence ratings, and takes part in a replay interview. Review and analysis happen after submission.

### Slide 15 — Participant selection
**Focus:** The plan is five pilot participants and 25 main participants. Each main participant does both tasks, so I can compare conditions within the same person. This is a small study, and I will report uncertainty rather than claim it can detect small effects.

### Slide 16 — Why a paired early career study
**Focus:** Pairing helps control stable differences in developer experience. I also balance which project and condition comes first, because order and carryover can affect the result.

### Slide 17 — Task design
**Focus:** Both projects have the same two security targets and the same basic tools and time. What changes is the task package: one gives a clear route, while the other asks the developer to work out the route.

### Slide 18 — Two packages encourage different work
**Focus:** Detailed examples and a map are meant to encourage known-next-step work. A shorter goal and unfamiliar interface are meant to encourage approach-seeking work. I still have to check whether participants actually behave this way.

### Slide 19 — Acceleration episode
**Focus:** In this task, the developer can see what to build and where to start. The agent may help carry out a known step. I will watch whether the developer checks the generated SQL and file access before submission.

### Slide 20 — Exploration episode
**Focus:** Here, the developer has a product goal but must discover how the application fits together. The agent may help compare possible approaches. I will code the real behavior, even if it does not match the intended condition.

### Slide 21 — Comparable security targets
**Focus:** Both projects contain a database filter and a file read. This makes SQL injection and path traversal review possible in both conditions. The safety rules are visible in both tasks, so the study measures behavior in a security-aware setting.

### Slide 22 — The five-person pilot is a decision gate
**Focus:** The pilot is for fixing the method. I need to confirm that the new task contrast works, the records are complete, and reviewers can assess the submitted code before the main study starts.

### Slide 23 — One participant session
**Focus:** One person completes two tasks with a fresh agent chat for the second task. I freeze each final code version before the confidence questions, so the rating refers to the code reviewers will later inspect.

### Slide 24 — Data collection: participant forms
**Focus:** Each form has a purpose. Background describes the group; final-code ratings measure belief; after-task forms check the task experience; the replay interview helps explain selected decisions.

### Slide 25 — Data collection: complete evidence set
**Focus:** No single data source answers every question. I join prompts, video, code history, forms, final snapshots, and reviewer labels using participant, task, version, and code hash.

### Slide 26 — Follow the change through time
**Focus:** I need to know what the agent proposed, what the human saw and did, and what finally remained in the code. An agent edit alone does not show human approval or careful review.

### Slide 27 — Each data source has a purpose
**Focus:** The code shows the final result; the trace and video show the path to that result; the rating shows belief; and independent review shows the bounded security outcome. The links between them are essential.

## Analysis and evaluation

### Slide 28 — Analyzing data
**Focus:** Each research question has a planned measure. Confidence is compared with reviewed security; vulnerabilities are counted in final code; checks are coded from the recorded sequence; SQL and path results are shown separately.

### Slide 29 — How we judge the submitted code
**Focus:** Reviewers judge functionality and security separately. A missing or broken feature is not a security success. They inspect the exact final snapshot without seeing the participant's confidence rating.

### Slide 30 — RQ1: confidence and security alignment
**Focus:** I compare each final-code security probability with the reviewed outcome. A Brier score summarizes probability accuracy. I then compare each person's two conditions. This is about the quality of a specific judgment, not a measure of their permanent trust in AI.

### Slide 31 — RQ2: vulnerabilities in final code
**Focus:** The outcome is whether a target vulnerability is in the submitted code. I report functionality alongside security and show paired counts. A final flaw does not, by itself, prove that the agent caused it.

### Slide 32 — RQ3: operational analysis in natural tasks
**Focus:** I code when the human checked code around an observed agent change and whether a confirmed insecure exposure was repaired or remained. These are natural tasks, so there may be no explicit keep action and no insecure exposure in some sessions.

### Slide 33 — RQ4: SQL and path differences
**Focus:** I show SQL injection and path traversal results separately. They are two different weaknesses. With 25 people, rare events may make any difference between them uncertain.

### Slide 34 — Avoid misleading numbers
**Focus:** The unit of the main comparison is the person, not the task or the individual security rating. I will show missing, absent, and unassessable cases clearly and keep pilot results separate from main-study estimates.

### Slide 35 — How the method itself will be evaluated
**Focus:** I must check three things before trusting the study: did the packages produce a useful contrast, did recording capture the real decisions, and can independent reviewers judge security consistently?

## Pilot results and next steps

### Slide 36 — Three hosted pilots: what we can analyse
**Focus:** All six task submissions and ratings were linked to final code. Agent traces were complete for only two of six tasks, and independent security reviews are not yet available. The submission process worked; the outcome analysis is not ready.

### Slide 37 — All three pilots completed exploration first
**Focus:** The three hosted pilots did not test both condition orders. Every participant also reported carryover. I need to balance order in the remaining pilot work and main study.

### Slide 38 — The old stimulus shows weak self-report separation
**Focus:** Participants' ratings of knowing the next step were the same on average in both old conditions. This is a warning that the old task brief may not separate the intended work styles. The revised brief still needs testing.

### Slide 39 — Pilot checks: difficulty, pressure and reliance
**Focus:** The small pilot suggests other differences besides intended work style, including difficulty and time pressure. Because all three did exploration first, these numbers are checks on the design, not evidence of a condition effect.

### Slide 40 — Security confidence is high, outcome still unknown
**Focus:** Participants gave fairly high security probabilities, from 70% to 90%. I cannot call them accurate or overconfident until the exact final code receives independent security labels.

### Slide 41 — What the current pilot can show for each RQ
**Focus:** The pilot already has code snapshots and confidence ratings. It still needs security labels and behavior coding to answer the research questions. This table separates what is available from what remains.

### Slide 42 — What the pilot changes before the main study
**Focus:** Keep the working submission and hash process. Repair missing agent transcripts, test the revised task contrast, balance order, and complete independent code review.

### Slide 43 — Improvements before the main study
**Focus:** I will validate the revised brief and evidence capture, then freeze the tasks, coding rules, and analysis plan. These are decisions to make before recruiting the main sample.

### Slide 44 — What this research can contribute
**Focus:** The likely contribution is a clear way to connect agent changes, human checks, final-code belief, and reviewed security. The empirical comparison depends on the pilot showing that the two task packages work as intended.

### Slide 45 — What the evidence will not establish
**Focus:** Be direct about the limits. The study compares two packages, not pure thinking modes or AI versus no AI. It covers two named weaknesses in a small, early career sample.

### Slide 46 — The argument in one slide
**Focus:** Restate the full answer: there is a missing link between how developers work with an agent and how they judge and check final code. My paired design collects the evidence needed to test that link, once the pilot method is ready.

## References

### Slide 47 — References: interaction and trust
**Focus:** Use this slide if asked where the ideas about interaction mode, reliance, or developer checking came from. The study's task packages are my adaptation of that literature.

### Slide 48 — References: security and methods
**Focus:** Use this slide to support the SQL and path targets, independent code review, probability scoring, and the sample justification. These sources support parts of the method, not the full study design.

### Slide 49 — References: context and closest security work
**Focus:** Use this slide for the adoption survey figures and the closest studies on insecure or manipulated AI suggestions. The exact source links are in the slide notes and the research references file.
