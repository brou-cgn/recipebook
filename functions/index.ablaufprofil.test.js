// Ablaufprofil (docs/vorhaben/abendplaner.md, Paket 6 PR 2): generateAblaufprofile, backfillAblaufprofile und
// loescheAblaufprofil. Geprüft wird serverseitig: Rolle ab edit, Sichtbarkeit, Tageslimit je geschätztem Rezept,
// kein KI-Aufruf bei unverändertem Rezept, Verwerfen ungültiger Antworten samt Fehlversuch, und dass die
// Schätzung den Teil `autor` nie anfasst.

const test = require('node:test');
const assert = require('node:assert/strict');
const {ablaufInputHash, SCHEMA_VERSION} = require('./shared/ablaufprofil');
const {modellFuer} = require('./shared/geminiConfig');
const {isFirebaseAdminRequest, firebaseAdminModule} = require('./testSupport');

const DOC_ID = '__name__';

let userRoles;
let store;
let quota;
let writes;
let setFails;
let abfragen;
let handlers;

function loadHandlers() {
  require('./testSupport').purgeFunctionsCache();
  const Module = require('module');
  const originalLoad = Module._load;

  Module._load = function(request, parent, isMain, ...args) {
    if (request === 'firebase-functions/v2/https') {
      class MockHttpsError extends Error {
        constructor(code, message) {
          super(message);
          this.code = code;
        }
      }
      return {onCall: (_opts, handler) => handler, onRequest: (_opts, handler) => handler, HttpsError: MockHttpsError};
    }
    if (request === 'firebase-functions/v2/firestore') {
      return {onDocumentCreated: (_opts, handler) => handler, onDocumentWritten: (_opts, handler) => handler};
    }
    if (request === 'firebase-functions/v2/scheduler') return {onSchedule: (_opts, handler) => handler};
    if (request === 'firebase-functions/params') return {defineSecret: () => ({value: () => 'test-secret'})};
    if (isFirebaseAdminRequest(request, parent)) {
      const docRef = (name, id) => {
        const ref = {
          id,
          path: `${name}/${id}`,
          get: async () => {
            const data = store[name]?.[id];
            return {exists: data !== undefined, id, ref, data: () => data};
          },
          set: async (data, optionen) => {
            if (setFails) throw Object.assign(new Error('unavailable'), {code: 'unavailable'});
            writes.push({path: `${name}/${id}`, data, optionen});
            store[name] = store[name] || {};
            store[name][id] = optionen?.merge ? {...(store[name][id] || {}), ...data} : data;
          },
          update: async (data) => {
            writes.push({path: `${name}/${id}`, data, update: true});
          },
          delete: async () => {
            writes.push({path: `${name}/${id}`, delete: true});
            if (store[name]) delete store[name][id];
          },
        };
        return ref;
      };
      const abfrage = (name, zustand) => ({
        limit: (anzahl) => abfrage(name, {...zustand, limit: anzahl}),
        startAfter: (id) => abfrage(name, {...zustand, startAfter: id}),
        get: async () => {
          abfragen.push(zustand);
          const ids = Object.keys(store[name] || {}).sort();
          const ab = zustand.startAfter == null ? ids : ids.filter((id) => id > zustand.startAfter);
          const docs = ab.slice(0, zustand.limit).map((id) => ({id, ref: docRef(name, id), data: () => store[name][id]}));
          return {docs, size: docs.length, empty: docs.length === 0};
        },
      });
      const firestoreFactory = () => ({
        collection: (name) => ({
          doc: (id) => docRef(name, id),
          orderBy: (feld) => abfrage(name, {orderBy: feld, limit: Infinity, startAfter: null}),
          count: () => ({get: async () => ({data: () => ({count: Object.keys(store[name] || {}).length})})}),
          where: () => ({limit: () => ({get: async () => ({empty: true, docs: []})})}),
        }),
        doc: (path) => ({
          get: async () => {
            const uid = path.replace(/^users\//, '');
            return uid in userRoles ? {exists: true, data: () => ({role: userRoles[uid]})} : {exists: false, data: () => ({})};
          },
        }),
        runTransaction: async (fn) => fn({
          get: async (ref) => (ref.path in quota ?
            {exists: true, data: () => ({count: quota[ref.path]})} : {exists: false, data: () => ({})}),
          set: (ref, data) => {
            quota[ref.path] = data.count;
          },
          update: (ref) => {
            quota[ref.path] += 1;
          },
        }),
      });
      firestoreFactory.FieldValue = {serverTimestamp: () => ({}), increment: (n) => n};
      firestoreFactory.FieldPath = {documentId: () => DOC_ID};
      return firebaseAdminModule(request, {initializeApp: () => {}, firestore: firestoreFactory});
    }
    if (/^\.\.?\/nutritionNormalization$/.test(request)) return {createNutritionNormalizationUtils: () => ({})};
    if (request === '@google/genai') return {GoogleGenAI: class {}};
    if (request === 'nodemailer') return {createTransport: () => ({sendMail: async () => ({})})};
    if (request === 'sharp') {
      const chain = {rotate: () => chain, resize: () => chain, png: () => chain, toBuffer: async () => Buffer.from('')};
      return () => chain;
    }
    return originalLoad.call(this, request, parent, isMain, ...args);
  };
  try {
    return require('./index');
  } finally {
    Module._load = originalLoad;
  }
}

const auth = (uid) => ({uid, token: {firebase: {sign_in_provider: 'password'}}});
const call = (uid, data) => handlers.generateAblaufprofile({auth: uid ? auth(uid) : null, data});
const backfill = (uid, data) => handlers.backfillAblaufprofile({auth: uid ? auth(uid) : null, data});

const heute = () => new Date().toLocaleDateString('sv-SE', {timeZone: 'Europe/Berlin'});
const quotaPfad = (uid) => `aiAblaufprofilLimits/${uid}_${heute()}`;

const ROTKOHL = {
  title: 'Kirsch-Rotkohl',
  portionen: 6,
  ingredients: ['1 Rotkohl', '200 g Kirschen', '1 Vanilleschote'],
  steps: [
    {type: 'heading', text: 'Vorbereiten'},
    'Rotkohl fein hobeln.',
    'Im Topf anschwitzen und 60 Minuten schmoren.',
    'Kirschen und Vanille unterheben.',
  ],
  authorId: 'edit-1',
  groupId: 'pub',
};

const kurz = (de) => ({de, en: `${de} (en)`, fr: `${de} (fr)`});
const ABSCHNITT = {grad: null, heizart: null, griffStart: null, griffEnde: null, empfindlich: [], vorab: false};
const ANTWORT = {
  abschnitte: [
    {...ABSCHNITT, id: 'a1', kurz: kurz('Rotkohl hobeln'), schritte: [1], minuten: 15, haende: true,
      betreuung: 'dauernd', geraet: 'keins', nach: [], wartetHoechstens: 60, quelle: 'geschaetzt'},
    {...ABSCHNITT, id: 'a2', kurz: kurz('Rotkohl schmoren'), schritte: [2], minuten: 60, haende: false,
      betreuung: 'ab_und_zu', geraet: 'herd', nach: ['a1'], wartetHoechstens: 240, vorab: true,
      griffEnde: 'vom_herd', quelle: 'rezept'},
    {...ABSCHNITT, id: 'a3', kurz: kurz('Kirschen unterheben'), schritte: [3], minuten: 5, haende: true,
      betreuung: 'dauernd', geraet: 'herd', nach: ['a2'], wartetHoechstens: 240, vorab: true, quelle: 'geschaetzt'},
  ],
};

let fetchCalls;
let geminiAntwort;
const realFetch = global.fetch;

function mockGemini() {
  global.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    fetchCalls.push({url, headers: init.headers, body});
    const {status = 200, text, modelVersion} = geminiAntwort(body.contents[0].parts[0].text);
    return {
      ok: status === 200,
      status,
      json: async () => ({candidates: [{content: {parts: [{text}]}}], ...(modelVersion ? {modelVersion} : {})}),
    };
  };
}

