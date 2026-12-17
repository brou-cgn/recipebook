import { normalizeNutritionReferenceId } from './nutritionReferenceUtils';
import { decodeRecipeLink } from './recipeLinks';
import { db } from '../firebase';
import { doc, getDoc } from 'firebase/firestore';

const BASE_COMMON_UNITS = [
  // Gewicht
  'g', 'kg', 'mg',
  // Maße & Gewichte
  'cm', 'mm',
  'pfund',
  // Volumen
  'ml', 'l', 'dl', 'cl', 'liter',
  // Küchenmaße (Löffel, Tasse, Glas)
  'el', 'tl', 'essloffel', 'essloeffel', 'teeloffel', 'teeloeffel',
  'tasse', 'tassen',
  'glas', 'glaser', 'glaeser',
  // Verpackungen
  'dose', 'dosen',
  'packung', 'packungen', 'pck', 'pk', 'pkg',
  'packchen', 'paeckchen',
  'flasche', 'flaschen',
  'becher',
  'tube', 'tuben',
  // Formen & Stücke
  'wurfel', 'wuerfel',
  'scheibe', 'scheiben',
  'blatt', 'blatter', 'blaetter',
  'zweig', 'zweige',
  'kopf', 'koepfe',
  'stange', 'stangen',
  'prise', 'prisen',
  'bund', 'zehe', 'zehen',
  'stueck', 'stk', 'st',
  // Mengenangaben
  'portion', 'portionen',
  'stuck', 'stuecke',
  'halbe', 'halber', 'halbes',
  // Küchenmaße (klein)
  'messerspitze', 'msp',
  'schuss',
  'spritzer',
  'tropfen',
  'handvoll',
  'schale', 'schalen',
  'topf', 'topfe',
  // Lebensmittelspezifisch
  'riegel',
  'tafel', 'tafeln',
  'beutel',
  'sachet', 'sachets',
  'knolle', 'knollen',
  'stiel', 'stiele',
  'filet', 'filets',
  'ei', 'eier',
  // Häufige Abkürzungen
  'bd',
  'bl',
];

const VULGAR_FRACTIONS = {
  '½': '1/2',
  '⅓': '1/3',
  '⅔': '2/3',
  '¼': '1/4',
  '¾': '3/4',
  '⅕': '1/5',
  '⅖': '2/5',
  '⅗': '3/5',
  '⅘': '4/5',
  '⅙': '1/6',
  '⅚': '5/6',
  '⅐': '1/7',
  '⅛': '1/8',
  '⅜': '3/8',
  '⅝': '5/8',
  '⅞': '7/8',
  '⅑': '1/9',
  '⅒': '1/10',
};
const VULGAR_FRACTION_CHARS = Object.keys(VULGAR_FRACTIONS).join('');
const DIGIT_VULGAR_FRACTION_REGEX = new RegExp(`(\\d+)\\s*([${VULGAR_FRACTION_CHARS}])`, 'g');
const VULGAR_FRACTION_WITH_SUFFIX_REGEX = new RegExp(`([${VULGAR_FRACTION_CHARS}])(\\S)`, 'g');
const VULGAR_FRACTION_REGEX = new RegExp(`[${VULGAR_FRACTION_CHARS}]`, 'g');

const DEFAULT_IGNORED_MARKERS = ['optional', 'ggf', 'gegebenenfalls'];
const IGNORED_INGREDIENT_MARKERS = new Set(DEFAULT_IGNORED_MARKERS);

const COMMON_ADJECTIVE_GROUP_CONFIG = {
  temperature: { normalizedField: 'normalizedTemperature', includeInBase: true },
  state: { normalizedField: 'normalizedState', includeInBase: true },
  sizing: { normalizedField: 'normalizedSizing', includeInBase: true },
  protected: { normalizedField: 'normalizedProtected', includeInBase: false },
};
const BASE_ADJECTIVE_GROUPS = Object.keys(COMMON_ADJECTIVE_GROUP_CONFIG)
  .filter((group) => COMMON_ADJECTIVE_GROUP_CONFIG[group].includeInBase);

const COMMON_UNIT_GROUP_CONFIG = {
  volume: { normalizedField: 'normalizedVolume', includeInBase: true },
  kitchenSize: { normalizedField: 'normalizedKitchenSize', includeInBase: true },
  weight: { normalizedField: 'normalizedWeight', includeInBase: true },
  dimension: { normalizedField: 'normalizedDimension', includeInBase: true },
};
const BASE_UNIT_GROUPS = Object.keys(COMMON_UNIT_GROUP_CONFIG)
  .filter((group) => COMMON_UNIT_GROUP_CONFIG[group].includeInBase);

const DEFAULT_DECLENSION_SUFFIXES = ['', 'e', 'en', 'em', 'er', 'es'];
const ADJECTIVE_DECLENSION_OVERRIDES = {
  mittel: {
    stems: ['mittler'],
    suffixes: ['e', 'en', 'em', 'er', 'es'],
  },
};

const DEFAULT_COMMON_ADJECTIVE_BASE_FORMS = {
  temperature: ['warm', 'kalt', 'heiss', 'eiskalt', 'kuehl', 'lauwarm'],
  state: ['reif', 'unreif', 'frisch', 'trocken', 'getrocknet', 'ganz', 'halb', 'fest', 'weich', 'hart'],
  sizing: ['gross', 'klein', 'mittel'],
  protected: ['weiss'],
};

