"""Core data structures, configuration, catalogue loading, and intent state."""

from __future__ import annotations

import json
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Literal, Optional

SlotKey = Literal["category", "colour", "size", "budget", "brand", "other"]
DecisionType = Literal["WAIT", "SEARCH", "COMMIT"]
SlotStatus = Literal["unknown", "detected", "confirmed", "updated"]
SlotSource = Literal["user-confirmed", "inferred"]

SLOT_KEYS: tuple[SlotKey, ...] = ("category", "colour", "size", "budget", "brand", "other")

SLOT_LABELS: Dict[SlotKey, str] = {
    "category": "Category",
    "colour": "Colour",
    "size": "Size",
    "budget": "Budget",
    "brand": "Brand",
    "other": "Other Constraints",
}


@dataclass
class AgentConfig:
    """Tunable policy parameters for AgentX decision and search modules."""

    commit_confidence_threshold: float = 0.82
    min_top_margin: float = 0.14
    min_stability_tokens: int = 1
    correction_lockout_tokens: int = 2
    max_searches_per_request: int = 4
    search_info_gain_threshold: float = 0.22
    enable_search_cache: bool = True
    fuzzy_match_threshold: float = 0.72
    hinglish_normalization: bool = True
    strict_negation: bool = True
    typo_tolerance: bool = True

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class Product:
    """Catalogue SKU representation."""

    id: str
    sku: str
    name: str
    category: str
    brand: str
    colour: str
    sizes: List[str]
    price: float
    rating: float = 4.2
    in_stock: bool = True
    tags: List[str] = field(default_factory=list)
    description: str = ""

    @classmethod
    def from_dict(cls, raw: Dict[str, Any]) -> "Product":
        return cls(
            id=str(raw.get("id") or raw.get("sku") or ""),
            sku=str(raw.get("sku") or raw.get("id") or ""),
            name=str(raw.get("name") or raw.get("title") or "Unnamed Product"),
            category=str(raw.get("category") or "Unknown"),
            brand=str(raw.get("brand") or "Unknown"),
            colour=str(raw.get("colour") or raw.get("color") or "Unknown"),
            sizes=[str(s) for s in (raw.get("sizes") or [])],
            price=float(raw.get("price", 0)),
            rating=float(raw.get("rating", 4.2)),
            in_stock=bool(raw.get("inStock", raw.get("in_stock", True))),
            tags=[str(t).lower() for t in (raw.get("tags") or [])],
            description=str(raw.get("description") or ""),
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            "id": self.id,
            "sku": self.sku,
            "name": self.name,
            "category": self.category,
            "brand": self.brand,
            "colour": self.colour,
            "sizes": list(self.sizes),
            "price": self.price,
            "rating": self.rating,
            "inStock": self.in_stock,
            "tags": list(self.tags),
            "description": self.description,
        }


@dataclass
class ConstraintSlot:
    """State of an individual intent constraint slot."""

    key: SlotKey
    label: str
    value: Optional[str] = None
    values: List[str] = field(default_factory=list)
    previous_value: Optional[str] = None
    negated_values: List[str] = field(default_factory=list)
    status: SlotStatus = "unknown"
    confidence: float = 0.0
    source: SlotSource = "user-confirmed"
    detected_at_token: Optional[int] = None
    updated_at_token: Optional[int] = None
    note: Optional[str] = None

    def clone(self) -> "ConstraintSlot":
        return ConstraintSlot(
            key=self.key,
            label=self.label,
            value=self.value,
            values=list(self.values),
            previous_value=self.previous_value,
            negated_values=list(self.negated_values),
            status=self.status,
            confidence=self.confidence,
            source=self.source,
            detected_at_token=self.detected_at_token,
            updated_at_token=self.updated_at_token,
            note=self.note,
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            "key": self.key,
            "label": self.label,
            "value": self.value,
            "values": list(self.values),
            "previousValue": self.previous_value,
            "negatedValues": list(self.negated_values),
            "status": self.status,
            "confidence": self.confidence,
            "source": self.source,
            "detectedAtToken": self.detected_at_token,
            "updatedAtToken": self.updated_at_token,
            "note": self.note,
        }


@dataclass
class IntentState:
    """Full structured shopper intent state across all 6 slots."""

    slots: Dict[SlotKey, ConstraintSlot] = field(default_factory=dict)

    def __post_init__(self) -> None:
        if not self.slots:
            self.slots = create_empty_slots()

    def clone(self) -> "IntentState":
        return IntentState(slots={k: v.clone() for k, v in self.slots.items()})

    def confirmed_slot_count(self) -> int:
        return sum(
            1
            for k, s in self.slots.items()
            if k != "other" and s.value is not None and s.source == "user-confirmed"
        )

    def to_dict(self) -> Dict[str, Any]:
        return {k: v.to_dict() for k, v in self.slots.items()}


def create_empty_slots() -> Dict[SlotKey, ConstraintSlot]:
    return {k: ConstraintSlot(key=k, label=SLOT_LABELS[k]) for k in SLOT_KEYS}


