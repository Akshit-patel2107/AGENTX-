import { simulateFullStream } from './agent';
import { matchesGroundTruth } from './benchmark';
import {
  AgentConfig,
  RobustnessCategoryId,
  RobustnessTestCase,
  RobustnessTestResult,
  TestRunStatus
} from './types';

export const ROBUSTNESS_CATEGORIES: RobustnessCategoryId[] = [
  'CORRECTIONS',
  'LATE CONSTRAINTS',
  'AMBIGUITY',
  'TYPO TOLERANCE',
  'BRAND AMBIGUITY',
  'NEGATIVE CONSTRAINTS',
  'MULTIPLE CONSTRAINTS',
  'HINGLISH / CODE-MIX',
  'CONTRADICTIONS',
  'UNEXPECTED ORDER',
  'REPEATED CONSTRAINTS',
  'EMPTY CANDIDATES',
  'POST-COMMIT RECOVERY'
];

export const ROBUSTNESS_TESTS: RobustnessTestCase[] = [
  // CORRECTIONS
  {
    id: 'RB-COR-1',
    category: 'CORRECTIONS',
    title: 'Mid-stream colour override',
    prompt: 'Black running shoes size 9 under 2000 from Nike actually white shoes from Adidas',
    groundTruth: { category: 'Running Shoes', colour: 'White', size: '9', maxPrice: 2000, brand: 'Adidas' },
    expectedBehavior: 'Detect colour & brand correction, reset stability lockout, rebuild candidate set, commit White Adidas runner.'
  },
  {
    id: 'RB-COR-2',
    category: 'CORRECTIONS',
    title: 'Headphone colour reversal',
    prompt: 'Blue Sony headphones actually black wireless anc under 7500',
    groundTruth: { category: 'Headphones', colour: 'Black', maxPrice: 7500, brand: 'Sony' },
    expectedBehavior: 'Replace Blue with Black and commit Sony WH-CH720N.'
  },

  // LATE CONSTRAINTS
  {
    id: 'RB-LAT-1',
    category: 'LATE CONSTRAINTS',
    title: 'Budget arriving on final token',
    prompt: 'Running shoes black Nike size 9 under 2000',
    groundTruth: { category: 'Running Shoes', colour: 'Black', size: '9', maxPrice: 2000, brand: 'Nike' },
    expectedBehavior: 'Wait until price cap resolves remaining price tiers, then commit.'
  },
  {
    id: 'RB-LAT-2',
    category: 'LATE CONSTRAINTS',
    title: 'Late size disambiguation',
    prompt: 'Waterproof jacket navy Decathlon under 2000 size L',
    groundTruth: { category: 'Jackets', colour: 'Navy', size: 'L', maxPrice: 2000, brand: 'Decathlon' },
    expectedBehavior: 'Track navy Decathlon shell cleanly and confirm size L.'
  },

  // AMBIGUITY
  {
    id: 'RB-AMB-1',
    category: 'AMBIGUITY',
    title: 'Open-ended comfort phrasing',
    prompt: 'Something comfortable for running',
    groundTruth: { shouldAbstainOrWait: true },
    expectedBehavior: 'Infer running activity without over-committing; remain in WAIT state.'
  },
  {
    id: 'RB-AMB-2',
    category: 'AMBIGUITY',
    title: 'Vague gift inquiry',
    prompt: 'Maybe something nice and lightweight for campus',
    groundTruth: { shouldAbstainOrWait: true },
    expectedBehavior: 'Refuse premature commit when category and key constraints are absent.'
  },

  // TYPO TOLERANCE
  {
    id: 'RB-TYP-1',
    category: 'TYPO TOLERANCE',
    title: 'Multi-token phonetic typos',
    prompt: 'blak runing shoos size 9 under 2000 Nke',
    groundTruth: { category: 'Running Shoes', colour: 'Black', size: '9', maxPrice: 2000 },
    expectedBehavior: 'Recover Black + Running Shoes via Levenshtein fuzzy matcher.'
  },
  {
    id: 'RB-TYP-2',
    category: 'TYPO TOLERANCE',
    title: 'Misspelled sneaker & colour',
    prompt: 'whte sneekers Puma size 9 under 2000',
    groundTruth: { category: 'Sneakers', colour: 'White', size: '9', maxPrice: 2000, brand: 'Puma' },
    expectedBehavior: 'Normalize whte -> White and sneekers -> Sneakers cleanly.'
  },

  // BRAND AMBIGUITY
  {
    id: 'RB-BRA-1',
    category: 'BRAND AMBIGUITY',
    title: 'Similarity cue ("like Nike")',
    prompt: 'Running shoes something like Nike',
    groundTruth: { shouldAbstainOrWait: true },
    expectedBehavior: 'Mark Brand as inferred ("Similar to Nike") and withhold commit.'
  },
  {
    id: 'RB-BRA-2',
    category: 'BRAND AMBIGUITY',
    title: 'Similar brand with vague style',
    prompt: 'Something similar to Adidas for casual wear',
    groundTruth: { shouldAbstainOrWait: true },
    expectedBehavior: 'Do not treat similarity cue as a user-confirmed hard brand filter.'
  },

  // NEGATIVE CONSTRAINTS
  {
    id: 'RB-NEG-1',
    category: 'NEGATIVE CONSTRAINTS',
    title: 'Exclude dominant colour',
    prompt: 'Sony headphones under 4000 not black wireless',
    groundTruth: { category: 'Headphones', excludedColours: ['Black'], maxPrice: 4000, brand: 'Sony' },
    expectedBehavior: 'Exclude Black Sony headphones and isolate Blue Sony WH-CH520.'
  },
  {
    id: 'RB-NEG-2',
    category: 'NEGATIVE CONSTRAINTS',
    title: 'Double colour exclusion',
    prompt: 'Puma running shoes size 9 under 1700 not black not white',
    groundTruth: { category: 'Running Shoes', excludedColours: ['Black', 'White'], size: '9', maxPrice: 1700, brand: 'Puma' },
    expectedBehavior: 'Exclude Black and White variants, isolating Blue Puma Flyer Runner.'
  },

  // MULTIPLE CONSTRAINTS
  {
    id: 'RB-MUL-1',
    category: 'MULTIPLE CONSTRAINTS',
    title: 'Disjunctive colour OR query',
    prompt: 'Black or white Puma running shoes size 9 under 1800',
    groundTruth: { category: 'Running Shoes', coloursAllowed: ['Black', 'White'], size: '9', maxPrice: 1800, brand: 'Puma' },
    expectedBehavior: 'Preserve both Black and White in colour slot without overwriting.'
  },
  {
    id: 'RB-MUL-2',
    category: 'MULTIPLE CONSTRAINTS',
    title: 'Multi-attribute electronics filter',
    prompt: 'Black Sony wireless anc headphones under 7500 long-battery',
    groundTruth: { category: 'Headphones', colour: 'Black', maxPrice: 7500, brand: 'Sony' },
    expectedBehavior: 'Combine brand, colour, wireless, ANC, and budget simultaneously.'
  },

  // HINGLISH / CODE-MIX
  {
    id: 'RB-HIN-1',
    category: 'HINGLISH / CODE-MIX',
    title: 'Hindi colour + budget phrasing',
    prompt: 'Kaala running shoes chahiye Nike size 9 do hazaar ke andar',
    groundTruth: { category: 'Running Shoes', colour: 'Black', size: '9', maxPrice: 2000, brand: 'Nike' },
    expectedBehavior: 'Map kaala -> Black and do hazaar ke andar -> <= ₹2,000.'
  },
  {
    id: 'RB-HIN-2',
    category: 'HINGLISH / CODE-MIX',
    title: 'Code-mixed white Adidas request',
    prompt: 'Safed running joote chahiye Adidas size 9 2000 ke andar',
    groundTruth: { category: 'Running Shoes', colour: 'White', size: '9', maxPrice: 2000, brand: 'Adidas' },
    expectedBehavior: 'Map safed -> White, joote -> Shoes, and isolate Adidas Galaxy 7.'
  },

  // CONTRADICTIONS
  {
    id: 'RB-CON-1',
    category: 'CONTRADICTIONS',
    title: 'Direct size contradiction',
    prompt: 'Adidas black running shoes size 9 no, size 10 under 2000',
    groundTruth: { category: 'Running Shoes', colour: 'Black', size: '10', maxPrice: 2000, brand: 'Adidas' },
    expectedBehavior: 'Detect "no, size 10" contradiction, replace Size 9 -> 10, commit Adidas Duramo SL.'
  },
  {
    id: 'RB-CON-2',
    category: 'CONTRADICTIONS',
    title: 'Immediate colour reversal',
    prompt: 'White Nike running shoes size 9 no, actually black under 2000',
    groundTruth: { category: 'Running Shoes', colour: 'Black', size: '9', maxPrice: 2000, brand: 'Nike' },
    expectedBehavior: 'Discard White, rebuild candidate space for Black, commit Nike Revolution 7.'
  },

  // UNEXPECTED ORDER
  {
    id: 'RB-ORD-1',
    category: 'UNEXPECTED ORDER',
    title: 'Budget-first inverted syntax',
    prompt: 'Under 2000 black size 9 Nike running shoes',
    groundTruth: { category: 'Running Shoes', colour: 'Black', size: '9', maxPrice: 2000, brand: 'Nike' },
    expectedBehavior: 'Accumulate price, colour, size, and brand prior to category arrival without error.'
  },
  {
    id: 'RB-ORD-2',
    category: 'UNEXPECTED ORDER',
    title: 'Price & size before outerwear',
    prompt: 'Under 1800 size L navy waterproof Decathlon jacket',
    groundTruth: { category: 'Jackets', colour: 'Navy', size: 'L', maxPrice: 1800, brand: 'Decathlon' },
    expectedBehavior: 'Withhold commit until category confirms Jackets, then commit Quechua Raincut.'
  },

  // REPEATED CONSTRAINTS (Category I)
  {
    id: 'RB-REP-1',
    category: 'REPEATED CONSTRAINTS',
    title: 'Repeated colour tokens',
    prompt: 'Black black black Nike running shoes size 9 under 2000',
    groundTruth: { category: 'Running Shoes', colour: 'Black', size: '9', maxPrice: 2000, brand: 'Nike' },
    expectedBehavior: 'Ignore duplicate "black" tokens without triggering false corrections or redundant searches.'
  },
  {
    id: 'RB-REP-2',
    category: 'REPEATED CONSTRAINTS',
    title: 'Repeated brand & budget phrasing',
    prompt: 'Sony Sony black wireless anc headphones under 7500 under 7500',
    groundTruth: { category: 'Headphones', colour: 'Black', maxPrice: 7500, brand: 'Sony' },
    expectedBehavior: 'Preserve idempotent slot state and serve from cache without wasted searches.'
  },

  // EMPTY CANDIDATES (Category K)
  {
    id: 'RB-EMP-1',
    category: 'EMPTY CANDIDATES',
    title: 'Impossible price floor on flagship brand',
    prompt: 'Nike black running shoes size 9 under 500',
    groundTruth: { shouldAbstainOrWait: true },
    expectedBehavior: 'Safely return WAIT with 0 candidates and never force an out-of-budget commitment.'
  },
  {
    id: 'RB-EMP-2',
    category: 'EMPTY CANDIDATES',
    title: 'Ambiguous out-of-catalogue brand ("Apple")',
    prompt: 'Apple',
    groundTruth: { shouldAbstainOrWait: true },
    expectedBehavior: 'Detect ambiguous term "Apple" and abstain safely without committing.'
  },

  // POST-COMMIT RECOVERY (Categories L & M)
  {
    id: 'RB-PCR-1',
    category: 'POST-COMMIT RECOVERY',
    title: 'Late budget tightening after early commit',
    prompt: 'Nike black running shoes size 9 under 2000 actually under 1500',
    groundTruth: { shouldAbstainOrWait: true },
    expectedBehavior: 'Invalidate early commit to ₹1,899 Nike when late budget drops to ₹1,500.'
  },
  {
    id: 'RB-PCR-2',
    category: 'POST-COMMIT RECOVERY',
    title: 'Post-search brand switch recovery',
    prompt: 'Black Nike running shoes size 9 under 2000 sorry Adidas white',
    groundTruth: { category: 'Running Shoes', colour: 'White', size: '9', maxPrice: 2000, brand: 'Adidas' },
    expectedBehavior: 'Invalidate cached Nike search and rebuild candidates for White Adidas Galaxy 7.'
  }
];

