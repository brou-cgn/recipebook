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

// Art aus der Wein-Analyse (functions/shared/weinAnalyse.js, ARTEN) → Getränkekategorie
const KATEGORIE_FUER_ART = {
  weisswein: 'wein_weisswein',
  rotwein: 'wein_rotwein',
  rose: 'wein_rose',
  schaumwein: 'sekt',
  wein: 'wein',
};

/**
 * @param {string} art - weisswein, rotwein, rose, schaumwein, wein oder kein_wein
 * @returns {string|null} id aus DRINK_CATEGORIES
 */
export function kategorieAusWeinArt(art) {
  return KATEGORIE_FUER_ART[art] || null;
}

/**
 * Übernimmt das Ergebnis der Wein-Analyse (Cloud Function analysiereWeinUrl) ins Getränkeformular, das die
 * Person danach prüft, ändert und selbst speichert:
 *  - Name nur, wenn das Feld leer ist (ein eingetippter oder verlinkter Name bleibt);
 *  - Kategorie, wenn keine oder eine Wein-Kategorie gewählt ist; ein „Wein“ mit unklarer Farbe ersetzt keine
 *    schon gewählte Weinfarbe, eine andere Kategorie (etwa Bier) bleibt;
 *  - Herkunftsland, Rebsorten und Geschmacksprofil ersetzen die bisherigen, wenn die Analyse welche liefert.
 *    Rebsorten und Profil nur, wenn die Kategorie danach Wein oder Sekt ist (sonst zeigt das Formular sie nicht);
 *  - der Weblink wird gemerkt (quelleUrl).
 * Ohne erkannten Wein bleibt das Formular unverändert.
 * @param {object} form - Formularzustand der Getränkeverwaltung
 * @param {object} analyse - Antwort von analysiereWeinUrl
 * @returns {{form: object, uebernommen: string[]}} uebernommen: name, kategorie, herkunftsland, rebsorten,
 *   geschmacksprofil (in dieser Reihenfolge, nur was die Analyse gesetzt hat)
 */
export function uebernimmWeinAnalyse(form, analyse) {
  if (!analyse?.erkannt) return { form, uebernommen: [] };
  const neu = { ...form, quelleUrl: analyse.url || form.quelleUrl || '' };
  const uebernommen = [];

  const name = typeof analyse.name === 'string' ? analyse.name.trim() : '';
  if (name && !String(form.name || '').trim()) {
    neu.name = name;
    uebernommen.push('name');
  }

  const kategorie = kategorieAusWeinArt(analyse.art);
  const darfKategorie = !form.kategorie || istWeinArt(form.kategorie);
  const wuerdeFarbeVerlieren = kategorie === 'wein' && Boolean(form.kategorie);
  if (kategorie && darfKategorie && !wuerdeFarbeVerlieren && kategorie !== form.kategorie) {
    neu.kategorie = kategorie;
    uebernommen.push('kategorie');
  }

  const land = typeof analyse.herkunftsland === 'string' ? analyse.herkunftsland.trim().toUpperCase() : '';
  if (/^[A-Z]{2}$/.test(land) && land !== form.herkunftsland) {
    neu.herkunftsland = land;
    uebernommen.push('herkunftsland');
  }

  if (istWeinArt(neu.kategorie)) {
    const rebsorten = bereinigeRebsorten(analyse.rebsorten);
    if (rebsorten.length > 0) {
      neu.rebsorten = rebsorten;
      uebernommen.push('rebsorten');
    }
    const profil = bereinigeGeschmacksprofil(analyse.geschmacksprofil);
    if (profil.length > 0) {
      neu.geschmacksprofil = profil;
      uebernommen.push('geschmacksprofil');
    }
  }
  return { form: neu, uebernommen };
}
