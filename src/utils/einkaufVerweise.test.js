import { verlinkteRezepte, portionenMitVerlinkten, alsEigeneAuswahl, sammleMitVerlinkten } from './einkaufVerweise';
import { leadingQuantity, quantityInMl } from './ingredientUtils';

const zutat = (text, mehr) => ({ type: 'ingredient', text, ...mehr });
const TEIG = { id: 'teig', title: 'Pizzateig', portionen: 8, ingredients: [zutat('800 g Mehl', { ingredientID: 'weizenmehl' })] };
const SAUCE = { id: 'sauce', title: 'Pizzasauce', portionen: 15, ingredients: [zutat('450 g Tomaten')] };
const MARGHERITA = {
  id: 'margherita', portionen: 1,
  ingredients: [{ type: 'heading', text: 'Teig #recipe:kopf:Kopf' }, zutat('1 Teil #recipe:teig:Pizzateig'), '3 Esslöffel #recipe:sauce:Pizzasauce', zutat('125 g Mozzarella')],
};
const SALAME = { id: 'salame', portionen: 2, ingredients: [zutat('1,5 Teile #recipe:teig:Pizzateig'), zutat('Salami')] };
const ALLE = [TEIG, SAUCE, MARGHERITA, SALAME];
const PIZZEN = [MARGHERITA, SALAME];
const texte = (rezepte, portionen, optionen, alle = ALLE) => sammleMitVerlinkten(rezepte, alle, portionen, optionen).map((z) => z.text);

test('leadingQuantity liest Zahl, Komma, Bruch und gemischte Zahl', () => {
  expect(['1 Teil', '1,5 Teelöffel', '1/2', '1 1/2 Teile', 'etwas', '', null].map(leadingQuantity))
    .toEqual([1, 1.5, 0.5, 1.5, null, null, null]);
});

test('quantityInMl liest Volumen, auch Löffel, und sonst nichts', () => {
  expect(['100 ml', '2 Teelöffel', '1,5 TL', '3 Esslöffel', '1/2 EL', '4 cl', '0,1 l'].map(quantityInMl))
    .toEqual([100, 10, 7.5, 45, 7.5, 40, 100]);
  expect(['4 Teile', '2', '200 g', 'Teelöffel', '', null].map(quantityInMl)).toEqual([null, null, null, null, null, null]);
});

describe('verlinkteRezepte', () => {
  test('jedes einmal, Überschriften und unbekannte Ziele nicht', () => {
    expect(verlinkteRezepte(PIZZEN, ALLE)).toEqual([TEIG, SAUCE]);
    expect(verlinkteRezepte(PIZZEN, [SAUCE])).toEqual([SAUCE]);
  });

  test('ein Leerzeichen in der ID findet das Rezept trotzdem', () => {
    expect(verlinkteRezepte([{ id: 'a', ingredients: ['1 mal #recipe:te ig:Pizzateig'] }], ALLE)).toEqual([TEIG]);
  });

  test('nurEingerechnete lässt abgewählte Verweise weg', () => {
    const drink = { id: 'd', ingredients: [zutat('1 #recipe:teig:Pizzateig', { includedInCalculation: false })] };
    expect(verlinkteRezepte([drink], ALLE)).toEqual([TEIG]);
    expect(verlinkteRezepte([drink], ALLE, { nurEingerechnete: true })).toEqual([]);
  });
});

describe('portionenMitVerlinkten', () => {
  test('zählt den Bedarf aller Rezepte zusammen und rechnet ihn auf die Portionen um', () => {
    expect(portionenMitVerlinkten(PIZZEN, ALLE)).toEqual({ margherita: 1, salame: 2, 'verlinkt:teig': 2.5, 'verlinkt:sauce': 3 });
    expect(portionenMitVerlinkten(PIZZEN, ALLE, { margherita: 4 }))
      .toEqual({ margherita: 4, salame: 2, 'verlinkt:teig': 5.5, 'verlinkt:sauce': 12 });
  });

  test('ein Rezept auf 0 braucht auch nichts Verlinktes', () => {
    expect(portionenMitVerlinkten([MARGHERITA], ALLE, { margherita: 0 }))
      .toEqual({ margherita: 0, 'verlinkt:teig': 0, 'verlinkt:sauce': 0 });
  });

  test('eine eigene Auswahl geht vor dem Bedarf, auch 0', () => {
    expect(portionenMitVerlinkten([MARGHERITA], ALLE, { margherita: 4, 'verlinkt:teig': 0 }))
      .toEqual({ margherita: 4, 'verlinkt:teig': 0, 'verlinkt:sauce': 12 });
  });
});

