"""AgentX — Anticipatory Commerce Intelligence Python Package.

Modular, deterministic streaming commerce agent for the Techfest IIT Bombay
AgentX Challenge (Rezolve.ai).
"""

from .agent import AgentX, BaselineAgent, simulate_stream
from .calibration import run_calibration_sweep, run_search_budget_sweep
from .candidate_tracker import CandidateTracker, evaluate_catalogue_candidates
from .correction_handler import CorrectionHandler
from .decision_engine import DecisionEngine
from .evaluation import evaluate_benchmark, load_dataset
from .intent_state import (
    AgentConfig,
    ConstraintSlot,
    IntentState,
    Product,
    ScoredCandidate,
    StepResult,
    analyze_catalogue_quality,
    load_catalogue,
)
from .metrics import AggregateMetrics, CaseEvaluationResult, compute_aggregate_metrics
from .parser import IncrementalParser, levenshtein_distance, tokenize_prompt
from .robustness import run_robustness_suite
from .safety_guard import SafeCommitGuard, parse_budget_bounds, verify_product_against_constraints
from .search_policy import SearchPolicy

__all__ = [
    "AgentConfig",
    "AgentX",
    "AggregateMetrics",
    "BaselineAgent",
    "CandidateTracker",
    "CaseEvaluationResult",
    "ConstraintSlot",
    "CorrectionHandler",
    "DecisionEngine",
    "IncrementalParser",
    "IntentState",
    "Product",
    "SafeCommitGuard",
    "ScoredCandidate",
    "SearchPolicy",
    "StepResult",
    "analyze_catalogue_quality",
    "compute_aggregate_metrics",
    "evaluate_benchmark",
    "evaluate_catalogue_candidates",
    "levenshtein_distance",
    "load_catalogue",
    "load_dataset",
    "parse_budget_bounds",
    "run_calibration_sweep",
    "run_robustness_suite",
    "run_search_budget_sweep",
    "simulate_stream",
    "tokenize_prompt",
    "verify_product_against_constraints",
]
