/**
 * Späte Schreibvorgänge eines Imports auf dem Server (Tech-Check F26):
 * finalizeImportJob und failImportJob schreiben nur in unfertige Importe
 * (isTemp und importStatus gesetzt), nie in ein bestätigtes Rezept.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const {purgeFunctionsCache, isFirebaseAdminRequest, firebaseAdminModule} = require('./testSupport');

let docs; // recipes/{id} → Daten
let writes; // [{id, fields}]

function notFound() {
  const error = new Error('NOT_FOUND');
  error.code = 5;
  return error;
}

function loadImportCore() {
  purgeFunctionsCache();
  const originalLoad = Module._load;
  Module._load = function(request, parent, ...rest) {
    if (isFirebaseAdminRequest(request, parent)) {
      // Updates werden auch ohne Transaktion aufgezeichnet, damit die Tests
      // ungeprüfte Schreibvorgänge erkennen.
      const ref = (id) => ({
        id,
        update: async (fields) => {
          if (!(id in docs)) throw notFound();
          writes.push({id, fields});
        },
      });
      const db = {
        collection: () => ({doc: (id) => ref(id), add: async () => ({id: 'protokoll'})}),
        runTransaction: async (fn) => fn({
          get: async (r) => ({
            exists: r.id in docs,
            data: () => docs[r.id],
            get: (field) => docs[r.id]?.[field],
          }),
          update: (r, fields) => {
            if (!(r.id in docs)) throw notFound();
            writes.push({id: r.id, fields});
          },
        }),
      };
      const firestore = () => db;
      firestore.FieldValue = {delete: () => '__delete__', serverTimestamp: () => '__ts__'};
      firestore.Timestamp = {fromMillis: (ms) => ({ms}), now: () => ({})};
      return firebaseAdminModule(request, {firestore, apps: [{}], initializeApp: () => {}});
    }
    return originalLoad.call(this, request, parent, ...rest);
  };
  try {
    return require('./shared/importCore');
  } finally {
    Module._load = originalLoad;
  }
}

const offenerJob = (extra = {}) => ({isTemp: true, importStatus: 'processing', title: 'Rezept-Import', ...extra});
// Wie beim Brie: bestätigt (kein isTemp), geprüfter Inhalt.
const bestaetigt = (extra = {}) => ({title: 'Warmer Brie', ingredients: ['Brie'], ...extra});

let core;
test.beforeEach(() => {
  docs = {};
  writes = [];
  core = loadImportCore();
});

test('isOpenImportJob: nur mit isTemp und importStatus', () => {
  assert.equal(core.isOpenImportJob(offenerJob()), true);
  assert.equal(core.isOpenImportJob(offenerJob({importStatus: 'error'})), true);
  assert.equal(core.isOpenImportJob(offenerJob({importStatus: undefined})), false);
  assert.equal(core.isOpenImportJob(bestaetigt({importStatus: 'error'})), false);
  assert.equal(core.isOpenImportJob({importStatus: 'processing', isTemp: 'true'}), false);
  assert.equal(core.isOpenImportJob(undefined), false);
});

test('failImportJob schreibt den Fehler in einen laufenden Job', async () => {
  docs.j1 = offenerJob();
  await core.failImportJob('j1', Object.assign(new Error('Zeitüberschreitung'), {code: 'deadline-exceeded'}));
  assert.deepEqual(writes, [{id: 'j1', fields: {
    importStatus: 'error', importError: 'Zeitüberschreitung', importErrorKind: 'retryable',
  }}]);
});

test('failImportJob lässt ein bestätigtes Rezept unberührt', async () => {
  docs.j1 = bestaetigt();
  await core.failImportJob('j1', new Error('Instagram-Import fehlgeschlagen'));
  assert.deepEqual(writes, []);
});

test('failImportJob macht ein fertiges Ergebnis nicht wieder zum gescheiterten Job', async () => {
  // Ein anderer Versuch hat das Ergebnis schon geschrieben (importStatus gelöscht).
  docs.j1 = {isTemp: true, title: 'Fertig erkannt'};
  await core.failImportJob('j1', new Error('später Fehler'));
  assert.deepEqual(writes, []);
});

test('failImportJob auf einem verworfenen Job wirft nicht', async () => {
  await core.failImportJob('weg', new Error('später Fehler'));
  assert.deepEqual(writes, []);
});

test('finalizeImportJob schreibt das Ergebnis in einen laufenden Job', async () => {
  docs.j1 = offenerJob();
  await core.finalizeImportJob('j1', 'u1', {title: 'Brie', ingredients: ['Brie'], steps: ['Backen']});
  assert.equal(writes.length, 1);
  assert.equal(writes[0].fields.title, 'Brie');
  assert.equal(writes[0].fields.isTemp, true);
  assert.equal(writes[0].fields.importStatus, '__delete__');
});

test('finalizeImportJob: ohne Zeiten keine kochdauer und kein undefined im Update', async () => {
  docs.j1 = offenerJob();
  await core.finalizeImportJob('j1', 'u1', {title: 'Brie', ingredients: ['Brie'], steps: ['Backen'], prepTime: '', cookTime: ''});
  assert.equal(writes.length, 1);
  assert.equal('kochdauer' in writes[0].fields, false);
  assert.deepEqual(Object.entries(writes[0].fields).filter(([, wert]) => wert === undefined), []);
});

test('finalizeImportJob: kochdauer = Vorbereitung + Garen, aufgerundet', async () => {
  docs.j1 = offenerJob();
  await core.finalizeImportJob('j1', 'u1', {title: 'Brie', ingredients: ['Brie'], steps: ['Backen'], prepTime: 10, cookTime: 22});
  assert.equal(writes[0].fields.kochdauer, 35);
});

test('finalizeImportJob überschreibt kein bestätigtes Rezept, auch wenn es noch importStatus trägt', async () => {
  // So stand der Brie in Produktion: bestätigt, aber mit importStatus 'error'.
  docs.j1 = bestaetigt({importStatus: 'error'});
  await core.finalizeImportJob('j1', 'u1', {title: 'KI-Ergebnis', ingredients: [], steps: []});
  assert.deepEqual(writes, []);
});
