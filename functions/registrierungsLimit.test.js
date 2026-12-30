/**
 * Registrierungs-Limit (Tech-Check S32): keine IP-Adresse in Firestore, nicht per Header zu umgehen, fail closed.
 * Dazu die Verdrahtung in createUserProfile.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const {purgeFunctionsCache} = require('./testSupport');
const {
  REGISTRIERUNGEN_JE_STUNDE, absenderAnschluss, registrierungErlaubt,
} = require('./shared/registrierungsLimit');

test.afterEach(() => purgeFunctionsCache());

const JETZT = new Date('2026-12-28T09:15:00Z');
const anfrage = (kopf) => ({headers: {'x-forwarded-for': kopf}});

/** Firestore im Speicher mit Transaktionen (Lesen vor Schreiben, wie das echte). */
function fakeDb({kaputt = false} = {}) {
  const store = new Map();
  const ref = (pfad) => ({path: pfad});
  return {
    store,
    collection: (name) => ({doc: (id) => ref(`${name}/${id}`)}),
    runTransaction: async (fn) => {
      if (kaputt) throw new Error('Firestore nicht erreichbar');
      let geschrieben = false;
      return fn({
        get: async ({path}) => {
          assert.equal(geschrieben, false, 'Transaktion liest nach dem Schreiben');
          return {exists: store.has(path), data: () => store.get(path)};
        },
        set: ({path}, daten) => {
          geschrieben = true;
          store.set(path, daten);
        },
      });
    },
  };
}

test('Fünf Registrierungen je Anschluss und Stunde, die sechste nicht', async () => {
  const db = fakeDb();
  for (let i = 0; i < REGISTRIERUNGEN_JE_STUNDE; i++) {
    assert.equal(await registrierungErlaubt(anfrage('80.187.1.2'), {db, jetzt: JETZT}), true);
  }
  assert.equal(await registrierungErlaubt(anfrage('80.187.1.2'), {db, jetzt: JETZT}), false);
  // Ein anderer Anschluss und die nächste Stunde zählen für sich.
  assert.equal(await registrierungErlaubt(anfrage('80.187.1.3'), {db, jetzt: JETZT}), true);
  const spaeter = new Date(JETZT.getTime() + 60 * 60 * 1000);
  assert.equal(await registrierungErlaubt(anfrage('80.187.1.2'), {db, jetzt: spaeter}), true);
});

test('Ein mitgeschickter X-Forwarded-For umgeht das Limit nicht', async () => {
  const db = fakeDb();
  for (let i = 0; i < REGISTRIERUNGEN_JE_STUNDE; i++) {
    assert.equal(await registrierungErlaubt(anfrage(`8.8.8.${i}, 80.187.1.2`), {db, jetzt: JETZT}), true);
  }
  assert.equal(await registrierungErlaubt(anfrage('8.8.4.4, 80.187.1.2'), {db, jetzt: JETZT}), false);
});

test('Gespeichert wird keine IP-Adresse, auch nicht in der Dokument-ID', async () => {
  const db = fakeDb();
  await registrierungErlaubt(anfrage('80.187.1.2'), {db, jetzt: JETZT});
  await registrierungErlaubt(anfrage('2a02:8109:9a00:12::7'), {db, jetzt: JETZT});
  const alles = JSON.stringify([...db.store.entries()]);
  assert.doesNotMatch(alles, /80\.187|2a02/);
  const ids = [...db.store.keys()].map((pfad) => pfad.split('/')[1]);
  assert.equal(ids.filter((id) => id === 'salz_2026-12-28').length, 1);
  assert.equal(ids.filter((id) => /^2026-12-28T09_[0-9a-f]{32}$/.test(id)).length, 2);
});

test('Am nächsten Tag gilt ein anderes Salz', async () => {
  const db = fakeDb();
  const morgen = new Date(JETZT.getTime() + 24 * 60 * 60 * 1000);
  await registrierungErlaubt(anfrage('80.187.1.2'), {db, jetzt: JETZT});
  await registrierungErlaubt(anfrage('80.187.1.2'), {db, jetzt: morgen});
  const kennungen = [...db.store.keys()].filter((pfad) => pfad.includes('T09_')).map((pfad) => pfad.split('T09_')[1]);
  assert.equal(kennungen.length, 2);
  assert.notEqual(kennungen[0], kennungen[1]);
});

