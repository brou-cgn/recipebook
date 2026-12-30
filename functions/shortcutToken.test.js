/**
 * Persönlicher Kurzbefehl-Schlüssel (Tech-Check S7): erzeugen, widerrufen, prüfen, und wer das darf (S54).
 * Die Anmeldung der Endpunkte damit prüft index.shortcutAuth.test.js.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const Module = require('node:module');
const {isFirebaseAdminRequest, firebaseAdminModule, purgeFunctionsCache} = require('./testSupport');

const SERVER_TS = {__serverTimestamp: true};
const DELETE = {__delete: true};

/** Firestore-Ersatz: Pfad -> Daten, set mit merge, update (nur Vorhandenes), delete, Batch (alles oder nichts). */
function makeDb(seed = {}) {
  const store = new Map(Object.entries(seed));
  const ref = (path) => ({
    get: async () => ({exists: store.has(path), data: () => store.get(path)}),
    set: async (data, opts) => {
      const base = opts && opts.merge ? {...(store.get(path) || {})} : {};
      for (const [key, value] of Object.entries(data)) {
        if (value === DELETE) delete base[key];
        else base[key] = value;
      }
      store.set(path, base);
    },
    update: async (data) => {
      if (!store.has(path)) throw Object.assign(new Error('NOT_FOUND'), {code: 5});
      await ref(path).set(data, {merge: true});
    },
    delete: async () => store.delete(path),
    collection: (name) => ({doc: (id) => ref(`${path}/${name}/${id}`)}),
  });
  const batch = () => {
    const schritte = [];
    const merke = (art) => (ziel, ...args) => schritte.push(() => ziel[art](...args));
    return {
      set: merke('set'), update: merke('update'), delete: merke('delete'),
      commit: async () => {
        const vorher = new Map(store);
        try {
          for (const schritt of schritte) await schritt();
        } catch (err) {
          store.clear();
          vorher.forEach((daten, pfad) => store.set(pfad, daten));
          throw err;
        }
      },
    };
  };
  return {store, batch, collection: (name) => ({doc: (id) => ref(`${name}/${id}`)})};
}

function loadModule(db) {
  purgeFunctionsCache();
  const originalLoad = Module._load;
  Module._load = function(request, parent, ...args) {
    if (request === 'firebase-functions/v2/https') {
      return {
        onCall: (_o, h) => h,
        HttpsError: class extends Error {
          constructor(code, message) {
            super(message);
            this.code = code;
          }
        },
      };
    }
    if (isFirebaseAdminRequest(request, parent)) {
      const firestore = () => db;
      firestore.FieldValue = {serverTimestamp: () => SERVER_TS, delete: () => DELETE};
      return firebaseAdminModule(request, {firestore});
    }
    return originalLoad.call(this, request, parent, ...args);
  };
  try {
    return require('./shortcutToken');
  } finally {
    Module._load = originalLoad;
  }
}

test('createShortcutToken: gibt den Schlüssel einmal zurück und speichert nur den Fingerabdruck', async () => {
  const db = makeDb({'users/u1': {role: 'edit'}});
  const mod = loadModule(db);
  const {token} = await mod.createShortcutToken({auth: {uid: 'u1'}});

  const match = mod.TOKEN_PATTERN.exec(token);
  assert.ok(match, `Schlüssel im Format rbk.<uid>.<geheim>: ${token}`);
  assert.equal(match[1], 'u1');
  const stored = db.store.get('users/u1/security/shortcutToken');
  assert.equal(stored.hash, crypto.createHash('sha256').update(match[2]).digest('hex'));
  assert.ok(!JSON.stringify(stored).includes(match[2]), 'das Geheimnis selbst wird nicht gespeichert');
  assert.equal(db.store.get('users/u1').shortcutTokenEnabled, true);
  assert.equal(db.store.get('users/u1').role, 'edit', 'das Nutzerdokument wird nur ergänzt');
});

test('createShortcutToken: räumt den Altbestand des abgeschafften Webimport-PINs auf', async () => {
  const db = makeDb({
    'users/u1': {role: 'edit', webImportPinEnabled: true},
    'users/u1/security/webImportPin': {hash: 'alt', salt: 'alt'},
  });
  const mod = loadModule(db);
  await mod.createShortcutToken({auth: {uid: 'u1'}});
  assert.equal(db.store.has('users/u1/security/webImportPin'), false);
  assert.equal('webImportPinEnabled' in db.store.get('users/u1'), false);
});

test('createShortcutToken: ein neuer Schlüssel ersetzt den alten', async () => {
  const db = makeDb({'users/u1': {role: 'edit'}});
  const mod = loadModule(db);
  const alt = (await mod.createShortcutToken({auth: {uid: 'u1'}})).token;
  const neu = (await mod.createShortcutToken({auth: {uid: 'u1'}})).token;
  assert.notEqual(alt, neu);
  assert.equal(await mod.verifyShortcutToken(db, alt), null);
  assert.equal(await mod.verifyShortcutToken(db, neu), 'u1');
});

