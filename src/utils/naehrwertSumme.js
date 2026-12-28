/**
 * Nährwerte eines ganzen Rezepts aus den Angaben je Zutat (Tech-Check F25).
 *
 * Gespeichert werden immer die Summen für das ganze Rezept, nie Werte je Portion: Die Anzeige teilt selbst durch die
 * Portionen (naehrwertePerPortion in nutritionUtils.js). Zutaten ohne Menge zählen nur mit den von Hand ergänzten Gramm.
 *
 * Gegenstück in den Functions: functions/shared/naehrwertSumme.js mit demselben Code (App und Functions werden getrennt
 * gebaut). src/utils/naehrwertSumme.test.js prüft beide Seiten: Wer hier etwas ändert, ändert es dort genauso.
 */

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
