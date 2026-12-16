/**
 * Bilder eines Rezepts für die Anzeige (Tech-Check P34, PR 2a). Der eine Weg, auf dem die
 * App die Bilder eines Rezepts liest; rezeptBilderPolicy.test.js fängt Leser ab, die ihn
 * umgehen.
 *
 * Eigene Bilder gehen vor und erscheinen wie bisher: das Feld images, sonst das alte
 * Einzelfeld image. Ein Rezept ohne eigenes Bild zeigt das Kategoriebild seiner
 * Speisekategorie. Es wird beim Anzeigen abgeleitet und nicht im Rezept gespeichert: die
 * erste Kategorie des Rezepts, der ein Bild zugeordnet ist, in der Reihenfolge der
 * Kategoriebilder (dieselbe Regel wie getImageForCategories und der Server,
 * functions/shared/kategorieBilder.js).
 *
 * Kategoriebilder lädt die App höchstens einmal je Anmeldung und erst, wenn ein Rezept
 * ohne eigenes Bild angezeigt wird (ladeKategorieBilder, ausgelöst von useKategorieBilder;
 * die Detailansicht lädt sie wie bisher immer, um gespeicherte Kategoriebilder zu erkennen):
 * - Angemeldete, auch Gäste (anonyme Anmeldung), lesen sie aus Firestore, wie die
 *   Detailansicht es schon vorher tat. Der Firestore-Cache (persistentLocalCache) hält sie
 *   danach auch offline bereit.
 * - Besucher ohne Anmeldung (Freigabelinks) dürfen categoryImages nicht lesen. Sie und die
 *   Gäste bekommen die nötigen Bilder mit den Rezepten aus den Cloud Functions, jedes Bild
 *   einmal je Antwort (merkeKategorieBilder in recipeFirestore.js).
 */

const ohneUrl = (bild) => !bild || !bild.url;

/**
 * Gespeicherte Bilder eines Rezepts im Format von images ({url, isDefault, …}): images,
 * sonst das alte Einzelfeld image. Leer, wenn das Rezept kein eigenes Bild hat.
 * @param {Object} rezept
 * @returns {Array<Object>}
 */
export function eigeneRezeptBilder(rezept) {
  if (Array.isArray(rezept?.images) && rezept.images.length > 0) return rezept.images;
  return rezept?.image ? [{ url: rezept.image, isDefault: true }] : [];
}

/**
 * Hat das Rezept ein gespeichertes Bild? Sonst zeigt die App sein Kategoriebild.
 * @param {Object} rezept
 * @returns {boolean}
 */
export const hatEigenesBild = (rezept) => eigeneRezeptBilder(rezept).length > 0;

/** Speisekategorien eines Rezepts als Liste (ältere Rezepte speichern einen Text). */
export function speisekategorienVon(rezept) {
  const wert = rezept?.speisekategorie;
  if (Array.isArray(wert)) return wert;
  return wert ? [wert] : [];
}

/** Kategoriebilder in ihrer Reihenfolge (order, ohne order ans Ende; sonst wie geliefert). */
function inReihenfolge(kategorieBilder) {
  return (Array.isArray(kategorieBilder) ? kategorieBilder : [])
    .filter((bild) => bild && bild.image && Array.isArray(bild.categories))
    .map((bild, index) => ({ bild, index }))
    .sort((a, b) => ((a.bild.order ?? Number.MAX_SAFE_INTEGER) - (b.bild.order ?? Number.MAX_SAFE_INTEGER)) || (a.index - b.index))
    .map(({ bild }) => bild);
}

/**
 * Kategoriebild eines Rezepts: für die erste seiner Speisekategorien, der ein Bild
 * zugeordnet ist, das erste Bild in der Reihenfolge der Kategoriebilder.
 * @param {Object} rezept
 * @param {Array<{image: string, categories: string[], order?: number}>} kategorieBilder
 * @returns {string|null} Bild (Daten- oder Storage-URL) oder null
 */
export function kategorieBildFuer(rezept, kategorieBilder) {
  const bilder = inReihenfolge(kategorieBilder);
  for (const kategorie of speisekategorienVon(rezept)) {
    const treffer = bilder.find((bild) => bild.categories.includes(kategorie));
    if (treffer) return treffer.image;
  }
  return null;
}

/**
 * Bilder eines Rezepts zur Anzeige, im Format von images. Eigene Bilder unverändert, in
 * gespeicherter Reihenfolge. Ohne eigenes Bild das Kategoriebild als einziges
 * Standardbild, markiert mit kategoriebild: true; ohne passendes Kategoriebild leer.
 * @param {Object} rezept
 * @param {Array} [kategorieBilder] - aus useKategorieBilder; ohne Angabe der bekannte Stand
 * @returns {Array<{url: string, isDefault?: boolean, kategoriebild?: boolean}>}
 */
export function rezeptBilder(rezept, kategorieBilder = bekannteKategorieBilder()) {
  const eigene = eigeneRezeptBilder(rezept);
  if (eigene.length > 0) return eigene;
  const url = kategorieBildFuer(rezept, kategorieBilder);
  return url ? [{ url, isDefault: true, kategoriebild: true }] : [];
}

/**
 * Wie rezeptBilder, das Standardbild zuerst (Reihenfolge der Bildkarussells).
 * @param {Object} rezept
 * @param {Array} [kategorieBilder]
 * @returns {Array<Object>}
 */
