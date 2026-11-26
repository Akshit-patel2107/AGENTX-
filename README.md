# AgentX — Anticipatory Commerce Intelligence

**Techfest IIT Bombay · AgentX Challenge (Rezolve.ai)**

AgentX is a deterministic, low-latency anticipatory commerce intelligence agent that processes shopper queries **one word at a time**, updates structured intent slots, gates catalogue searches by information gain, handles mid-stream corrections and Hinglish code-mixing, and decides at every token whether to **`WAIT`**, **`SEARCH`**, or **`COMMIT`** under a strict 7-point `SafeCommitGuard`.

---

## 1. Repository Architecture

The project ships as a dual-runtime, single-source-of-truth engineering platform:

| Layer | Location | Purpose |
|---|---|---|
| **Competition Python Package** | `agentx/` (12 modules) | Zero-dependency Python 3.10+ package (`parser.py`, `intent_state.py`, `correction_handler.py`, `candidate_tracker.py`, `search_policy.py`, `safety_guard.py`, `decision_engine.py`, `calibration.py`, `metrics.py`, `evaluation.py`, `robustness.py`, `agent.py`). |
| **CLI Evaluation Runner** | `run_evaluation.py` | Reproducible CLI supporting `--catalogue` and `--dataset` flags for official Rezolve.ai starter-kit files; outputs JSON, CSV, and Markdown reports in `outputs/`. |
| **TypeScript Core Engine** | `src/engine/` | Deterministic streaming engine (`parser.ts`, `safetyGuard.ts`, `agent.ts`, `catalogue.ts`, `benchmark.ts`, `robustness.ts`) powering the live full-stack server and interactive simulator. |
| **Full-Stack Express API** | `server.ts` | Session-isolated Express + Vite server on port `3000` exposing validated `/api/*` endpoints (`/api/health`, `/api/catalogue`, `/api/config`, `/api/sessions`, `/api/sessions/:id/token`, `/api/sessions/:id/stream`, `/api/sessions/:id/reset`, `/api/evaluate`, `/api/evaluate/budget-sweep`, `/api/robustness`, `/api/metrics`). |
| **Interactive Command Center UI** | `src/pages/`, `src/components/`, `src/services/api.ts` | 12-page dark intelligence dashboard with Live Streaming Simulator, Judge Mode, Decision Policy Inspector, Search Intelligence, Benchmark Arena, Robustness Lab, Catalogue Explorer, and live System Health. |
| **Shared Datasets & Artifacts** | `data/`, `outputs/` | Single-source-of-truth `catalogue.json` (62 SKUs), `dev_dataset.json` (32 cases), `robustness_cases.json` (26 cases across 13 categories), and generated benchmark artifacts. |
| **Automated Test Suites** | `tests/` (Python `unittest`), `src/engine/engine.test.ts` (Node `node:test`) | Unit & integration coverage for parser, state, corrections, candidate tracking, `SafeCommitGuard`, post-commit invalidation, session isolation, benchmark, and robustness. |

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for deep technical details on every pipeline stage.

---

## 2. Quickstart & Verification Commands

### Run the Full-Stack Web Dashboard + Backend API (Port 3000)
```bash
npm install
npm run dev
```
Production build & start:
```bash
npm run build
NODE_ENV=production npm start
```

### Run Automated TypeScript Unit & Integration Tests
```bash
npm test
```

### Run Automated Python Unit Tests (Zero External Dependencies)
```bash
python3 -m unittest discover -s tests -v
```

### Run Competition Benchmark, Calibration Sweep & Robustness Artifacts
```bash
python3 run_evaluation.py
```
To evaluate on **official Rezolve.ai / Techfest starter-kit files**:
```bash
python3 run_evaluation.py --catalogue /path/to/official_catalogue.json --dataset /path/to/official_dataset.json --output-dir outputs
```

---

## 3. Verified Benchmark & Robustness Results

> **Dataset Transparency Notice**: External official Rezolve.ai starter-kit dataset files were not uploaded into this workspace. All numbers below were measured deterministically on the repository's 62-SKU catalogue (`data/catalogue.json`), 32-case benchmark (`data/dev_dataset.json`), and 26-case 13-category adversarial suite (`data/robustness_cases.json`).

