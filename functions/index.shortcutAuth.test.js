const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {isFirebaseAdminRequest, firebaseAdminModule} = require('./testSupport');

const SECRET_VALUE = 'test-secret';
// Altbestand des abgeschafften Webimport-PINs, darf keine Rolle mehr spielen
const OLD_PIN_DOC = {salt: 'abc', hash: 'x', failedAttempts: 0};
// Persönlicher Kurzbefehl-Schlüssel (Tech-Check S7): rbk.<uid>.<43 Zeichen base64url>
const TOKEN_SECRET = 'A'.repeat(42) + 'Q';
const TOKEN = `rbk.u1.${TOKEN_SECRET}`;
const TOKEN_DOC = {hash: crypto.createHash('sha256').update(TOKEN_SECRET).digest('hex')};

// Lädt index.js mit gemocktem Firebase. `userData` ist das Nutzerdokument,
// `tokenDoc` das Sicherheitsdokument des persönlichen Schlüssels (null = keiner erzeugt),
// `pinDoc` ein übrig gebliebenes Dokument des abgeschafften PINs,
// `scanCount` der heutige Stand des KI-Tageszählers (null = noch kein Scan heute),
// `limitCheckFails` lässt die Transaktion des Tageszählers scheitern.
// `sharedRecipes` ordnet shareId -> {id, title} zu (Rezepte, auf die ein Freigabe-Link zeigt).
function loadFunctions({userData, tokenDoc = TOKEN_DOC, pinDoc = null, scanCount = null, limitCheckFails = false,
  sharedRecipes = {}}) {
  require('./testSupport').purgeFunctionsCache();
  const Module = require('module');
  const originalLoad = Module._load;
  const saved = [];

  const db = {
    runTransaction: async (fn) => {
      if (limitCheckFails) throw new Error('firestore down');
      return fn({
        get: async () => ({exists: scanCount !== null, data: () => ({count: scanCount})}),
        set: () => {},
        update: () => {},
      });
    },
    batch: () => {
      const vorgaenge = [];
      return {
        set: (ref, data) => vorgaenge.push({name: ref.name, id: ref.id, data}),
        commit: async () => saved.push(...vorgaenge),
      };
    },
    collection: (name) => ({
      where: (_field, _op, value) => ({
        limit: () => ({
          get: async () => {
            const rezept = name === 'recipes' ? sharedRecipes[value] : null;
            return rezept ?
              {empty: false, docs: [{id: rezept.id, data: () => ({title: rezept.title})}]} :
              {empty: true, docs: []};
          },
        }),
      }),
      add: async (data) => {
        saved.push({name, data});
        return {id: 'r1'};
      },
      doc: (id = 'neu1') => ({
        name,
        id,
        get: async () => ({exists: name === 'users', data: () => userData}),
        set: async (data) => saved.push({name, id, data}),
        collection: () => ({
          doc: (docId) => ({
            get: async () => {
              const securityDoc = docId === 'shortcutToken' ? tokenDoc : pinDoc;
              return {exists: !!securityDoc, data: () => securityDoc};
            },
            set: async () => {},
            update: async () => {},
          }),
        }),
      }),
    }),
  };

  Module._load = function(request, parent, isMain, ...args) {
    if (request === 'firebase-functions/v2/https') {
      return {
        onCall: (_o, h) => h,
        onRequest: (_o, h) => h,
        HttpsError: class extends Error {},
      };
    }
    if (request === 'firebase-functions/v2/firestore') {
      return {onDocumentCreated: (_o, h) => h, onDocumentWritten: (_o, h) => h};
    }
    if (request === 'firebase-functions/v2/scheduler') return {onSchedule: (_o, h) => h};
    if (request === 'firebase-functions/params') {
      return {defineSecret: () => ({value: () => SECRET_VALUE})};
    }
    if (isFirebaseAdminRequest(request, parent)) {
      const firestore = () => db;
      firestore.FieldValue = {serverTimestamp: () => ({}), increment: (n) => n};
      firestore.Timestamp = {fromMillis: (ms) => ({ms})};
      return firebaseAdminModule(request, {
        initializeApp: () => {},
        firestore,
        auth: () => ({getUserByEmail: async () => ({uid: 'u1'})}),
        storage: () => ({bucket: () => ({file: () => ({getSignedUrl: async () => ['https://upload.example/signed']})})}),
        messaging: () => ({}),
      });
    }
    if (/^\.\.?\/nutritionNormalization$/.test(request)) {
      return {createNutritionNormalizationUtils: () => ({})};
    }
    if (request === 'nodemailer') return {createTransport: () => ({})};
    if (request === 'sharp') {
      const chain = {resize: () => chain, jpeg: () => chain, toBuffer: async () => Buffer.from('jpeg')};
      return () => chain;
    }
    return originalLoad.call(this, request, parent, isMain, ...args);
  };

  let mod;
  try {
    mod = require('./index');
  } finally {
    // Stubs bleiben aktiv: Handler laden sharp/nodemailer erst beim Aufruf (testSupport setzt zurück).
  }
  return {mod, saved};
}