const DEFAULT_COMMON_UNIT_BASE_FORMS = {
  volume: ['ml', 'l', 'dl', 'cl', 'liter'],
  kitchenSize: ['el', 'tl', 'essloffel', 'essloeffel', 'teeloffel', 'teeloeffel',
    'tasse', 'tassen', 'glas', 'glaser', 'becher', 'prise', 'prisen',
    'messerspitze', 'msp', 'schuss', 'spritzer', 'handvoll'],
  weight: ['g', 'kg', 'mg', 'pfund'],
  dimension: ['cm', 'mm'],
};

function buildDeclensionForms(normalizedWord) {
  const token = normalizeNutritionReferenceId(normalizedWord);
  if (!token) return [];

  const override = ADJECTIVE_DECLENSION_OVERRIDES[token];
  const stems = override?.stems?.length
    ? override.stems.map((stem) => normalizeNutritionReferenceId(stem)).filter(Boolean)
    : [token];
  const suffixes = Array.isArray(override?.suffixes) && override.suffixes.length > 0
    ? override.suffixes
    : DEFAULT_DECLENSION_SUFFIXES;

  const forms = new Set([token]);
  stems.forEach((stem) => {
    suffixes.forEach((suffix) => {
      const form = normalizeNutritionReferenceId(`${stem}${suffix}`);
      if (form) forms.add(form);
    });
  });
  return Array.from(forms);
}

function expandNormalizedAdjectives(words = []) {
  const expanded = new Set();
  words.forEach((word) => {
    buildDeclensionForms(word).forEach((form) => expanded.add(form));
  });
  return Array.from(expanded);
}

function buildDefaultBaseCommonAdjectives() {
  const grouped = BASE_ADJECTIVE_GROUPS
    .flatMap((group) => DEFAULT_COMMON_ADJECTIVE_BASE_FORMS[group] || []);
  return expandNormalizedAdjectives(grouped);
}

function buildDefaultProtectedAdjectives() {
  return expandNormalizedAdjectives(DEFAULT_COMMON_ADJECTIVE_BASE_FORMS.protected || []);
}

function buildDefaultBaseCommonUnits() {
  const grouped = BASE_UNIT_GROUPS
    .flatMap((group) => DEFAULT_COMMON_UNIT_BASE_FORMS[group] || []);
  return Array.from(new Set(
    grouped.map((unit) => normalizeNutritionReferenceId(unit)).filter(Boolean)
  ));
}

const BASE_COMMON_ADJECTIVES = buildDefaultBaseCommonAdjectives();
const PROTECTED_ADJECTIVES = new Set(buildDefaultProtectedAdjectives());

const COMMON_UNITS = new Set(BASE_COMMON_UNITS);
const COMMON_ADJECTIVES = new Set(BASE_COMMON_ADJECTIVES);
const CUSTOM_UNITS = new Set();
const CUSTOM_ADJECTIVES = new Set();
let commonUnitsInitializationPromise = null;
let commonAdjectivesInitializationPromise = null;
let ignoredMarkersInitializationPromise = null;

function applyCommonUnitSets(commonUnits = []) {
  COMMON_UNITS.clear();
  commonUnits.forEach((entry) => COMMON_UNITS.add(entry));
}

export async function initializeCommonUnitsFromFirebase({ forceReload = false } = {}) {
  if (commonUnitsInitializationPromise && !forceReload) {
    return commonUnitsInitializationPromise;
  }

  commonUnitsInitializationPromise = (async () => {
    const defaultBase = Array.from(new Set([...BASE_COMMON_UNITS, ...buildDefaultBaseCommonUnits()]));

    try {
      const snap = await getDoc(doc(db, 'commonTerms', 'commonUnits'));
      if (!snap.exists()) {
        applyCommonUnitSets(defaultBase);
        return;
      }

      const data = snap.data() || {};
      const loadedByGroup = Object.entries(COMMON_UNIT_GROUP_CONFIG).reduce((acc, [group, groupConfig]) => {
        const normalizedFieldValues = Array.isArray(data[groupConfig.normalizedField])
          ? data[groupConfig.normalizedField]
          : [];
        acc[group] = normalizedFieldValues;
        return acc;
      }, {});

      const hasConfiguredFields = BASE_UNIT_GROUPS
        .some((group) => Array.isArray(data[COMMON_UNIT_GROUP_CONFIG[group].normalizedField]));

      const loadedBase = BASE_UNIT_GROUPS
        .flatMap((group) => loadedByGroup[group] || []);

      // Die gepflegten Gruppen ergänzen die Grundliste, sie ersetzen sie nicht: Stand am
      // 17.12.2026 enthielt commonTerms/commonUnits nur „kg“, danach galten ml, g, EL, Beutel
      // usw. außerhalb der Admin-Seite nicht mehr als Einheit („1000 ml Wasser“ → Zutat „ml Wasser“).
      applyCommonUnitSets(hasConfiguredFields ? [...defaultBase, ...loadedBase] : defaultBase);
    } catch (error) {
      console.error('Error loading common units for ingredient matching:', error);
      applyCommonUnitSets(defaultBase);
    }
  })();

  return commonUnitsInitializationPromise;
}

