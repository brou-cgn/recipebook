/**
 * Gemerkte Haken der Einkaufsliste (Vorhaben docs/vorhaben/vorrat.md, PR 3).
 *
 * Datenmodell: users/{uid}/einkaufslisten/{listeId}, ein Dokument je Person und angefangener Liste
 *   (listeId z. B. „menue_<Menü-ID>“; siehe firestore.rules)
 *   - fingerabdruck: string  zu welchen Zeilen die Haken gehören (fingerabdruckVon in einkaufsliste.js)
 *   - haken: string[]        Schlüssel der abgehakten Zeilen
 *   - geholt: string[]       Schlüssel der Zeilen, die für dieses Mal aus dem Vorrat zurückgeholt sind
 *   - portionen: map         gewählte Portionen, soweit sie von der Vorgabe abweichen (einkaufPortionen.js)
 *   - vorgabe: string        Fingerabdruck der Vorgabe, zu der `portionen` gehört; beide Felder fehlen ohne Abweichung
 *   - geaendertAm: serverTimestamp
 * Ist die Liste erledigt, wird das Dokument gelöscht.
 */
import { db } from '../firebase';
import { deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { aboFehler } from './aboFehler';

const ref = (uid, listeId) => doc(db, 'users', uid, 'einkaufslisten', listeId);
const texte = (werte) => (Array.isArray(werte) ? werte.filter((wert) => typeof wert === 'string') : []);

const ANZAHL = (wert) => typeof wert === 'number' && Number.isFinite(wert) && wert >= 0;

// Gemerkter Stand aus einem Snapshot, null ohne Dokument
function standAus(snapshot) {
  if (!snapshot.exists()) return null;
  const { fingerabdruck, haken, geholt, portionen, vorgabe, geaendertAm } = snapshot.data();
  return {
    fingerabdruck,
    haken: texte(haken),
    geholt: texte(geholt),
    ...(portionen && typeof vorgabe === 'string' && {
      portionen: Object.fromEntries(Object.entries(portionen).filter(([, wert]) => ANZAHL(wert))),
      vorgabe,
    }),
    geaendertAmMs: typeof geaendertAm?.toMillis === 'function' ? geaendertAm.toMillis() : null,
  };
}

/**
 * Hört auf den gemerkten Stand einer Liste. `callback` bekommt
 * { fingerabdruck, haken, geholt, portionen?, vorgabe?, geaendertAmMs } oder null, wenn nichts gemerkt ist.
 * `geaendertAmMs` ist null, solange der Server eine eigene Änderung noch nicht bestätigt hat.
 * @returns {() => void} Abmelden
 */
export function subscribeEinkaufsliste(uid, listeId, callback, onError) {
  return onSnapshot(ref(uid, listeId), (snapshot) => callback(standAus(snapshot)), aboFehler('einkaufslisten', onError));
}

/**
 * Liest den gemerkten Stand einmal und ruft `callback` genau einmal damit auf (wie bei subscribeEinkaufsliste).
 * Antwortet der Server nicht rechtzeitig (schlechtes Netz im Laden), zählt, was dieses Gerät zuletzt kannte.
 */
export function ladeEinkaufsliste(uid, listeId, callback, hoechstensMs = 800) {
  let stand = null;
  let fertig = false;
  let abmelden = () => {};
  const schliesseAb = () => {
    if (fertig) return;
    fertig = true;
    clearTimeout(uhr);
    abmelden();
    callback(stand);
  };
  const uhr = setTimeout(schliesseAb, hoechstensMs);
  abmelden = onSnapshot(ref(uid, listeId), { includeMetadataChanges: true }, (snapshot) => {
    stand = standAus(snapshot);
    if (!snapshot.metadata.fromCache) schliesseAb();
  }, aboFehler('einkaufslisten', (error) => {
    console.error('Angefangene Einkaufsliste laden:', error);
    schliesseAb();
  }));
  if (fertig) abmelden();
}

/** Merkt sich den Stand einer Liste (ersetzt das Dokument). `portionen` und `vorgabe` nur, wenn sie abweichen. */
export async function saveEinkaufsliste(uid, listeId, { fingerabdruck, haken, geholt, portionen, vorgabe }) {
  await setDoc(ref(uid, listeId), {
    fingerabdruck, haken, geholt, ...(portionen && { portionen, vorgabe }), geaendertAm: serverTimestamp(),
  });
}

/** Vergisst den Stand einer Liste. */
export async function deleteEinkaufsliste(uid, listeId) {
  await deleteDoc(ref(uid, listeId));
}