const kiTeil = (rezept, extra = {}) => ({
  abschnitte: [{id: 'alt'}],
  inputHash: ablaufInputHash(rezept),
  portionenBasis: 6,
  schemaVersion: SCHEMA_VERSION,
  modell: 'alt',
  modellAntwort: null,
  erstelltAm: 1,
  ...extra,
});

test.beforeEach(() => {
  userRoles = {'edit-1': 'edit', 'mod-1': 'moderator', 'admin-1': 'admin', 'read-1': 'read'};
  setFails = false;
  writes = [];
  quota = {};
  fetchCalls = [];
  abfragen = [];
  store = {
    recipes: {
      rotkohl: {...ROTKOHL},
      privat: {...ROTKOHL, title: 'Listenrezept', groupId: 'liste', authorId: 'jemand'},
      leer: {...ROTKOHL, title: 'Nur Zutaten', steps: [{type: 'heading', text: 'Später'}]},
      import: {...ROTKOHL, title: 'Im Import', importStatus: 'processing'},
    },
    groups: {
      pub: {type: 'public', memberIds: []},
      liste: {type: 'private', memberIds: ['jemand']},
    },
    ablaufprofile: {},
  };
  geminiAntwort = () => ({text: JSON.stringify(ANTWORT)});
  mockGemini();
  handlers = loadHandlers();
});