function applyCommonAdjectiveSets(commonAdjectives = [], protectedAdjectives = []) {
  COMMON_ADJECTIVES.clear();
  commonAdjectives.forEach((entry) => COMMON_ADJECTIVES.add(entry));

  PROTECTED_ADJECTIVES.clear();
  protectedAdjectives.forEach((entry) => PROTECTED_ADJECTIVES.add(entry));
}

function applyIgnoredMarkerSets(markers = []) {
  IGNORED_INGREDIENT_MARKERS.clear();
  markers.forEach((entry) => IGNORED_INGREDIENT_MARKERS.add(entry));
}

export async function initializeCommonAdjectivesFromFirebase({ forceReload = false } = {}) {
  if (commonAdjectivesInitializationPromise && !forceReload) {
    return commonAdjectivesInitializationPromise;
  }

  commonAdjectivesInitializationPromise = (async () => {
    const defaultBase = buildDefaultBaseCommonAdjectives();
    const defaultProtected = buildDefaultProtectedAdjectives();

    try {
      const snap = await getDoc(doc(db, 'commonTerms', 'commonAdjectives'));
      if (!snap.exists()) {
        applyCommonAdjectiveSets(defaultBase, defaultProtected);
        return;
      }

      const data = snap.data() || {};
      const loadedByGroup = Object.entries(COMMON_ADJECTIVE_GROUP_CONFIG).reduce((acc, [group, groupConfig]) => {
        const normalizedFieldValues = Array.isArray(data[groupConfig.normalizedField])
          ? data[groupConfig.normalizedField]
          : [];
        acc[group] = expandNormalizedAdjectives(normalizedFieldValues);
        return acc;
      }, {});
      const hasConfiguredBaseFields = BASE_ADJECTIVE_GROUPS
        .some((group) => Array.isArray(data[COMMON_ADJECTIVE_GROUP_CONFIG[group].normalizedField]));
      const hasConfiguredProtectedField = Array.isArray(
        data[COMMON_ADJECTIVE_GROUP_CONFIG.protected.normalizedField]
      );

      const loadedBase = BASE_ADJECTIVE_GROUPS
        .flatMap((group) => loadedByGroup[group] || []);
      const loadedProtected = loadedByGroup.protected || [];

      // Wie bei den Einheiten ergänzen die gepflegten Gruppen die Grundliste. Die geschützten
      // Adjektive bleiben eine bewusste Auswahl: Wer „weiß“ aus „Geschützt“ entfernt, will es
      // beim Matching weglassen.
      applyCommonAdjectiveSets(
        hasConfiguredBaseFields ? [...defaultBase, ...loadedBase] : defaultBase,
        hasConfiguredProtectedField ? loadedProtected : defaultProtected
      );
    } catch (error) {
      console.error('Error loading common adjectives for ingredient matching:', error);
      applyCommonAdjectiveSets(defaultBase, defaultProtected);
    }
  })();

  return commonAdjectivesInitializationPromise;
}

export async function initializeIgnoredMarkersFromFirebase({ forceReload = false } = {}) {
  if (ignoredMarkersInitializationPromise && !forceReload) {
    return ignoredMarkersInitializationPromise;
  }

  ignoredMarkersInitializationPromise = (async () => {
    const defaultBase = [...DEFAULT_IGNORED_MARKERS];

    try {
      const snap = await getDoc(doc(db, 'commonTerms', 'ignoredTerms'));
      if (!snap.exists()) {
        applyIgnoredMarkerSets(defaultBase);
        return;
      }

      const data = snap.data() || {};
      const normalizedTerms = Array.isArray(data.normalizedTerms)
        ? data.normalizedTerms
        : [];

      applyIgnoredMarkerSets(normalizedTerms.length > 0 ? normalizedTerms : defaultBase);
    } catch (error) {
      console.error('Error loading ignored markers for ingredient matching:', error);
      applyIgnoredMarkerSets(defaultBase);
    }
  })();

  return ignoredMarkersInitializationPromise;
}

// Best-effort background initialization: runtime calls continue to work with defaults
// if Firebase is temporarily unavailable.
if (process.env.NODE_ENV !== 'test') {
  initializeCommonUnitsFromFirebase().catch((error) => {
    console.warn('Common units background initialization failed. Falling back to defaults.', error);
  });
  initializeCommonAdjectivesFromFirebase().catch((error) => {
    console.warn('Common adjective background initialization failed. Falling back to defaults.', error);
  });
  initializeIgnoredMarkersFromFirebase().catch((error) => {
    console.warn('Ignored marker background initialization failed. Falling back to defaults.', error);
  });
}

function normalizeMatchingTokens(entries = []) {
  if (!Array.isArray(entries)) return [];
  return entries
    .map((entry) => normalizeNutritionReferenceId(entry))
    .filter(Boolean);
}

export function setCustomIngredientMatchingTerms({ units = [], adjectives = [] } = {}) {
  CUSTOM_UNITS.clear();
  CUSTOM_ADJECTIVES.clear();
  normalizeMatchingTokens(units).forEach((unit) => CUSTOM_UNITS.add(unit));
  normalizeMatchingTokens(adjectives).forEach((adjective) => CUSTOM_ADJECTIVES.add(adjective));
}