test('Lässt sich das Limit nicht prüfen, wird abgelehnt', async () => {
  await assert.rejects(
      registrierungErlaubt(anfrage('80.187.1.2'), {db: fakeDb({kaputt: true}), jetzt: JETZT}),
      (err) => err.code === 'unavailable',
  );
});

test('absenderAnschluss nimmt den letzten öffentlichen Eintrag', () => {
  assert.equal(absenderAnschluss(anfrage('80.187.1.2')), '80.187.1.2');
  assert.equal(absenderAnschluss(anfrage('1.1.1.1, 80.187.1.2')), '80.187.1.2');
  // Interne Adressen und Googles Verteiler stehen hinter der des Absenders.
  assert.equal(absenderAnschluss(anfrage('80.187.1.2, 169.254.1.1')), '80.187.1.2');
  assert.equal(absenderAnschluss(anfrage('80.187.1.2, 35.191.4.9')), '80.187.1.2');
  assert.equal(absenderAnschluss(anfrage('::ffff:80.187.1.2')), '80.187.1.2');
});

test('absenderAnschluss fasst IPv6 je /64-Netz zusammen', () => {
  assert.equal(absenderAnschluss(anfrage('2a02:8109:9a00:12:aaaa:bbbb:cccc:dddd')), '2a02:8109:9a00:12');
  assert.equal(absenderAnschluss(anfrage('2A02:8109:9A00:0012::1')), '2a02:8109:9a00:12');
  assert.equal(absenderAnschluss(anfrage('2a02::1')), '2a02:0:0:0');
});

test('Ohne brauchbare Adresse zählen alle zusammen', () => {
  for (const kopf of [undefined, '', 'unknown', 'a/b/c', '10.0.0.1']) {
    assert.equal(absenderAnschluss(anfrage(kopf)), 'unbekannt');
  }
  assert.equal(absenderAnschluss(undefined), 'unbekannt');
});

/** createUserProfile mit einem Ersatz für das Limit; Firestore darf danach niemand mehr anfassen. */
function ladeCreateUserProfile(erlaubt) {
  purgeFunctionsCache();
  const originalLoad = Module._load;
  Module._load = function(request, parent, isMain, ...args) {
    if (request === '../shared/registrierungsLimit') return {registrierungErlaubt: erlaubt};
    const echt = originalLoad.call(this, request, parent, isMain, ...args);
    if (request === 'firebase-functions/v2/https') return {...echt, HttpsError: echt.HttpsError, onCall: (_o, h) => h};
    if (request === 'firebase-admin/firestore') {
      return {...echt, getFirestore: () => {
        throw new Error('Firestore benutzt, obwohl das Limit greift');
      }};
    }
    return echt;
  };
  try {
    return require('./handlers/admin').createUserProfile;
  } finally {
    Module._load = originalLoad;
  }
}

test('createUserProfile fragt das Limit mit der rohen Anfrage und lehnt danach ab', async () => {
  const gefragt = [];
  const createUserProfile = ladeCreateUserProfile(async (rawRequest) => {
    gefragt.push(rawRequest);
    return false;
  });
  const rawRequest = anfrage('80.187.1.2');
  await assert.rejects(
      createUserProfile({auth: {uid: 'neu'}, rawRequest, data: {vorname: 'A', nachname: 'B', email: 'a@example.test'}}),
      (err) => err.code === 'resource-exhausted',
  );
  assert.deepEqual(gefragt, [rawRequest]);
});

test('createUserProfile weist anonyme Gäste ab, bevor das Limit zählt', async () => {
  const createUserProfile = ladeCreateUserProfile(async () => assert.fail('Limit gefragt'));
  await assert.rejects(
      createUserProfile({
        auth: {uid: 'gast', token: {firebase: {sign_in_provider: 'anonymous'}}},
        rawRequest: anfrage('80.187.1.2'),
        data: {vorname: 'A', nachname: 'B', email: 'a@example.test'},
      }),
      (err) => err.code === 'permission-denied',
  );
});

test('createUserProfile verlässt sich nicht auf eine Adresse aus der Anfrage', async () => {
  const createUserProfile = ladeCreateUserProfile(async () => true);
  await assert.rejects(
      createUserProfile({
        auth: {uid: 'neu', token: {}}, rawRequest: anfrage('80.187.1.2'),
        data: {vorname: 'A', nachname: 'B', email: 'a@example.test'},
      }),
      (err) => err.code === 'invalid-argument',
  );
});
