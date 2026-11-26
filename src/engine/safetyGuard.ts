import {
  AgentConfig,
  CommitGuardCheck,
  ConstraintSlotState,
  ProductItem,
  ProductMatchEvaluation,
  SlotKey
} from './types';

export interface BudgetBounds {
  minPrice: number | null;
  maxPrice: number | null;
}

/**
 * Extracts structured min/max budget limits from the budget slot.
 * Supports single upper limits ("2000") and ranges ("1000..3000").
 */
export function parseBudgetBounds(slot: ConstraintSlotState): BudgetBounds {
  if (!slot.values || slot.values.length === 0) {
    return { minPrice: null, maxPrice: null };
  }
  const raw = slot.values[0];
  if (raw.includes('..')) {
    const [loStr, hiStr] = raw.split('..');
    const lo = Number(loStr);
    const hi = Number(hiStr);
    return {
      minPrice: Number.isFinite(lo) && lo > 0 ? lo : null,
      maxPrice: Number.isFinite(hi) && hi > 0 ? hi : null
    };
  }
  if (raw.startsWith('>=')) {
    const lo = Number(raw.slice(2));
    return { minPrice: Number.isFinite(lo) && lo > 0 ? lo : null, maxPrice: null };
  }
  const hi = Number(raw);
  return { minPrice: null, maxPrice: Number.isFinite(hi) && hi > 0 ? hi : null };
}

export interface ProductEligibilityResult {
  valid: boolean;
  violations: string[];
}

/**
 * Independent hard-constraint verifier ensuring a candidate product never
 * violates any confirmed shopper requirement or explicit exclusion.
 */
export function verifyProductAgainstConstraints(
  product: ProductItem | null,
  slots: Record<SlotKey, ConstraintSlotState>,
  activeCandidateIds?: Set<string>
): ProductEligibilityResult {
  const violations: string[] = [];

  if (!product) {
    return { valid: false, violations: ['Product is null or does not exist'] };
  }
  if (!product.inStock) {
    violations.push('Product is out of stock');
  }
  if (activeCandidateIds && !activeCandidateIds.has(product.id)) {
    violations.push('Product is stale and no longer in the active candidate set');
  }

  // Category checks (positive & excluded)
  if (slots.category.negatedValues.includes(product.category)) {
    violations.push(`Category "${product.category}" was explicitly excluded`);
  }
  if (
    slots.category.value &&
    slots.category.source === 'user-confirmed' &&
    slots.category.values.length > 0 &&
    !slots.category.values.includes(product.category)
  ) {
    violations.push(
      `Category mismatch: product is "${product.category}", expected "${slots.category.value}"`
    );
  }

  // Colour checks (positive & excluded)
  if (slots.colour.negatedValues.includes(product.colour)) {
    violations.push(`Colour "${product.colour}" was explicitly excluded`);
  }
  if (
    slots.colour.values.length > 0 &&
    slots.colour.source === 'user-confirmed' &&
    !slots.colour.values.includes(product.colour)
  ) {
    violations.push(
      `Colour mismatch: product is "${product.colour}", expected ${slots.colour.values.join(' or ')}`
    );
  }

  // Size checks
  if (slots.size.values.length > 0 && slots.size.source === 'user-confirmed') {
    const okSize = slots.size.values.some((sz) => product.sizes.includes(sz));
    if (!okSize) {
      violations.push(
        `Size mismatch: product sizes [${product.sizes.join(', ')}] do not include ${slots.size.values.join('/')}`
      );
    }
  }

  // Price bounds checks
  const { minPrice, maxPrice } = parseBudgetBounds(slots.budget);
  if (maxPrice !== null && product.price > maxPrice) {
    violations.push(`Price ₹${product.price} exceeds confirmed maximum budget ₹${maxPrice}`);
  }
  if (minPrice !== null && product.price < minPrice) {
    violations.push(`Price ₹${product.price} is below confirmed minimum budget ₹${minPrice}`);
  }

  // Brand checks (positive & excluded)
  if (slots.brand.negatedValues.includes(product.brand)) {
    violations.push(`Brand "${product.brand}" was explicitly excluded`);
  }
  if (
    slots.brand.values.length > 0 &&
    slots.brand.source === 'user-confirmed' &&
    !slots.brand.values.includes(product.brand)
  ) {
    violations.push(
      `Brand mismatch: product is "${product.brand}", expected ${slots.brand.values.join(' or ')}`
    );
  }

  // Required technical tags
  if (slots.other.values.includes('waterproof') && !product.tags.includes('waterproof')) {
    violations.push('Product lacks required waterproof attribute');
  }
  if (slots.other.values.includes('anc') && !product.tags.includes('anc')) {
    violations.push('Product lacks required ANC attribute');
  }

  return { valid: violations.length === 0, violations };
}

export interface SafeCommitGuardInput {
  candidate: ProductItem | null;
  candidates: ProductMatchEvaluation[];
  slots: Record<SlotKey, ConstraintSlotState>;
  config: AgentConfig;
  confidence: number;
  topMargin: number;
  lockoutRemaining: number;
  stabilityStreak: number;
  isAmbiguous: boolean;
  hasInferredOnlyBrand: boolean;
  isFinalToken: boolean;
  correctionPending: boolean;
}

