const test = require('node:test');
const assert = require('node:assert/strict');
const {
  freigabeIdsAus,
  zutatenVerlinken,
  freigegebeneRezepteVerlinken,
  MAX_FREIGABE_LINKS,
} = require('./shared/rezeptVerlinkung');

const LINK = 'https://broubook.web.app/share/1cf2634c-c0ee-4c53-95d1-e87020dc70dd';
const SHARE_ID = '1cf2634c-c0ee-4c53-95d1-e87020dc70dd';

const KINDERPUNSCH = [
  '500 ml Wasser',
  '3 Beutel Rooibostee Wildkirsche',
  '625 ml naturtrüber Apfelsaft',
  '100 ml Glühweinsirup',
  '1 Orange',
];

test('freigabeIdsAus: /share/ und /#share/, beide Domains, ohne Doppelte, fremde Domains nicht', () => {
  const texte = [
    `Rezept für den Glühweinsirup: ${LINK}\n\nNochmal: ${LINK}`,
    'Siehe https://broubook.firebaseapp.com/#share/abc-def-123 und https://example.com/share/fremd-123',
    undefined,
  ];
  assert.deepEqual(freigabeIdsAus(texte), [SHARE_ID, 'abc-def-123']);
});

test('freigabeIdsAus: höchstens MAX_FREIGABE_LINKS', () => {
  const texte = Array.from({length: 8}, (_, i) => `https://broubook.web.app/share/rezept-${i}`);
  assert.equal(freigabeIdsAus(texte).length, MAX_FREIGABE_LINKS);
});

test('zutatenVerlinken: Kinderpunsch verlinkt den Glühweinsirup, die Menge bleibt davor', () => {
  const {ingredients, verlinkt} = zutatenVerlinken(KINDERPUNSCH, [{id: 'sirup1', title: 'Glühweinsirup'}]);
  assert.deepEqual(ingredients, [
    '500 ml Wasser',
    '3 Beutel Rooibostee Wildkirsche',
    '625 ml naturtrüber Apfelsaft',
    '100 ml #recipe:sirup1:Glühweinsirup',
    '1 Orange',
  ]);
  assert.deepEqual(verlinkt, [{recipeId: 'sirup1', title: 'Glühweinsirup', zutat: '100 ml Glühweinsirup'}]);
});

test('zutatenVerlinken: Schreibweise und längere Titel', () => {
  const faelle = [
    // [Titel des verlinkten Rezepts, erwartete Zutat (null: bleibt Text)]
    ['Glühwein-Sirup', '100 ml #recipe:r:Glühwein-Sirup'],
    ['GLÜHWEINSIRUP', '100 ml #recipe:r:GLÜHWEINSIRUP'],
    ['Glühweinsirup mit Orange und Zimt', '100 ml #recipe:r:Glühweinsirup mit Orange und Zimt'],
    ['Orangen-Glühweinsirup', '100 ml #recipe:r:Orangen-Glühweinsirup'],
    ['Selbstgemachter Glühweinsirup nach Omas Rezept', null],
    ['Apfelkuchen', null],
  ];
  for (const [titel, erwartet] of faelle) {
    const {ingredients, verlinkt} = zutatenVerlinken(KINDERPUNSCH, [{id: 'r', title: titel}]);
    assert.equal(ingredients[3], erwartet || '100 ml Glühweinsirup', titel);
    assert.equal(verlinkt.length, erwartet ? 1 : 0, titel);
    assert.equal(ingredients[4], '1 Orange', titel);
  }
});

test('zutatenVerlinken: ein Wort, das nur ein kleiner Teil des Titels ist, verlinkt nicht', () => {
  const {ingredients} = zutatenVerlinken(['1 Orange', '2 EL Zucker'], [{id: 'r', title: 'Glühweinsirup mit Orange'}]);
  assert.deepEqual(ingredients, ['1 Orange', '2 EL Zucker']);
});

test('zutatenVerlinken: Wörter vor dem Namen bleiben Teil der Menge', () => {
  const {ingredients} = zutatenVerlinken(['100 ml selbstgemachter Glühweinsirup'], [{id: 'r', title: 'Glühweinsirup'}]);
  assert.deepEqual(ingredients, ['100 ml selbstgemachter #recipe:r:Glühweinsirup']);
});

test('zutatenVerlinken: Zusatz nach dem Namen verlinkt nicht (er ginge im Link verloren)', () => {
  const zutaten = ['100 ml Glühweinsirup (selbstgemacht)'];
  assert.deepEqual(zutatenVerlinken(zutaten, [{id: 'r', title: 'Glühweinsirup'}]).ingredients, zutaten);
});

