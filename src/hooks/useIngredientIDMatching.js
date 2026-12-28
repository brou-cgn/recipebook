import { useState } from 'react';
import {
  buildIngredientMatchLearningPlan,
  buildPendingNutritionReferenceDraft,
  getIngredientIdSuggestions,
  resolveAutoAssignableSuggestion,
} from '../utils/ingredientIdMatching';
import { referenzZeilenMitEntwuerfen } from '../utils/nutritionCalculation';
import { speichereZuordnungInReferenz } from '../utils/nutritionReferenceFirestore';
import { decodeRecipeLink } from '../utils/recipeLinks';

export const INGREDIENT_MATCH_CREATE_NEW_OPTION = '__ingredient_match_create_new__';
export const INGREDIENT_MATCH_IGNORE_OPTION = '__ingredient_match_ignore__';
export const INGREDIENT_MATCH_SEARCH_EXISTING_OPTION = '__ingredient_match_search_existing__';

function defaultGetNutritionIngredientSource(recipe) {
  if (!recipe) return { fieldName: 'ingredients', rawIngredients: [] };
  if (Array.isArray(recipe.zutaten)) {
    return { fieldName: 'zutaten', rawIngredients: recipe.zutaten };
  }
  return { fieldName: 'ingredients', rawIngredients: recipe.ingredients || [] };
}

const alsZutat = (item) => (typeof item === 'string' ? { type: 'ingredient', text: item } : item);

/**
 * Die Auswahl aus dem Dialog auf die Zutaten übertragen.
 * @returns {{fehler: {schluessel: string, werte?: object}}|{ingredients: Array, matchingLog: Array, entwuerfe: Array, zugeordnet: Array}}
 */
function uebernimmAuswahl({ updatedIngredients, unresolved, matchingLog, selections }, nutritionReferenceRows) {
  const ingredients = [...updatedIngredients];
  const log = [...matchingLog];
  const zugeordnet = [];
  const entwuerfe = new Map();

  for (const { index, ingredient, suggestions } of unresolved) {
    const auswahl = String(selections?.[index] || '').trim();
    if (!auswahl) return { fehler: { schluessel: 'zuordnungFehlt' } };

    if (auswahl === INGREDIENT_MATCH_IGNORE_OPTION) {
      ingredients[index] = { ...alsZutat(ingredients[index]), ingredientID: '', ignoreNutritionCalculation: true };
      log.push({ ingredient, status: 'ignored' });
      continue;
    }

    const neu = auswahl === INGREDIENT_MATCH_CREATE_NEW_OPTION;
    let ingredientID = auswahl;
    if (neu) {
      // Steht dieselbe neue Zutat zweimal im Rezept, bekommen beide Zeilen dieselbe ingredientID.
      const schluessel = buildPendingNutritionReferenceDraft(ingredient, nutritionReferenceRows)?.canonicalKey;
      const entwurf = entwuerfe.get(schluessel)
        || buildPendingNutritionReferenceDraft(ingredient, [...nutritionReferenceRows, ...entwuerfe.values()]);
      if (!entwurf) return { fehler: { schluessel: 'zuordnungNeuFehler', werte: { zutat: ingredient } } };
      entwuerfe.set(entwurf.canonicalKey, entwurf);
      ingredientID = entwurf.ingredientID;
    }

    const { ignoreNutritionCalculation: _ignoriert, ...zutat } = alsZutat(ingredients[index]) || {};
    ingredients[index] = { ...zutat, ingredientID };
    zugeordnet.push({ index, ingredient, suggestions, selectedIngredientID: ingredientID });
    log.push({
      ingredient,
      status: neu ? 'created' : 'manual',
      selectedIngredientID: ingredientID,
      ...(neu ? { createdReference: true } : {}),
      confidencePercent: suggestions.find((vorschlag) => vorschlag.ingredientID === ingredientID)?.confidencePercent || null,
    });
  }

  return { ingredients, matchingLog: log, entwuerfe: [...entwuerfe.values()], zugeordnet };
}

/**
 * Zutaten eines Rezepts den Nährwert-Referenzen zuordnen: eindeutige von selbst, die übrigen im Dialog
 * „ingredientID prüfen“ (ZutatenZuordnungDialog). Rezeptansicht und Küchenbetrieb teilen sich beides (Tech-Check A17).
 */
