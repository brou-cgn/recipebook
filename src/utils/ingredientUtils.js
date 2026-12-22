/**
 * Ingredient Formatting Utilities
 * Provides utilities for formatting and normalizing ingredient text
 */

import { decodeRecipeLink } from './recipeLinks';

/**
 * Returns the greatest common divisor of two non-negative integers.
 * @param {number} a
 * @param {number} b
 * @returns {number}
 */
function gcd(a, b) {
  a = Math.abs(Math.round(a));
  b = Math.abs(Math.round(b));
  while (b) {
    const t = b;
    b = a % b;
    a = t;
  }
  return a;
}

/**
 * Converts a decimal number to a fully-reduced fraction string.
 * Returns the fraction string when a clean representation is found
 * using common cooking denominators (up to 10), or null otherwise.
 * Whole numbers are returned as plain integer strings.
 * Mixed numbers are formatted as "whole fractional" (e.g. "1 1/2").
 *
 * Examples:
 *   0.5   → "1/2"
 *   0.25  → "1/4"
 *   0.75  → "3/4"
 *   1.5   → "1 1/2"
 *   0.333 → "1/3"
 *   0.1   → "1/10"
 *   0.15  → null  (no clean fraction)
 *
 * @param {number} decimal - The decimal number to convert
 * @returns {string|null} - Fraction string or null if no clean representation exists
 */
export function decimalToFraction(decimal) {
  if (typeof decimal !== 'number' || isNaN(decimal) || !isFinite(decimal)) return null;
  if (decimal < 0) return null;

  if (decimal % 1 === 0) return decimal.toString();

  const wholePart = Math.floor(decimal);
  const fractionalPart = decimal - wholePart;

  const maxDenominator = 10;
  const tolerance = 0.005;

  for (let denom = 2; denom <= maxDenominator; denom++) {
    const numerator = Math.round(fractionalPart * denom);
    if (Math.abs(numerator / denom - fractionalPart) < tolerance) {
      const g = gcd(numerator, denom);
      const simplifiedNum = numerator / g;
      const simplifiedDenom = denom / g;

      if (simplifiedDenom === 1) {
        return (wholePart + simplifiedNum).toString();
      }

      const fractionStr = `${simplifiedNum}/${simplifiedDenom}`;
      return wholePart > 0 ? `${wholePart} ${fractionStr}` : fractionStr;
    }
  }

  return null;
}

/**
 * Replaces decimal numbers in an ingredient string with fully-reduced fractions.
 * Numbers already written as fractions (e.g. "1/2") are left unchanged.
 * Whole numbers are left unchanged.
 *
 * Examples:
 *   "0,5 l Milch"     → "1/2 l Milch"
 *   "1.5 EL Öl"       → "1 1/2 EL Öl"
 *   "0,25 TL Salz"    → "1/4 TL Salz"
 *   "1/2 TL Salz"     → "1/2 TL Salz"  (unchanged)
 *   "200 g Mehl"      → "200 g Mehl"   (unchanged)
 *
 * @param {string} ingredient - The ingredient text to format
 * @returns {string} - The formatted ingredient text
 */
export function formatIngredientAsFraction(ingredient) {
  if (!ingredient || typeof ingredient !== 'string') return ingredient;

  // Match decimal numbers (with . or ,) that appear at the start of the string
  // or after whitespace, and are not followed by a hyphen (to avoid matching
  // version numbers or range expressions like "3.14-based").
  return ingredient.replace(/(^|\s)(\d+[.,]\d+)(?!-)/g, (match, space, number) => {
    const value = parseFloat(number.replace(',', '.'));
    const fraction = decimalToFraction(value);
    return space + (fraction !== null ? fraction : number);
  });
}

// Common units to recognize (case-insensitive)
// German and international units
const UNITS = [
  'ml', 'l', 'g', 'kg', 'mg',
  'EL', 'TL', 'Tl', 'El',  // Esslöffel, Teelöffel variants
  'Esslöffel', 'Teelöffel', // Full German names
  'Prise', 'Prisen',
  'Tasse', 'Tassen',
  'Becher',
  'Stück', 'Stk',
  'Bund',
  'Pck', 'Pkg',
  'Dose', 'Dosen',
  'cl', 'dl',
  'tsp', 'tbsp',
  'cup', 'oz', 'lb',
  'piece', 'pinch'
];

// Cache for dynamically loaded units
let cachedUnits = null;

/**
 * Get recognized units dynamically from Firestore (with fallback to UNITS)
 * @returns {Promise<string[]>}
 */
export async function getRecognizedUnits() {
  if (!cachedUnits) {
    try {
      const { getAvailableUnits } = await import('./customLists');
      cachedUnits = await getAvailableUnits();
    } catch (error) {
      console.error('Error loading units from Firestore, using defaults:', error);
      cachedUnits = [...UNITS];
    }
  }
  return cachedUnits;
}

/**
 * Invalidate the units cache (call after updating units in settings)
 */
export function invalidateUnitsCache() {
  cachedUnits = null;
}

