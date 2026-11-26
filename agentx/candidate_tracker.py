"""Hard-filtering & soft-scoring candidate tracker over the product catalogue."""

from __future__ import annotations

from typing import Dict, List, Tuple

from .intent_state import ConstraintSlot, Product, ScoredCandidate, SlotKey
from .safety_guard import parse_budget_bounds


def evaluate_catalogue_candidates(
    slots: Dict[SlotKey, ConstraintSlot],
    catalogue: List[Product],
) -> List[ScoredCandidate]:
    """Filter out-of-stock & hard-constraint-violating products, then rank by match quality."""
    min_budget, max_budget = parse_budget_bounds(slots["budget"])
    scored: List[ScoredCandidate] = []

    for p in catalogue:
        if not p.in_stock:
            continue

        matched: List[str] = []
        missing: List[str] = []
        eliminated = False
        score = 0.50

        # Category (exclusions + positive; inferred category softens rather than hard-eliminates)
        if slots["category"].negated_values:
            if p.category in slots["category"].negated_values:
                eliminated = True
            else:
                matched.append(f"Excludes: {', '.join(slots['category'].negated_values)}")
                score += 0.06
        if not eliminated and slots["category"].value and slots["category"].values:
            if p.category in slots["category"].values:
                matched.append(f"Category: {p.category}")
                score += 0.22
            elif slots["category"].source == "user-confirmed":
                eliminated = True
            else:
                missing.append(f"Category ({slots['category'].value})")
                score -= 0.15
        elif not eliminated and not slots["category"].negated_values:
            missing.append("Category unspecified")

        # Colour (positive + negated; tentative 'maybe' colour softens)
        if not eliminated and slots["colour"].negated_values:
            if p.colour in slots["colour"].negated_values:
                eliminated = True
            else:
                matched.append(f"Excludes: {', '.join(slots['colour'].negated_values)}")
                score += 0.08
        if not eliminated and slots["colour"].values:
            if slots["colour"].source == "inferred":
                if p.colour in slots["colour"].values:
                    matched.append(f"Tentative colour: {p.colour}")
                    score += 0.10
                else:
                    missing.append(f"Tentative colour ({'/'.join(slots['colour'].values)})")
            elif p.colour in slots["colour"].values:
                matched.append(f"Colour: {p.colour}")
                score += 0.18
            else:
                eliminated = True
        elif not eliminated and not slots["colour"].negated_values:
            missing.append("Colour unspecified")

        # Size
        if not eliminated and slots["size"].values:
            if any(sz in p.sizes for sz in slots["size"].values):
                matched.append(f"Size: {'/'.join(slots['size'].values)}")
                score += 0.16
            else:
                eliminated = True
        elif not eliminated:
            missing.append("Size unspecified")

        # Budget (hard min/max eligibility)
        if not eliminated and (min_budget is not None or max_budget is not None):
            above_min = min_budget is None or p.price >= min_budget
            below_max = max_budget is None or p.price <= max_budget
            if above_min and below_max:
                if min_budget is not None and max_budget is not None:
                    matched.append(f"₹{min_budget:,}–₹{max_budget:,}")
                elif max_budget is not None:
                    matched.append(f"Under ₹{max_budget:,}")
                elif min_budget is not None:
                    matched.append(f"Above ₹{min_budget:,}")
                score += 0.18
            else:
                eliminated = True
        elif not eliminated:
            missing.append("Budget unspecified")

        # Brand (exclusions + positive; 'Similar to X' boosts rather than eliminates)
        if not eliminated and slots["brand"].negated_values:
            if p.brand in slots["brand"].negated_values:
                eliminated = True
            else:
                matched.append(f"Excludes brand: {', '.join(slots['brand'].negated_values)}")
                score += 0.06
        if not eliminated and slots["brand"].values:
            if slots["brand"].source == "inferred":
                raw_brand = slots["brand"].values[0].replace("Similar to ", "")
                if p.brand.lower() == raw_brand.lower():
                    matched.append(f"Brand cue: {p.brand}")
                    score += 0.12
                else:
                    missing.append(f"Similar to {raw_brand}")
            elif p.brand in slots["brand"].values:
                matched.append(f"Brand: {p.brand}")
                score += 0.20
            else:
                eliminated = True
        elif not eliminated and not slots["brand"].negated_values:
            missing.append("Brand unspecified")

        # Other semantic attributes
        if not eliminated and slots["other"].values:
            p_tags = set(p.tags)
            matched_tags = [t for t in slots["other"].values if t in p_tags]
            if matched_tags:
                matched.append(f"Traits: {', '.join(matched_tags)}")
                score += 0.08 * len(matched_tags)
            elif "waterproof" in slots["other"].values or "anc" in slots["other"].values:
                eliminated = True
            else:
                missing.append(f"Trait: {', '.join(slots['other'].values)}")

        if eliminated:
            continue

        final_score = round(min(0.99, max(0.05, score + (p.rating - 4.0) * 0.05)), 3)
        scored.append(
            ScoredCandidate(
                product=p,
                score=final_score,
                matched_constraints=matched,
                missing_constraints=missing,
                is_top_candidate=False,
            )
        )

    scored.sort(key=lambda item: (-item.score, -item.product.rating, item.product.price))
    if scored:
        scored[0].is_top_candidate = True
    return scored


class CandidateTracker:
    """Maintains ranked candidate pool, margin, and reduction ratio across tokens."""

    def __init__(self, catalogue: List[Product]) -> None:
        self.catalogue = catalogue
        self.total_catalogue_size = len(catalogue)

    def evaluate(
        self, slots: Dict[SlotKey, ConstraintSlot]
    ) -> Tuple[List[ScoredCandidate], float, float]:
        candidates = evaluate_catalogue_candidates(slots, self.catalogue)
        top_margin = (
            round(max(0.0, candidates[0].score - candidates[1].score), 3)
            if len(candidates) >= 2
            else (0.35 if len(candidates) == 1 else 0.0)
        )
        reduction_pct = (
            round(((self.total_catalogue_size - len(candidates)) / self.total_catalogue_size) * 100.0, 1)
            if self.total_catalogue_size > 0
            else 0.0
        )
        return candidates, top_margin, reduction_pct
