import { CATALOGUE_PRODUCTS } from './catalogue';
import { createEmptySlots, parseIncrementalTokens, tokenizePrompt } from './parser';
import {
  evaluateSafeCommitGuard,
  parseBudgetBounds,
  verifyProductAgainstConstraints
} from './safetyGuard';
import {
  AgentConfig,
  CandidateHistoryPoint,
  ConstraintSlotState,
  DecisionAction,
  PresetScenario,
  ProductItem,
  ProductMatchEvaluation,
  SearchPolicyDecision,
  SlotKey,
  StreamStepResult,
  TimelineEvent
} from './types';

export const DEFAULT_AGENT_CONFIG: AgentConfig = {
  id: 'cfg-agentx-v24',
  name: 'AgentX Balanced Safety Policy',
  typoTolerance: true,
  fuzzyMatchThreshold: 0.72,
  hinglishNormalization: true,
  strictNegation: true,
  commitConfidenceThreshold: 0.82,
  minStabilityTokens: 1,
  correctionLockoutTokens: 2,
  requireUniqueOrTopMargin: true,
  maxSearchesPerRequest: 4,
  searchInfoGainThreshold: 0.22,
  enableSearchCache: true
};

export const PRESET_SCENARIOS: PresetScenario[] = [
  {
    id: 'simple-request',
    label: 'Simple request',
    category: 'Standard',
    prompt: 'I need black running shoes size nine under two thousand from Nike',
    description: 'Progressive slot narrowing reaching a unique safe candidate before stream end.',
    correctionSnippet: 'actually white'
  },
  {
    id: 'late-budget',
    label: 'Late budget',
    category: 'Late Constraint',
    prompt: 'Looking for Nike running shoes in black size 9 under 2000',
    description: 'Multiple matching models stay open until the late price cap isolates the winner.',
    correctionSnippet: 'make it size 10'
  },
  {
    id: 'colour-correction',
    label: 'Colour correction',
    category: 'Recovery',
    prompt: 'I want black running shoes size 9 under 2000 actually white shoes from Adidas',
    description: 'Demonstrates mid-stream correction detection, lockout reset, and non-monotonic candidate rebuild.',
    correctionSnippet: 'instead Puma'
  },
  {
    id: 'size-correction',
    label: 'Size correction',
    category: 'Recovery',
    prompt: 'Show me Adidas running shoes black size 9 no size 10 under 2000',
    description: 'Recovers from a size contradiction and rebuilds eligible footwear inventory.',
    correctionSnippet: 'actually white'
  },
  {
    id: 'ambiguous-intent',
    label: 'Ambiguous intent',
    category: 'Safety Gate',
    prompt: 'I want something comfortable for running maybe',
    description: 'Demonstrates safe abstention (WAIT) when shopper intent lacks decisive constraints.'
  },
  {
    id: 'brand-constraint',
    label: 'Brand constraint',
    category: 'Brand Filter',
    prompt: 'Sony black wireless headphones with anc under 7500',
    description: 'Rapid catalogue collapse on electronics with brand + feature + price gates.'
  },
  {
    id: 'hinglish-request',
    label: 'Hinglish request',
    category: 'Code-Mix',
    prompt: 'Kaala running shoes chahiye Nike size 9 do hazaar ke andar',
    description: 'Normalizes Hindi-English code-mixed tokens into structured commerce constraints.'
  }
];

