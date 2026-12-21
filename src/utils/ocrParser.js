/**
 * OCR Recipe Parser
 * Parses OCR-recognized text into structured recipe data
 * 
 * This parser takes the raw text output from Tesseract.js (or any OCR engine)
 * and extracts structured recipe information including title, ingredients,
 * preparation steps, and metadata (servings, cooking time, etc.).
 * 
 * Supports:
 * - German keywords (Zutaten, Zubereitung, Portionen, für X Personen)
 * - English keywords (Ingredients, Instructions, Directions, Servings, for X people)
 * - Quantity recognition in ingredients (200g, 2 EL, etc.)
 * - Compatible with parseRecipeData() from recipeImport.js
 * - Automatic classification and validation of recipe components
 * 
 * Smart Text Processing Features:
 * - **Bullet Point Filtering**: Standalone bullet points (-, *, •) without text are ignored
 * - **Intelligent Step Merging**: Multi-line steps are intelligently combined:
 *   - Numbered steps (1., 2., etc.) always start a new step
 *   - Lines within a numbered step are merged even if they contain periods
 *   - Non-numbered lines ending with sentence punctuation (. ! ?) start new steps
 *   - Continuation lines without sentence endings are merged with the current step
 * - **Automatic Classification**: Uses smart algorithms to classify text into ingredients or steps
 * - **Validation**: Checks if key recipe components (title, servings, time, etc.) are detected
 * 
 * Examples of Smart Step Merging:
 * 
 * Input:
 * ```
 * 1. Den Backofen auf 180°C
 * Ober-/Unterhitze vorheizen.
 * Ein Backblech mit
 * Backpapier auslegen.
 * 2. In einer Schüssel Mehl
 * und Zucker vermischen
 * ```
 * 
 * Output:
 * ```
 * [
 *   "Den Backofen auf 180°C Ober-/Unterhitze vorheizen. Ein Backblech mit Backpapier auslegen.",
 *   "In einer Schüssel Mehl und Zucker vermischen"
 * ]
 * ```
 * 
 * Usage:
 * ```javascript
 * import { parseOcrText, parseOcrTextSmart } from './ocrParser';
 * 
 * const ocrText = `Spaghetti Carbonara
 * Portionen: 4
 * 
 * Zutaten
 * 400g Spaghetti
 * 200g Pancetta
 * 
 * Zubereitung
 * 1. Nudeln kochen
 * 2. Pancetta braten`;
 * 
 * const recipe = parseOcrText(ocrText, 'de');
 * // Returns: { title, ingredients, steps, portionen, ... }
 * 
 * // Or with smart parsing (recommended - includes validation and auto-classification):
 * const result = parseOcrTextSmart(ocrText, 'de');
 * // Returns: { 
 * //   recipe: { title, ingredients, steps, ... },
 * //   validation: { detected, warnings, suggestions, score } 
 * // }
 * ```
 * 
 * Integration with OCR Service:
 * ```javascript
 * import { recognizeText } from './ocrService';
 * import { parseOcrTextSmart } from './ocrParser';
 * import { parseRecipeData } from './recipeImport';
 * 
 * // 1. Extract text from image
 * const ocrResult = await recognizeText(imageBase64, 'deu');
 * 
 * // 2. Parse into structured recipe with validation
 * const result = parseOcrTextSmart(ocrResult.text, 'de');
 * 
 * // 3. Check validation and provide feedback
 * if (result.validation.score < 70) {
 *   console.log('Warnings:', result.validation.warnings);
 *   console.log('Suggestions:', result.validation.suggestions);
 * }
 * 
 * // 4. Validate and normalize
 * const validated = parseRecipeData(result.recipe);
 * ```
 */

import { validateOcrResult } from './ocrValidation';
import { autoClassifyText } from './ocrClassifier';
import { mitUeberschriften, istUeberschrift, bereinigeUeberschrift, UEBERSCHRIFT_PRAEFIX } from './rezeptUeberschriften';
import { kochdauerAus, kochdauerAusAngaben, sammleZeit, zeitArt, zeitAusZeile } from './kochdauer';

