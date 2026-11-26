import { AgentConfig, ConstraintSlotState, SlotKey } from './types';

const COLOURS = [
  'black',
  'white',
  'blue',
  'red',
  'grey',
  'gray',
  'navy',
  'green',
  'brown',
  'beige',
  'silver'
];

const COLOUR_CANON: Record<string, string> = {
  black: 'Black',
  white: 'White',
  blue: 'Blue',
  red: 'Red',
  grey: 'Grey',
  gray: 'Grey',
  navy: 'Navy',
  green: 'Green',
  brown: 'Brown',
  beige: 'Beige',
  silver: 'Silver'
};

const HINGLISH_MAP: Record<string, string> = {
  kaala: 'black',
  kala: 'black',
  kaale: 'black',
  safed: 'white',
  ujla: 'white',
  neela: 'blue',
  nila: 'blue',
  laal: 'red',
  lal: 'red',
  hara: 'green',
  bhoora: 'brown',
  joota: 'shoes',
  joote: 'shoes',
  juta: 'shoes',
  jute: 'shoes',
  chahiye: 'need',
  dikhao: 'show',
  hazaar: 'thousand',
  hazar: 'thousand',
  do: 'two',
  teen: 'three',
  chaar: 'four',
  paanch: 'five',
  nahi: 'not',
  nhi: 'not',
  mat: 'not',
  ya: 'or',
  andar: 'under',
  kam: 'under',
  sasta: 'budget',
  mahanga: 'expensive',
  mehenga: 'expensive'
};

const BRANDS: Record<string, string> = {
  nike: 'Nike',
  adidas: 'Adidas',
  puma: 'Puma',
  asics: 'Asics',
  campus: 'Campus',
  woodland: 'Woodland',
  decathlon: 'Decathlon',
  boat: 'boAt',
  sony: 'Sony',
  noise: 'Noise',
  wildcraft: 'Wildcraft',
  zara: 'Zara',
  hrx: 'HRX',
  skechers: 'Skechers'
};

// Ambiguous brand/product terms (e.g., "Apple" can mean brand or fruit/electronics outside footwear)
const AMBIGUOUS_TERMS = new Set(['apple']);

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  fifteen: 15,
  twenty: 20
};

const OTHER_TAGS = [
  'waterproof',
  'windproof',
  'lightweight',
  'comfortable',
  'cushioned',
  'breathable',
  'wireless',
  'anc',
  'laptop',
  'leather',
  'winter',
  'warm',
  'minimal',
  'classic',
  'gym',
  'travel',
  'marathon',
  'amoled'
];

const CORRECTION_MARKERS = new Set([
  'actually',
  'instead',
  'wait',
  'sorry',
  'change',
  'make',
  'rather',
  'nope',
  'correction',
  'replace',
  'mean'
]);

const NEGATION_MARKERS = new Set(['not', 'no', 'without', 'except', 'avoid', 'never']);

const STOPWORDS = new Set([
  'i',
  'want',
  'need',
  'show',
  'me',
  'looking',
  'for',
  'a',
  'an',
  'the',
  'in',
  'of',
  'from',
  'with',
  'to',
  'it',
  'is',
  'ke',
  'ki',
  'ka',
  'se',
  'under',
  'below',
  'less',
  'than',
  'max',
  'around',
  'between',
  'above',
  'over',
  'budget',
  'price',
  'rs',
  'inr',
  'rupees',
  'size',
  'uk',
  'number',
  'or',
  'and',
  'but',
  'that',
  'this',
  'some',
  'something',
  'anything',
  'maybe',
  'like',
  'similar',
  'please',
  'daily',
  'wear',
  'style',
  'look',
  'clean',
  'responsive',
  'cushioning',
  'stability',
  'monsoon',
  'long',
  'battery',
  'campus',
  'nice',
  'casual',
  'jogging',
  'office'
]);

