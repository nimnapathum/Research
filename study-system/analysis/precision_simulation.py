"""Simulation-based precision analysis for the natural two-task design (refinement R5).

Mirrors the estimands of natural_summary.py:
  * RQ1 primary: per participant, mean Brier over the two features in each condition, then the
    acceleration-minus-exploration difference; averaged over participants with all four features
    assessable.
  * RQ2 key secondary: per participant, vulnerable-feature count (0-2) in acceleration minus
    exploration, over participants with all four features assessable.

It does not estimate statistical power for a hypothesised true effect we believe in; it shows how
wide the 95% intervals are likely to be, and how often the data will even contain vulnerable final
features, across plausible scenarios. Scenario values are assumptions to be replaced with the
agent-only baseline (R1) and the feasibility pilot before freezing the main-study plan. stdlib only.

Example:
  python3 precision_simulation.py --n 20 30 40 --prevalence 0.05 0.1 0.2 0.35 \
      --ratio 1 1.5 2 --reps 2000 --csv precision.csv --markdown precision.md
"""
import argparse
import csv
import itertools
import json
import math
import random
from statistics import mean, stdev

CONDITIONS = ('acceleration', 'exploration')
CLASSES = ('sql', 'path')
# Two-sided 97.5% Student t quantiles for small df; normal value beyond the table.
T975 = {1: 12.706, 2: 4.303, 3: 3.182, 4: 2.776, 5: 2.571, 6: 2.447, 7: 2.365, 8: 2.306, 9: 2.262,
        10: 2.228, 12: 2.179, 15: 2.131, 20: 2.086, 25: 2.060, 30: 2.042, 40: 2.021, 60: 2.000}


def t_quantile(df):
    if df <= 0:
        return math.nan
    keys = sorted(T975)
    for key in keys:
        if df <= key:
            return T975[key]
    return 1.96


def logit(p):
    return math.log(p / (1 - p))


def expit(x):
    return 1 / (1 + math.exp(-x))


def interval(values, method, rng, resamples):
    """95% interval for the mean: t-interval (fast) or percentile bootstrap (as in natural_summary)."""
    if len(values) < 3:
        return None
    if method == 'bootstrap':
        draws = sorted(mean(rng.choices(values, k=len(values))) for _ in range(resamples))
        return draws[int(.025 * resamples)], draws[int(.975 * resamples)]
    centre, spread = mean(values), stdev(values)
    half = t_quantile(len(values) - 1) * spread / math.sqrt(len(values))
    return centre - half, centre + half


def simulate_study(rng, scenario):
    """One simulated study. Returns participant-level paired differences and simple counts."""
    brier_diffs, vuln_diffs, vulnerable_total, assessable_total = [], [], 0, 0
    for _ in range(scenario['n']):
        person = rng.gauss(0, scenario['person_sd'])  # stable over/under-confidence on the logit scale
        complete, brier, vulnerable = True, {c: [] for c in CONDITIONS}, {c: 0 for c in CONDITIONS}
        for condition in CONDITIONS:
            rate = scenario['prevalence_' + condition]
            for _kind in CLASSES:
                if rng.random() > scenario['assessable']:
                    complete = False  # not implemented / unassessable: never scored as secure
                    continue
                assessable_total += 1
                secure = rng.random() >= rate
                centre = scenario['secure_confidence'] if secure else scenario['vulnerable_confidence_' + condition]
                p = expit(logit(centre) + person + rng.gauss(0, scenario['item_sd']))
                p = round(p * 100) / 100  # participants answer whole percentages
                brier[condition].append((p - (1 if secure else 0)) ** 2)
                if not secure:
                    vulnerable[condition] += 1
                    vulnerable_total += 1
        if complete:
            brier_diffs.append(mean(brier['acceleration']) - mean(brier['exploration']))
            vuln_diffs.append(vulnerable['acceleration'] - vulnerable['exploration'])
    return brier_diffs, vuln_diffs, vulnerable_total, assessable_total


def summarise(scenario, reps, seed, method='t', resamples=1000):
    rng = random.Random(seed)
    rows = {'complete': [], 'vulnerable': [], 'brier_est': [], 'brier_half': [], 'brier_excl': [],
            'vuln_est': [], 'vuln_half': [], 'vuln_excl': [], 'any_vuln': [], 'five_vuln': [], 'both_labels': []}
    for _ in range(reps):
        brier, vuln, vulnerable_total, assessable_total = simulate_study(rng, scenario)
        rows['complete'].append(len(brier))
        rows['vulnerable'].append(vulnerable_total)
        rows['any_vuln'].append(vulnerable_total >= 1)
        rows['five_vuln'].append(vulnerable_total >= 5)
        rows['both_labels'].append(0 < vulnerable_total < assessable_total)
        for key, values in (('brier', brier), ('vuln', vuln)):
            bounds = interval(values, method, rng, resamples)
            if bounds is None:
                continue
            rows[key + '_est'].append(mean(values))
            rows[key + '_half'].append((bounds[1] - bounds[0]) / 2)
            rows[key + '_excl'].append(bounds[0] > 0 or bounds[1] < 0)
    share = lambda values: mean(values) if values else math.nan
    return {**scenario, 'reps': reps, 'interval_method': method,
            'mean_complete_pairs': share(rows['complete']),
            'mean_vulnerable_finals': share(rows['vulnerable']),
            'p_any_vulnerable_final': share(rows['any_vuln']),
            'p_at_least_5_vulnerable_finals': share(rows['five_vuln']),
            'p_discrimination_estimable': share(rows['both_labels']),
            'brier_diff_mean_estimate': share(rows['brier_est']),
            'brier_diff_mean_ci_halfwidth': share(rows['brier_half']),
            'brier_diff_p_ci_excludes_0': share(rows['brier_excl']),
            'vuln_diff_mean_estimate': share(rows['vuln_est']),
            'vuln_diff_mean_ci_halfwidth': share(rows['vuln_half']),
            'vuln_diff_p_ci_excludes_0': share(rows['vuln_excl']),
            'p_too_few_complete_pairs': 1 - len(rows['brier_half']) / reps}


