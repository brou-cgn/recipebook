import { useMemo } from 'react';
import useFavoritenIds from './useFavoritenIds';
import { calculateRecipeSortIndex, createSeasonLookup } from '../utils/recipeSortIndex';

/**
 * Sortierindex der Rezepte (utils/recipeSortIndex.js): Favorit, Saison und wie lange das letzte Kochen her ist. Der Saisonabgleich ist
 * einmal vorbereitet und der Index je Rezept einmal berechnet, nicht in jedem Vergleich.
 *
 * @param {string|undefined} userId
 * @param {object} daten
 * @param {Map<string, number>} daten.cookDatesMap - aus useEigeneKochdaten
 * @param {Array<object>} daten.seasonMatrixEntries - aus useSaisonmatrix
 * @param {Array<object>} daten.nutritionReferenceRows - aus dem NutritionReferenceContext
 * @returns {{ sortIndex: function(object): number, seasonLookup: object, favoritenGeladen: boolean }}
 */
export default function useSortIndex(userId, { cookDatesMap, seasonMatrixEntries, nutritionReferenceRows }) {
  const { ids, geladen } = useFavoritenIds(userId);
  const seasonLookup = useMemo(
    () => createSeasonLookup({ seasonMatrixEntries, nutritionReferenceRows }),
    [seasonMatrixEntries, nutritionReferenceRows]
  );
  const sortIndex = useMemo(() => {
    const favoriten = new Set(ids);
    const nowMs = Date.now();
    const jeRezept = new Map();
    return (recipe) => {
      if (!jeRezept.has(recipe)) {
        jeRezept.set(recipe, calculateRecipeSortIndex({
          isFavorite: favoriten.has(recipe.id),
          lastCookDateMs: cookDatesMap.get(recipe.id) ?? null,
          recipe,
          nowMs,
          seasonLookup,
        }));
      }
      return jeRezept.get(recipe);
    };
  }, [ids, cookDatesMap, seasonLookup]);

  return { sortIndex, seasonLookup, favoritenGeladen: geladen };
}