/**
 * Tags that should be automatically added as Kulinarik categories.
 * Keys are lowercase for case-insensitive matching; values are the canonical display names.
 * Extend this map to support additional culinary tags in the future.
 */
export const KULINARIK_TAG_KEYWORDS = {
  vegetarisch: 'Vegetarisch',
  vegan: 'Vegan',
};

/**
 * Convert an array of tag strings to Kulinarik category names.
 * Only tags listed in KULINARIK_TAG_KEYWORDS are returned.
 * @param {string[]} tags - Array of tag strings
 * @returns {string[]} - Matched Kulinarik category names (no duplicates)
 */
export function extractKulinarikFromTags(tags) {
  if (!Array.isArray(tags)) return [];
  const seen = new Set();
  return tags.reduce((result, tag) => {
    const canonical = KULINARIK_TAG_KEYWORDS[tag.toLowerCase().trim()];
    if (canonical && !seen.has(canonical)) {
      seen.add(canonical);
      result.push(canonical);
    }
    return result;
  }, []);
}

/**
 * Welches KI-Modell das Rezept importiert hat (Tech-Check F29): importModell ist das angefragte,
 * importModellAntwort das, das geantwortet hat. Fehlt ohne KI (etwa JSON-LD).
 * Gegenstück zu importModellFelder in functions/shared/importCore.js.
 * @param {Object} aiResult
 * @returns {Object}
 */
export function importModellFelder(aiResult) {
  const name = (wert) => (typeof wert === 'string' && wert.trim() && wert.length <= 100 ? wert.trim() : null);
  const importModell = name(aiResult?.modell);
  const importModellAntwort = name(aiResult?.modellAntwort);
  return {
    ...(importModell ? { importModell } : {}),
    ...(importModellAntwort ? { importModellAntwort } : {}),
  };
}

/**
 * Hinweise aus dem KI-Ergebnis (notes, Tech-Check P39) als notizen ans Rezept; ohne Text kein Schlüssel.
 * Notizen sind eine Arbeitsnotiz: nur im Rezeptformular zu sehen und zu ändern, nicht in Ansicht,
 * Kochmodus oder Druck und nicht übersetzt (Entscheidung des Eigentümers, 21.12.2026).
 * Gegenstück zu notizenFelder in functions/shared/importCore.js.
 * @param {Object} aiResult
 * @returns {Object}
 */
export function notizenFelder(aiResult) {
  const roh = typeof aiResult?.notes === 'string' ? aiResult.notes : aiResult?.notizen;
  const notizen = typeof roh === 'string' ? roh.trim() : '';
  return notizen ? { notizen } : {};
}

/**
 * Convert an AI OCR/import result (from recognizeRecipeWithAI, web import, etc.)
 * into the recipe object shape expected by RecipeForm's handleImport().
 * @param {Object} aiResult - Raw AI result (title, ingredients, steps, servings, ...)
 * @param {string} [authorId] - Optional author id to attach to the recipe
 * @param {string} [sourceUrl] - Optional URL the recipe was imported from
 * @returns {Object} - Recipe object ready for onImport()
 */