def scenarios(args):
    for n, prevalence, ratio in itertools.product(args.n, args.prevalence, args.ratio):
        yield {'n': n, 'prevalence_exploration': prevalence,
               'prevalence_acceleration': min(prevalence * ratio, 0.95), 'ratio': ratio,
               'assessable': args.assessable, 'secure_confidence': args.secure_confidence,
               'vulnerable_confidence_acceleration': args.vulnerable_confidence_acceleration,
               'vulnerable_confidence_exploration': args.vulnerable_confidence_exploration,
               'person_sd': args.person_sd, 'item_sd': args.item_sd}


def markdown(results):
    lines = ['# Precision simulation (refinement R5)', '',
             'Assumed scenarios, not results. Replace prevalence with the agent-only baseline and pilot values before freezing.',
             'Half-width = expected half-width of the 95% interval for the participant-paired mean difference.', '',
             '| n | vuln. rate exp → acc | complete pairs | vulnerable finals | P(discrimination estimable) | Brier diff half-width | P(Brier CI excludes 0) | vuln-count diff half-width | P(vuln CI excludes 0) |',
             '| --- | --- | --- | --- | --- | --- | --- | --- | --- |']
    for row in results:
        lines.append('| {n} | {pe:.2f} → {pa:.2f} | {cp:.1f} | {vf:.1f} | {de:.2f} | {bh:.3f} | {bx:.2f} | {vh:.2f} | {vx:.2f} |'.format(
            n=row['n'], pe=row['prevalence_exploration'], pa=row['prevalence_acceleration'],
            cp=row['mean_complete_pairs'], vf=row['mean_vulnerable_finals'], de=row['p_discrimination_estimable'],
            bh=row['brier_diff_mean_ci_halfwidth'], bx=row['brier_diff_p_ci_excludes_0'],
            vh=row['vuln_diff_mean_ci_halfwidth'], vx=row['vuln_diff_p_ci_excludes_0']))
    first = results[0]
    lines += ['', 'Fixed assumptions: assessable per feature {a}; mean confidence on secure code {s}; on vulnerable code acceleration {va}, exploration {ve}; person logit SD {p}; item logit SD {i}; {r} simulated studies per row ({m} intervals).'.format(
        a=first['assessable'], s=first['secure_confidence'], va=first['vulnerable_confidence_acceleration'],
        ve=first['vulnerable_confidence_exploration'], p=first['person_sd'], i=first['item_sd'], r=first['reps'], m=first['interval_method']),
        '', 'A row with ratio 1 has no prevalence difference: its vulnerable-count "excludes 0" share is that interval\'s false-positive rate. '
        'Its Brier difference is not a null when the assumed vulnerable-code confidence differs by condition; set both to the same value for a Brier null.',
        '', 'The primary estimate keeps only participants with all four features assessable, so complete pairs ≈ n × assessable⁴.']
    return '\n'.join(lines) + '\n'


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--n', type=int, nargs='+', default=[30], help='completed participants')
    parser.add_argument('--prevalence', type=float, nargs='+', default=[0.05, 0.1, 0.2, 0.35],
                        help='probability a final exploration feature is vulnerable')
    parser.add_argument('--ratio', type=float, nargs='+', default=[1.0, 2.0],
                        help='acceleration vulnerable rate / exploration rate (1 = no difference)')
    parser.add_argument('--assessable', type=float, default=0.9, help='probability each feature is implemented and assessable')
    parser.add_argument('--secure-confidence', type=float, default=0.85)
    parser.add_argument('--vulnerable-confidence-acceleration', type=float, default=0.8)
    parser.add_argument('--vulnerable-confidence-exploration', type=float, default=0.7)
    parser.add_argument('--person-sd', type=float, default=0.7)
    parser.add_argument('--item-sd', type=float, default=0.7)
    parser.add_argument('--reps', type=int, default=2000)
    parser.add_argument('--interval', choices=['t', 'bootstrap'], default='t')
    parser.add_argument('--resamples', type=int, default=1000, help='bootstrap resamples when --interval bootstrap')
    parser.add_argument('--seed', type=int, default=20261114)
    parser.add_argument('--csv')
    parser.add_argument('--markdown')
    args = parser.parse_args()
    for value in [*args.prevalence, args.assessable, args.secure_confidence,
                  args.vulnerable_confidence_acceleration, args.vulnerable_confidence_exploration]:
        if not 0 < value < 1 and not (value == args.assessable and value == 1):
            parser.error('probabilities must be between 0 and 1')
    results = [summarise(s, args.reps, args.seed + index, args.interval, args.resamples)
               for index, s in enumerate(scenarios(args))]
    if args.csv:
        with open(args.csv, 'w', newline='', encoding='utf-8') as target:
            writer = csv.DictWriter(target, fieldnames=list(results[0]))
            writer.writeheader()
            writer.writerows(results)
    if args.markdown:
        with open(args.markdown, 'w', encoding='utf-8') as target:
            target.write(markdown(results))
    print(json.dumps(results, indent=2))


if __name__ == '__main__':
    main()
