/**
 * Zuordnung der ingredientIDs an fremden Rezepten (Tech-Check S43).
 *
 * Autor und Admins speichern die Zuordnung direkt (updateRecipe). Moderatoren ordnen auch an
 * fremden Rezepten zu, dürfen deren Zutaten aber nicht direkt schreiben (firestore.rules):
 * Für sie geht die Zuordnung an die Cloud Function ordneZutatenIdsZu, die je Zutat nur
 * ingredientID und ignoreNutritionCalculation setzt (functions/zutatenIdsZuordnen.js).
 */
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase';
import { canDirectlyEditRecipe } from './userManagement';

const alsObjekt = (eintrag) => (typeof eintrag === 'string' ? { type: 'ingredient', text: eintrag } : eintrag);

/**
 * Was sich zwischen der gespeicherten und der neuen Zutatenliste an Zuordnungen geändert hat.
 * Ändert sich etwas anderes als ingredientID oder ignoreNutritionCalculation (Länge, Text,
 * eine entfernte ID), ist es keine reine Zuordnung: dann null.
 * @param {Array} alt - gespeicherte Liste
 * @param {Array} neu - Liste mit Zuordnung
 * @returns {Array<{index: number, text: string, ingredientID: string, ignoreNutritionCalculation?: true}>|null}
 */
export function zuordnungenAusListen(alt, neu) {
  if (!Array.isArray(alt) || !Array.isArray(neu) || alt.length !== neu.length) return null;
  const zuordnungen = [];
  for (let index = 0; index < neu.length; index += 1) {
    const a = alsObjekt(alt[index]);
    const n = alsObjekt(neu[index]);
    if (!a || !n || typeof a !== 'object' || typeof n !== 'object') {
      if (alt[index] === neu[index]) continue;
      return null;
    }
    if (a.type === 'heading' || n.type === 'heading') {
      if (a.type === n.type && a.text === n.text) continue;
      return null;
    }
    if (typeof a.text !== 'string' || a.text !== n.text) return null;
    const altId = String(a.ingredientID || '').trim();
    const neuId = String(n.ingredientID || '').trim();
    const altIgnoriert = a.ignoreNutritionCalculation === true;
    const neuIgnoriert = n.ignoreNutritionCalculation === true;
    if (altId === neuId && altIgnoriert === neuIgnoriert) continue;
    if (neuIgnoriert) {
      zuordnungen.push({ index, text: a.text, ingredientID: '', ignoreNutritionCalculation: true });
    } else if (neuId) {
      zuordnungen.push({ index, text: a.text, ingredientID: neuId });
    } else {
      return null;
    }
  }
  return zuordnungen;
}

/**
 * Speichert die Zuordnung eines fremden Rezepts über die Cloud Function.
 * @param {Object} recipe - das Rezept mit der gespeicherten Liste
 * @param {string} feld - 'ingredients' oder 'zutaten'
 * @param {Array} neueListe - Liste mit Zuordnung
 * @returns {Promise<number>} Zahl der geänderten Zutaten
 */
export async function speichereZutatenIdsFremd(recipe, feld, neueListe) {
  const zuordnungen = zuordnungenAusListen(recipe?.[feld], neueListe);
  if (zuordnungen === null) {
    throw new Error('Die Zutatenliste hat sich nicht nur in den Zuordnungen geändert.');
  }
  if (zuordnungen.length === 0) return 0;
  const aufruf = httpsCallable(functions, 'ordneZutatenIdsZu');
  await aufruf({ recipeId: recipe.id, feld, zuordnungen });
  return zuordnungen.length;
}

/**
 * Speichert die Zuordnung auf dem Weg, den die Rolle erlaubt. Ob sie überhaupt darf, fragt vorher canAssignIngredientIDs
 * (Tech-Check S37).
 * @param {Object} optionen.recipe - das Rezept mit der gespeicherten Liste
 * @param {string} optionen.feld - 'ingredients' oder 'zutaten'
 * @param {(id: string, updates: Object) => Promise<void>} optionen.updateRecipe
 */
export async function speichereZutatenIds({ currentUser, recipe, feld, neueListe, updateRecipe }) {
  if (canDirectlyEditRecipe(currentUser, recipe)) await updateRecipe(recipe.id, { [feld]: neueListe });
  else await speichereZutatenIdsFremd(recipe, feld, neueListe);
}
