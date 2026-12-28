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

/**
 * Ob url exakt einem der Kategoriebilder entspricht (ein im Rezept gespeichertes Kategoriebild).
 * @param {string} url
 * @param {Array} kategorieBilder
 * @returns {boolean}
 */
export function istKategoriebildUrl(url, kategorieBilder = bekannteKategorieBilder()) {
  return Boolean(url) && kategorieBilder.some((kategorieBild) => kategorieBild?.image === url);
}

/**
 * Werte für image und images beim Speichern eines Rezepts (Tech-Check P34, PR 2b): ohne Kategoriebild.
 * Ein Kategoriebild gehört nicht ins Rezept, die Anzeige leitet es ab (rezeptBilder). Entfernt
 * wird ein abgeleiteter Eintrag (kategoriebild: true) und ein noch gespeichertes Kategoriebild,
 * dieses nur bei exakter Übereinstimmung und nur mit vollständig geladenen Kategoriebildern;
 * sonst bleibt es stehen. Eigene Fotos bleiben unangetastet. Fiel das Standardbild weg, wird das
 * erste verbleibende eigene Bild zum Standardbild.
 * @param {{image?: string, images?: Array}} felder - Stand des Formulars
 * @param {Array} [kategorieBilder]
 * @param {boolean} [vollstaendig] - kategorieBilderVollstaendig()
 * @returns {{bild: string, bilder: Array, entfernt: number}} bild für image, bilder für images,
 *   entfernt: Zahl der weggefallenen Einträge
 */
export function ohneGespeicherteKategoriebilder(
  { image, images } = {},
  kategorieBilder = bekannteKategorieBilder(),
  vollstaendig = kategorieBilderVollstaendig(),
) {
  const vergleich = vollstaendig ? kategorieBilder : [];
  const liste = Array.isArray(images) ? images : [];
  const behalten = liste.filter((bild) => bild && !bild.kategoriebild && !istKategoriebildUrl(bild.url, vergleich));
  const mitStandard = behalten.length === 0 || behalten.some((bild) => bild.isDefault)
    ? behalten
    : behalten.map((bild, index) => ({ ...bild, isDefault: index === 0 }));
  const altesImage = typeof image === 'string' ? image : '';
  const neuesImage = istKategoriebildUrl(altesImage, vergleich) ? '' : altesImage;
  return {
    bild: neuesImage,
    bilder: mitStandard,
    entfernt: (liste.length - behalten.length) + (neuesImage === altesImage ? 0 : 1),
  };
}

/**
 * Ob das gespeicherte Vorschaubild zum Teilen (imageThumbnail) nach dem Speichern veraltet ist:
 * Das Hauptbild hat sich geändert oder ist weggefallen, etwa ein entferntes Kategoriebild.
 * @param {string} neuesImage - image, wie es gespeichert wird
 * @param {Object} bisher - das Rezept vor dem Speichern
 * @returns {boolean}
 */
export function vorschaubildVeraltet(neuesImage, bisher) {
  return Boolean(bisher?.imageThumbnail) && (neuesImage || '') !== (bisher?.image || '');
}

// ---------------------------------------------------------------------------
// Kategoriebilder: einmal laden, zwischenspeichern, an die Anzeige verteilen
// ---------------------------------------------------------------------------

let bekannte = [];
let geladen = false;
let ladevorgang = null;
// Anmeldung des letzten Ladeversuchs (null: ohne Anmeldung); ein Wechsel lädt neu
let standFuerUid = null;
let anmeldungBeobachtet = false;
const abonnenten = new Set();

// Erneute Versuche (Tech-Check P34, PR 2b): Ein Fehler oder eine leere Antwort gilt nicht als
// geladen (getCategoryImages fängt Fehler selbst ab und liefert dann []). Neu versucht wird beim
// nächsten Bedarf, frühestens nach einem wachsenden Abstand und höchstens MAX_VERSUCHE-mal je
// Anmeldung, und sobald die Verbindung zurück ist. Ein Fehlversuch meldet nichts an die Anzeige;
// so entsteht keine Schleife, auch wenn eine Ansicht bei jedem Zeichnen lädt.
export const ERSTER_ABSTAND_MS = 5000;
export const MAX_ABSTAND_MS = 5 * 60 * 1000;
export const MAX_VERSUCHE = 5;
let fehlversuche = 0;
let naechsterVersuchAb = 0;
let letzterVersuch = 0;
let bedarf = false;
let verbindungBeobachtet = false;
let verbindungTimer = null;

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
 * Ob die Kategoriebilder für die aktuelle Anmeldung vollständig aus Firestore geladen sind,
 * nicht nur einzelne aus Function-Antworten. Nur dann erkennt das Speichern ein gespeichertes
 * Kategoriebild (ohneGespeicherteKategoriebilder).
 */
