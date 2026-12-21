/**
 * Liest ablaufprofile/{recipeId} einzeln (firestore.rules: lesen nur einzeln, nicht anonym; schreiben
 * nur Cloud Functions). Erst, wenn jemand „Ablauf prüfen“ öffnet; die Rezeptansicht selbst liest nichts.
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