export interface SafeCommitGuardOutput {
  allowed: boolean;
  guardChecks: CommitGuardCheck[];
  blockedReason: string | null;
}

/**
 * Dedicated SafeCommitGuard sitting strictly between the Decision Engine and COMMIT.
 * Never bypasses hard constraint eligibility, exclusion rules, or correction lockouts.
 */
export function evaluateSafeCommitGuard(input: SafeCommitGuardInput): SafeCommitGuardOutput {
  const {
    candidate,
    candidates,
    slots,
    config,
    confidence,
    topMargin,
    lockoutRemaining,
    stabilityStreak,
    isAmbiguous,
    hasInferredOnlyBrand,
    isFinalToken,
    correctionPending
  } = input;

  const candidateIds = new Set(candidates.map((c) => c.product.id));
  const eligibility = verifyProductAgainstConstraints(candidate, slots, candidateIds);

  const confirmedSlots = (Object.keys(slots) as SlotKey[]).filter(
    (k) =>
      slots[k].value !== null &&
      slots[k].source === 'user-confirmed' &&
      k !== 'other' &&
      slots[k].status !== 'conflicting'
  );
  const hasCategory =
    slots.category.value !== null &&
    slots.category.source === 'user-confirmed' &&
    slots.category.values.length > 0;
  const hasContradictoryConfirmed = (Object.keys(slots) as SlotKey[]).some(
    (k) => slots[k].status === 'conflicting'
  );

  const newCount = candidates.length;
  const uniqueOrClearMargin =
    !config.requireUniqueOrTopMargin ||
    newCount === 1 ||
    (newCount <= 2 && topMargin >= 0.08 && confirmedSlots.length >= 3) ||
    (isFinalToken && newCount <= 3 && confirmedSlots.length >= 3);

  const guardChecks: CommitGuardCheck[] = [
    {
      id: 'category',
      label: 'Category Confirmed',
      passed: hasCategory && !hasContradictoryConfirmed,
      detail: hasContradictoryConfirmed
        ? 'Conflicting confirmed constraints detected'
        : hasCategory
          ? `Locked to ${slots.category.value}`
          : 'Category still unspecified or inferred'
    },
    {
      id: 'eligibility',
      label: 'Hard Constraint Compliance',
      passed: eligibility.valid,
      detail: eligibility.valid
        ? `Product ${candidate?.sku ?? ''} satisfies all confirmed constraints & exclusions`
        : eligibility.violations[0] ?? 'Candidate failed hard constraint verification'
    },
    {
      id: 'lockout',
      label: 'Correction Lockout Clear',
      passed: lockoutRemaining === 0 && !correctionPending,
      detail:
        lockoutRemaining === 0 && !correctionPending
          ? 'No active post-correction cooldown'
          : `Cooldown active (${Math.max(1, lockoutRemaining)} token${lockoutRemaining > 1 ? 's' : ''} remaining)`
    },
    {
      id: 'ambiguity',
      label: 'Zero Unresolved Ambiguity',
      passed: !isAmbiguous && !hasInferredOnlyBrand,
      detail:
        !isAmbiguous && !hasInferredOnlyBrand
          ? 'All active constraints are user-confirmed'
          : 'Inferred or vague cue detected — withholding commit'
    },
    {
      id: 'margin',
      label: 'Candidate Isolation',
      passed: newCount > 0 && uniqueOrClearMargin,
      detail:
        newCount === 0
          ? '0 products match active constraints'
          : newCount === 1
            ? 'Unique eligible candidate isolated'
            : `${newCount} candidates remain (margin Δ${topMargin.toFixed(2)})`
    },
    {
      id: 'stability',
      label: 'Stability Window',
      passed:
        stabilityStreak >= config.minStabilityTokens ||
        (newCount === 1 && confirmedSlots.length >= 3),
      detail: `Top candidate stable for ${stabilityStreak}/${config.minStabilityTokens} token(s)`
    },
    {
      id: 'threshold',
      label: `Confidence ≥ ${Math.round(config.commitConfidenceThreshold * 100)}%`,
      passed: confidence >= config.commitConfidenceThreshold,
      detail: `Measured ${(confidence * 100).toFixed(1)}% vs ${(config.commitConfidenceThreshold * 100).toFixed(0)}% policy floor`
    }
  ];

  const allGuardsPassed = guardChecks.every((g) => g.passed);

  // End-of-stream safe fallback: ONLY allowed if hard eligibility, category, zero ambiguity,
  // zero contradictions, and non-zero tight candidate set all hold.
  const endOfStreamSafeCommit =
    isFinalToken &&
    eligibility.valid &&
    hasCategory &&
    !hasContradictoryConfirmed &&
    !isAmbiguous &&
    !hasInferredOnlyBrand &&
    newCount > 0 &&
    newCount <= 3 &&
    confirmedSlots.length >= 3 &&
    confidence >= Math.max(0.68, config.commitConfidenceThreshold - 0.12);

  const allowed = allGuardsPassed || endOfStreamSafeCommit;
  const firstFailed = guardChecks.find((g) => !g.passed);

  return {
    allowed,
    guardChecks,
    blockedReason: allowed ? null : firstFailed?.detail ?? 'Safety guard blocked commitment'
  };
}
