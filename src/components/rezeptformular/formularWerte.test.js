import { rezeptAus, werteAus } from './formularWerte';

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