export function evaluateCatalogueCandidates(
  slots: Record<SlotKey, ConstraintSlotState>,
  catalogue: ProductItem[] = CATALOGUE_PRODUCTS
): ProductMatchEvaluation[] {
  const { minPrice, maxPrice } = parseBudgetBounds(slots.budget);
  const results: ProductMatchEvaluation[] = [];

  for (const product of catalogue) {
    if (!product.inStock) continue;
    let hardEliminated = false;
    const matched: string[] = [];
    const missing: string[] = [];
    let score = 0.5;

    // Category (exclusions + positive)
    if (slots.category.negatedValues.length > 0) {
      if (slots.category.negatedValues.includes(product.category)) {
        hardEliminated = true;
      } else {
        matched.push(`Excludes: ${slots.category.negatedValues.join(', ')}`);
        score += 0.06;
      }
    }
    if (slots.category.value && slots.category.values.length > 0) {
      if (slots.category.values.includes(product.category)) {
        matched.push(`Category: ${product.category}`);
        score += 0.22;
      } else if (slots.category.source === 'user-confirmed') {
        hardEliminated = true;
      } else {
        // inferred category allows soft match with penalty
        missing.push(`Category (${slots.category.value})`);
        score -= 0.15;
      }
    } else if (slots.category.negatedValues.length === 0) {
      missing.push('Category unspecified');
    }

    // Colour (positive + negated)
    if (slots.colour.negatedValues.length > 0) {
      if (slots.colour.negatedValues.includes(product.colour)) {
        hardEliminated = true;
      } else {
        matched.push(`Excludes: ${slots.colour.negatedValues.join(', ')}`);
        score += 0.08;
      }
    }
    if (slots.colour.values.length > 0) {
      if (slots.colour.source === 'inferred') {
        if (slots.colour.values.includes(product.colour)) {
          matched.push(`Tentative colour: ${product.colour}`);
          score += 0.1;
        } else {
          missing.push(`Tentative colour (${slots.colour.values.join('/')})`);
        }
      } else if (slots.colour.values.includes(product.colour)) {
        matched.push(`Colour: ${product.colour}`);
        score += 0.18;
      } else {
        hardEliminated = true;
      }
    } else if (slots.colour.negatedValues.length === 0) {
      missing.push('Colour unspecified');
    }

    // Size
    if (slots.size.values.length > 0) {
      const hasSize = slots.size.values.some((sz) => product.sizes.includes(sz));
      if (hasSize) {
        matched.push(`Size: ${slots.size.values.join('/')}`);
        score += 0.16;
      } else {
        hardEliminated = true;
      }
    } else {
      missing.push('Size unspecified');
    }

    // Budget (hard eligibility: minPrice and/or maxPrice must never be overridden by ranking)
    if (minPrice !== null || maxPrice !== null) {
      const aboveMin = minPrice === null || product.price >= minPrice;
      const belowMax = maxPrice === null || product.price <= maxPrice;
      if (aboveMin && belowMax) {
        if (minPrice !== null && maxPrice !== null) {
          matched.push(`₹${minPrice.toLocaleString('en-IN')}–₹${maxPrice.toLocaleString('en-IN')}`);
        } else if (maxPrice !== null) {
          matched.push(`Under ₹${maxPrice.toLocaleString('en-IN')}`);
        } else if (minPrice !== null) {
          matched.push(`Above ₹${minPrice.toLocaleString('en-IN')}`);
        }
        score += 0.18;
      } else {
        hardEliminated = true;
      }
    } else {
      missing.push('Budget unspecified');
    }

    // Brand
    if (slots.brand.negatedValues.length > 0) {
      if (slots.brand.negatedValues.includes(product.brand)) {
        hardEliminated = true;
      } else {
        matched.push(`Excludes brand: ${slots.brand.negatedValues.join(', ')}`);
        score += 0.06;
      }
    }
    if (slots.brand.values.length > 0) {
      if (slots.brand.source === 'inferred') {
        // "Something like Nike" — boost matching brand, do not hard-eliminate peers
        const rawBrand = slots.brand.values[0].replace(/^Similar to\s+/i, '');
        if (product.brand.toLowerCase() === rawBrand.toLowerCase()) {
          matched.push(`Brand cue: ${product.brand}`);
          score += 0.12;
        } else {
          missing.push(`Similar to ${rawBrand}`);
        }
      } else if (slots.brand.values.includes(product.brand)) {
        matched.push(`Brand: ${product.brand}`);
        score += 0.2;
      } else {
        hardEliminated = true;
      }
    } else if (slots.brand.negatedValues.length === 0) {
      missing.push('Brand unspecified');
    }

    // Other semantic constraints
    if (slots.other.values.length > 0) {
      const matchedTags = slots.other.values.filter((tag) => product.tags.includes(tag));
      if (matchedTags.length > 0) {
        matched.push(`Traits: ${matchedTags.join(', ')}`);
        score += 0.08 * matchedTags.length;
      } else if (slots.other.values.includes('waterproof') || slots.other.values.includes('anc')) {
        hardEliminated = true;
      } else {
        missing.push(`Trait: ${slots.other.values.join(', ')}`);
      }
    }

    if (!hardEliminated) {
      // Slight tie-breaker by product rating
      const finalScore = Math.min(0.99, Math.round((score + (product.rating - 4.0) * 0.05) * 1000) / 1000);
      results.push({
        product,
        score: finalScore,
        matchedConstraints: matched,
        missingConstraints: missing,
        isTopCandidate: false
      });
    }
  }

  results.sort((a, b) => b.score - a.score || b.product.rating - a.product.rating || a.product.price - b.product.price);
  if (results.length > 0) {
    results[0].isTopCandidate = true;
  }
  return results;
}