describe('Löffel im Verweis', () => {
  const SIRUP = {
    id: 'sirup', title: 'Glühweinsirup', portionen: 100, portionUnitId: 'ml',
    ingredients: [zutat('200 ml Wasser'), zutat('2 Zimtstangen'), zutat('8 Gewürznelken')],
  };
  const drink = (menge, portionen = 1) => ({ id: 'drink', portionen, ingredients: [zutat(`${menge}#recipe:sirup:Glühweinsirup`)] });
  const sirupFuer = (menge, gewaehlt, ziel = SIRUP) => (
    portionenMitVerlinkten([drink(menge)], [ziel], gewaehlt)['verlinkt:sirup']
  );

  test('zählen in ml, wenn das verlinkte Rezept in ml angelegt ist', () => {
    expect(['2 Teelöffel ', '1,5 Teelöffel ', '2 TL ', '3 Esslöffel ', '100 ml '].map((menge) => sirupFuer(menge)))
      .toEqual([10, 7.5, 10, 45, 100]);
  });

  test('20 Gläser mit je 2 Teelöffeln brauchen 200 ml, also zweimal das Sirup-Rezept', () => {
    const portionen = portionenMitVerlinkten([drink('2 Teelöffel ')], [SIRUP], { drink: 20 });
    expect(portionen['verlinkt:sirup']).toBe(200);
    expect(texte([drink('2 Teelöffel ')], portionen, undefined, [SIRUP])).toEqual(['4 Zimtstangen', '16 Gewürznelken']);
  });

  test('keine Volumenangabe oder keine Menge: weiter die Zahl bzw. 1', () => {
    expect([sirupFuer('4 Teile '), sirupFuer('')]).toEqual([4, 1]);
  });

  test('ist das verlinkte Rezept in Portionen oder ohne Einheit angelegt, zählt weiter die Zahl', () => {
    for (const portionUnitId of ['portion', 'teil', undefined]) {
      expect(sirupFuer('3 Esslöffel ', {}, { ...SIRUP, portionen: 15, portionUnitId })).toBe(3);
    }
  });
});

test('alsEigeneAuswahl: was nur dem Bedarf folgt, bleibt beweglich', () => {
  const gemerkt = { margherita: 4, 'verlinkt:teig': 5, 'verlinkt:sauce': 12 };
  const auswahl = alsEigeneAuswahl([MARGHERITA], ALLE, gemerkt);
  expect(auswahl).toEqual({ margherita: 4, 'verlinkt:teig': 5 });
  expect(portionenMitVerlinkten([MARGHERITA], ALLE, auswahl)).toEqual(gemerkt);
});

describe('sammleMitVerlinkten', () => {
  test('eigene Zutaten, dann jedes verlinkte Rezept einmal in der gebrauchten Menge', () => {
    expect(texte(PIZZEN, portionenMitVerlinkten(PIZZEN, ALLE))).toEqual(['125 g Mozzarella', 'Salami', '250 g Mehl', '90 g Tomaten']);
    expect(sammleMitVerlinkten(PIZZEN, ALLE, portionenMitVerlinkten(PIZZEN, ALLE))[2].ingredientID).toBe('weizenmehl');
  });

  test('0 lässt ein Rezept weg, auch ein verlinktes', () => {
    expect(texte([MARGHERITA], portionenMitVerlinkten([MARGHERITA], ALLE, { 'verlinkt:teig': 0 })))
      .toEqual(['125 g Mozzarella', '90 g Tomaten']);
    expect(texte([MARGHERITA], portionenMitVerlinkten([MARGHERITA], ALLE, { margherita: 0 }))).toEqual([]);
  });

  test('ein Rezept, das es nicht gibt, wird eine eigene Zeile', () => {
    const portionen = portionenMitVerlinkten([MARGHERITA], [SAUCE], { margherita: 4 });
    expect(portionen).toEqual({ margherita: 4, 'verlinkt:sauce': 12 });
    expect(sammleMitVerlinkten([MARGHERITA], [SAUCE], portionen)).toContainEqual({ text: '4 Teil Pizzateig', ingredientID: null, rezeptFehlt: true });
  });
});
