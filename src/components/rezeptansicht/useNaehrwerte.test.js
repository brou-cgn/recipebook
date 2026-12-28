import { act, renderHook } from '@testing-library/react';
import { useIngredientIDMatching } from '../../hooks/useIngredientIDMatching';
import { aktuellerHinweis, schliesseHinweis } from '../../utils/hinweis';
import { berechneNaehrwerte } from '../../utils/nutritionCalculation';
import { updateRecipe } from '../../utils/recipeFirestore';
import { speichereZutatenIds } from '../../utils/zutatenIdsZuordnen';
import useNaehrwerte from './useNaehrwerte';

let mockReferenzen;
jest.mock('../../firebase', () => ({ db: {}, functions: {} }));
jest.mock('../../contexts/NutritionReferenceContext', () => ({ useNutritionReference: () => mockReferenzen }));
jest.mock('../../hooks/useIngredientIDMatching', () => ({ useIngredientIDMatching: jest.fn() }));
jest.mock('../../utils/nutritionCalculation', () => ({ berechneNaehrwerte: jest.fn() }));
jest.mock('../../utils/recipeFirestore', () => ({ updateRecipe: jest.fn() }));
jest.mock('../../utils/zutatenIdsZuordnen', () => ({ speichereZutatenIds: jest.fn() }));

const wasser = { type: 'ingredient', text: '1 l Wasser', ingredientID: 'wasser' };
const suppe = { id: 'suppe', authorId: 'anna', portionen: 4, ingredients: [wasser] };
const aendere = jest.fn();
const ensureIngredientIDsForNutrition = jest.fn();
const bestaetigeZuordnung = jest.fn();

function starte({ recipe, currentUser = { id: 'anna' } } = {}) {
  const { result } = renderHook(() => useNaehrwerte({
    stand: { recipe: { ...suppe, ...recipe }, aendere }, allRecipes: [], currentUser, einheiten: [],
  }));
  return { naehrwerte: () => result.current, tue: (was) => act(async () => { await was(result.current); }) };
}

beforeEach(() => {
  mockReferenzen = { rows: [{ ingredientID: 'wasser' }], loading: false, reload: jest.fn().mockResolvedValue([]) };
  useIngredientIDMatching.mockReturnValue({ ensureIngredientIDsForNutrition, bestaetigeZuordnung });
  berechneNaehrwerte.mockResolvedValue({ status: 'fertig', naehrwerte: { kalorien: 400 }, referenzGeaendert: false });
});
afterEach(() => act(() => schliesseHinweis()));

describe('veraltet', () => {
  const berechnetAm = Date.UTC(2026, 11, 1);
  const geaendert = (recalcDate) => ({ ...mockReferenzen, rows: [{ ingredientID: 'wasser', recalc: true, recalcDate }] });
  const berechnet = { naehrwerte: { kalorien: 400, calcCompletedAt: berechnetAm } };

  test.each([
    ['seitdem ist eine Referenz geändert', () => geaendert({ toMillis: () => berechnetAm + 1 }), berechnet, true],
    ['die Referenz ist älter als die Berechnung', () => geaendert(new Date(berechnetAm - 1)), berechnet, false],
    ['wann sie geändert ist, steht nicht da', () => geaendert(null), berechnet, true],
    ['die Zutat steht nicht im Rezept', () => geaendert(null), { ...berechnet, ingredients: [{ ...wasser, ingredientID: 'milch' }] }, false],
    ['noch gar nicht berechnet', () => geaendert(null), {}, false],
  ])('%s: %s', (_name, referenzen, recipe, erwartet) => {
    mockReferenzen = referenzen();
    expect(starte({ recipe }).naehrwerte().veraltet).toBe(erwartet);
  });
});

