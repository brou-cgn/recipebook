import {
  calculateRecipeSortIndexBreakdown,
  createSeasonLookup,
  hasHauptsaisonIngredient,
  sortRecipesBySortIndex,
} from './recipeSortIndex';

// Tech-Check P32: Die Nachschlagetabelle muss genau wie der bisherige Weg rechnen. Verglichen wird auf
// Zufallsdaten mit allen Sonderfällen des Abgleichs (inaktive und doppelte Einträge, Groß/Klein und
// Leerzeichen in Namen, Zutaten ohne ID, Überschriften, nicht saisonrelevante Referenzen, leere Familien).

function zufall(seed) {
  let wert = seed;
  return () => {
    wert = (wert * 1664525 + 1013904223) % 4294967296;
    return wert / 4294967296;
  };
}

const FAMILIEN = ['Spargel', 'spargel ', ' Kürbis', 'Erdbeere', 'Bärlauch', 'Quitte', '', '  '];

function testdaten(seed) {
  const r = zufall(seed);
  const waehle = (liste) => liste[Math.floor(r() * liste.length)];
  const monate = () => Array.from({ length: Math.floor(r() * 4) }, () => 1 + Math.floor(r() * 12));

  const seasonMatrixEntries = Array.from({ length: 12 }, (_, i) => ({
    id: `e${i}`,
    name: waehle(FAMILIEN),
    isActive: r() < 0.8 ? true : waehle([false, undefined]),
    seasonScore: waehle([0, 40, 60, 100, undefined]),
    mainSeasonMonths: monate(),
    secondarySeasonMonths: monate(),
  }));
  const nutritionReferenceRows = Array.from({ length: 30 }, (_, i) => ({
    ingredientID: r() < 0.9 ? `ing${i}` : ` ing${i} `,
    seasonRelevant: r() < 0.7 ? true : waehle([false, 'true', undefined]),
    seasonalFamily: waehle([...FAMILIEN, 'SPARGEL', 'Unbekannt', undefined]),
  }));
  const recipes = Array.from({ length: 60 }, (_, i) => ({
    id: `r${i}`,
    title: waehle(['Auflauf', 'auflauf', 'Äpfel', 'Suppe', '', undefined]),
    ingredients: Array.from({ length: Math.floor(r() * 6) }, () => {
      const art = r();
      if (art < 0.15) return 'Salz';
      if (art < 0.25) return { type: 'heading', text: 'Teig' };
      if (art < 0.35) return { type: 'ingredient', text: 'Mehl' };
      return { type: 'ingredient', text: 'Zutat', ingredientID: `ing${Math.floor(r() * 34)}` };
    }),
  }));
  return { seasonMatrixEntries, nutritionReferenceRows, recipes };
}

describe('createSeasonLookup', () => {
  const NOW = new Date('2026-05-15T12:00:00Z').getTime();

  test.each([1, 2, 3, 4, 5, 6, 7, 8])('rechnet wie der bisherige Weg (Datensatz %i, alle Monate)', (seed) => {
    const { seasonMatrixEntries, nutritionReferenceRows, recipes } = testdaten(seed);
    for (let currentMonth = 1; currentMonth <= 12; currentMonth += 1) {
      const seasonLookup = createSeasonLookup({ seasonMatrixEntries, nutritionReferenceRows, currentMonth });
      recipes.forEach((recipe, i) => {
        const basis = { isFavorite: i % 3 === 0, lastCookDateMs: i % 4 ? NOW - i * 86400000 : null, recipe, currentMonth, nowMs: NOW };
        const bisher = calculateRecipeSortIndexBreakdown({ ...basis, seasonMatrixEntries, nutritionReferenceRows });
        const neu = calculateRecipeSortIndexBreakdown({ ...basis, seasonLookup });
        expect(neu).toEqual(bisher);
        expect(seasonLookup.hasHauptsaison(recipe))
          .toBe(hasHauptsaisonIngredient(recipe, seasonMatrixEntries, currentMonth, nutritionReferenceRows));
      });
    }
  });

  test('ohne Saisonmatrix oder Referenz kein Bonus und keine Hauptsaison', () => {
    const recipe = { ingredients: [{ type: 'ingredient', text: 'Spargel', ingredientID: 'ing1' }] };
    const ohneMatrix = createSeasonLookup({ nutritionReferenceRows: [{ ingredientID: 'ing1', seasonRelevant: true, seasonalFamily: 'Spargel' }] });
    expect(ohneMatrix.saisonBonusDetails(recipe)).toEqual({ saisonBonus: 0, saisonBonusIngredient: null });
    expect(ohneMatrix.hasHauptsaison(recipe)).toBe(false);
    const ohneReferenz = createSeasonLookup({ seasonMatrixEntries: [{ name: 'Spargel', mainSeasonMonths: [5], seasonScore: 100 }], currentMonth: 5 });
    expect(ohneReferenz.saisonBonusDetails(recipe)).toEqual({ saisonBonus: 0, saisonBonusIngredient: null });
    expect(ohneReferenz.hasHauptsaison(recipe)).toBe(false);
  });
});

describe('sortRecipesBySortIndex', () => {
  test('absteigend nach Index, bei Gleichstand nach Titel und ID wie localeCompare ohne Groß/Klein', () => {
    const { recipes } = testdaten(42);
    const index = (recipe) => Number(recipe.id.slice(1)) % 5;
    const erwartet = [...recipes].sort((a, b) => (
      index(b) - index(a)
      || (a.title || '').localeCompare(b.title || '', undefined, { sensitivity: 'base' })
      || (a.id || '').localeCompare(b.id || '', undefined, { sensitivity: 'base' })
    ));
    expect(sortRecipesBySortIndex(recipes, index)).toEqual(erwartet);
  });

  test('berechnet den Index je Rezept genau einmal', () => {
    const recipes = Array.from({ length: 50 }, (_, i) => ({ id: `r${i}`, title: `Rezept ${i % 7}` }));
    const index = jest.fn((recipe) => Number(recipe.id.slice(1)) % 3);
    sortRecipesBySortIndex(recipes, index);
    expect(index).toHaveBeenCalledTimes(50);
  });

  test('liefert für keine Liste eine leere Liste und ändert die Eingabe nicht', () => {
    expect(sortRecipesBySortIndex(undefined, () => 0)).toEqual([]);
    const recipes = [{ id: 'b', title: 'B' }, { id: 'a', title: 'A' }];
    sortRecipesBySortIndex(recipes, () => 0);
    expect(recipes.map((recipe) => recipe.id)).toEqual(['b', 'a']);
  });
});
