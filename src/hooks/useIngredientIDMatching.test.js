import React, { useEffect } from 'react';
import { act, render, waitFor } from '@testing-library/react';
import { setDoc } from 'firebase/firestore';
import {
  INGREDIENT_MATCH_CREATE_NEW_OPTION,
  INGREDIENT_MATCH_IGNORE_OPTION,
  useIngredientIDMatching,
} from './useIngredientIDMatching';

jest.mock('../firebase', () => ({
  db: { __mock: true },
}));

jest.mock('firebase/firestore', () => ({
  doc: jest.fn((...parts) => ({ path: parts.join('/') })),
  serverTimestamp: jest.fn(() => 'mock-server-timestamp'),
  setDoc: jest.fn(() => Promise.resolve()),
}));

function HookHarness({ hookArgs, onReady }) {
  const hookValue = useIngredientIDMatching(hookArgs);

  useEffect(() => {
    onReady(hookValue);
  }, [hookValue, onReady]);

  return null;
}

describe('useIngredientIDMatching', () => {
  let hookApi;

  const renderHookHarness = async (hookArgs) => {
    render(
      <HookHarness
        hookArgs={hookArgs}
        onReady={(value) => {
          hookApi = value;
        }}
      />
    );

    await waitFor(() => {
      expect(hookApi).toBeTruthy();
    });
  };

  beforeEach(() => {
    hookApi = null;
    jest.clearAllMocks();
  });

  test('skips recipe links during ingredient ID matching', async () => {
    const persistIngredientIDs = jest.fn(() => Promise.resolve());
    const recipe = {
      id: 'r1',
      ingredients: [
        { type: 'ingredient', text: '#recipe:linked123:Tomatensoße' },
        { type: 'ingredient', text: '200 g Tomaten' },
      ],
    };
    const nutritionReferenceRows = [
      { ingredientID: 'tomate', synonyms: ['Tomaten'] },
    ];

    await renderHookHarness({
      recipe,
      nutritionReferenceRows,
      persistIngredientIDs,
    });

    let result;
    await act(async () => {
      result = await hookApi.ensureIngredientIDsForNutrition();
    });

    expect(result).toBeTruthy();
    expect(result.updatedIngredients[0]).toEqual({ type: 'ingredient', text: '#recipe:linked123:Tomatensoße' });
    expect(result.updatedIngredients[1]).toEqual({ type: 'ingredient', text: '200 g Tomaten', ingredientID: 'tomate' });
    expect(result.matchingLog).toEqual(expect.arrayContaining([
      expect.objectContaining({ ingredient: '#recipe:linked123:Tomatensoße', status: 'recipe-link' }),
    ]));
    expect(hookApi.ingredientMatchDialog).toBeNull();
    expect(persistIngredientIDs).toHaveBeenCalledTimes(1);
  });

  test('does not create nutrition references for recipe-link ingredients', async () => {
    const recipe = {
      id: 'r2',
      ingredients: [
        { type: 'ingredient', text: '#recipe:linked123:Tomatensoße' },
      ],
    };

    await renderHookHarness({
      recipe,
      nutritionReferenceRows: [],
      persistIngredientIDs: jest.fn(() => Promise.resolve()),
    });

    let result;
    await act(async () => {
      result = await hookApi.ensureIngredientIDsForNutrition();
    });

    expect(result).toBeTruthy();
    expect(result.matchingLog).toEqual(expect.arrayContaining([
      expect.objectContaining({ ingredient: '#recipe:linked123:Tomatensoße', status: 'recipe-link' }),
    ]));
    expect(setDoc).not.toHaveBeenCalled();
  });

  describe('Zuordnung im Dialog bestätigen (Tech-Check A17)', () => {
    const recipe = {
      id: 'r3',
      ingredients: [
        { type: 'ingredient', text: '1 Bund Bärlauch' },
        { type: 'ingredient', text: '2 EL Bärlauch' },
        '1 Prise Salz',
      ],
    };

    const oeffneDialog = async (weitere = {}) => {
      const persistIngredientIDs = jest.fn(() => Promise.resolve());
      const ingredientMatchFromModalRef = { current: false };
      await renderHookHarness({
        recipe,
        nutritionReferenceRows: [],
        reloadNutritionReferences: () => Promise.resolve([{ ingredientID: 'baerlauch' }]),
        currentUserId: 'u1',
        persistIngredientIDs,
        ingredientMatchFromModalRef,
        ...weitere,
      });
      await act(async () => {
        await hookApi.handleEnsureIngredientIDsForModal(recipe);
      });
      return { persistIngredientIDs, ingredientMatchFromModalRef };
    };
    const waehle = (index, auswahl) => act(async () => hookApi.waehleZuordnung(index, auswahl));
    const bestaetige = async () => {
      let ergebnis;
      await act(async () => {
        ergebnis = await hookApi.bestaetigeZuordnung();
      });
      return ergebnis;
    };

    test('nennt die fehlende Auswahl und speichert nichts', async () => {
      const { persistIngredientIDs } = await oeffneDialog();
      await waehle(0, INGREDIENT_MATCH_IGNORE_OPTION);

      expect(await bestaetige()).toBeNull();
      expect(hookApi.ingredientMatchDialog.fehler).toEqual({ schluessel: 'zuordnungFehlt' });
      expect(persistIngredientIDs).not.toHaveBeenCalled();
      expect(setDoc).not.toHaveBeenCalled();

      await waehle(1, INGREDIENT_MATCH_IGNORE_OPTION);
      expect(hookApi.ingredientMatchDialog.fehler).toBeNull();
    });

    test('legt dieselbe neue Zutat nur einmal an und gibt die neu geladenen Referenzen zurück', async () => {
      const { persistIngredientIDs, ingredientMatchFromModalRef } = await oeffneDialog();
      await waehle(0, INGREDIENT_MATCH_CREATE_NEW_OPTION);
      await waehle(1, INGREDIENT_MATCH_CREATE_NEW_OPTION);
      await waehle(2, INGREDIENT_MATCH_IGNORE_OPTION);
      const ergebnis = await bestaetige();

      expect(setDoc).toHaveBeenCalledTimes(1);
      expect(setDoc.mock.calls[0][1]).toEqual(expect.objectContaining({
        ingredientID: 'baerlauch',
        source: null,
        nutritionRelevant: true,
        updatedBy: 'u1',
      }));
      const ingredients = [
        { type: 'ingredient', text: '1 Bund Bärlauch', ingredientID: 'baerlauch' },
        { type: 'ingredient', text: '2 EL Bärlauch', ingredientID: 'baerlauch' },
        { type: 'ingredient', text: '1 Prise Salz', ingredientID: '', ignoreNutritionCalculation: true },
      ];
      expect(persistIngredientIDs).toHaveBeenCalledWith({ recipe, fieldName: 'ingredients', updatedIngredients: ingredients });
      expect(ergebnis).toEqual(expect.objectContaining({
        ingredients,
        referenzZeilen: [{ ingredientID: 'baerlauch' }],
        neuGeladen: true,
        ausNaehrwertDialog: true,
      }));
      expect(ergebnis.matchingLog).toEqual(expect.arrayContaining([
        expect.objectContaining({ ingredient: '1 Bund Bärlauch', status: 'created', createdReference: true }),
        { ingredient: '1 Prise Salz', status: 'ignored' },
      ]));
      expect(hookApi.ingredientMatchDialog).toBeNull();
      expect(ingredientMatchFromModalRef.current).toBe(false);
    });

    test('ergänzt die Referenzen um die neue Zutat, wenn das Neuladen scheitert', async () => {
      jest.spyOn(console, 'error').mockImplementation(() => {});
      await oeffneDialog({ reloadNutritionReferences: () => Promise.reject(new Error('offline')) });
      await waehle(0, INGREDIENT_MATCH_CREATE_NEW_OPTION);
      await waehle(1, INGREDIENT_MATCH_IGNORE_OPTION);
      await waehle(2, INGREDIENT_MATCH_IGNORE_OPTION);
      const ergebnis = await bestaetige();
      console.error.mockRestore();

      expect(ergebnis.neuGeladen).toBe(false);
      expect(ergebnis.referenzZeilen).toEqual([
        expect.objectContaining({ ingredientID: 'baerlauch', nutritionRelevant: true, source: '' }),
      ]);
    });
  });
});
