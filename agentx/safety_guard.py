"""Dedicated SafeCommitGuard verifying every product commitment before COMMIT."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Dict, List, Optional, Set, Tuple

from .intent_state import (
    AgentConfig,
    ConstraintSlot,
    GuardrailCheck,
    Product,
    ScoredCandidate,
    SlotKey,
)


def parse_budget_bounds(budget_slot: ConstraintSlot) -> Tuple[Optional[int], Optional[int]]:
    """Parse structured budget slot values into (min_price, max_price)."""
    if not budget_slot.values:
        return None, None
    raw = budget_slot.values[0]
    if ".." in raw:
        parts = raw.split("..", 1)
        try:
            return int(parts[0]), int(parts[1])
        except ValueError:
            return None, None
    if raw.startswith(">="):
        try:
            return int(raw[2:]), None
        except ValueError:
            return None, None
    try:
        return None, int(raw)
    except ValueError:
        return None, None


@dataclass
class ConstraintVerification:
    valid: bool
    violations: List[str] = field(default_factory=list)


def verify_product_against_constraints(
    product: Optional[Product],
    slots: Dict[SlotKey, ConstraintSlot],
    active_candidate_ids: Optional[Set[str]] = None,
) -> ConstraintVerification:
    """Strictly validate a candidate product against all confirmed constraints and exclusions."""
    violations: List[str] = []

    if product is None:
        return ConstraintVerification(valid=False, violations=["Product does not exist in catalogue"])

    if not product.in_stock:
        violations.append(f"{product.sku} is out of stock")

    if active_candidate_ids is not None and product.id not in active_candidate_ids:
        violations.append(f"{product.sku} is stale (absent from current candidate pool)")

    # Category & category exclusions
    if product.category in slots["category"].negated_values:
        violations.append(f"Category {product.category} is explicitly excluded")
    if (
        slots["category"].value
        and slots["category"].source == "user-confirmed"
        and slots["category"].values
        and product.category not in slots["category"].values
    ):
        violations.append(
            f"Category {product.category} != required {' / '.join(slots['category'].values)}"
        )

    # Colour & colour exclusions
    if product.colour in slots["colour"].negated_values:
        violations.append(f"Colour {product.colour} is explicitly excluded")
    if (
        slots["colour"].values
        and slots["colour"].source == "user-confirmed"
        and product.colour not in slots["colour"].values
    ):
        violations.append(
            f"Colour {product.colour} != required {' / '.join(slots['colour'].values)}"
        )

    # Size
    if (
        slots["size"].values
        and slots["size"].source == "user-confirmed"
        and not any(sz in product.sizes for sz in slots["size"].values)
    ):
        violations.append(
            f"Size {'/'.join(slots['size'].values)} unavailable (has {', '.join(product.sizes) or 'none'})"
        )

    # Budget bounds
    min_price, max_price = parse_budget_bounds(slots["budget"])
    if min_price is not None and product.price < min_price:
        violations.append(f"Price ₹{int(product.price):,} below min ₹{min_price:,}")
    if max_price is not None and product.price > max_price:
        violations.append(f"Price ₹{int(product.price):,} exceeds budget ₹{max_price:,}")

    # Brand & brand exclusions
    if product.brand in slots["brand"].negated_values:
        violations.append(f"Brand {product.brand} is explicitly excluded")
    if (
        slots["brand"].values
        and slots["brand"].source == "user-confirmed"
        and product.brand not in slots["brand"].values
    ):
        violations.append(
            f"Brand {product.brand} != required {' / '.join(slots['brand'].values)}"
        )

    # Hard semantic attributes
    p_tags = set(product.tags)
    for tag in ("waterproof", "anc"):
        if tag in slots["other"].values and tag not in p_tags:
            violations.append(f"Missing required attribute: {tag}")

    return ConstraintVerification(valid=len(violations) == 0, violations=violations)


@dataclass
class SafeCommitGuardResult:
    allowed: bool
    guardrails: List[GuardrailCheck]
    blocked_reason: Optional[str]
    constraint_violations: List[str]


class SafeCommitGuard:
    """Evaluates all 7 blocking guardrails before allowing any COMMIT action."""

    @staticmethod
    def evaluate(
        candidate: Optional[Product],
        candidates: List[ScoredCandidate],
        slots: Dict[SlotKey, ConstraintSlot],
        config: AgentConfig,
        confidence: float,
        top_margin: float,
        lockout_remaining: int,
        stability_streak: int,
        is_ambiguous: bool,
        has_inferred_only_brand: bool,
        is_final_token: bool,
        correction_pending: bool = False,
    ) -> SafeCommitGuardResult:
        active_ids = {c.product.id for c in candidates}
        verification = verify_product_against_constraints(candidate, slots, active_ids)

        confirmed_slots = [
            k
            for k, s in slots.items()
            if k != "other" and s.value is not None and s.source == "user-confirmed"
        ]
        has_category = (
            slots["category"].value is not None
            and slots["category"].source == "user-confirmed"
            and len(slots["category"].values) > 0
        )
        new_count = len(candidates)

        unique_or_clear_margin = (
            new_count == 1
            or (new_count <= 2 and top_margin >= 0.08 and len(confirmed_slots) >= 3)
            or (is_final_token and new_count <= 3 and len(confirmed_slots) >= 3)
        )

        guardrails = [
            GuardrailCheck(
                id="category",
                label="Category Confirmed",
                passed=has_category,
                detail=f"Locked to {slots['category'].value}"
                if has_category
                else "Category still unspecified or inferred",
            ),
            GuardrailCheck(
                id="eligibility",
                label="Hard Constraint Compliance",
                passed=verification.valid,
                detail=f"Product {candidate.sku} satisfies all confirmed constraints & exclusions"
                if verification.valid and candidate
                else (verification.violations[0] if verification.violations else "Candidate failed hard constraint verification"),
            ),
            GuardrailCheck(
                id="lockout",
                label="Correction Lockout Clear",
                passed=lockout_remaining == 0 and not correction_pending,
                detail="No active post-correction cooldown"
                if (lockout_remaining == 0 and not correction_pending)
                else f"Cooldown active ({max(1, lockout_remaining)} token(s) remaining)",
            ),
            GuardrailCheck(
                id="ambiguity",
                label="Zero Unresolved Ambiguity",
                passed=not is_ambiguous and not has_inferred_only_brand,
                detail="All active constraints are user-confirmed"
                if (not is_ambiguous and not has_inferred_only_brand)
                else "Inferred or vague cue detected — withholding commit",
            ),
            GuardrailCheck(
                id="margin",
                label="Candidate Isolation",
                passed=new_count > 0 and unique_or_clear_margin,
                detail="0 products match active constraints"
                if new_count == 0
                else (
                    "Unique eligible candidate isolated"
                    if new_count == 1
                    else f"{new_count} candidates remain (margin Δ{top_margin:.2f})"
                ),
            ),
            GuardrailCheck(
                id="stability",
                label="Stability Window",
                passed=stability_streak >= config.min_stability_tokens
                or (new_count == 1 and len(confirmed_slots) >= 3),
                detail=f"Top candidate stable for {stability_streak}/{config.min_stability_tokens} token(s)",
            ),
            GuardrailCheck(
                id="threshold",
                label=f"Confidence >= {round(config.commit_confidence_threshold * 100)}%",
                passed=confidence >= config.commit_confidence_threshold,
                detail=f"Measured {confidence * 100:.1f}% vs {config.commit_confidence_threshold * 100:.0f}% policy floor",
            ),
        ]

        all_passed = all(g.passed for g in guardrails)
        end_of_stream_safe = (
            is_final_token
            and verification.valid
            and has_category
            and not is_ambiguous
            and not has_inferred_only_brand
            and 0 < new_count <= 3
            and len(confirmed_slots) >= 3
            and confidence >= max(0.68, config.commit_confidence_threshold - 0.12)
        )

        allowed = all_passed or end_of_stream_safe
        first_failed = next((g for g in guardrails if not g.passed), None)
        return SafeCommitGuardResult(
            allowed=allowed,
            guardrails=guardrails,
            blocked_reason=None
            if allowed
            else (f"{first_failed.label}: {first_failed.detail}" if first_failed else "Safety guard blocked commitment"),
            constraint_violations=verification.violations,
        )