export function rezeptBilderGeordnet(rezept, kategorieBilder) {
  const bilder = rezeptBilder(rezept, kategorieBilder);
  return [...bilder.filter((bild) => bild.isDefault), ...bilder.filter((bild) => !bild.isDefault)];
}

/**
 * Hauptbild eines Rezepts: das Standardbild, sonst das erste (Einträge ohne url zählen
 * nicht); ohne eigenes Bild das Kategoriebild. Null, wenn es keins gibt.
 * @param {Object} rezept
 * @param {Array} [kategorieBilder]
 * @returns {{url: string, isDefault?: boolean, thumbnailUrl?: string, kategoriebild?: boolean}|null}
 */
export function rezeptHauptbild(rezept, kategorieBilder) {
  const bilder = rezeptBilder(rezept, kategorieBilder).filter((bild) => !ohneUrl(bild));
  return bilder.find((bild) => bild.isDefault) || bilder[0] || null;
}

/**
 * URL des Hauptbilds (rezeptHauptbild) oder null.
 * @param {Object} rezept
 * @param {Array} [kategorieBilder]
 * @returns {string|null}
 */
export function rezeptHauptbildUrl(rezept, kategorieBilder) {
  return rezeptHauptbild(rezept, kategorieBilder)?.url || null;
}

// ---------------------------------------------------------------------------
// Kategoriebilder: einmal laden, zwischenspeichern, an die Anzeige verteilen
// ---------------------------------------------------------------------------

let bekannte = [];
let geladen = false;
let ladevorgang = null;
let geladenFuerUid = null;
let anmeldungBeobachtet = false;
const abonnenten = new Set();

const melden = () => abonnenten.forEach((abonnent) => abonnent());

/** Kategoriebilder, die die App gerade kennt (stabile Referenz bis zur nächsten Änderung). */
export function bekannteKategorieBilder() {
  return bekannte;
}

/** Ob der Ladevorgang für die aktuelle Anmeldung erledigt ist. */
export function kategorieBilderGeladen() {
  return geladen;
}

/**
 * Meldet sich für Änderungen der bekannten Kategoriebilder an (useSyncExternalStore).
 * @param {Function} abonnent
 * @returns {Function} Abmelden
 */
export function abonniereKategorieBilder(abonnent) {
  abonnenten.add(abonnent);
  return () => abonnenten.delete(abonnent);
}

/** Vereinigt nach id; neuere Einträge ersetzen ältere. */
function vereinige(alt, neu) {
  const nachId = new Map();
  [...alt, ...neu].forEach((bild) => {
    if (bild && bild.image) nachId.set(bild.id ?? bild.image, bild);
  });
  return inReihenfolge([...nachId.values()]);
}

/**
 * Übernimmt Kategoriebilder aus einer Function-Antwort (Gäste, Freigabelinks).
 * @param {Array} kategorieBilder
 */
export function merkeKategorieBilder(kategorieBilder) {
  if (!Array.isArray(kategorieBilder) || kategorieBilder.length === 0) return;
  bekannte = vereinige(bekannte, kategorieBilder);
  melden();
}

/**
 * Vergisst den geladenen Stand, etwa nachdem ein Admin Kategoriebilder geändert hat oder
 * sich die Anmeldung ändert. Die Anzeige lädt bei Bedarf neu.
 */
export function vergissKategorieBilder() {
  bekannte = [];
  geladen = false;
  ladevorgang = null;
  melden();
}

async function anmeldungBeobachten(auth) {
  if (anmeldungBeobachtet) return;
  anmeldungBeobachtet = true;
  try {
    const { onAuthStateChanged } = await import('firebase/auth');
    onAuthStateChanged(auth, (nutzer) => {
      const uid = nutzer?.uid || null;
      if (geladen && uid !== geladenFuerUid) vergissKategorieBilder();
    });
  } catch (error) {
    console.warn('Kategoriebilder: Anmeldung nicht beobachtbar', error);
  }
}

/**
 * Lädt die Kategoriebilder einmal je Anmeldung. Für Angemeldete aus Firestore (offline aus
 * dem Cache); für Besucher ohne Anmeldung nichts, sie bekommen die Bilder mit den
 * Rezepten (merkeKategorieBilder).
 * @returns {Promise<Array>} die bekannten Kategoriebilder
 */
export function ladeKategorieBilder() {
  if (geladen) return Promise.resolve(bekannte);
  if (ladevorgang) return ladevorgang;
  const vorgang = (async () => {
    try {
      const { auth } = await import('../firebase');
      anmeldungBeobachten(auth);
      const uid = auth?.currentUser?.uid || null;
      if (uid) {
        const { getCategoryImages } = await import('./categoryImages');
        const liste = await getCategoryImages();
        if (ladevorgang !== vorgang) return bekannte;
        bekannte = vereinige(bekannte, Array.isArray(liste) ? liste : []);
      }
      if (ladevorgang !== vorgang) return bekannte;
      geladenFuerUid = uid;
    } catch (error) {
      console.warn('Kategoriebilder konnten nicht geladen werden:', error);
    }
    if (ladevorgang === vorgang) {
      geladen = true;
      ladevorgang = null;
      melden();
    }
    return bekannte;
  })();
  ladevorgang = vorgang;
  return vorgang;
}

/** Nur für Tests: Ausgangszustand bzw. ein fester Stand ohne Laden. */
export function _kategorieBilderFuerTests(kategorieBilder = null) {
  bekannte = kategorieBilder ? inReihenfolge(kategorieBilder) : [];
  geladen = Boolean(kategorieBilder);
  ladevorgang = null;
  geladenFuerUid = null;
  melden();
}
