"""Decision engine combining confidence calibration, stability, lockout, and SafeCommitGuard."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List, Optional

from .intent_state import (
    AgentConfig,
    ConstraintSlot,
    DecisionType,
    GuardrailCheck,
    Product,
    ScoredCandidate,
    SearchDecision,
    SlotKey,
)
from .safety_guard import SafeCommitGuard, verify_product_against_constraints


def compute_calibrated_confidence(
    candidates: List[ScoredCandidate],
    slots: Dict[SlotKey, ConstraintSlot],
    top_margin: float,
    stability_streak: int,
    lockout_remaining: int,
    is_ambiguous: bool,
) -> float:
    """Compute calibrated commit confidence in [0.05, 0.98]."""
    new_count = len(candidates)
    if new_count == 0:
        return 0.08

    confirmed_slots = sum(
        1
        for k, s in slots.items()
        if k != "other" and s.value is not None and s.source == "user-confirmed"
    )
    has_inferred_brand = slots["brand"].value is not None and slots["brand"].source == "inferred"

    slot_factor = min(0.45, confirmed_slots * 0.125)
    narrowing_factor = (
        0.42 if new_count == 1 else (0.28 if new_count == 2 else (0.18 if new_count <= 4 else 0.06))
    )
    margin_factor = min(0.14, top_margin * 0.6)
    ambiguity_penalty = 0.24 if (is_ambiguous or has_inferred_brand) else 0.0
    lockout_penalty = 0.18 if lockout_remaining > 0 else 0.0

    confidence = max(
        0.05,
        min(0.98, slot_factor + narrowing_factor + margin_factor - ambiguity_penalty - lockout_penalty),
    )
    return round(confidence, 3)


@dataclass
class DecisionOutcome:
    decision: DecisionType
    decision_reason: str
    safety_blocked_reason: Optional[str]
    guardrails: List[GuardrailCheck]
    committed_product: Optional[Product]
    confidence: float


class DecisionEngine:
    """Chooses WAIT, SEARCH, or COMMIT while enforcing post-commit invalidation and SafeCommitGuard."""

    @staticmethod
    def decide(
        candidates: List[ScoredCandidate],
        slots: Dict[SlotKey, ConstraintSlot],
        config: AgentConfig,
        top_margin: float,
        stability_streak: int,
        lockout_remaining: int,
        is_ambiguous: bool,
        correction_detected: bool,
        search_decision: SearchDecision,
        previous_committed: Optional[Product],
        is_final_token: bool,
    ) -> DecisionOutcome:
        confidence = compute_calibrated_confidence(
            candidates, slots, top_margin, stability_streak, lockout_remaining, is_ambiguous
        )

        # Re-validate any previously committed product on EVERY token (prevents stale commitments)
        committed_already: Optional[Product] = previous_committed
        prior_invalidated_reason: Optional[str] = None
        if committed_already is not None:
            active_ids = {c.product.id for c in candidates}
            recheck = verify_product_against_constraints(committed_already, slots, active_ids)
            if correction_detected or not recheck.valid or is_ambiguous:
                prior_invalidated_reason = (
                    "Mid-stream shopper correction invalidated prior commitment."
                    if correction_detected
                    else (
                        f"Prior commitment invalidated: {'; '.join(recheck.violations)}."
                        if not recheck.valid
                        else "Ambiguous token invalidated prior commitment."
                    )
                )
                committed_already = None

        top_candidate = candidates[0].product if candidates else None
        has_inferred_brand = slots["brand"].source == "inferred" and slots["brand"].value is not None

        guard_result = SafeCommitGuard.evaluate(
            candidate=top_candidate,
            candidates=candidates,
            slots=slots,
            config=config,
            confidence=confidence,
            top_margin=top_margin,
            lockout_remaining=lockout_remaining,
            stability_streak=stability_streak,
            is_ambiguous=is_ambiguous,
            has_inferred_only_brand=has_inferred_brand,
            is_final_token=is_final_token,
            correction_pending=correction_detected,
        )

        decision: DecisionType = "WAIT"
        decision_reason = ""
        safety_blocked_reason: Optional[str] = None
        committed_product: Optional[Product] = committed_already

        if committed_already is not None:
            decision = "COMMIT"
            decision_reason = (
                f"Commitment verified & maintained on {committed_already.name}; "
                "all active constraints still satisfied."
            )
        elif guard_result.allowed and top_candidate is not None:
            decision = "COMMIT"
            committed_product = top_candidate
            decision_reason = (
                f"All 7 SafeCommitGuard checks passed (confidence {round(confidence * 100)}%, "
                f"{len(candidates)} candidate(s) left). Committing to {top_candidate.name}."
            )
        elif search_decision.executed:
            decision = "SEARCH"
            safety_blocked_reason = guard_result.blocked_reason
            decision_reason = (
                f"{prior_invalidated_reason} {search_decision.reason}"
                if prior_invalidated_reason
                else (
                    f"{search_decision.reason} Guardrail holding commit: {guard_result.blocked_reason}."
                    if guard_result.blocked_reason
                    else search_decision.reason
                )
            )
        else:
            decision = "WAIT"
            safety_blocked_reason = guard_result.blocked_reason
            if not candidates:
                decision_reason = (
                    f"{prior_invalidated_reason} Waiting safely — zero catalogue SKUs satisfy all current constraints."
                    if prior_invalidated_reason
                    else "Waiting safely: zero catalogue SKUs satisfy all current constraints."
                )
            elif is_ambiguous:
                decision_reason = "Waiting safely: shopper intent remains ambiguous or tentative."
            elif lockout_remaining > 0:
                decision_reason = (
                    f"Waiting under correction lockout ({lockout_remaining} token(s) remaining) "
                    "to prevent premature commit."
                )
            elif prior_invalidated_reason:
                decision_reason = (
                    f"{prior_invalidated_reason} Waiting for confirmation ({guard_result.blocked_reason or 'constraints incomplete'})."
                )
            else:
                decision_reason = (
                    f"Waiting for stronger signal ({guard_result.blocked_reason or 'collecting constraints'})."
                )

        return DecisionOutcome(
            decision=decision,
            decision_reason=decision_reason,
            safety_blocked_reason=safety_blocked_reason,
            guardrails=guard_result.guardrails,
            committed_product=committed_product,
            confidence=confidence,
        )
