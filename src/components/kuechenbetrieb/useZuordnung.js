import { useNutritionReference } from '../../contexts/NutritionReferenceContext';
import { useIngredientIDMatching } from '../../hooks/useIngredientIDMatching';
import { canAssignIngredientIDs } from '../../utils/userManagement';
import { speichereZutatenIds } from '../../utils/zutatenIdsZuordnen';
import ZutatenZuordnungDialog from '../ZutatenZuordnungDialog';

/**
 * Zutaten den Nährwert-Referenzen zuordnen, in den Reitern „Nährwertberechnungen“ und „Fehlende Zutaten-IDs“.
 *
 * @param {Object} [optionen.recipe] - Rezept, wenn `ordneZu` ohne eines aufgerufen wird
 * @param {Function} [optionen.zeigeZutat] - eigene Darstellung der Zutatenzeile im Dialog
 * @param {() => void} [optionen.onZugeordnet] - nach „Übernehmen“ im Dialog
 * @returns {{ordneZu: Function, dialog: React.ReactNode, referenzen: Array, ladeReferenzenNeu: Function}}
 */
export default function useZuordnung({ recipe, currentUser, onUpdateRecipe, zeigeZutat, onZugeordnet }) {
  const { rows: referenzen, reload: ladeReferenzenNeu } = useNutritionReference();
  const {
    ingredientMatchDialog, handleEnsureIngredientIDsForModal, waehleZuordnung, waehleLernen, schliesseZuordnung, bestaetigeZuordnung,
  } = useIngredientIDMatching({
    recipe,
    nutritionReferenceRows: referenzen,
    reloadNutritionReferences: ladeReferenzenNeu,
    currentUserId: currentUser?.id || null,
    persistIngredientIDs: async ({ recipe: rezept, fieldName, updatedIngredients }) => {
      if (!rezept?.id || !fieldName || !onUpdateRecipe || !canAssignIngredientIDs(currentUser, rezept)) return;
      try {
        await speichereZutatenIds({ currentUser, recipe: rezept, feld: fieldName, neueListe: updatedIngredients, updateRecipe: onUpdateRecipe });
      } catch (error) {
        console.error('Could not persist ingredientIDs:', error);
      }
    },
  });

  const bestaetige = async () => {
    if (await bestaetigeZuordnung()) onZugeordnet?.();
  };

  return {
    referenzen,
    ladeReferenzenNeu,
    ordneZu: handleEnsureIngredientIDsForModal,
    dialog: ingredientMatchDialog && (
      <ZutatenZuordnungDialog
        dialog={ingredientMatchDialog}
        nutritionReferenceRows={referenzen}
        onAuswahl={waehleZuordnung}
        onLernen={waehleLernen}
        onSchliessen={schliesseZuordnung}
        onBestaetigen={bestaetige}
        zeigeZutat={zeigeZutat}
      />
    ),
  };
}
