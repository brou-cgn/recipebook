// Zuordnung der ingredientIDs an fremden Rezepten (Tech-Check S43): nur ingredientID und
// ignoreNutritionCalculation je Zutat, Rolle, Index, Text und Referenz serverseitig geprüft.

const test = require('node:test');
const assert = require('node:assert/strict');
const {pruefeAnfrage, wendeZuordnungenAn, ordneZutatenIdsZu, ZuordnungsFehler} = require('./zutatenIdsZuordnen');

const FieldValue = {serverTimestamp: () => 'ZEIT'};

/** Kleine Firestore-Attrappe: Dokumente nach Pfad, Abfrage nur auf ingredientID. */
function fakeDb(docs) {
  const updates = [];
  const snap = (path) => ({exists: path in docs, data: () => docs[path]});
  const sammlung = (name) => ({
    doc: (id) => ({path: `${name}/${id}`, get: async () => snap(`${name}/${id}`)}),
    where: (feld, _op, wert) => ({
      limit: () => ({
        get: async () => {
          const treffer = Object.keys(docs)
              .filter((p) => p.startsWith(`${name}/`) && docs[p][feld] === wert);
          return {empty: treffer.length === 0};
        },
      }),
    }),
  });
  return {
    updates,
    doc: (path) => ({path, get: async () => snap(path)}),
    collection: sammlung,
    runTransaction: async (fn) => fn({
      get: async (ref) => snap(ref.path),
      update: (ref, daten) => updates.push({path: ref.path, daten}),
    }),
  };
}

function basisDocs() {
  return {
    'users/mod': {role: 'moderator'},
    'users/ed': {role: 'edit'},
    'users/autor': {role: 'edit'},
    'users/adm': {role: 'admin'},
    'users/kom': {role: 'comment'},
    'nutritionReferences/reis': {ingredientID: 'reis'},
    'nutritionReferences/alt-dok': {ingredientID: 'tomate'},
    'recipes/r1': {
      title: 'Risotto',
      authorId: 'autor',
      ingredients: [
        {type: 'heading', text: 'Basis'},
        {type: 'ingredient', text: '200 g Reis', menge: 200, ignoreNutritionCalculation: true},
        '2 Tomaten',
        {type: 'ingredient', text: 'Salz', ingredientID: 'salz'},
      ],
    },
  };
}

const fehlerCode = (code) => (err) => err instanceof ZuordnungsFehler && err.code === code;

test('Moderator ordnet an einem fremden Rezept zu, nur ingredientID und ignoreNutritionCalculation ändern sich', async () => {
  const db = fakeDb(basisDocs());
  const ergebnis = await ordneZutatenIdsZu({db, FieldValue, uid: 'mod', data: {
    recipeId: 'r1',
    feld: 'ingredients',
    zuordnungen: [
      {index: 1, text: '200 g Reis', ingredientID: 'reis'},
      {index: 2, text: '2 Tomaten', ingredientID: 'tomate'},
      {index: 3, text: 'Salz', ingredientID: '', ignoreNutritionCalculation: true},
    ],
  }});
  assert.deepEqual(ergebnis, {geaendert: 3});
  assert.equal(db.updates.length, 1);
  const {path, daten} = db.updates[0];
  assert.equal(path, 'recipes/r1');
  assert.deepEqual(Object.keys(daten).sort(), ['ingredients', 'updatedAt']);
  assert.deepEqual(daten.ingredients, [
    {type: 'heading', text: 'Basis'},
    {type: 'ingredient', text: '200 g Reis', menge: 200, ingredientID: 'reis'},
    {type: 'ingredient', text: '2 Tomaten', ingredientID: 'tomate'},
    {type: 'ingredient', text: 'Salz', ingredientID: '', ignoreNutritionCalculation: true},
  ]);
});

test('Rolle edit nur am eigenen Rezept, comment gar nicht', async () => {
  const data = {recipeId: 'r1', feld: 'ingredients', zuordnungen: [{index: 2, text: '2 Tomaten', ingredientID: 'reis'}]};
  await assert.rejects(ordneZutatenIdsZu({db: fakeDb(basisDocs()), FieldValue, uid: 'ed', data}), fehlerCode('permission-denied'));
  await assert.rejects(ordneZutatenIdsZu({db: fakeDb(basisDocs()), FieldValue, uid: 'kom', data}), fehlerCode('permission-denied'));
  await assert.rejects(ordneZutatenIdsZu({db: fakeDb(basisDocs()), FieldValue, uid: 'unbekannt', data}), fehlerCode('permission-denied'));
  await assert.rejects(ordneZutatenIdsZu({db: fakeDb(basisDocs()), FieldValue, uid: '', data}), fehlerCode('unauthenticated'));

  const autorDb = fakeDb(basisDocs());
  await ordneZutatenIdsZu({db: autorDb, FieldValue, uid: 'autor', data});
  const adminDb = fakeDb(basisDocs());
  await ordneZutatenIdsZu({db: adminDb, FieldValue, uid: 'adm', data});
  assert.equal(autorDb.updates.length, 1);
  assert.equal(adminDb.updates.length, 1);
});

