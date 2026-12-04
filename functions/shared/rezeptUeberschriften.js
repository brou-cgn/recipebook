/**
 * Zwischenüberschriften in importierten Zutaten und Zubereitungsschritten, gemeinsam für alle Importwege.
 *
 * Im Rezept ist eine Überschrift ein Eintrag {type: 'heading', text} in `ingredients` bzw. `steps`; gibt es eine,
 * stehen alle Einträge als Objekte da ({type: 'ingredient'|'step', text}), sonst als reine Texte. So speichert es
 * RecipeForm, und so liefern es die Importe.
 *
 * Unterwegs sind Zutaten und Schritte Texte: Gemini antwortet nach RECIPE_EXTRACTION_RESPONSE_SCHEMA mit Listen von
 * Texten, und das Zusammenführen mehrerer Fotos rechnet mit Texten. Eine Überschrift ist dort ein Text mit „### “
 * davor – dieselbe Schreibweise wie beim CSV-Import (src/utils/csvBulkImport.js). Erst beim Übernehmen ins Rezept
 * (buildRecipeFieldsFromResult, addRecipeViaAPI; im Client buildRecipeFromAiResult) wird daraus die Rezeptform.
 *
 * Spiegel im Client: src/utils/rezeptUeberschriften.js. Beide geben dieselben Ergebnisse, das prüft
 * src/utils/rezeptUeberschriften.test.js.
 */

/** Schreibweise einer Überschrift in einer Textliste. */
const UEBERSCHRIFT_PRAEFIX = '### ';

// Mindestens zwei Rauten wie eine Markdown-Überschrift („## Teig“, „### Teig“); eine einzelne Raute bleibt Text.
const RAUTEN = /^#{2,6}\s*/;

// Allgemeine Abschnittsnamen sind keine Zwischenüberschrift: Sie benennen die ganze Liste.
const ABSCHNITTSNAME = /^(zutaten|zutatenliste|ingredients?|zubereitung|anleitung|instructions?|directions?|method|schritte|steps?)(\s+(für|for)\b.*)?$/i;

/**
 * Regel für Gemini, angehängt hinter dem Prompt aus den Einstellungen (wie scanSpracheRegel), damit eine Änderung
 * dort sie nicht verliert. Das Antwortschema bleibt bei Listen von Texten.
 */
const UEBERSCHRIFTEN_REGEL = '\n\nZWISCHENÜBERSCHRIFTEN: Ist die Zutatenliste oder die Zubereitung in der Quelle in ' +
  'Abschnitte gegliedert (z. B. "Für den Teig", "Für die Füllung", "Sauce", "Zum Servieren"), übernimm jede ' +
  'Abschnittsüberschrift als eigenen Eintrag an ihrer Stelle in "zutaten" bzw. "zubereitung" und setze "### " davor, ' +
  'ohne Doppelpunkt am Ende (z. B. "### Für den Teig"). Die Einträge darunter bleiben normale Zutaten bzw. Schritte. ' +
  'Eine Überschrift ist keine Zutat und kein Schritt. Erfinde keine Überschriften: Hat die Quelle keine Abschnitte, ' +
  'enthalten "zutaten" und "zubereitung" keinen Eintrag mit "###".';

/**
 * Text einer Überschrift ohne Rauten und ohne Doppelpunkt am Ende.
 * @param {string} text
 * @return {string}
 */
function bereinigeUeberschrift(text) {
  return String(text).replace(RAUTEN, '').replace(/\s*:\s*$/, '').trim();
}

/**
 * Ist dieser Eintrag eine Überschrift? Erkannt werden die Schreibweise „### Teig“ (auch „## Teig“) und bei Zutaten
 * eine kurze Zeile ohne Ziffern mit Doppelpunkt am Ende („Für den Teig:“) – eine Zutat endet nie so.
 * @param {string} text - Eintrag als Text
 * @param {'ingredient'|'step'} art
 * @return {boolean}
 */
function istUeberschrift(text, art = 'ingredient') {
  if (typeof text !== 'string') return false;
  const getrimmt = text.trim();
  if (RAUTEN.test(getrimmt)) return true;
  if (art !== 'ingredient') return false;
  if (!/:$/.test(getrimmt) || /\d/.test(getrimmt)) return false;
  const woerter = getrimmt.slice(0, -1).trim().split(/\s+/).filter(Boolean);
  return woerter.length > 0 && woerter.length <= 6;
}

/**
 * Benennt der Text die ganze Liste („Zutaten“, „Zubereitung“, „Zutaten für 4 Personen“) statt eines Abschnitts?
 * @param {string} text - Überschrift ohne Rauten und Doppelpunkt
 * @return {boolean}
 */
function istAbschnittsname(text) {
  return ABSCHNITTSNAME.test(String(text || '').trim());
}

/**
 * Ein Eintrag in Rezeptform oder null, wenn nichts davon übrig bleibt.
 * @param {*} eintrag - Text oder Objekt ({type?, text})
 * @param {'ingredient'|'step'} art
 * @return {{type: string, text: string}|null}
 */
function alsEintrag(eintrag, art) {
  let text;
  let typ = null;
  if (eintrag && typeof eintrag === 'object') {
    text = typeof eintrag.text === 'string' ? eintrag.text : '';
    if (eintrag.type === 'heading') typ = 'heading';
  } else if (typeof eintrag === 'string' || typeof eintrag === 'number') {
    text = String(eintrag);
  } else {
    return null;
  }
  text = text.trim();
  if (!text) return null;
  if (typ === 'heading' || istUeberschrift(text, art)) {
    const ueberschrift = bereinigeUeberschrift(text);
    // Ein allgemeiner Abschnittsname („Zutaten:“) ist keine Zwischenüberschrift und fällt weg.
    if (!ueberschrift || istAbschnittsname(ueberschrift)) return null;
    return {type: 'heading', text: ueberschrift};
  }
  return {type: art, text};
}

/**
 * Zutaten oder Schritte eines Imports in Rezeptform: Überschriften werden zu {type: 'heading', text}. Mit einer
 * Überschrift sind alle Einträge Objekte, ohne bleiben es Texte (wie RecipeForm speichert). Leere Einträge fallen
 * weg.
 * @param {Array<*>} liste - Texte und/oder Objekte
 * @param {'ingredient'|'step'} art
 * @return {Array<string|{type: string, text: string}>}
 */
function mitUeberschriften(liste, art = 'ingredient') {
  if (!Array.isArray(liste)) return [];
  const eintraege = liste.map((eintrag) => alsEintrag(eintrag, art)).filter(Boolean);
  const hatUeberschrift = eintraege.some((eintrag) => eintrag.type === 'heading');
  return hatUeberschrift ? eintraege : eintraege.map((eintrag) => eintrag.text);
}

/**
 * Zahl der Einträge ohne Überschriften (Texte mit „### “ oder Objekte mit type 'heading').
 * @param {Array<*>} liste
 * @param {'ingredient'|'step'} art
 * @return {number}
 */
function anzahlOhneUeberschriften(liste, art = 'step') {
  if (!Array.isArray(liste)) return 0;
  return liste.filter((eintrag) => {
    if (eintrag && typeof eintrag === 'object') return eintrag.type !== 'heading';
    return !istUeberschrift(eintrag, art);
  }).length;
}

module.exports = {
  UEBERSCHRIFT_PRAEFIX,
  UEBERSCHRIFTEN_REGEL,
  istUeberschrift,
  istAbschnittsname,
  bereinigeUeberschrift,
  mitUeberschriften,
  anzahlOhneUeberschriften,
};
