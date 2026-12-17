/**
 * getSharedMenuWeine (handlers/sharing.js): Weine eines geteilten Menüs für die
 * Weinbegleitung auf der Freigabe-Seite (Vorhaben Weinbegleitung, offener Punkt (d)).
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const {isFirebaseAdminRequest, firebaseAdminModule} = require('./testSupport');

const SHARE_ID = '81a9ba26-c6e0-4fde-8501-340c248ae246';

/**
 * Lädt index.js mit einer Firestore-Attrappe.
 * @param {Object} state
 * @param {Map<string, Object>} [state.menusByShareId] - shareId → Menü-Dokument
 * @param {Map<string, Object>} [state.docs] - Pfad → Dokument (Events, Getränke)
 * @return {{mod: Object, MockHttpsError: Function, reads: string[]}}
 */
function loadFunctionsModule(state = {}) {
  require('./testSupport').purgeFunctionsCache();

  const Module = require('module');
  const originalLoad = Module._load;

  class MockHttpsError extends Error {
    constructor(code, message) {
      super(message);
      this.code = code;
    }
  }

  const menusByShareId = state.menusByShareId || new Map();
  const docs = state.docs || new Map();
  // Jeder Lesezugriff: 'menus?shareId=…' bzw. der Dokumentpfad
  const reads = [];

  const snapAus = (path) => {
    reads.push(path);
    const daten = docs.get(path);
    return {exists: Boolean(daten), id: path.split('/').pop(), data: () => daten};
  };

  const db = {
    collection: (name) => ({
      where: (field, _op, value) => ({
        limit: () => ({
          get: async () => {
            reads.push(`${name}?${field}=${value}`);
            const menu = name === 'menus' && field === 'shareId' ? menusByShareId.get(value) : null;
            return menu ?
              {empty: false, docs: [{id: 'menu-1', data: () => menu}]} :
              {empty: true, docs: []};
          },
        }),
      }),
    }),
    doc: (path) => ({path, get: async () => snapAus(path)}),
    getAll: async (...refs) => refs.map((ref) => snapAus(ref.path)),
  };

  Module._load = function(request, parent, isMain, ...args) {
    if (request === 'firebase-functions/v2/https') {
      return {
        onCall: (opts, handler) => {
          const wrapped = async (req) => handler(req);
          wrapped.__opts = opts;
          return wrapped;
        },
        onRequest: (_opts, handler) => handler,
        HttpsError: MockHttpsError,
      };
    }
    if (request === 'firebase-functions/v2/firestore') {
      return {onDocumentCreated: (_opts, handler) => handler, onDocumentWritten: (_opts, handler) => handler};
    }
    if (request === 'firebase-functions/v2/scheduler') return {onSchedule: (_opts, handler) => handler};
    if (request === 'firebase-functions/params') return {defineSecret: () => ({value: () => 'test-secret'})};
    if (isFirebaseAdminRequest(request, parent)) {
      const firestore = () => db;
      firestore.FieldValue = {serverTimestamp: () => ({})};
      return firebaseAdminModule(request, {
        initializeApp: () => {},
        firestore,
        auth: () => ({getUser: async () => ({uid: 'u1'})}),
        storage: () => ({bucket: () => ({name: 'test-bucket', file: () => ({})})}),
        messaging: () => ({sendEachForMulticast: async () => ({successCount: 0})}),
      });
    }
    if (/^\.\.?\/nutritionNormalization$/.test(request)) {
      return {
        createNutritionNormalizationUtils: () => ({
          normalizeIngredientWithGemini: async () => null,
          parseIngredientForNutrition: () => null,
          generateSearchTermWithGemini: async () => '',
          estimateNutritionWithGemini: async () => null,
        }),
      };
    }
    if (request === '@google/genai') return {GoogleGenAI: class {}};
    if (request === 'nodemailer') return {createTransport: () => ({sendMail: async () => ({})})};
    if (request === 'sharp') return () => ({});
    return originalLoad.call(this, request, parent, isMain, ...args);
  };

  const mod = require('./index');
  return {mod, MockHttpsError, reads};
}

// Ein Rotwein mit allem, was ein Getränk sonst noch trägt (Mengen, Preis, Notizen …)
const SPAETBURGUNDER = {
  name: 'Spätburgunder vom Testweingut',
  kategorie: 'wein_rotwein',
  rebsorten: ['Spätburgunder'],
  geschmacksprofil: ['trocken', 'fruchtbetont'],
  image: {url: 'https://example.test/spaetburgunder.jpg', path: 'getraenke/anna/w1.jpg'},
  einheiten: [{einheitsgroesse: 0.75, gebindeinheit: 'Flasche', einheitenProGebinde: 6}],
  preis: 12.5,
  notizen: 'Beim Händler um die Ecke',
  haendler: 'Weinhaus',
  weblink: 'https://example.test/wein',
  createdAt: {seconds: 1},
};