function levenshteinDistance(a, b) {
  if (a === b) return 0;
  if (!a) return b.length;
  if (!b) return a.length;

  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }

  return dp[a.length][b.length];
}

function similarityFromNormalized(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const distance = levenshteinDistance(a, b);
  return Math.max(0, 1 - (distance / Math.max(a.length, b.length)));
}

function sanitizeIngredientNameForIdMatching(name) {
  const normalizedName = String(name || '')
    .replace(/\([^()]*\)/g, ' ')
    .split(/\s+/)
    .filter((token) => {
      const normalized = normalizeNutritionReferenceId(token);
      if (!normalized) return false;
      if (IGNORED_INGREDIENT_MARKERS.has(normalized)) return false;
      if (!PROTECTED_ADJECTIVES.has(normalized) && COMMON_ADJECTIVES.has(normalized)) return false;
      if (!PROTECTED_ADJECTIVES.has(normalized) && CUSTOM_ADJECTIVES.has(normalized)) return false;
      return true;
    })
    .join(' ')
    .trim();

  return normalizedName.replace(/^,+|,+$/g, '');
}

export function normalizeIngredientNameForIdMatching(name) {
  return sanitizeIngredientNameForIdMatching(name);
}

function getIgnoredWordsConfidenceAdjustment({
  ignoredWordCount = 0,
  ingredientWordCount = 0,
  exactMatch = false,
  similarity = 0,
}) {
  const MAX_AMBIGUITY_PENALTY = 0.08;
  const STRONG_FUZZY_MATCH_THRESHOLD = 0.85;
  const MAX_STABILITY_BONUS = 0.04;
  const STABILITY_BONUS_PER_IGNORED_WORD = 0.02;

  if (ignoredWordCount === 0 || exactMatch) return 0;

  const minOneIngredientWordCount = Math.max(1, ingredientWordCount);
  const ignoredWordDenominator = ignoredWordCount + minOneIngredientWordCount;
  const ignoredWordRatio = ignoredWordCount / ignoredWordDenominator;
  // Scale uncertainty from ignored words to a maximum penalty of 8 percentage points.
  const ambiguityPenalty = ignoredWordRatio * MAX_AMBIGUITY_PENALTY;
  // Add a small stability bonus for strong fuzzy matches despite ignored words.
  const stabilityBonus = similarity >= STRONG_FUZZY_MATCH_THRESHOLD
    ? Math.min(MAX_STABILITY_BONUS, ignoredWordCount * STABILITY_BONUS_PER_IGNORED_WORD)
    : 0;

  return stabilityBonus - ambiguityPenalty;
}

function normalizeVulgarFractions(text) {
  if (!text || typeof text !== 'string') return text;
  let result = text.replace(
    DIGIT_VULGAR_FRACTION_REGEX,
    (_, whole, fractionChar) => {
      const asciiFraction = VULGAR_FRACTIONS[fractionChar];
      if (!asciiFraction) return `${whole}${fractionChar}`;
      const [numerator, denominator] = asciiFraction.split('/').map(Number);
      return String(Number(whole) + (numerator / denominator));
    }
  );
  result = result.replace(
    VULGAR_FRACTION_WITH_SUFFIX_REGEX,
    '$1 $2'
  );
  return result.replace(
    VULGAR_FRACTION_REGEX,
    (match) => VULGAR_FRACTIONS[match]
  );
}

