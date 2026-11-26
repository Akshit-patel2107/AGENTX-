"""Unit tests for SafeCommitGuard covering every unsafe commitment condition."""

import unittest

from agentx.intent_state import AgentConfig, ScoredCandidate, load_catalogue
from agentx.parser import IncrementalParser, tokenize_prompt
from agentx.safety_guard import SafeCommitGuard, verify_product_against_constraints


class TestSafeCommitGuard(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.catalogue = load_catalogue()
        cls.parser = IncrementalParser()
        cls.cfg = AgentConfig()
        cls.nike_black = next(p for p in cls.catalogue if p.sku == "RS-NK-001")

    def test_blocks_constraint_violations(self) -> None:
        # Outside budget
        tight = self.parser.parse(
            tokenize_prompt("Black Nike running shoes size 9 under 1500"), self.cfg
        ).slots
        self.assertFalse(verify_product_against_constraints(self.nike_black, tight).valid)

        # Wrong size
        wrong_sz = self.parser.parse(
            tokenize_prompt("Black Nike running shoes size 11"), self.cfg
        ).slots
        self.assertFalse(verify_product_against_constraints(self.nike_black, wrong_sz).valid)

        # Wrong colour
        wrong_col = self.parser.parse(
            tokenize_prompt("White Nike running shoes size 9"), self.cfg
        ).slots
        self.assertFalse(verify_product_against_constraints(self.nike_black, wrong_col).valid)

        # Wrong brand
        wrong_br = self.parser.parse(
            tokenize_prompt("Black Adidas running shoes size 9"), self.cfg
        ).slots
        self.assertFalse(verify_product_against_constraints(self.nike_black, wrong_br).valid)

        # Excluded colour
        excl_col = self.parser.parse(
            tokenize_prompt("Running shoes size 9 not black"), self.cfg
        ).slots
        self.assertFalse(verify_product_against_constraints(self.nike_black, excl_col).valid)

        # Stale product not in active candidate IDs
        valid_slots = self.parser.parse(
            tokenize_prompt("Black Nike running shoes size 9 under 2000"), self.cfg
        ).slots
        self.assertFalse(
            verify_product_against_constraints(self.nike_black, valid_slots, {"prod-999"}).valid
        )

        # Missing / None product
        self.assertFalse(verify_product_against_constraints(None, valid_slots).valid)

    def test_blocks_pending_correction_even_when_product_matches(self) -> None:
        valid_slots = self.parser.parse(
            tokenize_prompt("Black Nike running shoes size 9 under 2000"), self.cfg
        ).slots
        guard = SafeCommitGuard.evaluate(
            candidate=self.nike_black,
            candidates=[ScoredCandidate(product=self.nike_black, score=0.98, is_top_candidate=True)],
            slots=valid_slots,
            config=self.cfg,
            confidence=0.97,
            top_margin=0.35,
            lockout_remaining=2,
            stability_streak=3,
            is_ambiguous=False,
            has_inferred_only_brand=False,
            is_final_token=False,
            correction_pending=True,
        )
        self.assertFalse(guard.allowed)
        self.assertIsNotNone(guard.blocked_reason)


if __name__ == "__main__":
    unittest.main()
