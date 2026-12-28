import { zuordnungenAusListen, speichereZutatenIds, speichereZutatenIdsFremd } from './zutatenIdsZuordnen';

const mockAufruf = jest.fn(() => Promise.resolve({ data: { geaendert: 1 } }));
const mockHttpsCallable = jest.fn(() => mockAufruf);

jest.mock('../firebase', () => ({ functions: {} }));
jest.mock('firebase/functions', () => ({
  httpsCallable: (...args) => mockHttpsCallable(...args),
}));

describe('zuordnungenAusListen (Tech-Check S43)', () => {
  const alt = [
    { type: 'heading', text: 'Basis' },
    { type: 'ingredient', text: '200 g Reis', menge: 200 },
    '2 Tomaten',
    { type: 'ingredient', text: 'Salz', ingredientID: 'salz' },
  ];

  test('meldet nur geänderte Zuordnungen, auch Ignorieren', () => {
    const neu = [
      alt[0],
      { ...alt[1], ingredientID: 'reis' },
      { type: 'ingredient', text: '2 Tomaten', ingredientID: 'tomate' },
      { type: 'ingredient', text: 'Salz', ingredientID: '', ignoreNutritionCalculation: true },
    ];
    expect(zuordnungenAusListen(alt, neu)).toEqual([
      { index: 1, text: '200 g Reis', ingredientID: 'reis' },
      { index: 2, text: '2 Tomaten', ingredientID: 'tomate' },
      { index: 3, text: 'Salz', ingredientID: '', ignoreNutritionCalculation: true },
    ]);
  });

  test('unveränderte Liste: keine Zuordnung', () => {
    expect(zuordnungenAusListen(alt, [...alt])).toEqual([]);
  });

  test('alles andere als eine Zuordnung: null', () => {
    expect(zuordnungenAusListen(alt, alt.slice(1))).toBeNull();
    expect(zuordnungenAusListen(alt, [alt[0], { ...alt[1], text: '300 g Reis', ingredientID: 'reis' }, alt[2], alt[3]])).toBeNull();
    expect(zuordnungenAusListen(alt, [alt[0], alt[1], alt[2], { type: 'ingredient', text: 'Salz' }])).toBeNull();
    expect(zuordnungenAusListen(alt, [{ type: 'heading', text: 'Andere' }, alt[1], alt[2], alt[3]])).toBeNull();
    expect(zuordnungenAusListen(undefined, alt)).toBeNull();
  });
});

describe('speichereZutatenIdsFremd', () => {
  beforeEach(() => {
    mockAufruf.mockReset().mockResolvedValue({ data: { geaendert: 1 } });
    mockHttpsCallable.mockReset().mockImplementation(() => mockAufruf);
  });

  test('ruft die Cloud Function nur mit den Zuordnungen auf', async () => {
    const recipe = { id: 'r1', ingredients: ['2 Tomaten', 'Salz'] };
    const neu = [{ type: 'ingredient', text: '2 Tomaten', ingredientID: 'tomate' }, 'Salz'];
    await expect(speichereZutatenIdsFremd(recipe, 'ingredients', neu)).resolves.toBe(1);
    expect(mockHttpsCallable).toHaveBeenCalledWith({}, 'ordneZutatenIdsZu');
    expect(mockAufruf).toHaveBeenCalledWith({
      recipeId: 'r1',
      feld: 'ingredients',
      zuordnungen: [{ index: 0, text: '2 Tomaten', ingredientID: 'tomate' }],
    });
  });

  test('ohne Änderung kein Aufruf, bei anderen Änderungen ein Fehler', async () => {
    const recipe = { id: 'r1', ingredients: ['Salz'] };
    await expect(speichereZutatenIdsFremd(recipe, 'ingredients', ['Salz'])).resolves.toBe(0);
    await expect(speichereZutatenIdsFremd(recipe, 'ingredients', ['Pfeffer'])).rejects.toThrow();
    expect(mockAufruf).not.toHaveBeenCalled();
  });
});

describe('speichereZutatenIds', () => {
  const neueListe = [{ type: 'ingredient', text: 'Salz', ingredientID: 'salz' }];
  const optionen = (currentUser, updateRecipe) => ({
    currentUser, recipe: { id: 'r1', authorId: 'autor', ingredients: ['Salz'] }, feld: 'ingredients', neueListe, updateRecipe,
  });

  beforeEach(() => {
    mockAufruf.mockResolvedValue({ data: { geaendert: 1 } });
    mockHttpsCallable.mockImplementation(() => mockAufruf);
  });

  test('wer das Rezept bearbeiten darf, schreibt die Liste direkt', async () => {
    const updateRecipe = jest.fn(() => Promise.resolve());
    await speichereZutatenIds(optionen({ id: 'autor', role: 'edit' }, updateRecipe));
    expect(updateRecipe).toHaveBeenCalledWith('r1', { ingredients: neueListe });
    expect(mockAufruf).not.toHaveBeenCalled();
  });

  test('Moderatoren gehen bei fremden Rezepten über die Cloud Function', async () => {
    const updateRecipe = jest.fn();
    await speichereZutatenIds(optionen({ id: 'mod', role: 'moderator' }, updateRecipe));
    expect(updateRecipe).not.toHaveBeenCalled();
    expect(mockAufruf).toHaveBeenCalledWith({
      recipeId: 'r1', feld: 'ingredients', zuordnungen: [{ index: 0, text: 'Salz', ingredientID: 'salz' }],
    });
  });
});