export function buildRecipeFromAiResult(aiResult, authorId = '', sourceUrl = '') {
  // Vorbereitung + Garen, aufgerundet (kochdauer.js); ohne bekannte Zeit fehlt das Feld
  const kochdauer = kochdauerAus(aiResult.prepTime, aiResult.cookTime);

  // The Cloud Functions map the AI cuisine onto the configured types and send
  // all matches as `cuisines`; `cuisine` alone is the first one (older shape).
  const kulinarikFromCuisine = Array.isArray(aiResult.cuisines) && aiResult.cuisines.length > 0
    ? aiResult.cuisines
    : (aiResult.cuisine ? [aiResult.cuisine] : []);
  const kulinarikFromTags = extractKulinarikFromTags(aiResult.tags || []);
  const kulinarikSet = new Set(kulinarikFromCuisine);
  kulinarikFromTags.forEach(k => kulinarikSet.add(k));

  // Cuisines without a configured type: offered in the review form as
  // "Neu: …?" pills, never added to the list automatically.
  const kulinarikVorschlag = (Array.isArray(aiResult.cuisineSuggestions) ? aiResult.cuisineSuggestions : [])
    .filter(s => !kulinarikSet.has(s));

  return {
    title: aiResult.title || '',
    // „### Teig“ wird zur Überschrift {type: 'heading', text: 'Teig'} (rezeptUeberschriften.js)
    ingredients: mitUeberschriften(aiResult.ingredients, 'ingredient'),
    steps: mitUeberschriften(aiResult.steps, 'step'),
    portionen: aiResult.servings || 4,
    ...(kochdauer ? { kochdauer } : {}),
    kulinarik: [...kulinarikSet],
    ...(kulinarikVorschlag.length > 0 ? { kulinarikVorschlag } : {}),
    schwierigkeit: aiResult.difficulty || 3,
    speisekategorie: aiResult.category || '',
    ...(authorId ? { authorId } : {}),
    ...(sourceUrl ? { sourceUrl } : {}),
    ...notizenFelder(aiResult),
    ...importModellFelder(aiResult),
  };
}

/**
 * Parse OCR text into structured recipe data
 * @param {string} text - OCR-recognized text
 * @param {string} lang - Language code ('de' or 'en'), optional
 * @returns {Object} - Parsed recipe object
 */
export function parseOcrText(text, lang = 'de') {
  if (!text || typeof text !== 'string') {
    throw new Error('Ungültiger OCR-Text');
  }

  const lines = text.split('\n').map(line => line.trim()).filter(line => line);
  
  const recipe = {
    title: '',
    image: '',
    portionen: 4,
    kulinarik: [],
    schwierigkeit: 3,
    speisekategorie: '',
    ingredients: [],
    steps: [],
    // Metadata to track which fields were explicitly detected
    _detected: {
      portionen: false,
      kochdauer: false
    }
  };

  let currentSection = null;
  let titleFound = false;
  let rawStepLines = []; // Collect raw step lines for intelligent merging
  // Zeitangaben nach Art (Vorbereitung, Garen, Ruhe, Gesamt, Kochdauer); daraus am Ende die kochdauer
  const zeiten = {};

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    // Skip standalone bullet points
    if (isStandaloneBulletPoint(line)) {
      continue;
    }

    // Zeitangabe („Zubereitungszeit: 15 Min.“, „Koch-/Backzeit: 30 Min.“) vor Titel und Abschnitten prüfen:
    // „Zubereitungszeit“ beginnt wie der Abschnitt „Zubereitung“ und ging sonst verloren.
    const zeit = zeitAusZeile(line);
    if (zeit) {
      sammleZeit(zeiten, zeit);
      continue;
    }
    
    // Extract title from first non-empty line if not yet found
    // Skip lines that start with list markers or are section headers or properties
    if (!titleFound && !detectSection(line) && !isPropertyLine(line) && !isListItem(line)) {
      recipe.title = line;
      titleFound = true;
      continue;
    }

    // Detect section headings
    const section = detectSection(line);
    if (section) {
      // If leaving steps section, process collected step lines
      if (currentSection === 'steps' && rawStepLines.length > 0) {
        recipe.steps = mergeStepLines(rawStepLines);
        rawStepLines = [];
      }
      currentSection = section;
      continue;
    }

    // Extract property-value pairs (e.g., "Portionen: 4", "Servings: 4")
    const property = parsePropertyLine(line);
    if (property) {
      applyProperty(recipe, property.key, property.value);
      continue;
    }

    // Handle special patterns like "für 8 Personen" or "for 8 people"
    const servingsMatch = line.match(/^(für|for)\s+(\d+)\s+(personen|people|person)/i);
    if (servingsMatch) {
      const num = parseInt(servingsMatch[2]);
      if (!isNaN(num)) {
        recipe.portionen = num;
        recipe._detected.portionen = true;
      }
      continue;
    }

    // Parse content based on current section
    if (currentSection === 'ingredients') {
      const ingredient = parseIngredientLine(line);
      if (ingredient) {
        recipe.ingredients.push(ingredient);
      }
    } else if (currentSection === 'steps') {
      // Collect raw step lines instead of parsing immediately
      rawStepLines.push(line);
    }
  }
  
  // Process any remaining step lines
  if (rawStepLines.length > 0) {
    recipe.steps = mergeStepLines(rawStepLines);
  }

  // Vorbereitung + Garen (aufgerundet), Ruhezeit nie; die Gesamtzeit nur, wenn beide fehlen. Ohne Zeit fehlt das Feld.
  const kochdauer = kochdauerAusAngaben(zeiten);
  if (kochdauer) {
    recipe.kochdauer = kochdauer;
    recipe._detected.kochdauer = true;
  }

  // Fallback: if no title found, use generic title
  if (!recipe.title) {
    recipe.title = lang === 'de' ? 'OCR-Rezept' : 'OCR Recipe';
  }

  return recipe;
}