export function parseIngredientNameAndUnit(ingredientText) {
  const raw = normalizeVulgarFractions(String(ingredientText || '').trim());
  if (!raw) return { quantity: null, name: '', unit: null };

  // Match range prefix with mixed-number support, e.g. "3 3/4-5", "1 1/2-2", "3-4"
  const QUANTITY_PATTERN_STR = '(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?)';
  const rangePrefix = raw.match(
    new RegExp(`^(${QUANTITY_PATTERN_STR})\\s*[-–]\\s*(${QUANTITY_PATTERN_STR})\\s+`)
  );
  if (rangePrefix) {
    const afterRange = raw.slice(rangePrefix[0].length).trim();
    const parseQty = (s) => {
      s = s.trim();
      const mixed = s.match(/^(\d+)\s+(\d+)\/(\d+)$/);
      if (mixed) return parseInt(mixed[1], 10) + parseInt(mixed[2], 10) / parseInt(mixed[3], 10);
      const frac = s.match(/^(\d+)\/(\d+)$/);
      if (frac) return parseInt(frac[1], 10) / parseInt(frac[2], 10);
      return parseFloat(s.replace(',', '.'));
    };
    // Check if afterRange starts with a known unit (e.g. "TL Salz" → unit=TL, name=Salz)
    const afterTokens = afterRange.split(/\s+/).filter(Boolean);
    const firstToken = afterTokens[0] || '';
    const normalizedFirst = normalizeNutritionReferenceId(firstToken);
    let unitVal = null;
    let nameVal = afterRange;
    if (firstToken && (COMMON_UNITS.has(normalizedFirst) || CUSTOM_UNITS.has(normalizedFirst))) {
      unitVal = firstToken;
      nameVal = afterTokens.slice(1).join(' ').trim() || firstToken;
    }
    return {
      quantity: parseQty(rangePrefix[1]),
      quantityMax: parseQty(rangePrefix[2]),
      name: nameVal,
      unit: unitVal,
    };
  }

  const numericPrefixMatch = raw.match(/^(\d+(?:[.,]\d+)?(?:\/\d+(?:[.,]\d+)?)?)\s*(\S+)?\s*(.*)$/);
  if (!numericPrefixMatch) {
    return { quantity: null, name: raw, unit: null };
  }

  const rawQuantityStr = numericPrefixMatch[1];
  let parsedQuantity = null;
  if (rawQuantityStr.includes('/')) {
    const parts = rawQuantityStr.split('/');
    const num = parseFloat(parts[0].replace(',', '.'));
    const den = parseFloat(parts[1].replace(',', '.'));
    if (!isNaN(num) && !isNaN(den) && den !== 0) parsedQuantity = num / den;
  } else {
    const n = parseFloat(rawQuantityStr.replace(',', '.'));
    if (!isNaN(n)) parsedQuantity = n;
  }

  const possibleUnit = (numericPrefixMatch[2] || '').trim();
  const rest = (numericPrefixMatch[3] || '').trim();
  const normalizedUnit = normalizeNutritionReferenceId(possibleUnit);
  if (possibleUnit && (COMMON_UNITS.has(normalizedUnit) || CUSTOM_UNITS.has(normalizedUnit))) {
    return { quantity: parsedQuantity, name: rest || possibleUnit || raw, unit: possibleUnit };
  }

  // If the first token after the number is a known adjective, scan further tokens for
  // a unit (skipping any additional adjectives), e.g. "1 gestrichener Esslöffel Zucker".
  if (possibleUnit && (COMMON_ADJECTIVES.has(normalizedUnit) || CUSTOM_ADJECTIVES.has(normalizedUnit))) {
    const remainingTokens = rest.split(/\s+/).filter(Boolean);
    for (let i = 0; i < remainingTokens.length; i++) {
      const token = remainingTokens[i];
      const normalized = normalizeNutritionReferenceId(token);
      if (COMMON_ADJECTIVES.has(normalized) || CUSTOM_ADJECTIVES.has(normalized)) {
        continue;
      }
      if (COMMON_UNITS.has(normalized) || CUSTOM_UNITS.has(normalized)) {
        const name = remainingTokens.slice(i + 1).join(' ').trim() || token;
        return { quantity: parsedQuantity, name, unit: token };
      }
      // First non-adjective, non-unit token found – no unit in this ingredient.
      break;
    }
    // No unit found: return only the non-adjective tokens as the ingredient name.
    const allTokens = [possibleUnit, ...remainingTokens];
    const nonAdjectiveTokens = allTokens.filter((token) => {
      const normalized = normalizeNutritionReferenceId(token);
      return !COMMON_ADJECTIVES.has(normalized) && !CUSTOM_ADJECTIVES.has(normalized);
    });
    const name = nonAdjectiveTokens.join(' ').trim() || allTokens.join(' ').trim() || raw;
    return { quantity: parsedQuantity, name, unit: null };
  }

  const withoutAmount = raw.replace(/^(\d+(?:[.,]\d+)?(?:\/\d+(?:[.,]\d+)?)?)\s+/, '').trim();
  return { quantity: parsedQuantity, name: withoutAmount || raw, unit: null };
}

export function getIngredientIdSuggestions(ingredientText, nutritionReferenceRows = []) {
  const { name, unit } = parseIngredientNameAndUnit(ingredientText);
  const normalizedIngredientName = normalizeNutritionReferenceId(normalizeIngredientNameForIdMatching(name));
  const normalizedIngredientUnit = normalizeNutritionReferenceId(unit || '');
  if (!normalizedIngredientName) return [];
  const { ignoredWords, ingredientWords } = classifyIngredientWords(ingredientText);
  const ignoredWordCount = ignoredWords.length;
  const ingredientWordCount = ingredientWords.length;

  const candidates = nutritionReferenceRows
    .map((row) => {
      const ingredientID = String(row?.ingredientID || row?.id || '').trim();
      if (!ingredientID) return null;
      const displayName = String(
        row?.displayName
        || row?.Anzeigename
        || row?.name
        || (Array.isArray(row?.synonyms) ? row.synonyms[0] : '')
        || ingredientID
      ).trim() || ingredientID;

      const normalizedTokens = [
        normalizeNutritionReferenceId(ingredientID),
        ...(Array.isArray(row?.synonyms) ? row.synonyms : []).map((entry) => normalizeNutritionReferenceId(entry)),
      ].filter(Boolean);
      if (normalizedTokens.length === 0) return null;

      const exactMatch = normalizedTokens.includes(normalizedIngredientName);
      const similarity = normalizedTokens.reduce((best, token) => (
        Math.max(best, similarityFromNormalized(normalizedIngredientName, token))
      ), 0);

      const possibleUnits = Array.isArray(row?.possibleUnits)
        ? row.possibleUnits.map((entry) => normalizeNutritionReferenceId(entry)).filter(Boolean)
        : [];
      const unitMatch = Boolean(
        normalizedIngredientUnit &&
        possibleUnits.length > 0 &&
        possibleUnits.includes(normalizedIngredientUnit)
      );

      let score = exactMatch ? 1 : similarity * 0.9;
      if (!exactMatch && unitMatch) {
        score = Math.min(0.99, score + 0.1);
      }
      const ignoredWordsAdjustment = getIgnoredWordsConfidenceAdjustment({
        ignoredWordCount,
        ingredientWordCount,
        exactMatch,
        similarity,
      });
      if (!exactMatch && ignoredWordsAdjustment !== 0) {
        score = Math.max(0, Math.min(1, score + ignoredWordsAdjustment));
      }

      return {
        ingredientID,
        displayName,
        confidencePercent: Math.round(score * 100),
        score,
      };
    })
    .filter(Boolean)
    .filter((entry) => entry.confidencePercent >= 35)
    .sort((a, b) => b.score - a.score || a.ingredientID.localeCompare(b.ingredientID, 'de', { sensitivity: 'base' }));

  const deduplicated = [];
  const seen = new Set();
  for (const candidate of candidates) {
    if (seen.has(candidate.ingredientID)) continue;
    seen.add(candidate.ingredientID);
    deduplicated.push(candidate);
    if (deduplicated.length >= 5) break;
  }

  return deduplicated;
}

