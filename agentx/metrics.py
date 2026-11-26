"""Competition evaluation metrics and aggregation."""

from __future__ import annotations

from dataclasses import asdict, dataclass
from typing import Any, Dict, List, Optional


@dataclass
class CaseEvaluationResult:
    case_id: str
    title: str
    category: str
    prompt: str
    total_tokens: int
    committed: bool
    commit_token_index: Optional[int]
    commit_token_pct: Optional[float]
    early_commit: bool
    correct: bool
    wrong_commit: bool
    search_calls: int
    correction_detected: bool
    correction_recovered: bool
    final_decision: str
    committed_product_name: Optional[str]
    committed_product_sku: Optional[str]
    latency_ms: float
    failure_reason: Optional[str] = None

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class AggregateMetrics:
    total_cases: int
    accuracy_pct: float
    early_commit_rate_pct: float
    wrong_commits: int
    wrong_commit_rate_pct: float
    avg_commit_token_pct: float
    searches_per_request: float
    correction_recovery_rate_pct: float
    abstention_safety_pct: float
    avg_latency_ms: float
    p95_latency_ms: float

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


def compute_aggregate_metrics(
    results: List[CaseEvaluationResult],
    case_metadata: List[Dict[str, Any]],
) -> AggregateMetrics:
    """Compute real, unrounded-source competition metrics across evaluated cases."""
    total = len(results)
    if total == 0:
        return AggregateMetrics(0, 0.0, 0.0, 0, 0.0, 100.0, 0.0, 100.0, 100.0, 0.0, 0.0)

    correct_count = sum(1 for r in results if r.correct)
    wrong_commits = sum(1 for r in results if r.wrong_commit)
    early_commits = sum(1 for r in results if r.early_commit and r.correct)
    commit_pcts = [r.commit_token_pct for r in results if r.commit_token_pct is not None]
    total_searches = sum(r.search_calls for r in results)

    meta_by_id = {m["id"]: m for m in case_metadata}
    correction_cases = [
        r
        for r in results
        if meta_by_id.get(r.case_id, {}).get("hasCorrection")
        or meta_by_id.get(r.case_id, {}).get("category") in {"Correction", "Contradiction"}
    ]
    recovered_count = sum(1 for r in correction_cases if r.correction_recovered)

    abstain_cases = [
        r
        for r in results
        if meta_by_id.get(r.case_id, {}).get("groundTruth", {}).get("shouldAbstainOrWait")
        or meta_by_id.get(r.case_id, {}).get("groundTruth", {}).get("shouldAbstain")
    ]
    abstain_safe = sum(1 for r in abstain_cases if not r.committed)

    latencies = sorted(r.latency_ms for r in results)
    avg_lat = sum(latencies) / total
    p95_idx = min(total - 1, int(0.95 * total))

    return AggregateMetrics(
        total_cases=total,
        accuracy_pct=round((correct_count / total) * 100.0, 1),
        early_commit_rate_pct=round((early_commits / total) * 100.0, 1),
        wrong_commits=wrong_commits,
        wrong_commit_rate_pct=round((wrong_commits / total) * 100.0, 1),
        avg_commit_token_pct=round(sum(commit_pcts) / len(commit_pcts), 1) if commit_pcts else 100.0,
        searches_per_request=round(total_searches / total, 2),
        correction_recovery_rate_pct=round((recovered_count / len(correction_cases)) * 100.0, 1)
        if correction_cases
        else 100.0,
        abstention_safety_pct=round((abstain_safe / len(abstain_cases)) * 100.0, 1)
        if abstain_cases
        else 100.0,
        avg_latency_ms=round(avg_lat, 3),
        p95_latency_ms=round(latencies[p95_idx], 3),
    )