function buildQuerySignature(slots: Record<SlotKey, ConstraintSlotState>): string {
  return [
    slots.category.value ?? '-',
    slots.category.negatedValues.join('!') || '-',
    slots.colour.values.join('|') || '-',
    slots.colour.negatedValues.join('!') || '-',
    slots.size.values.join('|') || '-',
    slots.budget.values.join('|') || '-',
    slots.brand.values.join('|') || '-',
    slots.brand.negatedValues.join('!') || '-',
    slots.other.values.join('|') || '-'
  ].join('::');
}

export function simulateFullStream(
  prompt: string,
  config: AgentConfig = DEFAULT_AGENT_CONFIG,
  catalogue: ProductItem[] = CATALOGUE_PRODUCTS
): StreamStepResult[] {
  const tokens = tokenizePrompt(prompt);
  if (tokens.length === 0) return [];

  const steps: StreamStepResult[] = [];
  const totalCatalogueCount = catalogue.length;

  let prevSlots: Record<SlotKey, ConstraintSlotState> = createEmptySlots();
  let prevCandidateCount = totalCatalogueCount;
  let lastSearchedCount = totalCatalogueCount;
  let searchesUsed = 0;
  const searchCache = new Map<string, ProductMatchEvaluation[]>();
  const candidateHistory: CandidateHistoryPoint[] = [];
  const decisionTrail: DecisionAction[] = [];
  const cumulativeEvents: TimelineEvent[] = [];

  let lockoutRemaining = 0;
  let stabilityStreak = 0;
  let lastTopProductId: string | null = null;
  let committedAlready = false;
  let committedProduct: ProductItem | null = null;
  let elapsedSimMs = 0;

  for (let i = 0; i < tokens.length; i++) {
    const stepTokens = tokens.slice(0, i + 1);
    const currentToken = tokens[i];
    elapsedSimMs += 110;

    cumulativeEvents.push({
      id: `evt-tok-${i}`,
      timestampMs: elapsedSimMs,
      tokenIndex: i,
      category: 'TOKEN',
      title: 'TOKEN RECEIVED',
      description: `Stream ingested "${currentToken}" (${i + 1}/${tokens.length})`,
      severity: 'cyan'
    });

    const parsed = parseIncrementalTokens(stepTokens, config, i === 0 ? undefined : prevSlots);
    elapsedSimMs += Math.round(parsed.parseLatencyMs * 10);

    for (const slotKey of parsed.changedSlots) {
      const sl = parsed.slots[slotKey];
      cumulativeEvents.push({
        id: `evt-slot-${i}-${slotKey}`,
        timestampMs: elapsedSimMs,
        tokenIndex: i,
        category: parsed.correctionDetected && parsed.correctionSlot === slotKey ? 'CORRECTION' : 'INTENT',
        title:
          parsed.correctionDetected && parsed.correctionSlot === slotKey
            ? 'CORRECTION DETECTED'
            : `${sl.label.toUpperCase()} CONSTRAINT EXTRACTED`,
        description:
          parsed.correctionDetected && parsed.correctionSlot === slotKey && parsed.correctionDetail
            ? parsed.correctionDetail
            : `${sl.label}: ${sl.value} (${sl.source})`,
        slot: slotKey,
        latencyMs: parsed.parseLatencyMs,
        severity: parsed.correctionDetected && parsed.correctionSlot === slotKey ? 'warning' : 'cyan'
      });
    }

    // Evaluate Search Policy
    const signature = buildQuerySignature(parsed.slots);
    const hasMeaningfulConstraintChange = parsed.changedSlots.length > 0;
    const isCacheHit = config.enableSearchCache && searchCache.has(signature);

    // Peek candidate count to compute real information gain
    const searchStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const evaluatedCandidates = isCacheHit
      ? searchCache.get(signature)!
      : evaluateCatalogueCandidates(parsed.slots, catalogue);
    const searchEnd = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const searchLatencyMs = isCacheHit
      ? 0.08
      : Math.max(0.24, Math.round((searchEnd - searchStart) * 100) / 100);

    const newCount = evaluatedCandidates.length;
    const rebuilt = parsed.correctionDetected || newCount > prevCandidateCount;
    const reductionRatio =
      lastSearchedCount > 0 ? Math.abs(lastSearchedCount - newCount) / lastSearchedCount : 0;

    let executeSearch = false;
    let searchReason = 'No new constraints extracted on this token; catalogue query skipped.';
    let wastedSearch = false;

    if (isCacheHit && hasMeaningfulConstraintChange) {
      executeSearch = false;
      searchReason = 'Identical constraint signature served from query cache (0 catalogue budget used).';
    } else if (rebuilt) {
      if (searchesUsed < config.maxSearchesPerRequest) {
        executeSearch = true;
        searchReason = 'Constraint correction invalidated prior filter — full candidate space rebuild executed.';
      } else {
        searchReason = `Correction detected but search budget (${config.maxSearchesPerRequest}) exhausted; using local index.`;
      }
    } else if (hasMeaningfulConstraintChange) {
      if (searchesUsed >= config.maxSearchesPerRequest) {
        searchReason = `Search budget cap (${config.maxSearchesPerRequest}/${config.maxSearchesPerRequest}) reached — skipping remote query.`;
      } else if (reductionRatio >= config.searchInfoGainThreshold || newCount <= 3) {
        executeSearch = true;
        searchReason = `New ${parsed.changedSlots.join(', ')} constraint narrowed candidate space by ${Math.round(reductionRatio * 100)}% (above ${Math.round(config.searchInfoGainThreshold * 100)}% info-gain threshold).`;
        if (newCount === lastSearchedCount) {
          wastedSearch = true;
        }
      } else {
        searchReason = `Information gain (${Math.round(reductionRatio * 100)}%) below threshold (${Math.round(config.searchInfoGainThreshold * 100)}%); query deferred.`;
      }
    }

    if (executeSearch) {
      searchesUsed++;
      lastSearchedCount = newCount;
      if (config.enableSearchCache) {
        searchCache.set(signature, evaluatedCandidates);
      }
    }

    const searchDecision: SearchPolicyDecision = {
      executed: executeSearch,
      cacheHit: isCacheHit && hasMeaningfulConstraintChange,
      wasted: wastedSearch,
      reason: searchReason,
      informationGain: Math.round(reductionRatio * 1000) / 1000,
      latencyMs: executeSearch || isCacheHit ? searchLatencyMs : 0,
      querySignature: signature,
      candidateCountBefore: prevCandidateCount,
      candidateCountAfter: newCount,
      budgetUsed: searchesUsed,
      budgetMax: config.maxSearchesPerRequest
    };

    const eliminatedPct = Math.round(((totalCatalogueCount - newCount) / totalCatalogueCount) * 1000) / 10;

    if (newCount !== prevCandidateCount || rebuilt) {
      elapsedSimMs += 15;
      cumulativeEvents.push({
        id: `evt-cand-${i}`,
        timestampMs: elapsedSimMs,
        tokenIndex: i,
        category: 'CANDIDATE',
        title: rebuilt ? 'CANDIDATE SPACE REBUILT' : 'CANDIDATE SET UPDATED',
        description: `${prevCandidateCount} → ${newCount} matching products (${eliminatedPct}% eliminated)`,
        severity: rebuilt ? 'warning' : 'info'
      });
    }

    elapsedSimMs += 12;
    cumulativeEvents.push({
      id: `evt-search-${i}`,
      timestampMs: elapsedSimMs,
      tokenIndex: i,
      category: 'SEARCH',
      title: executeSearch
        ? 'SEARCH EXECUTED'
        : searchDecision.cacheHit
          ? 'SEARCH CACHE HIT'
          : 'SEARCH SKIPPED',
      description: searchReason,
      latencyMs: searchDecision.latencyMs > 0 ? searchDecision.latencyMs : undefined,
      severity: executeSearch ? 'cyan' : 'info'
    });

    candidateHistory.push({
      tokenIndex: i,
      token: currentToken,
      count: newCount,
      rebuilt,
      eliminatedPct
    });

    // Stability & Correction Lockout Tracking
    const currentTopId = evaluatedCandidates[0]?.product.id ?? null;
    if (parsed.correctionDetected) {
      lockoutRemaining = config.correctionLockoutTokens;
      stabilityStreak = 0;
      committedAlready = false;
      committedProduct = null;
    } else {
      if (lockoutRemaining > 0) {
        lockoutRemaining--;
      }
      if (currentTopId && currentTopId === lastTopProductId) {
        stabilityStreak++;
      } else {
        stabilityStreak = 1;
      }
    }
    lastTopProductId = currentTopId;

    // Compute calibrated confidence, uncertainty & risk
    const confirmedSlots = (Object.keys(parsed.slots) as SlotKey[]).filter(
      (k) => parsed.slots[k].value !== null && parsed.slots[k].source === 'user-confirmed' && k !== 'other'
    );
    const hasCategory = parsed.slots.category.value !== null && parsed.slots.category.source === 'user-confirmed';
    const hasInferredOnlyBrand =
      parsed.slots.brand.value !== null && parsed.slots.brand.source === 'inferred';

    const topScore = evaluatedCandidates[0]?.score ?? 0;
    const secondScore = evaluatedCandidates[1]?.score ?? 0;
    const topMargin = newCount === 1 ? 0.35 : Math.max(0, topScore - secondScore);

    let confidence = 0.15;
    if (newCount === 0) {
      confidence = 0.08;
    } else {
      const slotFactor = Math.min(0.45, confirmedSlots.length * 0.125);
      const narrowingFactor =
        newCount === 1 ? 0.42 : newCount === 2 ? 0.28 : newCount <= 4 ? 0.18 : 0.06;
      const marginFactor = Math.min(0.14, topMargin * 0.6);
      const ambiguityPenalty = parsed.isAmbiguous || hasInferredOnlyBrand ? 0.24 : 0;
      const lockoutPenalty = lockoutRemaining > 0 ? 0.18 : 0;
      confidence = Math.max(
        0.05,
        Math.min(0.98, slotFactor + narrowingFactor + marginFactor - ambiguityPenalty - lockoutPenalty)
      );
    }
    confidence = Math.round(confidence * 1000) / 1000;
    const uncertainty = Math.round((1 - confidence) * 1000) / 1000;
    const riskScore = Math.round(
      Math.min(1, (newCount > 3 ? 0.35 : newCount > 1 ? 0.18 : 0.04) + (lockoutRemaining > 0 ? 0.35 : 0) + (parsed.isAmbiguous ? 0.3 : 0)) * 1000
    ) / 1000;

    // SafeCommitGuard verification (re-verifies any existing commitment on EVERY token so late constraints cannot leave a stale commit active)
    const isFinalToken = i === tokens.length - 1;
    const candidateIds = new Set(evaluatedCandidates.map((c) => c.product.id));
    if (committedAlready && committedProduct) {
      const stillValid = verifyProductAgainstConstraints(committedProduct, parsed.slots, candidateIds);
      if (!stillValid.valid || parsed.isAmbiguous || hasInferredOnlyBrand) {
        // Late constraint or ambiguity invalidated the prior commitment!
        committedAlready = false;
        committedProduct = null;
        stabilityStreak = 0;
      }
    }

    const guardOutcome = evaluateSafeCommitGuard({
      candidate: evaluatedCandidates[0]?.product ?? null,
      candidates: evaluatedCandidates,
      slots: parsed.slots,
      config,
      confidence,
      topMargin,
      lockoutRemaining,
      stabilityStreak,
      isAmbiguous: parsed.isAmbiguous,
      hasInferredOnlyBrand,
      isFinalToken,
      correctionPending: parsed.correctionDetected
    });
    const guardChecks = guardOutcome.guardChecks;
    const commitEligible = guardOutcome.allowed;

    let decision: DecisionAction = 'WAIT';
    let decisionReason = 'More shopper intent is required to make a safe decision.';
    let whyExplanation = 'Waiting for additional constraints before authorizing product commitment.';

    if (committedAlready && !parsed.correctionDetected && committedProduct) {
      decision = 'COMMIT';
      decisionReason = 'Committed earlier in the stream; subsequent tokens remained consistent.';
      whyExplanation = `Commitment to ${committedProduct.name} remains verified against all active constraints.`;
    } else if (commitEligible && evaluatedCandidates.length > 0) {
      decision = 'COMMIT';
      committedAlready = true;
      committedProduct = evaluatedCandidates[0].product;
      decisionReason =
        newCount === 1
          ? 'Unique eligible candidate isolated and verified against all safety guardrails.'
          : 'Top candidate cleared confidence and isolation thresholds under the active decision policy.';
      whyExplanation =
        newCount === 1
          ? `Only one eligible product (${committedProduct.name}) satisfies all ${confirmedSlots.length} confirmed constraints with ${(confidence * 100).toFixed(1)}% confidence.`
          : `${committedProduct.name} leads ${newCount} remaining candidates with ${(confidence * 100).toFixed(1)}% calibrated confidence and clear ranking margin.`;
    } else if (executeSearch) {
      decision = 'SEARCH';
      decisionReason = 'A search was executed to narrow the candidate space based on new intent.';
      whyExplanation = parsed.correctionDetected
        ? `Correction detected (${parsed.correctionDetail}). Previous decision stability was reset and the candidate set was rebuilt to ${newCount} items.`
        : `New ${parsed.changedSlots.join(' & ')} constraint reduced the search space to ${newCount} matching products. Commit guardrails still require higher certainty.`;
    } else {
      decision = 'WAIT';
      if (parsed.correctionDetected) {
        decisionReason = 'Correction detected. Waiting through safety lockout window.';
        whyExplanation = `${parsed.correctionDetail}. Previous decision stability was reset; holding for ${lockoutRemaining} more token(s) to prevent premature commit.`;
      } else if (newCount === 0) {
        decisionReason = 'Zero matching catalogue products under current constraints.';
        whyExplanation = 'Active constraints conflict with available inventory. Waiting for shopper revision or relaxation.';
      } else if (parsed.isAmbiguous || hasInferredOnlyBrand) {
        decisionReason = 'Ambiguous or inferred-only intent detected.';
        whyExplanation = hasInferredOnlyBrand
          ? 'Brand similarity cue ("like ...") is inferred rather than user-confirmed. Waiting avoids an unsafe assumption.'
          : 'The request contains open-ended wording without decisive product constraints. Waiting avoids a premature commitment.';
      } else if (!hasCategory) {
        decisionReason = 'Product category is not yet confirmed.';
        whyExplanation = 'The category is still ambiguous. Waiting avoids locking onto the wrong department.';
      } else if (lockoutRemaining > 0) {
        decisionReason = `Post-correction safety lockout active (${lockoutRemaining} token remaining).`;
        whyExplanation = 'A recent correction reset commit eligibility. Holding briefly to verify shopper intent has stabilized.';
      } else {
        decisionReason = `${newCount} candidates remain eligible; confidence (${(confidence * 100).toFixed(0)}%) below commit floor.`;
        whyExplanation =
          newCount === 1
            ? 'A unique candidate exists, but the stability window or confidence guard has not yet approved execution.'
            : `${newCount} products still satisfy all confirmed constraints. Waiting for a budget, brand, or size cue to isolate the right item.`;
      }
    }

    decisionTrail.push(decision);
    elapsedSimMs += 10;
    cumulativeEvents.push({
      id: `evt-dec-${i}`,
      timestampMs: elapsedSimMs,
      tokenIndex: i,
      category: 'DECISION',
      title: `DECISION POLICY — ${decision}`,
      description: decisionReason,
      severity: decision === 'COMMIT' ? 'success' : decision === 'SEARCH' ? 'cyan' : 'warning'
    });

    const activeFlowStage: StreamStepResult['activeFlowStage'] =
      decision === 'COMMIT'
        ? 'decision'
        : executeSearch
          ? 'search'
          : newCount !== prevCandidateCount
            ? 'candidates'
            : parsed.changedSlots.length > 0
              ? 'intent'
              : 'stream';

    steps.push({
      tokenIndex: i,
      totalTokens: tokens.length,
      token: currentToken,
      receivedTokens: [...stepTokens],
      slots: parsed.slots,
      correctionDetected: parsed.correctionDetected,
      correctionDetail: parsed.correctionDetail,
      candidateSpaceRebuilt: rebuilt,
      candidateCount: newCount,
      previousCandidateCount: prevCandidateCount,
      totalCatalogueCount,
      eliminatedPct,
      candidates: evaluatedCandidates,
      candidateHistory: [...candidateHistory],
      searchDecision,
      decision,
      decisionTrail: [...decisionTrail],
      decisionReason,
      whyExplanation,
      confidence,
      uncertainty,
      riskScore,
      commitEligible,
      committedProduct: decision === 'COMMIT' ? committedProduct : null,
      lockoutRemaining,
      stabilityStreak,
      guardChecks,
      safetyBlockedReason: decision === 'COMMIT' ? null : guardOutcome.blockedReason,
      unknownTokens: parsed.unknownTokens,
      activeFlowStage,
      parseLatencyMs: parsed.parseLatencyMs,
      events: [...cumulativeEvents]
    });

    prevSlots = parsed.slots;
    prevCandidateCount = newCount;
  }

  return steps;
}

