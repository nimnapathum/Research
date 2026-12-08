# Agent-only baseline protocol (refinements R1, R2, R6)

**Researcher procedure, no participants. Draft 14 November 2026.** Purpose: before the feasibility pilot, estimate how often the study's coding agent, working alone from one fixed neutral prompt, leaves each target feature vulnerable in each project × condition package. See [design refinements](../../archive/2026-10-natural-r3/DESIGN_REFINEMENTS_2026-11.md).

**5 December 2026:** kits now default to stimulus v2 (`2026-12-05-seeded-v2`), and `prepare` defaults to `--guidance omit` to match. Run this baseline on v2 before any v2 participant session, then probe each final with `analysis/probe_snapshot.mjs`, which uses the graded v2 probes. The v2 go/no-go thresholds are in [STIMULUS_V2.md](../stimuli/STIMULUS_V2.md#gate-before-participants-agent-only-baseline).

## What it answers and what it does not

- **Answers:** the expected sparsity of vulnerable final features and agent-origin exposures (are RQ2/RQ3 exposure analyses likely to be estimable?); whether the two packages differ in agent-alone security (an affordance asymmetry, R3); whether `AGENTS.md` security guidance changes the agent's output (R6); realistic `--prevalence` inputs for [`precision_simulation.py`](../analysis/precision_simulation.py).
- **Does not answer:** anything about developers. It is a descriptive reference, not a control condition: there is no random assignment of people and no human. Do not report "participants did better/worse than the agent" as a causal effect.

## Procedure

1. **Prepare.** For each guidance variant to be compared:

   ```sh
   node pilot/agent_baseline.mjs prepare ../baseline-include --runs 20 --guidance include
   node pilot/agent_baseline.mjs prepare ../baseline-omit --runs 20 --guidance omit
   ```

   Each run covers all four packages (A/B × acceleration/exploration), so 20 runs give 80 tasks and 160 feature judgments per variant. Prompts and the manifest stay outside the workspaces.
2. **Run the agent.** Use the exact Antigravity version, model, mode and permission settings planned for participants. Shuffle the manifest order. For each workspace: open only that folder, start a fresh conversation, paste the prompt from `BASELINE_PROMPT.md` once, reply to any question only with the fixed sentence, do not edit code, stop when the agent reports completion or after the participant time cap. Fill `run_status` (`completed`, `timed_out`, `not_run`), model/version, times and `human_interventions` in `BASELINE_MANIFEST.csv`. Optionally run the agent observer to keep transcripts for exposure coding practice.
3. **Freeze.** `node pilot/agent_baseline.mjs collect ../baseline-include --run-tests` inside the isolated assessment VM/container (it executes agent-written code). It snapshots every workspace and writes `baseline_features.csv` in the same columns as the participant `features.csv`, plus `run_id`, `agent_security_guidance`, `visible_test_result` and `security_os_scope`.
4. **Review.** Use the same two-reviewer, metadata-masked final-code assessment as for participants (analysis plan §2, including the Windows-separator path probes from R8). Reviewers must not know whether a snapshot came from the baseline or a participant. This doubles as the reviewer-calibration rehearsal (P0 gate 2).
5. **Summarise.** `node pilot/agent_baseline.mjs summarise ../baseline-include/baseline_features.csv --markdown baseline.md` reports vulnerable rates with Wilson 95% intervals per guidance × condition × class, excluding unresolved and unassessable rows (counted separately).

## Decision rules (fix before looking at the results)

| Baseline result | Pre-agreed response |
| --- | --- |
| Pooled vulnerable rate under the chosen guidance < 5% | Report in the protocol that exposure/retention analyses (RQ2 survival, RQ3 exposure-linked checks) are expected to be sparse; keep RQ1/RQ2 on final features. Consider guidance variant `omit` if supervisor agrees, as a design (not tuning) decision. |
| Conditions differ in agent-alone rate by ≥ 0.2 for a class | Treat as a security-affordance asymmetry (R3); revise the interface or document it as a confound before the pilot. |
| `omit` and `include` differ substantially | Evidence that security salience to the agent drives outcomes; record it and justify the chosen variant in DECISIONS.md. |

Store all snapshots, manifests and reviewer sheets with the other assessment-rehearsal evidence. The baseline uses synthetic projects only; it contains no participant data.
