"""End-to-end benchmark evaluation harness for dev & official Rezolve.ai datasets."""

from __future__ import annotations

import csv
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from .agent import AgentX, BaselineAgent
from .intent_state import DEFAULT_DATA_DIR, AgentConfig, Product, analyze_catalogue_quality
from .metrics import AggregateMetrics, CaseEvaluationResult, compute_aggregate_metrics


def load_dataset(path: Optional[str | Path] = None) -> List[Dict[str, Any]]:
    """Load benchmark evaluation cases from JSON (supports dev_dataset.json or official files)."""
    target = Path(path) if path else DEFAULT_DATA_DIR / "dev_dataset.json"
    with target.open("r", encoding="utf-8") as fh:
        raw = json.load(fh)
    if isinstance(raw, dict) and "cases" in raw:
        return list(raw["cases"])
    return list(raw)


def matches_ground_truth(product: Optional[Product], gt: Dict[str, Any]) -> bool:
    """Strictly verify whether a committed product satisfies all ground-truth requirements."""
    if gt.get("shouldAbstainOrWait") or gt.get("shouldAbstain"):
        return product is None
    if product is None:
        return False

    if gt.get("category") and product.category != gt["category"]:
        return False
    if gt.get("excludedCategories") and product.category in gt["excludedCategories"]:
        return False
    if gt.get("colour") and product.colour != gt["colour"]:
        return False
    if gt.get("excludedColours") and product.colour in gt["excludedColours"]:
        return False
    if gt.get("brand") and product.brand != gt["brand"]:
        return False
    if gt.get("excludedBrands") and product.brand in gt["excludedBrands"]:
        return False
    if gt.get("size") and str(gt["size"]) not in product.sizes:
        return False
    if gt.get("minPrice") is not None and product.price < float(gt["minPrice"]):
        return False
    if gt.get("maxPrice") is not None and product.price > float(gt["maxPrice"]):
        return False
    if gt.get("requiredTag"):
        tag = str(gt["requiredTag"]).lower()
        if (
            tag not in product.tags
            and tag not in product.description.lower()
            and tag not in product.name.lower()
        ):
            return False
    return True


def evaluate_agentx(
    config: AgentConfig,
    catalogue: List[Product],
    dataset: List[Dict[str, Any]],
) -> Tuple[AggregateMetrics, List[CaseEvaluationResult]]:
    """Run AgentX across every benchmark case and collect per-case & aggregate metrics."""
    agent = AgentX(catalogue=catalogue, config=config)
    results: List[CaseEvaluationResult] = []

    for case in dataset:
        steps = agent.process_prompt(case["prompt"])
        final_step = steps[-1] if steps else None
        gt = case.get("groundTruth", {})

        commit_step = next((s for s in steps if s.decision == "COMMIT"), None)
        final_product = final_step.committed_product if final_step else None
        committed = final_product is not None
        commit_idx = commit_step.token_index if (committed and commit_step) else None
        total_tokens = max(1, len(steps))
        commit_pct = (
            round(((commit_idx + 1) / total_tokens) * 100.0, 1) if commit_idx is not None else None
        )
        early_commit = commit_idx is not None and commit_idx < total_tokens - 1

        correct = matches_ground_truth(final_product, gt)
        wrong_commit = committed and not correct

        is_corr_case = bool(case.get("hasCorrection")) or case.get("category") in {
            "Correction",
            "Contradiction",
        }
        correction_detected = any(s.correction_detected for s in steps)
        correction_recovered = is_corr_case and correct

        search_calls = sum(1 for s in steps if s.search_decision.executed)
        total_latency_ms = round(sum(s.latency_ms for s in steps), 3)

        failure_reason: Optional[str] = None
        if not correct:
            if (gt.get("shouldAbstainOrWait") or gt.get("shouldAbstain")) and committed and final_product:
                failure_reason = f"Committed {final_product.sku} on an abstain/ambiguous prompt."
            elif not committed:
                failure_reason = "Abstained (WAIT) without committing to a valid target SKU."
            elif final_product:
                failure_reason = (
                    f"Committed {final_product.name} ({final_product.brand}, "
                    f"{final_product.colour}, ₹{int(final_product.price)}) violating target constraints."
                )

        results.append(
            CaseEvaluationResult(
                case_id=case["id"],
                title=case.get("title", case["id"]),
                category=case.get("category", "General"),
                prompt=case["prompt"],
                total_tokens=len(steps),
                committed=committed,
                commit_token_index=commit_idx,
                commit_token_pct=commit_pct,
                early_commit=early_commit,
                correct=correct,
                wrong_commit=wrong_commit,
                search_calls=search_calls,
                correction_detected=correction_detected,
                correction_recovered=correction_recovered,
                final_decision=final_step.decision if final_step else "WAIT",
                committed_product_name=final_product.name if final_product else None,
                committed_product_sku=final_product.sku if final_product else None,
                latency_ms=total_latency_ms,
                failure_reason=failure_reason,
            )
        )

    return compute_aggregate_metrics(results, dataset), results