/**
 * Detect section type from line text
 * @param {string} line - Line text
 * @returns {string|null} - Section type ('ingredients', 'steps') or null
 */
function detectSection(line) {
  const lineLower = line.toLowerCase();
  
  // Remove common formatting markers
  const cleanLine = lineLower.replace(/[#*\-:]/g, '').trim();
  
  // Ingredient keywords (DE and EN)
  const ingredientKeywords = [
    'zutaten',
    'ingredients'
  ];
  
  // Step/Preparation keywords (DE and EN)
  const stepKeywords = [
    'zubereitung',
    'anleitung',
    'schritte',
    'steps',
    'directions',
    'instructions',
    'preparation',
    'method'
  ];

  // Check if line matches section keywords
  for (const keyword of ingredientKeywords) {
    if (cleanLine === keyword || cleanLine.startsWith(keyword)) {
      return 'ingredients';
    }
  }
  
  for (const keyword of stepKeywords) {
    if (cleanLine === keyword || cleanLine.startsWith(keyword)) {
      return 'steps';
    }
  }
  
  return null;
}

/**
 * Check if line is a property-value line
 * @param {string} line - Line text
 * @returns {boolean}
 */
function isPropertyLine(line) {
  // Pattern: "Property: Value" or similar
  // Requires at least one non-whitespace character before colon
  return /^[A-Za-zäöüÄÖÜß]+[A-Za-zäöüÄÖÜß\s]*:\s*.+$/.test(line);
}

/**
 * Check if line is a list item (starts with -, *, •, or number)
 * @param {string} line - Line text
 * @returns {boolean}
 */
function isListItem(line) {
  return /^[-*•]\s/.test(line) || /^\d+[.)]\s/.test(line);
}

/**
 * Check if line is only a bullet point marker (should be ignored)
 * @param {string} line - Line text
 * @returns {boolean}
 */
function isStandaloneBulletPoint(line) {
  // Match lines that are only bullet points or bullet points with minimal content
  // Hyphen is escaped to avoid being interpreted as a range operator
  return /^[-*•]+\s*$/.test(line);
}

/**
 * Parse property-value line
 * @param {string} line - Line text
 * @returns {Object|null} - {key, value} or null
 */
function parsePropertyLine(line) {
  // Pattern requires at least one non-whitespace character before colon
  const match = line.match(/^([A-Za-zäöüÄÖÜß]+[A-Za-zäöüÄÖÜß\s]*):\s*(.+)$/);
  if (!match) return null;
  
  const key = match[1].trim().toLowerCase();
  const value = match[2].trim();
  
  return { key, value };
}

/**
 * Apply property to recipe object
 * @param {Object} recipe - Recipe object
 * @param {string} key - Property key
 * @param {string} value - Property value
 */
function applyProperty(recipe, key, value) {
  // Portionen / Servings
  if (key.includes('portion') || key.includes('serving')) {
    const num = extractNumber(value);
    if (num) {
      recipe.portionen = num;
      recipe._detected.portionen = true;
    }
    return;
  }
  
  // Special pattern: "für X Personen" / "for X people"
  if (key.includes('für') || key.includes('for')) {
    const num = extractNumber(value);
    if (num) {
      recipe.portionen = num;
      recipe._detected.portionen = true;
    }
    return;
  }
  
  // Kulinarik / Cuisine
  if (key.includes('kulinarik') || key.includes('cuisine') || key.includes('küche')) {
    const cuisines = value.split(',').map(c => c.trim()).filter(c => c);
    if (cuisines.length > 0) {
      recipe.kulinarik = cuisines;
    }
    return;
  }

  // Tags – add Vegetarisch/Vegan (and any future KULINARIK_TAG_KEYWORDS) to kulinarik
  if (key === 'tags' || key === 'tag') {
    const tagValues = value.split(',').map(t => t.trim()).filter(t => t);
    const kulinarikFromTags = extractKulinarikFromTags(tagValues);
    if (kulinarikFromTags.length > 0) {
      const existing = new Set(recipe.kulinarik);
      kulinarikFromTags.forEach(k => {
        if (!existing.has(k)) {
          recipe.kulinarik.push(k);
          existing.add(k);
        }
      });
    }
    return;
  }
  
  // Schwierigkeit / Difficulty
  if (key.includes('schwierigkeit') || key.includes('difficulty')) {
    const num = extractNumber(value, 1, 5);
    if (num) recipe.schwierigkeit = num;
    return;
  }
  
  // Zeitangaben wertet parseOcrText über zeitAusZeile aus; hier bleibt eine ohne lesbare Zeit liegen
  if (zeitArt(key)) {
    return;
  }
  
  // Speisekategorie / Category
  if (key.includes('kategorie') || key.includes('category') || 
      key.includes('type') || key.includes('speise')) {
    recipe.speisekategorie = value;
    return;
  }
}

/**
 * Merge step lines intelligently based on numbering and sentence endings
 * @param {Array<string>} rawLines - Raw step lines
 * @returns {Array<string>} - Merged steps
 */
function mergeStepLines(rawLines) {
  if (!rawLines || rawLines.length === 0) return [];

  const steps = [];
  let currentStep = '';
  let inNumberedStep = false; // Track if we're inside a numbered step
  
  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];

    // Zwischenüberschrift („Für den Teig:“, „### Teig“) wird ein eigener Eintrag mit „### “ und beendet den
    // laufenden Schritt; buildRecipeFromAiResult macht daraus {type: 'heading'} (rezeptUeberschriften.js).
    if (istUeberschrift(line.trim(), 'ingredient')) {
      if (currentStep) steps.push(currentStep.trim());
      currentStep = '';
      inNumberedStep = false;
      const ueberschrift = bereinigeUeberschrift(line);
      if (ueberschrift) steps.push(`${UEBERSCHRIFT_PRAEFIX}${ueberschrift}`);
      continue;
    }

    const cleaned = parseStepLine(line);
    
    if (!cleaned) continue;
    
    // Check if this line starts with a number (new step indicator)
    const startsWithNumber = /^\d+[.)]\s/.test(line);
    
    // Check if current accumulated text ends with sentence-ending punctuation
    const currentEndsWithPunctuation = currentStep.length > 0 && /[.!?]\s*$/.test(currentStep);
    
    // Peek ahead to see if the next line starts with a number
    let nextStartsWithNumber = false;
    if (i + 1 < rawLines.length) {
      nextStartsWithNumber = /^\d+[.)]\s/.test(rawLines[i + 1]);
    }
    
    // Start a new step if:
    // 1. Current step is empty (first step)
    // 2. This line starts with a number
    // 3. Previous step ended with punctuation AND (we're not in a numbered step OR next line is numbered)
    const shouldStartNewStep = !currentStep || 
                                startsWithNumber || 
                                (currentEndsWithPunctuation && (!inNumberedStep || nextStartsWithNumber));
    
    if (shouldStartNewStep) {
      // Save the previous step if it exists
      if (currentStep) {
        steps.push(currentStep.trim());
      }
      currentStep = cleaned;
      inNumberedStep = startsWithNumber;
    } else {
      // Continue the current step (append with space)
      currentStep += ' ' + cleaned;
    }
  }
  
  // Don't forget to add the last step
  if (currentStep) {
    steps.push(currentStep.trim());
  }
  
  return steps;
}