test.afterEach(() => {
  global.fetch = realFetch;
});

test('generateAblaufprofile: lehnt Abgemeldete und Rollen unter edit ab, ohne Limit und ohne KI', async () => {
  await assert.rejects(() => call(null, {recipeIds: ['rotkohl']}), (e) => e.code === 'unauthenticated');
  await assert.rejects(() => call('read-1', {recipeIds: ['rotkohl']}), (e) => e.code === 'permission-denied');
  await assert.rejects(() => call('ohne-profil', {recipeIds: ['rotkohl']}), (e) => e.code === 'permission-denied');
  assert.deepEqual(quota, {});
  assert.equal(fetchCalls.length, 0);
});

test('generateAblaufprofile: prüft recipeIds (1 bis 20, ohne Schrägstrich)', async () => {
  const zuViele = Array.from({length: 21}, (_, i) => `r${i}`);
  for (const recipeIds of [undefined, [], zuViele, [''], [5], ['a/b']]) {
    await assert.rejects(() => call('edit-1', {recipeIds}), (e) => e.code === 'invalid-argument');
  }
  assert.equal(fetchCalls.length, 0);
});

test('schätzt ein Rezept, schreibt nur den Teil ki in ablaufprofile, nicht das Rezept, und zählt das Limit', async () => {
  const ergebnis = await call('edit-1', {recipeIds: ['rotkohl']});

  assert.equal(fetchCalls.length, 1);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].path, 'ablaufprofile/rotkohl');
  assert.deepEqual(writes[0].optionen, {merge: true});
  assert.deepEqual(Object.keys(writes[0].data), ['ki', 'fehlversuch']);
  assert.equal(writes[0].data.fehlversuch, null);
  const {ki} = writes[0].data;
  assert.deepEqual({...ki, abschnitte: [], erstelltAm: 0}, {
    abschnitte: [],
    inputHash: ablaufInputHash(ROTKOHL),
    portionenBasis: 6,
    schemaVersion: SCHEMA_VERSION,
    modell: modellFuer('text').name,
    modellAntwort: null,
    erstelltAm: 0,
  });
  // Der Code setzt die Grenze, nicht die KI: erhitzt höchstens 120 Minuten ungekühlt.
  assert.deepEqual(ki.abschnitte.map((a) => [a.id, a.wartetHoechstens, a.quelle]), [
    ['a1', 60, 'geschaetzt'], ['a2', 120, 'rezept'], ['a3', 120, 'geschaetzt'],
  ]);
  assert.deepEqual(ergebnis.profile, {rotkohl: {teil: 'ki', ...ki}});
  assert.deepEqual(ergebnis.fehlgeschlagen, []);
  assert.equal(quota[quotaPfad('edit-1')], 1);
  assert.equal(ergebnis.dailyLimit, 500);
  assert.equal(ergebnis.remainingRequests, 499);
});

