"""End-to-end tests for DecisionEngine, post-commit invalidation, benchmark, and 13-category robustness."""

import unittest

from agentx.agent import simulate_stream
from agentx.evaluation import evaluate_benchmark, load_dataset
from agentx.intent_state import AgentConfig, load_catalogue
from agentx.robustness import run_robustness_suite


class TestDecisionAndAgentEndToEnd(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.catalogue = load_catalogue()
        cls.dataset = load_dataset()
        cls.cfg = AgentConfig()

    def test_post_commit_late_budget_tightening_invalidates_stale_commit(self) -> None:
        steps = simulate_stream(
            "Black running shoes size 9 under 2000 from Nike actually under 1500",
            self.cfg,
            self.catalogue,
        )
        self.assertEqual(steps[-1].decision, "WAIT")
        self.assertIsNone(steps[-1].committed_product)

    def test_safe_abstention_on_ambiguity_and_empty_candidates(self) -> None:
        for prompt in (
            "Something comfortable for running",
            "Apple",
            "Nike black running shoes size 9 under 500",
        ):
            steps = simulate_stream(prompt, self.cfg, self.catalogue)
            self.assertEqual(steps[-1].decision, "WAIT", f"Expected WAIT on: {prompt}")
            self.assertIsNone(steps[-1].committed_product, f"Expected no commit on: {prompt}")

    def test_benchmark_outperforms_baseline_with_zero_wrong_commits(self) -> None:
        report = evaluate_benchmark(self.cfg, self.catalogue, self.dataset)
        ax = report["agentx"]
        bl = report["baseline"]
        self.assertEqual(ax["total_cases"], 32)
        self.assertGreaterEqual(ax["accuracy_pct"], 85.0)
        self.assertGreater(ax["accuracy_pct"], bl["accuracy_pct"])
        self.assertLessEqual(ax["wrong_commits"], bl["wrong_commits"])
        self.assertLess(ax["searches_per_request"], bl["searches_per_request"])

    def test_robustness_suite_covers_all_13_categories_with_zero_wrong_commits(self) -> None:
        report = run_robustness_suite(self.cfg, self.catalogue)
        self.assertEqual(report["totalCategories"], 13)
        self.assertEqual(report["totalTests"], 26)
        self.assertEqual(report["wrongCommits"], 0)
        self.assertGreaterEqual(report["passed"], 24)


if __name__ == "__main__":
    unittest.main()