function makeRes() {
  const res = {statusCode: null, body: null};
  res.set = () => res;
  res.status = (c) => {
    res.statusCode = c;
    return res;
  };
  res.json = (b) => {
    res.body = b;
    return res;
  };
  res.send = () => res;
  return res;
}

function makeReq(overrides = {}) {
  return {
    method: 'POST',
    headers: {'x-shortcut-token': TOKEN},
    body: {rawText: 'Rezept'},
    query: {},
    protocol: 'https',
    get: () => 'host',
    ...overrides,
  };
}

test('createRecipeImportFromText: mit persönlichem Schlüssel erlaubt, ein alter PIN spielt keine Rolle', async () => {
  for (const pinDoc of [null, OLD_PIN_DOC]) {
    const {mod, saved} = loadFunctions({userData: {role: 'edit'}, pinDoc});
    const res = makeRes();
    await mod.createRecipeImportFromText(makeReq(), res);
    assert.equal(res.statusCode, 200);
    assert.equal(saved.length, 1);
  }
});

test('createRecipeImportFromText: optionale url wird als sourceUrl gespeichert', async () => {
  const {mod, saved} = loadFunctions({userData: {role: 'edit'}});
  const res = makeRes();
  await mod.createRecipeImportFromText(makeReq({body: {rawText: 'Rezept', url: ' https://example.com/r '}}), res);
  assert.equal(res.statusCode, 200);
  assert.equal(saved[0].data.sourceUrl, 'https://example.com/r');
});

test('createRecipeImportFromText: ohne url kein sourceUrl-Feld', async () => {
  const {mod, saved} = loadFunctions({userData: {role: 'edit'}});
  await mod.createRecipeImportFromText(makeReq(), makeRes());
  assert.equal('sourceUrl' in saved[0].data, false);
});

test('createRecipeImportFromText: ungültige url -> 400, nichts gespeichert', async () => {
  for (const url of ['javascript:alert(1)', 'kein link', 42]) {
    const {mod, saved} = loadFunctions({userData: {role: 'edit'}});
    const res = makeRes();
    await mod.createRecipeImportFromText(makeReq({body: {rawText: 'Rezept', url}}), res);
    assert.equal(res.statusCode, 400, `url ${url}`);
    assert.equal(saved.length, 0);
  }
});

test('Shortcut-Auth: der gemeinsame Schlüssel ist abgeschaltet -> 401 mit Hinweis auf den eigenen Schlüssel', async () => {
  const {mod, saved} = loadFunctions({userData: {role: 'edit'}});
  const res = makeRes();
  await mod.createRecipeImportFromText(makeReq({headers: {'x-api-key': SECRET_VALUE, 'x-user-email': 'a@b.de'}}), res);
  assert.equal(res.statusCode, 401);
  assert.match(res.body.error, /X-Shortcut-Token/);
  assert.equal(saved.length, 0);
});

test('Shortcut-Auth: ohne Header -> 401 und Name des nötigen Headers', async () => {
  const {mod, saved} = loadFunctions({userData: {role: 'edit'}});
  const res = makeRes();
  await mod.createRecipeImportFromText(makeReq({headers: {}}), res);
  assert.equal(res.statusCode, 401);
  assert.deepEqual(res.body.requiredHeaders, ['X-Shortcut-Token']);
  assert.equal(saved.length, 0);
});