/**
 * Formats an ingredient string to ensure proper spacing between numbers and units
 * Examples:
 *   "100ml" -> "100 ml"
 *   "250g" -> "250 g"
 *   "2EL" -> "2 EL"
 *   "100 ml" -> "100 ml" (already formatted)
 *   "1.5kg" -> "1.5 kg"
 *   "2 1/2 Tassen" -> "2 1/2 Tassen" (already formatted)
 * 
 * @param {string} ingredient - The ingredient text to format
 * @returns {string} - The formatted ingredient text with proper spacing
 */
export function formatIngredientSpacing(ingredient) {
  if (!ingredient || typeof ingredient !== 'string') {
    return ingredient;
  }

  let formatted = ingredient;

  // Create a regex pattern that matches number followed immediately by unit
  // Number can be: integer, decimal (1.5), fraction (1/2), or mixed (2 1/2)
  // The pattern looks for:
  // - Optional whitespace at start
  // - A number (integer or decimal)
  // - NO space
  // - A unit from our list
  
  // Build regex pattern from units list
  // Sort by length (descending) to match longer units first (e.g., "Tassen" before "Tasse")
  const sortedUnits = [...UNITS].sort((a, b) => b.length - a.length);
  const unitsPattern = sortedUnits.map(unit => 
    // Escape special regex characters if any
    unit.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  ).join('|');

  // Match: number (integer or decimal) followed by optional whitespace and then unit
  // Capture groups: 1=number, 2=whitespace (if any), 3=unit
  // Examples: 100ml, 1.5kg, 2EL, "100 ml" (with space)
  const regex = new RegExp(
    `(\\d+(?:[.,]\\d+)?)(\\s*)(${unitsPattern})(?=\\s|$|[^a-zA-ZäöüÄÖÜß])`,
    'gi'
  );

  // Replace matches with number + single space + unit
  formatted = formatted.replace(regex, (match, number, whitespace, unit) => {
    // Always normalize to single space between number and unit
    return `${number} ${unit}`;
  });

  return formatted;
}

/**
 * Formats an array of ingredient strings
 * @param {string[]} ingredients - Array of ingredient strings
 * @returns {string[]} - Array of formatted ingredient strings
 */
export function formatIngredients(ingredients) {
  if (!Array.isArray(ingredients)) {
    return ingredients;
  }

  return ingredients.map(ingredient => formatIngredientSpacing(ingredient));
}

/**
 * Parses a quantity string that may be a mixed number ("3 3/4"), a simple
 * fraction ("3/4"), or a decimal/integer ("3", "3.5", "3,5").
 * @param {string} str
 * @returns {number|null}
 */
function parseQuantityString(str) {
  if (!str) return null;
  str = str.trim();
  const mixed = str.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) return parseInt(mixed[1], 10) + parseInt(mixed[2], 10) / parseInt(mixed[3], 10);
  const frac = str.match(/^(\d+)\/(\d+)$/);
  if (frac) return parseInt(frac[1], 10) / parseInt(frac[2], 10);
  return parseFloat(str.replace(',', '.'));
}

const QUANTITY_PATTERN = '(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?)';

/**
 * Zahl am Anfang eines Texts, z. B. "1 Teil" -> 1, "1,5 Teelöffel" -> 1.5, "1/2" -> 0.5.
 * @param {string|null} text
 * @returns {number|null} null ohne Zahl am Anfang
 */
export function leadingQuantity(text) {
  const match = (text || '').trim().match(new RegExp(`^${QUANTITY_PATTERN}`));
  return match ? parseQuantityString(match[0]) : null;
}

/**
 * Parses an ingredient string into its amount, unit and name components.
 * Examples:
 *   "200 g Mehl"  -> { amount: 200, unit: 'g',  name: 'Mehl' }
 *   "2 EL Öl"     -> { amount: 2,   unit: 'EL', name: 'Öl' }
 *   "3 Eier"      -> { amount: 3,   unit: null, name: 'Eier' }
 *   "Salz"        -> { amount: null, unit: null, name: 'Salz' }
 * @param {string} ingredient - The ingredient string to parse
 * @returns {{ amount: number|null, unit: string|null, name: string }}
 */