test('fragt das Modell für Textaufgaben, ohne Sampling-Parameter, mit Antwortschema und nummerierten Schritten', async () => {
  geminiAntwort = () => ({text: JSON.stringify(ANTWORT), modelVersion: 'gemini-umgeleitet-001'});
  await call('edit-1', {recipeIds: ['rotkohl']});
  const {body, headers, url} = fetchCalls[0];
  const modell = modellFuer('text');
  assert.ok(url.endsWith(`/models/${modell.name}:generateContent`));
  assert.equal(headers['x-goog-api-key'], 'test-secret');
  for (const veraltet of ['temperature', 'topK', 'topP']) assert.equal(veraltet in body.generationConfig, false, veraltet);
  assert.deepEqual(body.generationConfig.thinkingConfig, {thinkingLevel: modell.denkstufe});
  assert.equal(body.generationConfig.responseMimeType, 'application/json');
  const abschnitt = body.generationConfig.responseSchema.properties.abschnitte.items;
  assert.ok(abschnitt.properties.geraet.enum.includes('kuehlschrank'));
  assert.ok(abschnitt.properties.empfindlich.items.enum.includes('ei'));
  const prompt = body.contents[0].parts[0].text;
  assert.match(prompt, /Kirsch-Rotkohl/);
  assert.match(prompt, /"ueberschrift":"Vorbereiten"/);
  assert.match(prompt, /"nr":2,"text":"Im Topf anschwitzen und 60 Minuten schmoren\."/);
  assert.equal(writes[0].data.ki.modellAntwort, 'gemini-umgeleitet-001');
});

test('unverändertes Rezept: kein KI-Aufruf, kein Limit, der geltende Teil kommt zurück', async () => {
  store.ablaufprofile.rotkohl = {ki: kiTeil(ROTKOHL)};
  const ergebnis = await call('edit-1', {recipeIds: ['rotkohl']});
  assert.equal(fetchCalls.length, 0);
  assert.deepEqual(quota, {});
  assert.deepEqual(writes, []);
  assert.deepEqual(ergebnis.uebersprungen, ['rotkohl']);
  assert.equal(ergebnis.profile.rotkohl.teil, 'ki');

  // Die Bestätigung des Autors geht vor, auch wenn die Schätzung veraltet ist.
  store.ablaufprofile.rotkohl = {ki: kiTeil(ROTKOHL, {inputHash: 'alt'}), autor: kiTeil(ROTKOHL, {bestaetigtVon: 'edit-1'})};
  const zweites = await call('edit-1', {recipeIds: ['rotkohl']});
  assert.equal(fetchCalls.length, 0);
  assert.equal(zweites.profile.rotkohl.teil, 'autor');
  assert.equal(zweites.profile.rotkohl.bestaetigtVon, 'edit-1');
});

test('geändertes Rezept: neu schätzen, der Teil autor bleibt unberührt', async () => {
  const autor = kiTeil({...ROTKOHL, title: 'Vorher'}, {bestaetigtVon: 'edit-1'});
  store.ablaufprofile.rotkohl = {ki: kiTeil({...ROTKOHL, title: 'Vorher'}), autor};
  await call('edit-1', {recipeIds: ['rotkohl']});
  assert.equal(fetchCalls.length, 1);
  assert.equal('autor' in writes[0].data, false);
  assert.deepEqual(store.ablaufprofile.rotkohl.autor, autor);
  assert.equal(store.ablaufprofile.rotkohl.ki.inputHash, ablaufInputHash(ROTKOHL));
});

