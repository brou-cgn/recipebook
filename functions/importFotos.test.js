/**
 * Fotos eines Imports (Tech-Check S44): ein Dokument je Foto neben dem Rezept, gelesen nur für den Autor,
 * gelöscht mit dem Ergebnis.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const {Timestamp} = require('firebase-admin/firestore');
const {MAX_IMPORT_FOTOS, fotoAnzahl, legeFotosAb, mitFotos, loescheFotos} = require('./shared/importFotos');
const {MELDUNGEN} = require('./shared/importMeldungen');
const {classifyImportErrorKind} = require('./shared/importCore');

const JETZT = Date.parse('2026-12-28T10:00:00Z');
const BILD = (nr) => `data:image/jpeg;base64,Foto${nr}`;

function fakeDb(vorhanden = {}) {
  const store = new Map(Object.entries(vorhanden));
  let gelesen = 0;
  return {
    store,
    gelesen: () => gelesen,
    collection: (name) => ({doc: (id) => ({path: `${name}/${id}`})}),
    getAll: async (...refs) => {
      gelesen += refs.length;
      return refs.map((ref) => ({exists: store.has(ref.path), data: () => store.get(ref.path)}));
    },
    // Transaktion und Stapel schreiben hier gleich
    schreiber: {
      set: (ref, daten) => store.set(ref.path, daten),
      delete: (ref) => store.delete(ref.path),
    },
  };
}

test('jedes Foto bekommt ein eigenes Dokument mit Besitzer und Löschdatum in 30 Tagen', () => {
  const db = fakeDb();
  legeFotosAb(db.schreiber, {db, jobId: 'job1', userId: 'anna', fotos: [BILD(1), BILD(2)], jetzt: JETZT});

  assert.deepEqual([...db.store.keys()], ['importFotos/job1_0', 'importFotos/job1_1']);
  const {loeschenAb, ...rest} = db.store.get('importFotos/job1_1');
  assert.deepEqual(rest, {userId: 'anna', bild: BILD(2)});
  assert.ok(loeschenAb instanceof Timestamp);
  assert.equal(loeschenAb.toDate().toISOString(), '2027-01-27T10:00:00.000Z');
});

test('mitFotos setzt die abgelegten Fotos in ihrer Reihenfolge als images ein', async () => {
  const db = fakeDb();
  legeFotosAb(db.schreiber, {db, jobId: 'job1', userId: 'anna', fotos: [BILD(1), BILD(2), BILD(3)]});

  const source = {type: 'photo', fotos: 3, language: 'en'};
  assert.deepEqual(await mitFotos(source, {db, jobId: 'job1', userId: 'anna'}),
      {type: 'photo', fotos: 3, language: 'en', images: [BILD(1), BILD(2), BILD(3)]});
  assert.equal('images' in source, false);
});

test('ohne abgelegte Fotos bleibt die Quelle, wie sie ist, und nichts wird gelesen', async () => {
  const db = fakeDb();
  for (const source of [
    {type: 'web', url: 'https://example.test'},
    {type: 'photo', images: [BILD(1)], language: 'de'}, // vor der Umstellung angelegt
    {type: 'universal', text: 'Mehl', fotos: 0},
    undefined,
  ]) {
    assert.equal(await mitFotos(source, {db, jobId: 'job1', userId: 'anna'}), source);
  }
  assert.equal(db.gelesen(), 0);
});

test('fehlt ein Foto, scheitert der Import mit einer Meldung und ohne automatischen Neustart', async () => {
  const db = fakeDb();
  legeFotosAb(db.schreiber, {db, jobId: 'job1', userId: 'anna', fotos: [BILD(1)]});

  await assert.rejects(mitFotos({type: 'photo', fotos: 2}, {db, jobId: 'job1', userId: 'anna'}), (fehler) => {
    assert.equal(fehler.message, MELDUNGEN.fotosFehlen);
    assert.equal(classifyImportErrorKind(fehler), 'permanent');
    return true;
  });
});

test('Fotos eines anderen Kontos zählen nicht', async () => {
  const db = fakeDb();
  legeFotosAb(db.schreiber, {db, jobId: 'job1', userId: 'ben', fotos: [BILD(1)]});
  await assert.rejects(mitFotos({type: 'photo', fotos: 1}, {db, jobId: 'job1', userId: 'anna'}), /nicht mehr gespeichert/);
});

test('eine erfundene Zahl löst keine endlose Schleife aus', () => {
  assert.equal(fotoAnzahl({fotos: 1e9}), MAX_IMPORT_FOTOS);
  for (const fotos of [-1, 0, 1.5, '3', null, NaN, Infinity]) assert.equal(fotoAnzahl({fotos}), 0, String(fotos));
  assert.equal(fotoAnzahl(null), 0);
});

test('loescheFotos entfernt nur die Fotos dieses Imports', () => {
  const db = fakeDb();
  legeFotosAb(db.schreiber, {db, jobId: 'job1', userId: 'anna', fotos: [BILD(1), BILD(2)]});
  legeFotosAb(db.schreiber, {db, jobId: 'job2', userId: 'anna', fotos: [BILD(3)]});
  loescheFotos(db.schreiber, {db, jobId: 'job1', source: {type: 'photo', fotos: 2}});
  assert.deepEqual([...db.store.keys()], ['importFotos/job2_0']);
});
