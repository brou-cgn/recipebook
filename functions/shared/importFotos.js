/**
 * Fotos eines Imports (Tech-Check S44): Damit sich ein Foto-Import neu starten lässt, müssen seine Fotos
 * gespeichert sein. Sie liegen in importFotos/{jobId}_{nr}, ein Dokument je Foto, nicht im Rezept. Das Rezept
 * laden alle offenen Geräte, bei jedem Fortschritt erneut, und der BigQuery-Export bewahrt jede Fassung auf.
 * Dort steht nur ihre Zahl (importSource.fotos). Ein Dokument je Foto, weil Firestore 1 MiB je Dokument erlaubt.
 *
 * Gelöscht werden sie, sobald das Ergebnis im Rezept steht (finalizeImportJob, in der App
 * aktualisiereOffenenImport) oder jemand den Import verwirft (deleteRecipe); was übrig bleibt, nach 30 Tagen
 * (loeschfristen.js). Gegenstück der App: src/utils/importFotosFirestore.js.
 */

const {Timestamp, getFirestore} = require('firebase-admin/firestore');
const {meldung} = require('./importMeldungen');

const IMPORT_FOTOS = 'importFotos';
const AUFBEWAHRUNG_MS = 30 * 24 * 60 * 60 * 1000;
// importSource schreibt die App: Eine erfundene Zahl darf hier keine endlose Schleife auslösen.
const MAX_IMPORT_FOTOS = 20;

const fotoRef = (db, jobId, nr) => db.collection(IMPORT_FOTOS).doc(`${jobId}_${nr}`);

/** Zahl der abgelegten Fotos laut importSource, sonst 0. */
function fotoAnzahl(source) {
  const anzahl = source && source.fotos;
  return Number.isInteger(anzahl) && anzahl > 0 ? Math.min(anzahl, MAX_IMPORT_FOTOS) : 0;
}

const fotoRefs = (db, jobId, source) =>
  Array.from({length: fotoAnzahl(source)}, (_, nr) => fotoRef(db, jobId, nr));

/**
 * Legt die Fotos eines Imports ab, im selben Schreibvorgang wie das Rezept.
 * @param {FirebaseFirestore.WriteBatch} stapel
 * @param {{db: Object, jobId: string, userId: string, fotos: string[], jetzt?: number}} angaben - fotos als Data-URL
 */
function legeFotosAb(stapel, {db, jobId, userId, fotos, jetzt = Date.now()}) {
  const loeschenAb = Timestamp.fromMillis(jetzt + AUFBEWAHRUNG_MS);
  fotos.forEach((bild, nr) => stapel.set(fotoRef(db, jobId, nr), {userId, bild, loeschenAb}));
}

/**
 * importSource mit den abgelegten Fotos als images. Unverändert, wenn keine abgelegt sind: ohne Fotos, oder sie
 * stehen noch im Rezept (Importe von vor der Umstellung).
 * @param {Object} source - importSource des Rezepts
 * @param {{jobId: string, userId: string, db?: Object}} angaben - userId: Autor des Rezepts, nur seine Fotos zählen
 * @return {Promise<Object>}
 * @throws {Error} failed-precondition, wenn ein Foto fehlt
 */
async function mitFotos(source, {jobId, userId, db}) {
  if (fotoAnzahl(source) === 0) return source;
  const firestore = db || getFirestore();
  const docs = await firestore.getAll(...fotoRefs(firestore, jobId, source));
  const fotos = docs.map((doc) => (doc.exists && doc.data().userId === userId ? doc.data().bild : null));
  if (fotos.some((bild) => typeof bild !== 'string')) {
    const fehler = new Error(meldung('fotosFehlen'));
    fehler.code = 'failed-precondition';
    throw fehler;
  }
  return {...source, images: fotos};
}

/**
 * Löscht die Fotos eines Imports in einer laufenden Transaktion oder einem Stapel.
 * @param {FirebaseFirestore.Transaction|FirebaseFirestore.WriteBatch} schreiber
 */
function loescheFotos(schreiber, {db, jobId, source}) {
  fotoRefs(db, jobId, source).forEach((ref) => schreiber.delete(ref));
}

module.exports = {IMPORT_FOTOS, MAX_IMPORT_FOTOS, fotoAnzahl, legeFotosAb, mitFotos, loescheFotos};
