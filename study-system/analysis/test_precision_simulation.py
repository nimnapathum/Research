import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from precision_simulation import markdown, summarise


def scenario(n=30, exploration=0.2, acceleration=0.2, assessable=0.9):
    return {'n': n, 'prevalence_exploration': exploration, 'prevalence_acceleration': acceleration, 'ratio': 1,
            'assessable': assessable, 'secure_confidence': 0.85, 'vulnerable_confidence_acceleration': 0.8,
            'vulnerable_confidence_exploration': 0.7, 'person_sd': 0.7, 'item_sd': 0.7}


class PrecisionSimulationTest(unittest.TestCase):
    def test_deterministic_for_a_seed(self):
        self.assertEqual(summarise(scenario(), 50, 7), summarise(scenario(), 50, 7))

    def test_larger_samples_give_narrower_intervals(self):
        small = summarise(scenario(n=15), 300, 1)
        large = summarise(scenario(n=60), 300, 1)
        self.assertLess(large['brier_diff_mean_ci_halfwidth'], small['brier_diff_mean_ci_halfwidth'])
        self.assertLess(large['vuln_diff_mean_ci_halfwidth'], small['vuln_diff_mean_ci_halfwidth'])

    def test_rare_vulnerabilities_make_discrimination_often_unestimable(self):
        rare = summarise(scenario(exploration=0.01, acceleration=0.01), 300, 2)
        common = summarise(scenario(exploration=0.3, acceleration=0.3), 300, 2)
        self.assertLess(rare['p_discrimination_estimable'], 0.9)
        self.assertGreater(common['p_discrimination_estimable'], 0.99)
        self.assertLess(rare['mean_vulnerable_finals'], common['mean_vulnerable_finals'])

    def test_no_difference_scenario_keeps_false_positive_rate_near_nominal(self):
        null = summarise(scenario(exploration=0.25, acceleration=0.25), 800, 3)
        self.assertLess(null['vuln_diff_p_ci_excludes_0'], 0.1)
        self.assertAlmostEqual(null['vuln_diff_mean_estimate'], 0, delta=0.03)

    def test_missing_features_shrink_complete_pairs(self):
        self.assertLess(summarise(scenario(assessable=0.7), 200, 4)['mean_complete_pairs'],
                        summarise(scenario(assessable=0.95), 200, 4)['mean_complete_pairs'])

    def test_bootstrap_interval_option_runs(self):
        result = summarise(scenario(n=10), 5, 5, 'bootstrap', 200)
        self.assertEqual(result['interval_method'], 'bootstrap')
        self.assertIn('| 10 |', markdown([result]))


if __name__ == '__main__':
    unittest.main()