/**
 * Isolated stateful shopping session for incremental one-token-at-a-time processing
 * via backend API or programmatic competition harness.
 */
export class AgentSession {
  public readonly sessionId: string;
  public readonly createdAt: string;
  private tokens: string[] = [];
  private steps: StreamStepResult[] = [];
  private config: AgentConfig;
  private catalogue: ProductItem[];
  private version = 0;

  constructor(
    sessionId: string,
    config: AgentConfig = DEFAULT_AGENT_CONFIG,
    catalogue: ProductItem[] = CATALOGUE_PRODUCTS
  ) {
    this.sessionId = sessionId;
    this.createdAt = new Date().toISOString();
    this.config = { ...config };
    this.catalogue = catalogue;
  }

  public updateConfig(nextConfig: AgentConfig): void {
    this.config = { ...nextConfig };
    if (this.tokens.length > 0) {
      this.steps = simulateFullStream(this.tokens.join(' '), this.config, this.catalogue);
      this.version++;
    }
  }

  public processToken(rawToken: string): StreamStepResult {
    const cleaned = tokenizePrompt(rawToken);
    if (cleaned.length === 0) {
      throw new Error('Token must contain at least one non-whitespace character.');
    }
    this.tokens.push(...cleaned);
    this.steps = simulateFullStream(this.tokens.join(' '), this.config, this.catalogue);
    this.version++;
    return this.steps[this.steps.length - 1];
  }

