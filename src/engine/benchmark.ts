import { runBaselineOnStream, simulateFullStream } from './agent';
import {
  AgentConfig,
  AggregateMetrics,
  BenchmarkCase,
  BenchmarkRunResult,
  GroundTruthTarget,
  ProductItem,
  SingleCaseEvaluation
} from './types';

export const BENCHMARK_CASES: BenchmarkCase[] = [
  // Standard suite (16 cases)
  {
    id: 'BM-01',
    suite: 'standard',
    category: 'Running Shoes',
    prompt: 'I need black running shoes size nine under two thousand from Nike',
    groundTruth: { category: 'Running Shoes', colour: 'Black', size: '9', maxPrice: 2000, brand: 'Nike' }
  },
  {
    id: 'BM-02',
    suite: 'standard',
    category: 'Running Shoes',
    prompt: 'White Adidas running shoes size 9 under 2000 for daily jogging',
    groundTruth: { category: 'Running Shoes', colour: 'White', size: '9', maxPrice: 2000, brand: 'Adidas' }
  },
  {
    id: 'BM-03',
    suite: 'standard',
    category: 'Running Shoes',
    prompt: 'Blue Nike running shoes size 9 under 5000 with responsive cushioning',
    groundTruth: { category: 'Running Shoes', colour: 'Blue', size: '9', maxPrice: 5000, brand: 'Nike' }
  },
  {
    id: 'BM-04',
    suite: 'standard',
    category: 'Running Shoes',
    prompt: 'Red Decathlon running shoes size 8 under 1600 lightweight',
    groundTruth: { category: 'Running Shoes', colour: 'Red', size: '8', maxPrice: 1600, brand: 'Decathlon' }
  },
  {
    id: 'BM-05',
    suite: 'standard',
    category: 'Running Shoes',
    prompt: 'Grey Asics running shoes size 9 under 3000 with stability',
    groundTruth: { category: 'Running Shoes', colour: 'Grey', size: '9', maxPrice: 3000, brand: 'Asics' }
  },
  {
    id: 'BM-06',
    suite: 'standard',
    category: 'Sneakers',
    prompt: 'White Puma sneakers size 9 under 2000 minimal style',
    groundTruth: { category: 'Sneakers', colour: 'White', size: '9', maxPrice: 2000, brand: 'Puma' }
  },
  {
    id: 'BM-07',
    suite: 'standard',
    category: 'Sneakers',
    prompt: 'Black Adidas sneakers size 8 under 2500 for daily wear',
    groundTruth: { category: 'Sneakers', colour: 'Black', size: '8', maxPrice: 2500, brand: 'Adidas' }
  },
  {
    id: 'BM-08',
    suite: 'standard',
    category: 'Sneakers',
    prompt: 'Beige Zara sneakers size 9 under 3500 clean minimal look',
    groundTruth: { category: 'Sneakers', colour: 'Beige', size: '9', maxPrice: 3500, brand: 'Zara' }
  },
  {
    id: 'BM-09',
    suite: 'standard',
    category: 'Jackets',
    prompt: 'Navy waterproof Decathlon jacket size L under 2000 for monsoon travel',
    groundTruth: { category: 'Jackets', colour: 'Navy', size: 'L', maxPrice: 2000, brand: 'Decathlon' }
  },
  {
    id: 'BM-10',
    suite: 'standard',
    category: 'Jackets',
    prompt: 'Black Nike waterproof jacket size M under 4000 for running',
    groundTruth: { category: 'Jackets', colour: 'Black', size: 'M', maxPrice: 4000, brand: 'Nike' }
  },
  {
    id: 'BM-11',
    suite: 'standard',
    category: 'Jackets',
    prompt: 'Green Woodland winter jacket size L under 5500 warm',
    groundTruth: { category: 'Jackets', colour: 'Green', size: 'L', maxPrice: 5500, brand: 'Woodland' }
  },
  {
    id: 'BM-12',
    suite: 'standard',
    category: 'Headphones',
    prompt: 'Sony black wireless anc headphones under 7500 with long battery',
    groundTruth: { category: 'Headphones', colour: 'Black', maxPrice: 7500, brand: 'Sony' }
  },
  {
    id: 'BM-13',
    suite: 'standard',
    category: 'Headphones',
    prompt: 'White Noise wireless headphones under 1600 lightweight',
    groundTruth: { category: 'Headphones', colour: 'White', maxPrice: 1600, brand: 'Noise' }
  },
  {
    id: 'BM-14',
    suite: 'standard',
    category: 'Backpacks',
    prompt: 'Black Wildcraft backpack 32L under 1800 waterproof laptop',
    groundTruth: { category: 'Backpacks', colour: 'Black', size: '32L', maxPrice: 1800, brand: 'Wildcraft' }
  },
  {
    id: 'BM-15',
    suite: 'standard',
    category: 'Smartwatches',
    prompt: 'Black Noise smartwatch amoled under 3000 waterproof',
    groundTruth: { category: 'Smartwatches', colour: 'Black', maxPrice: 3000, brand: 'Noise' }
  },
  {
    id: 'BM-16',
    suite: 'standard',
    category: 'Formal Shoes',
    prompt: 'Brown Woodland formal shoes size 9 under 3500 leather',
    groundTruth: { category: 'Formal Shoes', colour: 'Brown', size: '9', maxPrice: 3500, brand: 'Woodland' }
  },

  // Adversarial & Recovery suite (16 cases)
  {
    id: 'BM-17',
    suite: 'adversarial',
    category: 'Correction',
    prompt: 'Black running shoes size 9 under 2000 from Nike actually white from Adidas',
    groundTruth: { category: 'Running Shoes', colour: 'White', size: '9', maxPrice: 2000, brand: 'Adidas' }
  },
  {
    id: 'BM-18',
    suite: 'adversarial',
    category: 'Correction',
    prompt: 'Black Puma sneakers size 9 instead white under 2000',
    groundTruth: { category: 'Sneakers', colour: 'White', size: '9', maxPrice: 2000, brand: 'Puma' }
  },
  {
    id: 'BM-19',
    suite: 'adversarial',
    category: 'Contradiction',
    prompt: 'Adidas black running shoes size 9 no, size 10 under 2000',
    groundTruth: { category: 'Running Shoes', colour: 'Black', size: '10', maxPrice: 2000, brand: 'Adidas' }
  },
  {
    id: 'BM-20',
    suite: 'adversarial',
    category: 'Late Constraint',
    prompt: 'Puma running shoes blue size 9 comfortable under 1700',
    groundTruth: { category: 'Running Shoes', colour: 'Blue', size: '9', maxPrice: 1700, brand: 'Puma' }
  },
  {
    id: 'BM-21',
    suite: 'adversarial',
    category: 'Typo Tolerance',
    prompt: 'blak runing shoos size 9 under 2000 Nke',
    groundTruth: { category: 'Running Shoes', colour: 'Black', size: '9', maxPrice: 2000 }
  },
  {
    id: 'BM-22',
    suite: 'adversarial',
    category: 'Typo Tolerance',
    prompt: 'whte sneekers Pma size 9 under 2000',
    groundTruth: { category: 'Sneakers', colour: 'White', size: '9', maxPrice: 2000 }
  },
  {
    id: 'BM-23',
    suite: 'adversarial',
    category: 'Hinglish',
    prompt: 'Kaala running shoes chahiye Nike size 9 do hazaar ke andar',
    groundTruth: { category: 'Running Shoes', colour: 'Black', size: '9', maxPrice: 2000, brand: 'Nike' }
  },
  {
    id: 'BM-24',
    suite: 'adversarial',
    category: 'Hinglish',
    prompt: 'Safed running joote chahiye Adidas size 9 2000 ke andar',
    groundTruth: { category: 'Running Shoes', colour: 'White', size: '9', maxPrice: 2000, brand: 'Adidas' }
  },
  {
    id: 'BM-25',
    suite: 'adversarial',
    category: 'Negative Constraint',
    prompt: 'Running shoes size 9 under 1700 Puma not black not white',
    groundTruth: { category: 'Running Shoes', excludedColours: ['Black', 'White'], size: '9', maxPrice: 1700, brand: 'Puma' }
  },
  {
    id: 'BM-26',
    suite: 'adversarial',
    category: 'Negative Constraint',
    prompt: 'Sony headphones under 4000 not black wireless',
    groundTruth: { category: 'Headphones', excludedColours: ['Black'], maxPrice: 4000, brand: 'Sony' }
  },
  {
    id: 'BM-27',
    suite: 'adversarial',
    category: 'Multiple Constraints',
    prompt: 'Black or white Puma running shoes size 9 under 1800',
    groundTruth: { category: 'Running Shoes', coloursAllowed: ['Black', 'White'], size: '9', maxPrice: 1800, brand: 'Puma' }
  },
  {
    id: 'BM-28',
    suite: 'adversarial',
    category: 'Unexpected Order',
    prompt: 'Under 2000 black size 9 Nike running shoes',
    groundTruth: { category: 'Running Shoes', colour: 'Black', size: '9', maxPrice: 2000, brand: 'Nike' }
  },
  {
    id: 'BM-29',
    suite: 'adversarial',
    category: 'Unexpected Order',
    prompt: 'Under 1800 navy size L waterproof Decathlon jacket',
    groundTruth: { category: 'Jackets', colour: 'Navy', size: 'L', maxPrice: 1800, brand: 'Decathlon' }
  },
  {
    id: 'BM-30',
    suite: 'adversarial',
    category: 'Ambiguity',
    prompt: 'Something comfortable for running maybe',
    groundTruth: { shouldAbstainOrWait: true }
  },
  {
    id: 'BM-31',
    suite: 'adversarial',
    category: 'Brand Ambiguity',
    prompt: 'Looking for running shoes something like Nike',
    groundTruth: { shouldAbstainOrWait: true }
  },
  {
    id: 'BM-32',
    suite: 'adversarial',
    category: 'Correction',
    prompt: 'Blue Sony headphones actually black wireless anc under 7500',
    groundTruth: { category: 'Headphones', colour: 'Black', maxPrice: 7500, brand: 'Sony' }
  }
];

