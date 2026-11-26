#!/usr/bin/env python3
"""AgentX Competition Evaluation & Artifact Generation Runner.

Usage:
  python3 run_evaluation.py
  python3 run_evaluation.py --catalogue data/catalogue.json --dataset data/dev_dataset.json --output-dir outputs
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from agentx.calibration import run_calibration_sweep, run_search_budget_sweep
from agentx.evaluation import evaluate_benchmark, load_dataset, write_evaluation_artifacts
from agentx.intent_state import AgentConfig, load_catalogue
from agentx.robustness import run_robustness_suite, write_robustness_artifacts


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Run AgentX benchmark evaluation, calibration sweep, and 13-category robustness lab."
    )
    parser.add_argument(
        "--catalogue",
        type=str,
        default="data/catalogue.json",
        help="Path to product catalogue JSON (default: data/catalogue.json).",
    )
    parser.add_argument(
        "--dataset",
        type=str,
        default="data/dev_dataset.json",
        help="Path to evaluation dataset JSON (default: data/dev_dataset.json).",
    )
    parser.add_argument(
        "--robustness-cases",
        type=str,
        default="data/robustness_cases.json",
        help="Path to robustness test cases JSON (default: data/robustness_cases.json).",
    )
    parser.add_argument(
        "--output-dir",
        type=str,
        default="outputs",
        help="Directory where JSON/CSV/Markdown artifacts will be written (default: outputs).",
    )
    args = parser.parse_args()

    out_dir = Path(args.output_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    config = AgentConfig()
    catalogue = load_catalogue(args.catalogue)
    dataset = load_dataset(args.dataset)

    # 1. Benchmark Evaluation (AgentX vs Baseline)
    bench_report = evaluate_benchmark(
        config=config,
        catalogue=catalogue,
        dataset=dataset,
        dataset_source=args.dataset,
        catalogue_source=args.catalogue,
    )
    eval_files = write_evaluation_artifacts(bench_report, out_dir)

    # 2. Calibration & Search Budget Sweep
    calibration = run_calibration_sweep(config, catalogue, dataset)
    budget_sweep = run_search_budget_sweep(config, catalogue, dataset)
    cal_path = out_dir / "calibration_sweep.json"
    with cal_path.open("w", encoding="utf-8") as fh:
        json.dump(
            {
                "calibrationGrid": calibration,
                "searchBudgetSweep": budget_sweep,
            },
            fh,
            indent=2,
            ensure_ascii=False,
        )

    # 3. 13-Category Robustness Suite
    robustness_report = run_robustness_suite(config, catalogue)
    rob_files = write_robustness_artifacts(robustness_report, out_dir)

    ax = bench_report["agentx"]
    bl = bench_report["baseline"]
    print("=== AgentX Competition Evaluation Complete ===")
    print(f"Catalogue: {len(catalogue)} SKUs ({args.catalogue})")
    print(f"Dataset:   {len(dataset)} cases ({args.dataset})")
    print(
        f"AgentX:    Accuracy={ax['accuracy_pct']}% | WrongCommits={ax['wrong_commits']} | "
        f"EarlyCommit={ax['early_commit_rate_pct']}% | AvgSearches={ax['searches_per_request']} | "
        f"CorrectionRecovery={ax['correction_recovery_rate_pct']}% | Latency={ax['avg_latency_ms']}ms"
    )
    print(
        f"Baseline:  Accuracy={bl['accuracy_pct']}% | WrongCommits={bl['wrong_commits']} | "
        f"EarlyCommit={bl['early_commit_rate_pct']}% | AvgSearches={bl['searches_per_request']} | "
        f"CorrectionRecovery={bl['correction_recovery_rate_pct']}%"
    )
    print(
        f"Robustness: {robustness_report['passed']}/{robustness_report['totalTests']} passed "
        f"({robustness_report['totalCategories']} categories) | WrongCommits={robustness_report['wrongCommits']}"
    )
    print("Artifacts written:")
    for label, path in [
        ("evaluation_results.json", eval_files["json"]),
        ("evaluation_results.csv", eval_files["csv"]),
        ("benchmark_report.md", eval_files["markdown"]),
        ("calibration_sweep.json", str(cal_path)),
        ("robustness_report.json", rob_files["json"]),
        ("robustness_report.md", rob_files["markdown"]),
    ]:
        print(f"  - {label}: {path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
