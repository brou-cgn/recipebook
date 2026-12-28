/**
 * Rechnet gespeicherte Nährwerte eines Rezepts nach (Tech-Check F25), mit demselben Ergebnis wie „Neu berechnen“ in der
 * App (berechneNaehrwerte in src/utils/nutritionCalculation.js): Zuordnung über die ingredientID, Angaben je Zutat,
 * Handmengen und verlinkte Rezepte zählen mit, gespeichert werden Summen für das ganze Rezept.
 *
 * Der Unterschied: Wie viel Gramm eine Zutat hat, steht schon an der letzten Berechnung. Neu kommen nur die Werte aus
 * der Referenz, und die KI wird nur für Zutaten gefragt, die seitdem dazugekommen sind. Hat die Referenz keine Werte,
 * bleiben die letzten stehen; neue erzeugt nur die App.
 */

const {rezeptVerweis} = require('./ablaufprofil');
const {
  baueNaehrwertDaten, deriveLinkedRecipePer100g, parseManualAmountG, scaleNutritionByAmountG,
  sumNutritionFromIngredientDetails,
} = require('./naehrwertSumme');
const {getNutritionValuesForSource, hasExplicitQuantityInIngredient} = require('./nutritionCore');

const liste = (wert) => (Array.isArray(wert) ? wert : []);

/**
 * Zutaten, die in die Nährwerte eingehen: ohne Überschriften und ohne die davon ausgenommenen.
 * @param {Object} rezept
 * @return {Array<{text: string, ingredientID: string}>}
 */
function zutatenZumRechnen(rezept) {
  return liste(rezept?.zutaten || rezept?.ingredients)
      .map((eintrag) => (typeof eintrag === 'string' ? {text: eintrag} : eintrag))
      .filter((eintrag) => eintrag && eintrag.type !== 'heading' && eintrag.ignoreNutritionCalculation !== true)
      .map(({text, ingredientID}) => ({text: String(text || ''), ingredientID: String(ingredientID || '').trim()}))
      .filter(({text}) => text.trim() !== '');
}

/** Gramm einer Zutat. Ohne Zahl im Text zählt das Standardgewicht der Referenz, sonst die Menge der letzten Berechnung. */
async function grammVon(text, referenz, letzte, schaetzeGramm) {
  if (!hasExplicitQuantityInIngredient(text)) {
    return parseManualAmountG(referenz.defaultAmountG) ?? letzte?.amountG ?? null;
  }
  if (letzte) return letzte.amountG ?? null;
  const gewicht = /^\s*(\d+(?:[.,]\d+)?)\s*(kg|g)\b/i.exec(text);
  if (!gewicht) return schaetzeGramm(text);
  return Number(gewicht[1].replace(',', '.')) * (gewicht[2].toLowerCase() === 'kg' ? 1000 : 1);
}

async function rechneZutat(text, referenz, letzte, schaetzeGramm) {
  const source = String(referenz.source || '').trim();
  const je100g = getNutritionValuesForSource(referenz, source);
  if (!Object.values(je100g).some((wert) => wert > 0)) return letzte || null;
  // Ältere Berechnungen haben die Menge nicht vermerkt, ihre Werte gelten aber schon für sie
  if (letzte && letzte.amountG == null && !letzte.noAmountG) return letzte;

  const amountG = await grammVon(text, referenz, letzte, schaetzeGramm);
  return {
    ingredient: text,
    naehrwerte: amountG == null ? je100g : scaleNutritionByAmountG(je100g, amountG),
    amountG,
    ...(amountG == null ? {noAmountG: true} : {}),
    searchTerm: referenz.searchTerm || null,
    aiEstimated: source.toLowerCase() === 'ai-generiert',
    fromReference: true,
    source,
  };
}

/** Eine verlinkte Zutat braucht ihre Menge aus der App: Wie viel „1 Portion Pesto“ wiegt, klärt der Dialog. */
function rechneVerlinktes(verlinkt, letzte) {
  const je100g = deriveLinkedRecipePer100g(verlinkt?.naehrwerte);
  if (!letzte || !je100g || (letzte.amountG == null && !letzte.noAmountG)) return letzte || null;
  return {...letzte, naehrwerte: letzte.noAmountG ? je100g : scaleNutritionByAmountG(je100g, letzte.amountG)};
}

/**
 * @param {Object} rezept - Rezept mit den Nährwerten der letzten Berechnung
 * @param {Object} quellen
 * @param {Map<string, Object>} quellen.referenzen - ingredientID → Dokument aus nutritionReferences
 * @param {Map<string, Object>} quellen.rezepte - Rezept-ID → Rezept, für verlinkte Rezepte
 * @param {function(string): Promise<number|null>} quellen.schaetzeGramm - Gramm aus dem Text einer neuen Zutat
 * @return {Promise<Object|null>} die zu speichernden naehrwerte, null wenn es nichts zu rechnen gibt
 */
