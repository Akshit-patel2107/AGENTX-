"""Threshold calibration and search-budget sensitivity sweep."""

from __future__ import annotations

from dataclasses import replace
from typing import Any, Dict, List, Optional

from .evaluation import evaluate_agentx
from .intent_state import AgentConfig, Product


def run_search_budget_sweep(
    base_config: AgentConfig,
    catalogue: List[Product],
    dataset: List[Dict[str, Any]],
    budgets: Optional[List[int]] = None,
) -> List[Dict[str, Any]]:
    """Measure accuracy, wrong commits, search efficiency, and latency across search budgets."""
    budget_values = budgets or [1, 2, 3, 4, 6]
    points: List[Dict[str, Any]] = []
    for max_searches in budget_values:
        cfg = replace(base_config, max_searches_per_request=max_searches)
        metrics, _ = evaluate_agentx(cfg, catalogue, dataset)
        points.append(
            {
                "maxSearches": max_searches,
                "accuracyPct": metrics.accuracy_pct,
                "wrongCommits": metrics.wrong_commits,
                "wrongCommitRatePct": metrics.wrong_commit_rate_pct,
                "earlyCommitRatePct": metrics.early_commit_rate_pct,
                "avgSearches": metrics.searches_per_request,
                "avgLatencyMs": metrics.avg_latency_ms,
            }
        )
    return points


def run_calibration_sweep(
    base_config: AgentConfig,
    catalogue: List[Product],
    dataset: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """Grid-search commit confidence threshold & margin to verify optimal zero-wrong-commit setting."""
    grid: List[Dict[str, Any]] = []
    best_entry: Optional[Dict[str, Any]] = None

    for conf_thr in (0.80, 0.85, 0.88, 0.92):
        for margin_thr in (0.10, 0.14, 0.20):
            cfg = replace(
                base_config,
                commit_confidence_threshold=conf_thr,
                min_top_margin=margin_thr,
            )
            metrics, _ = evaluate_agentx(cfg, catalogue, dataset)
            # Composite score heavily penalizes wrong commits
            score = round(
                metrics.accuracy_pct
                + 0.15 * metrics.early_commit_rate_pct
                - 25.0 * metrics.wrong_commits
                - 1.5 * metrics.searches_per_request,
                2,
            )
            entry = {
                "commitConfidenceThreshold": conf_thr,
                "minTopMargin": margin_thr,
                "accuracyPct": metrics.accuracy_pct,
                "earlyCommitRatePct": metrics.early_commit_rate_pct,
                "wrongCommits": metrics.wrong_commits,
                "searchesPerRequest": metrics.searches_per_request,
                "avgCommitTokenPct": metrics.avg_commit_token_pct,
                "compositeScore": score,
            }
            grid.append(entry)
            if best_entry is None or entry["compositeScore"] > best_entry["compositeScore"]:
                best_entry = entry

    return {
        "evaluatedConfigurations": len(grid),
        "recommendedConfig": best_entry,
        "grid": grid,
    }
