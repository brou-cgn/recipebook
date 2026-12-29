import { bulkUpdateSwipeFlagsByListAndRecipe, deleteSwipeFlagsByListAndRecipe } from '../../utils/recipeSwipeFlags';
import { addRecipeToGroup, removeRecipeFromGroup } from '../../utils/groupFirestore';
import { liegtInListe } from '../../utils/listenRezepte';
import { updateRecipe } from '../../utils/recipeFirestore';
import { setzeFavorit } from '../../utils/userFavorites';

/**
 * Das Menü „Erzähl, wie war es?“ auf den Kacheln. `text` ist der Schlüssel in i18n/texte/tagesmenu.js. Mit `stimme` entscheidet einer
 * für die ganze Liste, sonst zieht das Rezept in die Zielliste um.
 */
const PUNKTE = [
  { id: 'Ich bin enttäuscht', text: 'menueEnttaeuscht', stimme: 'archiv' },
  { id: 'Zweite Chance, bitte', text: 'menueZweiteChance', stimme: 'geparkt' },
  { id: 'Koche ich mal wieder', text: 'menueMalWieder' },
  { id: 'Koche ich regelmäßig', text: 'menueRegelmaessig', alsFavorit: true },
];
const NUR_STIMMEN = PUNKTE.filter(({ stimme }) => stimme);

/**
 * Welche Punkte eine Kachel anbietet. Keine, wenn das Rezept schon in der Zielliste liegt; ohne Zielliste und für alle, die Listen
 * nicht ändern dürfen, nur die ohne Umzug.
 *
 * @param {object} recipe
 * @param {object} liste - in der das Rezept liegt
 * @param {Array<object>} listen - alle geladenen
 * @param {boolean} darfUmziehen
 */
export function menuePunkte(recipe, liste, listen, darfUmziehen) {
  const zielId = liste.targetListId;
  if (!zielId) return NUR_STIMMEN;
  const ziel = listen.find(({ id }) => id === zielId) ?? { id: zielId };
  if (zielId === liste.id || liegtInListe(recipe, ziel)) return [];
  return darfUmziehen ? PUNKTE : NUR_STIMMEN;
}

/** Erst in die Zielliste, dann aus der alten: Bricht es dazwischen ab, liegt das Rezept in beiden statt in keiner */
async function zieheUm({ alsFavorit }, recipe, liste, userId) {
  await addRecipeToGroup(liste.targetListId, recipe.id, { ausListe: liste.id });
  await Promise.all([
    removeRecipeFromGroup(liste.id, recipe.id),
    recipe.groupId === liste.id && updateRecipe(recipe.id, { groupId: liste.targetListId }),
    deleteSwipeFlagsByListAndRecipe(liste.id, recipe.id),
    alsFavorit && setzeFavorit(userId, recipe.id, true),
  ]);
}

/**
 * Speichert, was im Kachelmenü gewählt wurde.
 *
 * @returns {Promise<boolean>} ob es geklappt hat
 */
export async function speichereWahl(punkt, recipe, liste, userId) {
  if (punkt.stimme) return (await bulkUpdateSwipeFlagsByListAndRecipe(liste.id, recipe.id, punkt.stimme)) !== false;
  try {
    await zieheUm(punkt, recipe, liste, userId);
    return true;
  } catch (error) {
    console.error('Rezept nicht in die Zielliste übernommen:', error);
    return false;
  }
}