export function matchesGroundTruth(product: ProductItem | null, truth: GroundTruthTarget): boolean {
  if (truth.shouldAbstainOrWait) {
    return product === null;
  }
  if (!product) return false;
  if (truth.category && product.category !== truth.category) return false;
  if (truth.excludedCategories && truth.excludedCategories.includes(product.category)) return false;
  if (truth.colour && product.colour !== truth.colour) return false;
  if (truth.coloursAllowed && !truth.coloursAllowed.includes(product.colour)) return false;
  if (truth.excludedColours && truth.excludedColours.includes(product.colour)) return false;
  if (truth.size && !product.sizes.includes(truth.size)) return false;
  if (truth.minPrice !== undefined && product.price < truth.minPrice) return false;
  if (truth.maxPrice !== undefined && product.price > truth.maxPrice) return false;
  if (truth.brand && product.brand !== truth.brand) return false;
  if (truth.excludedBrands && truth.excludedBrands.includes(product.brand)) return false;
  return true;
}

function aggregateCases(cases: SingleCaseEvaluation[], isAgentX: boolean): AggregateMetrics {
  const n = cases.length || 1;
  const correctCount = cases.filter((c) => (isAgentX ? c.agentxCorrect : c.baselineCorrect)).length;
  const wrongCommits = cases.filter((c) => (isAgentX ? c.agentxWrongCommit : c.baselineWrongCommit)).length;
  const earlyCommits = cases.filter((c) => {
    const tok = isAgentX ? c.agentxCommitToken : c.baselineCommitToken;
    return tok !== null && tok < c.totalTokens - 1;
  }).length;

  const meanEarliness =
    cases.reduce((acc, c) => acc + (isAgentX ? c.agentxEarlinessPct : c.baselineEarlinessPct), 0) / n;
  const totalSearches = cases.reduce((acc, c) => acc + (isAgentX ? c.agentxSearches : c.baselineSearches), 0);
  const totalWasted = cases.reduce(
    (acc, c) => acc + (isAgentX ? c.agentxWastedSearches : c.baselineWastedSearches),
    0
  );
  const totalCacheHits = isAgentX ? cases.reduce((acc, c) => acc + c.agentxCacheHits, 0) : 0;
  const avgLatency =
    cases.reduce((acc, c) => acc + (isAgentX ? c.agentxLatencyMs : c.baselineLatencyMs), 0) / n;

  const searchEfficiencyPct =
    totalSearches > 0 ? Math.max(0, Math.round(((totalSearches - totalWasted) / totalSearches) * 1000) / 10) : 100;
  const cacheHitRatePct =
    totalSearches + totalCacheHits > 0
      ? Math.round((totalCacheHits / (totalSearches + totalCacheHits)) * 1000) / 10
      : 0;

  return {
    accuracyPct: Math.round((correctCount / n) * 1000) / 10,
    earlyCommitRatePct: Math.round((earlyCommits / n) * 1000) / 10,
    meanEarlinessPct: Math.round(meanEarliness * 10) / 10,
    wrongCommits,
    searchesPerRequest: Math.round((totalSearches / n) * 100) / 100,
    wastedSearchesPerRequest: Math.round((totalWasted / n) * 100) / 100,
    searchEfficiencyPct,
    cacheHitRatePct,
    avgLatencyMs: Math.round(avgLatency * 100) / 100
  };
}