/**
 * Picks the suggestion that should be auto-assigned without asking the user, or null if
 * the match remains ambiguous.
 *
 * A unique top-scoring 100%-confidence suggestion is always auto-assignable. When several
 * candidates tie at 100% (e.g. "Paprikapulver" matching both "Paprika" and "Paprika
 * rosenscharf" because the same word is registered as a synonym on both), the tie is
 * resolved automatically only if exactly one of the tied candidates is flagged as the
 * `isDefaultVariant` in nutritionReferenceRows – otherwise the ambiguity still requires a
 * manual decision (see useIngredientIDMatching / IngredientIDSelect).
 */
export function resolveAutoAssignableSuggestion(suggestions = [], nutritionReferenceRows = []) {
  const top = suggestions[0];
  if (!top || top.confidencePercent !== 100) return null;

  const tiedAt100 = suggestions.filter((entry) => entry.confidencePercent === 100);
  if (tiedAt100.length === 1) return top;

  const defaultVariants = tiedAt100.filter((entry) => {
    const row = nutritionReferenceRows.find(
      (candidate) => String(candidate?.ingredientID || candidate?.id || '').trim() === entry.ingredientID
    );
    return row?.isDefaultVariant === true;
  });

  return defaultVariants.length === 1 ? defaultVariants[0] : null;
}

/**
 * Returns a copy of rawIngredients with ingredientID auto-assigned for any ingredient
 * that has an unambiguous 100% match in nutritionReferenceRows (see
 * resolveAutoAssignableSuggestion). Ambiguous or unmatched ingredients are left unchanged.
 */
export function getAutoAssignedIngredients(rawIngredients = [], nutritionReferenceRows = []) {
  const updatedIngredients = [...rawIngredients];
  let autoAssigned = 0;

  rawIngredients.forEach((item, index) => {
    const ingredientItem = typeof item === 'string' ? { type: 'ingredient', text: item } : item;
    if (!ingredientItem || ingredientItem.type === 'heading' || typeof ingredientItem.text !== 'string') return;
    if (ingredientItem.ignoreNutritionCalculation === true) return;
    if (decodeRecipeLink(ingredientItem.text)) return;

    const existingIngredientID = String(ingredientItem.ingredientID || '').trim();
    if (existingIngredientID) {
      const idStillValid = nutritionReferenceRows.some(
        (row) => String(row?.ingredientID || '').trim() === existingIngredientID
      );
      if (idStillValid) return;
    }

    const suggestions = getIngredientIdSuggestions(ingredientItem.text, nutritionReferenceRows);
    const resolved = resolveAutoAssignableSuggestion(suggestions, nutritionReferenceRows);

    if (resolved) {
      const nextItem =
        typeof item === 'string'
          ? { type: 'ingredient', text: item, ingredientID: resolved.ingredientID }
          : { ...item, ingredientID: resolved.ingredientID };
      updatedIngredients[index] = nextItem;
      autoAssigned += 1;
    }
  });

  return { updatedIngredients, autoAssigned };
}

/**
 * Computes the Firestore write plan for the "Synonym lernen" checkbox in the ambiguous-
 * ingredient dialog (IngredientIDSelect / RecipeDetail / AppCallsPage).
 *
 * - For a fuzzy match (<100%), the user's chosen ingredientID gains the parsed ingredient
 *   name as a new synonym (and its unit as a new possibleUnit), so the same wording matches
 *   exactly next time.
 * - For a 100%-confidence entry that still reached this dialog, the top score must have been
 *   tied across multiple candidates (a unique 100% match is auto-assigned upstream and never
 *   reaches here). The ambiguous word is removed from the synonym lists of the rejected
 *   candidates so it becomes a unique exact match for the chosen ingredient from now on – the
 *   same tie will no longer occur for this word. A candidate's own canonical ingredientID is
 *   never touched, only entries in its `synonyms` array.
 *
 * @param {object} params
 * @param {Array<{index:number, ingredient:string, suggestions:Array, selectedIngredientID:string}>} params.resolvedEntries
 * @param {object} [params.learnSynonyms] - map of entry.index -> boolean (checkbox state)
 * @param {Array} [params.nutritionReferenceRows]
 * @returns {{ additions: Map<string,{synonyms:Set<string>, possibleUnits:Set<string>}>, removals: Map<string,Set<string>> }}
 */