export function parseIngredientPartsSync(ingredient) {
  if (!ingredient || typeof ingredient !== 'string') {
    return { amount: null, unit: null, name: ingredient || '' };
  }
  const str = ingredient.trim();

  const sortedUnits = [...UNITS].sort((a, b) => b.length - a.length);
  const unitsPattern = sortedUnits
    .map(u => u.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');

  // Match: range amount with unit, lower bound may be a mixed number
  // e.g. "3 3/4-5 EL Öl", "3-4 EL Öl", "1 1/2-2 TL Salz"
  const rangeWithUnitRegex = new RegExp(
    `^(${QUANTITY_PATTERN})\\s*[-–]\\s*(${QUANTITY_PATTERN})\\s*(${unitsPattern})\\s+(.+)$`,
    'i'
  );
  let m;
  m = str.match(rangeWithUnitRegex);
  if (m) {
    const amount    = parseQuantityString(m[1]);
    const amountMax = parseQuantityString(m[2]);
    return { amount, amountMax, unit: m[3], name: m[4] };
  }

  // Match: range amount without unit, lower bound may be a mixed number
  // e.g. "3 3/4-5 Schalotten", "3-4 Eier"
  const rangeNoUnitRegex = new RegExp(
    `^(${QUANTITY_PATTERN})\\s*[-–]\\s*(${QUANTITY_PATTERN})\\s+(.+)$`
  );
  m = str.match(rangeNoUnitRegex);
  if (m) {
    const amount    = parseQuantityString(m[1]);
    const amountMax = parseQuantityString(m[2]);
    return { amount, amountMax, unit: null, name: m[3] };
  }

  // Match: number (incl. mixed numbers) unit name
  // e.g. "200 g Mehl", "2EL Öl", "3 1/2 kg Zucker"
  const withUnitRegex = new RegExp(
    `^(${QUANTITY_PATTERN})\\s*(${unitsPattern})\\s+(.+)$`,
    'i'
  );
  m = str.match(withUnitRegex);
  if (m) {
    return { amount: parseQuantityString(m[1]), unit: m[2], name: m[3] };
  }

  // Match: number (incl. mixed numbers) name without unit
  // e.g. "3 Eier", "3 1/2 Tassen Mehl"
  const noUnitRegex = new RegExp(`^(${QUANTITY_PATTERN})\\s+(.+)$`);
  m = str.match(noUnitRegex);
  if (m) {
    return { amount: parseQuantityString(m[1]), unit: null, name: m[2] };
  }

  // No leading number found
  return { amount: null, unit: null, name: str };
}

/**
 * Parses an ingredient string using dynamically loaded units from Firestore.
 * Async version of the internal parseIngredientParts for external use.
 * @param {string} ingredient - The ingredient string to parse
 * @returns {Promise<{ amount: number|null, unit: string|null, name: string }>}
 */
export async function parseIngredientParts(ingredient) {
  if (!ingredient || typeof ingredient !== 'string') {
    return { amount: null, unit: null, name: ingredient || '' };
  }
  const str = ingredient.trim();
  const units = await getRecognizedUnits();

  const sortedUnits = [...units].sort((a, b) => b.length - a.length);
  const unitsPattern = sortedUnits
    .map(u => u.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');

  // Match: range amount with unit, lower bound may be a mixed number
  // e.g. "3 3/4-5 EL Öl", "3-4 EL Öl", "1 1/2-2 TL Salz"
  const rangeWithUnitRegex = new RegExp(
    `^(${QUANTITY_PATTERN})\\s*[-–]\\s*(${QUANTITY_PATTERN})\\s*(${unitsPattern})\\s+(.+)$`,
    'i'
  );
  let m;
  m = str.match(rangeWithUnitRegex);
  if (m) {
    const amount    = parseQuantityString(m[1]);
    const amountMax = parseQuantityString(m[2]);
    return { amount, amountMax, unit: m[3], name: m[4] };
  }

  // Match: range amount without unit, lower bound may be a mixed number
  // e.g. "3 3/4-5 Schalotten", "3-4 Eier"
  const rangeNoUnitRegex = new RegExp(
    `^(${QUANTITY_PATTERN})\\s*[-–]\\s*(${QUANTITY_PATTERN})\\s+(.+)$`
  );
  m = str.match(rangeNoUnitRegex);
  if (m) {
    const amount    = parseQuantityString(m[1]);
    const amountMax = parseQuantityString(m[2]);
    return { amount, amountMax, unit: null, name: m[3] };
  }

  // Match: number (incl. mixed numbers) unit name, e.g. "3 1/2 kg Zucker"
  const withUnitRegex = new RegExp(
    `^(${QUANTITY_PATTERN})\\s*(${unitsPattern})\\s+(.+)$`,
    'i'
  );
  m = str.match(withUnitRegex);
  if (m) {
    return { amount: parseQuantityString(m[1]), unit: m[2], name: m[3] };
  }

  // Match: number (incl. mixed numbers) name without unit
  const noUnitRegex = new RegExp(`^(${QUANTITY_PATTERN})\\s+(.+)$`);
  m = str.match(noUnitRegex);
  if (m) {
    return { amount: parseQuantityString(m[1]), unit: null, name: m[2] };
  }

  return { amount: null, unit: null, name: str };
}

// German adjective declension endings (nominativ/akkusativ/dativ, all genders).
const ADJECTIVE_DECLENSION_SUFFIXES = ['er', 'en', 'em', 'es', 'e'];

/**
 * Expands a German adjective (given in any one declined or base form) into
 * all of its common declined forms, by stripping a recognized ending (if
 * present) and reattaching every standard suffix. This lets an adjective
 * added to the Temperatur/Zustand/Größe lists in den Einstellungen (in
 * whichever single form someone happened to type) match an ingredient name
 * regardless of which form actually appears there - e.g. entering just
 * "riesig" also covers "riesige", "riesigem", "riesiger", etc.
 * @param {string} word
 * @returns {string[]} Lowercased declined forms, including the bare stem
 */
function declinedAdjectiveForms(word) {
  const stem = adjectiveStem(word);
  return ['', ...ADJECTIVE_DECLENSION_SUFFIXES].map((suffix) => stem + suffix);
}

/**
 * Lowercased form of a German adjective without its declension ending
 * ("kleine" -> "klein", "frischer" -> "frisch").
 * @param {string} word
 * @returns {string}
 */
function adjectiveStem(word) {
  const lower = String(word || '').toLowerCase();
  for (const suffix of ADJECTIVE_DECLENSION_SUFFIXES) {
    if (lower.length - suffix.length >= 2 && lower.endsWith(suffix)) {
      return lower.slice(0, lower.length - suffix.length);
    }
  }
  return lower;
}

// Stems whose ending-free form is no word ("mittlere" -> "mittler"), mapped to
// the word that goes into Bring!'s description instead.
const IRREGULAR_ADJECTIVE_BASE_FORMS = { mittler: 'mittel' };

// "Zustand" adjectives that say what to buy rather than how to prepare it
// (fresh vs. dried ginger). Like the "Größe" group they go into Bring!'s
// "Menge/Beschreibung" field instead of being dropped.
const BRING_DESCRIBED_STATE_STEMS = new Set(['frisch', 'getrocknet']);

/**
 * Loads the word rules for a Bring! export from the settings:
 * - strippedWords: dropped from the item name - the "Temperatur" adjectives,
 *   the "Zustand" adjectives except frisch/getrocknet, and the configured
 *   "ignorierte Begriffe" (taken as-is, not declined, since they're not
 *   adjectives, e.g. "optional").
 * - describedWords: moved from the item name into Bring!'s
 *   "Menge/Beschreibung" field, in their base form - the "Größe" adjectives
 *   and frisch/getrocknet ("2 kleine Zwiebeln" -> "2 Zwiebeln, klein").
 * Adjectives are expanded to every declined form (see declinedAdjectiveForms).
 * An ignored term wins over a described word. The "protected" adjective group
 * is intentionally excluded - those words are part of an ingredient's actual
 * name (e.g. "weiß" in "Weißkohl") and must stay.
 * @returns {Promise<{strippedWords: Set<string>, describedWords: Map<string, string>}>}
 *   Lowercased word forms; describedWords maps each to its base form.
 */
export async function loadBringWordRules() {
  const { getCommonAdjectives, getIgnoredTerms } = await import('./customLists');
  const [commonAdjectives, ignoredTerms] = await Promise.all([
    getCommonAdjectives(),
    getIgnoredTerms(),
  ]);
  const strippedWords = new Set();
  const describedWords = new Map();
  const strip = (adjective) => {
    declinedAdjectiveForms(adjective).forEach((form) => strippedWords.add(form));
  };
  const describe = (adjective) => {
    const stem = adjectiveStem(adjective);
    const baseForm = IRREGULAR_ADJECTIVE_BASE_FORMS[stem] || stem;
    declinedAdjectiveForms(adjective).forEach((form) => {
      if (!describedWords.has(form)) describedWords.set(form, baseForm);
    });
  };
  commonAdjectives.temperature.forEach(strip);
  commonAdjectives.state.forEach((adjective) => (
    BRING_DESCRIBED_STATE_STEMS.has(adjectiveStem(adjective)) ? describe(adjective) : strip(adjective)
  ));
  commonAdjectives.sizing.forEach(describe);
  ignoredTerms.forEach((term) => {
    const lower = String(term).toLowerCase();
    strippedWords.add(lower);
    describedWords.delete(lower);
  });
  return { strippedWords, describedWords };
}

// Leading/trailing punctuation to ignore when matching a name word against
// strippedWords, so e.g. "kleine," (followed by a comma) still matches "kleine".
const WORD_PUNCTUATION_REGEX = /^[,.;:()]+|[,.;:()]+$/g;

// A single parenthetical group, e.g. "(Type 405)" in "200 g Mehl (Type 405)".
const PARENTHETICAL_REGEX = /\(([^()]*)\)/g;

/**
 * Splits an ingredient line into the line without its parenthetical groups and
 * the contents of those groups, so the parentheticals can be handed to Bring!
 * as the "Menge/Beschreibung" part instead of ending up inside the item name:
 * "200 g Mehl (Type 405)" -> { base: '200 g Mehl', specs: ['Type 405'] }.
 * Unbalanced parentheses don't match and are left inside the base line.
 * @param {string} line
 * @returns {{base: string, specs: string[]}}
 */
export function splitIngredientParentheticals(line) {
  const specs = [];
  const base = String(line)
    .replace(PARENTHETICAL_REGEX, (_match, content) => {
      const trimmed = content.trim();
      if (trimmed) specs.push(trimmed);
      return ' ';
    })
    // Removing a group can leave double spaces or a space before punctuation
    // ("Zwiebel (klein), gewürfelt" -> "Zwiebel , gewürfelt").
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:])/g, '$1')
    .trim();
  return { base, specs };
}