test('ungültige Antwort: verworfen, als Fehlversuch vermerkt, derselbe Inhalt wird nicht erneut geschätzt', async () => {
  const kaputt = structuredClone(ANTWORT);
  kaputt.abschnitte[1].nach = ['a9'];
  geminiAntwort = () => ({text: JSON.stringify(kaputt)});
  const ergebnis = await call('edit-1', {recipeIds: ['rotkohl']});
  assert.deepEqual(ergebnis.fehlerGruende, {rotkohl: 'kiUngueltig'});
  assert.equal(writes.length, 1);
  assert.deepEqual(Object.keys(writes[0].data), ['fehlversuch']);
  assert.deepEqual({...writes[0].data.fehlversuch, am: 0}, {
    inputHash: ablaufInputHash(ROTKOHL), schemaVersion: SCHEMA_VERSION, fehler: 'nach',
    modell: modellFuer('text').name, modellAntwort: null, am: 0,
  });
  assert.equal(quota[quotaPfad('edit-1')], 1);

  const zweites = await call('edit-1', {recipeIds: ['rotkohl']});
  assert.equal(fetchCalls.length, 1);
  assert.deepEqual(zweites.fehlerGruende, {rotkohl: 'fehlversuch'});
  assert.equal(quota[quotaPfad('edit-1')], 1);

  // Nach einer Änderung am Rezept gilt der Fehlversuch nicht mehr.
  store.recipes.rotkohl = {...ROTKOHL, title: 'Kirsch-Rotkohl mit Zimt'};
  geminiAntwort = () => ({text: JSON.stringify(ANTWORT)});
  const drittes = await call('edit-1', {recipeIds: ['rotkohl']});
  assert.equal(fetchCalls.length, 2);
  assert.equal(drittes.profile.rotkohl.teil, 'ki');
  assert.equal(store.ablaufprofile.rotkohl.fehlversuch, null);
});

test('keine JSON-Antwort zählt als Fehlversuch, ein Dienstfehler nicht', async () => {
  geminiAntwort = () => ({text: '{abgeschnitten'});
  await call('edit-1', {recipeIds: ['rotkohl']});
  assert.equal(store.ablaufprofile.rotkohl.fehlversuch.fehler, 'json');

  delete store.ablaufprofile.rotkohl;
  writes = [];
  geminiAntwort = () => ({status: 503, text: ''});
  const ergebnis = await call('edit-1', {recipeIds: ['rotkohl']});
  assert.deepEqual(ergebnis.fehlerGruende, {rotkohl: 'kiFehler'});
  assert.deepEqual(writes, []);
});

test('ohne Schritte, im Import, nicht vorhanden oder nicht sichtbar: kein KI-Aufruf, kein Limit', async () => {
  const ergebnis = await call('edit-1', {recipeIds: ['leer', 'import', 'fehlt', 'privat']});
  assert.deepEqual(ergebnis.fehlerGruende, {
    leer: 'keineSchritte', import: 'importLaeuft', fehlt: 'nichtGefunden', privat: 'keinZugriff',
  });
  assert.equal(fetchCalls.length, 0);
  assert.deepEqual(quota, {});

  const alsAdmin = await call('admin-1', {recipeIds: ['privat']});
  assert.equal(alsAdmin.profile.privat.teil, 'ki');
  assert.equal(alsAdmin.dailyLimit, 5000);
});

test('Tageslimit: der Rest wird als tageslimit gemeldet, erschöpft ohne Übersprungenes: resource-exhausted', async () => {
  store.recipes.zweites = {...ROTKOHL, title: 'Zweiter Rotkohl'};
  quota[quotaPfad('edit-1')] = 499;
  const ergebnis = await call('edit-1', {recipeIds: ['rotkohl', 'zweites']});
  assert.deepEqual(Object.keys(ergebnis.profile), ['rotkohl']);
  assert.deepEqual(ergebnis.fehlerGruende, {zweites: 'tageslimit'});
  assert.equal(fetchCalls.length, 1);

  await assert.rejects(() => call('edit-1', {recipeIds: ['zweites']}), (e) => e.code === 'resource-exhausted');
  assert.equal(fetchCalls.length, 1);
});

