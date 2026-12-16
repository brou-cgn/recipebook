/**
 * Kategoriebilder für Rezepte ohne eigenes Bild (Tech-Check P34, PR 2a).
 *
 * Ein Rezept ohne eigenes Bild zeigt das Kategoriebild seiner Speisekategorie. Es steht
 * nicht im Rezept, sondern wird beim Anzeigen abgeleitet, mit derselben Regel wie im
 * Client (src/utils/rezeptBilder.js): die erste Speisekategorie des Rezepts, der ein Bild
 * zugeordnet ist, in der Reihenfolge der Kategoriebilder (order, ohne order ans Ende).
 *
 * Besucher ohne Anmeldung dürfen categoryImages nicht lesen (firestore.rules). Die
 * Functions, die ihnen Rezepte liefern (handlers/sharing.js), geben die nötigen
 * Kategoriebilder mit: kategorieBilderFuerAusgabe liefert jedes Bild höchstens einmal je
 * Antwort und liest nur, wenn ein Rezept ohne eigenes Bild dabei ist.
 */

const KATEGORIEBILDER = 'categoryImages';

/**
 * Obergrenze für den Index der Kategoriebilder (es gibt eins je Speisekategorie;
 * Datenzugriff immer mit limit).
 */
const MAX_KATEGORIEBILDER = 200;

/**
 * Gespeicherte Bilder eines Rezepts im Format von images: images, sonst das alte
 * Einzelfeld image. Leer, wenn das Rezept kein eigenes Bild hat.
 * @param {object} rezept
 * @return {Array<{url: string, isDefault?: boolean}>}
 */
function eigeneRezeptBilder(rezept) {
  if (Array.isArray(rezept?.images) && rezept.images.length > 0) return rezept.images;
  return rezept?.image ? [{url: rezept.image, isDefault: true}] : [];
}

/**
 * @param {object} rezept
 * @return {boolean} ob das Rezept ein gespeichertes Bild hat
 */
function hatEigenesBild(rezept) {
  return eigeneRezeptBilder(rezept).length > 0;
}

/**
 * URL des eigenen Hauptbilds: das Standardbild, sonst das erste (Einträge ohne url
 * zählen nicht). Null ohne eigenes Bild.
 * @param {object} rezept
 * @return {string|null}
 */
function eigenesHauptbild(rezept) {
  const bilder = eigeneRezeptBilder(rezept).filter((bild) => bild && bild.url);
  const bild = bilder.find((b) => b.isDefault) || bilder[0];
  return bild ? bild.url : null;
}

/**
 * Speisekategorien eines Rezepts als Liste (ältere Rezepte speichern einen Text).
 * @param {object} rezept
 * @return {string[]}
 */
function speisekategorienVon(rezept) {
  const wert = rezept?.speisekategorie;
  if (Array.isArray(wert)) return wert;
  return wert ? [wert] : [];
}

/**
 * Kategoriebilder in ihrer Reihenfolge (order, ohne order ans Ende; sonst wie geliefert).
 * @param {Array<{categories: string[], order?: number}>} bilder
 * @return {Array}
 */
function inReihenfolge(bilder) {
  return bilder
      .map((bild, index) => ({bild, index}))
      .sort((a, b) => ((a.bild.order ?? Number.MAX_SAFE_INTEGER) -
        (b.bild.order ?? Number.MAX_SAFE_INTEGER)) || (a.index - b.index))
      .map(({bild}) => bild);
}

/**
 * Kategoriebild eines Rezepts: für die erste seiner Speisekategorien, der ein Bild
 * zugeordnet ist, das erste Bild in der Reihenfolge.
 * @param {object} rezept
 * @param {Array<{id: string, categories: string[]}>} bilder - in Reihenfolge
 * @return {object|null} der Eintrag aus bilder
 */