/**
 * Removes the stripped words from a free-text fragment. Unlike the ingredient
 * name, a fragment may legitimately end up empty (e.g. "(optional)"), in which
 * case the caller drops it.
 * @param {string} text
 * @param {Set<string>} words
 * @returns {string}
 */
function removeStrippedWords(text, words) {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .filter((word) => !words.has(word.replace(WORD_PUNCTUATION_REGEX, '').toLowerCase()))
    .join(' ')
    .replace(/^[,;:]+|[,;:]+$/g, '')
    .trim();
}

/**
 * Reformats an ingredient line for export to external shopping-list apps
 * (currently Bring!):
 * - Strips descriptive words that don't belong on a shopping list — the
 *   "Temperatur" adjectives, most "Zustand" adjectives and the configured
 *   "ignorierte Begriffe" (e.g. "200 g kalte Butter" -> "200 g Butter",
 *   "1 Ei optional" -> "1 Ei").
 * - Moves the "Größe" adjectives and frisch/getrocknet out of the item name
 *   into the comma-separated suffix, in their base form, because they matter
 *   when shopping ("2 kleine Zwiebeln" -> "2 Zwiebeln, klein",
 *   "frischer Ingwer" -> "Ingwer, frisch"). See loadBringWordRules.
 * - Rewrites a fraction or mixed number amount as a single decimal token.
 *   Bring!'s own parser only recognizes one leading number token, so
 *   "3 1/2 kg Zucker" gets misparsed as amount "3" with "1/2 kg Zucker"
 *   swallowed into the name; this rewrites it to "3.5 kg Zucker".
 * - Moves everything in parentheses out of the item name and appends it as a
 *   comma-separated suffix, which is what Bring! puts into its
 *   "Menge/Beschreibung" field ("200 g Mehl (Type 405)" -> "200 g Mehl,
 *   Type 405"). Without this the parenthesis ends up as part of the item name
 *   and Bring! creates a separate custom item for it.
 * Lines that need none of these changes (no matching words, no "/", no
 * parentheses) are returned byte-for-byte unchanged, including their original
 * spacing.
 * Uses the sync unit parser (the static default unit list) rather than the
 * Firestore-backed one — this runs per ingredient on every export, and unit
 * recognition here only decides where the name starts, so it doesn't need
 * custom units. The only Firestore-backed data used is the adjective/ignored
 * term list, which is the actual point of this function.
 * @param {string} ingredient - The ingredient string to reformat
 * @param {Object} [options] - The word rules from loadBringWordRules. Pass
 *   them when formatting many ingredients at once to avoid loading the
 *   settings repeatedly; with neither given, they are loaded on demand.
 * @param {Set<string>} [options.strippedWords] - Lowercase words to remove
 *   from the name.
 * @param {Map<string, string>} [options.describedWords] - Lowercase words to
 *   move from the name into the description, each mapped to its base form.
 * @returns {Promise<string>}
 */
