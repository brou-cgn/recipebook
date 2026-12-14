/**
 * Nährwertberechnung eines Rezepts (Tech-Check A16).
 *
 * Die Berechnung lief früher zweimal: vollständig im Nährwert-Dialog (NutritionModal) und
 * abgespeckt in der Rezeptansicht (RecipeDetail), ohne Angaben je Zutat, ohne Rezeptlinks,
 * ohne „als gefunden markiert“ und ohne Werte je 100 g. Beide nutzen jetzt `berechneNaehrwerte`.
 *
 * Die Referenzzeilen (nutritionReferences) kommen immer als Argument: Wer kurz vorher Referenzen
 * angelegt und neu geladen hat, übergibt die frisch geladenen Zeilen, nicht die aus dem letzten
 * Render – sonst fehlen neu angelegte ingredientIDs („Keine ingredientID zugeordnet“).
 *
 * Gespeicherte Meldungen entstehen deutsch (T_DEUTSCH); die Anzeige übersetzt sie.
 */
import { decodeRecipeLink } from './recipeLinks';
import { mapNutritionCalcError, extractQuantityFromPrefix } from './nutritionUtils';
import { computeIngredientAmountG, resolveIngredientNutritionByStatus } from './nutritionStatusResolver';
import { NUTRITION_REFERENCE_NEW_STATUS } from './nutritionReferenceUtils';
import { erstelleT } from '../i18n/texte';
import { STANDARD_SPRACHE } from '../i18n/sprachen';
import naehrwerteTexte from '../i18n/texte/naehrwerte';

const T_DEUTSCH = erstelleT(naehrwerteTexte, STANDARD_SPRACHE);

export const NUTRITION_FIELDS = ['kalorien', 'protein', 'fett', 'kohlenhydrate', 'zucker', 'ballaststoffe', 'salz'];

export function parseManualAmountG(value) {
  if (value == null) return null;
  const normalized = String(value).trim().replace(',', '.');
  if (!normalized) return null;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return parsed;
}

export function scaleNutritionByAmountG(naehrwerte, amountG) {
  if (!naehrwerte || amountG == null) return null;
  const factor = amountG / 100;
  const scaled = {};
  NUTRITION_FIELDS.forEach((field) => {
    scaled[field] = (naehrwerte[field] || 0) * factor;
  });
  return scaled;
}

export function sumNutritionFromIngredientDetails(ingredientDetails = [], manualAmountsInput = {}) {
  const totals = { kalorien: 0, protein: 0, fett: 0, kohlenhydrate: 0, zucker: 0, ballaststoffe: 0, salz: 0 };
  const normalizedManualAmounts = {};
  let hasValues = false;
  let totalAmountG = 0;
  let hasIncompleteAmountG = false;

  ingredientDetails.forEach((detail) => {
    if (!detail?.naehrwerte) return;

    if (detail.noAmountG) {
      const manualAmountG = parseManualAmountG(manualAmountsInput?.[detail.ingredient]);
      if (manualAmountG == null) return;
      normalizedManualAmounts[detail.ingredient] = manualAmountG;
      const scaled = scaleNutritionByAmountG(detail.naehrwerte, manualAmountG);
      if (!scaled) return;
      NUTRITION_FIELDS.forEach((field) => {
        totals[field] += scaled[field] || 0;
      });
      totalAmountG += manualAmountG;
      hasValues = true;
      return;
    }

    NUTRITION_FIELDS.forEach((field) => {
      totals[field] += detail.naehrwerte[field] || 0;
    });
    if (typeof detail.amountG === 'number' && detail.amountG > 0) {
      totalAmountG += detail.amountG;
    } else {
      hasIncompleteAmountG = true;
    }
    hasValues = true;
  });

  return {
    totals: hasValues ? totals : null,
    normalizedManualAmounts,
    totalAmountG: !hasIncompleteAmountG && totalAmountG > 0 ? totalAmountG : null,
  };
}