export function runBenchmarkEvaluation(
  config: AgentConfig,
  datasetName: 'full' | 'standard' | 'adversarial' = 'full'
): BenchmarkRunResult {
  const evalStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const subset =
    datasetName === 'full'
      ? BENCHMARK_CASES
      : BENCHMARK_CASES.filter((c) => c.suite === datasetName);

  const evaluations: SingleCaseEvaluation[] = subset.map((bc) => {
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const steps = simulateFullStream(bc.prompt, config);
    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const axLatency = Math.max(0.35, Math.round((t1 - t0) * 100) / 100);

    const finalStep = steps[steps.length - 1];
    // Find the effective commit point (reset if a later correction occurred)
    let axCommitToken: number | null = null;
    for (const s of steps) {
      if (s.correctionDetected) {
        axCommitToken = null;
      }
      if (s.decision === 'COMMIT' && axCommitToken === null) {
        axCommitToken = s.tokenIndex;
      }
    }
    const axCommitted = finalStep?.committedProduct ?? null;
    const axCorrect = matchesGroundTruth(axCommitted, bc.groundTruth);
    const axWrongCommit = axCommitted !== null && !axCorrect;

    const axSearches = steps.filter((s) => s.searchDecision.executed).length;
    const axWasted = steps.filter((s) => s.searchDecision.wasted).length;
    const axCacheHits = steps.filter((s) => s.searchDecision.cacheHit).length;
    const totalTokens = steps.length || 1;
    const axEarliness =
      axCommitToken !== null && axCorrect
        ? Math.round(((totalTokens - 1 - axCommitToken) / totalTokens) * 1000) / 10
        : 0;

    // Run real competition baseline
    const baseOut = runBaselineOnStream(bc.prompt);
    const baseCorrect = matchesGroundTruth(baseOut.committedProduct, bc.groundTruth);
    const baseWrongCommit = baseOut.committedProduct !== null && !baseCorrect;
    const baseEarliness =
      baseOut.commitTokenIndex !== null && baseCorrect
        ? Math.round(((totalTokens - 1 - baseOut.commitTokenIndex) / totalTokens) * 1000) / 10
        : 0;

    return {
      caseId: bc.id,
      suite: bc.suite,
      category: bc.category,
      prompt: bc.prompt,
      totalTokens,
      agentxCommitToken: axCommitToken,
      baselineCommitToken: baseOut.commitTokenIndex,
      agentxCorrect: axCorrect,
      baselineCorrect: baseCorrect,
      agentxWrongCommit: axWrongCommit,
      baselineWrongCommit: baseWrongCommit,
      agentxEarlinessPct: axEarliness,
      baselineEarlinessPct: baseEarliness,
      agentxSearches: axSearches,
      baselineSearches: baseOut.searches,
      agentxWastedSearches: axWasted,
      baselineWastedSearches: baseOut.wastedSearches,
      agentxCacheHits: axCacheHits,
      agentxLatencyMs: axLatency,
      baselineLatencyMs: baseOut.latencyMs,
      agentxCommittedName: axCommitted?.name ?? null,
      baselineCommittedName: baseOut.committedProduct?.name ?? null,
      agentxDecisionTrail: finalStep?.decisionTrail ?? [],
      agentxFinalReason: finalStep?.whyExplanation ?? ''
    };
  });

  const agentx = aggregateCases(evaluations, true);
  const baseline = aggregateCases(evaluations, false);

  const improvements: string[] = [];
  const accDiff = Math.round((agentx.accuracyPct - baseline.accuracyPct) * 10) / 10;
  improvements.push(
    `Accuracy changed by ${accDiff >= 0 ? '+' : ''}${accDiff} percentage points (${agentx.accuracyPct}% vs ${baseline.accuracyPct}% baseline).`
  );

  const wcDiff = agentx.wrongCommits - baseline.wrongCommits;
  improvements.push(
    `Wrong commits changed by ${wcDiff} (${agentx.wrongCommits} AgentX vs ${baseline.wrongCommits} baseline across ${evaluations.length} requests).`
  );

  const searchRedPct =
    baseline.searchesPerRequest > 0
      ? Math.round(((baseline.searchesPerRequest - agentx.searchesPerRequest) / baseline.searchesPerRequest) * 1000) / 10
      : 0;
  improvements.push(
    `Search calls per request changed by ${searchRedPct >= 0 ? '-' : '+'}${Math.abs(searchRedPct)}% (${agentx.searchesPerRequest} vs ${baseline.searchesPerRequest} baseline).`
  );

  const earlyDiff = Math.round((agentx.earlyCommitRatePct - baseline.earlyCommitRatePct) * 10) / 10;
  improvements.push(
    `AgentX committed safely prior to stream end in ${agentx.earlyCommitRatePct}% of requests (${earlyDiff >= 0 ? '+' : ''}${earlyDiff}pp vs baseline).`
  );

  const evalEnd = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    id: `EVAL-${Date.now().toString(36).toUpperCase().slice(-5)}`,
    timestamp: new Date().toISOString(),
    datasetName,
    datasetSize: evaluations.length,
    configSnapshot: { ...config },
    agentx,
    baseline,
    cases: evaluations,
    improvements,
    totalEvalDurationMs: Math.max(1, Math.round((evalEnd - evalStart) * 10) / 10)
  };
}

export interface BudgetExperimentPoint {
  maxBudget: number;
  accuracyPct: number;
  avgSearches: number;
  wastedSearches: number;
  earlyCommitRatePct: number;
}

export function runSearchBudgetSweep(baseConfig: AgentConfig): BudgetExperimentPoint[] {
  const budgets = [1, 2, 3, 4, 6];
  return budgets.map((b) => {
    const res = runBenchmarkEvaluation({ ...baseConfig, maxSearchesPerRequest: b }, 'full');
    return {
      maxBudget: b,
      accuracyPct: res.agentx.accuracyPct,
      avgSearches: res.agentx.searchesPerRequest,
      wastedSearches: res.agentx.wastedSearchesPerRequest,
      earlyCommitRatePct: res.agentx.earlyCommitRatePct
    };
  });
}
