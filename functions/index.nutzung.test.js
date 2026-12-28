/**
 * Verdrahtung der Nutzungszähler (Fahrplan zum Abendplaner, Paket 5): Nachtlauf und Trigger auf
 * cookingSessions und recipeCalls (handlers/nutzung.js), dazu das Anlegedatum neuer Events in
 * calculateEventDrinks, das der Zähler events.neu braucht. Die Zähllogik selbst prüfen
 * nutzungZaehler.test.js und rezeptAufrufe.test.js.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const {purgeFunctionsCache, isFirebaseAdminRequest, firebaseAdminModule} = require('./testSupport');

const SERVERZEIT = {__op: 'serverTimestamp'};

/** Lädt ein Modul mit gestubbten firebase-functions-Fabriken und einem Fake-Firestore. */
function lade(modul, db) {
  purgeFunctionsCache();
  const originalLoad = Module._load;
  Module._load = function(request, parent, isMain, ...args) {
    if (request === 'firebase-functions/v2/scheduler') return {onSchedule: (opts, handler) => ({opts, handler})};
    if (request === 'firebase-functions/v2/firestore') {
      const trigger = (opts, handler) => ({opts, handler});
      return {onDocumentCreated: trigger, onDocumentWritten: trigger};
    }
    if (request === 'firebase-functions/v2/https') {
      class HttpsError extends Error {
        constructor(code, message) {
          super(message);
          this.code = code;
        }
      }
      return {onCall: (opts, handler) => ({opts, handler}), HttpsError};
    }
    if (isFirebaseAdminRequest(request, parent)) {
      const firestore = () => db;
      firestore.FieldValue = {serverTimestamp: () => SERVERZEIT, increment: (n) => ({__op: 'increment', n})};
      firestore.FieldPath = class {
        constructor(...teile) {
          this.teile = teile;
        }
      };
      return firebaseAdminModule(request, {firestore});
    }
    return originalLoad.call(this, request, parent, isMain, ...args);
  };
  try {
    return require(modul);
  } finally {
    purgeFunctionsCache();
  }
}

/** Firestore, das nur Schreibvorgänge mitschreibt; jede Abfrage liefert nichts. */
function schreibDb() {
  const geschrieben = [];
  const leer = {docs: [], forEach: () => {}};
  const abfrage = {where: () => abfrage, select: () => abfrage, limit: () => abfrage, get: async () => leer};
  const sammlung = (pfad) => ({
    ...abfrage,
    doc: (id) => ({
      id,
      path: `${pfad}/${id}`,
      get: async () => ({exists: false, data: () => undefined}),
      set: async (daten, optionen) => geschrieben.push({pfad: `${pfad}/${id}`, art: 'set', daten, optionen}),
      update: async ({teile}, wert) => geschrieben.push({pfad: `${pfad}/${id}`, art: 'update', teile, wert}),
      collection: (name) => sammlung(`${pfad}/${id}/${name}`),
    }),
    add: async (daten) => {
      geschrieben.push({pfad, art: 'add', daten});
      return {id: 'neu-1'};
    },
  });
  return {
    geschrieben,
    collection: sammlung,
    collectionGroup: () => abfrage,
    batch: () => ({
      set: (ref, daten, optionen) => geschrieben.push({pfad: ref.path, art: 'batch', daten, optionen}),
      commit: async () => {},
    }),
  };
}

test('der Nachtlauf läuft um 4:45 Berliner Zeit, nach der Konsolidierung der App-Aufrufe', async () => {
  const db = schreibDb();
  const {nightlyNutzungszaehler} = lade('./handlers/nutzung', db);
  assert.equal(nightlyNutzungszaehler.opts.schedule, '45 4 * * *');
  assert.equal(nightlyNutzungszaehler.opts.timeZone, 'Europe/Berlin');
  assert.equal(nightlyNutzungszaehler.opts.maxInstances, 1);

  const log = console.log;
  console.log = () => {};
  try {
    await nightlyNutzungszaehler.handler({});
  } finally {
    console.log = log;
  }
  assert.equal(db.geschrieben.length, 7);
  for (const eintrag of db.geschrieben) {
    assert.match(eintrag.pfad, /^nutzungTage\/\d{4}-\d{2}-\d{2}$/);
    assert.equal(eintrag.daten.berechnetAm, SERVERZEIT);
    assert.ok(!eintrag.optionen.mergeFields.includes('kochsitzungen'));
  }
});

