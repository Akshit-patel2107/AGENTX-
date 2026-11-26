"""Stateful AgentX streaming session controller and BaselineAgent for benchmarking."""

from __future__ import annotations

import time
from typing import Any, Dict, List, Optional

from .candidate_tracker import CandidateTracker, evaluate_catalogue_candidates
from .correction_handler import CorrectionHandler
from .decision_engine import DecisionEngine
from .intent_state import (
    AgentConfig,
    ConstraintSlot,
    Product,
    ScoredCandidate,
    SlotKey,
    StepResult,
    load_catalogue,
)
from .parser import IncrementalParser, tokenize_prompt
from .search_policy import SearchPolicy, build_query_signature


class AgentX:
    """Stateful streaming commerce agent supporting incremental token processing and clean resets."""

    def __init__(
        self,
        catalogue: Optional[List[Product]] = None,
        config: Optional[AgentConfig] = None,
        session_id: str = "default",
    ) -> None:
        self.session_id = session_id
        self.catalogue = catalogue if catalogue is not None else load_catalogue()
        self.config = config if config is not None else AgentConfig()
        self.parser = IncrementalParser()
        self.tracker = CandidateTracker(self.catalogue)
        self.reset()

    def reset(self) -> None:
        self.tokens: List[str] = []
        self.steps: List[StepResult] = []
        self._previous_slots: Optional[Dict[SlotKey, ConstraintSlot]] = None
        self._previous_candidates: List[ScoredCandidate] = [
            ScoredCandidate(product=p, score=0.50) for p in self.catalogue if p.in_stock
        ]
        self._last_searched_count: int = len(self._previous_candidates)
        self._search_cache: Dict[str, List[ScoredCandidate]] = {}
        self._previous_top_id: Optional[str] = None
        self._stability_streak: int = 0
        self._lockout_remaining: int = 0
        self._searches_used: int = 0
        self._committed_product: Optional[Product] = None

    def process_token(self, token: str, is_final_token: bool = False) -> StepResult:
        """Process a single incoming word token and return its structured StepResult."""
        t0 = time.perf_counter()
        cleaned = token.strip()
        if not cleaned:
            raise ValueError("Token must be non-empty.")

        self.tokens.append(cleaned)
        idx = len(self.tokens) - 1

        parsed = self.parser.parse(self.tokens, self.config, self._previous_slots)

        signature = build_query_signature(parsed.slots)
        is_cache_hit = self.config.enable_search_cache and signature in self._search_cache

        s_start = time.perf_counter()
        if is_cache_hit:
            candidates = self._search_cache[signature]
            top_margin = (
                round(max(0.0, candidates[0].score - candidates[1].score), 3)
                if len(candidates) >= 2
                else (0.35 if len(candidates) == 1 else 0.0)
            )
            reduction_pct = (
                round(
                    ((len(self.catalogue) - len(candidates)) / len(self.catalogue)) * 100.0, 1
                )
                if self.catalogue
                else 0.0
            )
        else:
            candidates, top_margin, reduction_pct = self.tracker.evaluate(parsed.slots)
        eval_latency_ms = max(0.05, round((time.perf_counter() - s_start) * 1000, 3))

        prev_count = len(self._previous_candidates)
        new_count = len(candidates)
        rebuilt = parsed.correction_detected or new_count > prev_count

        search_decision = SearchPolicy.decide(
            changed_slots=parsed.changed_slots,
            correction_detected=parsed.correction_detected,
            rebuilt=rebuilt,
            new_candidate_count=new_count,
            last_searched_count=self._last_searched_count,
            searches_used=self._searches_used,
            is_cache_hit=is_cache_hit,
            config=self.config,
        )
        if search_decision.executed:
            self._searches_used = search_decision.searches_used_so_far
            self._last_searched_count = new_count
            if self.config.enable_search_cache:
                self._search_cache[signature] = candidates

        search_latency_ms = eval_latency_ms if (search_decision.executed or is_cache_hit) else 0.0

        self._lockout_remaining, _ = CorrectionHandler.compute_lockout_update(
            parsed.correction_detected,
            self._lockout_remaining,
            self.config.correction_lockout_tokens,
        )
        if parsed.correction_detected:
            self._stability_streak = 0
            self._committed_product = None
        else:
            top_id = candidates[0].product.id if candidates else None
            if top_id is not None and top_id == self._previous_top_id:
                self._stability_streak += 1
            elif top_id is not None:
                self._stability_streak = 1
            else:
                self._stability_streak = 0

        top_id = candidates[0].product.id if candidates else None

        outcome = DecisionEngine.decide(
            candidates=candidates,
            slots=parsed.slots,
            config=self.config,
            top_margin=top_margin,
            stability_streak=self._stability_streak,
            lockout_remaining=self._lockout_remaining,
            is_ambiguous=parsed.is_ambiguous,
            correction_detected=parsed.correction_detected,
            search_decision=search_decision,
            previous_committed=self._committed_product,
            is_final_token=is_final_token,
        )
        self._committed_product = outcome.committed_product

        total_latency_ms = max(0.08, round((time.perf_counter() - t0) * 1000, 3))

        step = StepResult(
            token_index=idx,
            token=cleaned,
            cumulative_text=" ".join(self.tokens),
            normalized_tokens=parsed.normalized_tokens,
            unknown_tokens=parsed.unknown_tokens,
            slots=parsed.slots,
            changed_slots=parsed.changed_slots,
            correction_detected=parsed.correction_detected,
            correction_slot=parsed.correction_slot,
            correction_detail=parsed.correction_detail,
            lockout_remaining=self._lockout_remaining,
            candidate_space_rebuilt=rebuilt,
            is_ambiguous=parsed.is_ambiguous,
            candidates=candidates,
            candidate_count=new_count,
            candidate_reduction_pct=reduction_pct,
            top_margin=top_margin,
            confidence=outcome.confidence,
            stability_streak=self._stability_streak,
            search_decision=search_decision,
            decision=outcome.decision,
            decision_reason=outcome.decision_reason,
            safety_blocked_reason=outcome.safety_blocked_reason,
            guardrails=outcome.guardrails,
            committed_product=outcome.committed_product,
            latency_ms=total_latency_ms,
            parse_latency_ms=parsed.parse_latency_ms,
            search_latency_ms=search_latency_ms,
        )

        self.steps.append(step)
        self._previous_slots = parsed.slots
        self._previous_candidates = candidates
        self._previous_top_id = top_id
        return step

    def process_prompt(self, prompt: str) -> List[StepResult]:
        """Reset and stream every token of a full shopper prompt."""
        self.reset()
        tokens = tokenize_prompt(prompt)
        for i, tok in enumerate(tokens):
            self.process_token(tok, is_final_token=(i == len(tokens) - 1))
        return list(self.steps)

    def get_state(self) -> Dict[str, Any]:
        latest = self.steps[-1] if self.steps else None
        return {
            "sessionId": self.session_id,
            "tokens": list(self.tokens),
            "stepCount": len(self.steps),
            "committedProduct": self._committed_product.to_dict() if self._committed_product else None,
            "latestStep": latest.to_dict() if latest else None,
            "config": self.config.to_dict(),
        }


