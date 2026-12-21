/**
 * Lädt die Nutzungszähler (nutzungTage, Fahrplan zum Abendplaner, Paket 5). Lesen dürfen nur Admins
 * und Moderatoren (firestore.rules); die Dokumente enthalten nur Summen, keine Namen und keine IDs.
 */
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { db } from '../firebase';
import { NUTZUNG_TAGE_LIMIT } from './nutzungTage';

/**
 * Die neuesten Tagesdokumente, neueste zuerst, höchstens NUTZUNG_TAGE_LIMIT. Fehler gehen an den
 * Aufrufer, damit die Tabelle sie zeigen kann.
 * @return {Promise<Array<object>>}
 */
export async function getNutzungTage() {
  const q = query(collection(db, 'nutzungTage'), orderBy('tag', 'desc'), limit(NUTZUNG_TAGE_LIMIT));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((dokument) => {
    const daten = dokument.data();
    const berechnetAm = daten.berechnetAm && typeof daten.berechnetAm.toDate === 'function'
      ? daten.berechnetAm.toDate()
      : null;
    return { ...daten, tag: daten.tag || dokument.id, berechnetAm };
  });
}