export function buildIngredientMatchLearningPlan({
  resolvedEntries = [],
  learnSynonyms = {},
  nutritionReferenceRows = [],
} = {}) {
  const additions = new Map();
  const removals = new Map();

  const getAddition = (ingredientID) => {
    if (!additions.has(ingredientID)) {
      additions.set(ingredientID, { synonyms: new Set(), possibleUnits: new Set() });
    }
    return additions.get(ingredientID);
  };
  const getRemoval = (ingredientID) => {
    if (!removals.has(ingredientID)) {
      removals.set(ingredientID, new Set());
    }
    return removals.get(ingredientID);
  };

  resolvedEntries.forEach(({ index, ingredient, suggestions = [], selectedIngredientID }) => {
    if (!selectedIngredientID) return;
    if (learnSynonyms?.[index] === false) return;

    const selectedSuggestion = suggestions.find((entry) => entry.ingredientID === selectedIngredientID);
    if (!selectedSuggestion) return;

    if (selectedSuggestion.confidencePercent < 100) {
      const { name, unit } = parseIngredientNameAndUnit(ingredient);
      const parsedSynonym = normalizeIngredientNameForIdMatching(name);
      const parsedUnit = String(unit || '').trim();

      if (parsedSynonym && parsedSynonym.length >= 3) {
        getAddition(selectedIngredientID).synonyms.add(parsedSynonym);
      }
      if (parsedUnit) {
        getAddition(selectedIngredientID).possibleUnits.add(parsedUnit);
      }
      return;
    }

    const tiedAt100 = suggestions.filter((entry) => entry.confidencePercent === 100);
    if (tiedAt100.length <= 1) return;

    const { name } = parseIngredientNameAndUnit(ingredient);
    const normalizedIngredientName = normalizeNutritionReferenceId(normalizeIngredientNameForIdMatching(name));
    if (!normalizedIngredientName) return;

    tiedAt100
      .filter((candidate) => candidate.ingredientID !== selectedIngredientID)
      .forEach((loser) => {
        // Never touch a row whose own canonical ingredientID equals the ambiguous word –
        // that would require renaming a stable identifier, which is out of scope here.
        if (normalizeNutritionReferenceId(loser.ingredientID) === normalizedIngredientName) return;

        const row = nutritionReferenceRows.find(
          (candidate) => String(candidate?.ingredientID || candidate?.id || '').trim() === loser.ingredientID
        );
        const matchingSynonym = (Array.isArray(row?.synonyms) ? row.synonyms : []).find(
          (synonym) => normalizeNutritionReferenceId(synonym) === normalizedIngredientName
        );
        if (matchingSynonym) {
          getRemoval(loser.ingredientID).add(matchingSynonym);
        }
      });
  });

  return { additions, removals };
}

/**
 * Returns true if the recipe has at least one ingredient (that is not a heading
 * and not explicitly ignored) without a valid ingredientID.
 */
export function hasMissingIngredientIDs(recipe, nutritionReferenceRows = []) {
  const rawIngredients = Array.isArray(recipe?.zutaten)
    ? recipe.zutaten
    : Array.isArray(recipe?.ingredients)
    ? recipe.ingredients
    : [];

  const validIds =
    nutritionReferenceRows.length > 0
      ? new Set(
          nutritionReferenceRows
            .map((row) => String(row?.ingredientID || '').trim())
            .filter(Boolean)
        )
      : null;

  return rawIngredients.some((item) => {
    const ingredientItem = typeof item === 'string' ? { type: 'ingredient', text: item } : item;
    if (!ingredientItem || ingredientItem.type === 'heading') return false;
    if (typeof ingredientItem.text !== 'string' || !ingredientItem.text.trim()) return false;
    if (decodeRecipeLink(ingredientItem.text)) return false;
    if (ingredientItem.ignoreNutritionCalculation === true) return false;
    const id = String(ingredientItem.ingredientID || '').trim();
    if (!id) return true;
    if (validIds) {
      return !validIds.has(id);
    }
    return false;
  });
}

/**
 * Classifies the words of an ingredient text into semantic categories used during
 * ingredient-ID matching.  Useful for explaining the parsing result to the user.
 *
 * @param {string} ingredientText - Raw ingredient string
 * @returns {{
 *   amount: string|null,
 *   unit: string|null,
 *   ingredientWords: string[],
 *   ignoredWords: string[]
 * }}
 */
