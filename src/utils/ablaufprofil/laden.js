/**
 * Liest ablaufprofile/{recipeId} einzeln (firestore.rules: lesen nur einzeln, nicht anonym; schreiben
 * nur Cloud Functions). Beim Öffnen von „Ablauf prüfen“; für den Autor ohne Admin-Rolle zusätzlich einmal
 * beim Anzeigen des Rezepts, weil der Chip nach der Berechnung nur noch Admins erscheint. Für „Ablauf planen“ am
 * Menü (Paket 10) die Profile aller Gerichte, eines je Rezept.
 */
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { fuerPlanung } from './bereinigen';
import { ablaufInputHash, geltenderTeil } from './hash';

/**
 * @param {string} recipeId
 * @returns {Promise<Object|null>} Daten des Profils oder null, wenn es keins gibt
 */
export async function ladeAblaufprofil(recipeId) {
  const snap = await getDoc(doc(db, 'ablaufprofile', recipeId));
  return snap.exists() ? snap.data() : null;
}

/**
 * Was für den heutigen Stand jedes Rezepts gilt, so wie der Planer es liest (bereinigen.js). Löst nie eine Schätzung aus.
 * @param {Array<Object>} rezepte
 * @returns {Promise<Map<string, {teil: ('autor'|'ki'), abschnitte: Array<object>}>>} ohne Eintrag: noch nicht geschätzt,
 *   seither geändert oder eine unbrauchbare Schätzung. Ob sich ein neuer Versuch lohnt, weiß nur die Function.
 */
export async function ladeGeltendeProfile(rezepte) {
  const geltend = await Promise.all(rezepte.map(async (rezept) => {
    const [dokument, inputHash] = await Promise.all([ladeAblaufprofil(rezept.id), ablaufInputHash(rezept)]);
    const teil = geltenderTeil(dokument, inputHash);
    return teil && [rezept.id, { teil, abschnitte: fuerPlanung(dokument[teil].abschnitte) }];
  }));
  return new Map(geltend.filter(Boolean));
}
