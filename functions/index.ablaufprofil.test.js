// Ablaufprofil (docs/vorhaben/abendplaner.md, Paket 6 PR 2 und 3): generateAblaufprofile, backfillAblaufprofile,
// loescheAblaufprofil und bestaetigeAblaufprofil. Geprüft wird serverseitig: Rolle ab edit, Sichtbarkeit,
// Tageslimit je geschätztem Rezept, kein KI-Aufruf bei unverändertem Rezept, Verwerfen ungültiger Antworten samt
// Fehlversuch, dass die Schätzung den Teil `autor` nie anfasst und die Bestätigung nur Minuten ändert. Paket A: der zweite
// Versuch bei Mängeln und ergaenzeAblaufStufen („Ablauf ergänzen“); was dort eingesetzt wird, prüft ablaufErgaenzen.test.js.
// Paket I: Vorschau und Lauf von „Ablaufprofile nachtragen“; welches Rezept was braucht, prüft ablaufStand.test.js.

const test = require('node:test');
const assert = require('node:assert/strict');
const {ablaufInputHash, pruefeAblaufprofil, ANWEISUNG_STAND, SCHEMA_VERSION} = require('./shared/ablaufprofil');
const {modellFuer} = require('./shared/geminiConfig');
const {isFirebaseAdminRequest, firebaseAdminModule} = require('./testSupport');

const DOC_ID = '__name__';

let userRoles;
let store;
let quota;
let writes;
let verbrauch;
let setFails;
let updateFehler;
let abfragen;
let handlers;