test('Shortcut-Auth: falscher, fremder oder kaputter persönlicher Schlüssel -> 401', async () => {
  const falsch = `rbk.u1.${'B'.repeat(42)}Q`;
  for (const [token, tokenDoc] of [[falsch, TOKEN_DOC], [TOKEN, null], ['rbk.u1.zu-kurz', TOKEN_DOC], ['kein-schluessel', TOKEN_DOC]]) {
    const {mod, saved} = loadFunctions({userData: {role: 'edit'}, tokenDoc});
    const res = makeRes();
    await mod.createRecipeImportFromText(makeReq({headers: {'x-shortcut-token': token}}), res);
    assert.equal(res.statusCode, 401, `Schlüssel ${token}`);
    assert.equal(saved.length, 0);
  }
});

test('Shortcut-Auth: Rolle read -> 403', async () => {
  const {mod} = loadFunctions({userData: {role: 'read'}});
  const res = makeRes();
  await mod.createRecipeImportFromText(makeReq(), res);
  assert.equal(res.statusCode, 403);
});

test('Shortcut-Auth: createRecipeImportFromText akzeptiert isShortcutUser und Rolle admin', async () => {
  for (const userData of [{role: 'read', isShortcutUser: true}, {role: 'admin'}]) {
    const {mod} = loadFunctions({userData});
    const res = makeRes();
    await mod.createRecipeImportFromText(makeReq(), res);
    assert.equal(res.statusCode, 200);
  }
});

test('Shortcut-Auth: addRecipeViaAPI akzeptiert isShortcutUser nicht', async () => {
  const {mod} = loadFunctions({userData: {role: 'read', isShortcutUser: true}});
  const res = makeRes();
  await mod.addRecipeViaAPI(makeReq({body: {}}), res);
  assert.equal(res.statusCode, 403);
});

const IMPORT_BODY = {url: 'https://example.com/rezept'};
const REEL_BODY = {url: 'https://www.instagram.com/reel/abc123/'};

test('KI-Limit: importRecipeShortcut legt Job an, solange das Tageslimit nicht erreicht ist', async () => {
  const {mod, saved} = loadFunctions({userData: {role: 'edit'}, scanCount: 19});
  const res = makeRes();
  await mod.importRecipeShortcut(makeReq({body: IMPORT_BODY}), res);
  assert.equal(res.statusCode, 200);
  assert.equal(saved.length, 1);
});

test('KI-Limit: importRecipeShortcut -> 429 bei erreichtem Tageslimit, kein Job', async () => {
  const {mod, saved} = loadFunctions({userData: {role: 'edit'}, scanCount: 20});
  const res = makeRes();
  await mod.importRecipeShortcut(makeReq({body: IMPORT_BODY}), res);
  assert.equal(res.statusCode, 429);
  assert.equal(saved.length, 0, 'es darf kein Import gespeichert werden');
});

test('KI-Limit: Admin hat ein höheres Tageslimit als edit', async () => {
  const {mod} = loadFunctions({userData: {role: 'admin'}, scanCount: 20});
  const res = makeRes();
  await mod.importRecipeShortcut(makeReq({body: IMPORT_BODY}), res);
  assert.equal(res.statusCode, 200);
});

test('KI-Limit: scrapeInstagramReelShortcut -> 429 bei erreichtem Tageslimit, ohne zu scrapen', async () => {
  const {mod, saved} = loadFunctions({userData: {role: 'edit'}, scanCount: 20});
  const res = makeRes();
  await mod.scrapeInstagramReelShortcut(makeReq({body: REEL_BODY}), res);
  assert.equal(res.statusCode, 429);
  assert.equal(saved.length, 0);
});

// Tech-Check P42: Alle Formen eines Instagram-Beitrags kommen am Instagram-Check vorbei. Das Tageslimit (429)
// hält den Aufruf danach an, bevor gescrapt wird; abgelehnt würde mit 400.
for (const url of [
  'https://www.instagram.com/reels/abc123/',
  'https://www.instagram.com/share/reel/BAbc123/',
  'https://www.instagram.com/kochprofi/reel/abc123/',
  'https://www.instagram.com/kochprofi/p/abc123/',
  'https://m.instagram.com/reel/abc123/',
]) {
  test(`P42: scrapeInstagramReelShortcut nimmt ${url} als Instagram an`, async () => {
    const {mod} = loadFunctions({userData: {role: 'edit'}, scanCount: 20});
    const res = makeRes();
    await mod.scrapeInstagramReelShortcut(makeReq({body: {url}}), res);
    assert.equal(res.statusCode, 429);
  });
}