const ERWARTETE_FELDER = ['geschmacksprofil', 'id', 'kategorie', 'name', 'photoUrl', 'rebsorten'];

test('getSharedMenuWeine ist öffentlich aufrufbar und hat CORS wie die anderen Freigaben', () => {
  const {mod} = loadFunctionsModule();
  const opts = mod.getSharedMenuWeine.__opts;
  assert.equal(opts.invoker, 'public');
  assert.equal(opts.region, 'us-central1');
  assert.ok(opts.cors.includes('https://broubook.web.app'));
});

test('liefert Weine und Sekt aus Event und Abschnitten, nur mit den freigegebenen Feldern', async () => {
  const {mod, reads} = loadFunctionsModule({
    menusByShareId: new Map([[SHARE_ID, {
      authorId: 'anna',
      eventId: 'ev1',
      eventOwnerId: 'anna',
      sections: [
        {name: 'Hauptgang', recipeIds: ['r1']},
        {name: 'Drinks', drinkIds: ['w2', 'bier', 'predefined_mineralwasser', 'w1']},
      ],
    }]]),
    docs: new Map([
      ['users/anna/events/ev1', {
        name: 'Sommerfest', gaeste: [{name: 'Ben'}], customDrinkIds: ['w1', 'sekt1', 'wasser1'],
        berechnung: {ergebnis: [{drinkId: 'w1', literMitPuffer: 6}]},
      }],
      ['users/anna/customDrinks/w1', SPAETBURGUNDER],
      ['users/anna/customDrinks/sekt1', {name: 'Winzersekt', kategorie: 'sekt', preis: 9}],
      ['users/anna/customDrinks/wasser1', {name: 'Stilles Wasser', kategorie: 'wasser'}],
      ['users/anna/customDrinks/w2', {name: 'Riesling', kategorie: 'wein', rebsorten: ['Riesling', 7]}],
      ['users/anna/customDrinks/bier', {name: 'Pils', kategorie: 'bier'}],
    ]),
  });

  const result = await mod.getSharedMenuWeine({data: {shareId: SHARE_ID}});

  const spaetburgunder = {
    id: 'w1',
    name: 'Spätburgunder vom Testweingut',
    photoUrl: 'https://example.test/spaetburgunder.jpg',
    kategorie: 'wein_rotwein',
    rebsorten: ['Spätburgunder'],
    geschmacksprofil: ['trocken', 'fruchtbetont'],
  };
  assert.deepEqual(result, {
    event: [
      spaetburgunder,
      {id: 'sekt1', name: 'Winzersekt', photoUrl: null, kategorie: 'sekt', rebsorten: [], geschmacksprofil: []},
    ],
    menue: [
      {id: 'w2', name: 'Riesling', photoUrl: null, kategorie: 'wein', rebsorten: ['Riesling'], geschmacksprofil: []},
      spaetburgunder,
    ],
  });
  [...result.event, ...result.menue].forEach((wein) => {
    assert.deepEqual(Object.keys(wein).sort(), ERWARTETE_FELDER);
  });
  // Jedes Getränk einmal gelesen, vordefinierte gar nicht
  assert.deepEqual(reads.filter((pfad) => pfad.includes('/customDrinks/')).sort(), [
    'users/anna/customDrinks/bier',
    'users/anna/customDrinks/sekt1',
    'users/anna/customDrinks/w1',
    'users/anna/customDrinks/w2',
    'users/anna/customDrinks/wasser1',
  ]);
});

test('ein fremdes Event liefert nichts und wird nicht gelesen; Weine aus den Abschnitten bleiben', async () => {
  const {mod, reads} = loadFunctionsModule({
    menusByShareId: new Map([[SHARE_ID, {
      authorId: 'mallory',
      eventId: 'ev1',
      eventOwnerId: 'anna',
      sections: [{name: 'Drinks', drinkIds: ['eigen']}],
    }]]),
    docs: new Map([
      ['users/anna/events/ev1', {customDrinkIds: ['w1']}],
      ['users/anna/customDrinks/w1', SPAETBURGUNDER],
      ['users/mallory/customDrinks/eigen', {name: 'Hauswein', kategorie: 'wein_weisswein'}],
    ]),
  });

  const result = await mod.getSharedMenuWeine({data: {shareId: SHARE_ID}});

  assert.deepEqual(result.event, []);
  assert.deepEqual(result.menue.map((wein) => wein.id), ['eigen']);
  assert.ok(!reads.some((pfad) => pfad.startsWith('users/anna/')), `gelesen: ${reads.join(', ')}`);
});