export async function formatIngredientForBringExport(ingredient, { strippedWords, describedWords } = {}) {
  if (!ingredient || typeof ingredient !== 'string') return ingredient;

  const rules = strippedWords || describedWords
    ? { strippedWords: strippedWords || new Set(), describedWords: describedWords || new Map() }
    : await loadBringWordRules();
  const words = rules.strippedWords;
  const trimmed = ingredient.trim();
  const { base, specs } = splitIngredientParentheticals(trimmed);
  // A line that is nothing but a parenthetical has no name left to keep -
  // leave it untouched rather than exporting an empty item.
  const hasBase = base.length > 0;
  const str = hasBase ? base : trimmed;
  const specSuffix = hasBase
    ? specs.map((spec) => removeStrippedWords(spec, words)).filter(Boolean)
    : [];

  const { amount, amountMax, unit, name } = parseIngredientPartsSync(str);

  const nameWords = name.split(/\s+/).filter(Boolean);
  const keptWords = [];
  const descriptions = [];
  for (const word of nameWords) {
    const bareWord = word.replace(WORD_PUNCTUATION_REGEX, '').toLowerCase();
    if (words.has(bareWord)) continue;
    const baseForm = rules.describedWords.get(bareWord);
    if (baseForm) {
      descriptions.push(baseForm);
      continue;
    }
    keptWords.push(word);
  }
  // Never strip a name down to nothing - keep the original words in that case.
  const keepsAllWords = keptWords.length === 0 || keptWords.length === nameWords.length;
  const cleanedName = keepsAllWords
    ? nameWords.join(' ')
    // Removing a trailing word can leave its separator behind ("Zwiebel, klein").
    : keptWords.join(' ').replace(/[,;:]+$/, '');

  const suffixParts = [];
  for (const part of [...(keptWords.length > 0 ? descriptions : []), ...specSuffix]) {
    if (!suffixParts.some((existing) => existing.toLowerCase() === part.toLowerCase())) {
      suffixParts.push(part);
    }
  }
  const withSpec = (line) => (suffixParts.length > 0 ? `${line}, ${suffixParts.join(', ')}` : line);

  if (amount == null) {
    return withSpec(cleanedName || str);
  }

  if (str.includes('/')) {
    const asDecimal = (value) => String(Math.round(value * 100) / 100);
    const amountStr = amountMax != null
      ? `${asDecimal(amount)}-${asDecimal(amountMax)}`
      : asDecimal(amount);
    return withSpec([amountStr, unit, cleanedName].filter(Boolean).join(' '));
  }

  const prefix = str.slice(0, str.length - name.length);
  return withSpec(`${prefix}${cleanedName}`);
}

