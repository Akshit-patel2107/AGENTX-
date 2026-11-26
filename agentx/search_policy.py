"""Value-of-information search gating, signature cache, and budget controller."""

from __future__ import annotations

from typing import Dict, List

from .intent_state import AgentConfig, ConstraintSlot, SearchDecision, SlotKey


def build_query_signature(slots: Dict[SlotKey, ConstraintSlot]) -> str:
    parts: List[str] = []
    for k in ("category", "colour", "size", "budget", "brand", "other"):
        s = slots[k]
        vals = ",".join(s.values)
        negs = ",".join(s.negated_values)
        parts.append(f"{k}:{vals}|!{negs}")
    return ";".join(parts)


class SearchPolicy:
    """Decides whether querying the catalogue yields high information gain within search budget."""

    @staticmethod
    def decide(
        changed_slots: List[SlotKey],
        correction_detected: bool,
        rebuilt: bool,
        new_candidate_count: int,
        last_searched_count: int,
        searches_used: int,
        is_cache_hit: bool,
        config: AgentConfig,
    ) -> SearchDecision:
        has_meaningful = len(changed_slots) > 0
        reduction_ratio = (
            abs(last_searched_count - new_candidate_count) / last_searched_count
            if last_searched_count > 0
            else 0.0
        )
        remaining = max(0, config.max_searches_per_request - searches_used)

        if is_cache_hit and has_meaningful:
            return SearchDecision(
                executed=False,
                reason="Identical constraint signature served from query cache (0 budget used).",
                value_of_information=round(reduction_ratio, 3),
                searches_used_so_far=searches_used,
                budget_remaining=remaining,
                skipped_low_value=True,
            )

        if rebuilt:
            if searches_used < config.max_searches_per_request:
                return SearchDecision(
                    executed=True,
                    reason="Constraint correction invalidated prior filter — candidate space rebuild executed.",
                    value_of_information=round(max(reduction_ratio, 0.85), 3),
                    searches_used_so_far=searches_used + 1,
                    budget_remaining=max(0, remaining - 1),
                    skipped_low_value=False,
                )
            return SearchDecision(
                executed=False,
                reason=f"Correction detected but search budget ({config.max_searches_per_request}) exhausted; using local index.",
                value_of_information=round(reduction_ratio, 3),
                searches_used_so_far=searches_used,
                budget_remaining=0,
                skipped_low_value=True,
            )

        if has_meaningful:
            if searches_used >= config.max_searches_per_request:
                return SearchDecision(
                    executed=False,
                    reason=f"Search budget cap ({config.max_searches_per_request}/{config.max_searches_per_request}) reached — skipping remote query.",
                    value_of_information=round(reduction_ratio, 3),
                    searches_used_so_far=searches_used,
                    budget_remaining=0,
                    skipped_low_value=True,
                )
            if reduction_ratio >= config.search_info_gain_threshold or new_candidate_count <= 3:
                return SearchDecision(
                    executed=True,
                    reason=(
                        f"New {', '.join(changed_slots)} constraint narrowed candidate space by "
                        f"{round(reduction_ratio * 100)}% (above {round(config.search_info_gain_threshold * 100)}% info-gain threshold)."
                    ),
                    value_of_information=round(reduction_ratio, 3),
                    searches_used_so_far=searches_used + 1,
                    budget_remaining=max(0, remaining - 1),
                    skipped_low_value=False,
                )
            return SearchDecision(
                executed=False,
                reason=(
                    f"Information gain ({round(reduction_ratio * 100)}%) below threshold "
                    f"({round(config.search_info_gain_threshold * 100)}%); query deferred."
                ),
                value_of_information=round(reduction_ratio, 3),
                searches_used_so_far=searches_used,
                budget_remaining=remaining,
                skipped_low_value=True,
            )

        return SearchDecision(
            executed=False,
            reason="No new constraints extracted on this token; catalogue query skipped.",
            value_of_information=0.0,
            searches_used_so_far=searches_used,
            budget_remaining=remaining,
            skipped_low_value=True,
        )
