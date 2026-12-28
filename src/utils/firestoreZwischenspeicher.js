/**
 * Zwischenspeicher von Firestore beim Abmelden löschen (Tech-Check S45). Firestore hält gelesene Rezepte, Listen,
 * Menüs und Profile für die Nutzung ohne Internet auf dem Gerät vor (IndexedDB, src/firebase.js); auf einem geteilten
 * Gerät blieben sie nach dem Abmelden liegen. Stehen bleibt der Speicher nur, wenn Löschen mehr schadet als nützt:
 * - Eine Änderung ist noch nicht beim Server (ohne Internet gespeichert). Sie geht nach der nächsten Anmeldung raus.
 * - Ein anderer Tab hält ihn offen und reagiert nicht, etwa weil das Handy ihn angehalten hat. Das Löschen wartete
 *   dann auf ihn, und so lange bekäme auch dieser Tab keine Daten.
 *
 * Deshalb hält jeder Tab eine gemeinsame Sperre (Web Locks), solange Firestore darin offen ist. Gelöscht wird nur mit
 * der Sperre für sich allein. Andere Tabs laden auf Zuruf neu und machen dabei Platz; abgemeldet sind sie ohnehin.
 */
import { clearIndexedDbPersistence, terminate, waitForPendingWrites } from 'firebase/firestore';
import { db } from '../firebase';
import { ladeSeiteNeu } from './seiteNeuLaden';

export const SPERRE = 'firestore-offen';
export const KANAL = 'abgemeldet';
export const HOECHSTENS_MS = 2000;

const sperren = typeof navigator === 'undefined' ? undefined : navigator.locks;
let gibFrei = () => {};

if (sperren) {
  sperren.request(SPERRE, { mode: 'shared' }, () => new Promise((fertig) => { gibFrei = fertig; })).catch(() => {});
}

const zuruf = sperren && typeof BroadcastChannel === 'function' ? new BroadcastChannel(KANAL) : null;
if (zuruf) zuruf.onmessage = ladeSeiteNeu;

/**
 * Ob sich der Speicher löschen lässt, ohne eine Änderung zu verlieren. Vor dem Abmelden fragen: Danach gehören
 * wartende Änderungen niemandem mehr, und Firestore meldet sie als erledigt.
 * @returns {Promise<boolean>}
 */
export function darfZwischenspeicherLoeschen() {
  if (!sperren) return Promise.resolve(false);
  return Promise.race([
    waitForPendingWrites(db).then(() => true, () => false),
    new Promise((fertig) => { setTimeout(() => fertig(false), HOECHSTENS_MS); }),
  ]);
}

/**
 * Löscht den Speicher und lädt die Seite neu, denn dafür endet Firestore in diesem Tab. Schlägt das Löschen fehl,
 * bleibt es beim Neuladen.
 * @returns {Promise<void>}
 */
export async function loescheZwischenspeicher() {
  try {
    zuruf?.postMessage(null);
    await terminate(db);
    gibFrei();
    await sperren.request(SPERRE, { signal: AbortSignal.timeout(HOECHSTENS_MS) }, () => clearIndexedDbPersistence(db));
  } catch (fehler) {
    console.warn('Firestore-Zwischenspeicher nicht gelöscht:', fehler);
  }
  ladeSeiteNeu();
}