test('nennt das Menü einen anderen Event-Besitzer als den Autor, liefert es keine Event-Weine', async () => {
  const {mod, reads} = loadFunctionsModule({
    menusByShareId: new Map([[SHARE_ID, {authorId: 'anna', eventId: 'ev1', eventOwnerId: 'ben', sections: []}]]),
    docs: new Map([
      ['users/anna/events/ev1', {customDrinkIds: ['w1']}],
      ['users/anna/customDrinks/w1', SPAETBURGUNDER],
      ['users/ben/events/ev1', {customDrinkIds: ['w1']}],
      ['users/ben/customDrinks/w1', SPAETBURGUNDER],
    ]),
  });

  assert.deepEqual(await mod.getSharedMenuWeine({data: {shareId: SHARE_ID}}), {event: [], menue: []});
  assert.deepEqual(reads, [`menus?shareId=${SHARE_ID}`]);
});

test('liest nur die Bibliothek des Autors; Beiträge zu fremden Getränken zählen nicht', async () => {
  const {mod} = loadFunctionsModule({
    menusByShareId: new Map([[SHARE_ID, {
      authorId: 'anna',
      sections: [{name: 'Drinks', drinkIds: ['fremd', 'erweitert']}],
    }]]),
    docs: new Map([
      ['users/ben/customDrinks/fremd', SPAETBURGUNDER],
      // Annas Beitrag (nur Einheiten) zu Bens Wein „erweitert“
      ['users/anna/customDrinks/erweitert', {extendsOwnerId: 'ben', kategorie: 'wein_rotwein', einheiten: []}],
      ['users/ben/customDrinks/erweitert', SPAETBURGUNDER],
    ]),
  });

  const result = await mod.getSharedMenuWeine({data: {shareId: SHARE_ID}});

  assert.deepEqual(result, {event: [], menue: []});
});

test('ungültige shareId ergibt invalid-argument, unbekannte not-found, ohne Getränke zu lesen', async () => {
  const {mod, MockHttpsError, reads} = loadFunctionsModule();

  for (const shareId of [undefined, '', 'abc', '../menus/x', 42, `${SHARE_ID}/x`]) {
    await assert.rejects(
        () => mod.getSharedMenuWeine({data: {shareId}}),
        (err) => err instanceof MockHttpsError && err.code === 'invalid-argument',
    );
  }
  assert.deepEqual(reads, []);

  await assert.rejects(
      () => mod.getSharedMenuWeine({data: {shareId: SHARE_ID}}),
      (err) => err instanceof MockHttpsError && err.code === 'not-found',
  );
  assert.deepEqual(reads, [`menus?shareId=${SHARE_ID}`]);
});

test('liest keine Pfade aus kaputten IDs und höchstens 50 Getränke', async () => {
  const viele = Array.from({length: 60}, (_, index) => `d${index}`);
  const {mod, reads} = loadFunctionsModule({
    menusByShareId: new Map([[SHARE_ID, {
      authorId: 'anna',
      eventId: '../ev',
      eventOwnerId: 'anna',
      sections: [{name: 'Drinks', drinkIds: ['a/b', '..', '__x__', 42, null, ...viele]}],
    }]]),
  });

  await mod.getSharedMenuWeine({data: {shareId: SHARE_ID}});

  const gelesen = reads.filter((pfad) => pfad.startsWith('users/'));
  assert.equal(gelesen.length, 50);
  assert.ok(gelesen.every((pfad) => /^users\/anna\/customDrinks\/d\d+$/.test(pfad)), gelesen.join(', '));
});

test('ohne gültigen Autor liefert es nichts und liest nichts', async () => {
  for (const authorId of [undefined, '', 'a/b']) {
    const {mod, reads} = loadFunctionsModule({
      menusByShareId: new Map([[SHARE_ID, {
        authorId, eventId: 'ev1', eventOwnerId: authorId, sections: [{name: 'Drinks', drinkIds: ['w1']}],
      }]]),
    });
    assert.deepEqual(await mod.getSharedMenuWeine({data: {shareId: SHARE_ID}}), {event: [], menue: []});
    assert.deepEqual(reads, [`menus?shareId=${SHARE_ID}`]);
  }
});