def evaluate_baseline(
    catalogue: List[Product],
    dataset: List[Dict[str, Any]],
) -> Tuple[AggregateMetrics, List[CaseEvaluationResult]]:
    """Run naive BaselineAgent across every benchmark case."""
    baseline = BaselineAgent(catalogue=catalogue)
    results: List[CaseEvaluationResult] = []

    for case in dataset:
        run = baseline.run(case["prompt"])
        gt = case.get("groundTruth", {})
        tokens = run["tokens"]
        committed_product: Optional[Product] = run["committedProduct"]
        commit_idx: Optional[int] = run["commitTokenIndex"]
        total_tokens = max(1, len(tokens))

        committed = committed_product is not None
        commit_pct = (
            round(((commit_idx + 1) / total_tokens) * 100.0, 1) if commit_idx is not None else None
        )
        early_commit = commit_idx is not None and commit_idx < total_tokens - 1
        correct = matches_ground_truth(committed_product, gt)
        wrong_commit = committed and not correct

        is_corr_case = bool(case.get("hasCorrection")) or case.get("category") in {
            "Correction",
            "Contradiction",
        }
        results.append(
            CaseEvaluationResult(
                case_id=case["id"],
                title=case.get("title", case["id"]),
                category=case.get("category", "General"),
                prompt=case["prompt"],
                total_tokens=len(tokens),
                committed=committed,
                commit_token_index=commit_idx,
                commit_token_pct=commit_pct,
                early_commit=early_commit,
                correct=correct,
                wrong_commit=wrong_commit,
                search_calls=run["searchesUsed"],
                correction_detected=False,
                correction_recovered=is_corr_case and correct,
                final_decision="COMMIT" if committed else "WAIT",
                committed_product_name=committed_product.name if committed_product else None,
                committed_product_sku=committed_product.sku if committed_product else None,
                latency_ms=run["latencyMs"],
                failure_reason=None if correct else "Baseline committed prematurely or missed constraint.",
            )
        )

    return compute_aggregate_metrics(results, dataset), results


def evaluate_benchmark(
    config: AgentConfig,
    catalogue: List[Product],
    dataset: List[Dict[str, Any]],
    dataset_source: str = "data/dev_dataset.json",
    catalogue_source: str = "data/catalogue.json",
) -> Dict[str, Any]:
    """Run complete AgentX vs Baseline comparison and assemble structured report."""
    agentx_metrics, agentx_cases = evaluate_agentx(config, catalogue, dataset)
    baseline_metrics, baseline_cases = evaluate_baseline(catalogue, dataset)

    category_breakdown: Dict[str, Dict[str, Any]] = {}
    for ax, bl in zip(agentx_cases, baseline_cases):
        cat = ax.category
        if cat not in category_breakdown:
            category_breakdown[cat] = {
                "category": cat,
                "total": 0,
                "agentxCorrect": 0,
                "baselineCorrect": 0,
                "agentxWrongCommits": 0,
                "baselineWrongCommits": 0,
            }
        entry = category_breakdown[cat]
        entry["total"] += 1
        if ax.correct:
            entry["agentxCorrect"] += 1
        if bl.correct:
            entry["baselineCorrect"] += 1
        if ax.wrong_commit:
            entry["agentxWrongCommits"] += 1
        if bl.wrong_commit:
            entry["baselineWrongCommits"] += 1

    return {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "datasetSource": dataset_source,
        "catalogueSource": catalogue_source,
        "officialDatasetNotice": (
            "Evaluated on local repository catalogue/dev dataset because external official "
            "Rezolve.ai competition files were not present in the workspace. Pass --catalogue "
            "and --dataset to run_evaluation.py to evaluate on official starter-kit files."
        ),
        "catalogueDiagnostics": analyze_catalogue_quality(catalogue),
        "config": config.to_dict(),
        "agentx": agentx_metrics.to_dict(),
        "baseline": baseline_metrics.to_dict(),
        "deltas": {
            "accuracyDeltaPct": round(agentx_metrics.accuracy_pct - baseline_metrics.accuracy_pct, 1),
            "wrongCommitsPrevented": baseline_metrics.wrong_commits - agentx_metrics.wrong_commits,
            "searchCallsSavedPerRequest": round(
                baseline_metrics.searches_per_request - agentx_metrics.searches_per_request, 2
            ),
            "correctionRecoveryDeltaPct": round(
                agentx_metrics.correction_recovery_rate_pct
                - baseline_metrics.correction_recovery_rate_pct,
                1,
            ),
        },
        "categoryBreakdown": list(category_breakdown.values()),
        "caseResults": [c.to_dict() for c in agentx_cases],
        "baselineCaseResults": [c.to_dict() for c in baseline_cases],
    }