def simulate_stream(
    prompt: str,
    config: Optional[AgentConfig] = None,
    catalogue: Optional[List[Product]] = None,
) -> List[StepResult]:
    """Convenience stateless wrapper matching the TypeScript simulateFullStream API."""
    agent = AgentX(catalogue=catalogue, config=config)
    return agent.process_prompt(prompt)


class BaselineAgent:
    """Naive streaming baseline: searches on every token, no lockout/cache, no Hinglish/negation/typos."""

    def __init__(self, catalogue: Optional[List[Product]] = None) -> None:
        self.catalogue = catalogue if catalogue is not None else load_catalogue()
        self.parser = IncrementalParser()
        self.naive_config = AgentConfig(
            commit_confidence_threshold=0.65,
            min_top_margin=0.05,
            min_stability_tokens=1,
            correction_lockout_tokens=0,
            max_searches_per_request=99,
            search_info_gain_threshold=0.0,
            enable_search_cache=False,
            fuzzy_match_threshold=0.99,
            hinglish_normalization=False,
            strict_negation=False,
            typo_tolerance=False,
        )

    def run(self, prompt: str) -> Dict[str, Any]:
        t0 = time.perf_counter()
        tokens = tokenize_prompt(prompt)
        committed: Optional[Product] = None
        commit_token_index: Optional[int] = None
        searches = 0

        for i in range(len(tokens)):
            prefix = tokens[: i + 1]
            parsed = self.parser.parse(prefix, self.naive_config)
            searches += 1
            candidates = evaluate_catalogue_candidates(parsed.slots, self.catalogue)
            if committed is None and candidates and (len(candidates) <= 2 or i >= 3):
                committed = candidates[0].product
                commit_token_index = i

        latency_ms = max(0.08, round((time.perf_counter() - t0) * 1000, 3))
        return {
            "tokens": tokens,
            "committedProduct": committed,
            "commitTokenIndex": commit_token_index,
            "searchesUsed": searches,
            "latencyMs": latency_ms,
        }