@dataclass
class ScoredCandidate:
    """A catalogue product scored against the active IntentState."""

    product: Product
    score: float
    matched_constraints: List[str] = field(default_factory=list)
    missing_constraints: List[str] = field(default_factory=list)
    is_top_candidate: bool = False

    def to_dict(self) -> Dict[str, Any]:
        return {
            "product": self.product.to_dict(),
            "score": self.score,
            "matchedConstraints": list(self.matched_constraints),
            "missingConstraints": list(self.missing_constraints),
            "isTopCandidate": self.is_top_candidate,
        }


@dataclass
class SearchDecision:
    """Outcome of the value-of-information search trigger policy."""

    executed: bool
    reason: str
    value_of_information: float
    searches_used_so_far: int
    budget_remaining: int
    skipped_low_value: bool

    def to_dict(self) -> Dict[str, Any]:
        return {
            "executed": self.executed,
            "reason": self.reason,
            "valueOfInformation": self.value_of_information,
            "searchesUsedSoFar": self.searches_used_so_far,
            "budgetRemaining": self.budget_remaining,
            "skippedLowValue": self.skipped_low_value,
        }


@dataclass
class GuardrailCheck:
    """Individual safety gate check evaluated before COMMIT."""

    id: str
    label: str
    passed: bool
    detail: str
    blocking: bool = True

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class StepResult:
    """Complete decision trace emitted after processing a single token."""

    token_index: int
    token: str
    cumulative_text: str
    normalized_tokens: List[str]
    unknown_tokens: List[str]
    slots: Dict[SlotKey, ConstraintSlot]
    changed_slots: List[SlotKey]
    correction_detected: bool
    correction_slot: Optional[SlotKey]
    correction_detail: Optional[str]
    lockout_remaining: int
    candidate_space_rebuilt: bool
    is_ambiguous: bool
    candidates: List[ScoredCandidate]
    candidate_count: int
    candidate_reduction_pct: float
    top_margin: float
    confidence: float
    stability_streak: int
    search_decision: SearchDecision
    decision: DecisionType
    decision_reason: str
    safety_blocked_reason: Optional[str]
    guardrails: List[GuardrailCheck]
    committed_product: Optional[Product]
    latency_ms: float
    parse_latency_ms: float
    search_latency_ms: float

    def to_dict(self) -> Dict[str, Any]:
        return {
            "tokenIndex": self.token_index,
            "token": self.token,
            "cumulativeText": self.cumulative_text,
            "normalizedTokens": list(self.normalized_tokens),
            "unknownTokens": list(self.unknown_tokens),
            "slots": {k: v.to_dict() for k, v in self.slots.items()},
            "changedSlots": list(self.changed_slots),
            "correctionDetected": self.correction_detected,
            "correctionSlot": self.correction_slot,
            "correctionDetail": self.correction_detail,
            "lockoutRemaining": self.lockout_remaining,
            "candidateSpaceRebuilt": self.candidate_space_rebuilt,
            "isAmbiguous": self.is_ambiguous,
            "candidates": [c.to_dict() for c in self.candidates],
            "candidateCount": self.candidate_count,
            "candidateReductionPct": self.candidate_reduction_pct,
            "topMargin": self.top_margin,
            "confidence": self.confidence,
            "stabilityStreak": self.stability_streak,
            "searchDecision": self.search_decision.to_dict(),
            "decision": self.decision,
            "decisionReason": self.decision_reason,
            "safetyBlockedReason": self.safety_blocked_reason,
            "guardrails": [g.to_dict() for g in self.guardrails],
            "committedProduct": self.committed_product.to_dict() if self.committed_product else None,
            "latencyMs": self.latency_ms,
            "parseLatencyMs": self.parse_latency_ms,
            "searchLatencyMs": self.search_latency_ms,
        }


DEFAULT_DATA_DIR = Path(__file__).resolve().parent.parent / "data"


def load_catalogue(path: Optional[str | Path] = None) -> List[Product]:
    """Load catalogue SKUs from JSON file (supports default or official dataset)."""
    target = Path(path) if path else DEFAULT_DATA_DIR / "catalogue.json"
    with target.open("r", encoding="utf-8") as fh:
        raw_items = json.load(fh)
    if isinstance(raw_items, dict) and "products" in raw_items:
        raw_items = raw_items["products"]
    return [Product.from_dict(item) for item in raw_items]


def analyze_catalogue_quality(products: List[Product]) -> Dict[str, Any]:
    """Run real diagnostics on catalogue completeness and integrity."""
    seen_skus: set[str] = set()
    duplicates = 0
    invalid_prices = 0
    missing_fields = 0
    out_of_stock = 0
    categories: Dict[str, int] = {}
    brands: set[str] = set()

    for p in products:
        if p.sku in seen_skus:
            duplicates += 1
        seen_skus.add(p.sku)
        if p.price <= 0:
            invalid_prices += 1
        if not p.sizes or not p.tags or not p.colour or p.colour == "Unknown":
            missing_fields += 1
        if not p.in_stock:
            out_of_stock += 1
        categories[p.category] = categories.get(p.category, 0) + 1
        brands.add(p.brand)

    return {
        "totalProducts": len(products),
        "duplicateSkuCount": duplicates,
        "invalidPriceCount": invalid_prices,
        "missingFieldCount": missing_fields,
        "outOfStockCount": out_of_stock,
        "uniqueBrands": len(brands),
        "categories": categories,
    }