test('der Trigger auf cookingSessions zählt den Wechsel auf zwei Rezepte, ohne die uid', async () => {
  const db = schreibDb();
  const {zaehleKochsitzung} = lade('./handlers/nutzung', db);
  assert.equal(zaehleKochsitzung.opts.document, 'cookingSessions/{userId}');

  const snapshot = (daten) => ({exists: daten !== null, data: () => daten});
  const sitzung = (n) => ({recipes: Array.from({length: n}, (_, i) => ({id: `r${i}`})), deviceId: 'd_1'});
  await zaehleKochsitzung.handler({params: {userId: 'uid-geheim'},
    data: {before: snapshot(sitzung(1)), after: snapshot(sitzung(2))}});
  await zaehleKochsitzung.handler({params: {userId: 'uid-geheim'},
    data: {before: snapshot(sitzung(2)), after: snapshot(sitzung(3))}});
  await zaehleKochsitzung.handler({params: {userId: 'uid-geheim'}, data: {before: snapshot(null), after: snapshot(null)}});

  assert.equal(db.geschrieben.length, 1);
  assert.match(db.geschrieben[0].pfad, /^nutzungTage\/\d{4}-\d{2}-\d{2}$/);
  assert.ok(!JSON.stringify(db.geschrieben).includes('uid-geheim'));
  assert.deepEqual(db.geschrieben[0].daten.kochsitzungen, {mehrereRezepte: {__op: 'increment', n: 1}});
});

test('der Trigger auf recipeCalls zählt den Aufruf am Berliner Tag, ohne uid und Namen (Tech-Check S42)', async () => {
  const db = schreibDb();
  const {zaehleRezeptAufruf} = lade('./handlers/nutzung', db);
  assert.equal(zaehleRezeptAufruf.opts.document, 'recipeCalls/{callId}');

  // 23:30 UTC ist in Berlin schon der nächste Tag.
  const aufruf = {recipeId: 'rezept.1', userId: 'uid-geheim', userName: 'Name Geheim',
    timestamp: {toDate: () => new Date('2026-12-28T23:30:00Z')}};
  await zaehleRezeptAufruf.handler({params: {callId: 'c1'}, data: {data: () => aufruf}});
  await zaehleRezeptAufruf.handler({params: {callId: 'c2'}, data: undefined});

  assert.deepEqual(db.geschrieben, [{pfad: 'rezeptAufrufTage/2026-12-29', art: 'update',
    teile: ['rezepte', 'rezept.1'], wert: {__op: 'increment', n: 1}}]);
});

const EVENT = {eventName: 'Sommerfest', date: '2027-06-20', durationHours: 3, guests: {adults: 2, children: 0},
  season: 'sommer', eventType: 'party', categories: ['wasser'], customDrinkIds: [], pufferProzent: 0};

test('ein neues Event bekommt sein Anlegedatum vom Server; was der Client schickt, fällt weg', async () => {
  const db = schreibDb();
  const {calculateEventDrinks} = lade('./calculateEventDrinks', db);
  await calculateEventDrinks.handler({auth: {uid: 'u1'},
    data: {event: {...EVENT, createdAt: '1999-01-01T00:00:00.000Z'}}});
  const [neu] = db.geschrieben;
  assert.equal(neu.art, 'add');
  assert.equal(neu.pfad, 'users/u1/events');
  assert.equal(neu.daten.createdAt, SERVERZEIT);
});

test('beim erneuten Speichern bleibt das Anlegedatum unberührt', async () => {
  const db = schreibDb();
  const {calculateEventDrinks} = lade('./calculateEventDrinks', db);
  await calculateEventDrinks.handler({auth: {uid: 'u1'},
    data: {eventId: 'e1', event: {...EVENT, createdAt: '1999-01-01T00:00:00.000Z'}}});
  const [gespeichert] = db.geschrieben;
  assert.equal(gespeichert.art, 'set');
  assert.equal(gespeichert.pfad, 'users/u1/events/e1');
  assert.ok(!('createdAt' in gespeichert.daten));
  assert.ok(!gespeichert.optionen.mergeFields.includes('createdAt'));
});
