# AgentX — System Architecture & Technical Design

## 1. End-to-End Streaming Pipeline

AgentX operates as a deterministic, stateful streaming decision loop. On each incoming token $t_k$, the agent updates structured intent, filters and scores the catalogue, decides whether to spend search budget, and passes the top candidate through `SafeCommitGuard` before choosing `WAIT`, `SEARCH`, or `COMMIT`.

```
Shopper Token Stream (t_0, t_1, ..., t_k)
        │
        ▼
[1] IncrementalParser (parser.py / parser.ts)
    ├─ Hinglish normalization ("kaala"->black, "do hazaar"->2000, "nahi"->post-negation)
    ├─ Damerau-Levenshtein fuzzy matching (handles transpositions like "shose"->"shoes")
    ├─ Price ranges ("between 1000 and 3000", "around 1500", "under ₹2k", "above 1000")
    ├─ Ambiguity cues ("Apple", "maybe blue", "something like Nike")
    └─ Unknown token preservation (never silently drops unrecognized tokens)
        │
        ▼
[2] CorrectionHandler (correction_handler.py)
    ├─ Replacement: "Black, actually white" / "Size 9, no wait, size 10" / "black nahi white"
    ├─ Retention + Exclusion: "Black instead of white" (keeps Black, excludes White)
    ├─ Multi-value Addition: "Black and white" (retains both values)
    ├─ Negation: "not black not white", "no Nike", "but not running shoes"
    └─ Idempotent Repeats: "black black black" (zero false corrections, zero extra searches)
        │
        ▼
[3] CandidateTracker (candidate_tracker.py)
    ├─ Hard Eligibility Filter: inStock, category/exclusions, colour/exclusions,
    │   brand/exclusions, size, min/max budget, hard technical tags (waterproof, ANC)
    └─ Soft Weighted Ranking + Rating Tie-Breaker -> Top-1 vs Top-2 Margin Δ
        │
        ▼
[4] SearchPolicy (search_policy.py)
    ├─ Query-Signature Cache (0 search budget on repeat signatures)
    ├─ Information-Gain Gate: execute only if Δ candidates >= 22% or <= 3 candidates left
    ├─ Correction Override Rebuild (within budget ceiling)
    └─ Hard Budget Cap (default max 4 searches / request)
        │
        ▼
[5] DecisionEngine + SafeCommitGuard (decision_engine.py, safety_guard.py)
    ├─ Step A: Re-validate any prior commitment on EVERY token (invalidates stale commits)
    ├─ Step B: Calibrated confidence = slotFactor + narrowingFactor + marginFactor - penalties
    ├─ Step C: 7-Point SafeCommitGuard (all blocking):
    │   1. Category Confirmed (user-confirmed, non-conflicting)
    │   2. Hard Constraint Compliance (exists, inStock, in active pool, all bounds & exclusions)
    │   3. Correction Lockout Clear (cooldown expired, no pending correction)
    │   4. Zero Unresolved Ambiguity (no vague/inferred-only cues)
    │   5. Candidate Isolation (unique candidate or clear top-1 margin)
    │   6. Stability Window (top SKU stable across min tokens)
    │   7. Calibrated Confidence Floor (>= 82% default)
    └─ Output: WAIT | SEARCH | COMMIT + full explainable trace
```

---

## 2. Module Responsibilities

### Python Competition Package (`agentx/`)
- `intent_state.py`: Core dataclasses (`AgentConfig`, `Product`, `ConstraintSlot`, `IntentState`, `ScoredCandidate`, `SearchDecision`, `GuardrailCheck`, `StepResult`), JSON catalogue loader, and catalogue quality diagnostics.
- `parser.py`: Streaming tokenizer, Damerau-Levenshtein distance, Hinglish map, number-word parser, range/approximate/minimum budget extractors, ambiguity tagging, and unknown-token retention.
- `correction_handler.py`: Context-sensitive replacement, exclusion, multi-value append, and post-correction lockout countdown.
- `candidate_tracker.py`: Hard constraint filter and weighted candidate ranker computing top-1 vs top-2 margin and catalogue reduction percentage.
- `search_policy.py`: Query-signature cache, information-gain gate, and per-request search budget enforcement.
- `safety_guard.py`: Independent `SafeCommitGuard` and `verify_product_against_constraints` verifier blocking stale, out-of-stock, out-of-budget, excluded, or ambiguous commitments.
- `decision_engine.py`: Calibrated confidence estimator, post-commit re-validation loop, and `WAIT`/`SEARCH`/`COMMIT` selector.
- `calibration.py`: Confidence/margin grid search and search-budget sensitivity sweep.
- `metrics.py`: Real competition metric aggregation (accuracy, wrong commits, early commit rate, average commit position, searches/request, correction recovery, abstention safety, avg & P95 latency).
- `evaluation.py`: Ground-truth evaluator comparing AgentX against `BaselineAgent` and exporting JSON, CSV, and Markdown reports.
- `robustness.py`: 13-category adversarial stress-test runner (26 tests) exporting JSON and Markdown reports.
- `agent.py`: Stateful `AgentX` session controller (`process_token`, `process_prompt`, `reset`, `get_state`) and naive `BaselineAgent`.

### Full-Stack Web Application (`server.ts` + `src/`)
- `server.ts`: Express server mounted with Vite middleware in development and static `dist/` in production on port `3000`. Maintains a bounded 200-session LRU map of isolated `AgentSession` instances with strict request schema validation, payload limits (`100kb`), numeric clamping, and clean error handling.
- `src/services/api.ts`: Typed HTTP client measuring live round-trip latency and protecting stream playback against out-of-order responses with `AbortController` and sequence IDs.
- `src/App.tsx` & `src/pages/*`: 12-page dashboard wired directly to `/api/health`, `/api/sessions`, `/api/sessions/:id/stream`, `/api/sessions/:id/reset`, `/api/config`, `/api/evaluate`, `/api/evaluate/budget-sweep`, and `/api/robustness`.

---

## 3. Evaluation Methodology & Calibration

1. **Apples-to-Apples Baseline**: `BaselineAgent` runs on the exact same catalogue and 32-case dataset without information-gain search gating, correction lockouts, Hinglish normalization, typo tolerance, or strict negation — isolating the true value of each AgentX component.
2. **Zero-Wrong-Commit Objective**: Calibration grid search (`outputs/calibration_sweep.json`) evaluates 12 `(commitConfidenceThreshold, minTopMargin)` pairs using a composite objective that penalizes every wrong commit by `-25.0` points, confirming the default `(0.82, 0.14)` policy achieves **100.0% accuracy, 0 wrong commits, 75.0% early commits, and 3.75 avg searches/request** on `data/dev_dataset.json`.
3. **Adversarial Verification**: All 13 adversarial categories (26 tests) verify non-monotonic recovery, repeated constraints, empty pools, and post-commit invalidation with **0 wrong commits**.
