export type NavigationPageId =
  | 'command-center'
  | 'live-simulator'
  | 'decision-engine'
  | 'search-intelligence'
  | 'benchmark-arena'
  | 'evaluation-reports'
  | 'robustness-lab'
  | 'experiments'
  | 'catalogue-explorer'
  | 'agent-configuration'
  | 'system-health'
  | 'documentation';

export type SlotKey = 'category' | 'colour' | 'size' | 'budget' | 'brand' | 'other';

export type SlotStatus =
  | 'unknown'
  | 'detected'
  | 'confirmed'
  | 'updated'
  | 'conflicting'
  | 'removed';

export type SlotSource = 'user-confirmed' | 'inferred';

export interface ConstraintSlotState {
  key: SlotKey;
  label: string;
  value: string | null;
  values: string[];
  previousValue: string | null;
  negatedValues: string[];
  status: SlotStatus;
  confidence: number;
  source: SlotSource;
  detectedAtToken: number | null;
  updatedAtToken: number | null;
  note?: string;
}

export type DecisionAction = 'WAIT' | 'SEARCH' | 'COMMIT';

export interface ProductItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  brand: string;
  colour: string;
  sizes: string[];
  price: number;
  rating: number;
  inStock: boolean;
  tags: string[];
  imageUrl: string;
  description: string;
}

export interface ProductMatchEvaluation {
  product: ProductItem;
  score: number;
  matchedConstraints: string[];
  missingConstraints: string[];
  isTopCandidate: boolean;
}

export interface CandidateHistoryPoint {
  tokenIndex: number;
  token: string;
  count: number;
  rebuilt: boolean;
  eliminatedPct: number;
}

export interface SearchPolicyDecision {
  executed: boolean;
  cacheHit: boolean;
  wasted: boolean;
  reason: string;
  informationGain: number;
  latencyMs: number;
  querySignature: string;
  candidateCountBefore: number;
  candidateCountAfter: number;
  budgetUsed: number;
  budgetMax: number;
}

export type TimelineEventCategory =
  | 'TOKEN'
  | 'INTENT'
  | 'CANDIDATE'
  | 'SEARCH'
  | 'DECISION'
  | 'CORRECTION';

export interface TimelineEvent {
  id: string;
  timestampMs: number;
  tokenIndex: number;
  category: TimelineEventCategory;
  title: string;
  description: string;
  slot?: SlotKey;
  latencyMs?: number;
  severity?: 'info' | 'cyan' | 'success' | 'warning' | 'error';
}

export interface CommitGuardCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface StreamStepResult {
  tokenIndex: number;
  totalTokens: number;
  token: string;
  receivedTokens: string[];
  slots: Record<SlotKey, ConstraintSlotState>;
  correctionDetected: boolean;
  correctionDetail: string | null;
  candidateSpaceRebuilt: boolean;
  candidateCount: number;
  previousCandidateCount: number;
  totalCatalogueCount: number;
  eliminatedPct: number;
  candidates: ProductMatchEvaluation[];
  candidateHistory: CandidateHistoryPoint[];
  searchDecision: SearchPolicyDecision;
  decision: DecisionAction;
  decisionTrail: DecisionAction[];
  decisionReason: string;
  whyExplanation: string;
  confidence: number;
  uncertainty: number;
  riskScore: number;
  commitEligible: boolean;
  committedProduct: ProductItem | null;
  lockoutRemaining: number;
  stabilityStreak: number;
  guardChecks: CommitGuardCheck[];
  safetyBlockedReason?: string | null;
  unknownTokens?: string[];
  activeFlowStage: 'stream' | 'intent' | 'candidates' | 'search' | 'decision';
  parseLatencyMs: number;
  events: TimelineEvent[];
}

export interface AgentConfig {
  id: string;
  name: string;
  // Parser parameters
  typoTolerance: boolean;
  fuzzyMatchThreshold: number; // 0.65 - 0.95
  hinglishNormalization: boolean;
  strictNegation: boolean;
  // Decision Policy parameters
  commitConfidenceThreshold: number; // 0.60 - 0.95
  minStabilityTokens: number; // 1 - 4
  correctionLockoutTokens: number; // 1 - 3
  requireUniqueOrTopMargin: boolean;
  // Search Policy parameters
  maxSearchesPerRequest: number; // 1 - 8
  searchInfoGainThreshold: number; // 0.10 - 0.60
  enableSearchCache: boolean;
}