test('Geänderte Liste, Überschrift oder falscher Index werden abgelehnt, nichts wird geschrieben', async () => {
  const faelle = [
    {index: 2, text: '3 Tomaten', ingredientID: 'reis'},
    {index: 0, text: 'Basis', ingredientID: 'reis'},
    {index: 9, text: 'Salz', ingredientID: 'reis'},
  ];
  for (const z of faelle) {
    const db = fakeDb(basisDocs());
    await assert.rejects(
        ordneZutatenIdsZu({db, FieldValue, uid: 'mod', data: {recipeId: 'r1', feld: 'ingredients', zuordnungen: [z]}}),
        fehlerCode('failed-precondition'),
    );
    assert.equal(db.updates.length, 0);
  }
});

test('Unbekannte ingredientID wird abgelehnt, eine alte Zeile mit anderer Dokument-ID zählt', async () => {
  const unbekannt = fakeDb(basisDocs());
  await assert.rejects(
      ordneZutatenIdsZu({db: unbekannt, FieldValue, uid: 'mod', data: {
        recipeId: 'r1', feld: 'ingredients', zuordnungen: [{index: 2, text: '2 Tomaten', ingredientID: 'gibts-nicht'}],
      }}),
      fehlerCode('invalid-argument'),
  );
  assert.equal(unbekannt.updates.length, 0);
});

test('Fehlendes Rezept und Feld ohne Liste', async () => {
  const data = {recipeId: 'weg', feld: 'ingredients', zuordnungen: [{index: 0, text: 'x', ingredientID: 'reis'}]};
  await assert.rejects(ordneZutatenIdsZu({db: fakeDb(basisDocs()), FieldValue, uid: 'mod', data}), fehlerCode('not-found'));
  await assert.rejects(
      ordneZutatenIdsZu({db: fakeDb(basisDocs()), FieldValue, uid: 'mod', data: {...data, recipeId: 'r1', feld: 'zutaten'}}),
      fehlerCode('failed-precondition'),
  );
});

test('pruefeAnfrage lehnt ungültige Anfragen ab', () => {
  const gut = {recipeId: 'r1', feld: 'ingredients', zuordnungen: [{index: 1, text: 'a', ingredientID: 'reis'}]};
  assert.deepEqual(pruefeAnfrage(gut).zuordnungen, [{index: 1, text: 'a', ingredientID: 'reis', ignorieren: false}]);
  const schlecht = [
    {...gut, recipeId: ''},
    {...gut, recipeId: 'a/b'},
    {...gut, feld: 'title'},
    {...gut, zuordnungen: []},
    {...gut, zuordnungen: [{index: -1, text: 'a', ingredientID: 'reis'}]},
    {...gut, zuordnungen: [{index: 1.5, text: 'a', ingredientID: 'reis'}]},
    {...gut, zuordnungen: [{index: 1, text: 'a', ingredientID: 'reis'}, {index: 1, text: 'a', ingredientID: 'reis'}]},
    {...gut, zuordnungen: [{index: 1, text: 'a', ingredientID: ''}]},
    {...gut, zuordnungen: [{index: 1, text: 'a', ingredientID: 'x/y'}]},
    {...gut, zuordnungen: [{index: 1, text: 'a', ingredientID: 'reis', ignoreNutritionCalculation: true}]},
    {...gut, zuordnungen: [{index: 1, ingredientID: 'reis'}]},
  ];
  for (const data of schlecht) {
    assert.throws(() => pruefeAnfrage(data), fehlerCode('invalid-argument'), JSON.stringify(data));
  }
});

test('wendeZuordnungenAn lässt alle übrigen Einträge und Felder unverändert', () => {
  const liste = [{type: 'ingredient', text: 'a', ingredientID: 'x', menge: 1}, 'b'];
  const neu = wendeZuordnungenAn(liste, [{index: 1, text: 'b', ingredientID: 'y', ignorieren: false}]);
  assert.equal(neu[0], liste[0]);
  assert.deepEqual(neu[1], {type: 'ingredient', text: 'b', ingredientID: 'y'});
  assert.equal(liste[1], 'b');
});
