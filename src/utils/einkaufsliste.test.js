import { sammleZutaten, rechneZeilen, zeilenJeZutat, zeileOhneID } from './einkaufsliste';
import { combineIngredients, convertIngredientUnits } from './ingredientUtils';
import { DEFAULT_CONVERSION_TABLE } from './customLists';
import { TESTMENUE, GRUNDTEIG, SONDERFAELLE, VERWEIS_INS_LEERE } from './__fixtures__/einkaufRezepte';

const ALLE = [...TESTMENUE, GRUNDTEIG, SONDERFAELLE, VERWEIS_INS_LEERE];

describe('sammleZutaten', () => {
  test('nimmt die ingredientID mit und lässt Überschriften, Wasser und Verweise weg', () => {
    expect(sammleZutaten(GRUNDTEIG)).toEqual([
      { text: '500 g Mehl', ingredientID: 'weizenmehl' },
      { text: '10 g Salz', ingredientID: 'salz' },
      { text: '1 Würfel Hefe', ingredientID: 'hefe' },
    ]);
  });

  test('skaliert mit dem Faktor, die ID bleibt', () => {
    expect(sammleZutaten(GRUNDTEIG, { faktor: 2 })[0]).toEqual({ text: '1000 g Mehl', ingredientID: 'weizenmehl' });
  });

  test('Zutaten als reiner Text oder ohne ID bekommen null', () => {
    expect(sammleZutaten({ ingredients: ['100 g Mehl', { type: 'ingredient', text: 'Poolish' }, { type: 'ingredient', text: 'Salz', ingredientID: '' }] }))
      .toEqual([
        { text: '100 g Mehl', ingredientID: null },
        { text: 'Poolish', ingredientID: null },
        { text: 'Salz', ingredientID: null },
      ]);
  });

  test('beiVerweis setzt seine Zutaten an die Stelle des Verweises', () => {
    const texte = sammleZutaten(VERWEIS_INS_LEERE, {
      beiVerweis: (link) => [{ text: `aus ${link.recipeId}`, ingredientID: 'x' }],
    }).map((z) => z.text);
    expect(texte).toEqual(['aus geloescht', '3 Tomaten', '1 Tomate']);
  });

  test('nurEingerechnete lässt abgewählte Zutaten weg', () => {
    const texte = (optionen) => sammleZutaten(SONDERFAELLE, optionen).map((z) => z.text);
    expect(texte()).toContain('1 Dose Tomaten');
    expect(texte({ nurEingerechnete: true })).not.toContain('1 Dose Tomaten');
  });

  test('Rezept ohne Zutaten', () => {
    expect(sammleZutaten({})).toEqual([]);
  });
});

describe('rechneZeilen', () => {
  test('eine Zeile kennt die IDs aller Zutaten, aus denen sie entstanden ist', () => {
    const { zeilen } = rechneZeilen([
      { text: '1 EL Zucker', ingredientID: 'zucker' },
      { text: '1 Zwiebel', ingredientID: 'zwiebel' },
      { text: '80 g Zucker', ingredientID: 'rohrzucker' },
      { text: '2 Zwiebeln', ingredientID: 'zwiebel' },
      { text: '10 g Zucker', ingredientID: null },
    ], DEFAULT_CONVERSION_TABLE);
    expect(zeilen).toEqual([
      { text: '102 g Zucker', ingredientIDs: ['zucker', 'rohrzucker', null] },
      { text: '3 Zwiebeln', ingredientIDs: ['zwiebel'] },
    ]);
  });

  test('gleiche ID, anderer Name oder andere Einheit: bleibt getrennt', () => {
    const { zeilen } = rechneZeilen([
      { text: 'Salz', ingredientID: 'salz' },
      { text: '1 TL Salz', ingredientID: 'salz' },
      { text: 'Fleur de Sel', ingredientID: 'salz' },
    ], DEFAULT_CONVERSION_TABLE);
    expect(zeilen.map((z) => z.text)).toEqual(['Salz', '6 g Salz', 'Fleur de Sel']);
  });

  test.each(ALLE.map((r) => [r.title, r]))('%s: Text, Reihenfolge und fehlende Umrechnungen wie ohne IDs', (_, rezept) => {
    [0.5, 1, 1.5, 3].forEach((faktor) => {
      const zutaten = sammleZutaten(rezept, { faktor });
      const { converted, missing } = convertIngredientUnits(zutaten.map((z) => z.text), DEFAULT_CONVERSION_TABLE);
      const ergebnis = rechneZeilen(zutaten, DEFAULT_CONVERSION_TABLE);
      expect(ergebnis.zeilen.map((z) => z.text)).toEqual(combineIngredients(converted));
      expect(ergebnis.missing).toEqual(missing);
    });
  });
});

test('zeilenJeZutat und zeileOhneID', () => {
  expect(zeilenJeZutat([{ text: 'Salz', ingredientID: 'salz' }, { text: 'Poolish', ingredientID: null }]))
    .toEqual([{ text: 'Salz', ingredientIDs: ['salz'] }, { text: 'Poolish', ingredientIDs: [null] }]);
  expect(zeileOhneID('Cola, 2 Kästen')).toEqual({ text: 'Cola, 2 Kästen', ingredientIDs: [null] });
});