export function classifyIngredientWords(ingredientText) {
  const rawText = String(ingredientText || '').trim();
  if (!rawText) {
    return { amount: null, unit: null, ingredientWords: [], ignoredWords: [] };
  }

  const { quantity, name, unit } = parseIngredientNameAndUnit(rawText);

  // Use the first whitespace-delimited token as the displayed amount when a
  // numeric quantity was detected (covers digits, fractions and vulgar fractions).
  const firstWord = rawText.split(/\s+/)[0] || '';
  const amount = quantity !== null && /^[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅐⅛⅜⅝⅞⅑⅒\d]/u.test(firstWord)
    ? firstWord
    : null;

  // Collect any adjectives that appear in the raw text between the amount token and
  // the unit/name.  parseIngredientNameAndUnit strips these from the returned name
  // when it skips them to locate a unit, so they must be gathered here from the
  // original text to ensure they are still reported as ignoredWords.
  const ignoredWords = [];
  if (amount !== null) {
    const tokensAfterAmount = rawText.split(/\s+/).filter(Boolean).slice(1);
    for (const token of tokensAfterAmount) {
      const normalized = normalizeNutritionReferenceId(token);
      if (!PROTECTED_ADJECTIVES.has(normalized) && (COMMON_ADJECTIVES.has(normalized) || CUSTOM_ADJECTIVES.has(normalized))) {
        ignoredWords.push(token);
      } else {
        break;
      }
    }
  }

  // Classify words inside the name part:
  // – parenthesised segments are always treated as ignored
  // – remaining tokens are checked against adjective / marker sets
  const rawName = String(name || '');

  const nameWithoutParens = rawName.replace(/\(([^()]*)\)/g, (match) => {
    const inner = match.slice(1, -1).trim();
    if (inner) ignoredWords.push(match);
    return ' ';
  });

  const ingredientWords = [];
  nameWithoutParens.split(/\s+/).filter(Boolean).forEach((token) => {
    const cleanedToken = token.replace(/^,+|,+$/g, '');
    if (!cleanedToken) return;
    const normalized = normalizeNutritionReferenceId(cleanedToken);
    if (!normalized || IGNORED_INGREDIENT_MARKERS.has(normalized)) {
      ignoredWords.push(cleanedToken);
    } else if (!PROTECTED_ADJECTIVES.has(normalized) && (COMMON_ADJECTIVES.has(normalized) || CUSTOM_ADJECTIVES.has(normalized))) {
      ignoredWords.push(cleanedToken);
    } else {
      ingredientWords.push(cleanedToken);
    }
  });

  return {
    amount,
    unit: unit || null,
    ingredientWords,
    ignoredWords,
  };
}

export function buildPendingNutritionReferenceDraft(ingredientText, nutritionReferenceRows = []) {
  const { name, unit } = parseIngredientNameAndUnit(ingredientText);
  const displayName = String(normalizeIngredientNameForIdMatching(name) || String(name || '').trim()).trim();
  const canonicalKey = normalizeNutritionReferenceId(displayName);
  if (!canonicalKey) return null;

  const usedIds = new Set(
    nutritionReferenceRows
      .map((row) => String(row?.ingredientID || row?.id || '').trim().toLowerCase())
      .filter(Boolean)
  );

  let ingredientID = canonicalKey;
  let suffix = 2;
  while (usedIds.has(ingredientID.toLowerCase())) {
    ingredientID = `${canonicalKey}-${suffix}`;
    suffix += 1;
  }

  return {
    canonicalKey,
    ingredientID,
    displayName,
    synonyms: [displayName],
    possibleUnits: unit ? [String(unit).trim()].filter(Boolean) : [],
  };
}

/**
 * Fuzzy-Typeahead über die Zutaten-Referenz: findet ingredientIDs zu einer
 * (unvollständigen oder leicht falsch geschriebenen) Eingabe. Geprüft werden
 * ID, Anzeigename und Synonyme; Umlaute/Groß-Kleinschreibung sind egal.
 * Rangfolge: exakt > Präfix > Teilstring > Tippfehler-Ähnlichkeit (je Wort).
 * @returns {Array<{ingredientID: string, displayName: string, score: number}>}
 */
export function searchIngredientIds(query, nutritionReferenceRows = [], limit = 8) {
  const q = normalizeNutritionReferenceId(query);
  if (!q) return [];

  const scoreToken = (token) => {
    if (!token) return 0;
    if (token === q) return 1;
    if (token.startsWith(q)) return 0.95;
    if (token.split(/[\s,_-]+/).some((word) => word.startsWith(q))) return 0.9;
    if (q.length >= 2 && token.includes(q)) return 0.8;
    const words = [token, ...token.split(/[\s,_-]+/)];
    const best = words.reduce((max, word) => {
      // Präfix gleicher Länge vergleichen, damit "spargl" zu "spargel" passt.
      const part = word.slice(0, Math.max(q.length, 1));
      return Math.max(max, similarityFromNormalized(q, word), similarityFromNormalized(q, part));
    }, 0);
    return best >= 0.6 ? best * 0.75 : 0;
  };

  const seen = new Set();
  return nutritionReferenceRows
    .map((row) => {
      const ingredientID = String(row?.ingredientID || row?.id || '').trim();
      if (!ingredientID || seen.has(ingredientID)) return null;
      seen.add(ingredientID);
      const displayName = String(row?.displayName || row?.Anzeigename || row?.name || ingredientID).trim();
      const tokens = [
        ingredientID,
        displayName,
        ...(Array.isArray(row?.synonyms) ? row.synonyms : []),
      ].map((t) => normalizeNutritionReferenceId(t));
      const score = tokens.reduce((max, t) => Math.max(max, scoreToken(t)), 0);
      return score > 0 ? { ingredientID, displayName, score } : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score
      || a.ingredientID.length - b.ingredientID.length
      || a.ingredientID.localeCompare(b.ingredientID, 'de', { sensitivity: 'base' }))
    .slice(0, limit);
}
