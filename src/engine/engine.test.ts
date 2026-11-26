import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOGUE_PRODUCTS, analyzeCatalogueQuality } from './catalogue';
import { createEmptySlots, parseIncrementalTokens, tokenizePrompt } from './parser';
import {
  AgentSession,
  DEFAULT_AGENT_CONFIG,
  evaluateCatalogueCandidates,
  simulateFullStream
} from './agent';
import { evaluateSafeCommitGuard, verifyProductAgainstConstraints } from './safetyGuard';
import { runBenchmarkEvaluation, runSearchBudgetSweep } from './benchmark';
import { ROBUSTNESS_CATEGORIES, runAllRobustnessTests } from './robustness';

// 1. CATALOGUE & VALIDATION TESTS
test('catalogue loads with accurate quality diagnostics', () => {
  const report = analyzeCatalogueQuality(CATALOGUE_PRODUCTS);
  assert.ok(report.totalProducts >= 50);
  assert.equal(report.duplicateSkuCount, 0);
  assert.equal(report.invalidPriceCount, 0);
  assert.ok(report.missingFieldCount > 0, 'Should detect genuine missing size/tag metadata fields');
  assert.ok(report.uniqueBrands >= 10);
});

// 2. PARSER TESTS (Category, Color, Brand, Size, Budget, Negation, Synonyms, Typos, Hinglish, Ambiguity)
test('parser extracts category, colour, brand, size, price ranges, typos, Hinglish, negations, and ambiguity', () => {
  // Hinglish + written number budget
  const hinglish = parseIncrementalTokens(
    tokenizePrompt('Kaala running shoes chahiye Nike size 9 do hazaar ke under'),
    DEFAULT_AGENT_CONFIG
  );
  assert.equal(hinglish.slots.colour.value, 'Black');
  assert.equal(hinglish.slots.category.value, 'Running Shoes');
  assert.equal(hinglish.slots.brand.value, 'Nike');
  assert.equal(hinglish.slots.size.value, '9');
  assert.equal(hinglish.slots.budget.values[0], '2000');

  // Hinglish replacement ("black nahi white")
  const hiReplace = parseIncrementalTokens(
    tokenizePrompt('black nahi white running shoes'),
    DEFAULT_AGENT_CONFIG
  );
  assert.equal(hiReplace.slots.colour.value, 'White');
  assert.deepEqual(hiReplace.slots.colour.negatedValues, ['Black']);

  // Budget variations: under ₹2k, between 1000 and 3000, around 1500
  const kBudget = parseIncrementalTokens(tokenizePrompt('shoes under ₹2k'), DEFAULT_AGENT_CONFIG);
  assert.equal(kBudget.slots.budget.values[0], '2000');

  const rangeBudget = parseIncrementalTokens(
    tokenizePrompt('running shoes between 1000 and 3000'),
    DEFAULT_AGENT_CONFIG
  );
  assert.equal(rangeBudget.slots.budget.values[0], '1000..3000');
  assert.equal(rangeBudget.correctionDetected, false);

  const aroundBudget = parseIncrementalTokens(
    tokenizePrompt('running shoes budget around 1500'),
    DEFAULT_AGENT_CONFIG
  );
  assert.equal(aroundBudget.slots.budget.values[0], '1200..1800');

  // Typo tolerance
  const typo = parseIncrementalTokens(
    tokenizePrompt('blak runing shose size 9 under 2000'),
    DEFAULT_AGENT_CONFIG
  );
  assert.equal(typo.slots.colour.value, 'Black');
  assert.equal(typo.slots.category.value, 'Running Shoes');

  // Negation ("not red", "no Nike", "white shoes, but not running shoes")
  const neg = parseIncrementalTokens(
    tokenizePrompt('Sony headphones under 4000 not black no Nike'),
    DEFAULT_AGENT_CONFIG
  );
  assert.deepEqual(neg.slots.colour.negatedValues, ['Black']);
  assert.deepEqual(neg.slots.brand.negatedValues, ['Nike']);
  assert.equal(neg.slots.brand.values[0], 'Sony');

  const catNeg = parseIncrementalTokens(
    tokenizePrompt('White shoes, but not running shoes'),
    DEFAULT_AGENT_CONFIG
  );
  assert.ok(catNeg.slots.category.negatedValues.includes('Running Shoes'));

  // Context-sensitive corrections: "Black instead of white" keeps Black & excludes White
  const insteadOf = parseIncrementalTokens(
    tokenizePrompt('Black instead of white running shoes'),
    DEFAULT_AGENT_CONFIG
  );
  assert.deepEqual(insteadOf.slots.colour.values, ['Black']);
  assert.deepEqual(insteadOf.slots.colour.negatedValues, ['White']);

  // Addition: "Black and white" keeps both colours
  const addition = parseIncrementalTokens(
    tokenizePrompt('Black and white running shoes'),
    DEFAULT_AGENT_CONFIG
  );
  assert.deepEqual(addition.slots.colour.values, ['Black', 'White']);

  // Ambiguous tokens: "Apple", "maybe blue", "something like Nike"
  const apple = parseIncrementalTokens(tokenizePrompt('Apple'), DEFAULT_AGENT_CONFIG);
  assert.equal(apple.isAmbiguous, true);

  const maybeBlue = parseIncrementalTokens(tokenizePrompt('maybe blue shoes'), DEFAULT_AGENT_CONFIG);
  assert.equal(maybeBlue.slots.colour.source, 'inferred');
  assert.equal(maybeBlue.isAmbiguous, true);

  const likeNike = parseIncrementalTokens(
    tokenizePrompt('Running shoes something like Nike'),
    DEFAULT_AGENT_CONFIG
  );
  assert.equal(likeNike.slots.brand.source, 'inferred');
  assert.equal(likeNike.isAmbiguous, true);

  // Unknown tokens are preserved, not silently dropped
  const unknown = parseIncrementalTokens(
    tokenizePrompt('Black running shoes quantumfoam'),
    DEFAULT_AGENT_CONFIG
  );
  assert.ok(unknown.unknownTokens.includes('quantumfoam'));
});