async function rechneNaehrwerteNach(rezept, {referenzen, rezepte, schaetzeGramm}) {
  const vorher = rezept.naehrwerte || {};
  const letzteAngaben = new Map(liste(vorher.calcIngredientDetails).map((angabe) => [angabe.ingredient, angabe]));
  const letzteFehler = new Map(liste(vorher.calcNotIncluded).map((eintrag) => [eintrag.ingredient, eintrag]));
  const alsGefundenMarkiert = new Set(liste(vorher.calcAcceptedIngredients));

  const details = [];
  const nichtEinbezogen = [];
  let markiert = 0;
  let ohneBelang = 0;
  const zutaten = zutatenZumRechnen(rezept);
  for (const {text, ingredientID} of zutaten) {
    const letzte = letzteAngaben.get(text);
    if (alsGefundenMarkiert.has(text) && !letzte?.aiEstimated) {
      markiert += 1;
      continue;
    }
    const verweis = rezeptVerweis(text);
    if (verweis) {
      const angabe = rechneVerlinktes(rezepte.get(verweis.recipeId), letzte);
      if (angabe) details.push(angabe);
      continue;
    }
    const referenz = referenzen.get(ingredientID);
    if (referenz?.nutritionRelevant === false) {
      ohneBelang += 1;
      continue;
    }
    const angabe = referenz ? await rechneZutat(text, referenz, letzte, schaetzeGramm) : letzte;
    if (angabe) {
      details.push(angabe);
    } else {
      nichtEinbezogen.push(letzteFehler.get(text) || {
        ingredient: text,
        error: referenz ?
          'Nährwerte konnten nicht ermittelt werden (Datenerfassung ausstehend)' :
          'Keine ingredientID zugeordnet',
      });
    }
  }

  const manuelleMengen = vorher.calcManualAmountsG || {};
  const {totals, normalizedManualAmounts} = sumNutritionFromIngredientDetails(details, manuelleMengen);
  if (!totals) return null;
  const mitMenge = details.filter((angabe) => !angabe.noAmountG || angabe.ingredient in normalizedManualAmounts);
  return baueNaehrwertDaten({
    vorherigeNaehrwerte: vorher,
    summen: totals,
    nichtEinbezogen,
    gefunden: markiert + mitMenge.length,
    gesamt: zutaten.length - ohneBelang,
    details,
    akzeptiert: vorher.calcAcceptedIngredients,
    umformulierungen: vorher.calcReformulations,
    manuelleMengen,
    endgewichtEingabe: vorher.calcYieldGrams,
    ausbeuteFaktor: vorher.calcYieldFactor,
    gespeichertesEndgewicht: vorher.calcFinalWeightGrams,
    calcCompletedAt: Date.now(),
  });
}

/**
 * Passen die gespeicherten Summen zu den Angaben, aus denen sie entstanden sind?
 *
 * Bis zum 28.12.2026 hat der Nachtlauf Werte je Portion gespeichert (F25), und „Neu berechnen“ ließ Handmengen weg
 * (P59). Solche Rezepte findet diese Prüfung, und künftig auch jeden neuen Fehler dieser Art.
 * @param {Object} rezept
 * @return {boolean} true auch dann, wenn sich nichts vergleichen lässt
 */
function summenStimmen(rezept) {
  const naehrwerte = rezept?.naehrwerte || {};
  if (naehrwerte.kalorien == null) return true;

  const {totals} = sumNutritionFromIngredientDetails(
      liste(naehrwerte.calcIngredientDetails), naehrwerte.calcManualAmountsG || {});
  if (totals) {
    // Ältere Berechnungen haben je Portion gerundet: auf ganze Kalorien, Salz auf zwei Stellen, den Rest auf eine
    const rundung = (feld) => ({kalorien: 0.5, salz: 0.005}[feld] ?? 0.05) * (parseManualAmountG(rezept.portionen) ?? 1);
    return Object.entries(totals).every(([feld, summe]) => (
      Math.abs((naehrwerte[feld] || 0) - summe) <= summe * 0.01 + rundung(feld) + 0.001
    ));
  }
  // Ohne Angaben je Zutat bleiben die gerundeten Werte je 100 g: genug, um einen Faktor von zwei und mehr zu erkennen
  const gramm = parseManualAmountG(naehrwerte.calcFinalWeightGrams);
  const je100g = parseManualAmountG(naehrwerte.calcPer100g?.kalorien);
  if (gramm == null || je100g == null) return true;
  const summe = (je100g * gramm) / 100;
  return Math.abs(naehrwerte.kalorien - summe) <= summe * 0.2;
}

/**
 * Welche Rezepte nachzurechnen sind, in der Reihenfolge dafür: verlinkte vor denen, die sie verlinken.
 * @param {Map<string, Object>} rezepte - Rezept-ID → Rezept
 * @param {function(Object): boolean} nutztNeueReferenz - ob sich seit der letzten Berechnung eine Referenz geändert hat
 * @return {Map<string, 'referenz'|'summe'|'verlinkt'>} Rezept-ID → Grund
 */
function findeBetroffene(rezepte, nutztNeueReferenz) {
  const berechnetAm = (recipeId) => rezepte.get(recipeId)?.naehrwerte?.calcCompletedAt ?? null;
  const betroffen = new Map();
  const geprueft = new Set();
  const unterwegs = new Set();
  const pruefe = (recipeId) => {
    if (geprueft.has(recipeId) || berechnetAm(recipeId) == null) return;
    geprueft.add(recipeId);
    unterwegs.add(recipeId);
    const rezept = rezepte.get(recipeId);
    // Verlinken sich zwei Rezepte gegenseitig, wäre sonst jede Nacht eines davon älter als das andere
    const verlinkte = zutatenZumRechnen(rezept)
        .map(({text}) => rezeptVerweis(text)?.recipeId)
        .filter((id) => id && !unterwegs.has(id));
    verlinkte.forEach(pruefe);
    unterwegs.delete(recipeId);

    if (nutztNeueReferenz(rezept)) {
      betroffen.set(recipeId, 'referenz');
    } else if (!summenStimmen(rezept)) {
      betroffen.set(recipeId, 'summe');
    } else if (verlinkte.some((id) => betroffen.has(id) || berechnetAm(id) > berechnetAm(recipeId))) {
      betroffen.set(recipeId, 'verlinkt');
    }
  };
  [...rezepte.keys()].forEach(pruefe);
  return betroffen;
}

module.exports = {zutatenZumRechnen, rechneNaehrwerteNach, summenStimmen, findeBetroffene};
