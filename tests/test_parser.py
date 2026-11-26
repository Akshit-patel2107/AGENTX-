"""Unit tests for agentx.parser (extraction, ranges, typos, Hinglish, negations, ambiguity)."""

import unittest

from agentx.intent_state import AgentConfig
from agentx.parser import IncrementalParser, tokenize_prompt


class TestIncrementalParser(unittest.TestCase):
    def setUp(self) -> None:
        self.parser = IncrementalParser()
        self.cfg = AgentConfig()

    def test_hinglish_and_written_numbers(self) -> None:
        out = self.parser.parse(
            tokenize_prompt("Kaala running shoes chahiye Nike size 9 do hazaar ke under"),
            self.cfg,
        )
        self.assertEqual(out.slots["colour"].value, "Black")
        self.assertEqual(out.slots["category"].value, "Running Shoes")
        self.assertEqual(out.slots["brand"].value, "Nike")
        self.assertEqual(out.slots["size"].value, "9")
        self.assertEqual(out.slots["budget"].values, ["2000"])

    def test_hinglish_post_negation_replacement(self) -> None:
        out = self.parser.parse(tokenize_prompt("black nahi white running shoes"), self.cfg)
        self.assertEqual(out.slots["colour"].value, "White")
        self.assertEqual(out.slots["colour"].negated_values, ["Black"])

    def test_budget_formats(self) -> None:
        k_out = self.parser.parse(tokenize_prompt("shoes under ₹2k"), self.cfg)
        self.assertEqual(k_out.slots["budget"].values, ["2000"])

        rng = self.parser.parse(tokenize_prompt("running shoes between 1000 and 3000"), self.cfg)
        self.assertEqual(rng.slots["budget"].values, ["1000..3000"])
        self.assertFalse(rng.correction_detected)

        around = self.parser.parse(tokenize_prompt("running shoes budget around 1500"), self.cfg)
        self.assertEqual(around.slots["budget"].values, ["1200..1800"])

        above = self.parser.parse(tokenize_prompt("running shoes above 1800"), self.cfg)
        self.assertEqual(above.slots["budget"].values, [">=1800"])

    def test_typo_and_transposition_tolerance(self) -> None:
        out = self.parser.parse(tokenize_prompt("blak runing shose size 9 under 2000"), self.cfg)
        self.assertEqual(out.slots["colour"].value, "Black")
        self.assertEqual(out.slots["category"].value, "Running Shoes")
        self.assertEqual(out.slots["size"].value, "9")

    def test_negations_and_double_negation(self) -> None:
        out = self.parser.parse(
            tokenize_prompt("Puma running shoes size 9 under 1700 not black not white"), self.cfg
        )
        self.assertEqual(out.slots["colour"].negated_values, ["Black", "White"])
        self.assertEqual(out.slots["colour"].values, [])

        cat_neg = self.parser.parse(tokenize_prompt("White shoes, but not running shoes"), self.cfg)
        self.assertIn("Running Shoes", cat_neg.slots["category"].negated_values)

    def test_context_sensitive_corrections_and_additions(self) -> None:
        instead = self.parser.parse(
            tokenize_prompt("Black instead of white running shoes"), self.cfg
        )
        self.assertEqual(instead.slots["colour"].values, ["Black"])
        self.assertEqual(instead.slots["colour"].negated_values, ["White"])

        addition = self.parser.parse(tokenize_prompt("Black and white running shoes"), self.cfg)
        self.assertEqual(addition.slots["colour"].values, ["Black", "White"])

    def test_ambiguity_and_unknown_token_preservation(self) -> None:
        apple = self.parser.parse(tokenize_prompt("Apple"), self.cfg)
        self.assertTrue(apple.is_ambiguous)

        maybe = self.parser.parse(tokenize_prompt("maybe blue shoes"), self.cfg)
        self.assertTrue(maybe.is_ambiguous)
        self.assertEqual(maybe.slots["colour"].source, "inferred")

        like_brand = self.parser.parse(
            tokenize_prompt("Running shoes something like Nike"), self.cfg
        )
        self.assertTrue(like_brand.is_ambiguous)
        self.assertEqual(like_brand.slots["brand"].source, "inferred")

        unk = self.parser.parse(tokenize_prompt("Black running shoes quantumfoam"), self.cfg)
        self.assertIn("quantumfoam", unk.unknown_tokens)


if __name__ == "__main__":
    unittest.main()