// 3. STATE & REPEATED CONSTRAINTS TESTS
test('repeated constraints do not cause false corrections or extra searches', () => {
  const steps = simulateFullStream('black black black', DEFAULT_AGENT_CONFIG);
  assert.equal(steps.length, 3);
  assert.equal(steps[1].correctionDetected, false);
  assert.equal(steps[2].correctionDetected, false);
  assert.equal(steps[1].searchDecision.executed, false);
  assert.equal(steps[2].searchDecision.executed, false);
});

// 4. CANDIDATE TRACKER & BUDGET BOUNDARY TESTS
test('candidate tracker enforces hard min/max budget boundaries and exclusions', () => {
  const parsed = parseIncrementalTokens(
    tokenizePrompt('Running shoes between 1500 and 2000 not black'),
    DEFAULT_AGENT_CONFIG
  );
  const cands = evaluateCatalogueCandidates(parsed.slots, CATALOGUE_PRODUCTS);
  assert.ok(cands.length > 0);
  for (const c of cands) {
    assert.ok(c.product.price >= 1500 && c.product.price <= 2000);
    assert.notEqual(c.product.colour, 'Black');
  }

  // Empty candidate set
  const impossible = parseIncrementalTokens(
    tokenizePrompt('Nike running shoes black size 9 under 500'),
    DEFAULT_AGENT_CONFIG
  );
  const emptyCands = evaluateCatalogueCandidates(impossible.slots, CATALOGUE_PRODUCTS);
  assert.equal(emptyCands.length, 0);
});