export function roundNutritionValue(key, value) {
  if (value == null) return null;
  if (key === 'kalorien') return Math.round(value);
  if (key === 'salz') return Math.round(value * 100) / 100;
  return Math.round(value * 10) / 10;
}

export function normalizeHashToken(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export function getIngredientText(item) {
  if (typeof item === 'string') return item;
  return item?.text || '';
}

export function findLinkedRecipeSelfWeightG(linkedRecipe, linkedRecipeName) {
  const rawIngredients = linkedRecipe?.zutaten || linkedRecipe?.ingredients || [];
  const nameTokens = [linkedRecipeName, linkedRecipe?.title]
    .map(normalizeHashToken)
    .filter(Boolean);
  if (nameTokens.length === 0) return null;

  for (const rawItem of rawIngredients) {
    const ingredientText = getIngredientText(rawItem);
    if (!ingredientText) continue;

    const hashTokens = ingredientText.match(/#[^\s#]+/g) || [];
    const hasSelfTag = hashTokens.some((token) => nameTokens.includes(normalizeHashToken(token.slice(1))));
    if (!hasSelfTag) continue;

    const amountG = computeIngredientAmountG(ingredientText);
    if (amountG != null) return amountG;
  }

  return null;
}

export function deriveLinkedRecipePer100g(naehrwerte = {}) {
  if (!naehrwerte || typeof naehrwerte !== 'object') return null;
  const directPer100g = naehrwerte.calcPer100g;
  if (directPer100g && typeof directPer100g === 'object') {
    return directPer100g;
  }

  const finalWeightGrams = parseManualAmountG(naehrwerte.calcFinalWeightGrams ?? naehrwerte.calcYieldGrams);
  if (finalWeightGrams == null) return null;

  const per100g = {};
  NUTRITION_FIELDS.forEach((field) => {
    const value = naehrwerte[field];
    if (value == null) return;
    per100g[field] = (value / finalWeightGrams) * 100;
  });

  return Object.keys(per100g).length > 0 ? per100g : null;
}

export async function estimateAmountG(parseIngredientAmountG, ingredientText) {
  if (typeof parseIngredientAmountG !== 'function') return null;
  try {
    const result = await parseIngredientAmountG(ingredientText);
    const amountG = parseManualAmountG(result?.data?.amountG ?? result?.amountG);
    return amountG;
  } catch {
    return null;
  }
}

export function extractUnitFromPrefix(prefix) {
  if (!prefix) return null;
  const match = prefix.match(/^(?:\d+\/\d+|\d+(?:[.,]\d+)?)\s+(\S+)/);
  if (match) return match[1].trim();
  return null;
}

export function portionUnitMatches(unit, portionUnitId, portionUnits = []) {
  if (!unit || !portionUnitId) return false;
  const normalizedUnit = unit.toLowerCase();
  const portionUnit = portionUnits.find((u) => u.id === portionUnitId);
  if (portionUnit) {
    return (
      normalizedUnit === (portionUnit.singular || '').toLowerCase() ||
      normalizedUnit === (portionUnit.plural || '').toLowerCase()
    );
  }
  return normalizedUnit === portionUnitId.toLowerCase();
}

export async function resolveLinkedRecipeAmountG({ link, linkedRecipe, parseIngredientAmountG, portionUnits = [] } = {}) {
  const quantityPrefix = String(link?.quantityPrefix || '').trim();
  const linkedRecipeName = linkedRecipe?.title || link?.recipeName || '';

  // Priority 1a: Direct gram amount in prefix (e.g. "100 g")
  const directAmountG = computeIngredientAmountG(quantityPrefix);
  if (directAmountG != null) {
    return { amountG: directAmountG, amountEstimated: false };
  }

  // Priority 1b: Explicit self-weight tag in linked recipe (e.g. "100 g #Trüffelpaste")
  const explicitSelfWeightG = findLinkedRecipeSelfWeightG(linkedRecipe, link?.recipeName);
  if (explicitSelfWeightG != null) {
    const linkedPortionen = Number(linkedRecipe?.portionen) > 0 ? Number(linkedRecipe.portionen) : 1;
    const quantity = extractQuantityFromPrefix(quantityPrefix) ?? 1;
    return { amountG: (quantity / linkedPortionen) * explicitSelfWeightG, amountEstimated: false };
  }

  // Get stored total weight for unit matching and proportion fallback
  const fallbackRecipeWeightG = parseManualAmountG(
    linkedRecipe?.naehrwerte?.calcFinalWeightGrams ?? linkedRecipe?.naehrwerte?.calcYieldGrams
  );

  // Priority 2 (NEW): Unit matching — if the prefix unit matches the portionUnit of the linked
  // recipe, derive the weight via ratio (quantity / (portionen * yieldFactor)) * totalWeight.
  if (fallbackRecipeWeightG != null) {
    const unitWord = extractUnitFromPrefix(quantityPrefix);
    const portionUnitId = linkedRecipe?.portionUnitId;
    if (unitWord && portionUnitId && portionUnitMatches(unitWord, portionUnitId, portionUnits)) {
      const quantity = extractQuantityFromPrefix(quantityPrefix) ?? 1;
      const linkedPortionen = Number(linkedRecipe?.portionen) > 0 ? Number(linkedRecipe.portionen) : 1;
      const yieldFactor = parseManualAmountG(linkedRecipe?.naehrwerte?.calcYieldFactor) ?? 1;
      return { amountG: (quantity / (linkedPortionen * yieldFactor)) * fallbackRecipeWeightG, amountEstimated: false };
    }
  }

  // Priority 3: Gemini estimation (fallback)
  const geminiText = quantityPrefix
    ? `${quantityPrefix} ${linkedRecipeName}`.trim()
    : `1 Portion ${linkedRecipeName}`.trim();
  const fallbackEstimate = await estimateAmountG(parseIngredientAmountG, geminiText);
  if (fallbackEstimate != null) {
    return { amountG: fallbackEstimate, amountEstimated: true };
  }

  // Last resort: stored total weight with simple proportion (no unit-match required)
  if (fallbackRecipeWeightG != null) {
    const linkedPortionen = Number(linkedRecipe?.portionen) > 0 ? Number(linkedRecipe.portionen) : 1;
    const quantity = extractQuantityFromPrefix(quantityPrefix) ?? 1;
    return { amountG: (quantity / linkedPortionen) * fallbackRecipeWeightG, amountEstimated: false };
  }

  return { amountG: null, amountEstimated: false };
}

export async function resolveLinkedRecipeNutrition({ link, linkedRecipe, parseIngredientAmountG, portionUnits = [] } = {}) {
  if (!linkedRecipe || !linkedRecipe.naehrwerte) {
    return { found: false, error: linkedRecipe ? T_DEUTSCH('meldungJe100gFehlen') : T_DEUTSCH('meldungVerlinktFehlt') };
  }

  const per100g = deriveLinkedRecipePer100g(linkedRecipe.naehrwerte);
  if (!per100g) {
    return { found: false, error: T_DEUTSCH('meldungJe100gFehlen') };
  }

  const { amountG, amountEstimated } = await resolveLinkedRecipeAmountG({
    link,
    linkedRecipe,
    parseIngredientAmountG,
    portionUnits,
  });
  if (amountG == null) {
    return { found: true, noAmountG: true, naehrwerte: per100g, amountG: null };
  }

  const naehrwerte = scaleNutritionByAmountG(per100g, amountG);
  if (!naehrwerte) {
    return { found: false, error: T_DEUTSCH('meldungNichtUmgerechnet') };
  }

  return { found: true, naehrwerte, amountG, amountEstimated };
}

export function resolveFinalWeightGrams({ sumIngredientAmountsG, calcYieldGrams, calcYieldFactor, storedFinalWeightGrams } = {}) {
  const normalizedYieldGrams = parseManualAmountG(calcYieldGrams);
  if (normalizedYieldGrams != null) return normalizedYieldGrams;

  const normalizedIngredientAmountSum = parseManualAmountG(sumIngredientAmountsG);
  const normalizedYieldFactor = parseManualAmountG(calcYieldFactor);
  if (normalizedIngredientAmountSum != null && normalizedYieldFactor != null) {
    return Math.round(normalizedIngredientAmountSum * normalizedYieldFactor * 10) / 10;
  }

  if (normalizedIngredientAmountSum != null) return normalizedIngredientAmountSum;
  return parseManualAmountG(storedFinalWeightGrams);
}

export function buildPer100gNutrition(totals, finalWeightGrams) {
  const weight = parseManualAmountG(finalWeightGrams);
  if (!totals || weight == null) return null;

  const per100g = {};
  NUTRITION_FIELDS.forEach((field) => {
    const value = totals[field];
    if (value == null) return;
    per100g[field] = roundNutritionValue(field, (value / weight) * 100);
  });
  return per100g;
}

export function filterNotIncludedIngredients(items) {
  if (!Array.isArray(items)) return [];
  return items.filter((item) => !item?.isRecipeLink && !decodeRecipeLink(item?.ingredient || ''));
}

const leereSummen = () => NUTRITION_FIELDS.reduce((acc, feld) => ({ ...acc, [feld]: 0 }), {});

/**
 * Bereitet die Zutatenliste eines Rezepts für die Berechnung auf: Überschriften und Zutaten mit
 * ignoreNutritionCalculation fallen weg, Rezeptlinks (#recipe:…) werden getrennt gerechnet.
 */
export function zerlegeZutatenFuerBerechnung(zutatenListe = []) {
  const zutaten = [];
  const rezeptLinks = [];
  (Array.isArray(zutatenListe) ? zutatenListe : [])
    .filter((item) => typeof item === 'string' || (item && typeof item === 'object' && item.type !== 'heading'))
    .map((item) => (typeof item === 'string' ? { text: item } : { ...item, text: item.text || '' }))
    .filter((item) => item.ignoreNutritionCalculation !== true)
    .forEach((item) => {
      const link = decodeRecipeLink(item.text);
      if (link) {
        rezeptLinks.push({ ingredient: item.text, link });
      } else {
        zutaten.push(item);
      }
    });
  return { zutaten, rezeptLinks };
}

/**
 * Was eine neue Berechnung aus der letzten übernimmt, gelesen aus den gespeicherten Nährwerten
 * eines Rezepts: als gefunden markierte Zutaten, KI-geschätzte Zutaten (werden neu geprüft),
 * Umformulierungen, gespeicherte manuelle Mengen und Endgewicht. Der Nährwert-Dialog baut denselben
 * Stand aus seinem Zustand.
 */
export function berechnungsStandAus(naehrwerte) {
  const n = naehrwerte || {};
  const gespeicherteUmformulierungen = n.calcReformulations || {};
  const umformulierungen = { ...gespeicherteUmformulierungen };
  filterNotIncludedIngredients(n.calcNotIncluded).forEach((item) => {
    if (item.reformulation) {
      umformulierungen[item.ingredient] = { text: item.reformulation, changeLog: item.changeLog || [] };
    }
  });
  const manuelleMengen = {};
  Object.entries(n.calcManualAmountsG || {}).forEach(([zutat, wert]) => {
    if (parseManualAmountG(wert) !== null) manuelleMengen[zutat] = wert;
  });
  return {
    akzeptierteZutaten: Array.isArray(n.calcAcceptedIngredients) ? n.calcAcceptedIngredients : [],
    kiGeschaetzteZutaten: (Array.isArray(n.calcIngredientDetails) ? n.calcIngredientDetails : [])
      .filter((detail) => detail?.aiEstimated)
      .map((detail) => detail.ingredient),
    umformulierungen,
    gespeicherteUmformulierungen,
    manuelleMengen,
    endgewichtEingabe: n.calcYieldGrams ?? null,
    ausbeuteFaktor: n.calcYieldFactor ?? null,
    gespeichertesEndgewicht: n.calcFinalWeightGrams ?? null,
    zutatenSummeGErsatz: null,
  };
}

/**
 * Baut das zu speichernde naehrwerte-Objekt: Summen, Angaben je Zutat, Zähler, Endgewicht und
 * Werte je 100 g. Felder der bisherigen Nährwerte, die die Berechnung nicht berührt, bleiben.
 */
export function baueNaehrwertDaten({
  vorherigeNaehrwerte = null,
  summen = null,
  nichtEinbezogen = null,
  gefunden = null,
  gesamt = null,
  details = null,
  akzeptiert = null,
  umformulierungen = null,
  manuelleMengen = {},
  endgewichtEingabe = null,
  ausbeuteFaktor = null,
  gespeichertesEndgewicht = null,
  zutatenSummeGErsatz = null,
  calcPending = false,
  calcCompletedAt = null,
  calcError = null,
} = {}) {
  const zutatenSumme = Array.isArray(details)
    ? sumNutritionFromIngredientDetails(details, manuelleMengen)
    : null;
  const normalisierteMengen = zutatenSumme?.normalizedManualAmounts || {};
  const endgewichtGrams = parseManualAmountG(endgewichtEingabe);
  const faktor = endgewichtGrams != null ? null : (ausbeuteFaktor ?? null);
  const finalWeightGrams = resolveFinalWeightGrams({
    sumIngredientAmountsG: zutatenSumme?.totalAmountG ?? zutatenSummeGErsatz,
    calcYieldGrams: endgewichtGrams,
    calcYieldFactor: faktor,
    storedFinalWeightGrams: gespeichertesEndgewicht,
  });
  const calcPer100g = buildPer100gNutrition(summen, finalWeightGrams);
  return {
    ...(vorherigeNaehrwerte || {}),
    ...(summen || {}),
    calcPending,
    calcCompletedAt,
    calcError,
    calcNotIncluded: nichtEinbezogen && nichtEinbezogen.length > 0 ? nichtEinbezogen : null,
    calcFoundCount: gefunden,
    calcTotalCount: gesamt,
    calcReformulations: umformulierungen && Object.keys(umformulierungen).length > 0 ? umformulierungen : null,
    calcAcceptedIngredients: akzeptiert && akzeptiert.length > 0 ? akzeptiert : null,
    calcIngredientDetails: details && details.length > 0 ? details : null,
    calcManualAmountsG: Object.keys(normalisierteMengen).length > 0 ? normalisierteMengen : null,
    calcYieldGrams: endgewichtGrams,
    calcYieldFactor: faktor,
    calcFinalWeightGrams: finalWeightGrams ?? null,
    calcPer100g: calcPer100g ?? null,
  };
}

/**
 * Berechnet die Nährwerte eines Rezepts aus seinen Zutaten.
 *
 * @param {object} p
 * @param {Array} p.zutaten Zutatenliste des Rezepts (Strings oder {text, ingredientID, type}).
 * @param {object|null} p.vorherigeNaehrwerte Bisherige naehrwerte des Rezepts (Grundlage des Ergebnisses).
 * @param {object} [p.stand] Übernommener Stand, siehe berechnungsStandAus (Standard: aus vorherigeNaehrwerte).
 * @param {Array} p.nutritionReferenceRows Referenzzeilen – nach einem Neuladen die frisch geladenen.
 * @param {Array} [p.allRecipes] Alle Rezepte, für Rezeptlinks.
 * @param {Array} [p.portionUnits] Portionseinheiten, für Rezeptlinks.
 * @param {object} p.dienste { httpsCallable, functions, db } (in Tests ersetzbar).
 * @param {AbortSignal} [p.signal] Abbruch zwischen zwei Zutaten.
 * @param {Function} [p.beiFortschritt] ({done, total, current}) vor jeder Zutat.
 * @param {Function} [p.vorDemStart] async ({total, current}), nach der Prüfung und vor der ersten Zutat
 *   (z. B. calcPending speichern). Läuft nicht, wenn es nichts zu rechnen gibt.
 * @returns {Promise<object>} status 'keine-zutaten' | 'abgebrochen' (mit summen) | 'fertig' mit
 *   summen, naehrwerte (zu speichern), ergebnis (Anzeige im Dialog), manuelleMengen (übernommene),
 *   referenzGeaendert (eine Referenz wurde zurückgeschrieben).
 */
export async function berechneNaehrwerte({
  zutaten: zutatenListe = [],
  vorherigeNaehrwerte = null,
  stand = berechnungsStandAus(vorherigeNaehrwerte),
  nutritionReferenceRows = [],
  allRecipes = [],
  portionUnits = [],
  dienste = {},
  signal = null,
  beiFortschritt = null,
  vorDemStart = null,
  jetzt = Date.now,
} = {}) {
  const { zutaten, rezeptLinks } = zerlegeZutatenFuerBerechnung(zutatenListe);
  if (zutaten.length === 0 && rezeptLinks.length === 0) {
    return { status: 'keine-zutaten' };
  }

  const anzahl = zutaten.length + rezeptLinks.length;
  const fortschritt = (done, current) => {
    if (typeof beiFortschritt === 'function') beiFortschritt({ done, total: anzahl, current });
  };
  if (typeof vorDemStart === 'function') {
    await vorDemStart({ total: anzahl, current: zutaten[0]?.text || rezeptLinks[0]?.link.recipeName || '' });
  }

  const referenzNachId = new Map(
    (nutritionReferenceRows || [])
      .map((row) => [String(row?.ingredientID || '').trim(), row])
      .filter(([id]) => Boolean(id))
  );
  const akzeptiert = new Set(stand?.akzeptierteZutaten || []);
  const kiGeschaetzt = new Set(stand?.kiGeschaetzteZutaten || []);
  const umformulierungen = stand?.umformulierungen || {};
  const summen = leereSummen();
  const notIncluded = [];
  const successfulReformulations = {};
  const ingredientDetails = [];
  let foundCount = 0;
  let skippedCount = 0;
  let referenzGeaendert = false;
  const writebackErrors = [];
  const { httpsCallable, functions } = dienste;
  const parseIngredientAmountGCallable = typeof httpsCallable === 'function'
    ? httpsCallable(functions, 'parseIngredientAmountG')
    : null;
  const parseLinkedRecipeAmountG = async (ingredientText) => {
    if (typeof parseIngredientAmountGCallable !== 'function') return null;
    return parseIngredientAmountGCallable({ ingredientText });
  };

  for (let i = 0; i < zutaten.length; i++) {
    if (signal?.aborted) break;
    const ingredientItem = zutaten[i];
    const ingredient = ingredientItem.text;
    const ingredientID = String(ingredientItem.ingredientID || '').trim();
    const existingRow = ingredientID ? referenzNachId.get(ingredientID) : null;
    fortschritt(i, ingredient);

    // Als gefunden markierte Zutaten überspringen – KI-geschätzte aber neu prüfen
    if (akzeptiert.has(ingredient) && !kiGeschaetzt.has(ingredient)) {
      foundCount++;
      continue;
    }

    try {
      const resolved = await resolveIngredientNutritionByStatus(ingredientItem, existingRow, dienste);
      if (resolved.skipped) {
        skippedCount++;
        continue;
      }
      if (resolved.wroteBackReference) referenzGeaendert = true;
      if (resolved.writebackError) writebackErrors.push(resolved.writebackError);
      if (resolved.found) {
        const { naehrwerte: n, fromReference, source, searchTerm, aiEstimated } = resolved;
        NUTRITION_FIELDS.forEach((feld) => {
          summen[feld] += n[feld] || 0;
        });
        foundCount++;
        ingredientDetails.push({
          ingredient,
          naehrwerte: n,
          amountG: resolved.amountG ?? null,
          searchTerm: searchTerm || null,
          aiEstimated: Boolean(aiEstimated),
          fromReference,
          source,
        });
        if (umformulierungen[ingredient]) {
          successfulReformulations[ingredient] = umformulierungen[ingredient];
        }
        continue;
      }
      if (resolved.noAmountG && resolved.naehrwerte) {
        ingredientDetails.push({
          ingredient,
          naehrwerte: resolved.naehrwerte,
          amountG: null,
          noAmountG: true,
          searchTerm: resolved.searchTerm || null,
          aiEstimated: Boolean(resolved.aiEstimated),
          fromReference: resolved.fromReference,
          source: resolved.source,
        });
        continue;
      }
      const reform = umformulierungen[ingredient];
      notIncluded.push({
        ingredient,
        error: resolved.error || T_DEUTSCH('meldungNichtGefunden'),
        ...(reform && { reformulation: reform.text, changeLog: reform.changeLog }),
      });
    } catch (err) {
      console.error(`Auto-calculation failed for "${ingredient}":`, err);
      const reform = umformulierungen[ingredient];
      notIncluded.push({
        ingredient,
        error: mapNutritionCalcError(err),
        ...(reform && { reformulation: reform.text, changeLog: reform.changeLog }),
      });
    }
  }

  for (let i = 0; i < rezeptLinks.length; i++) {
    if (signal?.aborted) break;
    const { ingredient, link } = rezeptLinks[i];

    if (akzeptiert.has(ingredient)) {
      fortschritt(zutaten.length + i, ingredient);
      foundCount++;
      continue;
    }
    fortschritt(zutaten.length + i, link.recipeName);

    const linkedRecipe = allRecipes.find((r) => r.id === link.recipeId);
    if (!linkedRecipe) {
      notIncluded.push({
        ingredient,
        error: T_DEUTSCH('meldungVerlinktGeloescht', { name: link.recipeName }),
        isRecipeLink: true,
      });
      continue;
    }
    const resolvedLink = await resolveLinkedRecipeNutrition({
      link,
      linkedRecipe,
      parseIngredientAmountG: parseLinkedRecipeAmountG,
      portionUnits,
    });
    if (!resolvedLink.found) {
      notIncluded.push({
        ingredient,
        error: resolvedLink.error || T_DEUTSCH('meldungVerlinktNichtUmgerechnet', { name: link.recipeName }),
        isRecipeLink: true,
      });
      continue;
    }
    if (resolvedLink.noAmountG) {
      ingredientDetails.push({
        ingredient,
        naehrwerte: resolvedLink.naehrwerte,
        amountG: null,
        noAmountG: true,
        searchTerm: null,
        aiEstimated: false,
      });
      continue;
    }
    NUTRITION_FIELDS.forEach((feld) => {
      summen[feld] += resolvedLink.naehrwerte[feld] || 0;
    });
    ingredientDetails.push({
      ingredient,
      naehrwerte: resolvedLink.naehrwerte,
      amountG: resolvedLink.amountG,
      amountEstimated: resolvedLink.amountEstimated,
      searchTerm: null,
      aiEstimated: false,
    });
    foundCount++;
  }

  if (signal?.aborted) {
    return { status: 'abgebrochen', summen };
  }

  // Gespeicherte manuelle Mengen bleiben, solange die Zutat weiter ohne Menge berechnet wird
  const manuelleMengen = {};
  let gefundenDurchManuelleMenge = 0;
  Object.entries(stand?.manuelleMengen || {}).forEach(([zutat, wert]) => {
    const ohneMenge = ingredientDetails.some((detail) => detail.ingredient === zutat && detail.noAmountG);
    if (ohneMenge && parseManualAmountG(wert) !== null) {
      manuelleMengen[zutat] = wert;
      gefundenDurchManuelleMenge++;
    }
  });

  const gefunden = foundCount + gefundenDurchManuelleMenge;
  const gesamt = anzahl - skippedCount;
  const akzeptiertListe = akzeptiert.size > 0 ? [...akzeptiert] : undefined;
  const alleUmformulierungen = {
    ...(stand?.gespeicherteUmformulierungen || {}),
    ...successfulReformulations,
  };
  const nichtEinbezogen = filterNotIncludedIngredients(notIncluded);
  const naehrwerte = baueNaehrwertDaten({
    vorherigeNaehrwerte,
    summen,
    nichtEinbezogen,
    gefunden,
    gesamt,
    details: ingredientDetails,
    akzeptiert: akzeptiertListe,
    umformulierungen: alleUmformulierungen,
    manuelleMengen,
    endgewichtEingabe: stand?.endgewichtEingabe ?? null,
    ausbeuteFaktor: stand?.ausbeuteFaktor ?? null,
    gespeichertesEndgewicht: stand?.gespeichertesEndgewicht ?? null,
    zutatenSummeGErsatz: stand?.zutatenSummeGErsatz ?? null,
    calcPending: false,
    calcCompletedAt: jetzt(),
    calcError: null,
  });
  const ergebnis = {
    foundCount: gefunden,
    totalCount: gesamt,
    notIncluded: nichtEinbezogen,
    ...(akzeptiertListe && { acceptedIngredients: akzeptiertListe }),
    ...(Object.keys(alleUmformulierungen).length > 0 && { calcReformulations: alleUmformulierungen }),
    ...(ingredientDetails.length > 0 && { ingredientDetails }),
    ...(naehrwerte.calcYieldGrams != null && { calcYieldGrams: naehrwerte.calcYieldGrams }),
    ...(naehrwerte.calcFinalWeightGrams != null && { calcFinalWeightGrams: naehrwerte.calcFinalWeightGrams }),
    ...(naehrwerte.calcPer100g && { calcPer100g: naehrwerte.calcPer100g }),
    ...(writebackErrors.length > 0 && {
      writebackError: writebackErrors[0]?.message || T_DEUTSCH('meldungReferenzFehlgeschlagen'),
    }),
  };

  return { status: 'fertig', summen, naehrwerte, ergebnis, manuelleMengen, referenzGeaendert };
}

/**
 * Referenzzeilen samt gerade angelegter Entwürfe (Status „Neu“), für den Fall, dass das Neuladen
 * nach dem Anlegen scheitert: Die neuen ingredientIDs sollen trotzdem gerechnet werden.
 */
export function referenzZeilenMitEntwuerfen(zeilen = [], entwuerfe = []) {
  const vorhanden = new Set((zeilen || []).map((row) => String(row?.ingredientID || '').trim()));
  const neu = (entwuerfe || [])
    .filter((entwurf) => entwurf?.ingredientID && !vorhanden.has(entwurf.ingredientID))
    .map((entwurf) => ({
      ingredientID: entwurf.ingredientID,
      displayName: entwurf.displayName || '',
      synonyms: entwurf.synonyms || [],
      possibleUnits: entwurf.possibleUnits || [],
      name: entwurf.synonyms?.[0] || entwurf.displayName || entwurf.ingredientID,
      status: NUTRITION_REFERENCE_NEW_STATUS,
      source: '',
      nutritionRelevant: true,
    }));
  return [...(zeilen || []), ...neu];
}
