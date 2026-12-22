/**
 * Gemerkte Haken der Einkaufsliste (Vorhaben docs/vorhaben/vorrat.md, PR 3).
 *
 * Datenmodell: users/{uid}/einkaufslisten/{listeId}, ein Dokument je Person und angefangener Liste
 *   (listeId z. B. „menue_<Menü-ID>“; siehe firestore.rules)
 *   - fingerabdruck: string  zu welchen Zeilen die Haken gehören (fingerabdruckVon in einkaufsliste.js)
 *   - haken: string[]        Schlüssel der abgehakten Zeilen
 *   - geholt: string[]       Schlüssel der Zeilen, die für dieses Mal aus dem Vorrat zurückgeholt sind
 *   - geaendertAm: serverTimestamp
 * Ist die Liste erledigt, wird das Dokument gelöscht.
 */
import { db } from '../firebase';
import { deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';

const ref = (uid, listeId) => doc(db, 'users', uid, 'einkaufslisten', listeId);
const texte = (werte) => (Array.isArray(werte) ? werte.filter((wert) => typeof wert === 'string') : []);

/**
 * Hört auf die gemerkten Haken einer Liste. `callback` bekommt
 * { fingerabdruck, haken, geholt, geaendertAmMs } oder null, wenn nichts gemerkt ist. `geaendertAmMs` ist null,
 * solange der Server eine eigene Änderung noch nicht bestätigt hat.
 * @returns {() => void} Abmelden
 */
export function subscribeEinkaufsliste(uid, listeId, callback, onError) {
  return onSnapshot(ref(uid, listeId), (snapshot) => {
    if (!snapshot.exists()) {
      callback(null);
      return;
    }
    const { fingerabdruck, haken, geholt, geaendertAm } = snapshot.data();
    callback({
      fingerabdruck,
      haken: texte(haken),
      geholt: texte(geholt),
      geaendertAmMs: typeof geaendertAm?.toMillis === 'function' ? geaendertAm.toMillis() : null,
    });
  }, onError);
}

/** Merkt sich den Stand einer Liste (ersetzt das Dokument). */
export async function saveEinkaufsliste(uid, listeId, { fingerabdruck, haken, geholt }) {
  await setDoc(ref(uid, listeId), { fingerabdruck, haken, geholt, geaendertAm: serverTimestamp() });
}

/** Vergisst den Stand einer Liste. */
export async function deleteEinkaufsliste(uid, listeId) {
  await deleteDoc(ref(uid, listeId));
}