export function tokenizePrompt(input: string): string[] {
  return input
    .trim()
    .replace(/[₹]/g, '₹')
    .replace(/[—–]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

function cleanWord(token: string): string {
  return token
    .toLowerCase()
    .replace(/^[.,!?;:"'()—–-]+|[.,!?;:"'()—–-]+$/g, '')
    .replace(/₹/g, '')
    .replace(/,/g, '');
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      // Optimal string alignment (adjacent character transposition = 1 edit, e.g. "shose" <-> "shoes")
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[m][n];
}

function fuzzyMatchVocabulary(
  word: string,
  candidates: string[],
  config: AgentConfig
): { match: string | null; similarity: number } {
  if (candidates.includes(word)) {
    return { match: word, similarity: 1 };
  }
  if (!config.typoTolerance || word.length < 4) {
    return { match: null, similarity: 0 };
  }

  let best: string | null = null;
  let bestSim = 0;
  for (const cand of candidates) {
    if (Math.abs(cand.length - word.length) > 2) continue;
    const dist = levenshteinDistance(word, cand);
    const maxLen = Math.max(word.length, cand.length);
    const sim = 1 - dist / maxLen;
    if (sim >= config.fuzzyMatchThreshold && sim > bestSim) {
      bestSim = sim;
      best = cand;
    }
  }
  return { match: best, similarity: bestSim };
}

export function createEmptySlots(): Record<SlotKey, ConstraintSlotState> {
  return {
    category: {
      key: 'category',
      label: 'Category',
      value: null,
      values: [],
      previousValue: null,
      negatedValues: [],
      status: 'unknown',
      confidence: 0,
      source: 'user-confirmed',
      detectedAtToken: null,
      updatedAtToken: null
    },
    colour: {
      key: 'colour',
      label: 'Colour',
      value: null,
      values: [],
      previousValue: null,
      negatedValues: [],
      status: 'unknown',
      confidence: 0,
      source: 'user-confirmed',
      detectedAtToken: null,
      updatedAtToken: null
    },
    size: {
      key: 'size',
      label: 'Size',
      value: null,
      values: [],
      previousValue: null,
      negatedValues: [],
      status: 'unknown',
      confidence: 0,
      source: 'user-confirmed',
      detectedAtToken: null,
      updatedAtToken: null
    },
    budget: {
      key: 'budget',
      label: 'Budget',
      value: null,
      values: [],
      previousValue: null,
      negatedValues: [],
      status: 'unknown',
      confidence: 0,
      source: 'user-confirmed',
      detectedAtToken: null,
      updatedAtToken: null
    },
    brand: {
      key: 'brand',
      label: 'Brand',
      value: null,
      values: [],
      previousValue: null,
      negatedValues: [],
      status: 'unknown',
      confidence: 0,
      source: 'user-confirmed',
      detectedAtToken: null,
      updatedAtToken: null
    },
    other: {
      key: 'other',
      label: 'Other Constraints',
      value: null,
      values: [],
      previousValue: null,
      negatedValues: [],
      status: 'unknown',
      confidence: 0,
      source: 'user-confirmed',
      detectedAtToken: null,
      updatedAtToken: null
    }
  };
}

export interface ParseStepOutput {
  slots: Record<SlotKey, ConstraintSlotState>;
  changedSlots: SlotKey[];
  correctionDetected: boolean;
  correctionSlot: SlotKey | null;
  correctionDetail: string | null;
  isAmbiguous: boolean;
  unknownTokens: string[];
  normalizedTokens: string[];
  parseLatencyMs: number;
}

export function parseIncrementalTokens(
  tokens: string[],
  config: AgentConfig,
  previousSlots?: Record<SlotKey, ConstraintSlotState>
): ParseStepOutput {
  const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const slots = createEmptySlots();

  const normalized = tokens.map((raw) => {
    const cleaned = cleanWord(raw);
    if (config.hinglishNormalization && HINGLISH_MAP[cleaned]) {
      return HINGLISH_MAP[cleaned];
    }
    return cleaned;
  });

  let correctionDetected = false;
  let correctionSlot: SlotKey | null = null;
  let correctionDetail: string | null = null;
  let isAmbiguous = false;
  const unknownTokens: string[] = [];

  const prevDetectedAt = (k: SlotKey) => previousSlots?.[k]?.detectedAtToken ?? null;

  const setSlotValue = (
    key: SlotKey,
    newVal: string,
    tokenIdx: number,
    confidence: number,
    source: 'user-confirmed' | 'inferred',
    isMultiAppend: boolean,
    explicitCorrectionContext: boolean,
    note?: string
  ) => {
    const slot = slots[key];
    // Repeated identical constraint -> no state change, no false correction
    if (slot.values.length === 1 && slot.values[0] === newVal && slot.value === newVal) {
      return;
    }

    if (isMultiAppend && slot.values.length > 0 && !slot.values.includes(newVal)) {
      slot.values = [...slot.values, newVal];
      slot.value = slot.values.join(' or ');
      slot.status = 'confirmed';
      slot.confidence = Math.min(slot.confidence || confidence, confidence);
      slot.updatedAtToken = tokenIdx;
      slot.note = note;
      return;
    }

    if (slot.value && slot.value !== newVal) {
      // Slot value changed mid-stream -> genuine correction or contradiction
      slot.previousValue = slot.value;
      slot.value = newVal;
      slot.values = [newVal];
      slot.status = 'updated';
      slot.confidence = confidence;
      slot.source = source;
      slot.updatedAtToken = tokenIdx;
      slot.note = note ?? (explicitCorrectionContext ? 'Explicit shopper correction' : 'Constraint superseded');
      if (tokenIdx === tokens.length - 1) {
        correctionDetected = true;
        correctionSlot = key;
        correctionDetail = `${slot.label.toUpperCase()} UPDATED: ${slot.previousValue} → ${newVal}`;
      }
    } else if (!slot.value) {
      slot.value = newVal;
      slot.values = [newVal];
      slot.status = source === 'inferred' ? 'detected' : 'confirmed';
      slot.confidence = confidence;
      slot.source = source;
      slot.detectedAtToken = prevDetectedAt(key) ?? tokenIdx;
      slot.updatedAtToken = tokenIdx;
      slot.note = note;
    }
  };

  let pendingCorrectionWindow = 0;
  let pendingNegationWindow = 0;
  let consumedNextNegation = false;
  let pendingOrOrAndWindow = 0;
  let pendingBrandLikeWindow = 0;
  let pendingInsteadOfWindow = 0;
  let pendingBetweenFirst: number | null = null;
  let pendingBetweenWindow = 0;
  let pendingAroundWindow = 0;
  let pendingMinPriceWindow = 0;
  let pendingMaybeWindow = 0;
  let sawRunningWord = false;
  let sawFormalWord = false;
  let sawSomethingVague = false;

  const categoryVocab = [
    'running',
    'shoes',
    'sneakers',
    'jacket',
    'jackets',
    'headphones',
    'headphone',
    'backpack',
    'backpacks',
    'bag',
    'watch',
    'smartwatch',
    'formal',
    'loafers',
    'windbreaker'
  ];
  const brandKeys = Object.keys(BRANDS);

  for (let i = 0; i < normalized.length; i++) {
    const w = normalized[i];
    const prev = i > 0 ? normalized[i - 1] : '';
    const next = i + 1 < normalized.length ? normalized[i + 1] : '';
    let tokenRecognized = false;

    if (!w) continue;

    if (AMBIGUOUS_TERMS.has(w)) {
      isAmbiguous = true;
      tokenRecognized = true;
    }

    // Detect "X instead of Y" pattern: keep X and exclude Y
    if (w === 'instead' && next === 'of') {
      pendingInsteadOfWindow = 3;
      tokenRecognized = true;
    } else if (CORRECTION_MARKERS.has(w) || (w === 'no' && i > 0 && tokens[i]?.includes(','))) {
      pendingCorrectionWindow = 4;
      tokenRecognized = true;
    }

    if (NEGATION_MARKERS.has(w)) {
      tokenRecognized = true;
      if (consumedNextNegation && w === 'not') {
        consumedNextNegation = false;
        pendingCorrectionWindow = 3;
      } else {
        // Distinguish "no, size 10" / "no wait, size 10" / "Nike, no Adidas" (replacement) from "not black" / "no Nike" (exclusion)
        const isReplacementCue =
          w === 'no' &&
          (next === 'size' ||
            next === 'make' ||
            next === 'wait' ||
            tokens[i]?.includes(',') ||
            (i > 0 && tokens[i - 1]?.includes(',') && (BRANDS[next] || COLOURS.includes(next))));
        if (isReplacementCue) {
          pendingCorrectionWindow = 4;
        } else {
          pendingNegationWindow = 2;
        }
      }
    }

    if (w === 'or' || w === 'and') {
      pendingOrOrAndWindow = 2;
      tokenRecognized = true;
    }
    if (w === 'between') {
      pendingBetweenWindow = 5;
      pendingBetweenFirst = null;
      tokenRecognized = true;
    }
    if (w === 'around' || w === 'approx' || w === 'about') {
      pendingAroundWindow = 3;
      tokenRecognized = true;
    }
    if (w === 'above' || w === 'over' || w === 'min' || w === 'minimum') {
      pendingMinPriceWindow = 3;
      tokenRecognized = true;
    }
    if (w === 'something' || w === 'anything' || w === 'maybe') {
      sawSomethingVague = true;
      if (w === 'maybe') pendingMaybeWindow = 2;
      tokenRecognized = true;
    }
    if (w === 'like' || w === 'similar') {
      pendingBrandLikeWindow = 2;
      tokenRecognized = true;
    }

    // Hinglish price cues ("sasta" -> budget, "mahanga" -> expensive)
    if (config.hinglishNormalization && (tokens[i]?.toLowerCase().includes('sasta') || w === 'expensive')) {
      tokenRecognized = true;
      if (w === 'expensive') {
        isAmbiguous = true;
        if (!slots.other.values.includes('premium')) {
          slots.other.values = [...slots.other.values, 'premium'];
          slots.other.value = slots.other.values.map((v) => v.charAt(0).toUpperCase() + v.slice(1)).join(', ');
          slots.other.status = 'detected';
          slots.other.source = 'inferred';
          slots.other.confidence = 0.6;
        }
      }
    }

    // 1. Category parsing (including category negation like "but not running shoes")
    const catFuzzy = fuzzyMatchVocabulary(w, categoryVocab, config);
    const cw = catFuzzy.match ?? w;

    if (cw === 'running' || cw === 'jogging' || cw === 'marathon') {
      tokenRecognized = true;
      if (config.strictNegation && pendingNegationWindow > 0 && next === 'shoes') {
        if (!slots.category.negatedValues.includes('Running Shoes')) {
          slots.category.negatedValues = [...slots.category.negatedValues, 'Running Shoes'];
        }
        if (slots.category.value === 'Running Shoes') {
          slots.category.previousValue = 'Running Shoes';
          slots.category.value = 'Sneakers';
          slots.category.values = ['Sneakers'];
          slots.category.status = 'updated';
          slots.category.source = 'inferred';
          slots.category.note = 'Excluded Running Shoes';
          if (i === tokens.length - 1 || i + 1 === tokens.length - 1) {
            correctionDetected = true;
            correctionSlot = 'category';
            correctionDetail = 'CATEGORY EXCLUDED: Not Running Shoes';
          }
        }
        pendingNegationWindow = 0;
        continue;
      }
      sawRunningWord = true;
      if (!slots.category.value && sawSomethingVague) {
        setSlotValue(
          'category',
          'Running Shoes',
          i,
          0.62,
          'inferred',
          false,
          pendingCorrectionWindow > 0,
          'Inferred from activity cue'
        );
        isAmbiguous = true;
      }
    }
    if (cw === 'formal' || cw === 'office' || cw === 'loafers') {
      sawFormalWord = true;
      tokenRecognized = true;
    }

    if (cw === 'shoes' || cw === 'shoe' || cw === 'footwear') {
      tokenRecognized = true;
      const isExcludedRunning = slots.category.negatedValues.includes('Running Shoes');
      if (isExcludedRunning) {
        // Already negated running shoes ("white shoes, but not running shoes")
        if (!slots.category.value || slots.category.value === 'Running Shoes') {
          slots.category.value = 'Not Running Shoes';
          slots.category.values = [];
          slots.category.source = 'inferred';
          slots.category.status = 'confirmed';
          isAmbiguous = true;
        }
      } else {
        const cat = sawFormalWord ? 'Formal Shoes' : sawRunningWord ? 'Running Shoes' : 'Running Shoes';
        const conf = sawRunningWord || sawFormalWord ? 0.94 * catFuzzy.similarity : 0.78 * catFuzzy.similarity;
        setSlotValue(
          'category',
          cat,
          i,
          Math.min(0.98, Math.max(0.7, conf)),
          sawRunningWord || sawFormalWord ? 'user-confirmed' : 'inferred',
          false,
          pendingCorrectionWindow > 0
        );
      }
    } else if (cw === 'sneakers' || cw === 'sneaker') {
      tokenRecognized = true;
      setSlotValue('category', 'Sneakers', i, 0.96 * catFuzzy.similarity, 'user-confirmed', false, pendingCorrectionWindow > 0);
    } else if (cw === 'jacket' || cw === 'jackets' || cw === 'windbreaker' || cw === 'parka') {
      tokenRecognized = true;
      setSlotValue('category', 'Jackets', i, 0.96 * catFuzzy.similarity, 'user-confirmed', false, pendingCorrectionWindow > 0);
    } else if (cw === 'headphones' || cw === 'headphone' || cw === 'earphones') {
      tokenRecognized = true;
      setSlotValue('category', 'Headphones', i, 0.96 * catFuzzy.similarity, 'user-confirmed', false, pendingCorrectionWindow > 0);
    } else if (cw === 'backpack' || cw === 'backpacks' || cw === 'bag' || cw === 'daypack') {
      tokenRecognized = true;
      setSlotValue('category', 'Backpacks', i, 0.94 * catFuzzy.similarity, 'user-confirmed', false, pendingCorrectionWindow > 0);
    } else if (cw === 'smartwatch' || cw === 'watch') {
      tokenRecognized = true;
      setSlotValue('category', 'Smartwatches', i, 0.93 * catFuzzy.similarity, 'user-confirmed', false, pendingCorrectionWindow > 0);
    }

    // 2. Colour parsing (including "Black instead of white", "Black and white", "Black nahi white", "Maybe blue", negation, typos)
    const colourFuzzy = fuzzyMatchVocabulary(w, COLOURS, config);
    if (colourFuzzy.match) {
      tokenRecognized = true;
      const canonColour = COLOUR_CANON[colourFuzzy.match];
      const rawNext = i + 1 < tokens.length ? cleanWord(tokens[i + 1]) : '';
      const nextIsNeg =
        config.strictNegation &&
        pendingNegationWindow === 0 &&
        (rawNext === 'nahi' || rawNext === 'nhi' || rawNext === 'mat');
      const isInsteadOfExcluded = pendingInsteadOfWindow > 0;
      const isTentative = pendingMaybeWindow > 0;

      if (isInsteadOfExcluded || (config.strictNegation && (pendingNegationWindow > 0 || nextIsNeg))) {
        const slot = slots.colour;
        if (!slot.negatedValues.includes(canonColour)) {
          slot.negatedValues = [...slot.negatedValues, canonColour];
        }
        // Remove negated colour if previously set
        if (slot.values.includes(canonColour)) {
          slot.previousValue = canonColour;
          slot.values = slot.values.filter((v) => v !== canonColour);
          slot.value =
            slot.values.length > 0 ? slot.values.join(' or ') : `Not ${slot.negatedValues.join(', ')}`;
          slot.status = 'updated';
          if (i === tokens.length - 1) {
            correctionDetected = true;
            correctionSlot = 'colour';
            correctionDetail = `COLOUR EXCLUDED: Not ${canonColour}`;
          }
        } else {
          slot.value =
            slot.values.length > 0
              ? `${slot.values.join(' or ')} (Not ${slot.negatedValues.join(', ')})`
              : `Not ${slot.negatedValues.join(', ')}`;
          slot.status = 'confirmed';
          slot.confidence = 0.92;
          slot.detectedAtToken = prevDetectedAt('colour') ?? i;
          slot.updatedAtToken = i;
          slot.note = isInsteadOfExcluded ? `Kept ${slot.values.join(', ')} instead of ${canonColour}` : 'Negative constraint active';
        }
        pendingNegationWindow = 0;
        pendingInsteadOfWindow = 0;
        if (nextIsNeg) {
          consumedNextNegation = true;
        }
      } else if (isTentative) {
        setSlotValue(
          'colour',
          canonColour,
          i,
          0.58,
          'inferred',
          false,
          false,
          'Tentative preference ("maybe") — not hard-confirmed'
        );
        isAmbiguous = true;
        pendingMaybeWindow = 0;
      } else {
        // If "black nahi white" occurred, "not" immediately followed "black" (which excluded Black), so now "white" sets White cleanly!
        const wasOnlyNegatedBefore =
          slots.colour.values.length === 0 && slots.colour.negatedValues.length > 0;
        if (wasOnlyNegatedBefore) {
          slots.colour.previousValue = slots.colour.value;
          slots.colour.values = [canonColour];
          slots.colour.value = canonColour;
          slots.colour.status = 'updated';
          slots.colour.confidence = Math.round(0.95 * colourFuzzy.similarity * 100) / 100;
          slots.colour.source = 'user-confirmed';
          slots.colour.updatedAtToken = i;
          slots.colour.note = `Replaced excluded ${slots.colour.negatedValues.join(', ')} with ${canonColour}`;
          if (i === tokens.length - 1) {
            correctionDetected = true;
            correctionSlot = 'colour';
            correctionDetail = `COLOUR UPDATED: Not ${slots.colour.negatedValues.join(', ')} → ${canonColour}`;
          }
        } else {
          setSlotValue(
            'colour',
            canonColour,
            i,
            Math.round(0.95 * colourFuzzy.similarity * 100) / 100,
            'user-confirmed',
            pendingOrOrAndWindow > 0,
            pendingCorrectionWindow > 0
          );
        }
      }
    }

    // 3. Brand parsing (including "something like Nike" ambiguity and "no Nike" negation)
    const brandFuzzy = fuzzyMatchVocabulary(w, brandKeys, config);
    if (brandFuzzy.match) {
      tokenRecognized = true;
      const canonBrand = BRANDS[brandFuzzy.match];
      const isSimilarOnly = pendingBrandLikeWindow > 0;
      if (config.strictNegation && pendingNegationWindow > 0) {
        slots.brand.negatedValues = Array.from(new Set([...slots.brand.negatedValues, canonBrand]));
        if (slots.brand.values.includes(canonBrand)) {
          slots.brand.previousValue = canonBrand;
          slots.brand.values = slots.brand.values.filter((v) => v !== canonBrand);
          if (i === tokens.length - 1) {
            correctionDetected = true;
            correctionSlot = 'brand';
            correctionDetail = `BRAND EXCLUDED: Not ${canonBrand}`;
          }
        }
        slots.brand.value =
          slots.brand.values.length > 0
            ? `${slots.brand.values.join(' or ')} (Not ${slots.brand.negatedValues.join(', ')})`
            : `Not ${slots.brand.negatedValues.join(', ')}`;
        slots.brand.status = 'confirmed';
        slots.brand.confidence = 0.92;
        slots.brand.detectedAtToken = prevDetectedAt('brand') ?? i;
        slots.brand.updatedAtToken = i;
        pendingNegationWindow = 0;
      } else {
        setSlotValue(
          'brand',
          isSimilarOnly ? `Similar to ${canonBrand}` : canonBrand,
          i,
          isSimilarOnly ? 0.58 : Math.round(0.96 * brandFuzzy.similarity * 100) / 100,
          isSimilarOnly ? 'inferred' : 'user-confirmed',
          pendingOrOrAndWindow > 0,
          pendingCorrectionWindow > 0,
          isSimilarOnly ? 'Brand similarity cue — not hard-confirmed' : undefined
        );
        if (isSimilarOnly) {
          isAmbiguous = true;
        }
      }
    }

    // 4. Size parsing (numeric shoe sizes 6-12, apparel S/M/L/XL, backpack L)
    const sizeNumFromWord = NUMBER_WORDS[w];
    const numericVal = /^\d+$/.test(w) ? parseInt(w, 10) : sizeNumFromWord;
    if (
      numericVal !== undefined &&
      numericVal >= 6 &&
      numericVal <= 12 &&
      (prev === 'size' || prev === 'uk' || prev === 'number' || (pendingCorrectionWindow > 0 && slots.size.value !== null))
    ) {
      tokenRecognized = true;
      setSlotValue('size', String(numericVal), i, 0.96, 'user-confirmed', pendingOrOrAndWindow > 0, pendingCorrectionWindow > 0);
    } else if (/^(s|m|l|xl)$/i.test(w) && (prev === 'size' || slots.category.value === 'Jackets')) {
      tokenRecognized = true;
      setSlotValue('size', w.toUpperCase(), i, 0.94, 'user-confirmed', pendingOrOrAndWindow > 0, pendingCorrectionWindow > 0);
    } else if (/^\d{2}l$/i.test(w)) {
      tokenRecognized = true;
      setSlotValue('size', w.toUpperCase(), i, 0.95, 'user-confirmed', false, pendingCorrectionWindow > 0);
    }

    // 5. Budget parsing ("under 2000", "under two thousand", "below 2k", "₹2000 max", "between 1000 and 3000", "budget around 1500", "above 1000")
    let detectedBudget: number | null = null;
    if (/^\d+(\.\d+)?k$/.test(w)) {
      detectedBudget = Math.round(parseFloat(w.slice(0, -1)) * 1000);
    } else if (/^\d{3,5}$/.test(w)) {
      const n = parseInt(w, 10);
      if (n >= 500 && n <= 30000) {
        detectedBudget = n;
      }
    } else if (w === 'thousand' && prev) {
      const mult = NUMBER_WORDS[prev] ?? (/^\d+$/.test(prev) ? parseInt(prev, 10) : null);
      if (mult && mult >= 1 && mult <= 20) {
        detectedBudget = mult * 1000;
      }
    }

    if (detectedBudget !== null) {
      tokenRecognized = true;
      if (pendingBetweenWindow > 0 && pendingBetweenFirst === null) {
        pendingBetweenFirst = detectedBudget;
        slots.budget.value = `≥ ₹${detectedBudget.toLocaleString('en-IN')} ...`;
        slots.budget.values = [`>=${detectedBudget}`];
        slots.budget.status = 'detected';
        slots.budget.confidence = 0.78;
        slots.budget.detectedAtToken = prevDetectedAt('budget') ?? i;
        slots.budget.updatedAtToken = i;
        slots.budget.note = 'Waiting for upper range bound';
      } else if (pendingBetweenWindow > 0 && pendingBetweenFirst !== null) {
        const lo = Math.min(pendingBetweenFirst, detectedBudget);
        const hi = Math.max(pendingBetweenFirst, detectedBudget);
        slots.budget.value = `₹${lo.toLocaleString('en-IN')} – ₹${hi.toLocaleString('en-IN')}`;
        slots.budget.values = [`${lo}..${hi}`];
        slots.budget.status = 'confirmed';
        slots.budget.confidence = 0.95;
        slots.budget.source = 'user-confirmed';
        slots.budget.detectedAtToken = prevDetectedAt('budget') ?? i;
        slots.budget.updatedAtToken = i;
        slots.budget.note = 'Confirmed min-max budget range';
        pendingBetweenFirst = null;
        pendingBetweenWindow = 0;
      } else if (pendingAroundWindow > 0) {
        const lo = Math.max(0, Math.round(detectedBudget * 0.8));
        const hi = Math.round(detectedBudget * 1.2);
        setSlotValue(
          'budget',
          `~₹${detectedBudget.toLocaleString('en-IN')} (±20%)`,
          i,
          0.9,
          'user-confirmed',
          false,
          pendingCorrectionWindow > 0,
          `Approximate range ₹${lo}–₹${hi}`
        );
        slots.budget.values = [`${lo}..${hi}`];
        pendingAroundWindow = 0;
      } else if (pendingMinPriceWindow > 0) {
        setSlotValue(
          'budget',
          `≥ ₹${detectedBudget.toLocaleString('en-IN')}`,
          i,
          0.94,
          'user-confirmed',
          false,
          pendingCorrectionWindow > 0
        );
        slots.budget.values = [`>=${detectedBudget}`];
        pendingMinPriceWindow = 0;
      } else {
        const formatted = `₹${detectedBudget.toLocaleString('en-IN')}`;
        setSlotValue('budget', `≤ ${formatted}`, i, 0.95, 'user-confirmed', false, pendingCorrectionWindow > 0);
        slots.budget.values = [String(detectedBudget)];
      }
    }

    // 6. Other constraints / semantic attributes
    const tagFuzzy = fuzzyMatchVocabulary(w, OTHER_TAGS, config);
    if (tagFuzzy.match) {
      tokenRecognized = true;
      const tag = tagFuzzy.match;
      const existing = slots.other.values;
      if (!existing.includes(tag)) {
        const updatedVals = [...existing, tag];
        slots.other.values = updatedVals;
        slots.other.value = updatedVals.map((v) => v.charAt(0).toUpperCase() + v.slice(1)).join(', ');
        slots.other.status = 'confirmed';
        slots.other.confidence = 0.88;
        slots.other.detectedAtToken = prevDetectedAt('other') ?? i;
        slots.other.updatedAtToken = i;
      }
    }

    // Preserve unknown non-stopword tokens rather than silently discarding them
    if (!tokenRecognized && !STOPWORDS.has(w) && !NUMBER_WORDS[w] && !/^\d+$/.test(w)) {
      unknownTokens.push(tokens[i]);
    }

    if (pendingCorrectionWindow > 0) pendingCorrectionWindow--;
    if (pendingNegationWindow > 0) pendingNegationWindow--;
    if (pendingOrOrAndWindow > 0) pendingOrOrAndWindow--;
    if (pendingBrandLikeWindow > 0) pendingBrandLikeWindow--;
    if (pendingInsteadOfWindow > 0) pendingInsteadOfWindow--;
    if (pendingBetweenWindow > 0) pendingBetweenWindow--;
    if (pendingAroundWindow > 0) pendingAroundWindow--;
    if (pendingMinPriceWindow > 0) pendingMinPriceWindow--;
    if (pendingMaybeWindow > 0) pendingMaybeWindow--;
  }

  // Determine which slots changed compared to previous step
  const changedSlots: SlotKey[] = [];
  if (previousSlots) {
    (Object.keys(slots) as SlotKey[]).forEach((k) => {
      if (
        slots[k].value !== previousSlots[k].value ||
        slots[k].values.join(',') !== previousSlots[k].values.join(',') ||
        slots[k].negatedValues.join(',') !== previousSlots[k].negatedValues.join(',')
      ) {
        changedSlots.push(k);
      }
    });
  } else {
    (Object.keys(slots) as SlotKey[]).forEach((k) => {
      if (slots[k].value !== null) changedSlots.push(k);
    });
  }

  // Ambiguity check: vague cues without concrete differentiating constraints
  const confirmedCount = (Object.keys(slots) as SlotKey[]).filter(
    (k) => slots[k].value !== null && slots[k].source === 'user-confirmed' && k !== 'other'
  ).length;
  if (sawSomethingVague && confirmedCount < 2) {
    isAmbiguous = true;
  }

  const endMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const parseLatencyMs = Math.max(0.18, Math.round((endMs - startMs) * 100) / 100);

  return {
    slots,
    changedSlots,
    correctionDetected,
    correctionSlot,
    correctionDetail,
    isAmbiguous,
    unknownTokens,
    normalizedTokens: normalized,
    parseLatencyMs
  };
}