function kategorieBildFuer(rezept, bilder) {
  for (const kategorie of speisekategorienVon(rezept)) {
    const treffer = bilder.find((bild) => bild.categories.includes(kategorie));
    if (treffer) return treffer;
  }
  return null;
}

/**
 * Index der Kategoriebilder ohne die Bilddaten (nur categories und order).
 * @param {object} db - Firestore-Instanz
 * @return {Promise<Array<{id: string, categories: string[], order?: number}>>}
 */
async function kategorieBildIndex(db) {
  const snapshot = await db.collection(KATEGORIEBILDER)
      .select('categories', 'order')
      .limit(MAX_KATEGORIEBILDER)
      .get();
  return inReihenfolge(snapshot.docs.map((doc) => {
    const daten = doc.data() || {};
    return {
      id: doc.id,
      categories: Array.isArray(daten.categories) ? daten.categories : [],
      ...(daten.order !== undefined ? {order: daten.order} : {}),
    };
  }));
}

/**
 * Kategoriebilder, die die übergebenen Rezepte zur Anzeige brauchen: für jedes Rezept
 * ohne eigenes Bild sein Kategoriebild, jedes Bild einmal. Ohne solches Rezept wird nichts
 * gelesen. Gelesen werden der Index (ohne Bilddaten) und nur die gebrauchten Bilder.
 * Format wie getCategoryImages im Client: {id, image, categories, order?}.
 * @param {object} db - Firestore-Instanz
 * @param {Array<object>} rezepte
 * @return {Promise<Array<{id: string, image: string, categories: string[], order?: number}>>}
 */
async function kategorieBilderFuerAusgabe(db, rezepte) {
  const ohneBild = (Array.isArray(rezepte) ? rezepte : [])
      .filter((rezept) => rezept && !hatEigenesBild(rezept) && speisekategorienVon(rezept).length > 0);
  if (ohneBild.length === 0) return [];

  let index = await kategorieBildIndex(db);
  const geliefert = new Map();
  // Ein Eintrag ohne Bilddaten zählt nicht (wie im Client): dann gilt die nächste Kategorie.
  // Höchstens so viele Runden, wie es Einträge gibt.
  for (let runde = 0; runde <= index.length; runde++) {
    const gebraucht = new Set();
    ohneBild.forEach((rezept) => {
      const bild = kategorieBildFuer(rezept, index);
      if (bild && !geliefert.has(bild.id)) gebraucht.add(bild.id);
    });
    if (gebraucht.size === 0) break;
    const snaps = await db.getAll(...[...gebraucht].map((id) => db.collection(KATEGORIEBILDER).doc(id)));
    const ohneDaten = new Set();
    snaps.forEach((snap) => {
      const daten = snap.exists ? snap.data() || {} : {};
      const eintrag = index.find((bild) => bild.id === snap.id);
      if (typeof daten.image === 'string' && daten.image) {
        geliefert.set(snap.id, {...eintrag, image: daten.image});
      } else {
        ohneDaten.add(snap.id);
      }
    });
    if (ohneDaten.size === 0) break;
    index = index.filter((bild) => !ohneDaten.has(bild.id));
  }
  return inReihenfolge([...geliefert.values()]);
}

/**
 * Das Kategoriebild eines einzelnen Rezepts (für das Vorschaubild beim Teilen).
 * @param {object} db - Firestore-Instanz
 * @param {object} rezept
 * @return {Promise<{id: string, image: string}|null>} null mit eigenem Bild oder ohne Treffer
 */
async function kategorieBildDesRezepts(db, rezept) {
  const [bild] = await kategorieBilderFuerAusgabe(db, [rezept]);
  return bild ? {id: bild.id, image: bild.image} : null;
}

module.exports = {
  KATEGORIEBILDER,
  eigeneRezeptBilder,
  eigenesHauptbild,
  hatEigenesBild,
  kategorieBildDesRezepts,
  kategorieBildFuer,
  kategorieBilderFuerAusgabe,
  speisekategorienVon,
};
