"""Incremental token-by-token commerce constraint parser."""

from __future__ import annotations

import re
import time
from dataclasses import dataclass
from typing import Dict, List, Optional, Tuple

from .correction_handler import (
    CORRECTION_MARKERS,
    HINGLISH_POST_NEGATORS,
    NEGATION_MARKERS,
    CorrectionHandler,
)
from .intent_state import AgentConfig, ConstraintSlot, SlotKey, create_empty_slots

COLOURS = [
    "black",
    "white",
    "blue",
    "red",
    "grey",
    "gray",
    "navy",
    "green",
    "brown",
    "beige",
    "silver",
]

COLOUR_CANON: Dict[str, str] = {
    "black": "Black",
    "white": "White",
    "blue": "Blue",
    "red": "Red",
    "grey": "Grey",
    "gray": "Grey",
    "navy": "Navy",
    "green": "Green",
    "brown": "Brown",
    "beige": "Beige",
    "silver": "Silver",
}

HINGLISH_MAP: Dict[str, str] = {
    "kaala": "black",
    "kala": "black",
    "kaale": "black",
    "safed": "white",
    "ujla": "white",
    "neela": "blue",
    "nila": "blue",
    "laal": "red",
    "lal": "red",
    "hara": "green",
    "bhoora": "brown",
    "joota": "shoes",
    "joote": "shoes",
    "juta": "shoes",
    "jute": "shoes",
    "chahiye": "need",
    "dikhao": "show",
    "hazaar": "thousand",
    "hazar": "thousand",
    "do": "two",
    "teen": "three",
    "chaar": "four",
    "paanch": "five",
    "nahi": "not",
    "nhi": "not",
    "mat": "not",
    "ya": "or",
    "andar": "under",
    "kam": "under",
    "sasta": "budget",
    "mahanga": "expensive",
    "mehenga": "expensive",
}

BRANDS: Dict[str, str] = {
    "nike": "Nike",
    "adidas": "Adidas",
    "puma": "Puma",
    "asics": "Asics",
    "campus": "Campus",
    "woodland": "Woodland",
    "decathlon": "Decathlon",
    "boat": "boAt",
    "sony": "Sony",
    "noise": "Noise",
    "wildcraft": "Wildcraft",
    "zara": "Zara",
    "hrx": "HRX",
    "skechers": "Skechers",
}

AMBIGUOUS_TERMS = {"apple"}

NUMBER_WORDS: Dict[str, int] = {
    "one": 1,
    "two": 2,
    "three": 3,
    "four": 4,
    "five": 5,
    "six": 6,
    "seven": 7,
    "eight": 8,
    "nine": 9,
    "ten": 10,
    "eleven": 11,
    "twelve": 12,
    "fifteen": 15,
    "twenty": 20,
}

OTHER_TAGS = [
    "waterproof",
    "windproof",
    "lightweight",
    "comfortable",
    "cushioned",
    "breathable",
    "wireless",
    "anc",
    "laptop",
    "leather",
    "winter",
    "warm",
    "minimal",
    "classic",
    "gym",
    "travel",
    "marathon",
    "amoled",
]

CATEGORY_VOCAB = [
    "running",
    "shoes",
    "sneakers",
    "jacket",
    "jackets",
    "headphones",
    "headphone",
    "backpack",
    "backpacks",
    "bag",
    "watch",
    "smartwatch",
    "formal",
    "loafers",
    "windbreaker",
]

STOPWORDS = {
    "i", "want", "need", "show", "me", "looking", "for", "a", "an", "the", "in", "of",
    "from", "with", "to", "it", "is", "ke", "ki", "ka", "se", "under", "below", "less",
    "than", "max", "around", "between", "above", "over", "budget", "price", "rs", "inr",
    "rupees", "size", "uk", "number", "or", "and", "but", "that", "this", "some",
    "something", "anything", "maybe", "like", "similar", "please", "daily", "wear",
    "style", "look", "clean", "responsive", "cushioning", "stability", "monsoon", "long",
    "battery", "campus", "nice", "casual", "jogging", "office",
}


def tokenize_prompt(prompt: str) -> List[str]:
    """Split a shopper prompt into streaming word tokens."""
    normalized = prompt.strip().replace("—", " ").replace("–", " ")
    return [t.strip() for t in re.split(r"\s+", normalized) if t.strip()]