  public loadPrompt(prompt: string): StreamStepResult[] {
    this.tokens = tokenizePrompt(prompt);
    this.steps = this.tokens.length > 0 ? simulateFullStream(prompt, this.config, this.catalogue) : [];
    this.version++;
    return this.steps;
  }

  public reset(): void {
    this.tokens = [];
    this.steps = [];
    this.version++;
  }

  public getState() {
    const latestStep = this.steps.length > 0 ? this.steps[this.steps.length - 1] : null;
    return {
      sessionId: this.sessionId,
      createdAt: this.createdAt,
      version: this.version,
      tokens: [...this.tokens],
      stepCount: this.steps.length,
      latestStep,
      steps: this.steps
    };
  }
}

/**
 * Competition Starter-Kit Baseline Agent:
 * - Naive token-by-token search on every content token (no information-gain gating or cache)
 * - No typo tolerance or Hinglish normalization
 * - No correction lockout (commits immediately on first <= 2 candidates, causing premature wrong commits when corrections arrive later, OR waits until final token without early anticipation)
 */
export interface BaselineRunOutput {
  commitTokenIndex: number | null;
  committedProduct: ProductItem | null;
  searches: number;
  wastedSearches: number;
  latencyMs: number;
}

export function runBaselineOnStream(
  prompt: string,
  catalogue: ProductItem[] = CATALOGUE_PRODUCTS
): BaselineRunOutput {
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const tokens = tokenizePrompt(prompt);
  const baselineConfig: AgentConfig = {
    ...DEFAULT_AGENT_CONFIG,
    id: 'cfg-baseline',
    name: 'Competition Starter Baseline',
    typoTolerance: false,
    hinglishNormalization: false,
    strictNegation: false,
    correctionLockoutTokens: 0,
    minStabilityTokens: 0,
    enableSearchCache: false,
    searchInfoGainThreshold: 0,
    maxSearchesPerRequest: 99
  };

  let searches = 0;
  let wastedSearches = 0;
  let lastCount = catalogue.length;
  let commitTokenIndex: number | null = null;
  let committedProduct: ProductItem | null = null;

  for (let i = 0; i < tokens.length; i++) {
    const sub = tokens.slice(0, i + 1);
    const parsed = parseIncrementalTokens(sub, baselineConfig);
    const hasAnySlot = (Object.keys(parsed.slots) as SlotKey[]).some((k) => parsed.slots[k].value !== null);

    if (hasAnySlot) {
      searches++;
      const cands = evaluateCatalogueCandidates(parsed.slots, catalogue);
      if (cands.length === lastCount) {
        wastedSearches++;
      }
      lastCount = cands.length;

      // Baseline commits aggressively without correction lockout if <=1 candidate mid-stream,
      // otherwise waits until final token (no early anticipation on clear 2-item margins)
      if (commitTokenIndex === null) {
        if (cands.length === 1 && parsed.slots.category.value && i >= 4) {
          commitTokenIndex = i;
          committedProduct = cands[0].product;
        } else if (i === tokens.length - 1 && cands.length > 0 && parsed.slots.category.value) {
          commitTokenIndex = i;
          committedProduct = cands[0].product;
        }
      }
    }
  }

  const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    commitTokenIndex,
    committedProduct,
    searches,
    wastedSearches,
    latencyMs: Math.max(0.4, Math.round((end - start) * 100) / 100)
  };
}
