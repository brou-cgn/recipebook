/**
 * Profilfotos der Mitglieder: profilfotos/{uid} mit dem verkleinerten Foto als Data-URL (`bild`).
 *
 * Bewusst in Firestore statt in Storage: Ein Foto in Storage kann jeder abrufen, der den Link kennt, auch ohne Konto.
 * Hier entscheiden die Regeln bei jedem Lesen, sehen dürfen es nur Mitglieder. Und nicht in publicProfiles: Das lesen
 * auch anonyme Gäste, und die App lädt es bei jedem Start für alle Mitglieder.
 *
 * Gelöscht wird das Foto vom Mitglied selbst oder mit seinem Konto (functions/accountCleanup.js).
 */
import { db } from '../firebase';
import { deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { aboFehler } from './aboFehler';

const fotoRef = (userId) => doc(db, 'profilfotos', userId);

/**
 * Beobachtet das Foto eines Mitglieds.
 * @param {string} userId
 * @param {(bild: string|null) => void} onChange - Data-URL oder null, wenn es keines gibt
 * @returns {() => void} Abmelden
 */
export function beobachteProfilfoto(userId, onChange) {
  return onSnapshot(
    fotoRef(userId),
    (snap) => onChange(snap.data()?.bild || null),
    aboFehler('profilfotos', (err) => {
      console.warn('Profilfoto nicht lesbar:', err);
      onChange(null);
    }),
  );
}

/** Speichert das eigene Foto (aus erstelleProfilfoto); ein vorhandenes wird ersetzt. */
export const speichereProfilfoto = (userId, bild) => setDoc(fotoRef(userId), { bild });

/** Löscht das eigene Foto. */
export const loescheProfilfoto = (userId) => deleteDoc(fotoRef(userId));
