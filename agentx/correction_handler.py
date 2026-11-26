"""Context-sensitive correction, replacement, and negation handling."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List, Optional, Tuple

from .intent_state import ConstraintSlot, SlotKey, SlotSource

CORRECTION_MARKERS = {
    "actually",
    "instead",
    "wait",
    "sorry",
    "change",
    "make",
    "rather",
    "nope",
    "correction",
    "replace",
    "mean",
}

NEGATION_MARKERS = {"not", "no", "without", "except", "avoid", "never"}
HINGLISH_POST_NEGATORS = {"nahi", "nhi", "mat"}


@dataclass
class CorrectionEvent:
    detected: bool = False
    slot: Optional[SlotKey] = None
    detail: Optional[str] = None


class CorrectionHandler:
    """Applies context-sensitive slot updates, replacements, additions, and exclusions."""

    @staticmethod
    def is_replacement_cue(
        word: str,
        raw_token: str,
        prev_raw_token: str,
        next_word: str,
        brand_keys: set[str],
        colour_keys: set[str],
    ) -> bool:
        return word == "no" and (
            next_word in {"size", "make", "wait"}
            or "," in raw_token
            or ("," in prev_raw_token and (next_word in brand_keys or next_word in colour_keys))
        )

    @staticmethod
    def apply_slot_value(
        slots: Dict[SlotKey, ConstraintSlot],
        key: SlotKey,
        new_val: str,
        token_idx: int,
        total_tokens: int,
        confidence: float,
        source: SlotSource,
        is_multi_append: bool,
        explicit_correction: bool,
        prev_detected_at: Optional[int],
        note: Optional[str] = None,
    ) -> CorrectionEvent:
        """Update a slot safely while distinguishing repeats, additions, and replacements."""
        slot = slots[key]

        # Repeated identical constraint -> no state change, no false correction
        if len(slot.values) == 1 and slot.values[0] == new_val and slot.value == new_val:
            return CorrectionEvent()

        # Addition ("Black and white", "Nike or Adidas")
        if is_multi_append and slot.values and new_val not in slot.values:
            slot.values = [*slot.values, new_val]
            slot.value = " or ".join(slot.values)
            slot.status = "confirmed"
            slot.confidence = min(slot.confidence or confidence, confidence)
            slot.updated_at_token = token_idx
            slot.note = note
            return CorrectionEvent()

        # Replacement / contradiction ("Black, actually white", "Size 9, no wait, size 10")
        if slot.value is not None and slot.value != new_val:
            slot.previous_value = slot.value
            slot.value = new_val
            slot.values = [new_val]
            slot.status = "updated"
            slot.confidence = confidence
            slot.source = source
            slot.updated_at_token = token_idx
            slot.note = note or (
                "Explicit shopper correction" if explicit_correction else "Constraint superseded"
            )
            if token_idx == total_tokens - 1:
                return CorrectionEvent(
                    detected=True,
                    slot=key,
                    detail=f"{slot.label.upper()} UPDATED: {slot.previous_value} -> {new_val}",
                )
            return CorrectionEvent()

        # First detection
        if slot.value is None:
            slot.value = new_val
            slot.values = [new_val]
            slot.status = "detected" if source == "inferred" else "confirmed"
            slot.confidence = confidence
            slot.source = source
            slot.detected_at_token = prev_detected_at if prev_detected_at is not None else token_idx
            slot.updated_at_token = token_idx
            slot.note = note

        return CorrectionEvent()

    @staticmethod
    def apply_exclusion(
        slots: Dict[SlotKey, ConstraintSlot],
        key: SlotKey,
        excluded_val: str,
        token_idx: int,
        total_tokens: int,
        prev_detected_at: Optional[int],
        is_instead_of: bool = False,
    ) -> CorrectionEvent:
        """Apply a negative constraint (e.g., 'not black', 'no Nike', 'Black instead of white')."""
        slot = slots[key]
        if excluded_val not in slot.negated_values:
            slot.negated_values = [*slot.negated_values, excluded_val]

        event = CorrectionEvent()
        if excluded_val in slot.values:
            slot.previous_value = excluded_val
            slot.values = [v for v in slot.values if v != excluded_val]
            slot.value = (
                " or ".join(slot.values)
                if slot.values
                else f"Not {', '.join(slot.negated_values)}"
            )
            slot.status = "updated"
            slot.updated_at_token = token_idx
            if token_idx == total_tokens - 1:
                event = CorrectionEvent(
                    detected=True,
                    slot=key,
                    detail=f"{slot.label.upper()} EXCLUDED: Not {excluded_val}",
                )
        else:
            slot.value = (
                f"{' or '.join(slot.values)} (Not {', '.join(slot.negated_values)})"
                if slot.values
                else f"Not {', '.join(slot.negated_values)}"
            )
            slot.status = "confirmed"
            slot.confidence = 0.92
            slot.detected_at_token = prev_detected_at if prev_detected_at is not None else token_idx
            slot.updated_at_token = token_idx
            slot.note = (
                f"Kept {', '.join(slot.values)} instead of {excluded_val}"
                if is_instead_of
                else "Negative constraint active"
            )
        return event

    @staticmethod
    def compute_lockout_update(
        correction_detected: bool,
        previous_lockout: int,
        lockout_tokens: int,
    ) -> Tuple[int, bool]:
        """Return (new_lockout_remaining, candidate_space_rebuilt)."""
        if correction_detected:
            return max(1, lockout_tokens), True
        return max(0, previous_lockout - 1), False