/**
 * Returns true if the ingredient name is "Wasser" (regardless of amount/unit).
 * Water is a common household item and should not appear in shopping lists.
 * @param {string} ingredient - The ingredient string to check
 * @returns {boolean}
 */
export function isWaterIngredient(ingredient) {
  const { name } = parseIngredientPartsSync(ingredient);
  return name.toLowerCase() === 'wasser';
}

// Volume in ml represented by one unit of a given ingredient unit, for units
// that can meaningfully be summed as liquid volume (used to derive a
// recipe-linked drink's total Einheitsgröße from its ingredients).
const ML_PER_VOLUME_UNIT = {
  ml: 1,
  cl: 10,
  dl: 100,
  l: 1000,
  el: 15,
  esslöffel: 15,
  tl: 5,
  teelöffel: 5,
};

/**
 * Volume in ml of a quantity without an ingredient name, e.g. "2 Teelöffel" -> 10, "0,1 l" -> 100.
 * @param {string|null} quantity
 * @returns {number|null} null without an amount or with a unit that is not a volume ("2 Teile")
 */
export function quantityInMl(quantity) {
  // parseIngredientPartsSync only recognizes a unit in front of a name
  const { amount, unit } = parseIngredientPartsSync(`${quantity || ''} x`);
  const factor = unit && ML_PER_VOLUME_UNIT[unit.toLowerCase()];
  return factor ? amount * factor : null;
}

/**
 * Sums the liquid-volume quantities of a recipe's ingredients in milliliters.
 * Used to derive the Einheitsgröße of a Getränk created from a Rezept.
 * Headings, ingredients excluded via includedInCalculation === false, nested
 * recipe links, and ingredients with a non-volume or unrecognized unit (e.g.
 * "Stück", "Prise", or no unit at all) are skipped.
 * @param {Array<string|{type: string, text: string, includedInCalculation?: boolean}>} ingredients
 * @returns {number} Total volume in ml (0 if nothing summable was found)
 */
export function sumRecipeIngredientAmountsInMl(ingredients) {
  if (!Array.isArray(ingredients)) return 0;
  let totalMl = 0;
  for (const rawItem of ingredients) {
    const item = typeof rawItem === 'string' ? { type: 'ingredient', text: rawItem } : rawItem;
    if (!item || item.type === 'heading') continue;
    if (item.includedInCalculation === false) continue;
    const text = item.text;
    if (!text || decodeRecipeLink(text)) continue;
    const { amount, amountMax, unit } = parseIngredientPartsSync(text);
    const effectiveAmount = amountMax != null ? amountMax : amount;
    if (effectiveAmount == null || !unit) continue;
    const factor = ML_PER_VOLUME_UNIT[unit.toLowerCase()];
    if (!factor) continue;
    totalMl += effectiveAmount * factor;
  }
  return totalMl;
}

/**
 * Computes the Einheitsgröße (in liters) for a Getränk created from a Rezept:
 * the recipe's total ingredient volume divided by its portions (i.e. the
 * amount for a single drink/portion, not the recipe total), rounded up to
 * the nearest 10 ml. Falls back to 0.5 l if the recipe has no summable
 * volume ingredients.
 * @param {Array<string|{type: string, text: string, includedInCalculation?: boolean}>} ingredients
 * @param {number} portionen - Number of portions/drinks the recipe yields
 * @returns {number} Einheitsgröße in liters
 */
export function computeRecipeDrinkEinheitsgroesse(ingredients, portionen) {
  const totalMl = sumRecipeIngredientAmountsInMl(ingredients);
  if (totalMl <= 0) return 0.5;
  const perPortionMl = totalMl / (portionen || 4);
  const roundedMl = Math.ceil(perPortionMl / 10) * 10;
  return roundedMl / 1000;
}

/**
 * Combines duplicate ingredients by summing their amounts.
 * Ingredients with the same name and unit (case-insensitive) are merged.
 * Names that differ only by a trailing "n" (singular/plural such as
 * "Zwiebel"/"Zwiebeln", "Tomate"/"Tomaten") count as the same name; the
 * merged line uses the "n" form for a total above 1 and the other one
 * otherwise. Only forms that actually occur in the list are used.
 * Example: ["100 g Zucker", "50 g Zucker"] => ["150 g Zucker"],
 *          ["1 Zwiebel", "2 Zwiebeln"] => ["3 Zwiebeln"]
 * @param {string[]} ingredients - Array of ingredient strings
 * @returns {string[]} - Array with duplicates combined
 */
export function combineIngredients(ingredients) {
  if (!Array.isArray(ingredients)) return ingredients;
  return combineIngredientsWithSources(ingredients).map(({ text }) => text);
}

/**
 * combineIngredients, plus the information which input lines went into each
 * combined line (their indices, in input order).
 * @param {string[]} ingredients - Array of ingredient strings
 * @returns {{ text: string, sources: number[] }[]}
 */
