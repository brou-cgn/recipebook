/**
 * Vorrat je Person (Vorhaben docs/vorhaben/vorrat.md).
 *
 * Datenmodell: vorrat/{uid}, ein Dokument je Mitglied (siehe firestore.rules)
 *   - zutaten: string[]  ingredientIDs, die immer da sind; leer heißt: gefragt, aber nichts ausgewählt
 *   - updatedAt: serverTimestamp
 * Gibt es kein Dokument, wurde die Person noch nicht gefragt.
 */
import { db } from '../firebase';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { aboFehler } from './aboFehler';

export const VORRAT = 'vorrat';
// Dieselbe Grenze wie in firestore.rules
export const MAX_VORRAT = 200;

const bereinigt = (zutaten) => [
  ...new Set((Array.isArray(zutaten) ? zutaten : []).filter((id) => typeof id === 'string' && id)),
].slice(0, MAX_VORRAT);

/**
 * Hört auf den Vorrat einer Person. `callback` bekommt die IDs oder null, wenn sie noch nicht gefragt wurde.
 * Dass es kein Dokument gibt, zählt erst, wenn der Server es sagt: Der lokale Zwischenspeicher eines neuen
 * Geräts kennt den Vorrat nicht, und die Frage würde sonst eine vorhandene Auswahl überschreiben.
 * @returns {() => void} Abmelden
 */
export function subscribeVorrat(uid, callback, onError) {
  return onSnapshot(
    doc(db, VORRAT, uid),
    { includeMetadataChanges: true },
    (snapshot) => {
      if (snapshot.exists()) callback(bereinigt(snapshot.data().zutaten));
      else if (!snapshot.metadata.fromCache) callback(null);
    },
    aboFehler('vorrat', onError)
  );
}

/** Speichert den Vorrat einer Person (ersetzt das Dokument). */
export async function saveVorrat(uid, zutaten) {
  await setDoc(doc(db, VORRAT, uid), { zutaten: bereinigt(zutaten), updatedAt: serverTimestamp() });
}
