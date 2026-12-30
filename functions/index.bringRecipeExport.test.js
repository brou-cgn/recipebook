const test = require('node:test');
const assert = require('node:assert/strict');
const {isFirebaseAdminRequest, firebaseAdminModule} = require('./testSupport');

let bringRecipeExport;

function loadFunction(firestoreImpl) {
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

      return {
        onCall: (_opts, handler) => handler,
        onRequest: (opts, handler) => Object.assign(handler, {opts}),
        HttpsError: MockHttpsError,
      };
    }

    if (request === 'firebase-functions/v2/firestore') {
      return {
        onDocumentCreated: (_opts, handler) => handler,
        onDocumentWritten: (_opts, handler) => handler,
      };
    }

    if (request === 'firebase-functions/v2/scheduler') {
      return {
        onSchedule: (_opts, handler) => handler,
      };
    }

    if (request === 'firebase-functions/params') {
      return {
        defineSecret: () => ({
          value: () => 'test-secret',
        }),
      };
    }

    if (isFirebaseAdminRequest(request, parent)) {
      const firestoreFactory = firestoreImpl || (() => ({
        collection: () => ({
          where: () => ({
            limit: () => ({
              get: async () => ({empty: true, docs: []}),
            }),
          }),
          doc: () => ({
            get: async () => ({exists: false, data: () => ({})}),
            set: async () => {},
          }),
        }),
      }));
      firestoreFactory.FieldValue = {
        serverTimestamp: () => ({seconds: 0, nanos: 0}),
      };
      return firebaseAdminModule(request, {
        initializeApp: () => {},
        firestore: firestoreFactory,
      });
    }

    if (/^\.\.?\/nutritionNormalization$/.test(request)) {
      return {
        createNutritionNormalizationUtils: () => ({
          parseIngredientForNutrition: () => null,
        }),
      };
    }


    if (request === 'nodemailer') {
      return {
        createTransport: () => ({
          sendMail: async () => ({}),
        }),
      };
    }

    if (request === 'sharp') {
      const chain = {
        rotate: () => chain,
        resize: () => chain,
        png: () => chain,
        toBuffer: async () => Buffer.from(''),
      };
      return () => chain;
    }

    return originalLoad.call(this, request, parent, isMain, ...args);
  };

  bringRecipeExport = require('./index').bringRecipeExport;
  // Stubs bleiben aktiv: Handler laden sharp/nodemailer erst beim Aufruf (testSupport setzt zurück).
}