export function combineIngredientsWithSources(ingredients) {
  const combined = new Map();
  const order = [];

  for (const [index, ingredient] of ingredients.entries()) {
    if (!ingredient) continue;
    const { amount, amountMax, unit, name } = parseIngredientPartsSync(ingredient);
    // Bei Bereichsmengen: obere Grenze für die Einkaufsliste verwenden
    const effectiveAmount = amountMax !== undefined ? amountMax : amount;
    const lowerName = name.toLowerCase();
    const endsWithN = lowerName.endsWith('n');
    // "Zwiebeln" and "Zwiebel" share the key "zwiebel".
    const key = `${endsWithN ? lowerName.slice(0, -1) : lowerName}|${(unit || '').toLowerCase()}`;

    if (combined.has(key)) {
      const existing = combined.get(key);
      if (effectiveAmount !== null && existing.amount !== null) {
        existing.amount += effectiveAmount;
      }
      if (endsWithN) existing.nameWithN = existing.nameWithN || name;
      else existing.nameWithoutN = existing.nameWithoutN || name;
      existing.sources.push(index);
    } else {
      combined.set(key, {
        amount: effectiveAmount,
        unit,
        name,
        nameWithN: endsWithN ? name : null,
        nameWithoutN: endsWithN ? null : name,
        sources: [index],
      });
      order.push(key);
    }
  }

  return order.map(key => {
    const entry = combined.get(key);
    return { text: formatCombinedIngredient(entry), sources: entry.sources };
  });
}

function formatCombinedIngredient({ amount, unit, name: firstName, nameWithN, nameWithoutN }) {
  let name = firstName;
  if (nameWithN && nameWithoutN && amount !== null) {
    name = amount > 1 ? nameWithN : nameWithoutN;
  }
  if (amount === null) return name;
  let formatted;
  if (amount % 1 === 0) {
    formatted = amount.toString();
  } else {
    const fraction = decimalToFraction(amount);
    formatted = fraction !== null ? fraction : amount.toFixed(1);
  }
  return unit ? `${formatted} ${unit} ${name}` : `${formatted} ${name}`;
}

/**
 * Converts ingredient units using the conversion table.
 * Units 'g' and 'ml' are kept as-is.
 * Standard metric conversions (kg→g, l→ml) are applied automatically.
 * For other units the conversionTable is consulted using ingredient name + unit lookup.
 *
 * @param {string[]} ingredients - Array of ingredient strings
 * @param {Object[]} conversionTable - Array of conversion table entries
 * @returns {{ converted: string[], missing: {unit: string, ingredient: string}[] }}
 */
export function convertIngredientUnits(ingredients, conversionTable = []) {
  if (!Array.isArray(ingredients)) return { converted: ingredients, missing: [] };

  const missing = [];
  const seenMissing = new Set();
  const table = Array.isArray(conversionTable) ? conversionTable : [];

  const converted = ingredients.map(ingredient => {
    let { amount, amountMax, unit, name } = parseIngredientPartsSync(ingredient);
    // Bei Bereichsmengen: obere Grenze für Einheitenumrechnung verwenden
    const effectiveAmount = amountMax !== undefined ? amountMax : amount;

    // Normalize unit variants for better table matching
    if (unit) {
      const unitLower = unit.toLowerCase();
      if (unitLower === 'teelöffel' || unitLower === 'tl' || unitLower === 'teel' || unitLower === 'teaspoon' || unitLower === 'tsp') {
        unit = 'TL';
      } else if (unitLower === 'esslöffel' || unitLower === 'el' || unitLower === 'essl' || unitLower === 'tablespoon' || unitLower === 'tbsp') {
        unit = 'EL';
      }
    }

    // No unit or already in target units – keep as-is
    if (!unit || unit.toLowerCase() === 'g' || unit.toLowerCase() === 'ml') {
      return ingredient;
    }

    if (effectiveAmount !== null) {
      // Standard metric conversions (no table entry needed)
      if (unit.toLowerCase() === 'kg') {
        const result = effectiveAmount * 1000;
        const formatted = result % 1 === 0 ? result.toString() : result.toFixed(1);
        return `${formatted} g ${name}`;
      }
      if (unit.toLowerCase() === 'l') {
        const result = effectiveAmount * 1000;
        const formatted = result % 1 === 0 ? result.toString() : result.toFixed(1);
        return `${formatted} ml ${name}`;
      }
      if (unit.toLowerCase() === 'cl') {
        const result = effectiveAmount * 10;
        const formatted = result % 1 === 0 ? result.toString() : result.toFixed(1);
        return `${formatted} ml ${name}`;
      }

      // Look up in conversion table by unit + ingredient name
      const entry = table.find(
        e =>
          e.unit &&
          e.ingredient &&
          e.unit.toLowerCase() === unit.toLowerCase() &&
          e.ingredient.toLowerCase() === name.toLowerCase()
      );

      if (entry) {
        if (entry.grams && parseFloat(entry.grams) > 0) {
          const result = effectiveAmount * parseFloat(entry.grams);
          const formatted = result % 1 === 0 ? result.toString() : result.toFixed(1);
          return `${formatted} g ${name}`;
        }
        if (entry.milliliters && parseFloat(entry.milliliters) > 0) {
          const result = effectiveAmount * parseFloat(entry.milliliters);
          const formatted = result % 1 === 0 ? result.toString() : result.toFixed(1);
          return `${formatted} ml ${name}`;
        }
        // Entry exists but has no conversion values – show name only
        return name;
      }

      // Not in table – record as missing
      const key = `${unit.toLowerCase()}|${name.toLowerCase()}`;
      if (!seenMissing.has(key)) {
        seenMissing.add(key);
        missing.push({ unit, ingredient: name });
      }
    }

    return name;
  });

  return { converted, missing };
}