// 5. SAFETY GUARD TESTS (outside budget, wrong size, wrong colour, wrong brand, excluded, stale, pending correction, invalid ID)
test('SafeCommitGuard blocks every unsafe commitment scenario', () => {
  const nikeBlack = CATALOGUE_PRODUCTS.find((p) => p.sku === 'RS-NK-001')!; // Black Nike Running Shoes, sz 7-10, ₹1899
  assert.ok(nikeBlack);

  // Outside budget
  const tightBudget = parseIncrementalTokens(
    tokenizePrompt('Black Nike running shoes size 9 under 1500'),
    DEFAULT_AGENT_CONFIG
  ).slots;
  assert.equal(verifyProductAgainstConstraints(nikeBlack, tightBudget).valid, false);

  // Wrong size
  const wrongSize = parseIncrementalTokens(
    tokenizePrompt('Black Nike running shoes size 11'),
    DEFAULT_AGENT_CONFIG
  ).slots;
  assert.equal(verifyProductAgainstConstraints(nikeBlack, wrongSize).valid, false);

  // Wrong colour
  const wrongColour = parseIncrementalTokens(
    tokenizePrompt('White Nike running shoes size 9'),
    DEFAULT_AGENT_CONFIG
  ).slots;
  assert.equal(verifyProductAgainstConstraints(nikeBlack, wrongColour).valid, false);

  // Wrong brand
  const wrongBrand = parseIncrementalTokens(
    tokenizePrompt('Black Adidas running shoes size 9'),
    DEFAULT_AGENT_CONFIG
  ).slots;
  assert.equal(verifyProductAgainstConstraints(nikeBlack, wrongBrand).valid, false);

  // Excluded product (colour exclusion)
  const excludedColour = parseIncrementalTokens(
    tokenizePrompt('Running shoes size 9 not black'),
    DEFAULT_AGENT_CONFIG
  ).slots;
  assert.equal(verifyProductAgainstConstraints(nikeBlack, excludedColour).valid, false);

  // Stale candidate (not in active candidate IDs)
  const validSlots = parseIncrementalTokens(
    tokenizePrompt('Black Nike running shoes size 9 under 2000'),
    DEFAULT_AGENT_CONFIG
  ).slots;
  assert.equal(
    verifyProductAgainstConstraints(nikeBlack, validSlots, new Set(['prod-999'])).valid,
    false
  );

  // Invalid/null product
  assert.equal(verifyProductAgainstConstraints(null, validSlots).valid, false);

  // Pending correction blocks commit even when product is otherwise valid
  const guardPending = evaluateSafeCommitGuard({
    candidate: nikeBlack,
    candidates: [{ product: nikeBlack, score: 0.99, matchedConstraints: [], missingConstraints: [], isTopCandidate: true }],
    slots: validSlots,
    config: DEFAULT_AGENT_CONFIG,
    confidence: 0.98,
    topMargin: 0.35,
    lockoutRemaining: 2,
    stabilityStreak: 3,
    isAmbiguous: false,
    hasInferredOnlyBrand: false,
    isFinalToken: false,
    correctionPending: true
  });
  assert.equal(guardPending.allowed, false);
  assert.ok(guardPending.blockedReason);
});

// 6. DECISION ENGINE & CORRECTION RECOVERY TESTS
test('AgentX handles mid-stream colour correction and post-commit late budget tightening safely', () => {
  const steps = simulateFullStream(
    'Black running shoes size 9 under 2000 from Nike actually white shoes from Adidas',
    DEFAULT_AGENT_CONFIG
  );
  const correctionStep = steps.find((s) => s.correctionDetected);
  assert.ok(correctionStep);
  assert.equal(correctionStep.slots.colour.previousValue, 'Black');
  assert.equal(correctionStep.slots.colour.value, 'White');
  assert.equal(correctionStep.candidateSpaceRebuilt, true);
  assert.ok(correctionStep.lockoutRemaining > 0);

  const finalStep = steps[steps.length - 1];
  assert.equal(finalStep.decision, 'COMMIT');
  assert.equal(finalStep.committedProduct?.brand, 'Adidas');
  assert.equal(finalStep.committedProduct?.colour, 'White');

  // Post-commit budget tightening must INVALIDATE stale ₹1899 commitment
  const postCommit = simulateFullStream(
    'Black running shoes size 9 under 2000 from Nike actually under 1500',
    DEFAULT_AGENT_CONFIG
  );
  const lastPost = postCommit[postCommit.length - 1];
  assert.equal(lastPost.decision, 'WAIT');
  assert.equal(lastPost.committedProduct, null);
});

