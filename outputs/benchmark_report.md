# AgentX Benchmark Evaluation Report

- **Generated At (UTC)**: `2026-11-26T10:27:17.117635+00:00`
- **Dataset Source**: `data/dev_dataset.json` (32 cases)
- **Catalogue Source**: `data/catalogue.json` (62 SKUs)
- **Dataset Scope Note**: Evaluated on local repository catalogue/dev dataset because external official Rezolve.ai competition files were not present in the workspace. Pass --catalogue and --dataset to run_evaluation.py to evaluate on official starter-kit files.

## AgentX vs Naive Baseline Summary

| Metric | Baseline Agent | AgentX | Delta |
|---|---:|---:|---:|
| Accuracy | 56.2% | **100.0%** | +43.8% |
| Wrong Commits | 14 (43.8%) | **0 (0.0%)** | -14 prevented |
| Early Commit Rate (Correct) | 56.2% | **75.0%** | +18.8% |
| Avg Commit Position | 32.7% | **55.6%** | — |
| Avg Searches / Request | 9.25 | **3.75** | -5.5 saved |
| Correction Recovery Rate | 25.0% | **100.0%** | +75.0% |
| Abstention Safety Rate | 0.0% | **100.0%** | +100.0% |
| Avg Latency (Full Stream) | 1.018 ms | **23.148 ms** | P95: 36.28 ms |

## Category Breakdown

| Category | Cases | Baseline Correct | AgentX Correct | Baseline Wrong Commits | AgentX Wrong Commits |
|---|---:|---:|---:|---:|---:|
| Running Shoes | 5 | 4/5 | **5/5** | 1 | **0** |
| Sneakers | 3 | 2/3 | **3/3** | 1 | **0** |
| Jackets | 3 | 3/3 | **3/3** | 0 | **0** |
| Headphones | 2 | 2/2 | **2/2** | 0 | **0** |
| Backpacks | 1 | 1/1 | **1/1** | 0 | **0** |
| Smartwatches | 1 | 1/1 | **1/1** | 0 | **0** |
| Formal Shoes | 1 | 1/1 | **1/1** | 0 | **0** |
| Correction | 3 | 0/3 | **3/3** | 3 | **0** |
| Contradiction | 1 | 1/1 | **1/1** | 0 | **0** |
| Late Constraint | 1 | 1/1 | **1/1** | 0 | **0** |
| Typo Tolerance | 2 | 0/2 | **2/2** | 2 | **0** |
| Hinglish | 2 | 0/2 | **2/2** | 2 | **0** |
| Negative Constraint | 2 | 1/2 | **2/2** | 1 | **0** |
| Multiple Constraints | 1 | 0/1 | **1/1** | 1 | **0** |
| Unexpected Order | 2 | 1/2 | **2/2** | 1 | **0** |
| Ambiguity | 1 | 0/1 | **1/1** | 1 | **0** |
| Brand Ambiguity | 1 | 0/1 | **1/1** | 1 | **0** |

## Failure Analysis (Honest Residual Edge Cases)

All benchmark cases passed with 0 wrong commits.
