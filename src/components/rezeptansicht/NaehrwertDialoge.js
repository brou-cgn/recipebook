import React from 'react';
import useButtonIcons from '../../hooks/useButtonIcons';
import { normalizeNutritionEmptyIcon } from '../../utils/nutritionIconUtils';
import NutritionModal from '../NutritionModal';
import ZutatenZuordnungDialog from '../ZutatenZuordnungDialog';

/**
 * Nährwerte des Rezepts und davor, wenn nötig, die Zuordnung seiner Zutaten.
 *
 * @param {object} props
 * @param {object} props.naehrwerte - aus useNaehrwerte
 * @param {object} props.recipe
 * @param {object[]} props.allRecipes
 * @param {object} [props.currentUser]
 * @param {object[]} props.einheiten - Portionseinheiten
 * @param {function(string, string, string|null): void} props.onVerweis - öffnet ein verlinktes Rezept, wie in Zutaten.js
 */
export default function NaehrwertDialoge({ naehrwerte, recipe, allRecipes, currentUser, einheiten, onVerweis }) {
  const { icon } = useButtonIcons();
  const { referenzen, zuordnung } = naehrwerte;

  return (
    <>
      {naehrwerte.offen && (
        <NutritionModal
          recipe={recipe}
          allRecipes={allRecipes}
          onOpenLinkedRecipe={onVerweis}
          onClose={naehrwerte.schliesse}
          onSave={naehrwerte.speichere}
          currentUser={currentUser}
          onEnsureIngredientIDs={zuordnung.handleEnsureIngredientIDsForModal}
          nutritionReferenceRows={referenzen}
          onReloadNutritionReferences={naehrwerte.ladeReferenzenNeu}
          retryAutoCalculateToken={naehrwerte.rechneNeu}
          autoCalcIcon={normalizeNutritionEmptyIcon(icon('nutritionEmpty'))}
          manualSaveIcon={icon('saveRecipe')}
          portionUnits={einheiten}
        />
      )}
      {zuordnung.ingredientMatchDialog && (
        <ZutatenZuordnungDialog
          dialog={zuordnung.ingredientMatchDialog}
          nutritionReferenceRows={referenzen}
          onAuswahl={zuordnung.waehleZuordnung}
          onLernen={zuordnung.waehleLernen}
          onSchliessen={zuordnung.schliesseZuordnung}
          onBestaetigen={naehrwerte.bestaetigeZuordnung}
        />
      )}
    </>
  );
}
