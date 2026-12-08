# Study overview (start here)

**Security trust in agent-assisted coding.** Status on 8 December 2026: the first pilot is finished and the design has been revised (task stimulus v2, protocol `natural-2026-12-05-r4`). The second pilot is waiting for the agent-only baseline, supervisor agreement and an ethics check.

## The question in one paragraph

Developers now let coding agents write and edit code for them. We want to know whether the *way* a developer works with the agent changes how well they judge the security of the result. We compare two working styles, taken from Barke et al.'s study of programming assistants:

- **Acceleration:** the developer knows what to build and uses the agent to get there faster.
- **Exploration:** the developer is unsure how to build it and uses the agent to work out an approach.

For each feature, we compare how confident the developer is that the code is secure with whether it actually is.

## Design at a glance

```text
Participant (early-career developer)
  → background form → short practice
  → Task 1: one project, one working style (fresh agent conversation)
      → freeze code → rate confidence per feature → after-task form
  → break
  → Task 2: the other project, the other working style
      → freeze code → rate → after-task form → after-both form
  → replay interview → debrief
Researcher: two blinded security reviews + attack probes + behaviour coding → paired analysis
```

- **Within-person:** each participant does both styles, so each person is their own comparison.
- **Two projects** (Resource Catalogue, Support Archive), each with two features: an SQL filter-and-sort (risk: SQL injection) and a file read (risk: path traversal).
- **Counterbalanced:** four project × style × order sequences, balanced within each study phase.
- **Sample:** pilot of 4 (one full set of sequences), then about 30 participants in the main study.

## Where to read next

| Page | What it covers |
|---|---|
| [Research questions](research-questions.md) | The four RQs and the evidence that answers each |
| [Study procedure](study-procedure.md) | What a participant does, step by step, and what is recorded |
| [Task materials](task-materials.md) | The two projects, the planted weaknesses and how security is judged |
| [Measures and analysis](measures-and-analysis.md) | Every measure, how it is scored, and the planned models |
| [Pilot results and changes](pilot-results-and-changes.md) | What the October pilot showed and what changed because of it |
| [Running a session](running-a-session.md) | Researcher checklist before, during and after a session |
| [Portal and deployment](portal-and-deployment.md) | How the website and VM are updated |
| [References](references.md) | Sources and what each one does and does not support |

## Where things live in the repository

| Folder | Contents |
|---|---|
| `docs/` | These pages: the only documents shown in the portal's Research page |
| `research-portal/` | The website: Next.js web app, NestJS API, PostgreSQL schema, deploy scripts |
| `study-system/` | Task kits, capture tools, task projects (`projects-v2/`), stimulus and probes (`stimuli/`), analysis scripts, instruments |
| `output/` | Reports, presentations and figures |
| `archive/` | Superseded designs and audits, kept for the record; not maintained |

## Boundaries to keep in mind

- The two styles are encouraged by the task brief, not guaranteed. What people actually do is coded separately from the assigned condition.
- Confidence is about the final code, including the participant's own edits. It is not a direct measure of trust in the agent.
- Pilot and main-study data are never pooled, and v1 (October) and v2 results are never pooled.
