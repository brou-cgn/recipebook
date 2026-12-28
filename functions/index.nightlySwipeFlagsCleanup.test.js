/**
 * Tests für die geplante Function nightlySwipeFlagsCleanup (Tech-Check K3): Sie liest nur
 * abgelaufene Einträge und schreibt nur die, die noch nicht zurückgesetzt sind.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('module');
const {isFirebaseAdminRequest, firebaseAdminModule} = require('./testSupport');

let docs;
let abfragen;
let geschrieben;

function loadHandler() {
  require('./testSupport').purgeFunctionsCache();
  const db = {
    collection: (name) => ({
      where: (...bedingung) => {
        abfragen.push([name, ...bedingung]);
        return {get: async () => ({docs})};
      },
    }),
    batch: () => {
      const offen = [];
      return {
        update: (ref, daten) => offen.push({ref, daten}),
        commit: async () => {
          geschrieben.push(offen);
        },
      };
    },
  };
  const originalLoad = Module._load;
  Module._load = function(request, parent, isMain, ...args) {
    if (request === 'firebase-functions/v2/scheduler') return {onSchedule: (_o, handler) => handler};
    if (request === 'firebase-functions/v2/https') {
      return {onCall: (_o, h) => h, onRequest: (_o, h) => h, HttpsError: class extends Error {}};
    }
    if (request === 'firebase-functions/v2/firestore') {
      return {onDocumentCreated: (_o, h) => h, onDocumentWritten: (_o, h) => h};
    }
    if (request === 'firebase-functions/v2/storage') return {onObjectFinalized: (_o, h) => h};
    if (request === 'firebase-functions/params') return {defineSecret: () => ({value: () => ''})};
    if (isFirebaseAdminRequest(request, parent)) {
      const firestore = () => db;
      firestore.FieldValue = {increment: (n) => n, serverTimestamp: () => 'ts'};
      return firebaseAdminModule(request, {
        initializeApp: () => {}, firestore, auth: () => ({}), storage: () => ({}), messaging: () => ({}),
      });
    }
    return originalLoad.call(this, request, parent, isMain, ...args);
  };
  try {
    return require('./index').nightlySwipeFlagsCleanup;
  } finally {
    Module._load = originalLoad;
  }
}

const eintrag = (ref, data) => ({ref, data: () => data});

async function lauf() {
  const handler = loadHandler();
  const {log} = console;
  console.log = () => {};
  try {
    await handler({});
  } finally {
    console.log = log;
  }
}

test.beforeEach(() => {
  docs = [];
  abfragen = [];
  geschrieben = [];
});

test('liest nur Einträge, deren berechnetes Ablaufdatum vorbei ist', async () => {
  const vorher = Date.now();
  await lauf();
  assert.equal(abfragen.length, 1);
  const [collection, feld, vergleich, bis] = abfragen[0];
  assert.deepEqual([collection, feld, vergleich], ['recipeSwipeFlags', 'calculatedExpiresAt', '<=']);
  assert.ok(bis.getTime() >= vorher && bis.getTime() <= Date.now());
  assert.deepEqual(geschrieben, []);
});

test('setzt abgelaufene zurück und lässt schon zurückgesetzte in Ruhe', async () => {
  docs = [
    eintrag('abgelaufen', {flag: 'archiv', expiresAt: 'ts-1'}),
    eintrag('ohne-eigenes-datum', {flag: 'kandidat', expiresAt: null}),
    eintrag('schon-zurueckgesetzt', {flag: null, expiresAt: null}),
  ];
  await lauf();
  assert.deepEqual(geschrieben, [[
    {ref: 'abgelaufen', daten: {flag: null, expiresAt: null}},
    {ref: 'ohne-eigenes-datum', daten: {flag: null, expiresAt: null}},
  ]]);
});

test('teilt viele Einträge auf mehrere Schreibvorgänge auf', async () => {
  docs = Array.from({length: 451}, (_, i) => eintrag(`e${i}`, {flag: 'geparkt', expiresAt: null}));
  await lauf();
  assert.deepEqual(geschrieben.map((batch) => batch.length), [450, 1]);
});