def write_evaluation_artifacts(report: Dict[str, Any], output_dir: Path) -> Dict[str, str]:
    """Write evaluation_results.json, evaluation_results.csv, and benchmark_report.md."""
    output_dir.mkdir(parents=True, exist_ok=True)
    json_path = output_dir / "evaluation_results.json"
    csv_path = output_dir / "evaluation_results.csv"
    md_path = output_dir / "benchmark_report.md"

    with json_path.open("w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=2, ensure_ascii=False)

    fieldnames = [
        "case_id",
        "title",
        "category",
        "total_tokens",
        "final_decision",
        "committed",
        "commit_token_index",
        "commit_token_pct",
        "early_commit",
        "correct",
        "wrong_commit",
        "search_calls",
        "correction_detected",
        "correction_recovered",
        "committed_product_sku",
        "committed_product_name",
        "latency_ms",
        "failure_reason",
    ]
    with csv_path.open("w", encoding="utf-8", newline="") as fh:
        writer = csv.DictWriter(fh, fieldnames=fieldnames)
        writer.writeheader()
        for row in report["caseResults"]:
            writer.writerow({k: row.get(k) for k in fieldnames})

    ax = report["agentx"]
    bl = report["baseline"]
    deltas = report["deltas"]

    lines = [
        "# AgentX Benchmark Evaluation Report",
        "",
        f"- **Generated At (UTC)**: `{report['generatedAt']}`",
        f"- **Dataset Source**: `{report['datasetSource']}` ({ax['total_cases']} cases)",
        f"- **Catalogue Source**: `{report['catalogueSource']}` ({report['catalogueDiagnostics']['totalProducts']} SKUs)",
        f"- **Dataset Scope Note**: {report['officialDatasetNotice']}",
        "",
        "## AgentX vs Naive Baseline Summary",
        "",
        "| Metric | Baseline Agent | AgentX | Delta |",
        "|---|---:|---:|---:|",
        f"| Accuracy | {bl['accuracy_pct']}% | **{ax['accuracy_pct']}%** | +{deltas['accuracyDeltaPct']}% |",
        f"| Wrong Commits | {bl['wrong_commits']} ({bl['wrong_commit_rate_pct']}%) | **{ax['wrong_commits']} ({ax['wrong_commit_rate_pct']}%)** | -{deltas['wrongCommitsPrevented']} prevented |",
        f"| Early Commit Rate (Correct) | {bl['early_commit_rate_pct']}% | **{ax['early_commit_rate_pct']}%** | {round(ax['early_commit_rate_pct'] - bl['early_commit_rate_pct'], 1):+}% |",
        f"| Avg Commit Position | {bl['avg_commit_token_pct']}% | **{ax['avg_commit_token_pct']}%** | — |",
        f"| Avg Searches / Request | {bl['searches_per_request']} | **{ax['searches_per_request']}** | -{deltas['searchCallsSavedPerRequest']} saved |",
        f"| Correction Recovery Rate | {bl['correction_recovery_rate_pct']}% | **{ax['correction_recovery_rate_pct']}%** | +{deltas['correctionRecoveryDeltaPct']}% |",
        f"| Abstention Safety Rate | {bl['abstention_safety_pct']}% | **{ax['abstention_safety_pct']}%** | {round(ax['abstention_safety_pct'] - bl['abstention_safety_pct'], 1):+}% |",
        f"| Avg Latency (Full Stream) | {bl['avg_latency_ms']} ms | **{ax['avg_latency_ms']} ms** | P95: {ax['p95_latency_ms']} ms |",
        "",
        "## Category Breakdown",
        "",
        "| Category | Cases | Baseline Correct | AgentX Correct | Baseline Wrong Commits | AgentX Wrong Commits |",
        "|---|---:|---:|---:|---:|---:|",
    ]
    for cat in report["categoryBreakdown"]:
        lines.append(
            f"| {cat['category']} | {cat['total']} | {cat['baselineCorrect']}/{cat['total']} | "
            f"**{cat['agentxCorrect']}/{cat['total']}** | {cat['baselineWrongCommits']} | **{cat['agentxWrongCommits']}** |"
        )

    failures = [c for c in report["caseResults"] if not c["correct"]]
    lines.extend(["", "## Failure Analysis (Honest Residual Edge Cases)", ""])
    if not failures:
        lines.append("All benchmark cases passed with 0 wrong commits.")
    else:
        for f in failures:
            lines.append(f"- **{f['case_id']}** ({f['category']}): `{f['prompt']}` -> {f['failure_reason']}")

    with md_path.open("w", encoding="utf-8") as fh:
        fh.write("\n".join(lines) + "\n")

    return {
        "json": str(json_path),
        "csv": str(csv_path),
        "markdown": str(md_path),
    }
