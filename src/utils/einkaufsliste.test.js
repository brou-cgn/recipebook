import {
  sammleZutaten, rechneZeilen, zeilenJeZutat, zeileOhneID, schluesselJeZeile, fingerabdruckVon,
} from './einkaufsliste';
import { combineIngredientsWithSources, convertIngredientUnits } from './ingredientUtils';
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

  test('beiVerweis ohne Ergebnis: der Titel steht mit seiner Menge in der Liste', () => {
    expect(sammleZutaten(VERWEIS_INS_LEERE, { faktor: 2, beiVerweis: () => null })[0])
      .toEqual({ text: '2 Gelöschtes Rezept', ingredientID: null, rezeptFehlt: true });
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

describe('nicht gefundene Rezepte', () => {
  const FEHLT = { text: '4 Stück Bruschetta', ingredientID: null, rezeptFehlt: true };
  const zeile = { text: '4 Stück Bruschetta', ingredientIDs: [null], rezeptFehlt: true };

  test('stehen am Ende, unverändert und ohne Eintrag für die Umrechnungstabelle', () => {
    const { zeilen, missing } = rechneZeilen([FEHLT, { text: '1 kg Mehl', ingredientID: 'weizenmehl' }], DEFAULT_CONVERSION_TABLE);
    expect(zeilen).toEqual([{ text: '1000 g Mehl', ingredientIDs: ['weizenmehl'] }, zeile]);
    expect(missing).toEqual([]);
  });

  test('behalten ihre Kennzeichnung auch ohne Umrechnen', () => {
    expect(zeilenJeZutat([FEHLT])).toEqual([zeile]);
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
      expect(ergebnis.zeilen.map((z) => z.text)).toEqual(combineIngredientsWithSources(converted).map((z) => z.text));
      expect(ergebnis.missing).toEqual(missing);
    });
  });
});

test('zeilenJeZutat und zeileOhneID', () => {
  expect(zeilenJeZutat([{ text: 'Salz', ingredientID: 'salz' }, { text: 'Poolish', ingredientID: null }]))
    .toEqual([{ text: 'Salz', ingredientIDs: ['salz'] }, { text: 'Poolish', ingredientIDs: [null] }]);
  expect(zeileOhneID('Cola, 2 Kästen')).toEqual({ text: 'Cola, 2 Kästen', ingredientIDs: [null] });
});

describe('Schlüssel und Fingerabdruck', () => {
  const abdruck = (...texte) => fingerabdruckVon(schluesselJeZeile(texte.map((text) => ({ text }))));

  test('gleiche Zeilen bekommen verschiedene Schlüssel', () => {
    expect(schluesselJeZeile([{ text: 'Salz' }, { text: 'Butter' }, { text: 'Salz' }])).toEqual(['1|Salz', '1|Butter', '2|Salz']);
  });

  test('gleich bei anderer Reihenfolge, anders bei anderer Menge, Zeile oder Anzahl', () => {
    const original = abdruck('Salz', '50 g Butter');
    expect(abdruck('50 g Butter', 'Salz')).toBe(original);
    expect(original.length).toBeLessThanOrEqual(64);
    [['Salz', '60 g Butter'], ['Salz'], ['Salz', '50 g Butter', 'Salz'], ['Pfeffer', '50 g Butter'], []]
      .forEach((texte) => expect(abdruck(...texte)).not.toBe(original));
  });

  test('keine zwei gleichen Fingerabdrücke bei 20.000 ähnlichen Listen', () => {
    const alle = new Set(Array.from({ length: 20000 }, (_, i) => abdruck(`${i} g Butter`, 'Salz')));
    expect(alle.size).toBe(20000);
  });
});