test('Speicherfehler wird je Rezept gemeldet', async () => {
  setFails = true;
  const ergebnis = await call('edit-1', {recipeIds: ['rotkohl']});
  assert.deepEqual(ergebnis.fehlerGruende, {rotkohl: 'speichern'});
});

test('backfillAblaufprofile: nur Admins, prüft die Eingabe', async () => {
  await assert.rejects(() => backfill(null, {}), (e) => e.code === 'unauthenticated');
  for (const uid of ['edit-1', 'mod-1']) {
    await assert.rejects(() => backfill(uid, {}), (e) => e.code === 'permission-denied');
  }
  for (const data of [{cursor: 'a/b'}, {cursor: ''}, {anzahl: 0}, {anzahl: 21}, {anzahl: 1.5}, {fehlversucheWiederholen: 'ja'}]) {
    await assert.rejects(() => backfill('admin-1', data), (e) => e.code === 'invalid-argument');
  }
  assert.equal(fetchCalls.length, 0);
  assert.deepEqual(abfragen, []);
});

test('backfillAblaufprofile: schätzt fehlende, überspringt aktuelle und nicht schätzbare, macht am Cursor weiter', async () => {
  store.ablaufprofile.privat = {ki: kiTeil(store.recipes.privat)};
  const erste = await backfill('admin-1', {anzahl: 3});
  // Seite nach ID: import, leer, privat – nichts davon braucht eine Schätzung.
  assert.deepEqual(abfragen[0], {orderBy: DOC_ID, limit: 3, startAfter: null});
  assert.equal(erste.geprueft, 3);
  assert.equal(erste.neu, 0);
  assert.equal(erste.uebersprungen, 3);
  assert.equal(erste.gesamt, 4);
  assert.equal(erste.naechsterCursor, 'privat');
  assert.equal(erste.fertig, false);
  assert.equal(fetchCalls.length, 0);

  const zweite = await backfill('admin-1', {cursor: 'privat', anzahl: 3});
  assert.equal(zweite.neu, 1);
  assert.equal(zweite.fertig, true);
  assert.equal(zweite.naechsterCursor, null);
  assert.equal(zweite.gesamt, null);
  assert.equal(store.ablaufprofile.rotkohl.ki.inputHash, ablaufInputHash(ROTKOHL));
  assert.equal(quota[quotaPfad('admin-1')], 1);
});

test('backfillAblaufprofile: Fehlversuche nur auf Wunsch wiederholen', async () => {
  store.recipes = {rotkohl: {...ROTKOHL}};
  store.ablaufprofile.rotkohl = {fehlversuch: {inputHash: ablaufInputHash(ROTKOHL), schemaVersion: SCHEMA_VERSION, fehler: 'nach'}};
  const ohne = await backfill('admin-1', {});
  assert.equal(ohne.uebersprungen, 1);
  assert.equal(fetchCalls.length, 0);

  const mit = await backfill('admin-1', {fehlversucheWiederholen: true});
  assert.equal(mit.neu, 1);
  assert.equal(fetchCalls.length, 1);
  assert.equal(store.ablaufprofile.rotkohl.fehlversuch, null);
});

test('loescheAblaufprofil: löscht das Profil nur mit dem Rezept', async () => {
  store.ablaufprofile.rotkohl = {ki: kiTeil(ROTKOHL)};
  const snap = (exists) => ({exists, id: 'rotkohl'});
  await handlers.loescheAblaufprofil({params: {recipeId: 'rotkohl'}, data: {before: snap(true), after: snap(true)}});
  await handlers.loescheAblaufprofil({params: {recipeId: 'rotkohl'}, data: {before: snap(false), after: snap(true)}});
  assert.deepEqual(writes, []);
  await handlers.loescheAblaufprofil({params: {recipeId: 'rotkohl'}, data: {before: snap(true), after: snap(false)}});
  assert.deepEqual(writes, [{path: 'ablaufprofile/rotkohl', delete: true}]);
  assert.equal('rotkohl' in store.ablaufprofile, false);
});