/**
 * Regex that matches combined "Salz und Pfeffer" ingredient entries in the supported formats:
 * "Salz Pfeffer", "Salz, Pfeffer", "Salz und Pfeffer", "Salz & Pfeffer",
 * "Salz,Pfeffer", "Salz&Pfeffer", and the same with Pfeffer first.
 */
const SALT_AND_PEPPER_REGEX = /^(salz|pfeffer)(?:\s+und\s+|\s*[,&]\s*|\s+)(salz|pfeffer)$/i;

/**
 * Returns true if the ingredient text is a combined "Salz und Pfeffer" entry.
 * @param {string} text - The ingredient text to check
 * @returns {boolean}
 */
export function isSaltAndPepperCombination(text) {
  if (!text || typeof text !== 'string') return false;
  return SALT_AND_PEPPER_REGEX.test(text.trim());
}

/**
 * Expands combined "Salz und Pfeffer" ingredient entries into two separate entries.
 * The first entry is always "Salz", the second is always "Pfeffer".
 * Headings and all other ingredients are returned unchanged.
 * The ingredientID is not carried over to the split entries since they become distinct items.
 *
 * Example:
 *   [{ type: 'ingredient', text: 'Salz und Pfeffer' }]
 *   => [{ type: 'ingredient', text: 'Salz' }, { type: 'ingredient', text: 'Pfeffer' }]
 *
 * @param {Array<{type: string, text: string, [key: string]: any}>} ingredients
 * @returns {Array<{type: string, text: string, [key: string]: any}>}
 */
export function expandSaltAndPepperIngredients(ingredients) {
  if (!Array.isArray(ingredients)) return ingredients;
  const result = [];
  for (const item of ingredients) {
    if (item && item.type !== 'heading' && isSaltAndPepperCombination(item.text)) {
      // eslint-disable-next-line no-unused-vars
      const { ingredientID, ...rest } = item;
      result.push({ ...rest, text: 'Salz' });
      result.push({ ...rest, text: 'Pfeffer' });
    } else {
      result.push(item);
    }
  }
  return result;
}

/**
 * Scales the leading amount of an ingredient string by a given multiplier.
 * Only the quantity at the start of the string is scaled (single value,
 * fraction, mixed number, or range) — numbers that are part of the
 * ingredient name itself (e.g. "Typ 550", "Type 405") are left untouched.
 * Example: scaleIngredient("200 g Mehl", 2) => "400 g Mehl"
 * Example: scaleIngredient("3-4 EL Weizenmehl Typ 550", 2) => "6-8 EL Weizenmehl Typ 550"
 * @param {string} ingredient - The ingredient string to scale
 * @param {number} multiplier - The scaling factor
 * @returns {string} - The scaled ingredient string
 */
export function scaleIngredient(ingredient, multiplier) {
  if (!ingredient || typeof ingredient !== 'string' || multiplier === 1) return ingredient;

  const fmt = (v) => {
    if (v % 1 === 0) return v.toString();
    const fraction = decimalToFraction(v);
    return fraction !== null ? fraction : v.toFixed(1);
  };

  const leadingWhitespace = ingredient.match(/^\s*/)[0];
  const rest = ingredient.slice(leadingWhitespace.length);

  // Bereichsmenge am Anfang, z. B. "3-4 Eier", "3 3/4-5 EL Öl"
  const rangeMatch = rest.match(new RegExp(`^(${QUANTITY_PATTERN})\\s*[-–]\\s*(${QUANTITY_PATTERN})`));
  if (rangeMatch) {
    const loVal = parseQuantityString(rangeMatch[1]) * multiplier;
    const hiVal = parseQuantityString(rangeMatch[2]) * multiplier;
    return leadingWhitespace + `${fmt(loVal)}-${fmt(hiVal)}` + rest.slice(rangeMatch[0].length);
  }

  // Einzelmenge am Anfang, z. B. "200 g Mehl", "1/2 TL Salz", "1 1/2 EL Öl"
  const singleMatch = rest.match(new RegExp(`^${QUANTITY_PATTERN}`));
  if (singleMatch) {
    const scaled = parseQuantityString(singleMatch[0]) * multiplier;
    return leadingWhitespace + fmt(scaled) + rest.slice(singleMatch[0].length);
  }

  return ingredient;
}
