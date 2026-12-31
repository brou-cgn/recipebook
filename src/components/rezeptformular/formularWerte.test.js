import { darfEigenstaendig, rezeptAus, werteAus } from './formularWerte';

const REFERENZEN = [
  { ingredientID: 'mehl', synonyms: ['Weizenmehl'] },
  { ingredientID: 'zucker', synonyms: [] },
  { ingredientID: 'tomate', synonyms: ['Tomaten'] },
  { ingredientID: 'tomate_getrocknet', synonyms: [] },
];
const GESPEICHERT = {
  id: 'kuchen',
  title: 'Kuchen',
  ingredients: [
    { type: 'ingredient', text: '200 g Mehl', ingredientID: 'mehl' },
    { type: 'ingredient', text: '1 getrocknete Tomate', ingredientID: 'tomate_getrocknet' }, // von Hand zugeordnet
    { type: 'ingredient', text: '100 ml Wasser', ingredientID: '', ignoreNutritionCalculation: true },
  ],
  steps: ['Backen'],
};

/** Zutaten nach dem Speichern, wenn die Zeilen im Formular jetzt so heißen */
const speichere = (...texte) => {
  const werte = werteAus(GESPEICHERT, {});
  const ingredients = werte.ingredients.map((zeile, i) => ({ ...zeile, text: texte[i] }));
  return rezeptAus({ ...werte, ingredients }, { recipe: GESPEICHERT, referenzen: REFERENZEN, listeId: '' }).ingredients;
};

describe('Zuordnung der Zutaten zur Nährwertreferenz', () => {
  test('eine andere Menge lässt sie stehen, auch die von Hand', () => {
    expect(speichere('250 g Mehl', '3 getrocknete Tomaten', '150 ml Wasser')).toEqual([
      { type: 'ingredient', text: '250 g Mehl', ingredientID: 'mehl' },
      { type: 'ingredient', text: '3 getrocknete Tomaten', ingredientID: 'tomate_getrocknet' },
      { type: 'ingredient', text: '150 ml Wasser', ingredientID: '', ignoreNutritionCalculation: true },
    ]);
  });

  test('eine andere Zutat in derselben Zeile bekommt ihre eigene, oder keine', () => {
    expect(speichere('200 g Zucker', '75 g Tomaten', '100 ml Reisessig')).toEqual([
      { type: 'ingredient', text: '200 g Zucker', ingredientID: 'zucker' },
      { type: 'ingredient', text: '75 g Tomaten', ingredientID: 'tomate' },
      { type: 'ingredient', text: '100 ml Reisessig' },
    ]);
  });
});

describe('Eigene Version oder Rezept für sich', () => {
  const ich = { id: 'u1' };
  const aus = (recipe, umgebung) => rezeptAus(werteAus(recipe, { neueVersion: true, userId: 'u1' }), {
    recipe, neueVersion: true, currentUser: ich, referenzen: REFERENZEN, listeId: '', ...umgebung,
  });

  test('eine Version hängt am Rezept, aus dem sie entsteht', () => {
    const version = aus(GESPEICHERT);
    expect(version).toMatchObject({ parentRecipeId: 'kuchen', versionCreatedFrom: 'Kuchen', authorId: 'u1' });
    expect(version).not.toHaveProperty('id');
  });

  test('ein Rezept für sich hängt an keinem, auch wenn die Vorlage selbst eine Version war', () => {
    const rezept = aus({ ...GESPEICHERT, id: 'kuchen-2', parentRecipeId: 'kuchen' }, { eigenstaendig: true });
    expect(rezept).toMatchObject({ parentRecipeId: null, versionCreatedFrom: null, authorId: 'u1', title: 'Kuchen' });
    expect(rezept).not.toHaveProperty('id');
    expect(rezept.createdAt).toEqual(expect.any(String));
  });

  test('zur Wahl steht das nur am eigenen Rezept', () => {
    expect(darfEigenstaendig({ authorId: 'u1' }, ich)).toBe(true);
    expect(darfEigenstaendig({ authorId: 'u2' }, ich)).toBe(false);
    expect(darfEigenstaendig({ authorId: 'u1' }, null)).toBe(false);
    expect(darfEigenstaendig({}, {})).toBe(false);
  });
});
