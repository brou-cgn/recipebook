/**
 * Angaben zu Wein und Sekt in der Getränkeverwaltung (DrinkManagementPage.js): Rebsorte(n) und Geschmacksprofil.
 * Das Herkunftsland gilt für jedes Getränk und steht in src/i18n/laender.js.
 *
 * Rebsorten sind Inhalt: gespeichert, wie eingegeben (`rebsorten: string[]`); die Vorschläge unten helfen nur bei
 * einheitlicher Schreibweise. Das Geschmacksprofil ist eine feste Auswahl (`geschmacksprofil: string[]` mit den ids
 * aus GESCHMACKSPROFIL), angezeigt über die Texte geschmack_<id> in src/i18n/texte/getraenke.js.
 */
import { getDrinkParentCategoryId } from './drinkCategories';

// Häufige Rebsorten als Vorschlag; Synonyme (Spätburgunder/Pinot Noir) stehen bewusst beide da
export const REBSORTEN_VORSCHLAEGE = [
  // weiß
  'Riesling', 'Silvaner', 'Müller-Thurgau', 'Grauburgunder', 'Pinot Grigio', 'Weißburgunder', 'Chardonnay',
  'Sauvignon Blanc', 'Gewürztraminer', 'Scheurebe', 'Kerner', 'Bacchus', 'Muskateller', 'Gutedel',
  'Grüner Veltliner', 'Chenin Blanc', 'Viognier', 'Sémillon', 'Albariño', 'Verdejo', 'Vermentino',
  'Garganega', 'Glera', 'Melon de Bourgogne',
  // rot
  'Spätburgunder', 'Pinot Noir', 'Frühburgunder', 'Dornfelder', 'Lemberger', 'Blaufränkisch', 'Trollinger',
  'Portugieser', 'Regent', 'Zweigelt', 'St. Laurent', 'Merlot', 'Cabernet Sauvignon', 'Cabernet Franc',
  'Syrah', 'Grenache', 'Tempranillo', 'Sangiovese', 'Nebbiolo', 'Barbera', 'Montepulciano', 'Primitivo',
  'Zinfandel', 'Malbec', 'Gamay', 'Carménère', 'Pinotage', 'Touriga Nacional', "Nero d'Avola", 'Corvina',
];

// Feste Begriffe, in dieser Reihenfolge angezeigt und gespeichert: Süße, Körper, Aroma, Struktur
export const GESCHMACKSPROFIL = [
  'trocken', 'feinherb', 'suess',
  'leicht', 'vollmundig', 'kraeftig',
  'frisch', 'fruchtbetont', 'aromatisch', 'blumig', 'mineralisch', 'wuerzig',
  'samtig', 'tanninreich', 'holzbetont',
];

/**
 * Wein (auch Weiß-, Rot-, Roséwein) oder Sekt: nur dann fragt das Formular nach Rebsorte(n) und Geschmacksprofil.
 * @param {string} kategorie - id aus DRINK_CATEGORIES
 * @returns {boolean}
 */
export function istWeinArt(kategorie) {
  if (!kategorie) return false;
  return kategorie === 'wein' || kategorie === 'sekt' || getDrinkParentCategoryId(kategorie) === 'wein';
}

/**
 * Eingegebene Rebsorten zum Speichern: getrimmt, ohne leere und ohne doppelte (Groß-/Kleinschreibung egal).
 * @param {unknown} liste
 * @returns {string[]}
 */
export function bereinigeRebsorten(liste) {
  if (!Array.isArray(liste)) return [];
  const gesehen = new Set();
  return liste.reduce((ergebnis, eintrag) => {
    const wert = typeof eintrag === 'string' ? eintrag.trim() : '';
    const schluessel = wert.toLocaleLowerCase('de');
    if (wert && !gesehen.has(schluessel)) {
      gesehen.add(schluessel);
      ergebnis.push(wert);
    }
    return ergebnis;
  }, []);
}

/**
 * Gewähltes Geschmacksprofil zum Speichern: nur bekannte ids, in der Reihenfolge von GESCHMACKSPROFIL.
 * @param {unknown} ids
 * @returns {string[]}
 */
export function bereinigeGeschmacksprofil(ids) {
  if (!Array.isArray(ids)) return [];
  return GESCHMACKSPROFIL.filter((id) => ids.includes(id));
}

/**
 * Vorschläge für das Rebsorten-Feld: die festen Vorschläge und alles, was schon bei Getränken steht.
 * @param {Array} getraenke - Getränke mit `rebsorten`
 * @returns {string[]} alphabetisch
 */
export function rebsortenVorschlaege(getraenke = []) {
  const vorhandene = (Array.isArray(getraenke) ? getraenke : [])
    .flatMap((getraenk) => (Array.isArray(getraenk?.rebsorten) ? getraenk.rebsorten : []));
  return bereinigeRebsorten([...REBSORTEN_VORSCHLAEGE, ...vorhandene])
    .sort((a, b) => a.localeCompare(b, 'de', { sensitivity: 'base' }));
}