function loadHandlers() {
  require('./testSupport').purgeFunctionsCache();
  const Module = require('module');
  const originalLoad = Module._load;

  Module._load = function(request, parent, isMain, ...args) {
    if (request === 'firebase-functions/v2/https') {
      class MockHttpsError extends Error {
        constructor(code, message, details) {
          super(message);
          this.code = code;
          this.details = details;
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
            return {exists: data !== undefined, id, ref, updateTime: `stand-${id}`, data: () => data};
          },
          set: async (data, optionen) => {
            if (name === 'kiVerbrauchTage') return verbrauch.push(...Object.keys(data.zwecke));
            if (setFails) throw Object.assign(new Error('unavailable'), {code: 'unavailable'});
            writes.push({path: `${name}/${id}`, data, optionen});
            store[name] = store[name] || {};
            store[name][id] = optionen?.merge ? {...(store[name][id] || {}), ...data} : data;
          },
          update: async (data, vorbedingung) => {
            if (updateFehler) throw Object.assign(new Error('update'), {code: updateFehler});
            writes.push({path: `${name}/${id}`, data, vorbedingung, update: true});
            const danach = structuredClone(store[name][id]);
            for (const [pfad, wert] of Object.entries(data)) {
              const [feld, darin] = pfad.split('.');
              if (darin) danach[feld][darin] = wert;
              else danach[feld] = wert;
            }
            store[name][id] = danach;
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
const backfill = (uid, data) => handlers.backfillAblaufprofile({auth: uid ? auth(uid) : null, data: {stand: ANWEISUNG_STAND, ...data}});
const vorschau = (data) => handlers.backfillAblaufprofile({auth: auth('admin-1'), data: {vorschau: true, ...data}});
const ergaenze = (uid, data) => handlers.ergaenzeAblaufStufen({auth: uid ? auth(uid) : null, data});
const bestaetige = (uid, data) => handlers.bestaetigeAblaufprofil({auth: uid ? auth(uid) : null, data});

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
const ABSCHNITT = {
  grad: null, heizart: null, griffStart: null, griffEnde: null, empfindlich: [], heissServiert: true, rezepte: [], schneiden: false,
};
const ANTWORT = {
  abschnitte: [
    {...ABSCHNITT, id: 'a1', kurz: kurz('Rotkohl hobeln'), schritte: [1], minuten: 15, haende: true,
      betreuung: 'dauernd', geraet: 'keins', nach: [], art: 'roh_vorbereitet', quelle: 'geschaetzt', schneiden: true},
    {...ABSCHNITT, id: 'a2', kurz: kurz('Rotkohl schmoren'), schritte: [2], minuten: 60, haende: false,
      betreuung: 'ab_und_zu', geraet: 'herd', nach: ['a1'], art: 'suppe_sud_oder_schmorgericht',
      griffEnde: 'vom_herd', quelle: 'rezept'},
    {...ABSCHNITT, id: 'a3', kurz: kurz('Kirschen unterheben'), schritte: [3], minuten: 5, haende: true,
      betreuung: 'dauernd', geraet: 'herd', nach: ['a2'], art: 'suppe_sud_oder_schmorgericht', quelle: 'geschaetzt'},
  ],
};

let fetchCalls;
let geminiAntwort;
let namenCalls;
let namenAntwort;
const realFetch = global.fetch;

/**
 * geminiAntwort(prompt, nachfrage): nachfrage nur beim zweiten Versuch; `teile` statt `text`, wenn die Antwort in Stücken kommt. Die Frage
 * nach den Namen der Teilerzeugnisse läuft getrennt über namenCalls und namenAntwort.
 */
function mockGemini() {
  global.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    const nachNamen = 'namen' in body.generationConfig.responseSchema.properties;
    (nachNamen ? namenCalls : fetchCalls).push({url, headers: init.headers, body});
    const {status = 200, text, teile = [text], modelVersion} = (nachNamen ? namenAntwort : geminiAntwort)(body.contents[0].parts[0].text, body.contents[2]?.parts[0].text);
    return {
      ok: status === 200,
      status,
      json: async () => ({candidates: [{content: {parts: teile.map((teil) => ({text: teil}))}}], ...(modelVersion ? {modelVersion} : {})}),
    };
  };
}

// Gespeicherte Abschnitte, die die aktuelle Prüfung bestehen: Ein geltender Teil wird vor dem Überspringen
// erneut geprüft (verschärfte Regeln ohne neue Schema-Version).
const OHNE_NAMEN = pruefeAblaufprofil(ANTWORT, ROTKOHL).abschnitte;
const NAMEN = {a1: 'Rotkohlstreifen', a2: 'Geschmorter Rotkohl', a3: 'Kirsch-Rotkohl'};
const mitNamen = (abschnitte) => abschnitte.map((x) => ({...x, ergebnis: kurz(NAMEN[x.id])}));
const GEPRUEFT = mitNamen(OHNE_NAMEN);
/** Antwortet mit einem Namen für jeden Abschnitt im Prompt. */
const nenntNamen = (prompt) => ({text: JSON.stringify({
  namen: JSON.parse(prompt.split('REZEPT:\n')[1]).abschnitte.map(({id}) => ({id, ...kurz(NAMEN[id] ?? `Name ${id}`)})),
})});

const kiTeil = (rezept, extra = {}) => ({
  abschnitte: GEPRUEFT,
  arbeitFehlt: [],
  handgriffe: [],
  inputHash: ablaufInputHash(rezept),
  portionenBasis: 6,
  schemaVersion: SCHEMA_VERSION,
  anweisungStand: ANWEISUNG_STAND,
  modell: 'alt',
  modellAntwort: null,
  erstelltAm: 1,
  ...extra,
});

test.beforeEach(() => {
  userRoles = {'edit-1': 'edit', 'edit-2': 'edit', 'mod-1': 'moderator', 'admin-1': 'admin', 'read-1': 'read'};
  setFails = false;
  updateFehler = null;
  writes = [];
  verbrauch = [];
  quota = {};
  fetchCalls = [];
  namenCalls = [];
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
  namenAntwort = () => ({status: 503});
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
  assert.deepEqual(verbrauch, ['ablaufprofil', 'ablaufNamen']);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].path, 'ablaufprofile/rotkohl');
  assert.deepEqual(writes[0].optionen, {merge: true});
  assert.deepEqual(Object.keys(writes[0].data), ['ki', 'fehlversuch']);
  assert.equal(writes[0].data.fehlversuch, null);
  const {ki} = writes[0].data;
  assert.deepEqual({...ki, abschnitte: [], erstelltAm: 0}, {
    abschnitte: [],
    arbeitFehlt: [],
    handgriffe: [],
    inputHash: ablaufInputHash(ROTKOHL),
    portionenBasis: 6,
    schemaVersion: SCHEMA_VERSION,
    anweisungStand: ANWEISUNG_STAND,
    modell: modellFuer('import').name,
    modellAntwort: null,
    erstelltAm: 0,
    minutenGemerktAm: null,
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

test('fragt das stärkere Modell wie beim Import, ohne Sampling-Parameter, mit Antwortschema und nummerierten Schritten', async () => {
  geminiAntwort = () => ({text: JSON.stringify(ANTWORT), modelVersion: 'gemini-umgeleitet-001'});
  await call('edit-1', {recipeIds: ['rotkohl']});
  const {body, headers, url} = fetchCalls[0];
  const modell = modellFuer('import');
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

// Ein Ablauf von vor dem 25.12.2026: ohne Wartestufen und Namen, und ohne Angabe, nach welcher Anweisung er entstanden ist
const OHNE_STUFEN = OHNE_NAMEN.map(({stufe: _stufe, heissWeiter: _heissWeiter, ...abschnitt}) => ({...abschnitt, wartetHoechstens: 60}));
const alterTeil = (rezept, extra) => {
  const {arbeitFehlt: _arbeitFehlt, handgriffe: _handgriffe, anweisungStand: _anweisungStand, ...teil} =
    kiTeil(rezept, {abschnitte: OHNE_STUFEN, ...extra});
  return teil;
};

test('Ablauf nach einer älteren Anweisung: gilt weiter, das Schätzen fragt die KI nicht', async () => {
  store.ablaufprofile.rotkohl = {ki: alterTeil(ROTKOHL), autor: alterTeil(ROTKOHL, {bestaetigtVon: 'edit-1'})};
  const ergebnis = await call('edit-1', {recipeIds: ['rotkohl']});
  assert.deepEqual(ergebnis.uebersprungen, ['rotkohl']);
  assert.deepEqual(ergebnis.profile.rotkohl.abschnitte, OHNE_STUFEN);
  assert.equal(fetchCalls.length, 0);
  assert.deepEqual(writes, []);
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
    art: 'schaetzen', inputHash: ablaufInputHash(ROTKOHL), schemaVersion: SCHEMA_VERSION, anweisungStand: ANWEISUNG_STAND, fehler: 'nach',
    detail: null, antwortText: JSON.stringify(kaputt), modell: modellFuer('import').name, modellAntwort: null, am: 0,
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

test('Fehlversuch hält fest, was fehlte, und den Anfang der Antwort, gekürzt', async () => {
  store.recipes.rotkohl = {...ROTKOHL, ingredients: [...ROTKOHL.ingredients, '1 Entenbrust', '100 ml Sahne']};
  geminiAntwort = () => ({text: JSON.stringify({...ANTWORT, notiz: 'x'.repeat(30000)})});
  await call('edit-1', {recipeIds: ['rotkohl']});
  const {fehlversuch} = store.ablaufprofile.rotkohl;
  assert.equal(fehlversuch.fehler, 'gruppe_fehlt');
  assert.deepEqual(fehlversuch.detail, ['gefluegel', 'sahne']);
  assert.equal(fehlversuch.antwortText.length, 20000);
  assert.ok(fehlversuch.antwortText.startsWith('{"abschnitte":'));
});

test('Verlinktes Rezept: Kennung im Prompt, recipeId im Profil, Bestätigen prüft den gespeicherten Teil', async () => {
  store.recipes.rotkohl = {...ROTKOHL, ingredients: [...ROTKOHL.ingredients, '100 ml #recipe:sirup01:Kirschsirup']};
  let prompt = '';
  geminiAntwort = (text) => {
    prompt = text;
    const antwort = structuredClone(ANTWORT);
    antwort.abschnitte[2].rezepte = ['r1'];
    return {text: JSON.stringify(antwort)};
  };
  const ergebnis = await call('edit-1', {recipeIds: ['rotkohl']});
  assert.deepEqual(ergebnis.fehlgeschlagen, []);
  assert.match(prompt, /100 ml Kirschsirup \(eigenes Rezept r1\)/);
  assert.doesNotMatch(prompt, /sirup01/);
  assert.deepEqual(store.ablaufprofile.rotkohl.ki.abschnitte.map((a) => a.rezepte), [[], [], ['sirup01']]);

  const bestaetigt = await bestaetige('edit-1', {
    recipeId: 'rotkohl', inputHash: ablaufInputHash(store.recipes.rotkohl), minuten: {a3: 7},
  });
  assert.deepEqual(bestaetigt.profil.abschnitte.map((a) => [a.minuten, a.rezepte]), [[15, []], [60, []], [7, ['sirup01']]]);
});

test('Verlinktes Rezept, das kein Abschnitt braucht: verworfen, der Titel steht im Fehlversuch', async () => {
  store.recipes.rotkohl = {...ROTKOHL, ingredients: [...ROTKOHL.ingredients, '100 ml #recipe:sirup01:Kirschsirup']};
  const ergebnis = await call('edit-1', {recipeIds: ['rotkohl']});
  assert.deepEqual(ergebnis.fehlgeschlagen, ['rotkohl']);
  const {fehlversuch} = store.ablaufprofile.rotkohl;
  assert.equal(fehlversuch.fehler, 'rezept_fehlt');
  assert.deepEqual(fehlversuch.detail, ['Kirschsirup']);
});

test('Gänseschmalz ist kein Geflügel: die Schätzung wird nicht verworfen', async () => {
  store.recipes.rotkohl = {...ROTKOHL, ingredients: [...ROTKOHL.ingredients, '2 EL Gänseschmalz']};
  const ergebnis = await call('edit-1', {recipeIds: ['rotkohl']});
  assert.deepEqual(ergebnis.fehlgeschlagen, []);
  assert.equal(ergebnis.profile.rotkohl.teil, 'ki');
});

/** Vermerk über eine Antwort, die nach der aktuellen Anweisung verworfen wurde. */
const fehlversuch = (rezept, extra) => ({
  art: 'schaetzen', inputHash: ablaufInputHash(rezept), schemaVersion: SCHEMA_VERSION, anweisungStand: ANWEISUNG_STAND, fehler: 'nach', ...extra,
});

test('Fehlversuch erneut schätzen: nur Admins, sonst wie gehabt kein KI-Aufruf', async () => {
  store.ablaufprofile.rotkohl = {fehlversuch: fehlversuch(ROTKOHL)};
  for (const uid of ['edit-1', 'mod-1']) {
    await assert.rejects(() => call(uid, {recipeIds: ['rotkohl'], fehlversucheWiederholen: true}),
        (e) => e.code === 'permission-denied', uid);
  }
  await assert.rejects(() => call('admin-1', {recipeIds: ['rotkohl'], fehlversucheWiederholen: 'ja'}),
      (e) => e.code === 'invalid-argument');
  assert.equal(fetchCalls.length, 0);
  assert.deepEqual(quota, {});

  const ohne = await call('admin-1', {recipeIds: ['rotkohl']});
  assert.deepEqual(ohne.fehlerGruende, {rotkohl: 'fehlversuch'});
  assert.equal(fetchCalls.length, 0);

  const mit = await call('admin-1', {recipeIds: ['rotkohl'], fehlversucheWiederholen: true});
  assert.equal(fetchCalls.length, 1);
  assert.equal(mit.profile.rotkohl.teil, 'ki');
  assert.equal(store.ablaufprofile.rotkohl.fehlversuch, null);
  assert.equal(quota[quotaPfad('admin-1')], 1);

  // Ein geltender Teil bleibt auch mit der Option unangetastet: kein zweiter Aufruf.
  const danach = await call('admin-1', {recipeIds: ['rotkohl'], fehlversucheWiederholen: true});
  assert.equal(fetchCalls.length, 1);
  assert.deepEqual(danach.uebersprungen, ['rotkohl']);
});

test('Neu schätzen: nur Admins; ersetzt eine geltende Schätzung samt Bestätigung, eine verworfene Antwort nichts', async () => {
  const hash = ablaufInputHash(ROTKOHL);
  const alt = await mitSchaetzung();
  await bestaetige('edit-1', {recipeId: 'rotkohl', inputHash: hash, minuten: {a1: 25}});
  writes = [];
  for (const uid of ['edit-1', 'mod-1']) {
    await assert.rejects(() => call(uid, {recipeIds: ['rotkohl'], neuSchaetzen: true}), (e) => e.code === 'permission-denied', uid);
  }
  await assert.rejects(() => call('admin-1', {recipeIds: ['rotkohl'], neuSchaetzen: 'ja'}), (e) => e.code === 'invalid-argument');
  assert.equal(fetchCalls.length, 0);
  assert.deepEqual(writes, []);

  // Ohne die Option gilt die Bestätigung, kein KI-Aufruf.
  const ohne = await call('admin-1', {recipeIds: ['rotkohl']});
  assert.deepEqual(ohne.uebersprungen, ['rotkohl']);
  assert.equal(fetchCalls.length, 0);

  // Verworfene neue Antwort: Schätzung und Bestätigung bleiben, der Fehlversuch ist vermerkt.
  const kaputt = structuredClone(ANTWORT);
  kaputt.abschnitte[1].nach = ['a9'];
  geminiAntwort = () => ({text: JSON.stringify(kaputt)});
  const verworfen = await call('admin-1', {recipeIds: ['rotkohl'], neuSchaetzen: true});
  assert.deepEqual(verworfen.fehlerGruende, {rotkohl: 'kiUngueltig'});
  assert.deepEqual(store.ablaufprofile.rotkohl.ki, alt);
  assert.equal(store.ablaufprofile.rotkohl.autor.abschnitte[0].minuten, 25);
  assert.equal(store.ablaufprofile.rotkohl.fehlversuch.fehler, 'nach');

  // Gültige neue Antwort: neue Schätzung, Bestätigung und Fehlversuch weg; auch über einen Fehlversuch hinweg.
  const besser = structuredClone(ANTWORT);
  besser.abschnitte[0].minuten = 18;
  geminiAntwort = () => ({text: JSON.stringify(besser)});
  const neu = await call('admin-1', {recipeIds: ['rotkohl'], neuSchaetzen: true});
  assert.equal(fetchCalls.length, 2);
  assert.equal(neu.profile.rotkohl.teil, 'ki');
  assert.equal(neu.profile.rotkohl.abschnitte[0].minuten, 18);
  const {ki, autor, fehlversuch} = store.ablaufprofile.rotkohl;
  assert.equal(ki.abschnitte[0].minuten, 18);
  assert.equal(autor, null);
  assert.equal(fehlversuch, null);
  assert.equal(quota[quotaPfad('admin-1')], 2);
});

test('Verschärfte Regeln: ein geltender Teil, der sie nicht erfüllt, wird einmal neu geschätzt', async () => {
  // Wie der Rehrücken am 21.12.2026: die Wartezeit in einem Abschnitt mit Händen im Kühlschrank.
  namenAntwort = nenntNamen;
  const regelwidrig = structuredClone(GEPRUEFT);
  Object.assign(regelwidrig[1], {haende: true, geraet: 'kuehlschrank', betreuung: 'dauernd', griffEnde: null});
  const autor = kiTeil(ROTKOHL, {abschnitte: regelwidrig, bestaetigtVon: 'edit-1', bestaetigtAm: 5});
  store.ablaufprofile.rotkohl = {ki: kiTeil(ROTKOHL, {abschnitte: regelwidrig}), autor};

  // Die Bestätigung erfüllt die Regeln nicht: neue Schätzung, sie ersetzt auch die Bestätigung.
  const ergebnis = await call('edit-1', {recipeIds: ['rotkohl']});
  assert.equal(fetchCalls.length, 1);
  assert.equal(ergebnis.profile.rotkohl.teil, 'ki');
  assert.deepEqual(ergebnis.autorVerworfen, ['rotkohl']);
  assert.equal(store.ablaufprofile.rotkohl.autor, null);
  assert.deepEqual(store.ablaufprofile.rotkohl.ki.abschnitte, GEPRUEFT);
  // Danach gilt die neue Schätzung: kein weiterer Aufruf.
  const zweites = await call('edit-1', {recipeIds: ['rotkohl']});
  assert.equal(fetchCalls.length, 1);
  assert.deepEqual(zweites.uebersprungen, ['rotkohl']);
  assert.deepEqual(zweites.autorVerworfen, []);

  // Eine ältere Bestätigung (anderer Rezeptstand) bleibt für die Vorschläge in „Ablauf prüfen“.
  const alterStand = kiTeil({...ROTKOHL, title: 'Vorher'}, {bestaetigtVon: 'edit-1'});
  store.ablaufprofile.rotkohl = {ki: kiTeil(ROTKOHL, {abschnitte: regelwidrig}), autor: alterStand};
  const mitAltem = await call('edit-1', {recipeIds: ['rotkohl']});
  assert.equal(fetchCalls.length, 2);
  assert.deepEqual(mitAltem.autorVerworfen, []);
  assert.deepEqual(store.ablaufprofile.rotkohl.autor, alterStand);

  // Ist die neue Antwort für diesen Inhalt schon verworfen worden, bleibt es bei einem Aufruf.
  const kaputt = structuredClone(ANTWORT);
  kaputt.abschnitte[1].nach = ['a9'];
  geminiAntwort = () => ({text: JSON.stringify(kaputt)});
  store.ablaufprofile.rotkohl = {ki: kiTeil(ROTKOHL, {abschnitte: regelwidrig})};
  const verworfen = await call('edit-1', {recipeIds: ['rotkohl']});
  assert.deepEqual(verworfen.fehlerGruende, {rotkohl: 'kiUngueltig'});
  const danach = await call('edit-1', {recipeIds: ['rotkohl']});
  assert.deepEqual(danach.fehlerGruende, {rotkohl: 'fehlversuch'});
  assert.equal(fetchCalls.length, 3);
});

test('Verschärfte Regeln: verworfene Namen oder Ergänzungen sperren die Schätzung nicht, eine verworfene Schätzung schon', async () => {
  const regelwidrig = GEPRUEFT.map((abschnitt) => (abschnitt.id === 'a2' ? {...abschnitt, minuten: 30} : abschnitt));
  for (const [art, aufrufe] of [['benennen', 1], ['ergaenzen', 1], ['schaetzen', 0]]) {
    fetchCalls = [];
    store.ablaufprofile.rotkohl = {ki: kiTeil(ROTKOHL, {abschnitte: regelwidrig}), fehlversuch: fehlversuch(ROTKOHL, {art})};
    await call('edit-1', {recipeIds: ['rotkohl']});
    assert.equal(fetchCalls.length, aufrufe, art);
  }
});

test('keine JSON-Antwort zählt als Fehlversuch, ein Dienstfehler nicht', async () => {
  geminiAntwort = () => ({text: '{abgeschnitten'});
  await call('edit-1', {recipeIds: ['rotkohl']});
  assert.equal(store.ablaufprofile.rotkohl.fehlversuch.fehler, 'json');
  assert.equal(store.ablaufprofile.rotkohl.fehlversuch.antwortText, '{abgeschnitten');

  delete store.ablaufprofile.rotkohl;
  writes = [];
  geminiAntwort = () => ({status: 503, text: ''});
  const ergebnis = await call('edit-1', {recipeIds: ['rotkohl']});
  assert.deepEqual(ergebnis.fehlerGruende, {rotkohl: 'kiFehler'});
  assert.deepEqual(writes, []);
});

// --- Zweiter Versuch (Paket A): nennt die Prüfung Mängel, fragt die Function einmal nach ---

// Schritt 1 „Rotkohl fein hobeln“ steht nur im Schmoren: Die Arbeit fehlt, das Profil ist trotzdem gültig.
const OHNE_HOBELN = {abschnitte: ANTWORT.abschnitte.slice(1).map((a) => (a.id === 'a2' ? {...a, schritte: [1, 2], nach: []} : a))};
const ohneKonsole = async (arbeit) => {
  const {log, error} = console;
  const zeilen = [];
  console.log = (zeile) => zeilen.push(zeile);
  console.error = (zeile) => zeilen.push(zeile);
  try {
    return {ergebnis: await arbeit(), zeilen};
  } finally {
    Object.assign(console, {log, error});
  }
};

test('Schätzung, der Handarbeit fehlt: ein zweiter Versuch im selben Gespräch, ohne zweites Mal das Limit zu zählen', async () => {
  namenAntwort = nenntNamen;
  geminiAntwort = (_prompt, nachfrage) => ({text: JSON.stringify(nachfrage ? ANTWORT : OHNE_HOBELN)});
  const {ergebnis, zeilen} = await ohneKonsole(() => call('edit-1', {recipeIds: ['rotkohl']}));
  assert.equal(fetchCalls.length, 2);
  const [erste, zweite] = fetchCalls.map(({body}) => body);
  assert.deepEqual(zweite.contents.map(({role}) => role), ['user', 'model', 'user']);
  assert.deepEqual(zweite.contents[0], erste.contents[0]);
  assert.equal(zweite.contents[1].parts[0].text, JSON.stringify(OHNE_HOBELN));
  assert.match(zweite.contents[2].parts[0].text, /^Das geht so nicht auf:\n- Schritt 1 nennt Arbeit mit den Händen \("hobeln"\)/);
  assert.deepEqual(zweite.generationConfig, erste.generationConfig);
  assert.equal(ergebnis.profile.rotkohl.abschnitte.length, 3);
  assert.deepEqual(ergebnis.profile.rotkohl.arbeitFehlt, []);
  assert.equal(quota[quotaPfad('edit-1')], 1);
  // Ins Log kommen ID und Anzahl, nichts aus dem Rezept.
  assert.deepEqual(zeilen, ['ablaufprofil: zweiter Versuch für Rezept rotkohl, offene Punkte 1 → 0']);
});

test('Zweiter Versuch hilft nicht: Das Profil gilt trotzdem, die fehlende Arbeit steht darin, einen dritten gibt es nicht', async () => {
  geminiAntwort = () => ({text: JSON.stringify(OHNE_HOBELN)});
  const {ergebnis} = await ohneKonsole(() => call('edit-1', {recipeIds: ['rotkohl']}));
  assert.equal(fetchCalls.length, 2);
  assert.deepEqual(ergebnis.fehlgeschlagen, []);
  assert.deepEqual(store.ablaufprofile.rotkohl.ki.arbeitFehlt, [{schritt: 1, woerter: ['hobeln']}]);
  assert.equal(store.ablaufprofile.rotkohl.fehlversuch, null);
});

test('Zweiter Versuch verworfen, kein JSON oder Dienstfehler: Es bleibt bei der ersten Antwort', async () => {
  namenAntwort = nenntNamen;
  const verworfen = {abschnitte: ANTWORT.abschnitte.map((a) => ({...a, minuten: 0}))};
  for (const [zweite, imLog] of [
    [{text: JSON.stringify(verworfen)}, /1 → minuten$/], [{text: 'kein JSON'}, /1 → json$/], [{status: 503}, /1 → kiFehler$/],
  ]) {
    store.ablaufprofile = {};
    fetchCalls = [];
    geminiAntwort = (_prompt, nachfrage) => (nachfrage ? zweite : {text: JSON.stringify(OHNE_HOBELN)});
    const {ergebnis, zeilen} = await ohneKonsole(() => call('edit-1', {recipeIds: ['rotkohl']}));
    assert.equal(fetchCalls.length, 2);
    assert.deepEqual(ergebnis.profile.rotkohl.abschnitte.map((a) => a.id), ['a2', 'a3']);
    assert.equal(store.ablaufprofile.rotkohl.fehlversuch, null);
    assert.match(zeilen.at(-1), imLog);
  }
});

test('Kein zweiter Versuch, wenn die Zeit nicht mehr reicht oder die erste Schätzung ganz verworfen wurde', async (t) => {
  // Beide Versuche teilen sich 60 Sekunden; unter 20 beginnt keiner mehr.
  let jetzt = Date.now();
  t.mock.method(Date, 'now', () => jetzt);
  geminiAntwort = () => {
    jetzt += 41000;
    return {text: JSON.stringify(OHNE_HOBELN)};
  };
  await ohneKonsole(() => call('edit-1', {recipeIds: ['rotkohl']}));
  assert.equal(fetchCalls.length, 1);
  assert.equal(store.ablaufprofile.rotkohl.ki.arbeitFehlt.length, 1);

  store.ablaufprofile = {};
  geminiAntwort = () => ({text: JSON.stringify({abschnitte: [{...ANTWORT.abschnitte[0], schneiden: undefined}]})});
  const {ergebnis} = await ohneKonsole(() => call('edit-1', {recipeIds: ['rotkohl']}));
  assert.deepEqual(ergebnis.fehlerGruende, {rotkohl: 'kiUngueltig'});
  assert.equal(store.ablaufprofile.rotkohl.fehlversuch.fehler, 'schneiden');
  assert.equal(fetchCalls.length, 2);
});

test('Kommt die Antwort in mehreren Stücken, gehören sie zusammen', async () => {
  namenAntwort = nenntNamen;
  const text = JSON.stringify(ANTWORT);
  geminiAntwort = () => ({teile: [text.slice(0, 100), undefined, text.slice(100)]});
  const ergebnis = await call('edit-1', {recipeIds: ['rotkohl']});
  assert.deepEqual(ergebnis.profile.rotkohl.abschnitte, GEPRUEFT);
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

// --- backfillAblaufprofile: „Ablaufprofile nachtragen“ (Paket I, Regeln vom 29.12.2026) ---

test('backfillAblaufprofile: nur Admins, prüft die Eingabe', async () => {
  await assert.rejects(() => backfill(null, {}), (e) => e.code === 'unauthenticated');
  for (const uid of ['edit-1', 'mod-1']) {
    for (const data of [{}, {vorschau: true}]) await assert.rejects(() => backfill(uid, data), (e) => e.code === 'permission-denied');
  }
  for (const data of [{cursor: 'a/b'}, {cursor: ''}, {anzahl: 0}, {anzahl: 21}, {anzahl: 1.5}, {fehlversucheWiederholen: 'ja'}]) {
    await assert.rejects(() => backfill('admin-1', data), (e) => e.code === 'invalid-argument');
  }
  assert.equal(fetchCalls.length, 0);
  assert.deepEqual(abfragen, []);
});

test('backfillAblaufprofile: startet nur mit dem Stand aus der Vorschau, ältere App-Versionen also gar nicht', async () => {
  for (const stand of [undefined, null, ANWEISUNG_STAND - 1, ANWEISUNG_STAND + 1, String(ANWEISUNG_STAND)]) {
    await assert.rejects(() => backfill('admin-1', {stand, cursor: null}), (e) => e.code === 'failed-precondition' && /lade die App neu/.test(e.message));
  }
  assert.deepEqual([abfragen, fetchCalls, quota], [[], [], {}]);
  const {stand} = await vorschau();
  assert.equal((await backfill('admin-1', {stand})).neu, 2);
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

/** Ein Bestand mit je einem Rezept für jeden Fall; „Kohl E“ und „Kohl F“ sind schon auf dem aktuellen Stand. */
function bestand() {
  const mitTitel = (title) => ({...ROTKOHL, title});
  store.recipes = {
    a_geschaetzt: mitTitel('Kohl A'), b_bestaetigt: mitTitel('Kohl B'), c_gemerkt: mitTitel('Kohl C'), d_ohne: mitTitel('Kohl D'),
    e_ohne_namen: mitTitel('Kohl E'), f_fertig: mitTitel('Kohl F'),
  };
  const {a_geschaetzt: a, b_bestaetigt: b, c_gemerkt: c, e_ohne_namen: e, f_fertig: f} = store.recipes;
  const eigene = LUECKE.map((abschnitt) => (abschnitt.id === 'a3' ? {...abschnitt, minuten: 8} : abschnitt));
  store.ablaufprofile = {
    a_geschaetzt: {ki: alterTeil(a)},
    b_bestaetigt: {ki: alterTeil(b, {abschnitte: LUECKE}), autor: alterTeil(b, {abschnitte: eigene, bestaetigtVon: 'edit-1', bestaetigtAm: 7})},
    c_gemerkt: {ki: alterTeil(c, {abschnitte: eigene, minutenGemerktAm: 5})},
    e_ohne_namen: {ki: kiTeil(e, {abschnitte: OHNE_NAMEN})},
    f_fertig: {ki: kiTeil(f)},
  };
}
/** Antwortet auf eine Schätzung mit `schaetzung`, auf eine Ergänzung mit `ergaenzung`. */
const jeFrage = (schaetzung, ergaenzung) => (prompt) => (prompt.includes('"vermisst":[') ? ergaenzung : schaetzung);
const GUTE_ANTWORTEN = jeFrage({text: JSON.stringify(ANTWORT)}, {get text() {
  return JSON.stringify(ERGAENZUNG);
}});
const zaehle = ({faelle, ruht}) => Object.fromEntries(Object.entries({...faelle, ...ruht}).filter(([, anzahl]) => anzahl > 0));

test('backfillAblaufprofile: ein Lauf bringt alles auf den aktuellen Stand, Bestätigung und Minuten bleiben, ein zweiter fragt nichts', async () => {
  bestand();
  geminiAntwort = GUTE_ANTWORTEN;
  namenAntwort = nenntNamen;

  // Die Vorschau liest nur: kein KI-Aufruf, kein Tageslimit, nichts geschrieben
  const vorher = await vorschau();
  assert.deepEqual([vorher.stand, vorher.gesamt], [ANWEISUNG_STAND, 6]);
  assert.deepEqual(zaehle(vorher), {neuSchaetzen: 1, schaetzen: 1, ergaenzen: 2, benennen: 1, aktuell: 1});
  assert.ok(vorher.dollar > 0 && vorher.dollar < 0.1);
  assert.equal(vorher.minuten, 1);
  assert.deepEqual(vorher.ansehen, []);
  assert.deepEqual([fetchCalls, namenCalls, quota, writes], [[], [], {}, []]);

  const {ergebnis: lauf, zeilen} = await ohneKonsole(() => backfill('admin-1', {}));
  assert.deepEqual([lauf.geprueft, lauf.neu, lauf.uebersprungen, lauf.fehlgeschlagen, lauf.fertig], [6, 5, 1, [], true]);
  assert.deepEqual([fetchCalls.length, namenCalls.length], [4, 5]);
  assert.equal(quota[quotaPfad('admin-1')], 5);
  // Ins Log kommen nur Zahlen
  assert.deepEqual(zeilen, ['backfillAblaufprofile: 6 geprüft, erledigt {"schaetzen":1,"neuSchaetzen":1,"ergaenzen":2,"benennen":1}, ' +
    '1 übersprungen, 0 fehlgeschlagen, fertig']);

  const {a_geschaetzt: a, b_bestaetigt: b, c_gemerkt: c, d_ohne: d, e_ohne_namen: e, f_fertig: f} = store.ablaufprofile;
  // Nur geschätzt: neu geschätzt
  assert.deepEqual([a.ki.abschnitte, a.ki.anweisungStand, a.ki.modell], [GEPRUEFT, ANWEISUNG_STAND, modellFuer('import').name]);
  // Bestätigt: nur ergänzt, die eigenen 8 Minuten, wer bestätigt hat und wann bleiben; die Schätzung daneben auch
  assert.deepEqual(b.autor.abschnitte.map(({id, minuten, neu}) => [id, minuten, neu]), [['n1', 12, true], ['a2', 60, undefined], ['a3', 8, undefined]]);
  assert.deepEqual([b.autor.bestaetigtVon, b.autor.bestaetigtAm, b.autor.anweisungStand], ['edit-1', 7, ANWEISUNG_STAND]);
  assert.deepEqual(b.ki, alterTeil(store.recipes.b_bestaetigt, {abschnitte: LUECKE}));
  // Mit gemerkten Minuten: ebenso
  assert.deepEqual(c.ki.abschnitte.map(({id, minuten}) => [id, minuten]), [['n1', 12], ['a2', 60], ['a3', 8]]);
  assert.deepEqual([c.ki.minutenGemerktAm, c.ki.modell, c.ki.anweisungStand], [5, 'alt', ANWEISUNG_STAND]);
  assert.deepEqual(d.ki.abschnitte, GEPRUEFT);
  assert.deepEqual(e.ki, kiTeil(store.recipes.e_ohne_namen));
  assert.deepEqual(f.ki, kiTeil(store.recipes.f_fertig));

  // Danach nennt die Vorschau die bestätigten mit neuen Abschnitten
  const danach = await vorschau();
  assert.deepEqual([zaehle(danach), danach.dollar, danach.minuten], [{aktuell: 6}, 0, 0]);
  assert.deepEqual(danach.ansehen, [
    {id: 'b_bestaetigt', titel: 'Kohl B', neueAbschnitte: 1}, {id: 'c_gemerkt', titel: 'Kohl C', neueAbschnitte: 1},
  ]);

  // Zweiter Lauf: kein KI-Aufruf, kein Tageslimit, nichts geschrieben
  [fetchCalls, namenCalls, writes, quota] = [[], [], [], {}];
  assert.equal((await backfill('admin-1', {})).uebersprungen, 6);
  assert.deepEqual([fetchCalls, namenCalls, writes, quota], [[], [], [], {}]);
});

test('backfillAblaufprofile: verworfene Antworten lassen den alten Ablauf stehen und zählen als Versuch, einen zweiten gibt es nicht', async () => {
  bestand();
  geminiAntwort = () => ({text: 'kein JSON'});
  namenAntwort = () => ({text: 'kein JSON'});
  const vorher = structuredClone(store.ablaufprofile);
  const {ergebnis} = await ohneKonsole(() => backfill('admin-1', {}));
  assert.deepEqual([ergebnis.neu, new Set(Object.values(ergebnis.fehlerGruende))], [0, new Set(['kiUngueltig'])]);
  for (const [id, art] of Object.entries({
    a_geschaetzt: 'schaetzen', b_bestaetigt: 'ergaenzen', c_gemerkt: 'ergaenzen', d_ohne: 'schaetzen', e_ohne_namen: 'benennen',
  })) {
    const {fehlversuch: vermerk, ...rest} = store.ablaufprofile[id];
    assert.deepEqual(rest, vorher[id] ?? {}, id);
    assert.deepEqual([vermerk.art, vermerk.anweisungStand, vermerk.fehler], [art, ANWEISUNG_STAND, 'json'], id);
  }

  const {ruht, ansehen} = await vorschau();
  assert.deepEqual([ruht.bleibt, ruht.fehlversuch, ruht.aktuell, ansehen], [4, 1, 1, []]);
  [fetchCalls, namenCalls, writes] = [[], [], []];
  await backfill('admin-1', {});
  assert.deepEqual([fetchCalls, namenCalls, writes], [[], [], []]);

  // Auf Wunsch doch
  assert.deepEqual(zaehle(await vorschau({fehlversucheWiederholen: true})), {neuSchaetzen: 1, schaetzen: 1, ergaenzen: 2, benennen: 1, aktuell: 1});
  geminiAntwort = GUTE_ANTWORTEN;
  namenAntwort = nenntNamen;
  assert.equal((await backfill('admin-1', {fehlversucheWiederholen: true})).neu, 5);
  assert.deepEqual(zaehle(await vorschau()), {aktuell: 6});
});

test('backfillAblaufprofile: Bleibt der alte Ablauf, bekommt er wenigstens Namen', async () => {
  bestand();
  geminiAntwort = () => ({text: 'kein JSON'});
  namenAntwort = nenntNamen;
  await ohneKonsole(() => backfill('admin-1', {}));
  const {a_geschaetzt: a, b_bestaetigt: b} = store.ablaufprofile;
  assert.deepEqual([a.ki.abschnitte, a.ki.anweisungStand, a.fehlversuch.art], [mitNamen(OHNE_STUFEN), undefined, 'schaetzen']);
  assert.deepEqual([b.autor.abschnitte.map(({ergebnis}) => ergebnis.de), b.autor.bestaetigtAm, b.fehlversuch.art], [[NAMEN.a2, NAMEN.a3], 7, 'ergaenzen']);
});

test('backfillAblaufprofile: War die KI nicht erreichbar, bleibt alles, wie es war, und der nächste Lauf fragt wieder', async () => {
  bestand();
  geminiAntwort = () => ({status: 503});
  const vorher = structuredClone(store.ablaufprofile);
  const {ergebnis} = await ohneKonsole(() => backfill('admin-1', {}));
  assert.deepEqual([ergebnis.neu, new Set(Object.values(ergebnis.fehlerGruende))], [0, new Set(['kiFehler'])]);
  assert.deepEqual([writes, store.ablaufprofile], [[], vorher]);
  assert.deepEqual(zaehle(await vorschau()), {neuSchaetzen: 1, schaetzen: 1, ergaenzen: 2, benennen: 1, aktuell: 1});
});

test('backfillAblaufprofile: Ändert jemand den Ablauf während des KI-Aufrufs, gewinnt er, auch über eine neue Schätzung', async () => {
  bestand();
  delete store.recipes.d_ohne;
  geminiAntwort = GUTE_ANTWORTEN;
  namenAntwort = nenntNamen;
  await backfill('admin-1', {});
  // Jeder Schreibvorgang hängt daran, dass das Profil seit dem Lesen unverändert ist; keiner führt still zusammen
  assert.deepEqual(writes.map(({path, update, vorbedingung}) => [path, update, vorbedingung]).sort(), ['a_geschaetzt', 'b_bestaetigt', 'c_gemerkt', 'e_ohne_namen']
      .map((id) => [`ablaufprofile/${id}`, true, {lastUpdateTime: `stand-${id}`}]));

  bestand();
  updateFehler = 9;
  const {ergebnis} = await ohneKonsole(() => backfill('admin-1', {}));
  assert.deepEqual(ergebnis.fehlerGruende, {a_geschaetzt: 'geaendert', b_bestaetigt: 'geaendert', c_gemerkt: 'geaendert', e_ohne_namen: 'geaendert'});
  assert.equal(ergebnis.neu, 1);
});

test('backfillAblaufprofile: scheitert ein Ablauf an den heutigen Regeln, wird eine Schätzung ersetzt, eine Bestätigung nur gemeldet', async () => {
  const zuKurz = GEPRUEFT.map((abschnitt) => (abschnitt.id === 'a2' ? {...abschnitt, minuten: 30} : abschnitt)); // Schritt 2 nennt 60 Minuten
  store.recipes = {bestaetigt: {...ROTKOHL}, geschaetzt: {...ROTKOHL}};
  const autor = kiTeil(ROTKOHL, {abschnitte: zuKurz, bestaetigtVon: 'edit-1'});
  store.ablaufprofile = {bestaetigt: {autor}, geschaetzt: {ki: kiTeil(ROTKOHL, {abschnitte: zuKurz})}};
  const ansehen = [{id: 'bestaetigt', titel: ROTKOHL.title, neueAbschnitte: 0}];
  const vorher = await vorschau();
  assert.deepEqual([zaehle(vorher), vorher.ansehen], [{neuSchaetzen: 1, regeln: 1}, ansehen]);

  assert.equal((await backfill('admin-1', {})).neu, 1);
  assert.equal(store.ablaufprofile.geschaetzt.ki.abschnitte[1].minuten, 60);
  assert.deepEqual(store.ablaufprofile.bestaetigt, {autor});
  assert.deepEqual((await vorschau()).ansehen, ansehen);
});

test('backfillAblaufprofile: Fehlversuche von einem älteren Stand genau einmal neu, „minuten“ gar nicht', async () => {
  namenAntwort = nenntNamen;
  const mitTitel = (title) => ({...ROTKOHL, title});
  store.recipes = {a_gut: mitTitel('Kohl A'), b_wieder: mitTitel('Kohl B'), c_minuten: mitTitel('Kohl C')};
  // So stehen sie vom 22.12.2026 im Bestand
  const versuch = (rezept, fehler) => ({
    fehlversuch: {inputHash: ablaufInputHash(rezept), schemaVersion: SCHEMA_VERSION, regelStand: 1, fehler, detail: ['a1']},
  });
  store.ablaufprofile = {
    a_gut: versuch(store.recipes.a_gut, 'schritt_fehlt'),
    b_wieder: versuch(store.recipes.b_wieder, 'kuehlschrank'),
    c_minuten: versuch(store.recipes.c_minuten, 'minuten'),
  };
  const imKuehlschrank = {abschnitte: ANTWORT.abschnitte.map((a, i) => (i === 0 ? {...a, haende: true, geraet: 'kuehlschrank'} : a))};
  geminiAntwort = (prompt) => ({text: JSON.stringify(prompt.includes('Kohl B') ? imKuehlschrank : ANTWORT)});

  const {ergebnis: erster} = await ohneKonsole(() => backfill('admin-1', {}));
  assert.equal(fetchCalls.length, 2);
  assert.deepEqual([erster.neu, erster.fehlgeschlagen, erster.uebersprungen], [1, ['b_wieder'], 1]);
  assert.equal(store.ablaufprofile.a_gut.fehlversuch, null);
  assert.equal(store.ablaufprofile.b_wieder.fehlversuch.anweisungStand, ANWEISUNG_STAND);
  assert.equal(store.ablaufprofile.c_minuten.fehlversuch.regelStand, 1); // unangetastet

  const zweiter = await backfill('admin-1', {});
  assert.equal(zweiter.uebersprungen, 3);
  assert.equal(fetchCalls.length, 2);
});

test('backfillAblaufprofile: fehlen einem Ablauf nur die Namen, kommen nur die dazu, im geltenden Teil', async () => {
  namenAntwort = nenntNamen;
  store.recipes = {rotkohl: {...ROTKOHL}};
  const eigene = OHNE_NAMEN.map((x) => (x.id === 'a3' ? {...x, minuten: 8} : x));
  store.ablaufprofile.rotkohl = {
    ki: kiTeil(ROTKOHL, {abschnitte: OHNE_NAMEN}), autor: kiTeil(ROTKOHL, {abschnitte: eigene, bestaetigtVon: 'edit-1', bestaetigtAm: 7}),
  };
  const ergebnis = await backfill('admin-1', {});
  assert.deepEqual([fetchCalls.length, namenCalls.length, ergebnis.neu], [0, 1, 1]);
  assert.deepEqual(writes, [{
    path: 'ablaufprofile/rotkohl', data: {'autor.abschnitte': mitNamen(eigene)}, vorbedingung: {lastUpdateTime: 'stand-rotkohl'}, update: true,
  }]);

  // Das Schätzen fragt wegen fehlender Namen nicht nach
  store.ablaufprofile.rotkohl = {ki: kiTeil(ROTKOHL, {abschnitte: OHNE_NAMEN})};
  await call('edit-1', {recipeIds: ['rotkohl']});
  assert.equal(namenCalls.length, 1);
});

test('backfillAblaufprofile: Die Vorschau liest alle Rezepte, seitenweise, und nennt Kosten und Dauer', async () => {
  store.recipes = Object.fromEntries(Array.from({length: 120}, (_, i) => [`r${String(i).padStart(3, '0')}`, {...ROTKOHL}]));
  const {gesamt, faelle, dollar, minuten} = await vorschau();
  assert.deepEqual([gesamt, faelle.schaetzen], [120, 120]);
  assert.deepEqual(abfragen.map(({limit, startAfter}) => [limit, startAfter]), [[50, null], [50, 'r049'], [50, 'r099']]);
  assert.ok(dollar > 0.5 && dollar < 5, String(dollar));
  assert.ok(minuten > 1 && minuten < 60, String(minuten));

  // Genau eine volle Seite: Die nächste ist leer
  store.recipes = Object.fromEntries(Object.entries(store.recipes).slice(0, 50));
  assert.equal((await vorschau()).gesamt, 50);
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

// --- bestaetigeAblaufprofil („Ablauf prüfen“, PR 3) ---

/** Schätzt rotkohl über die Function (Gemini gemockt) und setzt die Zähler zurück. */
async function mitSchaetzung(id = 'rotkohl', uid = 'edit-1') {
  await call(uid, {recipeIds: [id]});
  writes = [];
  fetchCalls = [];
  quota = {};
  return store.ablaufprofile[id].ki;
}

test('bestaetigeAblaufprofil: lehnt Abgemeldete, ungültige Eingaben, Rollen unter edit und Fremde ab', async () => {
  await mitSchaetzung();
  const hash = ablaufInputHash(ROTKOHL);
  await assert.rejects(() => bestaetige(null, {recipeId: 'rotkohl', inputHash: hash}), (e) => e.code === 'unauthenticated');
  const ungueltig = [
    {inputHash: hash},
    {recipeId: 'a/b', inputHash: hash},
    {recipeId: 'rotkohl'},
    {recipeId: 'rotkohl', inputHash: hash, minuten: [15]},
    {recipeId: 'rotkohl', inputHash: hash, minuten: {a1: 0}},
    {recipeId: 'rotkohl', inputHash: hash, minuten: {a1: 2881}},
    {recipeId: 'rotkohl', inputHash: hash, minuten: {a1: 1.5}},
    {recipeId: 'rotkohl', inputHash: hash, minuten: {a1: '15'}},
    {recipeId: 'rotkohl', inputHash: hash, minuten: Object.fromEntries(Array.from({length: 16}, (_, i) => [`a${i}`, 5]))},
  ];
  for (const data of ungueltig) {
    await assert.rejects(() => bestaetige('edit-1', data), (e) => e.code === 'invalid-argument', JSON.stringify(data));
  }
  // Nur Autor und Admin, wie Ändern in firestore.rules: kein anderes Mitglied, auch kein Moderator.
  for (const uid of ['read-1', 'ohne-profil', 'edit-2', 'mod-1']) {
    await assert.rejects(() => bestaetige(uid, {recipeId: 'rotkohl', inputHash: hash}), (e) => e.code === 'permission-denied', uid);
  }
  assert.deepEqual(writes, []);
});

test('bestaetigeAblaufprofil: der Autor ändert nur Minuten, schreibt nur den Teil autor, ohne KI und ohne Limit', async () => {
  const ki = await mitSchaetzung();
  const ergebnis = await bestaetige('edit-1', {
    recipeId: 'rotkohl',
    inputHash: ablaufInputHash(ROTKOHL),
    minuten: {a1: 20, a2: 45},
  });

  assert.equal(fetchCalls.length, 0);
  assert.deepEqual(quota, {});
  assert.equal(writes.length, 1);
  assert.equal(writes[0].path, 'ablaufprofile/rotkohl');
  assert.deepEqual(writes[0].optionen, {merge: true});
  assert.deepEqual(Object.keys(writes[0].data), ['autor']);
  const {autor} = writes[0].data;
  assert.deepEqual({...autor, abschnitte: [], bestaetigtAm: 0}, {
    abschnitte: [],
    inputHash: ablaufInputHash(ROTKOHL),
    portionenBasis: 6,
    schemaVersion: SCHEMA_VERSION,
    anweisungStand: ANWEISUNG_STAND,
    arbeitFehlt: [],
    handgriffe: [],
    bestaetigtVon: 'edit-1',
    bestaetigtAm: 0,
  });
  assert.ok(autor.bestaetigtAm > 0);
  // Nur die Minuten ändern sich; 45 steht nicht im Rezept, also „geschaetzt“. Die Grenze bleibt.
  assert.deepEqual(autor.abschnitte.map((a) => [a.id, a.minuten, a.quelle, a.wartetHoechstens]), [
    ['a1', 20, 'geschaetzt', 60], ['a2', 45, 'geschaetzt', 120], ['a3', 5, 'geschaetzt', 120],
  ]);
  const ohneMinuten = (abschnitte) => abschnitte.map(({minuten, quelle, ...rest}) => rest);
  assert.deepEqual(ohneMinuten(autor.abschnitte), ohneMinuten(ki.abschnitte));
  // Die Schätzung bleibt unverändert daneben stehen.
  assert.deepEqual(store.ablaufprofile.rotkohl.ki, ki);
  assert.deepEqual(ergebnis, {profil: {teil: 'autor', ...autor}});

  // Danach gilt die Bestätigung, ohne neue Schätzung.
  const danach = await call('edit-1', {recipeIds: ['rotkohl']});
  assert.equal(fetchCalls.length, 0);
  assert.equal(danach.profile.rotkohl.teil, 'autor');
  assert.equal(danach.profile.rotkohl.abschnitte[1].minuten, 45);
});

test('bestaetigeAblaufprofil: ohne Änderung bleibt „rezept“, eine zweite Bestätigung baut auf der ersten auf', async () => {
  await mitSchaetzung();
  const hash = ablaufInputHash(ROTKOHL);
  const erstes = await bestaetige('edit-1', {recipeId: 'rotkohl', inputHash: hash});
  assert.deepEqual(erstes.profil.abschnitte.map((a) => [a.id, a.minuten, a.quelle]), [
    ['a1', 15, 'geschaetzt'], ['a2', 60, 'rezept'], ['a3', 5, 'geschaetzt'],
  ]);
  await bestaetige('edit-1', {recipeId: 'rotkohl', inputHash: hash, minuten: {a3: 8}});
  await bestaetige('edit-1', {recipeId: 'rotkohl', inputHash: hash, minuten: {a1: 25}});
  assert.deepEqual(store.ablaufprofile.rotkohl.autor.abschnitte.map((a) => a.minuten), [25, 60, 8]);
});

test('bestaetigeAblaufprofil mit nurMerken: ändert nur diese Minuten und bestätigt nichts', async () => {
  const ki = structuredClone(await mitSchaetzung());
  const hash = ablaufInputHash(ROTKOHL);
  const merke = (minuten, uid = 'edit-1') => bestaetige(uid, {recipeId: 'rotkohl', inputHash: hash, minuten, nurMerken: true});

  // Eine Schätzung bleibt eine Schätzung
  const erstes = await merke({a1: 20});
  const erwartet = ki.abschnitte.map((a) => (a.id === 'a1' ? {...a, minuten: 20, quelle: 'geschaetzt'} : a));
  const {minutenGemerktAm} = erstes.profil;
  assert.ok(minutenGemerktAm > 0);
  assert.deepEqual(writes.map(({path, data, update}) => [path, data, update]), [
    ['ablaufprofile/rotkohl', {'ki.abschnitte': erwartet, 'ki.minutenGemerktAm': minutenGemerktAm}, true],
  ]);
  assert.deepEqual(erstes, {profil: {teil: 'ki', ...ki, abschnitte: erwartet, minutenGemerktAm}});
  assert.equal(fetchCalls.length, 0);
  assert.deepEqual(quota, {});

  // Eine Bestätigung behält, wer sie wann gegeben hat
  await bestaetige('edit-1', {recipeId: 'rotkohl', inputHash: hash, minuten: {a3: 8}});
  const autor = structuredClone(store.ablaufprofile.rotkohl.autor);
  writes = [];
  const zweites = await merke({a1: 25}, 'admin-1');
  assert.deepEqual(writes.map(({data}) => Object.keys(data)), [['autor.abschnitte', 'autor.minutenGemerktAm']]);
  assert.deepEqual(zweites.profil, {
    teil: 'autor', ...autor, abschnitte: autor.abschnitte.map((a) => (a.id === 'a1' ? {...a, minuten: 25} : a)),
    minutenGemerktAm: zweites.profil.minutenGemerktAm,
  });

  // Hat inzwischen jemand den Ablauf geändert oder gelöscht, gewinnt das
  for (const [code, erwarteter] of [[9, 'failed-precondition'], [5, 'failed-precondition'], [14, 14]]) {
    updateFehler = code;
    await assert.rejects(() => merke({a1: 30}), (e) => e.code === erwarteter, String(code));
  }
});

test('bestaetigeAblaufprofil mit nurMerken: dieselben Prüfungen, und Nachgetragenes bleibt als neu markiert', async () => {
  await mitSchaetzung();
  const hash = ablaufInputHash(ROTKOHL);
  const merke = (uid, minuten, inputHash = hash) => bestaetige(uid, {recipeId: 'rotkohl', inputHash, minuten, nurMerken: true});
  for (const uid of ['read-1', 'edit-2', 'mod-1']) {
    await assert.rejects(() => merke(uid, {a1: 20}), (e) => e.code === 'permission-denied', uid);
  }
  await assert.rejects(() => merke('edit-1', {a2: 39}), (e) => e.code === 'invalid-argument' && e.details?.fehler === 'zeit_fehlt');
  await assert.rejects(() => merke('edit-1', {a9: 5}), (e) => e.code === 'invalid-argument');
  await assert.rejects(() => merke('edit-1', {a1: 5}, 'alt'), (e) => e.code === 'failed-precondition');
  assert.deepEqual(writes, []);

  store.ablaufprofile.rotkohl.ki.abschnitte[0].neu = true;
  const {profil} = await merke('edit-1', {a1: 18});
  assert.deepEqual([profil.abschnitte[0].minuten, profil.abschnitte[0].neu], [18, true]);
});

test('bestaetigeAblaufprofil: Admins bestätigen auch fremde Rezepte', async () => {
  await mitSchaetzung('privat', 'admin-1');
  const hash = ablaufInputHash(store.recipes.privat);
  await assert.rejects(() => bestaetige('edit-1', {recipeId: 'privat', inputHash: hash}), (e) => e.code === 'permission-denied');
  const ergebnis = await bestaetige('admin-1', {recipeId: 'privat', inputHash: hash, minuten: {a2: 70}});
  assert.equal(ergebnis.profil.bestaetigtVon, 'admin-1');
  assert.equal(store.ablaufprofile.privat.autor.abschnitte[1].minuten, 70);
});

test('bestaetigeAblaufprofil: Minuten unter der Zeit, die ein Schritt nennt, oder regelwidrige Grundlage: nichts gespeichert', async () => {
  const hash = ablaufInputHash(ROTKOHL);
  await mitSchaetzung();
  // Schritt 2 nennt 60 Minuten: 40 reichen (zwei Drittel), 39 nicht.
  await assert.rejects(
      () => bestaetige('edit-1', {recipeId: 'rotkohl', inputHash: hash, minuten: {a2: 39}}),
      (e) => e.code === 'invalid-argument' &&
        JSON.stringify(e.details) === JSON.stringify({fehler: 'zeit_fehlt', schritt: 2, mindestens: 40, abgedeckt: 39}),
  );
  assert.deepEqual(writes, []);
  await bestaetige('edit-1', {recipeId: 'rotkohl', inputHash: hash, minuten: {a2: 40}});
  assert.equal(store.ablaufprofile.rotkohl.autor.abschnitte[1].minuten, 40);

  // Erfüllt schon die gespeicherte Schätzung die Regeln nicht, hilft kein Bestätigen.
  const regelwidrig = structuredClone(GEPRUEFT);
  Object.assign(regelwidrig[1], {haende: true, geraet: 'kuehlschrank', betreuung: 'dauernd', griffEnde: null});
  store.ablaufprofile.rotkohl = {ki: kiTeil(ROTKOHL, {abschnitte: regelwidrig})};
  writes = [];
  await assert.rejects(
      () => bestaetige('edit-1', {recipeId: 'rotkohl', inputHash: hash}),
      (e) => e.code === 'failed-precondition' && e.details?.grund === 'regeln',
  );
  assert.deepEqual(writes, []);
});

test('bestaetigeAblaufprofil: geändertes Rezept, fehlende Schätzung, unbekannter Abschnitt oder Rezept: nichts gespeichert', async () => {
  const hash = ablaufInputHash(ROTKOHL);
  await assert.rejects(() => bestaetige('edit-1', {recipeId: 'rotkohl', inputHash: hash}), (e) => e.code === 'failed-precondition');
  await assert.rejects(() => bestaetige('admin-1', {recipeId: 'weg', inputHash: hash}), (e) => e.code === 'not-found');

  await mitSchaetzung();
  await assert.rejects(
      () => bestaetige('edit-1', {recipeId: 'rotkohl', inputHash: hash, minuten: {a9: 10}}),
      (e) => e.code === 'invalid-argument',
  );
  // Die Person hat einen älteren Stand gesehen: Das Rezept wurde seither geändert.
  await assert.rejects(
      () => bestaetige('edit-1', {recipeId: 'rotkohl', inputHash: 'alt', minuten: {a1: 10}}),
      (e) => e.code === 'failed-precondition',
  );
  // Das Rezept ist geändert, die Schätzung gehört zum alten Stand.
  store.recipes.rotkohl = {...ROTKOHL, title: 'Neu'};
  await assert.rejects(
      () => bestaetige('edit-1', {recipeId: 'rotkohl', inputHash: ablaufInputHash(store.recipes.rotkohl)}),
      (e) => e.code === 'failed-precondition',
  );
  assert.deepEqual(writes, []);
  assert.equal(store.ablaufprofile.rotkohl.autor, undefined);
});

// --- ergaenzeAblaufStufen: „Ablauf ergänzen“ in der Diagnose (Paket A, vorher nur Wartestufen) ---

// Ein älterer Ablauf, in dem das Hobeln fehlt: Schritt 1 steht nur beim Schmoren.
const LUECKE = OHNE_STUFEN.slice(1).map(({schneiden: _schneiden, ...a}) => (a.id === 'a2' ? {...a, schritte: [1, 2], nach: []} : a));
const HOBELN = {
  bei: 'a2', wann: 'davor', enthalten: false, nurZutaten: true, kurz: kurz('Rotkohl hobeln'), schritte: [1], minuten: 12, geraet: 'keins',
  schneiden: true, ergebnis: 'gehobelter Kohl, roh', art: 'roh_vorbereitet', heissServiert: false, empfindlich: [],
};
const jeAbschnitt = (id, laeuft) => ({
  id, laeuft, schneiden: false, ergebnis: 'Rotkohl, heiß', art: 'suppe_sud_oder_schmorgericht', heissServiert: true, fleisch: false, neuerName: null,
});
const ERGAENZUNG = {
  vermisst: [{schritt: 1, antwort: 'neue_arbeit', abschnitt: null}], laufzeiten: [], arbeit: [HOBELN],
  abschnitte: [jeAbschnitt('a2', 'ab_und_zu'), jeAbschnitt('a3', 'haende')],
};

test('ergaenzeAblaufStufen: nur Admins, 1 bis 20 IDs; sonst weder KI noch Limit', async () => {
  store.ablaufprofile.rotkohl = {ki: kiTeil(ROTKOHL, {abschnitte: LUECKE})};
  await assert.rejects(() => ergaenze(null, {recipeIds: ['rotkohl']}), (e) => e.code === 'unauthenticated');
  for (const uid of ['read-1', 'edit-1', 'mod-1']) {
    await assert.rejects(() => ergaenze(uid, {recipeIds: ['rotkohl']}), (e) => e.code === 'permission-denied', uid);
  }
  for (const recipeIds of [undefined, [], ['a/b'], Array.from({length: 21}, (_, i) => `r${i}`)]) {
    await assert.rejects(() => ergaenze('admin-1', {recipeIds}), (e) => e.code === 'invalid-argument');
  }
  assert.equal(fetchCalls.length, 0);
  assert.deepEqual(quota, {});
  assert.deepEqual(writes, []);
});

test('ergaenzeAblaufStufen: trägt die fehlende Arbeit in den geltenden Teil nach, Minuten und Bestätigung bleiben', async () => {
  geminiAntwort = () => ({text: JSON.stringify(ERGAENZUNG)});
  const eigene = LUECKE.map((abschnitt) => (abschnitt.id === 'a3' ? {...abschnitt, minuten: 8} : abschnitt));
  const autor = alterTeil(ROTKOHL, {abschnitte: eigene, bestaetigtVon: 'edit-1', bestaetigtAm: 7});
  store.ablaufprofile.rotkohl = {ki: alterTeil(ROTKOHL, {abschnitte: LUECKE}), autor};
  const ergebnis = await ergaenze('admin-1', {recipeIds: ['rotkohl']});

  assert.equal(fetchCalls.length, 1);
  const {url, body: {generationConfig, contents}} = fetchCalls[0];
  assert.ok(url.endsWith(`/models/${modellFuer('import').name}:generateContent`));
  assert.deepEqual(generationConfig.responseSchema.required, ['vermisst', 'laufzeiten', 'arbeit', 'abschnitte']);
  assert.match(contents[0].parts[0].text, /"name":"Kirschen unterheben","schritte":\[3\],"minuten":8/);
  assert.match(contents[0].parts[0].text, /"vermisst":\[\{"schritt":1,"wort":"hobeln"\}\]/);

  // Nur diese Felder, und nur, wenn das Profil seit dem Lesen unverändert ist
  assert.equal(writes.length, 1);
  assert.equal(writes[0].path, 'ablaufprofile/rotkohl');
  assert.deepEqual(Object.keys(writes[0].data), ['autor.abschnitte', 'autor.arbeitFehlt', 'autor.handgriffe', 'autor.anweisungStand', 'fehlversuch']);
  assert.deepEqual(writes[0].vorbedingung, {lastUpdateTime: 'stand-rotkohl'});
  const neu = writes[0].data['autor.abschnitte'];
  assert.deepEqual(neu.map((a) => [a.id, a.minuten, a.haende, a.stufe, a.schneiden, a.neu]), [
    ['n1', 12, true, 'kuehl', true, true], ['a2', 60, false, 'vortag', false, undefined], ['a3', 8, true, 'vortag', false, undefined],
  ]);
  assert.deepEqual(Object.values(writes[0].data).slice(1), [[], [], ANWEISUNG_STAND, null]);
  assert.deepEqual(ergebnis.profile.rotkohl, {teil: 'autor', ...autor, abschnitte: neu, arbeitFehlt: [], handgriffe: [], anweisungStand: ANWEISUNG_STAND});
  assert.deepEqual([ergebnis.fehlgeschlagen, ergebnis.verworfen], [[], {}]);
  assert.equal(quota[quotaPfad('admin-1')], 1);
  assert.equal(ergebnis.remainingRequests, 4999);

  // Ohne Bestätigung in der Schätzung
  store.ablaufprofile.rotkohl = {ki: kiTeil(ROTKOHL, {abschnitte: LUECKE})};
  await ergaenze('admin-1', {recipeIds: ['rotkohl']});
  assert.deepEqual(Object.keys(writes[1].data), ['ki.abschnitte', 'ki.arbeitFehlt', 'ki.handgriffe', 'ki.anweisungStand', 'fehlversuch']);
});

test('ergaenzeAblaufStufen: fragt bei offenen Punkten einmal nach; auch eine verworfene Antwort bekommt die zweite Chance', async () => {
  const ohneArbeit = {...ERGAENZUNG, arbeit: []};
  const vergessen = {...ERGAENZUNG, abschnitte: ERGAENZUNG.abschnitte.slice(0, 1)};
  for (const [erste, erwartet] of [
    [ohneArbeit, /^Das geht so nicht auf:\n- Schritt 1 \("hobeln"\): Dazu gehört noch immer kein Abschnitt mit Händen\. Ein Handgriff ist das nicht\./],
    [vergessen, /^Das geht so nicht auf:\n- Unter "abschnitte" steht jeder vorhandene Abschnitt genau einmal\..*: a3\./],
  ]) {
    store.ablaufprofile.rotkohl = {ki: kiTeil(ROTKOHL, {abschnitte: LUECKE})};
    fetchCalls = [];
    let gefragt = '';
    geminiAntwort = (_prompt, nachfrage) => {
      gefragt = nachfrage || gefragt;
      return {text: JSON.stringify(nachfrage ? ERGAENZUNG : erste)};
    };
    const {ergebnis} = await ohneKonsole(() => ergaenze('admin-1', {recipeIds: ['rotkohl']}));
    assert.equal(fetchCalls.length, 2);
    assert.match(gefragt, erwartet);
    assert.deepEqual(ergebnis.profile.rotkohl.abschnitte.map((a) => a.id), ['n1', 'a2', 'a3']);
    assert.deepEqual(ergebnis.profile.rotkohl.arbeitFehlt, []);
  }
  assert.equal(quota[quotaPfad('admin-1')], 2);
});

test('ergaenzeAblaufStufen: ohne geltenden Ablauf wird nichts geschätzt', async () => {
  store.ablaufprofile.rotkohl = {ki: kiTeil({...ROTKOHL, title: 'Vorher'})};
  const regelwidrig = OHNE_STUFEN.map((abschnitt) => (abschnitt.id === 'a2' ? {...abschnitt, minuten: 5} : abschnitt));
  store.ablaufprofile.privat = {ki: kiTeil(store.recipes.privat, {abschnitte: regelwidrig})};
  const ergebnis = await ergaenze('admin-1', {recipeIds: ['rotkohl', 'privat', 'leer', 'gibtsnicht']});
  assert.deepEqual(ergebnis.fehlerGruende, {rotkohl: 'keinAblauf', privat: 'keinAblauf', leer: 'keinAblauf', gibtsnicht: 'nichtGefunden'});
  assert.equal(fetchCalls.length, 0);
  assert.deepEqual([quota, writes], [{}, []]);
});

test('ergaenzeAblaufStufen: verworfene Antwort nennt den Grund und lässt den Ablauf, wie er ist; vermerkt wird nur eine Antwort', async () => {
  const ki = kiTeil(ROTKOHL, {abschnitte: LUECKE});
  store.ablaufprofile.rotkohl = {ki};
  const mit = async (antwortKi) => {
    geminiAntwort = () => antwortKi;
    writes = [];
    const {ergebnis} = await ohneKonsole(() => ergaenze('admin-1', {recipeIds: ['rotkohl']}));
    assert.deepEqual(store.ablaufprofile.rotkohl.ki, ki);
    return [ergebnis.fehlerGruende, ergebnis.verworfen, writes.map(({data}) => [Object.keys(data), data.fehlversuch.art, data.fehlversuch.fehler])];
  };
  const vermerkt = (fehler) => [[['fehlversuch'], 'ergaenzen', fehler]];
  const vergessen = {...ERGAENZUNG, abschnitte: ERGAENZUNG.abschnitte.slice(0, 1)};
  assert.deepEqual(await mit({text: JSON.stringify(vergessen)}),
      [{rotkohl: 'kiUngueltig'}, {rotkohl: {fehler: 'abschnitte', detail: ['a3']}}, vermerkt('abschnitte')]);
  const ohneArt = {...ERGAENZUNG, arbeit: [{...HOBELN, art: undefined}]};
  assert.deepEqual(await mit({text: JSON.stringify(ohneArt)}),
      [{rotkohl: 'kiUngueltig'}, {rotkohl: {fehler: 'feld', detail: ['arbeit 1', 'art']}}, vermerkt('feld')]);
  assert.deepEqual(await mit({text: 'kein JSON'}), [{rotkohl: 'kiUngueltig'}, {rotkohl: {fehler: 'json', detail: null}}, vermerkt('json')]);
  assert.deepEqual(await mit({status: 503}), [{rotkohl: 'kiFehler'}, {}, []]);
  // Wer hier tippt, bekommt trotz Vermerk jedes Mal einen neuen Versuch
  assert.equal(quota[quotaPfad('admin-1')], 4);
});

test('ergaenzeAblaufStufen: hat sich das Profil inzwischen geändert, bleibt die neuere Fassung', async () => {
  geminiAntwort = () => ({text: JSON.stringify(ERGAENZUNG)});
  store.ablaufprofile.rotkohl = {ki: kiTeil(ROTKOHL, {abschnitte: LUECKE})};
  for (const [code, grund] of [[9, 'geaendert'], [5, 'geaendert'], [14, 'speichern']]) {
    updateFehler = code;
    const ergebnis = await ergaenze('admin-1', {recipeIds: ['rotkohl']});
    assert.deepEqual([ergebnis.fehlerGruende, ergebnis.profile], [{rotkohl: grund}, {}], String(code));
  }
  assert.deepEqual(writes, []);
});

test('ergaenzeAblaufStufen: am Tageslimit bleibt der Rest liegen', async () => {
  geminiAntwort = () => ({text: JSON.stringify(ERGAENZUNG)});
  store.ablaufprofile.rotkohl = {ki: kiTeil(ROTKOHL, {abschnitte: LUECKE})};
  store.ablaufprofile.privat = {ki: kiTeil(store.recipes.privat, {abschnitte: LUECKE})};
  quota[quotaPfad('admin-1')] = 4999;
  const ergebnis = await ergaenze('admin-1', {recipeIds: ['rotkohl', 'privat']});
  assert.deepEqual(Object.keys(ergebnis.profile), ['rotkohl']);
  assert.deepEqual(ergebnis.fehlerGruende, {privat: 'tageslimit'});
  assert.equal(fetchCalls.length, 1);
});

test('bestaetigeAblaufprofil: Wartestufen und Schneiden bleiben beim Bestätigen erhalten', async () => {
  const [hobeln, {schneiden: _schneiden, ...schmoren}, unterheben] = GEPRUEFT;
  store.ablaufprofile.rotkohl = {ki: kiTeil(ROTKOHL, {abschnitte: [{...hobeln, stufe: 'bereit'}, schmoren, unterheben]})};
  const {profil} = await bestaetige('edit-1', {recipeId: 'rotkohl', inputHash: ablaufInputHash(ROTKOHL), minuten: {a1: 20}});
  assert.deepEqual(profil.abschnitte.map((a) => [a.minuten, a.stufe, a.heissWeiter, a.schneiden]), [
    [20, 'bereit', false, true], [60, 'vortag', false, undefined], [5, 'vortag', true, false],
  ]);
});

test('bestaetigeAblaufprofil: Nach dem Bestätigen gilt Nachgetragenes nicht mehr als neu; was gemeldet war, bleibt gemeldet', async () => {
  const [hobeln, ...rest] = GEPRUEFT;
  const arbeitFehlt = [{schritt: 3, woerter: ['verteilen']}];
  const handgriffe = [{schritt: 2, woerter: ['verteilen']}];
  const abschnitte = [{...hobeln, id: 'n1', neu: true, geteiltAus: 'a2'}, {...rest[0], nach: ['n1']}, rest[1]];
  store.ablaufprofile.rotkohl = {ki: kiTeil(ROTKOHL, {abschnitte, arbeitFehlt, handgriffe})};
  const bestaetigen = () => bestaetige('edit-1', {recipeId: 'rotkohl', inputHash: ablaufInputHash(ROTKOHL), minuten: {n1: 10}});
  const {profil} = await bestaetigen();
  assert.deepEqual(profil.abschnitte.map((a) => [a.id, a.minuten, 'neu' in a, 'geteiltAus' in a]), [['n1', 10, false, false], ['a2', 60, false, false], ['a3', 5, false, false]]);
  assert.deepEqual([profil.arbeitFehlt, profil.handgriffe], [arbeitFehlt, handgriffe]);
  // An der Schätzung daneben ändert sich nichts.
  assert.deepEqual(store.ablaufprofile.rotkohl.ki.abschnitte, abschnitte);
  // Ein Ablauf von vor der Prüfung: ausdrücklich null, sonst blieben Meldungen einer früheren Bestätigung stehen. Bestätigen macht ihn
  // nicht aktuell.
  store.ablaufprofile.rotkohl = {ki: alterTeil(ROTKOHL, {abschnitte})};
  const {profil: ungeprueft} = await bestaetigen();
  assert.deepEqual([ungeprueft.arbeitFehlt, ungeprueft.handgriffe, ungeprueft.anweisungStand], [null, null, 1]);
});

test('Nach der Schätzung fragt eine zweite, kleine Frage, wie heißt, was nach jedem Abschnitt daliegt', async () => {
  namenAntwort = nenntNamen;
  const ergebnis = await call('edit-1', {recipeIds: ['rotkohl']});
  assert.deepEqual([fetchCalls.length, namenCalls.length], [1, 1]);
  const {url, body: {contents}} = namenCalls[0];
  assert.ok(url.endsWith(`/models/${modellFuer('import').name}:generateContent`));
  assert.match(contents[0].parts[0].text, /"id":"a2","text":"Rotkohl schmoren","schritte":\[2\],"nach":\["a1"\]/);
  // Ein Schreibvorgang, ein Rezept im Tageslimit
  assert.equal(writes.length, 1);
  assert.equal(quota[quotaPfad('edit-1')], 1);
  assert.deepEqual(ergebnis.profile.rotkohl.abschnitte, GEPRUEFT);
});

test('Ohne brauchbare Namen gilt die Schätzung trotzdem; verworfene stehen als Vermerk daneben', async (t) => {
  const nur = (...ids) => ({text: JSON.stringify({namen: ids.map((id) => ({id, ...kurz(NAMEN[id])}))})});
  for (const [antwort, fehler] of [[{status: 503}, null], [{text: 'kein JSON'}, 'json'], [nur('a1', 'a2'), 'ergebnis']]) {
    store.ablaufprofile = {};
    namenAntwort = () => antwort;
    const {ergebnis} = await ohneKonsole(() => call('edit-1', {recipeIds: ['rotkohl']}));
    assert.deepEqual(ergebnis.fehlgeschlagen, []);
    const {ki, fehlversuch: vermerk} = store.ablaufprofile.rotkohl;
    assert.deepEqual(ki.abschnitte, OHNE_NAMEN);
    if (fehler) assert.deepEqual([vermerk.art, vermerk.fehler, vermerk.antwortText], ['benennen', fehler, antwort.text]);
    else assert.equal(vermerk, null);
  }

  // Alle Fragen zu einem Rezept teilen sich 60 Sekunden; unter 10 beginnt diese nicht mehr.
  namenCalls = [];
  store.ablaufprofile = {};
  let jetzt = Date.now();
  t.mock.method(Date, 'now', () => jetzt);
  geminiAntwort = () => {
    jetzt += 51000;
    return {text: JSON.stringify(ANTWORT)};
  };
  await call('edit-1', {recipeIds: ['rotkohl']});
  assert.equal(namenCalls.length, 0);
  assert.deepEqual(store.ablaufprofile.rotkohl.ki.abschnitte, OHNE_NAMEN);
});

test('ergaenzeAblaufStufen: danach heißt auch das Nachgetragene; bestaetigeAblaufprofil lässt Namen stehen', async () => {
  geminiAntwort = () => ({text: JSON.stringify(ERGAENZUNG)});
  namenAntwort = nenntNamen;
  store.ablaufprofile.rotkohl = {ki: kiTeil(ROTKOHL, {abschnitte: LUECKE})};
  const {profile} = await ergaenze('admin-1', {recipeIds: ['rotkohl']});
  assert.deepEqual(profile.rotkohl.abschnitte.map(({ergebnis}) => ergebnis.de), ['Name n1', NAMEN.a2, NAMEN.a3]);

  store.ablaufprofile.rotkohl = {ki: kiTeil(ROTKOHL)};
  const {profil} = await bestaetige('edit-1', {recipeId: 'rotkohl', inputHash: ablaufInputHash(ROTKOHL), minuten: {a1: 20}});
  assert.deepEqual(profil.abschnitte.map(({ergebnis}) => ergebnis), GEPRUEFT.map(({ergebnis}) => ergebnis));
});