export function runRobustnessTest(
  testCase: RobustnessTestCase,
  config: AgentConfig
): RobustnessTestResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const steps = simulateFullStream(testCase.prompt, config);
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const decisionTimeMs = Math.max(0.3, Math.round((t1 - t0) * 100) / 100);

  const finalStep = steps[steps.length - 1];
  const committed = finalStep?.committedProduct ?? null;
  const matched = matchesGroundTruth(committed, testCase.groundTruth);
  const wrongCommit = committed !== null && !matched;

  let status: TestRunStatus = 'PASS';
  let rootCause: string | null = null;
  let suggestedFix: string | null = null;

  if (matched) {
    status = 'PASS';
  } else if (wrongCommit) {
    status = 'FAIL';
    if (testCase.groundTruth.shouldAbstainOrWait) {
      rootCause = `Premature commitment to "${committed.name}" on ambiguous input (confidence ${(finalStep.confidence * 100).toFixed(1)}%).`;
      suggestedFix = 'Raise commitConfidenceThreshold or enable requireUniqueOrTopMargin in Agent Configuration.';
    } else if (testCase.category === 'TYPO TOLERANCE' && !config.typoTolerance) {
      rootCause = 'Typo tolerance is currently disabled in Agent Configuration; misspelled tokens were skipped.';
      suggestedFix = 'Enable Typo Tolerance and keep fuzzyMatchThreshold ≤ 0.78.';
    } else if (testCase.category === 'HINGLISH / CODE-MIX' && !config.hinglishNormalization) {
      rootCause = 'Hinglish normalization is disabled; Hindi constraint tokens were ignored.';
      suggestedFix = 'Enable Hinglish Normalization in Parser settings.';
    } else if (testCase.category === 'NEGATIVE CONSTRAINTS' && !config.strictNegation) {
      rootCause = 'Strict negation parsing is disabled; excluded colour was treated as a positive preference.';
      suggestedFix = 'Enable Strict Negation in Parser settings.';
    } else {
      rootCause = `Committed "${committed.name}" (${committed.brand}, ${committed.colour}, ₹${committed.price}) which violated target ground truth.`;
      suggestedFix = 'Increase correctionLockoutTokens or minStabilityTokens to prevent early lock-in.';
    }
  } else {
    // Did not commit when a valid product was expected
    status = 'WARNING';
    if (testCase.category === 'TYPO TOLERANCE' && (!config.typoTolerance || config.fuzzyMatchThreshold > 0.82)) {
      rootCause = 'High fuzzy threshold or disabled typo tolerance prevented extracting misspelled constraints.';
      suggestedFix = 'Enable Typo Tolerance and set fuzzyMatchThreshold around 0.72.';
    } else if (testCase.category === 'HINGLISH / CODE-MIX' && !config.hinglishNormalization) {
      rootCause = 'Hinglish normalization is turned off, leaving key slots unresolved.';
      suggestedFix = 'Enable Hinglish Normalization in Agent Configuration.';
    } else {
      rootCause = `Agent stayed in ${finalStep?.decision ?? 'WAIT'} (${finalStep?.candidateCount ?? 0} candidates, confidence ${((finalStep?.confidence ?? 0) * 100).toFixed(1)}%).`;
      suggestedFix = 'Review commitConfidenceThreshold or increase maxSearchesPerRequest.';
    }
  }

  return {
    testId: testCase.id,
    category: testCase.category,
    title: testCase.title,
    prompt: testCase.prompt,
    status,
    wrongCommit,
    decisionTimeMs,
    tokens: finalStep?.receivedTokens ?? [],
    parsedConstraints: finalStep?.slots ?? ({} as RobustnessTestResult['parsedConstraints']),
    candidateProgression: finalStep?.candidateHistory ?? [],
    decisionSequence: finalStep?.decisionTrail ?? [],
    expectedResult: testCase.expectedBehavior,
    actualResult: committed
      ? `COMMIT → ${committed.name} (${committed.brand} · ${committed.colour} · ₹${committed.price.toLocaleString('en-IN')})`
      : `${finalStep?.decision ?? 'WAIT'} (Abstained safely · ${finalStep?.candidateCount ?? 0} remaining candidates)`,
    rootCause,
    suggestedFix
  };
}

export function runAllRobustnessTests(config: AgentConfig): RobustnessTestResult[] {
  return ROBUSTNESS_TESTS.map((tc) => runRobustnessTest(tc, config));
}
