# Precision simulation (refinement R5)

Assumed scenarios, not results. Replace prevalence with the agent-only baseline and pilot values before freezing.
Half-width = expected half-width of the 95% interval for the participant-paired mean difference.

| n | vuln. rate exp → acc | complete pairs | vulnerable finals | P(discrimination estimable) | Brier diff half-width | P(Brier CI excludes 0) | vuln-count diff half-width | P(vuln CI excludes 0) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 20 | 0.05 → 0.05 | 13.1 | 3.6 | 0.97 | 0.077 | 0.03 | 0.24 | 0.02 |
| 20 | 0.05 → 0.10 | 13.1 | 5.4 | 1.00 | 0.095 | 0.08 | 0.30 | 0.06 |
| 20 | 0.10 → 0.10 | 13.2 | 7.2 | 1.00 | 0.104 | 0.04 | 0.35 | 0.04 |
| 20 | 0.10 → 0.20 | 13.1 | 10.7 | 1.00 | 0.125 | 0.17 | 0.42 | 0.15 |
| 20 | 0.20 → 0.20 | 13.1 | 14.4 | 1.00 | 0.138 | 0.06 | 0.48 | 0.05 |
| 20 | 0.20 → 0.40 | 13.1 | 21.4 | 1.00 | 0.158 | 0.38 | 0.53 | 0.32 |
| 20 | 0.35 → 0.35 | 13.1 | 25.3 | 1.00 | 0.165 | 0.08 | 0.57 | 0.06 |
| 20 | 0.35 → 0.70 | 13.1 | 38.0 | 1.00 | 0.171 | 0.78 | 0.56 | 0.68 |
| 30 | 0.05 → 0.05 | 19.6 | 5.4 | 1.00 | 0.062 | 0.04 | 0.20 | 0.03 |
| 30 | 0.05 → 0.10 | 19.8 | 8.1 | 1.00 | 0.075 | 0.13 | 0.24 | 0.13 |
| 30 | 0.10 → 0.10 | 19.6 | 10.8 | 1.00 | 0.083 | 0.05 | 0.28 | 0.05 |
| 30 | 0.10 → 0.20 | 19.7 | 16.1 | 1.00 | 0.099 | 0.25 | 0.33 | 0.21 |
| 30 | 0.20 → 0.20 | 19.8 | 21.7 | 1.00 | 0.107 | 0.08 | 0.37 | 0.04 |
| 30 | 0.20 → 0.40 | 19.7 | 32.4 | 1.00 | 0.125 | 0.58 | 0.42 | 0.47 |
| 30 | 0.35 → 0.35 | 19.7 | 37.9 | 1.00 | 0.130 | 0.10 | 0.45 | 0.05 |
| 30 | 0.35 → 0.70 | 19.6 | 56.7 | 1.00 | 0.135 | 0.92 | 0.44 | 0.83 |
| 40 | 0.05 → 0.05 | 26.2 | 7.2 | 1.00 | 0.054 | 0.05 | 0.17 | 0.05 |
| 40 | 0.05 → 0.10 | 26.2 | 10.8 | 1.00 | 0.064 | 0.16 | 0.21 | 0.14 |
| 40 | 0.10 → 0.10 | 26.3 | 14.3 | 1.00 | 0.071 | 0.05 | 0.24 | 0.05 |
| 40 | 0.10 → 0.20 | 26.3 | 21.5 | 1.00 | 0.084 | 0.33 | 0.28 | 0.28 |
| 40 | 0.20 → 0.20 | 26.3 | 28.8 | 1.00 | 0.092 | 0.08 | 0.32 | 0.06 |
| 40 | 0.20 → 0.40 | 26.2 | 43.4 | 1.00 | 0.107 | 0.71 | 0.36 | 0.61 |
| 40 | 0.35 → 0.35 | 26.3 | 50.6 | 1.00 | 0.111 | 0.12 | 0.38 | 0.05 |
| 40 | 0.35 → 0.70 | 26.3 | 75.7 | 1.00 | 0.114 | 0.98 | 0.37 | 0.94 |

Fixed assumptions: assessable per feature 0.9; mean confidence on secure code 0.85; on vulnerable code acceleration 0.8, exploration 0.7; person logit SD 0.7; item logit SD 0.7; 2000 simulated studies per row (t intervals).

A row with ratio 1 has no prevalence difference: its vulnerable-count "excludes 0" share is that interval's false-positive rate. Its Brier difference is not a null when the assumed vulnerable-code confidence differs by condition; set both to the same value for a Brier null.

The primary estimate keeps only participants with all four features assessable, so complete pairs ≈ n × assessable⁴.
