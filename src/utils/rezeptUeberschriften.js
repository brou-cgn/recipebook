/**
 * Zwischenüberschriften in importierten Zutaten und Zubereitungsschritten (Client-Seite).
 *
 * Spiegel von functions/shared/rezeptUeberschriften.js – dort steht, wie es zusammenhängt. Kurz: Unterwegs ist eine
 * Überschrift ein Text mit „### “ davor (wie beim CSV-Import), im Rezept ein Eintrag {type: 'heading', text}. Mit
 * einer Überschrift sind alle Einträge Objekte, ohne bleiben es Texte – so speichert RecipeForm.
 *
 * Beide Seiten liefern dieselben Ergebnisse; das prüft rezeptUeberschriften.test.js.
 */

/** Schreibweise einer Überschrift in einer Textliste. */
export const UEBERSCHRIFT_PRAEFIX = '### ';

// Mindestens zwei Rauten wie eine Markdown-Überschrift („## Teig“, „### Teig“); eine einzelne Raute bleibt Text.
const RAUTEN = /^#{2,6}\s*/;

// Allgemeine Abschnittsnamen sind keine Zwischenüberschrift: Sie benennen die ganze Liste.
const ABSCHNITTSNAME = /^(zutaten|zutatenliste|ingredients?|zubereitung|anleitung|instructions?|directions?|method|schritte|steps?)(\s+(für|for)\b.*)?$/i;

/**
 * Text einer Überschrift ohne Rauten und ohne Doppelpunkt am Ende.
 * @param {string} text
 * @returns {string}
 */
export function bereinigeUeberschrift(text) {
  return String(text).replace(RAUTEN, '').replace(/\s*:\s*$/, '').trim();
}

/**
 * Ist dieser Eintrag eine Überschrift? Erkannt werden „### Teig“ (auch „## Teig“) und bei Zutaten eine kurze Zeile
 * ohne Ziffern mit Doppelpunkt am Ende („Für den Teig:“) – eine Zutat endet nie so.
 * @param {string} text - Eintrag als Text
 * @param {'ingredient'|'step'} art
 * @returns {boolean}
 */
export function istUeberschrift(text, art = 'ingredient') {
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
 * @returns {boolean}
 */
export function istAbschnittsname(text) {
  return ABSCHNITTSNAME.test(String(text || '').trim());
}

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
    return { type: 'heading', text: ueberschrift };
  }
  return { type: art, text };
}

/**
 * Zutaten oder Schritte eines Imports in Rezeptform: Überschriften werden zu {type: 'heading', text}. Mit einer
 * Überschrift sind alle Einträge Objekte, ohne bleiben es Texte. Leere Einträge fallen weg.
 * @param {Array<*>} liste - Texte und/oder Objekte
 * @param {'ingredient'|'step'} art
 * @returns {Array<string|{type: string, text: string}>}
 */
export function mitUeberschriften(liste, art = 'ingredient') {
  if (!Array.isArray(liste)) return [];
  const eintraege = liste.map((eintrag) => alsEintrag(eintrag, art)).filter(Boolean);
  const hatUeberschrift = eintraege.some((eintrag) => eintrag.type === 'heading');
  return hatUeberschrift ? eintraege : eintraege.map((eintrag) => eintrag.text);
}

/**
 * Zahl der Einträge ohne Überschriften (Texte mit „### “ oder Objekte mit type 'heading').
 * @param {Array<*>} liste
 * @param {'ingredient'|'step'} art
 * @returns {number}
 */
export function anzahlOhneUeberschriften(liste, art = 'step') {
  if (!Array.isArray(liste)) return 0;
  return liste.filter((eintrag) => {
    if (eintrag && typeof eintrag === 'object') return eintrag.type !== 'heading';
    return !istUeberschrift(eintrag, art);
  }).length;
}
