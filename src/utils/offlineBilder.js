/**
 * Offline-Vorrat an Rezeptbildern (Tech-Check M7). Rezepttexte sind offline schon da (Firestore), die Bilder liegen
 * in Firebase Storage und fehlten bisher. Der Service-Worker (src/service-worker.js) behält die zuletzt gesehenen,
 * begrenzt nach Anzahl und Alter:
 * - Originale (Ordner recipes/): im Mittel 1,3 MB, höchstens 3 MB (Stichprobe vom 28.12.2026), 60 Stück also
 *   typisch rund 80 MB.
 * - Vorschaubilder (Ordner thumbnails/): 35 bis 100 kB, 200 Stück also höchstens rund 20 MB.
 * Weg sind sie 30 Tage nach dem Laden und beim Abmelden (loescheOfflineBilder).
 *
 * Ohne Abhängigkeiten, weil Service-Worker und App die Datei teilen.
 */

const TAG_IN_SEKUNDEN = 24 * 60 * 60;

export const OFFLINE_BILDER = Object.freeze([
  Object.freeze({ cache: 'rezeptbilder', ordner: 'recipes', hoechstens: 60, sekunden: 30 * TAG_IN_SEKUNDEN }),
  Object.freeze({ cache: 'rezept-vorschaubilder', ordner: 'thumbnails', hoechstens: 200, sekunden: 30 * TAG_IN_SEKUNDEN }),
]);

/**
 * Storage-Ordner, in dem das Bild einer Adresse liegt.
 * - https://firebasestorage.googleapis.com/v0/b/{bucket}/o/{ordner}%2F{datei}?alt=media&token=…
 * - https://storage.googleapis.com/{bucket}/{ordner}/{datei} (Vorschaubilder der Cloud Functions)
 * @param {URL} url
 * @returns {string|null}
 */
function storageOrdner(url) {
  if (url.hostname === 'firebasestorage.googleapis.com') {
    const pfad = url.searchParams.get('alt') === 'media' && url.pathname.match(/^\/v0\/b\/[^/]+\/o\/([^/]+)$/);
    return pfad ? decodeURIComponent(pfad[1]).split('/')[0] : null;
  }
  if (url.hostname === 'storage.googleapis.com') {
    const teile = url.pathname.split('/');
    return teile.length > 3 ? teile[2] : null;
  }
  return null;
}

/**
 * Welcher Vorrat für eine Anfrage gilt: nur Bilder, die eine Seite anzeigt (nicht Hochladen, nicht Metadaten).
 * @param {URL} url
 * @param {{destination?: string}} request
 * @returns {Object|null} Eintrag aus OFFLINE_BILDER
 */
export function offlineVorratFuer(url, request) {
  if (request?.destination !== 'image') return null;
  const ordner = storageOrdner(url);
  return (ordner && OFFLINE_BILDER.find((vorrat) => vorrat.ordner === ordner)) || null;
}

/**
 * Löscht die Bilder beim Abmelden: Auf einem geteilten Gerät sollen keine Bilder aus privaten Listen liegen bleiben.
 * Schlägt es fehl, geht das Abmelden trotzdem weiter.
 * @returns {Promise<void>}
 */
export async function loescheOfflineBilder() {
  if (typeof caches === 'undefined') return;
  try {
    await Promise.all(OFFLINE_BILDER.map(({ cache }) => caches.delete(cache)));
  } catch (fehler) {
    console.warn('Offline-Bilder nicht gelöscht:', fehler);
  }
}
