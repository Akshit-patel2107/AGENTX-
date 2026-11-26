"""13-category adversarial robustness evaluation suite."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from .agent import AgentX
from .evaluation import matches_ground_truth
from .intent_state import DEFAULT_DATA_DIR, AgentConfig, Product


def load_robustness_cases(path: Optional[str | Path] = None) -> List[Dict[str, Any]]:
    target = Path(path) if path else DEFAULT_DATA_DIR / "robustness_cases.json"
    with target.open("r", encoding="utf-8") as fh:
        return list(json.load(fh))


def run_robustness_suite(
    config: AgentConfig,
    catalogue: List[Product],
    cases: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """Execute all 13 adversarial robustness categories (26 test cases) deterministically."""
    test_cases = cases if cases is not None else load_robustness_cases()
    agent = AgentX(catalogue=catalogue, config=config)
    results: List[Dict[str, Any]] = []
    by_category: Dict[str, Dict[str, Any]] = {}

    for tc in test_cases:
        steps = agent.process_prompt(tc["prompt"])
        final_step = steps[-1] if steps else None
        gt = tc.get("groundTruth", {})
        final_product = final_step.committed_product if final_step else None
        committed = final_product is not None
        correct = matches_ground_truth(final_product, gt)
        wrong_commit = committed and not correct

        status = "PASS" if correct else ("FAIL" if wrong_commit else "WARNING")
        actual_result = (
            f"COMMIT -> {final_product.name} ({final_product.brand}, {final_product.colour}, ₹{int(final_product.price)})"
            if final_product
            else f"{final_step.decision if final_step else 'WAIT'} (Abstained safely)"
        )

        record = {
            "testId": tc["id"],
            "category": tc["category"],
            "title": tc["title"],
            "prompt": tc["prompt"],
            "status": status,
            "wrongCommit": wrong_commit,
            "decisionTimeMs": round(sum(s.latency_ms for s in steps), 3),
            "decisionSequence": [s.decision for s in steps],
            "expectedResult": tc.get("expectedBehavior", ""),
            "actualResult": actual_result,
            "safetyBlockedReason": final_step.safety_blocked_reason if final_step else None,
        }
        results.append(record)

        cat = tc["category"]
        if cat not in by_category:
            by_category[cat] = {"category": cat, "total": 0, "passed": 0, "warnings": 0, "failed": 0, "wrongCommits": 0}
        by_category[cat]["total"] += 1
        if status == "PASS":
            by_category[cat]["passed"] += 1
        elif status == "WARNING":
            by_category[cat]["warnings"] += 1
        else:
            by_category[cat]["failed"] += 1
        if wrong_commit:
            by_category[cat]["wrongCommits"] += 1

    pass_count = sum(1 for r in results if r["status"] == "PASS")
    warn_count = sum(1 for r in results if r["status"] == "WARNING")
    fail_count = sum(1 for r in results if r["status"] == "FAIL")
    wrong_commits = sum(1 for r in results if r["wrongCommit"])

    return {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "totalTests": len(results),
        "totalCategories": len(by_category),
        "passed": pass_count,
        "warnings": warn_count,
        "failed": fail_count,
        "wrongCommits": wrong_commits,
        "passRatePct": round((pass_count / len(results)) * 100.0, 1) if results else 0.0,
        "categorySummary": list(by_category.values()),
        "results": results,
    }


def write_robustness_artifacts(report: Dict[str, Any], output_dir: Path) -> Dict[str, str]:
    """Write robustness_report.json and robustness_report.md."""
    output_dir.mkdir(parents=True, exist_ok=True)
    json_path = output_dir / "robustness_report.json"
    md_path = output_dir / "robustness_report.md"

    with json_path.open("w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=2, ensure_ascii=False)

    lines = [
        "# AgentX Adversarial Robustness Report",
        "",
        f"- **Generated At (UTC)**: `{report['generatedAt']}`",
        f"- **Categories Covered**: {report['totalCategories']}",
        f"- **Pass Rate**: **{report['passed']}/{report['totalTests']} ({report['passRatePct']}%)**",
        f"- **Wrong Commits**: **{report['wrongCommits']}** (Zero-Wrong-Commit Safety Gate)",
        f"- **Warnings / Safe Abstentions**: {report['warnings']} | **Failures**: {report['failed']}",
        "",
        "## Category Breakdown (13 Categories)",
        "",
        "| Category | Passed | Warnings | Failed | Wrong Commits |",
        "|---|---:|---:|---:|---:|",
    ]
    for c in report["categorySummary"]:
        lines.append(
            f"| {c['category']} | {c['passed']}/{c['total']} | {c['warnings']} | {c['failed']} | {c['wrongCommits']} |"
        )

    lines.extend(["", "## Per-Test Execution Trace", ""])
    for r in report["results"]:
        lines.append(
            f"- **[{r['status']}] {r['testId']}** ({r['category']} — {r['title']}): `{r['prompt']}` -> {r['actualResult']} ({r['decisionTimeMs']} ms)"
        )

    with md_path.open("w", encoding="utf-8") as fh:
        fh.write("\n".join(lines) + "\n")

    return {"json": str(json_path), "markdown": str(md_path)}