/**
 * Convert fractions to decimal numbers in a text string
 * @param {string} text - Text containing fractions
 * @returns {string} - Text with fractions converted to decimals
 */
function convertFractionsToDecimals(text) {
  if (!text) return text;
  
  /**
   * Helper function to format decimal with rounding
   * @param {number} decimal - Raw decimal value
   * @returns {string} - Formatted decimal string
   */
  function formatDecimal(decimal) {
    // Round to 4 decimal places for calculation
    const rounded = Math.round(decimal * 10000) / 10000;
    
    // Round to nearest whole number if fractional part is very close (>= 0.999)
    const fractionalPart = rounded - Math.floor(rounded);
    const finalValue = fractionalPart >= 0.999 ? Math.ceil(rounded) : rounded;
    
    // Format to max 2 decimal places, but remove trailing zeros
    return Number(finalValue.toFixed(2)).toString();
  }
  
  let result = text;
  
  // First pass: Handle mixed numbers like "1 1/2"
  result = result.replace(/(\d+)\s+(\d+)\s*\/\s*(\d+)/g, (match, whole, numerator, denominator) => {
    const wholeNum = parseInt(whole);
    const num = parseInt(numerator);
    const denom = parseInt(denominator);
    
    // Avoid division by zero
    if (denom === 0) return match;
    
    // Calculate decimal with 4 decimal places precision
    const decimal = wholeNum + (num / denom);
    return formatDecimal(decimal);
  });
  
  // Second pass: Handle standalone fractions like "1/2"
  result = result.replace(/(\d+)\s*\/\s*(\d+)/g, (match, numerator, denominator) => {
    const num = parseInt(numerator);
    const denom = parseInt(denominator);
    
    // Avoid division by zero
    if (denom === 0) return match;
    
    // Calculate decimal with 4 decimal places precision
    const decimal = num / denom;
    return formatDecimal(decimal);
  });
  
  return result;
}

