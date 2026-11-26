"""Unit tests for catalogue diagnostics and candidate tracking."""

import unittest

from agentx.candidate_tracker import evaluate_catalogue_candidates
from agentx.intent_state import AgentConfig, analyze_catalogue_quality, load_catalogue
from agentx.parser import IncrementalParser, tokenize_prompt


class TestCandidateTracker(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.catalogue = load_catalogue()
        cls.parser = IncrementalParser()
        cls.cfg = AgentConfig()

    def test_catalogue_quality_diagnostics(self) -> None:
        diag = analyze_catalogue_quality(self.catalogue)
        self.assertGreaterEqual(diag["totalProducts"], 50)
        self.assertEqual(diag["duplicateSkuCount"], 0)
        self.assertEqual(diag["invalidPriceCount"], 0)
        self.assertGreaterEqual(diag["uniqueBrands"], 10)

    def test_budget_range_and_exclusion_filtering(self) -> None:
        parsed = self.parser.parse(
            tokenize_prompt("Running shoes between 1500 and 2000 not black"), self.cfg
        )
        cands = evaluate_catalogue_candidates(parsed.slots, self.catalogue)
        self.assertGreater(len(cands), 0)
        for c in cands:
            self.assertGreaterEqual(c.product.price, 1500)
            self.assertLessEqual(c.product.price, 2000)
            self.assertNotEqual(c.product.colour, "Black")
            self.assertTrue(c.product.in_stock)

    def test_empty_candidate_set_returns_zero(self) -> None:
        parsed = self.parser.parse(
            tokenize_prompt("Nike running shoes black size 9 under 500"), self.cfg
        )
        cands = evaluate_catalogue_candidates(parsed.slots, self.catalogue)
        self.assertEqual(len(cands), 0)


if __name__ == "__main__":
    unittest.main()