test('zutatenVerlinken: Freigabe-Link in der Zutat selbst fällt weg', () => {
  const {ingredients} = zutatenVerlinken([`100 ml Glühweinsirup ${LINK}`], [{id: 'r', title: 'Glühweinsirup'}]);
  assert.deepEqual(ingredients, ['100 ml #recipe:r:Glühweinsirup']);
});

test('zutatenVerlinken: Objekt-Form mit Überschriften bleibt erhalten, Überschrift und Links unberührt', () => {
  const zutaten = [
    {type: 'heading', text: 'Glühweinsirup'},
    {type: 'ingredient', text: '1 Teil #recipe:alt:Glühweinsirup'},
    {type: 'ingredient', text: '100 ml Glühweinsirup'},
  ];
  const {ingredients} = zutatenVerlinken(zutaten, [{id: 'r', title: 'Glühweinsirup'}]);
  assert.deepEqual(ingredients, [
    {type: 'heading', text: 'Glühweinsirup'},
    {type: 'ingredient', text: '1 Teil #recipe:alt:Glühweinsirup'},
    {type: 'ingredient', text: '100 ml #recipe:r:Glühweinsirup'},
  ]);
});

test('zutatenVerlinken: je Rezept eine Zutat, die beste; Eingabe bleibt unverändert', () => {
  const zutaten = ['50 g Sirup', '100 ml Glühweinsirup', '20 ml Glühweinsirup'];
  const {ingredients} = zutatenVerlinken(zutaten, [{id: 'r', title: 'Glühweinsirup'}]);
  assert.deepEqual(ingredients, ['50 g Sirup', '100 ml #recipe:r:Glühweinsirup', '20 ml Glühweinsirup']);
  assert.equal(zutaten[1], '100 ml Glühweinsirup');
});

test('zutatenVerlinken: mehrere Rezepte, eine Zutat je Rezept', () => {
  const {ingredients, verlinkt} = zutatenVerlinken(
      ['200 g Mürbeteig', '300 g Vanillecreme', '200 g Beeren'],
      [{id: 'a', title: 'Mürbeteig'}, {id: 'b', title: 'Vanillecreme'}],
  );
  assert.deepEqual(ingredients, ['200 g #recipe:a:Mürbeteig', '300 g #recipe:b:Vanillecreme', '200 g Beeren']);
  assert.deepEqual(verlinkt.map((v) => v.recipeId), ['a', 'b']);
});

function fakeDb(rezepteNachShareId) {
  const abfragen = [];
  return {
    abfragen,
    collection: (name) => ({
      where: (feld, op, wert) => ({
        limit: (n) => ({
          get: async () => {
            abfragen.push({name, feld, op, wert, n});
            const rezept = rezepteNachShareId[wert];
            return rezept ?
              {empty: false, docs: [{id: rezept.id, data: () => ({title: rezept.title, shareId: wert})}]} :
              {empty: true, docs: []};
          },
        }),
      }),
    }),
  };
}

test('freigegebeneRezepteVerlinken: Link in den Notizen wird über shareId aufgelöst (mit limit)', async () => {
  const db = fakeDb({[SHARE_ID]: {id: 'sirup1', title: 'Glühweinsirup'}});
  const {ingredients, verlinkt} = await freigegebeneRezepteVerlinken(db, {
    ingredients: KINDERPUNSCH,
    notizen: `Rezept für den Glühweinsirup: ${LINK}`,
  });
  assert.equal(ingredients[3], '100 ml #recipe:sirup1:Glühweinsirup');
  assert.equal(verlinkt.length, 1);
  assert.deepEqual(db.abfragen, [{name: 'recipes', feld: 'shareId', op: '==', wert: SHARE_ID, n: 1}]);
});

test('freigegebeneRezepteVerlinken: ohne Link keine Abfrage, unbekannter Link ändert nichts', async () => {
  let db = fakeDb({});
  let ergebnis = await freigegebeneRezepteVerlinken(db, {ingredients: KINDERPUNSCH, notizen: 'Ohne Link'});
  assert.deepEqual(ergebnis.ingredients, KINDERPUNSCH);
  assert.equal(db.abfragen.length, 0);

  db = fakeDb({});
  ergebnis = await freigegebeneRezepteVerlinken(db, {ingredients: KINDERPUNSCH, notizen: LINK});
  assert.deepEqual(ergebnis.ingredients, KINDERPUNSCH);
  assert.deepEqual(ergebnis.verlinkt, []);
});