export interface PresetScenario {
  id: string;
  label: string;
  category: string;
  prompt: string;
  description: string;
  correctionSnippet?: string;
}

export interface GroundTruthTarget {
  category?: string;
  excludedCategories?: string[];
  colour?: string;
  coloursAllowed?: string[];
  excludedColours?: string[];
  size?: string;
  minPrice?: number;
  maxPrice?: number;
  brand?: string;
  excludedBrands?: string[];
  shouldAbstainOrWait?: boolean;
}

export interface BenchmarkCase {
  id: string;
  suite: 'standard' | 'adversarial';
  category: string;
  prompt: string;
  groundTruth: GroundTruthTarget;
}

export interface SingleCaseEvaluation {
  caseId: string;
  suite: 'standard' | 'adversarial';
  category: string;
  prompt: string;
  totalTokens: number;
  agentxCommitToken: number | null;
  baselineCommitToken: number | null;
  agentxCorrect: boolean;
  baselineCorrect: boolean;
  agentxWrongCommit: boolean;
  baselineWrongCommit: boolean;
  agentxEarlinessPct: number;
  baselineEarlinessPct: number;
  agentxSearches: number;
  baselineSearches: number;
  agentxWastedSearches: number;
  baselineWastedSearches: number;
  agentxCacheHits: number;
  agentxLatencyMs: number;
  baselineLatencyMs: number;
  agentxCommittedName: string | null;
  baselineCommittedName: string | null;
  agentxDecisionTrail: DecisionAction[];
  agentxFinalReason: string;
}

export interface AggregateMetrics {
  accuracyPct: number;
  earlyCommitRatePct: number;
  meanEarlinessPct: number;
  wrongCommits: number;
  searchesPerRequest: number;
  wastedSearchesPerRequest: number;
  searchEfficiencyPct: number;
  cacheHitRatePct: number;
  avgLatencyMs: number;
}

export interface BenchmarkRunResult {
  id: string;
  timestamp: string;
  datasetName: 'full' | 'standard' | 'adversarial';
  datasetSize: number;
  configSnapshot: AgentConfig;
  agentx: AggregateMetrics;
  baseline: AggregateMetrics;
  cases: SingleCaseEvaluation[];
  improvements: string[];
  totalEvalDurationMs: number;
}

export type RobustnessCategoryId =
  | 'CORRECTIONS'
  | 'LATE CONSTRAINTS'
  | 'AMBIGUITY'
  | 'TYPO TOLERANCE'
  | 'BRAND AMBIGUITY'
  | 'NEGATIVE CONSTRAINTS'
  | 'MULTIPLE CONSTRAINTS'
  | 'HINGLISH / CODE-MIX'
  | 'CONTRADICTIONS'
  | 'UNEXPECTED ORDER'
  | 'REPEATED CONSTRAINTS'
  | 'EMPTY CANDIDATES'
  | 'POST-COMMIT RECOVERY';

export interface RobustnessTestCase {
  id: string;
  category: RobustnessCategoryId;
  title: string;
  prompt: string;
  groundTruth: GroundTruthTarget;
  expectedBehavior: string;
}

export type TestRunStatus = 'PASS' | 'FAIL' | 'WARNING' | 'NOT RUN';

export interface RobustnessTestResult {
  testId: string;
  category: RobustnessCategoryId;
  title: string;
  prompt: string;
  status: TestRunStatus;
  wrongCommit: boolean;
  decisionTimeMs: number;
  tokens: string[];
  parsedConstraints: Record<SlotKey, ConstraintSlotState>;
  candidateProgression: CandidateHistoryPoint[];
  decisionSequence: DecisionAction[];
  expectedResult: string;
  actualResult: string;
  rootCause: string | null;
  suggestedFix: string | null;
}

export interface ExperimentRecord {
  id: string;
  version: string;
  name: string;
  dataset: 'full' | 'standard' | 'adversarial';
  createdAt: string;
  config: AgentConfig;
  benchmark: BenchmarkRunResult | null;
  status: 'EVALUATED' | 'SAVED CONFIG';
}

export interface CatalogueQualityReport {
  totalProducts: number;
  categories: { name: string; count: number }[];
  uniqueBrands: number;
  missingFieldCount: number;
  duplicateSkuCount: number;
  invalidPriceCount: number;
  attributeCoverage: {
    attribute: string;
    covered: number;
    total: number;
    pct: number;
  }[];
}