export function kategorieBilderVollstaendig() {
  return geladen && standFuerUid !== null;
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

function versucheZuruecksetzen() {
  fehlversuche = 0;
  naechsterVersuchAb = 0;
  clearTimeout(verbindungTimer);
  verbindungTimer = null;
}

/**
 * Vergisst den geladenen Stand, etwa nachdem ein Admin Kategoriebilder geändert hat oder
 * sich die Anmeldung ändert. Die Anzeige lädt bei Bedarf neu.
 */
export function vergissKategorieBilder() {
  bekannte = [];
  geladen = false;
  ladevorgang = null;
  versucheZuruecksetzen();
  melden();
}

async function anmeldungBeobachten(auth) {
  if (anmeldungBeobachtet) return;
  anmeldungBeobachtet = true;
  try {
    const { onAuthStateChanged } = await import('firebase/auth');
    onAuthStateChanged(auth, (nutzer) => {
      const uid = nutzer?.uid || null;
      if ((geladen || fehlversuche > 0) && uid !== standFuerUid) vergissKategorieBilder();
    });
  } catch (error) {
    console.warn('Kategoriebilder: Anmeldung nicht beobachtbar', error);
  }
}

/** Verbindung zurück: neuer Versuch, im Mindestabstand zum letzten, mit neuem Zähler. */
function beiVerbindung() {
  if (geladen || !bedarf || ladevorgang) return;
  fehlversuche = 0;
  const warten = Math.max(0, letzterVersuch + ERSTER_ABSTAND_MS - Date.now());
  naechsterVersuchAb = Date.now() + warten;
  clearTimeout(verbindungTimer);
  verbindungTimer = setTimeout(() => {
    verbindungTimer = null;
    ladeKategorieBilder();
  }, warten);
}

function verbindungBeobachten() {
  if (verbindungBeobachtet || typeof window === 'undefined' || !window.addEventListener) return;
  verbindungBeobachtet = true;
  window.addEventListener('online', beiVerbindung);
}

/**
 * Lädt die Kategoriebilder einmal je Anmeldung. Für Angemeldete aus Firestore (offline aus
 * dem Cache); für Besucher ohne Anmeldung nichts, sie bekommen die Bilder mit den
 * Rezepten (merkeKategorieBilder). Scheitert das Laden oder kommt nichts zurück, bleibt der
 * Stand „nicht geladen“ und ein späterer Aufruf versucht es erneut (siehe oben).
 * @returns {Promise<Array>} die bekannten Kategoriebilder
 */
export function ladeKategorieBilder() {
  bedarf = true;
  verbindungBeobachten();
  if (geladen) return Promise.resolve(bekannte);
  if (ladevorgang) return ladevorgang;
  if (fehlversuche >= MAX_VERSUCHE || Date.now() < naechsterVersuchAb) return Promise.resolve(bekannte);
  letzterVersuch = Date.now();
  const vorgang = (async () => {
    let uid = null;
    let erfolg = false;
    let auth = null;
    try {
      ({ auth } = await import('../firebase'));
      anmeldungBeobachten(auth);
      uid = auth?.currentUser?.uid || null;
      if (!uid) {
        erfolg = true;
      } else {
        const { getCategoryImages } = await import('./categoryImages');
        const liste = await getCategoryImages();
        if (ladevorgang === vorgang && Array.isArray(liste) && liste.length > 0) {
          bekannte = vereinige(bekannte, liste);
          erfolg = true;
        }
      }
    } catch (error) {
      console.warn('Kategoriebilder konnten nicht geladen werden:', error);
    }
    if (ladevorgang !== vorgang) return bekannte;
    ladevorgang = null;
    // Anmeldung während des Ladens geändert (etwa beim Start, bevor Firebase sie wiederherstellt):
    // für die neue Anmeldung gleich noch einmal, ohne den Versuch als Fehlschlag zu zählen
    if (auth && (auth.currentUser?.uid || null) !== uid) return ladeKategorieBilder();
    standFuerUid = uid;
    if (erfolg) {
      geladen = true;
      versucheZuruecksetzen();
      melden();
    } else {
      fehlversuche += 1;
      naechsterVersuchAb = Date.now() + Math.min(ERSTER_ABSTAND_MS * 2 ** (fehlversuche - 1), MAX_ABSTAND_MS);
    }
    return bekannte;
  })();
  ladevorgang = vorgang;
  return vorgang;
}

/**
 * Nur für Tests: Ausgangszustand (ohne Argument: nicht geladen) bzw. ein fester Stand ohne
 * Laden. vollstaendig: false steht für Bilder nur aus Function-Antworten.
 * @internal
 */
export function _kategorieBilderFuerTests(kategorieBilder = null, { vollstaendig = true } = {}) {
  bekannte = kategorieBilder ? inReihenfolge(kategorieBilder) : [];
  geladen = Boolean(kategorieBilder);
  ladevorgang = null;
  standFuerUid = kategorieBilder && vollstaendig ? 'test' : null;
  bedarf = false;
  letzterVersuch = 0;
  versucheZuruecksetzen();
  melden();
}