def clean_word(token: str) -> str:
    w = token.lower()
    w = re.sub(r"^[.,!?;:\"'()—–-]+|[.,!?;:\"'()—–-]+$", "", w)
    w = w.replace("₹", "").replace(",", "")
    return w


def levenshtein_distance(a: str, b: str) -> int:
    """Optimal string alignment (Damerau-Levenshtein) supporting adjacent transpositions."""
    m, n = len(a), len(b)
    if m == 0:
        return n
    if n == 0:
        return m
    dp = [[0] * (n + 1) for _ in range(m + 1)]
    for i in range(m + 1):
        dp[i][0] = i
    for j in range(n + 1):
        dp[0][j] = j
    for i in range(1, m + 1):
        for j in range(1, n + 1):
            cost = 0 if a[i - 1] == b[j - 1] else 1
            dp[i][j] = min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost)
            if i > 1 and j > 1 and a[i - 1] == b[j - 2] and a[i - 2] == b[j - 1]:
                dp[i][j] = min(dp[i][j], dp[i - 2][j - 2] + 1)
    return dp[m][n]


def fuzzy_match_vocabulary(
    word: str, candidates: List[str], config: AgentConfig
) -> Tuple[Optional[str], float]:
    if word in candidates:
        return word, 1.0
    if not config.typo_tolerance or len(word) < 4:
        return None, 0.0
    best: Optional[str] = None
    best_sim = 0.0
    for cand in candidates:
        if abs(len(cand) - len(word)) > 2:
            continue
        dist = levenshtein_distance(word, cand)
        sim = 1.0 - dist / max(len(word), len(cand))
        if sim >= config.fuzzy_match_threshold and sim > best_sim:
            best_sim = sim
            best = cand
    return best, best_sim


@dataclass
class ParseStepOutput:
    slots: Dict[SlotKey, ConstraintSlot]
    changed_slots: List[SlotKey]
    correction_detected: bool
    correction_slot: Optional[SlotKey]
    correction_detail: Optional[str]
    is_ambiguous: bool
    unknown_tokens: List[str]
    normalized_tokens: List[str]
    parse_latency_ms: float