function createRes() {
  return {
    headers: {},
    statusCode: null,
    body: undefined,
    set(name, value) {
      this.headers[name] = value;
      return this;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    send(payload) {
      this.body = payload;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test.beforeEach(() => {
  loadFunction();
});

test(
    'allows preflight for broubook.web.app and returns strict CORS headers',
    async () => {
      const req = {
        method: 'OPTIONS',
        headers: {origin: 'https://broubook.web.app'},
      };
      const res = createRes();

      await bringRecipeExport(req, res);

      assert.equal(res.statusCode, 204);
      assert.equal(
          res.headers['Access-Control-Allow-Origin'],
          'https://broubook.web.app',
      );
      assert.equal(
          res.headers['Access-Control-Allow-Methods'],
          'GET, POST, OPTIONS',
      );
      assert.equal(res.headers['Access-Control-Allow-Headers'], 'Content-Type');
      assert.equal(res.headers.Vary, 'Origin');
    },
);

test(
    'allows preflight for broubook.firebaseapp.com and returns strict CORS headers',
    async () => {
      const req = {
        method: 'OPTIONS',
        headers: {origin: 'https://broubook.firebaseapp.com'},
      };
      const res = createRes();

      await bringRecipeExport(req, res);

      assert.equal(res.statusCode, 204);
      assert.equal(
          res.headers['Access-Control-Allow-Origin'],
          'https://broubook.firebaseapp.com',
      );
      assert.equal(
          res.headers['Access-Control-Allow-Methods'],
          'GET, POST, OPTIONS',
      );
      assert.equal(res.headers['Access-Control-Allow-Headers'], 'Content-Type');
      assert.equal(res.headers.Vary, 'Origin');
    },
);

test('rejects preflight for disallowed origin', async () => {
  const req = {
    method: 'OPTIONS',
    headers: {origin: 'https://evil.example'},
  };
  const res = createRes();

  await bringRecipeExport(req, res);

  assert.equal(res.statusCode, 403);
  assert.equal(res.body, 'Forbidden origin');
});

test('allows preflight without origin header', async () => {
  const req = {
    method: 'OPTIONS',
    headers: {},
  };
  const res = createRes();

  await bringRecipeExport(req, res);

  assert.equal(res.statusCode, 204);
  assert.equal(res.headers['Access-Control-Allow-Origin'], undefined);
});

test('rejects non-preflight request for disallowed origin', async () => {
  const req = {
    method: 'POST',
    headers: {origin: 'https://evil.example'},
    body: {},
    rawBody: Buffer.from('{}'),
  };
  const res = createRes();

  await bringRecipeExport(req, res);

  assert.equal(res.statusCode, 403);
  assert.equal(res.body, 'Forbidden origin');
});

test('allows request without origin header', async () => {
  const req = {
    method: 'POST',
    headers: {},
    body: {},
    rawBody: Buffer.from('{}'),
  };
  const res = createRes();

  await bringRecipeExport(req, res);

  assert.equal(res.statusCode, 400);
  assert.equal(res.body, 'Missing shareId or items');
});

// Firestore stub that serves one recipe for any shareId lookup, so the GET
// fallback path renders real ingredient lines.
function recipeFirestore(ingredients) {
  return () => ({
    collection: (name) => ({
      where: () => ({
        limit: () => ({
          get: async () => (name === 'recipes' ? {
            empty: false,
            docs: [{data: () => ({title: 'Kuchen', ingredients})}],
          } : {empty: true, docs: []}),
        }),
      }),
      doc: () => ({
        get: async () => ({exists: false, data: () => ({})}),
        set: async () => {},
      }),
    }),
  });
}

test('moves parentheses into the Menge/Beschreibung part of the line', async () => {
  loadFunction(recipeFirestore([
    '200 g Mehl (Type 405)',
    '1 Zwiebel (klein), gewürfelt',
    '2 Dosen Tomaten (geschält) (400 g)',
  ]));
  const req = {method: 'GET', headers: {}, query: {shareId: 'abc'}};
  const res = createRes();

  await bringRecipeExport(req, res);

  assert.equal(res.statusCode, 200);
  const jsonLd = JSON.parse(
      res.body.match(
          /<script type="application\/ld\+json">(.*?)<\/script>/s,
      )[1],
  );
  assert.deepEqual(jsonLd.recipeIngredient, [
    '200 g Mehl, Type 405',
    '1 Zwiebel, gewürfelt, klein',
    '2 Dosen Tomaten, geschält, 400 g',
  ]);
});

test('leaves lines without parentheses byte-for-byte unchanged', async () => {
  loadFunction(recipeFirestore(['200 g  Mehl', '1 Zwiebel, gewürfelt']));
  const req = {method: 'GET', headers: {}, query: {shareId: 'abc'}};
  const res = createRes();

  await bringRecipeExport(req, res);

  const jsonLd = JSON.parse(
      res.body.match(
          /<script type="application\/ld\+json">(.*?)<\/script>/s,
      )[1],
  );
  assert.deepEqual(jsonLd.recipeIngredient, ['200 g  Mehl', '1 Zwiebel, gewürfelt']);
});

test('leaves a line that is nothing but a parenthesis untouched', async () => {
  loadFunction(recipeFirestore(['(nach Belieben)']));
  const req = {method: 'GET', headers: {}, query: {shareId: 'abc'}};
  const res = createRes();

  await bringRecipeExport(req, res);

  const jsonLd = JSON.parse(
      res.body.match(
          /<script type="application\/ld\+json">(.*?)<\/script>/s,
      )[1],
  );
  assert.deepEqual(jsonLd.recipeIngredient, ['(nach Belieben)']);
});

// --- Übergabe wie aus der App: POST legt die Zeilen ab, GET mit exportId liefert die Seite (Tech-Check S55) ---

const REZEPT = '11111111-1111-4111-8111-111111111111';
const MENUE = '22222222-2222-4222-8222-222222222222';
const PRAEPARIERT = '</script><script>x</script>';

/**
 * Firestore im Speicher mit einem geteilten Rezept, einem geteilten Menü und einem Event von „anna“.
 * @param {{titel?: string}} [optionen]
 * @return {{firestore: Function, exporte: Map}} exporte: was unter bringExports abgelegt wurde
 */
function ablage({titel = 'Kuchen'} = {}) {
  const exporte = new Map();
  const geteilt = {
    recipes: [{shareId: REZEPT, title: titel, ingredients: ['200 g Mehl']}],
    menus: [{shareId: MENUE, name: 'Sonntag', recipeIds: []}],
  };
  const pfade = {'users/anna/events/event1': {eventName: 'Sommerfest'}};
  const dokument = (pfad) => ({
    id: pfad.split('/').pop(),
    get: async () => {
      const daten = pfad.startsWith('bringExports/') ? exporte.get(pfad.split('/')[1]) : pfade[pfad];
      return {exists: Boolean(daten), data: () => daten};
    },
    set: async (daten) => exporte.set(pfad.split('/')[1], daten),
    collection: (name) => sammlung(`${pfad}/${name}`),
  });
  const sammlung = (pfad) => ({
    doc: (id = `export${exporte.size + 1}`) => dokument(`${pfad}/${id}`),
    where: (feld, _op, wert) => {
      const docs = (geteilt[pfad] || []).filter((d) => d[feld] === wert).map((d) => ({data: () => d}));
      const abfrage = {limit: () => abfrage, select: () => abfrage, get: async () => ({empty: docs.length === 0, docs})};
      return abfrage;
    },
  });
  return {firestore: () => ({collection: sammlung}), exporte};
}

async function sende(body) {
  const res = createRes();
  await bringRecipeExport({method: 'POST', headers: {origin: 'https://broubook.web.app'}, body}, res);
  return res;
}

async function hole(query) {
  const res = createRes();
  await bringRecipeExport({method: 'GET', headers: {}, query}, res);
  return res;
}

const scriptBloecke = (html) => html.match(/<script/gi).length;
const leseJsonLd = (html) => JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);

for (const [weg, aufruf, titel] of [
  ['Rezept', {shareId: REZEPT}, 'Kuchen'],
  ['Menü', {shareId: MENUE}, 'Sonntag'],
  ['Event', {shareId: 'event1', eventOwnerId: 'anna'}, 'Rezept'],
]) {
  test(`Übergabe aus ${weg}: Bring! bekommt genau die Zeilen der Einkaufsliste`, async () => {
    loadFunction(ablage().firestore);
    const {statusCode, body} = await sende({...aufruf, items: ['200 g Mehl', '2 Zwiebeln, klein']});
    assert.equal(statusCode, 200);

    const seite = await hole({shareId: aufruf.shareId, exportId: body.exportId});
    assert.equal(seite.statusCode, 200);
    const jsonLd = leseJsonLd(seite.body);
    assert.equal(jsonLd.name, titel);
    assert.deepEqual(jsonLd.recipeIngredient, ['200 g Mehl', '2 Zwiebeln, klein']);
    assert.ok(seite.body.includes('<li>200 g Mehl</li><li>2 Zwiebeln, klein</li>'));
  });
}

test('leere Zeilen entfallen, die Seite landet in keinem Cache, und die Zahl der Instanzen ist begrenzt', async () => {
  loadFunction(ablage().firestore);
  const {body} = await sende({shareId: REZEPT, items: ['', '1 Ei', '  ']});
  const seite = await hole({shareId: REZEPT, exportId: body.exportId});
  assert.deepEqual(leseJsonLd(seite.body).recipeIngredient, ['1 Ei']);
  assert.equal(seite.headers['Cache-Control'], 'no-store');
  assert.equal(bringRecipeExport.opts.maxInstances, 10);
});

test('ein script-Tag in einer Zutat bleibt Text', async () => {
  loadFunction(ablage().firestore);
  const {body} = await sende({shareId: REZEPT, items: [`1 Ei ${PRAEPARIERT}`]});
  const seite = await hole({shareId: REZEPT, exportId: body.exportId});
  assert.equal(scriptBloecke(seite.body), 1);
  assert.deepEqual(leseJsonLd(seite.body).recipeIngredient, [`1 Ei ${PRAEPARIERT}`]);
});

test('ein script-Tag im Titel bleibt Text, mit und ohne exportId', async () => {
  loadFunction(ablage({titel: PRAEPARIERT}).firestore);
  const {body} = await sende({shareId: REZEPT, items: ['1 Ei']});
  for (const query of [{shareId: REZEPT, exportId: body.exportId}, {shareId: REZEPT}]) {
    const seite = await hole(query);
    assert.equal(seite.statusCode, 200);
    assert.equal(scriptBloecke(seite.body), 1);
    assert.equal(leseJsonLd(seite.body).name, PRAEPARIERT);
  }
});

test('500 Zeilen mit je 500 Zeichen gehen durch, mehr und anderes als Text nicht', async () => {
  const {firestore, exporte} = ablage();
  loadFunction(firestore);
  const lang = 'x'.repeat(500);
  assert.equal((await sende({shareId: REZEPT, items: Array(500).fill(lang)})).statusCode, 200);
  assert.equal((await sende({shareId: REZEPT, items: []})).statusCode, 200);
  assert.equal(exporte.size, 2);

  for (const items of [Array(501).fill('1 Ei'), [`${lang}x`], [7], [null], [{text: '1 Ei'}], ['1 Ei', ['2 Eier']]]) {
    const res = await sende({shareId: REZEPT, items});
    assert.equal(res.statusCode, 400);
    assert.equal(res.body, 'Invalid items');
  }
  assert.equal(exporte.size, 2);
});

test('ohne Rezept, Menü oder Event zu dieser shareId wird nichts abgelegt', async () => {
  const {firestore, exporte} = ablage();
  loadFunction(firestore);
  for (const aufruf of [
    {shareId: '33333333-3333-4333-8333-333333333333'},
    {shareId: 'event1'},
    {shareId: [REZEPT]},
    {shareId: {a: 1}},
    {shareId: 'event1', eventOwnerId: 'bert'},
    {shareId: 'event2', eventOwnerId: 'anna'},
    {shareId: 'event1', eventOwnerId: null},
    {shareId: REZEPT, eventOwnerId: 'anna'},
    {shareId: 'events/event1', eventOwnerId: 'anna'},
    {shareId: 'event1', eventOwnerId: 'x/y/users/anna'},
  ]) {
    const res = await sende({...aufruf, items: ['1 Ei']});
    assert.equal(res.statusCode, 400, JSON.stringify(aufruf));
    assert.equal(res.body, 'Unknown shareId');
  }
  assert.equal(exporte.size, 0);
});
