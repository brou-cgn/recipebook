/**
 * Kategoriebilder für Rezepte ohne eigenes Bild (shared/kategorieBilder.js, Tech-Check P34,
 * PR 2a). Dieselbe Regel wie im Client (src/utils/rezeptBilder.test.js): erste
 * Speisekategorie mit Bild, Reihenfolge nach order, ohne order zuletzt.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  eigenesHauptbild,
  hatEigenesBild,
  kategorieBildFuer,
  kategorieBilderFuerAusgabe,
} = require('./shared/kategorieBilder');

function fakeDb(bilder) {
  const lesevorgaenge = [];
  const db = {
    collection: () => ({
      select: () => ({
        limit: () => ({
          get: async () => {
            lesevorgaenge.push('index');
            return {docs: [...bilder].map(([id, daten]) => ({
              id,
              data: () => ({categories: daten.categories, ...(daten.order !== undefined ? {order: daten.order} : {})}),
            }))};
          },
        }),
      }),
      doc: (id) => ({id}),
    }),
    getAll: async (...refs) => refs.map((ref) => {
      lesevorgaenge.push(ref.id);
      const daten = bilder.get(ref.id);
      return {id: ref.id, exists: Boolean(daten), data: () => daten};
    }),
  };
  return {db, lesevorgaenge};
}

const BILDER = new Map([
  ['kuchen', {image: 'data:image/png;base64,S1U=', categories: ['Kuchen', 'Gebäck'], order: 1}],
  ['suppe', {image: 'data:image/png;base64,U1U=', categories: ['Suppe'], order: 0}],
  ['alt', {image: 'data:image/png;base64,QUw=', categories: ['Suppe', 'Brot']}],
]);

test('eigenes Bild: images vor image, Standardbild vor dem ersten, ohne url zählt nicht', () => {
  assert.equal(eigenesHauptbild({image: 'a.jpg', images: [{url: 'b.jpg', isDefault: true}]}), 'b.jpg');
  assert.equal(eigenesHauptbild({images: [{url: 'b.jpg'}, {url: 'c.jpg'}]}), 'b.jpg');
  assert.equal(eigenesHauptbild({images: [{isDefault: true}, {url: 'c.jpg'}]}), 'c.jpg');
  assert.equal(eigenesHauptbild({image: 'a.jpg', images: []}), 'a.jpg');
  assert.equal(eigenesHauptbild({speisekategorie: ['Kuchen']}), null);
  assert.equal(hatEigenesBild({speisekategorie: ['Kuchen']}), false);
});

test('erste Speisekategorie mit Bild, je Kategorie das erste in der Reihenfolge', async () => {
  const {db} = fakeDb(BILDER);
  const fuer = async (speisekategorie) => (await kategorieBilderFuerAusgabe(db, [{speisekategorie}]))[0]?.id ?? null;
  assert.equal(await fuer(['Frühstück', 'Gebäck']), 'kuchen');
  assert.equal(await fuer(['Suppe']), 'suppe');
  assert.equal(await fuer(['Brot', 'Suppe']), 'alt');
  assert.equal(await fuer('Kuchen'), 'kuchen');
  assert.equal(await fuer(['Salat']), null);
  assert.equal(kategorieBildFuer({speisekategorie: ['Suppe']}, [{id: 'x', categories: ['Suppe']}]).id, 'x');
});

test('liest nichts, solange jedes Rezept ein eigenes Bild hat oder keine Kategorie', async () => {
  const {db, lesevorgaenge} = fakeDb(BILDER);
  const ergebnis = await kategorieBilderFuerAusgabe(db, [
    {image: 'a.jpg', speisekategorie: ['Kuchen']},
    {images: [{url: 'b.jpg'}], speisekategorie: ['Suppe']},
    {title: 'ohne Kategorie'},
    null,
  ]);
  assert.deepEqual(ergebnis, []);
  assert.deepEqual(lesevorgaenge, []);
});

test('jedes Bild einmal, in Reihenfolge, und nur die gebrauchten Bilddaten', async () => {
  const {db, lesevorgaenge} = fakeDb(BILDER);
  const ergebnis = await kategorieBilderFuerAusgabe(db, [
    {speisekategorie: ['Kuchen']},
    {speisekategorie: ['Gebäck']},
    {speisekategorie: ['Suppe']},
  ]);
  assert.deepEqual(ergebnis.map((b) => b.id), ['suppe', 'kuchen']);
  assert.deepEqual(ergebnis[1], {id: 'kuchen', image: 'data:image/png;base64,S1U=', categories: ['Kuchen', 'Gebäck'], order: 1});
  assert.deepEqual(lesevorgaenge.sort(), ['index', 'kuchen', 'suppe']);
});