class IncrementalParser:
    """Deterministic incremental parser supporting typos, Hinglish, ranges, negations, and ambiguity."""

    def parse(
        self,
        tokens: List[str],
        config: AgentConfig,
        previous_slots: Optional[Dict[SlotKey, ConstraintSlot]] = None,
    ) -> ParseStepOutput:
        start = time.perf_counter()
        slots = create_empty_slots()

        normalized = [
            HINGLISH_MAP[clean_word(t)]
            if config.hinglish_normalization and clean_word(t) in HINGLISH_MAP
            else clean_word(t)
            for t in tokens
        ]

        correction_detected = False
        correction_slot: Optional[SlotKey] = None
        correction_detail: Optional[str] = None
        is_ambiguous = False
        unknown_tokens: List[str] = []

        def prev_det(k: SlotKey) -> Optional[int]:
            return previous_slots[k].detected_at_token if previous_slots else None

        pending_correction_window = 0
        pending_negation_window = 0
        consumed_next_negation = False
        pending_or_and_window = 0
        pending_brand_like_window = 0
        pending_instead_of_window = 0
        pending_between_first: Optional[int] = None
        pending_between_window = 0
        pending_around_window = 0
        pending_min_price_window = 0
        pending_maybe_window = 0
        saw_running_word = False
        saw_formal_word = False
        saw_something_vague = False

        brand_keys = list(BRANDS.keys())
        brand_key_set = set(brand_keys)
        colour_set = set(COLOURS)
        total = len(tokens)

        for i, w in enumerate(normalized):
            prev_w = normalized[i - 1] if i > 0 else ""
            next_w = normalized[i + 1] if i + 1 < total else ""
            raw_tok = tokens[i]
            prev_raw = tokens[i - 1] if i > 0 else ""
            token_recognized = False

            if not w:
                continue

            if w in AMBIGUOUS_TERMS:
                is_ambiguous = True
                token_recognized = True

            # "X instead of Y" -> keep X and exclude Y
            if w == "instead" and next_w == "of":
                pending_instead_of_window = 3
                token_recognized = True
            elif w in CORRECTION_MARKERS or (w == "no" and i > 0 and "," in raw_tok):
                pending_correction_window = 4
                token_recognized = True

            if w in NEGATION_MARKERS:
                token_recognized = True
                if consumed_next_negation and w == "not":
                    consumed_next_negation = False
                    pending_correction_window = 3
                elif CorrectionHandler.is_replacement_cue(
                    w, raw_tok, prev_raw, next_w, brand_key_set, colour_set
                ):
                    pending_correction_window = 4
                else:
                    pending_negation_window = 2

            if w in {"or", "and"}:
                pending_or_and_window = 2
                token_recognized = True
            if w == "between":
                pending_between_window = 5
                pending_between_first = None
                token_recognized = True
            if w in {"around", "approx", "about"}:
                pending_around_window = 3
                token_recognized = True
            if w in {"above", "over", "min", "minimum"}:
                pending_min_price_window = 3
                token_recognized = True
            if w in {"something", "anything", "maybe"}:
                saw_something_vague = True
                if w == "maybe":
                    pending_maybe_window = 2
                token_recognized = True
            if w in {"like", "similar"}:
                pending_brand_like_window = 2
                token_recognized = True

            if config.hinglish_normalization and ("sasta" in raw_tok.lower() or w == "expensive"):
                token_recognized = True
                if w == "expensive":
                    is_ambiguous = True
                    if "premium" not in slots["other"].values:
                        slots["other"].values.append("premium")
                        slots["other"].value = ", ".join(v.capitalize() for v in slots["other"].values)
                        slots["other"].status = "detected"
                        slots["other"].source = "inferred"
                        slots["other"].confidence = 0.6

            # 1. Category parsing + category negation
            cat_match, cat_sim = fuzzy_match_vocabulary(w, CATEGORY_VOCAB, config)
            cw = cat_match or w

            if cw in {"running", "jogging", "marathon"}:
                token_recognized = True
                if config.strict_negation and pending_negation_window > 0 and next_w == "shoes":
                    if "Running Shoes" not in slots["category"].negated_values:
                        slots["category"].negated_values.append("Running Shoes")
                    if slots["category"].value == "Running Shoes":
                        slots["category"].previous_value = "Running Shoes"
                        slots["category"].value = "Sneakers"
                        slots["category"].values = ["Sneakers"]
                        slots["category"].status = "updated"
                        slots["category"].source = "inferred"
                        slots["category"].note = "Excluded Running Shoes"
                        if i >= total - 2:
                            correction_detected = True
                            correction_slot = "category"
                            correction_detail = "CATEGORY EXCLUDED: Not Running Shoes"
                    pending_negation_window = 0
                    continue
                saw_running_word = True
                if slots["category"].value is None and saw_something_vague:
                    CorrectionHandler.apply_slot_value(
                        slots, "category", "Running Shoes", i, total, 0.62, "inferred",
                        False, pending_correction_window > 0, prev_det("category"),
                        "Inferred from activity cue",
                    )
                    is_ambiguous = True

            if cw in {"formal", "office", "loafers"}:
                saw_formal_word = True
                token_recognized = True

            if cw in {"shoes", "shoe", "footwear"}:
                token_recognized = True
                if "Running Shoes" in slots["category"].negated_values:
                    if slots["category"].value in {None, "Running Shoes"}:
                        slots["category"].value = "Not Running Shoes"
                        slots["category"].values = []
                        slots["category"].source = "inferred"
                        slots["category"].status = "confirmed"
                        is_ambiguous = True
                else:
                    cat = "Formal Shoes" if saw_formal_word else "Running Shoes"
                    sim = cat_sim if cat_match else 1.0
                    conf = (0.94 if (saw_running_word or saw_formal_word) else 0.78) * sim
                    ev = CorrectionHandler.apply_slot_value(
                        slots, "category", cat, i, total,
                        min(0.98, max(0.70, conf)),
                        "user-confirmed" if (saw_running_word or saw_formal_word) else "inferred",
                        False, pending_correction_window > 0, prev_det("category"),
                    )
                    if ev.detected:
                        correction_detected, correction_slot, correction_detail = True, ev.slot, ev.detail
            elif cw in {"sneakers", "sneaker"}:
                token_recognized = True
                ev = CorrectionHandler.apply_slot_value(
                    slots, "category", "Sneakers", i, total, 0.96 * (cat_sim or 1.0),
                    "user-confirmed", False, pending_correction_window > 0, prev_det("category"),
                )
                if ev.detected:
                    correction_detected, correction_slot, correction_detail = True, ev.slot, ev.detail
            elif cw in {"jacket", "jackets", "windbreaker", "parka"}:
                token_recognized = True
                ev = CorrectionHandler.apply_slot_value(
                    slots, "category", "Jackets", i, total, 0.96 * (cat_sim or 1.0),
                    "user-confirmed", False, pending_correction_window > 0, prev_det("category"),
                )
                if ev.detected:
                    correction_detected, correction_slot, correction_detail = True, ev.slot, ev.detail
            elif cw in {"headphones", "headphone", "earphones"}:
                token_recognized = True
                ev = CorrectionHandler.apply_slot_value(
                    slots, "category", "Headphones", i, total, 0.96 * (cat_sim or 1.0),
                    "user-confirmed", False, pending_correction_window > 0, prev_det("category"),
                )
                if ev.detected:
                    correction_detected, correction_slot, correction_detail = True, ev.slot, ev.detail
            elif cw in {"backpack", "backpacks", "bag", "daypack"}:
                token_recognized = True
                ev = CorrectionHandler.apply_slot_value(
                    slots, "category", "Backpacks", i, total, 0.94 * (cat_sim or 1.0),
                    "user-confirmed", False, pending_correction_window > 0, prev_det("category"),
                )
                if ev.detected:
                    correction_detected, correction_slot, correction_detail = True, ev.slot, ev.detail
            elif cw in {"smartwatch", "watch"}:
                token_recognized = True
                ev = CorrectionHandler.apply_slot_value(
                    slots, "category", "Smartwatches", i, total, 0.93 * (cat_sim or 1.0),
                    "user-confirmed", False, pending_correction_window > 0, prev_det("category"),
                )
                if ev.detected:
                    correction_detected, correction_slot, correction_detail = True, ev.slot, ev.detail

            # 2. Colour parsing
            col_match, col_sim = fuzzy_match_vocabulary(w, COLOURS, config)
            if col_match:
                token_recognized = True
                canon_col = COLOUR_CANON[col_match]
                raw_next = clean_word(tokens[i + 1]) if i + 1 < total else ""
                next_is_post_neg = (
                    config.strict_negation
                    and pending_negation_window == 0
                    and raw_next in HINGLISH_POST_NEGATORS
                )
                is_instead_of = pending_instead_of_window > 0
                is_tentative = pending_maybe_window > 0

                if is_instead_of or (
                    config.strict_negation and (pending_negation_window > 0 or next_is_post_neg)
                ):
                    ev = CorrectionHandler.apply_exclusion(
                        slots, "colour", canon_col, i, total, prev_det("colour"), is_instead_of
                    )
                    if ev.detected:
                        correction_detected, correction_slot, correction_detail = True, ev.slot, ev.detail
                    pending_negation_window = 0
                    pending_instead_of_window = 0
                    if next_is_post_neg:
                        consumed_next_negation = True
                elif is_tentative:
                    CorrectionHandler.apply_slot_value(
                        slots, "colour", canon_col, i, total, 0.58, "inferred", False, False,
                        prev_det("colour"), 'Tentative preference ("maybe") — not hard-confirmed',
                    )
                    is_ambiguous = True
                    pending_maybe_window = 0
                else:
                    was_only_negated = (
                        len(slots["colour"].values) == 0 and len(slots["colour"].negated_values) > 0
                    )
                    if was_only_negated:
                        slots["colour"].previous_value = slots["colour"].value
                        slots["colour"].values = [canon_col]
                        slots["colour"].value = canon_col
                        slots["colour"].status = "updated"
                        slots["colour"].confidence = round(0.95 * col_sim, 2)
                        slots["colour"].source = "user-confirmed"
                        slots["colour"].updated_at_token = i
                        slots["colour"].note = (
                            f"Replaced excluded {', '.join(slots['colour'].negated_values)} with {canon_col}"
                        )
                        if i == total - 1:
                            correction_detected = True
                            correction_slot = "colour"
                            correction_detail = (
                                f"COLOUR UPDATED: Not {', '.join(slots['colour'].negated_values)} -> {canon_col}"
                            )
                    else:
                        ev = CorrectionHandler.apply_slot_value(
                            slots, "colour", canon_col, i, total, round(0.95 * col_sim, 2),
                            "user-confirmed", pending_or_and_window > 0, pending_correction_window > 0,
                            prev_det("colour"),
                        )
                        if ev.detected:
                            correction_detected, correction_slot, correction_detail = True, ev.slot, ev.detail

            # 3. Brand parsing
            br_match, br_sim = fuzzy_match_vocabulary(w, brand_keys, config)
            if br_match:
                token_recognized = True
                canon_br = BRANDS[br_match]
                is_similar = pending_brand_like_window > 0
                if config.strict_negation and pending_negation_window > 0:
                    ev = CorrectionHandler.apply_exclusion(
                        slots, "brand", canon_br, i, total, prev_det("brand"), False
                    )
                    if ev.detected:
                        correction_detected, correction_slot, correction_detail = True, ev.slot, ev.detail
                    pending_negation_window = 0
                else:
                    ev = CorrectionHandler.apply_slot_value(
                        slots,
                        "brand",
                        f"Similar to {canon_br}" if is_similar else canon_br,
                        i,
                        total,
                        0.58 if is_similar else round(0.96 * br_sim, 2),
                        "inferred" if is_similar else "user-confirmed",
                        pending_or_and_window > 0,
                        pending_correction_window > 0,
                        prev_det("brand"),
                        "Brand similarity cue — not hard-confirmed" if is_similar else None,
                    )
                    if ev.detected:
                        correction_detected, correction_slot, correction_detail = True, ev.slot, ev.detail
                    if is_similar:
                        is_ambiguous = True

            # 4. Size parsing
            numeric_val: Optional[int] = (
                int(w) if w.isdigit() else NUMBER_WORDS.get(w)
            )
            if (
                numeric_val is not None
                and 6 <= numeric_val <= 12
                and (
                    prev_w in {"size", "uk", "number"}
                    or (pending_correction_window > 0 and slots["size"].value is not None)
                )
            ):
                token_recognized = True
                ev = CorrectionHandler.apply_slot_value(
                    slots, "size", str(numeric_val), i, total, 0.96, "user-confirmed",
                    pending_or_and_window > 0, pending_correction_window > 0, prev_det("size"),
                )
                if ev.detected:
                    correction_detected, correction_slot, correction_detail = True, ev.slot, ev.detail
            elif re.match(r"^(s|m|l|xl)$", w, re.I) and (
                prev_w == "size" or slots["category"].value == "Jackets"
            ):
                token_recognized = True
                ev = CorrectionHandler.apply_slot_value(
                    slots, "size", w.upper(), i, total, 0.94, "user-confirmed",
                    pending_or_and_window > 0, pending_correction_window > 0, prev_det("size"),
                )
                if ev.detected:
                    correction_detected, correction_slot, correction_detail = True, ev.slot, ev.detail
            elif re.match(r"^\d{2}l$", w, re.I):
                token_recognized = True
                ev = CorrectionHandler.apply_slot_value(
                    slots, "size", w.upper(), i, total, 0.95, "user-confirmed",
                    False, pending_correction_window > 0, prev_det("size"),
                )
                if ev.detected:
                    correction_detected, correction_slot, correction_detail = True, ev.slot, ev.detail

            # 5. Budget parsing (under ₹2k, between 1000 and 3000, around 1500, above 1000, two thousand)
            detected_budget: Optional[int] = None
            if re.match(r"^\d+(\.\d+)?k$", w):
                detected_budget = round(float(w[:-1]) * 1000)
            elif re.match(r"^\d{3,5}$", w):
                n = int(w)
                if 500 <= n <= 30000:
                    detected_budget = n
            elif w == "thousand" and prev_w:
                mult = NUMBER_WORDS.get(prev_w) or (int(prev_w) if prev_w.isdigit() else None)
                if mult and 1 <= mult <= 20:
                    detected_budget = mult * 1000

            if detected_budget is not None:
                token_recognized = True
                if pending_between_window > 0 and pending_between_first is None:
                    pending_between_first = detected_budget
                    slots["budget"].value = f">= ₹{detected_budget:,} ..."
                    slots["budget"].values = [f">={detected_budget}"]
                    slots["budget"].status = "detected"
                    slots["budget"].confidence = 0.78
                    slots["budget"].detected_at_token = (
                        prev_det("budget") if prev_det("budget") is not None else i
                    )
                    slots["budget"].updated_at_token = i
                    slots["budget"].note = "Waiting for upper range bound"
                elif pending_between_window > 0 and pending_between_first is not None:
                    lo = min(pending_between_first, detected_budget)
                    hi = max(pending_between_first, detected_budget)
                    slots["budget"].value = f"₹{lo:,} – ₹{hi:,}"
                    slots["budget"].values = [f"{lo}..{hi}"]
                    slots["budget"].status = "confirmed"
                    slots["budget"].confidence = 0.95
                    slots["budget"].source = "user-confirmed"
                    slots["budget"].detected_at_token = (
                        prev_det("budget") if prev_det("budget") is not None else i
                    )
                    slots["budget"].updated_at_token = i
                    slots["budget"].note = "Confirmed min-max budget range"
                    pending_between_first = None
                    pending_between_window = 0
                elif pending_around_window > 0:
                    lo = max(0, round(detected_budget * 0.8))
                    hi = round(detected_budget * 1.2)
                    ev = CorrectionHandler.apply_slot_value(
                        slots, "budget", f"~₹{detected_budget:,} (±20%)", i, total, 0.90,
                        "user-confirmed", False, pending_correction_window > 0, prev_det("budget"),
                        f"Approximate range ₹{lo}–₹{hi}",
                    )
                    slots["budget"].values = [f"{lo}..{hi}"]
                    if ev.detected:
                        correction_detected, correction_slot, correction_detail = True, ev.slot, ev.detail
                    pending_around_window = 0
                elif pending_min_price_window > 0:
                    ev = CorrectionHandler.apply_slot_value(
                        slots, "budget", f">= ₹{detected_budget:,}", i, total, 0.94,
                        "user-confirmed", False, pending_correction_window > 0, prev_det("budget"),
                    )
                    slots["budget"].values = [f">={detected_budget}"]
                    if ev.detected:
                        correction_detected, correction_slot, correction_detail = True, ev.slot, ev.detail
                    pending_min_price_window = 0
                else:
                    ev = CorrectionHandler.apply_slot_value(
                        slots, "budget", f"<= ₹{detected_budget:,}", i, total, 0.95,
                        "user-confirmed", False, pending_correction_window > 0, prev_det("budget"),
                    )
                    slots["budget"].values = [str(detected_budget)]
                    if ev.detected:
                        correction_detected, correction_slot, correction_detail = True, ev.slot, ev.detail

            # 6. Other tags
            tag_match, _ = fuzzy_match_vocabulary(w, OTHER_TAGS, config)
            if tag_match:
                token_recognized = True
                if tag_match not in slots["other"].values:
                    slots["other"].values.append(tag_match)
                    slots["other"].value = ", ".join(v.capitalize() for v in slots["other"].values)
                    slots["other"].status = "confirmed"
                    slots["other"].confidence = 0.88
                    slots["other"].detected_at_token = (
                        prev_det("other") if prev_det("other") is not None else i
                    )
                    slots["other"].updated_at_token = i

            if not token_recognized and w not in STOPWORDS and w not in NUMBER_WORDS and not w.isdigit():
                unknown_tokens.append(raw_tok)

            if pending_correction_window > 0:
                pending_correction_window -= 1
            if pending_negation_window > 0:
                pending_negation_window -= 1
            if pending_or_and_window > 0:
                pending_or_and_window -= 1
            if pending_brand_like_window > 0:
                pending_brand_like_window -= 1
            if pending_instead_of_window > 0:
                pending_instead_of_window -= 1
            if pending_between_window > 0:
                pending_between_window -= 1
            if pending_around_window > 0:
                pending_around_window -= 1
            if pending_min_price_window > 0:
                pending_min_price_window -= 1
            if pending_maybe_window > 0:
                pending_maybe_window -= 1

        # Changed slots vs previous state
        changed_slots: List[SlotKey] = []
        if previous_slots is not None:
            for k in slots:
                if (
                    slots[k].value != previous_slots[k].value
                    or slots[k].values != previous_slots[k].values
                    or slots[k].negated_values != previous_slots[k].negated_values
                ):
                    changed_slots.append(k)
        else:
            for k in slots:
                if slots[k].value is not None:
                    changed_slots.append(k)

        confirmed_count = sum(
            1
            for k, s in slots.items()
            if k != "other" and s.value is not None and s.source == "user-confirmed"
        )
        if saw_something_vague and confirmed_count < 2:
            is_ambiguous = True

        parse_latency_ms = max(0.05, round((time.perf_counter() - start) * 1000, 3))
        return ParseStepOutput(
            slots=slots,
            changed_slots=changed_slots,
            correction_detected=correction_detected,
            correction_slot=correction_slot,
            correction_detail=correction_detail,
            is_ambiguous=is_ambiguous,
            unknown_tokens=unknown_tokens,
            normalized_tokens=normalized,
            parse_latency_ms=parse_latency_ms,
        )