describe('Tipp auf den Knopf', () => {
  test('zeigt vorhandene Werte', async () => {
    const { naehrwerte, tue } = starte({ recipe: { naehrwerte: { kalorien: 400 } } });
    await tue((n) => n.tippe());
    expect(naehrwerte().offen).toBe(true);
    expect(ensureIngredientIDsForNutrition).not.toHaveBeenCalled();
    await tue((n) => n.schliesse());
    expect(naehrwerte().offen).toBe(false);
  });

  test('berechnet fehlende, erst nach dem Zuordnen der Zutaten', async () => {
    ensureIngredientIDsForNutrition.mockResolvedValue({ updatedIngredients: [wasser], matchingLog: [] });
    const { tue } = starte();
    await tue((n) => n.tippe());
    expect(berechneNaehrwerte).toHaveBeenCalledWith(expect.objectContaining({ zutaten: [wasser], nutritionReferenceRows: mockReferenzen.rows }));
    expect(updateRecipe).toHaveBeenCalledWith('suppe', { naehrwerte: expect.objectContaining({ kalorien: 400 }) });
    expect(aendere).toHaveBeenCalledWith('suppe', { naehrwerte: expect.objectContaining({ kalorien: 400 }) });
  });

  test('wartet auf die Zuordnung im Dialog, und während schon gerechnet wird, tut er nichts', async () => {
    ensureIngredientIDsForNutrition.mockResolvedValue(null);
    await starte().tue((n) => n.tippe());
    await starte({ recipe: { naehrwerte: { calcPending: true } } }).tue((n) => n.tippe());
    expect(ensureIngredientIDsForNutrition).toHaveBeenCalledTimes(1);
    expect(berechneNaehrwerte).not.toHaveBeenCalled();
  });

  test('ohne geladene Referenzen sagt ein Hinweis, warum nichts passiert', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    mockReferenzen = { rows: [], loading: true };
    await starte().tue((n) => n.tippe());
    const laedt = aktuellerHinweis().text;
    mockReferenzen = { rows: [], loading: false };
    await starte().tue((n) => n.tippe());
    expect(aktuellerHinweis().text).not.toBe(laedt);
    expect(ensureIngredientIDsForNutrition).not.toHaveBeenCalled();
  });
});

test('nach dem Zuordnen rechnet der offene Dialog selbst, sonst die Ansicht', async () => {
  const fertig = { ingredients: [wasser], matchingLog: [], referenzZeilen: [{ ingredientID: 'neu' }], neuGeladen: true, ausNaehrwertDialog: true };
  bestaetigeZuordnung.mockResolvedValue(fertig);
  const { naehrwerte, tue } = starte({ recipe: { naehrwerte: { kalorien: 400 } } });
  await tue((n) => n.tippe());
  await tue((n) => n.bestaetigeZuordnung());
  expect(naehrwerte().rechneNeu).toBe(1);
  expect(berechneNaehrwerte).not.toHaveBeenCalled();
  await tue((n) => n.schliesse());
  await tue((n) => n.bestaetigeZuordnung());
  expect(naehrwerte().rechneNeu).toBe(1);
  expect(berechneNaehrwerte).toHaveBeenCalledWith(expect.objectContaining({ nutritionReferenceRows: fertig.referenzZeilen }));
});

describe('zugeordnete Zutaten', () => {
  const neue = [{ ...wasser, ingredientID: 'mineralwasser' }];
  const ordneZu = async (currentUser) => {
    starte({ currentUser });
    const { persistIngredientIDs } = useIngredientIDMatching.mock.calls[0][0];
    await act(async () => { await persistIngredientIDs({ recipe: suppe, fieldName: 'ingredients', updatedIngredients: neue }); });
  };

  test('speichert, wer es darf; für andere gelten sie nur in dieser Ansicht', async () => {
    await ordneZu({ id: 'ben', role: 'edit' });
    expect(speichereZutatenIds).not.toHaveBeenCalled();
    expect(aendere).toHaveBeenCalledWith('suppe', { ingredients: neue });
  });

  test('lassen sie sich nicht speichern, ändert sich auch die Ansicht nicht', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    speichereZutatenIds.mockRejectedValue(new Error('offline'));
    await ordneZu({ id: 'anna', role: 'edit' });
    expect(speichereZutatenIds).toHaveBeenCalledWith(expect.objectContaining({ recipe: suppe, feld: 'ingredients', neueListe: neue }));
    expect(aendere).not.toHaveBeenCalled();
  });
});