test('P42: scrapeInstagramReelShortcut lehnt ein Instagram-Profil weiter ab (kein Beitrag)', async () => {
  const {mod} = loadFunctions({userData: {role: 'edit'}, scanCount: 0});
  const res = makeRes();
  await mod.scrapeInstagramReelShortcut(makeReq({body: {url: 'https://www.instagram.com/kochprofi/'}}), res);
  assert.equal(res.statusCode, 400);
});

test('KI-Limit: Zähler nicht prüfbar -> 503 (fail closed), kein Job', async () => {
  const {mod, saved} = loadFunctions({userData: {role: 'edit'}, limitCheckFails: true});
  const res = makeRes();
  await mod.importRecipeShortcut(makeReq({body: IMPORT_BODY}), res);
  assert.equal(res.statusCode, 503);
  assert.equal(saved.length, 0);
});

test('KI-Limit: falscher Schlüssel verbraucht kein Kontingent (401 vor Limit-Prüfung)', async () => {
  const {mod} = loadFunctions({userData: {role: 'edit'}, scanCount: 20});
  const res = makeRes();
  await mod.importRecipeShortcut(makeReq({body: IMPORT_BODY, headers: {'x-shortcut-token': `rbk.u1.${'B'.repeat(43)}`}}), res);
  assert.equal(res.statusCode, 401);
});

const PHOTO_BODY = {images: ['data:image/jpeg;base64,' + 'A'.repeat(200)]};

test('KI-Limit: scanRecipePhotoShortcut legt Job an, solange das Tageslimit nicht erreicht ist', async () => {
  const {mod, saved} = loadFunctions({userData: {role: 'edit'}, scanCount: 19});
  const res = makeRes();
  await mod.scanRecipePhotoShortcut(makeReq({body: PHOTO_BODY}), res);
  assert.equal(res.statusCode, 200);
  assert.equal(saved.filter(({name}) => name === 'recipes').length, 1);
});

test('scanRecipePhotoShortcut: Fotos liegen einzeln neben dem Rezept, im Rezept steht nur ihre Zahl (S44)', async () => {
  const {mod, saved} = loadFunctions({userData: {role: 'edit'}});
  const res = makeRes();
  const images = ['A', 'B'].map((zeichen) => 'data:image/jpeg;base64,' + zeichen.repeat(200));
  await mod.scanRecipePhotoShortcut(makeReq({body: {images, language: 'en'}}), res);

  assert.equal(res.statusCode, 200);
  const rezept = saved.find(({name}) => name === 'recipes');
  assert.equal(rezept.id, res.body.jobId);
  assert.deepEqual(rezept.data.importSource, {type: 'photo', fotos: 2, language: 'en'});
  assert.doesNotMatch(JSON.stringify(rezept.data), /base64/);
  const fotos = saved.filter(({name}) => name === 'importFotos');
  assert.deepEqual(fotos.map(({id}) => id), [`${rezept.id}_0`, `${rezept.id}_1`]);
  fotos.forEach(({data}) => {
    assert.equal(data.userId, 'u1');
    assert.match(data.bild, /^data:image\/jpeg;base64,/);
  });
});

test('KI-Limit: scanRecipePhotoShortcut -> 429 bei erreichtem Tageslimit, kein Job', async () => {
  const {mod, saved} = loadFunctions({userData: {role: 'edit'}, scanCount: 20});
  const res = makeRes();
  await mod.scanRecipePhotoShortcut(makeReq({body: PHOTO_BODY}), res);
  assert.equal(res.statusCode, 429);
  assert.equal(saved.length, 0, 'es darf kein Import gespeichert werden');
});

test('KI-Limit: getVideoUploadUrl legt Job an und gibt URL aus, solange das Tageslimit nicht erreicht ist', async () => {
  const {mod, saved} = loadFunctions({userData: {role: 'edit'}, scanCount: 19});
  const res = makeRes();
  await mod.getVideoUploadUrl(makeReq({body: {}}), res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.uploadUrl, 'https://upload.example/signed');
  assert.equal(saved.length, 1);
});

test('KI-Limit: getVideoUploadUrl -> 429 bei erreichtem Tageslimit, kein Job und keine Upload-URL', async () => {
  const {mod, saved} = loadFunctions({userData: {role: 'edit'}, scanCount: 20});
  const res = makeRes();
  await mod.getVideoUploadUrl(makeReq({body: {}}), res);
  assert.equal(res.statusCode, 429);
  assert.equal(res.body.uploadUrl, undefined);
  assert.equal(saved.length, 0);
});

