/**
 * Altbestand (Tech-Check P63, F9, P67): Felder der Einstellungen, die kein Code mehr liest, und Küchen und
 * Speisekategorien aus alten Importen, die es in den Listen nicht gibt. Läuft im Nachtjob nightlyLoeschfristen mit und
 * tut nur etwas, solange noch etwas da ist; danach kostet er elf Lesevorgänge je Nacht. Nach dem ersten erfolgreichen
 * Lauf kann diese Datei weg.
 */

const {FieldValue, getFirestore} = require('firebase-admin/firestore');

/** Dokument -> Felder ohne Leser. */
const ALTFELDER = Object.freeze({
  // Symbole und Standardbilder der Zeitleiste stehen in buttonIcons. Hier luden sie bei jedem Start der App mit (89 kB).
  'settings/images': [
    'timelineBubbleIcon', 'timelineMenuBubbleIcon', 'timelineCookEventBubbleIcon',
    'timelineRecipeDefaultImage', 'timelineMenuDefaultImage', 'timelineCookEventDefaultImage',
  ],
  // recipesSeeded bleibt: Fehlt es, legen ältere Fassungen der App nach einem Lesefehler Beispielrezepte an.
  'settings/app': ['buttonIconsOrder', 'customUnits', 'customIngredientAdjectives'],
});

/** Küche aus alten Importen -> Name des angelegten Typs. Neue Importe gleicht cuisineNormalization.js ab. */
const KULINARIK_ALT = Object.freeze({'Deutsch': 'Deutsche Küche'});

/**
 * Speisekategorien, die alte Importe neben der gewählten gespeichert haben (Tech-Check P67). Im Formular war nur die
 * gewählte zu sehen. Neue Importe gleicht speisekategorie.js ab.
 */
const SPEISEKATEGORIEN_FREMD = Object.freeze(['Dessert', 'Hauptgericht', 'Beilage', 'Vorspeise', 'Snack', 'Beverage', 'Side Dish']);

const MAX_REZEPTE = 100;

/** Entfernt die Altfelder eines Dokuments, das es gibt. Liefert, wie viele noch da waren. */
async function entferneAltfelder(db, pfad, felder) {
  const ref = db.doc(pfad);
  const [stand] = await db.getAll(ref, {fieldMask: felder});
  const vorhanden = felder.filter((feld) => stand.exists && stand.get(feld) !== undefined);
  if (vorhanden.length > 0) {
    await ref.update(Object.fromEntries(vorhanden.map((feld) => [feld, FieldValue.delete()])));
  }
  return vorhanden.length;
}

/** Ersetzt in Rezepten eine alte Küche durch den angelegten Typ. */
async function ersetzeKulinarik(db, alt, neu) {
  const treffer = await db.collection('recipes').where('kulinarik', 'array-contains', alt).limit(MAX_REZEPTE).get();
  for (const doc of treffer.docs) {
    const kulinarik = [...new Set(doc.get('kulinarik').map((wert) => (wert === alt ? neu : wert)))];
    // Hat gerade jemand das Rezept gespeichert, scheitert das Schreiben, und die nächste Nacht holt es nach
    await doc.ref.update({kulinarik}, {lastUpdateTime: doc.updateTime});
  }
  return treffer.size;
}

/** Entfernt fremde Speisekategorien aus Rezepten, die noch eine andere haben. Eine inzwischen angelegte bleibt. */
async function entferneFremdeKategorien(db) {
  const [einstellungen] = await db.getAll(db.doc('settings/app'), {fieldMask: ['mealCategories']});
  const liste = einstellungen.get('mealCategories') || [];
  let rezepte = 0;
  for (const fremd of SPEISEKATEGORIEN_FREMD.filter((name) => !liste.includes(name))) {
    const treffer = await db.collection('recipes').where('speisekategorie', 'array-contains', fremd).limit(MAX_REZEPTE).get();
    for (const doc of treffer.docs) {
      const speisekategorie = doc.get('speisekategorie').filter((wert) => wert !== fremd);
      if (speisekategorie.length === 0) continue;
      await doc.ref.update({speisekategorie}, {lastUpdateTime: doc.updateTime});
      rezepte += 1;
    }
  }
  return rezepte;
}

/**
 * @param {Object} [umgebung] - für Tests: db
 * @return {Promise<{felder: number, rezepte: number}>}
 */
async function raeumeAltbestandAuf({db = getFirestore()} = {}) {
  let felder = 0;
  let rezepte = 0;
  for (const [pfad, liste] of Object.entries(ALTFELDER)) felder += await entferneAltfelder(db, pfad, liste);
  for (const [alt, neu] of Object.entries(KULINARIK_ALT)) rezepte += await ersetzeKulinarik(db, alt, neu);
  rezepte += await entferneFremdeKategorien(db);
  return {felder, rezepte};
}

module.exports = {ALTFELDER, KULINARIK_ALT, raeumeAltbestandAuf};
