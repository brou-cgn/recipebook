/**
 * Liest ablaufprofile/{recipeId} einzeln (firestore.rules: lesen nur einzeln, nicht anonym; schreiben
 * nur Cloud Functions). Beim Öffnen von „Ablauf prüfen“; für den Autor ohne Admin-Rolle zusätzlich einmal
 * beim Anzeigen des Rezepts, weil der Chip nach der Berechnung nur noch Admins erscheint. Für „Ablauf planen“ am
 * Menü (Paket 10) die Profile aller Gerichte, eines je Rezept.
 */
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { ablaufInputHash, geltenderTeil, hatFehlversuch } from './hash';

/**
 * @param {string} recipeId
 * @returns {Promise<Object|null>} Daten des Profils oder null, wenn es keins gibt
 */
export async function ladeAblaufprofil(recipeId) {
  const snap = await getDoc(doc(db, 'ablaufprofile', recipeId));
  return snap.exists() ? snap.data() : null;
}

/**
 * Was für den heutigen Stand jedes Rezepts gilt. Löst nie eine Schätzung aus.
 * @param {Array<Object>} rezepte
 * @returns {Promise<{profile: Map<string, {teil: ('autor'|'ki'), abschnitte: Array<object>}>, fehlversuche: Set<string>}>}
 *   ohne Eintrag in `profile`: noch nicht geschätzt oder seither geändert; `fehlversuche`: Schätzung war unbrauchbar
 */
export async function ladeGeltendeProfile(rezepte) {
  const profile = new Map();
  const fehlversuche = new Set();
  await Promise.all(rezepte.map(async (rezept) => {
    const [dokument, inputHash] = await Promise.all([ladeAblaufprofil(rezept.id), ablaufInputHash(rezept)]);
    const teil = geltenderTeil(dokument, inputHash);
    if (teil) profile.set(rezept.id, { teil, abschnitte: dokument[teil].abschnitte });
    else if (hatFehlversuch(dokument, inputHash)) fehlversuche.add(rezept.id);
  }));
  return { profile, fehlversuche };
}