### AgentX vs Naive Streaming Baseline (`outputs/benchmark_report.md`)

| Metric | Naive Baseline | AgentX | Delta |
|---|---:|---:|---:|
| **Accuracy** | 56.2% | **100.0%** | **+43.8%** |
| **Wrong Commits** | 14 (43.8%) | **0 (0.0%)** | **-14 prevented** |
| **Early Commit Rate (Correct)** | 56.2% | **75.0%** | **+18.8%** |
| **Avg Searches / Request** | 9.25 | **3.75** | **-5.50 saved (-59.5%)** |
| **Correction Recovery Rate** | 25.0% | **100.0%** | **+75.0%** |
| **Abstention Safety Rate** | 0.0% | **100.0%** | **+100.0%** |
| **Avg Full-Stream Latency** | — | **23.15 ms** | Sub-millisecond per token |

### 13-Category Adversarial Robustness Suite (`outputs/robustness_report.md`)

- **Pass Rate**: **26 / 26 (100.0%)** across all 13 categories:
  `CORRECTIONS`, `TYPOS`, `HINGLISH`, `NEGATIVE CONSTRAINTS`, `LATE CONSTRAINTS`, `CONTRADICTIONS`, `AMBIGUITY`, `UNEXPECTED WORD ORDER`, `MULTIPLE CONSTRAINTS`, `BRAND AMBIGUITY`, `REPEATED CONSTRAINTS`, `EMPTY CANDIDATES`, and `POST-COMMIT RECOVERY`.
- **Wrong Commits**: **0 / 26**.

### Automated Test Suites

- **Python `unittest`**: `19 / 19` passed (`tests/test_parser.py`, `test_state_and_corrections.py`, `test_candidate_tracker.py`, `test_safety_guard.py`, `test_decision_and_agent.py`).
- **TypeScript `node:test`**: `10 / 10` passed (`src/engine/engine.test.ts`).

---

## 4. Safety & Engineering Highlights

1. **Dedicated 7-Point `SafeCommitGuard`**: Sits strictly between the Decision Engine and `COMMIT`. Verifies confirmed category, hard constraint compliance (price bounds, size, colour, brand, exclusions, waterproof/ANC tags, in-stock, active non-stale candidate ID), cleared correction lockout, zero unresolved ambiguity, candidate isolation/margin, stability window, and calibrated confidence floor.
2. **Post-Commit Stale Invalidation**: Every incoming token re-validates any previously committed SKU against the latest constraints so late budget tightening (e.g., `"actually under 1500"` after committing a ₹1,899 shoe) immediately revokes the stale commitment instead of shipping a constraint-violating product.
3. **Context-Sensitive Correction & Negation Grammar**: Distinguishes replacement (`"Black, actually white"`, `"black nahi white"`), retention + exclusion (`"Black instead of white"`), multi-value addition (`"Black and white"`), double negation (`"not black not white"`), category exclusion (`"White shoes, but not running shoes"`), and repeated identical constraints (`"black black black"` — zero false corrections or wasted searches).
4. **Value-of-Information Search Policy**: Gates remote/indexed searches on information gain (`>= 22%` candidate narrowing), query-signature caching, and strict per-request search caps (`maxSearchesPerRequest = 4`).

---

## 5. Honest Limitations & Future Work

- **Official Starter-Kit Evaluation Pending**: Official Rezolve.ai hidden/public evaluation files were not present in the workspace; run `python3 run_evaluation.py --catalogue ... --dataset ...` once obtained to benchmark on the official schema.
- **Deterministic Lexicon & Grammar Scope**: The parser uses Damerau-Levenshtein fuzzy matching plus Hinglish and commerce vocabularies for predictable sub-millisecond offline latency. Extending to arbitrary unseen domains (e.g., groceries or furniture) requires adding category/attribute synonyms to the lexicon or pairing with a lightweight local embedding index.
- **In-Memory Session Store**: Express sessions in `server.ts` are stored in a bounded 200-entry LRU map; multi-instance horizontal scaling would swap this store for Redis.