test('AgentX safely abstains (WAIT) on ambiguous shopper intent and empty candidates', () => {
  const ambig = simulateFullStream('Something comfortable for running', DEFAULT_AGENT_CONFIG);
  assert.equal(ambig[ambig.length - 1].decision, 'WAIT');
  assert.equal(ambig[ambig.length - 1].committedProduct, null);

  const apple = simulateFullStream('Apple', DEFAULT_AGENT_CONFIG);
  assert.equal(apple[apple.length - 1].decision, 'WAIT');
  assert.equal(apple[apple.length - 1].committedProduct, null);

  const empty = simulateFullStream('Nike black running shoes size 9 under 500', DEFAULT_AGENT_CONFIG);
  assert.equal(empty[empty.length - 1].decision, 'WAIT');
  assert.equal(empty[empty.length - 1].committedProduct, null);
});

// 7. SESSION MANAGEMENT & ISOLATION TESTS
test('AgentSession keeps independent sessions isolated and resets cleanly without constraint leakage', () => {
  const s1 = new AgentSession('sess-1', DEFAULT_AGENT_CONFIG);
  const s2 = new AgentSession('sess-2', DEFAULT_AGENT_CONFIG);

  s1.processToken('Black');
  s1.processToken('Nike');
  s2.processToken('White');
  s2.processToken('Adidas');

  assert.equal(s1.getState().latestStep?.slots.colour.value, 'Black');
  assert.equal(s2.getState().latestStep?.slots.colour.value, 'White');

  s1.reset();
  assert.equal(s1.getState().stepCount, 0);
  const afterReset = s1.processToken('Blue');
  assert.equal(afterReset.slots.colour.value, 'Blue');
  assert.equal(afterReset.slots.brand.value, null);
  assert.equal(afterReset.correctionDetected, false);

  // Empty slots sanity
  assert.equal(createEmptySlots().category.value, null);
});

// 8. BENCHMARK & ROBUSTNESS SUITE TESTS
test('Benchmark evaluation computes real Baseline vs AgentX metrics with AgentX outperforming baseline', () => {
  const result = runBenchmarkEvaluation(DEFAULT_AGENT_CONFIG, 'full');
  assert.equal(result.datasetSize, 32);
  assert.ok(result.agentx.accuracyPct >= 85);
  assert.ok(result.agentx.accuracyPct > result.baseline.accuracyPct);
  assert.ok(result.agentx.wrongCommits <= result.baseline.wrongCommits);
  assert.ok(result.agentx.searchesPerRequest < result.baseline.searchesPerRequest);
  assert.ok(result.improvements.length >= 4);

  const sweep = runSearchBudgetSweep(DEFAULT_AGENT_CONFIG);
  assert.equal(sweep.length, 5);
});

test('Robustness lab executes all 13 adversarial categories cleanly', () => {
  const results = runAllRobustnessTests(DEFAULT_AGENT_CONFIG);
  assert.equal(results.length, 26);
  const coveredCats = new Set(results.map((r) => r.category));
  assert.equal(coveredCats.size, ROBUSTNESS_CATEGORIES.length);
  const wrongCommits = results.filter((r) => r.wrongCommit).length;
  assert.equal(wrongCommits, 0, 'Zero wrong commits allowed across all 26 robustness tests');
  const passCount = results.filter((r) => r.status === 'PASS').length;
  assert.ok(passCount >= 24, `Expected at least 24/26 adversarial tests passing, got ${passCount}/26`);
});
