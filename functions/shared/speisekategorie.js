/**
 * Speisekategorien aus einem Import auf die Liste der App abbilden (Tech-Check P67). KI, Kurzbefehl und CSV nennen
 * „Dessert“, „Hauptgericht“ oder „Side Dish“, in der Liste stehen „Desserts“, „Hauptspeisen“ und „Beilagen &
 * Grundrezepte“. Das Rezeptformular zeigt nur Einträge der Liste: Ein fremder Name stünde unsichtbar am Rezept, und kein
 * Filter fände ihn. Was zu keiner Kategorie passt, entfällt; das Formular verlangt dann eine.
 *
 * Steht zweimal, weil App und Functions getrennt gebaut werden: functions/shared/speisekategorie.js und
 * src/utils/speisekategorie.js. Den Gleichlauf prüft src/utils/speisekategorie.test.js.
 */

// Anderes Wort für dasselbe -> Wort in der Liste, beide als Stamm (siehe stammVon)
const GLEICHBEDEUTEND = new Map(Object.entries({
  hauptgericht: 'hauptspeis', hauptgang: 'hauptspeis', main: 'hauptspeis', 'main cours': 'hauptspeis', 'main dish': 'hauptspeis',
  nachspeis: 'dessert', nachtisch: 'dessert', sussspeis: 'dessert',
  starter: 'vorspeis',
  sid: 'beilag', 'side dish': 'beilag',
  getrank: 'drink', beverag: 'drink', cocktail: 'drink',
  soup: 'supp', stew: 'eintopf', salad: 'salat', cak: 'kuch', soss: 'sauc',
}));

/** Vergleichsform ohne Umlautpunkte, Satzzeichen und Endung der Mehrzahl: „Suppe“ und „Suppen“ werden „supp“. */
function stammVon(wort) {
  const stamm = wort.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss')
    .replace(/[^a-z]+/g, ' ').trim()
    .replace(/^(.{3,}?)(?:en|es|as|e|s|a)$/, '$1');
  return GLEICHBEDEUTEND.get(stamm) || stamm;
}

/** „Suppen & Eintöpfe“ gilt für beides, „Dessert, Kuchen“ nennt zwei. */
const teileVon = (name) => name.split(/[,;/|&]|\s(?:und|and|oder|or)\s/i).map(stammVon).filter(Boolean);

/**
 * @param {string|string[]|null|undefined} roh - Kategorie oder Kategorien aus dem Import
 * @param {string[]} kategorien - Liste der App (settings/app.mealCategories)
 * @return {string[]} passende Einträge der Liste, ohne Dubletten
 */
function findeSpeisekategorien(roh, kategorien) {
  const passende = (name) => {
    const genau = kategorien.filter((kategorie) => kategorie.toLowerCase() === name.toLowerCase());
    if (genau.length > 0) return genau;
    return teileVon(name).flatMap((teil) => {
      const treffer = kategorien.filter((kategorie) => teileVon(kategorie).includes(teil));
      return treffer.length === 1 ? treffer : [];
    });
  };
  const namen = [roh].flat().filter(Boolean).map((name) => String(name).trim());
  return [...new Set(namen.flatMap(passende))];
}

module.exports = {findeSpeisekategorien};
