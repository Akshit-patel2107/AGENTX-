"""Unit tests for intent state, repeated constraints, corrections, and session isolation."""

import unittest

from agentx.agent import AgentX, simulate_stream
from agentx.intent_state import AgentConfig, load_catalogue


class TestStateAndCorrections(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.catalogue = load_catalogue()
        cls.cfg = AgentConfig()

    def test_repeated_constraints_no_false_correction_or_extra_search(self) -> None:
        steps = simulate_stream("black black black", self.cfg, self.catalogue)
        self.assertEqual(len(steps), 3)
        self.assertFalse(steps[1].correction_detected)
        self.assertFalse(steps[2].correction_detected)
        self.assertFalse(steps[1].search_decision.executed)
        self.assertFalse(steps[2].search_decision.executed)

    def test_mid_stream_correction_triggers_lockout_and_recovery(self) -> None:
        steps = simulate_stream(
            "Black running shoes size 9 under 2000 from Nike actually white shoes from Adidas",
            self.cfg,
            self.catalogue,
        )
        corr = next((s for s in steps if s.correction_detected), None)
        self.assertIsNotNone(corr)
        assert corr is not None
        self.assertEqual(corr.slots["colour"].previous_value, "Black")
        self.assertEqual(corr.slots["colour"].value, "White")
        self.assertTrue(corr.candidate_space_rebuilt)
        self.assertGreater(corr.lockout_remaining, 0)

        final_step = steps[-1]
        self.assertEqual(final_step.decision, "COMMIT")
        self.assertIsNotNone(final_step.committed_product)
        assert final_step.committed_product is not None
        self.assertEqual(final_step.committed_product.brand, "Adidas")
        self.assertEqual(final_step.committed_product.colour, "White")

    def test_session_isolation_and_clean_reset(self) -> None:
        s1 = AgentX(catalogue=self.catalogue, config=self.cfg, session_id="s1")
        s2 = AgentX(catalogue=self.catalogue, config=self.cfg, session_id="s2")

        s1.process_token("Black")
        s1.process_token("Nike")
        s2.process_token("White")
        s2.process_token("Adidas")

        self.assertEqual(s1.steps[-1].slots["colour"].value, "Black")
        self.assertEqual(s2.steps[-1].slots["colour"].value, "White")

        s1.reset()
        self.assertEqual(len(s1.steps), 0)
        after = s1.process_token("Blue")
        self.assertEqual(after.slots["colour"].value, "Blue")
        self.assertIsNone(after.slots["brand"].value)
        self.assertFalse(after.correction_detected)


if __name__ == "__main__":
    unittest.main()