test('verifyShortcutToken: prüft Format, Konto und Geheimnis und merkt sich die letzte Nutzung', async () => {
  const db = makeDb({'users/u1': {role: 'edit'}});
  const mod = loadModule(db);
  const {token} = await mod.createShortcutToken({auth: {uid: 'u1'}});
  const [, , secret] = mod.TOKEN_PATTERN.exec(token);

  assert.equal(await mod.verifyShortcutToken(db, `  ${token}  `), 'u1', 'Leerzeichen am Rand stören nicht');
  assert.deepEqual(db.store.get('users/u1/security/shortcutToken').lastUsedAt, SERVER_TS);
  assert.equal(await mod.verifyShortcutToken(db, `rbk.u2.${secret}`), null, 'fremdes Konto');
  assert.equal(await mod.verifyShortcutToken(db, `rbk.u1.${'x'.repeat(43)}`), null, 'falsches Geheimnis');
  for (const kaputt of ['', null, undefined, 42, 'rbk.u1', `xyz.u1.${secret}`, `rbk.u1.${secret}x`]) {
    assert.equal(await mod.verifyShortcutToken(db, kaputt), null, `kaputt: ${kaputt}`);
  }
});

test('revokeShortcutToken: Schlüssel gilt danach nicht mehr, Anzeige-Spiegel ist weg', async () => {
  const db = makeDb({'users/u1': {role: 'edit'}});
  const mod = loadModule(db);
  const {token} = await mod.createShortcutToken({auth: {uid: 'u1'}});
  await mod.revokeShortcutToken({auth: {uid: 'u1'}});

  assert.equal(await mod.verifyShortcutToken(db, token), null);
  assert.equal(db.store.has('users/u1/security/shortcutToken'), false);
  assert.equal(db.store.get('users/u1').shortcutTokenEnabled, false);
  assert.equal('shortcutTokenCreatedAt' in db.store.get('users/u1'), false);
});

test('ohne Anmeldung weder erzeugen noch widerrufen', async () => {
  const db = makeDb();
  const mod = loadModule(db);
  await assert.rejects(mod.createShortcutToken({}), (err) => err.code === 'unauthenticated');
  await assert.rejects(mod.revokeShortcutToken({}), (err) => err.code === 'unauthenticated');
  assert.equal(db.store.size, 0);
});

const gast = {uid: 'g1', token: {firebase: {sign_in_provider: 'anonymous'}}};
const mitglied = {uid: 'u1', token: {firebase: {sign_in_provider: 'password'}}};
const abgelehnt = (err) => err.code === 'permission-denied';

test('Gäste und Konten ohne Profil: weder erzeugen noch widerrufen, und es entsteht kein Profil', async () => {
  for (const auth of [gast, mitglied]) {
    const db = makeDb();
    const mod = loadModule(db);
    await assert.rejects(mod.createShortcutToken({auth}), abgelehnt);
    await assert.rejects(mod.revokeShortcutToken({auth}), abgelehnt);
    assert.equal(db.store.size, 0);
  }
});

test('ein Gast bekommt auch mit vorhandenem Dokument keinen Schlüssel', async () => {
  const db = makeDb({'users/g1': {role: 'edit', isShortcutUser: true}});
  await assert.rejects(loadModule(db).createShortcutToken({auth: gast}), abgelehnt);
  assert.equal(db.store.has('users/g1/security/shortcutToken'), false);
});

test('erzeugen: ab Rolle edit oder mit isShortcutUser', async () => {
  const profile = [
    [{role: 'edit'}, true], [{role: 'moderator'}, true], [{role: 'admin'}, true],
    [{role: 'read', isShortcutUser: true}, true], [{isShortcutUser: true}, true],
    [{role: 'read'}, false], [{role: 'comment'}, false], [{}, false], [{role: 'read', isShortcutUser: 'true'}, false],
  ];
  for (const [profil, darf] of profile) {
    const db = makeDb({'users/u1': profil});
    const aufruf = loadModule(db).createShortcutToken({auth: mitglied});
    if (darf) await aufruf;
    else await assert.rejects(aufruf, abgelehnt);
    assert.equal(db.store.has('users/u1/security/shortcutToken'), darf, JSON.stringify(profil));
  }
});

test('widerrufen geht auch ohne die Rolle fürs Erzeugen', async () => {
  const db = makeDb({'users/u1': {role: 'edit'}});
  const mod = loadModule(db);
  await mod.createShortcutToken({auth: mitglied});
  db.store.get('users/u1').role = 'read';
  await mod.revokeShortcutToken({auth: mitglied});
  assert.equal(db.store.has('users/u1/security/shortcutToken'), false);
  assert.deepEqual(db.store.get('users/u1'), {role: 'read', shortcutTokenEnabled: false});
});