test('KI-Limit: getVideoUploadUrl -> 503 (fail closed), wenn der Zähler nicht prüfbar ist', async () => {
  const {mod, saved} = loadFunctions({userData: {role: 'edit'}, limitCheckFails: true});
  const res = makeRes();
  await mod.getVideoUploadUrl(makeReq({body: {}}), res);
  assert.equal(res.statusCode, 503);
  assert.equal(saved.length, 0);
});

const API_RECIPE = {title: 'Lachs', ingredients: ['600 g Lachs'], steps: ['Grillen']};

test('addRecipeViaAPI: url wird als sourceUrl im Rezept gespeichert', async () => {
  for (const key of ['url', 'sourceUrl', 'quelle']) {
    const {mod, saved} = loadFunctions({userData: {role: 'edit'}});
    const res = makeRes();
    await mod.addRecipeViaAPI(makeReq({body: {...API_RECIPE, [key]: 'https://www.lecker.de/lachs-17533.html'}}), res);
    assert.equal(res.statusCode, 200, key);
    const recipe = saved.find((e) => e.name === 'recipes').data;
    assert.equal(recipe.sourceUrl, 'https://www.lecker.de/lachs-17533.html', key);
  }
});

test('addRecipeViaAPI: Speisekategorien nur, wie sie in der Liste stehen (Tech-Check P67)', async () => {
  // Ohne Liste in settings/app gilt FALLBACK_MEAL_CATEGORIES
  const erwartet = [
    [{speisekategorie: 'Dessert'}, ['Desserts']],
    [{category: 'Side Dish'}, ['Beilagen & Grundrezepte']],
    [{kategorie: ['Hauptgericht', 'Suppen & Eintöpfe']}, ['Hauptspeisen', 'Suppen & Eintöpfe']],
    [{speisekategorie: 'Snack'}, undefined],
    [{}, undefined],
  ];
  for (const [felder, speisekategorie] of erwartet) {
    const {mod, saved} = loadFunctions({userData: {role: 'edit'}});
    const res = makeRes();
    await mod.addRecipeViaAPI(makeReq({body: {...API_RECIPE, ...felder}}), res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(saved.find((e) => e.name === 'recipes').data.speisekategorie, speisekategorie, JSON.stringify(felder));
  }
});

test('addRecipeViaAPI: Zwischenüberschriften als „###“ oder Objekt werden zu {type: heading}', async () => {
  const {mod, saved} = loadFunctions({userData: {role: 'edit'}});
  const res = makeRes();
  await mod.addRecipeViaAPI(makeReq({body: {
    title: 'Käsekuchen',
    ingredients: ['### Für den Boden', '200 g Mehl', {type: 'heading', text: 'Für die Füllung'}, '500 g Quark'],
    steps: ['Boden backen.', 'Füllung verteilen.'],
  }}), res);
  assert.equal(res.statusCode, 200);
  const recipe = saved.find((e) => e.name === 'recipes').data;
  assert.deepEqual(recipe.ingredients, [
    {type: 'heading', text: 'Für den Boden'},
    {type: 'ingredient', text: '200 g Mehl'},
    {type: 'heading', text: 'Für die Füllung'},
    {type: 'ingredient', text: '500 g Quark'},
  ]);
  // Ohne Überschrift bleibt die bisherige Form, und nie "[object Object]"
  assert.deepEqual(recipe.steps, ['Boden backen.', 'Füllung verteilen.']);
});

test('addRecipeViaAPI: kochdauer hat Vorrang und bleibt unverändert, sonst Garen + Vorbereitung aufgerundet', async () => {
  const faelle = [
    // [Felder, erwartete kochdauer (undefined: Feld fehlt)]
    [{kochdauer: 37, cookTime: 30, prepTime: 15}, 37],
    [{kochdauer: '1 Std. 30 Min.'}, 90],
    [{cookTime: 30, prepTime: 12}, 45],
    [{cookTime: 30, zubereitungszeit: 15}, 45],
    [{cookTime: 30, zubereitungszeit: 20}, 60],
    [{kochzeit: '25 min', zubereitungszeit: '10 min'}, 35],
    [{cookTime: 'PT1H40M'}, 105],
    [{prepTime: 7}, 10],
    [{kochdauer: 0, kochzeit: 46}, 60],
    [{}, undefined],
    [{cookTime: '', prepTime: null}, undefined],
  ];
  for (const [felder, erwartet] of faelle) {
    const {mod, saved} = loadFunctions({userData: {role: 'edit'}});
    const res = makeRes();
    await mod.addRecipeViaAPI(makeReq({body: {...API_RECIPE, ...felder}}), res);
    assert.equal(res.statusCode, 200, JSON.stringify(felder));
    const recipe = saved.find((e) => e.name === 'recipes').data;
    assert.equal(recipe.kochdauer, erwartet, JSON.stringify(felder));
    if (erwartet === undefined) assert.equal('kochdauer' in recipe, false, JSON.stringify(felder));
  }
});

test('addRecipeViaAPI: nur Überschriften ohne Zutat -> 400', async () => {
  const {mod, saved} = loadFunctions({userData: {role: 'edit'}});
  const res = makeRes();
  await mod.addRecipeViaAPI(makeReq({body: {title: 'Leer', ingredients: ['### Teig'], steps: ['Backen.']}}), res);
  assert.equal(res.statusCode, 400);
  assert.equal(saved.filter((e) => e.name === 'recipes').length, 0);
});

test('addRecipeViaAPI: ohne url kein sourceUrl, ungültige url -> 400', async () => {
  let {mod, saved} = loadFunctions({userData: {role: 'edit'}});
  await mod.addRecipeViaAPI(makeReq({body: API_RECIPE}), makeRes());
  assert.equal('sourceUrl' in saved.find((e) => e.name === 'recipes').data, false);

  ({mod, saved} = loadFunctions({userData: {role: 'edit'}}));
  const res = makeRes();
  await mod.addRecipeViaAPI(makeReq({body: {...API_RECIPE, url: 'javascript:alert(1)'}}), res);
  assert.equal(res.statusCode, 400);
  assert.equal(saved.filter((e) => e.name === 'recipes').length, 0);
});

test('addRecipeViaAPI: Freigabe-Link in den Notizen verlinkt die passende Zutat aufs Rezept', async () => {
  const shareId = '1cf2634c-c0ee-4c53-95d1-e87020dc70dd';
  const {mod, saved} = loadFunctions({
    userData: {role: 'edit'},
    sharedRecipes: {[shareId]: {id: 'sirup1', title: 'Glühweinsirup'}},
  });
  const res = makeRes();
  const notizen = `Alkoholfreier Punsch.\n\nRezept für den Glühweinsirup: https://broubook.web.app/share/${shareId}`;
  await mod.addRecipeViaAPI(makeReq({body: {
    title: 'Kinderpunsch mit Glühweinsirup',
    portionen: 5,
    ingredients: ['500 ml Wasser', '625 ml naturtrüber Apfelsaft', '100 ml Glühweinsirup', '1 Orange'],
    steps: ['Den Glühweinsirup in den Apfelsaft rühren.'],
    notizen,
  }}), res);
  assert.equal(res.statusCode, 200);
  const recipe = saved.find((e) => e.name === 'recipes').data;
  assert.deepEqual(recipe.ingredients,
      ['500 ml Wasser', '625 ml naturtrüber Apfelsaft', '100 ml #recipe:sirup1:Glühweinsirup', '1 Orange']);
  // Die Notizen bleiben, wie sie kamen.
  assert.equal(recipe.notizen, notizen);
  assert.deepEqual(res.body.verlinkteRezepte,
      [{recipeId: 'sirup1', title: 'Glühweinsirup', zutat: '100 ml Glühweinsirup'}]);
});

test('addRecipeViaAPI: Freigabe-Link ohne Rezept dahinter lässt die Zutaten unverändert', async () => {
  const {mod, saved} = loadFunctions({userData: {role: 'edit'}});
  const res = makeRes();
  await mod.addRecipeViaAPI(makeReq({body: {
    ...API_RECIPE,
    notizen: 'Dazu passt https://broubook.web.app/share/gibt-es-nicht-123',
  }}), res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(saved.find((e) => e.name === 'recipes').data.ingredients, API_RECIPE.ingredients);
  assert.deepEqual(res.body.verlinkteRezepte, []);
});