/**
 * Parse ingredient line
 * @param {string} line - Line text
 * @returns {string|null} - Parsed ingredient or null
 */
function parseIngredientLine(line) {
  // Skip standalone bullet points
  if (isStandaloneBulletPoint(line)) {
    return null;
  }
  
  // Remove list markers (-, *, •, numbers followed by dot or parenthesis)
  let cleaned = line.replace(/^[-*•]\s*/, '').replace(/^\d+[.)]\s*/, '').trim();
  
  if (!cleaned) return null;
  
  // Convert fractions to decimals
  cleaned = convertFractionsToDecimals(cleaned);
  
  // Return the cleaned ingredient line
  // Quantity recognition is already handled by keeping the full line
  // Examples: "200g Mehl", "2 EL Öl", "1 cup flour"
  return cleaned;
}

/**
 * Parse step line
 * @param {string} line - Line text
 * @returns {string|null} - Parsed step or null
 */
function parseStepLine(line) {
  // Remove list markers and step numbers
  let cleaned = line.replace(/^[-*•]\s*/, '').replace(/^\d+[.)]\s*/, '').trim();
  
  if (!cleaned) return null;
  
  // Convert fractions to decimals
  cleaned = convertFractionsToDecimals(cleaned);
  
  return cleaned;
}

/**
 * Extract number from text
 * @param {string} text - Text containing number
 * @param {number} min - Minimum value
 * @param {number} max - Maximum value
 * @returns {number|null} - Extracted number or null
 */
