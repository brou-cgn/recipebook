/**
 * Liest ablaufprofile/{recipeId} einzeln (firestore.rules: lesen nur einzeln, nicht anonym; schreiben
 * nur Cloud Functions). Beim Öffnen von „Ablauf prüfen“; für den Autor ohne Admin-Rolle zusätzlich einmal
 * beim Anzeigen des Rezepts, weil der Chip nach der Berechnung nur noch Admins erscheint.
 */
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../firebase';

/**
 * @param {string} recipeId
 * @returns {Promise<Object|null>} Daten des Profils oder null, wenn es keins gibt
 */
export async function ladeAblaufprofil(recipeId) {
  const snap = await getDoc(doc(db, 'ablaufprofile', recipeId));
  return snap.exists() ? snap.data() : null;
}