export function useIngredientIDMatching({
  recipe,
  nutritionReferenceRows = [],
  reloadNutritionReferences,
  currentUserId = null,
  persistIngredientIDs: persistIngredientIDsCallback,
  ingredientMatchFromModalRef = null,
} = {}) {
  const [ingredientMatchDialog, setIngredientMatchDialog] = useState(null);

  const getNutritionIngredientSource = (targetRecipe = recipe) => defaultGetNutritionIngredientSource(targetRecipe);

  const persistIngredientIDs = async (fieldName, updatedIngredients, targetRecipe = recipe) => {
    if (!fieldName || typeof persistIngredientIDsCallback !== 'function') return;
    await persistIngredientIDsCallback({
      recipe: targetRecipe,
      fieldName,
      updatedIngredients,
    });
  };

  const ensureIngredientIDsForNutrition = async (targetRecipe = recipe) => {
    if (!targetRecipe) return null;

    const { fieldName, rawIngredients } = getNutritionIngredientSource(targetRecipe);
    const updatedIngredients = [...rawIngredients];
    const unresolvedIngredients = [];
    const matchingLog = [];
    let autoAssigned = 0;

    rawIngredients.forEach((item, index) => {
      const ingredientItem = typeof item === 'string' ? { type: 'ingredient', text: item } : item;
      if (!ingredientItem || ingredientItem.type === 'heading' || typeof ingredientItem.text !== 'string') return;
      if (ingredientItem.ignoreNutritionCalculation === true) {
        matchingLog.push({
          ingredient: ingredientItem.text,
          status: 'ignored',
        });
        return;
      }
      if (decodeRecipeLink(ingredientItem.text)) {
        matchingLog.push({
          ingredient: ingredientItem.text,
          status: 'recipe-link',
        });
        return;
      }

      const existingIngredientID = String(ingredientItem.ingredientID || '').trim();
      if (existingIngredientID) {
        const idStillValid = nutritionReferenceRows.some(
          (row) => String(row?.ingredientID || '').trim() === existingIngredientID
        );
        if (idStillValid) return;
      }

      const suggestions = getIngredientIdSuggestions(ingredientItem.text, nutritionReferenceRows);
      const resolved = resolveAutoAssignableSuggestion(suggestions, nutritionReferenceRows);

      if (resolved) {
        const nextItem = typeof item === 'string'
          ? { type: 'ingredient', text: item, ingredientID: resolved.ingredientID }
          : { ...item, ingredientID: resolved.ingredientID };
        updatedIngredients[index] = nextItem;
        autoAssigned += 1;
        matchingLog.push({
          ingredient: ingredientItem.text,
          status: 'auto',
          selectedIngredientID: resolved.ingredientID,
          confidencePercent: resolved.confidencePercent,
          ...(existingIngredientID ? { previousIngredientID: existingIngredientID } : {}),
        });
        return;
      }

      unresolvedIngredients.push({
        index,
        ingredient: ingredientItem.text,
        suggestions,
      });
      matchingLog.push({
        ingredient: ingredientItem.text,
        status: suggestions.length > 0 ? 'ambiguous' : 'unmatched',
        suggestions: suggestions.map((entry) => ({ ingredientID: entry.ingredientID, confidencePercent: entry.confidencePercent })),
        ...(existingIngredientID ? { previousIngredientID: existingIngredientID } : {}),
      });
    });

    if (unresolvedIngredients.length > 0) {
      const selections = unresolvedIngredients.reduce((acc, entry) => {
        acc[entry.index] = '';
        return acc;
      }, {});
      const learnSynonyms = unresolvedIngredients.reduce((acc, entry) => {
        acc[entry.index] = true;
        return acc;
      }, {});
      setIngredientMatchDialog({
        recipe: targetRecipe,
        recipeId: targetRecipe.id,
        fieldName,
        updatedIngredients,
        unresolved: unresolvedIngredients,
        matchingLog,
        selections,
        learnSynonyms,
        fehler: null,
      });
      return null;
    }

    if (autoAssigned > 0) {
      await persistIngredientIDs(fieldName, updatedIngredients, targetRecipe);
    }

    return { recipe: targetRecipe, fieldName, updatedIngredients, matchingLog };
  };

  const handleEnsureIngredientIDsForModal = async (targetRecipe = recipe) => {
    if (ingredientMatchFromModalRef) {
      ingredientMatchFromModalRef.current = true;
    }
    const result = await ensureIngredientIDsForNutrition(targetRecipe);
    if (result !== null && ingredientMatchFromModalRef) {
      ingredientMatchFromModalRef.current = false;
    }
    return result;
  };

  const schliesseZuordnung = () => setIngredientMatchDialog(null);

  const waehleZuordnung = (index, ingredientID) => setIngredientMatchDialog((dialog) => dialog && {
    ...dialog,
    fehler: null,
    selections: { ...dialog.selections, [index]: ingredientID },
  });

  const waehleLernen = (index, lernen) => setIngredientMatchDialog((dialog) => dialog && {
    ...dialog,
    learnSynonyms: { ...dialog.learnSynonyms, [index]: lernen },
  });

  /**
   * „Übernehmen“ im Dialog: neue Zutaten anlegen, Synonyme lernen, Zuordnung speichern, Dialog schließen.
   * Gerechnet werden soll mit `referenzZeilen`: Die Zeilen dieses Renders kennen die eben angelegten ingredientIDs noch
   * nicht (sonst „Keine ingredientID zugeordnet“ bis zum zweiten Lauf). `neuGeladen` ist false, wenn das Neuladen
   * scheiterte und sie nur ergänzt sind. `ausNaehrwertDialog`: Der offene Nährwert-Dialog hat danach gefragt.
   * @returns {Promise<null|{ingredients: Array, matchingLog: Array, referenzZeilen: Array, neuGeladen: boolean, ausNaehrwertDialog: boolean}>}
   *   null, solange etwas fehlt; der Dialog zeigt dann, was.
   */
  const bestaetigeZuordnung = async () => {
    if (!ingredientMatchDialog) return null;
    const auswahl = uebernimmAuswahl(ingredientMatchDialog, nutritionReferenceRows);
    if (auswahl.fehler) {
      setIngredientMatchDialog((dialog) => dialog && { ...dialog, fehler: auswahl.fehler });
      return null;
    }
    const { ingredients, matchingLog, entwuerfe, zugeordnet } = auswahl;
    const { additions, removals } = buildIngredientMatchLearningPlan({
      resolvedEntries: zugeordnet,
      learnSynonyms: ingredientMatchDialog.learnSynonyms,
      nutritionReferenceRows,
    });

    let referenzZeilen = nutritionReferenceRows;
    let neuGeladen = true;
    if (entwuerfe.length > 0 || additions.size > 0 || removals.size > 0) {
      await speichereZuordnungInReferenz({
        entwuerfe,
        ergaenzungen: additions,
        entfernungen: removals,
        zeilen: nutritionReferenceRows,
        userId: currentUserId,
      });
      try {
        const geladen = await reloadNutritionReferences({ throwOnError: true });
        neuGeladen = Array.isArray(geladen);
        if (neuGeladen) referenzZeilen = geladen;
      } catch (err) {
        console.error('Nährwert-Referenzen konnten nach der Zuordnung nicht neu geladen werden:', err);
        neuGeladen = false;
      }
      if (!neuGeladen) referenzZeilen = referenzZeilenMitEntwuerfen(nutritionReferenceRows, entwuerfe);
    }

    await persistIngredientIDs(ingredientMatchDialog.fieldName, ingredients, ingredientMatchDialog.recipe);
    const ausNaehrwertDialog = Boolean(ingredientMatchFromModalRef?.current);
    schliesseZuordnung();
    if (ingredientMatchFromModalRef) ingredientMatchFromModalRef.current = false;
    return { ingredients, matchingLog, referenzZeilen, neuGeladen, ausNaehrwertDialog };
  };

  return {
    ingredientMatchDialog,
    ensureIngredientIDsForNutrition,
    handleEnsureIngredientIDsForModal,
    waehleZuordnung,
    waehleLernen,
    schliesseZuordnung,
    bestaetigeZuordnung,
  };
}