function extractNumber(text, min = 0, max = 10000) {
  const match = text.match(/\d+/);
  if (!match) return null;
  
  const num = parseInt(match[0]);
  if (isNaN(num)) return null;
  
  return Math.min(Math.max(num, min), max);
}

/**
 * Example OCR text (German)
 */
export const EXAMPLE_OCR_TEXT_DE = `Spaghetti Carbonara

Portionen: 4
Kochdauer: 30

Zutaten

400g Spaghetti
200g Pancetta
4 Eier
100g Parmesan
Salz, Pfeffer

Zubereitung

1. Nudeln in Salzwasser kochen
2. Pancetta in einer Pfanne anbraten
3. Eier mit Parmesan verquirlen
4. Nudeln abgießen und mit Pancetta mischen
5. Ei-Mischung unterrühren
6. Mit Salz und Pfeffer abschmecken`;

/**
 * Example OCR text (English)
 */
export const EXAMPLE_OCR_TEXT_EN = `Chocolate Chip Cookies

Servings: 24
Time: 25

Ingredients

2 cups flour
1 tsp baking soda
1/2 tsp salt
1 cup butter
3/4 cup sugar
2 eggs
2 cups chocolate chips

Instructions

1. Preheat oven to 375°F
2. Mix flour, baking soda and salt
3. Beat butter and sugar until fluffy
4. Add eggs and mix well
5. Stir in flour mixture
6. Fold in chocolate chips
7. Drop spoonfuls onto baking sheet
8. Bake for 10-12 minutes`;

/**
 * Parse OCR text with automatic validation
 * @param {string} text - OCR-recognized text
 * @param {string} lang - Language code ('de' or 'en')
 * @returns {Object} - {recipe: Object, validation: Object}
 */
export function parseOcrTextWithValidation(text, lang = 'de') {
  const recipe = parseOcrText(text, lang);
  const validation = validateOcrResult(recipe);
  
  return {
    recipe,
    validation
  };
}

/**
 * Parse OCR text with automatic classification fallback
 * If section headers are not detected, uses automatic classification
 * @param {string} text - OCR-recognized text
 * @param {string} lang - Language code ('de' or 'en')
 * @returns {Object} - Parsed recipe object
 */
export function parseOcrTextWithClassification(text, lang = 'de') {
  // First try normal parsing
  const recipe = parseOcrText(text, lang);
  
  // If ingredients or steps are missing, try automatic classification
  if (recipe.ingredients.length === 0 || recipe.steps.length === 0) {
    const classified = autoClassifyText(text, lang);
    
    // Use classified ingredients/steps if they were found
    if (recipe.ingredients.length === 0 && classified.ingredients.length > 0) {
      recipe.ingredients = classified.ingredients;
    }
    if (recipe.steps.length === 0 && classified.steps.length > 0) {
      recipe.steps = classified.steps;
    }
  }
  
  return recipe;
}

/**
 * Parse OCR text with classification and validation
 * Combines automatic classification fallback with validation
 * @param {string} text - OCR-recognized text
 * @param {string} lang - Language code ('de' or 'en')
 * @returns {Object} - {recipe: Object, validation: Object}
 */
export function parseOcrTextSmart(text, lang = 'de') {
  const recipe = parseOcrTextWithClassification(text, lang);
  const validation = validateOcrResult(recipe);
  
  return {
    recipe,
    validation
  };
}
