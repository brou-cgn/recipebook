/**
 * Fotos eines Imports (Tech-Check S44, F34). Damit sich ein Foto-Import neu starten lässt, liegen verkleinerte
 * Kopien seiner Fotos in importFotos/{Rezept-ID}_{Nummer}, ein Dokument je Foto. Im Rezept stünden sie falsch:
 * Das laden alle offenen Geräte, bei jedem Fortschritt erneut, und mehr als 1 MB je Dokument nimmt Firestore nicht.
 * Im Rezept steht nur ihre Zahl (importSource.fotos).
 *
 * Gelöscht werden sie mit dem Ergebnis (aktualisiereOffenenImport, auf dem Server finalizeImportJob) oder wenn
 * jemand den Import verwirft (deleteRecipe). Was übrig bleibt, löscht der Server nach 30 Tagen.
 * Gegenstück der Functions: functions/shared/importFotos.js.
 */
import { db } from '../firebase';
import { Timestamp, doc, getDoc, writeBatch } from 'firebase/firestore';
import { erstelleT } from '../i18n/texte';

export const IMPORT_FOTOS = 'importFotos';
// Dieselbe Obergrenze wie auf dem Server
export const MAX_IMPORT_FOTOS = 20;
// Firestore erlaubt 1 MiB je Dokument und 10 MiB je Schreibvorgang
const MAX_FOTO_LAENGE = 900 * 1024;
const MAX_LAENGE_GESAMT = 9 * 1024 * 1024;
const AUFBEWAHRUNG_MS = 30 * 24 * 60 * 60 * 1000;

// Fehler eines Imports stehen deutsch in Firestore und werden beim Anzeigen übersetzt (importAnzeige.js). Das
// Wörterbuch ist groß und lädt erst, wenn es einen Fehler gibt (Tech-Check P24).
const fehlerText = async (schluessel) => {
  const { default: rezeptimportTexte } = await import('../i18n/texte/rezeptimport');
  return erstelleT(rezeptimportTexte, 'de')(schluessel);
};

/** Zahl der abgelegten Fotos laut importSource, sonst 0. */
export const importFotoAnzahl = (source) => (
  Number.isInteger(source?.fotos) && source.fotos > 0 ? Math.min(source.fotos, MAX_IMPORT_FOTOS) : 0
);

/** Ob sich die Fotos (Data-URLs) zusammen mit dem Rezept speichern lassen. */
export const importFotosPassen = (fotos) => (
  fotos.length <= MAX_IMPORT_FOTOS
  && fotos.every((foto) => foto.length <= MAX_FOTO_LAENGE)
  && fotos.reduce((summe, foto) => summe + foto.length, 0) <= MAX_LAENGE_GESAMT
);

const fotoRef = (jobId, nr) => doc(db, IMPORT_FOTOS, `${jobId}_${nr}`);
const fotoRefs = (jobId, source) => (
  Array.from({ length: importFotoAnzahl(source) }, (_, nr) => fotoRef(jobId, nr))
);

/**
 * Legt die Fotos eines Imports ab, im selben Schreibvorgang wie das Rezept.
 * @param {import('firebase/firestore').WriteBatch} stapel
 * @param {string} jobId - ID des Rezepts
 * @param {string} userId - wer importiert; nur dieses Konto kann sie lesen
 * @param {string[]} fotos - als Data-URL
 */
export function legeImportFotosAb(stapel, jobId, userId, fotos) {
  const loeschenAb = Timestamp.fromMillis(Date.now() + AUFBEWAHRUNG_MS);
  fotos.forEach((bild, nr) => stapel.set(fotoRef(jobId, nr), { userId, bild, loeschenAb }));
}

/**
 * Lädt die Fotos eines Imports für den Neustart.
 * @returns {Promise<string[]>}
 * @throws {Error} mit deutscher Meldung (importFotosFehlen), wenn eines fehlt
 */
export async function ladeImportFotos(jobId, source) {
  const docs = await Promise.all(fotoRefs(jobId, source).map((ref) => getDoc(ref)));
  if (docs.some((foto) => !foto.exists())) throw new Error(await fehlerText('importFotosFehlen'));
  return docs.map((foto) => foto.data().bild);
}

/** Löscht die Fotos eines Imports in einer laufenden Transaktion oder einem Stapel. */
export function loescheImportFotos(schreiber, jobId, source) {
  fotoRefs(jobId, source).forEach((ref) => schreiber.delete(ref));
}

/** Löscht die Fotos eines verworfenen Imports. Ohne Fotos geschieht nichts. */
export async function verwerfeImportFotos(jobId, source) {
  if (importFotoAnzahl(source) === 0) return;
  const stapel = writeBatch(db);
  loescheImportFotos(stapel, jobId, source);
  await stapel.commit();
}
