const test = require('node:test');
const assert = require('node:assert/strict');
const {isFirebaseAdminRequest, firebaseAdminModule} = require('./testSupport');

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

  const recipesByShareId = state.recipesByShareId || new Map();
  const menusByShareId = state.menusByShareId || new Map();
  const recipesById = state.recipesById || new Map();
  const publicGroupIds = state.publicGroupIds || [];
  // Gelesene Rezept-IDs (doc().get()), damit Tests die Obergrenze prüfen können
  const docReads = state.docReads || [];
  // Kategoriebilder (Tech-Check P34, PR 2a): Dokumente, Lesezugriffe ('index' bzw. die ID)
  const categoryImages = state.categoryImages || new Map();
  const categoryReads = state.categoryReads || [];
  // Rezept-Updates (shareRecipe speichert ein Vorschaubild nur für eigene Bilder)
  const recipeUpdates = state.recipeUpdates || [];
  // Storage: abgelegte Dateien und öffentlich gemachte Pfade
  const storageFiles = state.storageFiles || new Map();
  const storageSaves = state.storageSaves || [];

  const queryResult = async (name, field, value) => {
    if (name === 'groups' && field === 'type' && value === 'public') {
      return {
        empty: publicGroupIds.length === 0,
        docs: publicGroupIds.map((id) => ({id, data: () => ({type: 'public'})})),
      };
    }
    if (field !== 'shareId') return {empty: true, docs: []};
    if (name === 'recipes') {
      const entry = recipesByShareId.get(value);
      if (!entry) return {empty: true, docs: []};
      return {
        empty: false,
        docs: [{
          id: entry.id,
          data: () => entry.data,
          ref: {update: async (felder) => recipeUpdates.push({id: entry.id, felder})},
        }],
      };
    }
    if (name === 'menus') {
      const entry = menusByShareId.get(value);
      if (!entry) return {empty: true, docs: []};
      return {
        empty: false,
        docs: [{id: entry.id, data: () => entry.data}],
      };
    }
    return {empty: true, docs: []};
  };

  const db = {
    collection: (name) => ({
      // getGuestRecipes liest die ganze Sammlung recipes
      get: async () => {
        const docs = name === 'recipes' ?
          [...recipesById].map(([id, data]) => ({id, data: () => data})) : [];
        return {empty: docs.length === 0, docs};
      },
      where: (field, _op, value) => ({
        limit: () => ({get: () => queryResult(name, field, value)}),
        get: () => queryResult(name, field, value),
      }),
      // Index der Kategoriebilder: nur die ausgewählten Felder, ohne Bilddaten
      select: (...felder) => ({
        limit: () => ({
          get: async () => {
            categoryReads.push('index');
            const docs = name === 'categoryImages' ? [...categoryImages].map(([id, daten]) => ({
              id,
              data: () => Object.fromEntries(felder.filter((f) => f in daten).map((f) => [f, daten[f]])),
            })) : [];
            return {empty: docs.length === 0, docs};
          },
        }),
      }),
      doc: (id) => ({
        id,
        sammlung: name,
        get: async () => {
          docReads.push(id);
          const data = recipesById.get(id);
          return {
            exists: Boolean(data),
            id,
            data: () => data,
          };
        },
      }),
    }),
    doc: () => ({
      get: async () => ({exists: false, data: () => ({})}),
    }),
    getAll: async (...refs) => refs.map((ref) => {
      if (ref.sammlung !== 'categoryImages') throw new Error(`getAll: unerwartet ${ref.sammlung}`);
      categoryReads.push(ref.id);
      const daten = categoryImages.get(ref.id);
      return {id: ref.id, exists: Boolean(daten), data: () => daten};
    }),
    runTransaction: async (handler) => handler({
      get: async () => ({exists: false, data: () => ({})}),
      set: () => {},
    }),
  };

  Module._load = function(request, parent, isMain, ...args) {
    if (request === 'firebase-functions/v2/https') {
      return {
        onCall: (opts, handler) => {
          const wrapped = async (request) => handler(request);
          wrapped.__opts = opts;
          return wrapped;
        },
        onRequest: (_opts, handler) => handler,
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
      return {onSchedule: (_opts, handler) => handler};
    }

    if (request === 'firebase-functions/params') {
      return {defineSecret: () => ({value: () => 'test-secret'})};
    }

    if (isFirebaseAdminRequest(request, parent)) {
      const firestore = () => db;
      firestore.FieldValue = {serverTimestamp: () => ({})};
      return firebaseAdminModule(request, {
        initializeApp: () => {},
        firestore,
        auth: () => ({getUser: async () => ({uid: 'u1'})}),
        storage: () => ({bucket: () => ({
          name: 'test-bucket',
          file: (pfad) => ({
            exists: async () => [storageFiles.has(pfad)],
            save: async (inhalt) => {
              storageFiles.set(pfad, inhalt);
              storageSaves.push(pfad);
            },
            makePublic: async () => {},
          }),
        })}),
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
    if (request === 'sharp') {
      const chain = {
        rotate: () => chain,
        resize: () => chain,
        flatten: () => chain,
        png: () => chain,
        jpeg: () => chain,
        toBuffer: async () => Buffer.from(''),
      };
      return () => chain;
    }

    return originalLoad.call(this, request, parent, isMain, ...args);
  };

  const mod = require('./index');
  // Stubs bleiben aktiv: Handler laden sharp/nodemailer erst beim Aufruf (testSupport setzt zurück).

  return {mod, MockHttpsError};
}

test('shared callable functions are public and have CORS', () => {
  const {mod} = loadFunctionsModule();

  const functionNames = [
    'getSharedRecipeByShareId',
    'getSharedMenuByShareId',
    'getSharedRecipesByIds',
    'getSharedLinkedRecipes',
    'getSharedMenuWeine',
  ];

  functionNames.forEach((name) => {
    assert.equal(mod[name].__opts.invoker, 'public');
    assert.equal(mod[name].__opts.region, 'us-central1');
    assert.ok(Array.isArray(mod[name].__opts.cors));
    assert.ok(mod[name].__opts.cors.some((origin) => origin === 'https://broubook.web.app'));
  });
});

test('getSharedRecipeByShareId returns recipe for valid shareId', async () => {
  const shareId = '81a9ba26-c6e0-4fde-8501-340c248ae246';
  const {mod} = loadFunctionsModule({
    recipesByShareId: new Map([[shareId, {id: 'r1', data: {title: 'Shared'}}]]),
  });

  const result = await mod.getSharedRecipeByShareId({data: {shareId}});

  assert.deepEqual(result, {recipe: {id: 'r1', title: 'Shared'}});
});

test('getSharedMenuByShareId throws not-found when menu does not exist', async () => {
  const shareId = '81a9ba26-c6e0-4fde-8501-340c248ae246';
  const {mod, MockHttpsError} = loadFunctionsModule();

  await assert.rejects(
      () => mod.getSharedMenuByShareId({data: {shareId}}),
      (err) => err instanceof MockHttpsError && err.code === 'not-found',
  );
});

test('getSharedMenuByShareId liefert die Uhrzeiten der Gänge, aber weder den Ablauf noch seine Haken', async () => {
  const shareId = '81a9ba26-c6e0-4fde-8501-340c248ae246';
  const gangZeiten = [{sektionName: 'Vorspeise', beginn: 1170}];
  const ablaufHaken = {'r1|a1|arbeit|Schneiden': {am: 1798300000000, fuer: '2026-12-24'}};
  const {mod} = loadFunctionsModule({
    menusByShareId: new Map([[shareId, {id: 'm1', data: {name: 'Festessen', gangZeiten, ablauf: {version: 1, zeilen: []}, ablaufHaken}}]]),
  });

  assert.deepEqual(await mod.getSharedMenuByShareId({data: {shareId}}), {menu: {id: 'm1', name: 'Festessen', gangZeiten}});
});

test('getSharedRecipesByIds only returns recipes referenced by shared menu', async () => {
  const shareId = '81a9ba26-c6e0-4fde-8501-340c248ae246';
  const {mod} = loadFunctionsModule({
    menusByShareId: new Map([[shareId, {
      id: 'm1',
      data: {
        sections: [{recipeIds: ['r1', 'r2']}],
        recipeIds: ['r3'],
      },
    }]]),
    recipesById: new Map([
      ['r1', {title: 'One'}],
      ['r3', {title: 'Three'}],
      ['r9', {title: 'Nine'}],
    ]),
  });

  const result = await mod.getSharedRecipesByIds({
    data: {shareId, recipeIds: ['r9', 'r1', 'r3']},
  });

  assert.deepEqual(result, {
    recipes: [
      {id: 'r1', title: 'One'},
      {id: 'r3', title: 'Three'},
    ],
  });
});

// Weinbegleitung (docs/vorhaben/weinbegleitung.md, PR 5): Freigabe-Seiten zeigen den gespeicherten
// Snapshot und die Gericht-Profile. Beides muss unverändert mitkommen, sonst sähen Gäste nichts.
test('Freigaben liefern Weinbegleitung des Menüs und Weinprofile der Rezepte mit', async () => {
  const shareId = '81a9ba26-c6e0-4fde-8501-340c248ae246';
  const weinbegleitung = {
    modus: 'proGang',
    gaenge: [{sektionIndex: 0, sektionName: 'Hauptgang', stilId: 'rot_kraeftig', alternativen: [], label: 'passt gut', regelIds: ['R7'], fixiert: false, hinweis: null}],
    rulesVersion: '2026-11-1',
    inputHash: 'h',
  };
  const weinprofil = {rolle: 'hauptgericht', hauptkomponente: 'rind_lamm', inputHash: 'p', schemaVersion: 1};
  const {mod} = loadFunctionsModule({
    menusByShareId: new Map([[shareId, {id: 'm1', data: {sections: [{name: 'Hauptgang', recipeIds: ['r1']}], weinbegleitung}}]]),
    recipesByShareId: new Map([[shareId, {id: 'r1', data: {title: 'Braten', weinprofil}}]]),
    recipesById: new Map([['r1', {title: 'Braten', weinprofil}]]),
  });

  const menu = await mod.getSharedMenuByShareId({data: {shareId}});
  const rezepte = await mod.getSharedRecipesByIds({data: {shareId, recipeIds: ['r1']}});
  const rezept = await mod.getSharedRecipeByShareId({data: {shareId}});

  assert.deepEqual(menu.menu.weinbegleitung, weinbegleitung);
  assert.deepEqual(rezepte.recipes[0].weinprofil, weinprofil);
  assert.deepEqual(rezept.recipe.weinprofil, weinprofil);
});

// Verlinkte Rezepte auf der Freigabe-Seite (Zutat „#recipe:{id}:{name}"): Ohne sie öffnet ein Gast
// aus dem geteilten Rezept heraus kein verlinktes Rezept.
const LINK_SHARE_ID = '81a9ba26-c6e0-4fde-8501-340c248ae246';

const sharedRecipeWith = (data, id = 'geteilt') => new Map([[LINK_SHARE_ID, {id, data}]]);
const linkedIdsOf = (result) => result.recipes.map((recipe) => recipe.id);

test('getSharedLinkedRecipes liefert verlinkte Rezepte über mehrere Stufen, ohne Doppelte und Kreise', async () => {
  const {mod} = loadFunctionsModule({
    recipesByShareId: sharedRecipeWith({
      title: 'Pizza',
      ingredients: [
        {type: 'heading', text: 'Teig'},
        '1 Teil #recipe:teig:Pizzateig',
        {type: 'ingredient', text: '200 ml #recipe:sauce:Tomatensoße'},
        // Leerzeichen in der ID (kam in Produktion vor) gehört nicht dazu: dasselbe Rezept
        '#recipe:te ig:Pizzateig',
        '#recipe:pizza:Pizza',
        '100 g Mozzarella',
      ],
    }, 'pizza'),
    recipesById: new Map([
      ['teig', {title: 'Pizzateig', ingredients: ['500 g Mehl', '#recipe:sauerteig:Sauerteig']}],
      ['sauce', {title: 'Tomatensoße', ingredients: ['#recipe:pizza:Pizza', '#recipe:teig:Pizzateig']}],
      ['sauerteig', {title: 'Sauerteig', ingredients: ['Roggenmehl']}],
    ]),
  });

  const result = await mod.getSharedLinkedRecipes({data: {shareId: LINK_SHARE_ID}});

  assert.deepEqual(linkedIdsOf(result), ['teig', 'sauce', 'sauerteig']);
  assert.deepEqual(result.recipes[0], {
    id: 'teig',
    title: 'Pizzateig',
    ingredients: ['500 g Mehl', '#recipe:sauerteig:Sauerteig'],
  });
});

test('getSharedLinkedRecipes liefert keine Entwürfe, keine laufenden Importe und keine Rezepte fremder Listen', async () => {
  const docReads = [];
  const {mod} = loadFunctionsModule({
    docReads,
    publicGroupIds: ['oeffentlich'],
    recipesByShareId: sharedRecipeWith({
      title: 'Hauptgericht',
      groupId: 'oeffentlich',
      ingredients: [
        '#recipe:ohne-liste:Ohne Liste',
        '#recipe:oeffentliche-liste:In der öffentlichen Liste',
        '#recipe:veroeffentlicht:Aus einer Liste veröffentlicht',
        '#recipe:entwurf:Entwurf',
        '#recipe:import:Import läuft',
        '#recipe:fremde-liste:Fremde Liste',
        '#recipe:geloescht:Gelöscht',
      ],
    }),
    recipesById: new Map([
      ['ohne-liste', {title: 'Ohne Liste'}],
      ['oeffentliche-liste', {title: 'In der öffentlichen Liste', groupId: 'oeffentlich'}],
      ['veroeffentlicht', {title: 'Veröffentlicht', groupId: 'familie', publishedToPublic: true}],
      // Entwurf bleibt zu, selbst wenn die Autor-ID der des Links gliche
      ['entwurf', {title: 'Entwurf', isPrivate: true, authorId: 'freigabe-link'}],
      ['import', {title: 'Import läuft', isTemp: true}],
      ['fremde-liste', {title: 'Fremde Liste', groupId: 'familie', ingredients: ['#recipe:dahinter:Dahinter']}],
      ['dahinter', {title: 'Dahinter'}],
    ]),
  });

  const result = await mod.getSharedLinkedRecipes({data: {shareId: LINK_SHARE_ID}});

  assert.deepEqual(linkedIdsOf(result), ['ohne-liste', 'oeffentliche-liste', 'veroeffentlicht']);
  // Was nicht geliefert wird, wird auch nicht weiterverfolgt
  assert.ok(!docReads.includes('dahinter'));
});

test('getSharedLinkedRecipes liefert bei einem Listen-Rezept auch verlinkte Rezepte derselben Liste', async () => {
  const {mod} = loadFunctionsModule({
    publicGroupIds: ['oeffentlich'],
    recipesByShareId: sharedRecipeWith({
      title: 'Omas Rouladen',
      groupId: 'familie',
      ingredients: ['#recipe:rotkohl:Omas Rotkohl', '#recipe:kloesse:Klöße', '#recipe:sosse:Soße', '#recipe:salat:Salat'],
    }),
    recipesById: new Map([
      ['rotkohl', {title: 'Omas Rotkohl', groupId: 'familie', ingredients: ['#recipe:gewuerz:Gewürzmischung']}],
      ['kloesse', {title: 'Klöße', groupId: 'freunde'}],
      ['sosse', {title: 'Soße', groupId: 'familie', isPrivate: true}],
      ['salat', {title: 'Salat', groupId: 'oeffentlich'}],
      ['gewuerz', {title: 'Gewürzmischung', groupId: 'familie'}],
    ]),
  });

  const result = await mod.getSharedLinkedRecipes({data: {shareId: LINK_SHARE_ID}});

  assert.deepEqual(linkedIdsOf(result), ['rotkohl', 'salat', 'gewuerz']);
});

test('getSharedLinkedRecipes öffnet bei einem für alle sichtbaren Rezept keine Listen-Rezepte', async () => {
  // Das geteilte Rezept liegt in „familie", ist aber veröffentlicht: Seinen Link kann jeder weitergeben,
  // die Liste bleibt trotzdem zu – wie in der App für Mitglieder außerhalb der Liste.
  const {mod} = loadFunctionsModule({
    recipesByShareId: sharedRecipeWith({
      title: 'Omas Rouladen',
      groupId: 'familie',
      publishedToPublic: true,
      ingredients: ['#recipe:rotkohl:Omas Rotkohl'],
    }),
    recipesById: new Map([
      ['rotkohl', {title: 'Omas Rotkohl', groupId: 'familie'}],
    ]),
  });

  const result = await mod.getSharedLinkedRecipes({data: {shareId: LINK_SHARE_ID}});

  assert.deepEqual(result, {recipes: []});
});

test('getSharedLinkedRecipes liest höchstens 50 verlinkte Rezepte', async () => {
  const ids = Array.from({length: 60}, (_, i) => `r${i}`);
  const docReads = [];
  const {mod} = loadFunctionsModule({
    docReads,
    recipesByShareId: sharedRecipeWith({
      title: 'Großes Buffet',
      ingredients: ids.map((id) => `#recipe:${id}:Rezept ${id}`),
    }),
    recipesById: new Map(ids.map((id) => [id, {title: id, ingredients: ['#recipe:weiter:Weiter']}])),
  });

  const result = await mod.getSharedLinkedRecipes({data: {shareId: LINK_SHARE_ID}});

  assert.equal(docReads.length, 50);
  assert.equal(result.recipes.length, 50);
  assert.ok(!docReads.includes('weiter'));
});

test('getSharedLinkedRecipes liest keine Pfade aus kaputten Verlinkungen und nichts ohne Verlinkung', async () => {
  const docReads = [];
  const {mod} = loadFunctionsModule({
    docReads,
    recipesByShareId: sharedRecipeWith({
      title: 'Kaputt',
      ingredients: ['#recipe:../users/u1:Profil', '#recipe:a/b:Unterpfad', '#recipe:__intern__:Intern', '#recipe:ok:Ok'],
    }),
    recipesById: new Map([['ok', {title: 'Ok'}]]),
  });

  const result = await mod.getSharedLinkedRecipes({data: {shareId: LINK_SHARE_ID}});
  assert.deepEqual(linkedIdsOf(result), ['ok']);
  assert.deepEqual(docReads, ['ok']);

  const ohneReads = [];
  const ohne = loadFunctionsModule({
    docReads: ohneReads,
    recipesByShareId: sharedRecipeWith({title: 'Ohne', ingredients: ['200 g Mehl']}),
  });
  assert.deepEqual(await ohne.mod.getSharedLinkedRecipes({data: {shareId: LINK_SHARE_ID}}), {recipes: []});
  assert.deepEqual(ohneReads, []);
});

test('getSharedLinkedRecipes: unbekannte shareId ergibt not-found, ungültige invalid-argument', async () => {
  const {mod, MockHttpsError} = loadFunctionsModule();

  await assert.rejects(
      () => mod.getSharedLinkedRecipes({data: {shareId: LINK_SHARE_ID}}),
      (err) => err instanceof MockHttpsError && err.code === 'not-found',
  );
  await assert.rejects(
      () => mod.getSharedLinkedRecipes({data: {shareId: 'keine-uuid'}}),
      (err) => err instanceof MockHttpsError && err.code === 'invalid-argument',
  );
});

// Freigabe-Link für Claude (functions/rezeptLesefassung.js): Claude führt kein JavaScript aus
// und sähe hinter der Weiterleitung nur die leere App. Browser und Vorschau-Crawler bleiben,
// wie sie waren.
const SHARE_ID = '81a9ba26-c6e0-4fde-8501-340c248ae246';
const CLAUDE_USER_UA =
  'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-User/1.0; +Claude-User@anthropic.com)';

function shareRequest(userAgent) {
  const headers = {'user-agent': userAgent};
  return {
    path: `/share/${SHARE_ID}`,
    query: {},
    protocol: 'https',
    hostname: 'broubook.web.app',
    get: (name) => headers[name.toLowerCase()],
  };
}

function createShareRes() {
  return {
    statusCode: 200,
    headers: {},
    body: undefined,
    redirectedTo: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    set(name, value) {
      this.headers[name] = value;
      return this;
    },
    send(body) {
      this.body = body;
      return this;
    },
    redirect(code, url) {
      this.statusCode = code;
      this.redirectedTo = url;
      return this;
    },
  };
}

test('shareRecipe liefert Claude das ganze Rezept als HTML, ohne Cache und ohne Index', async () => {
  const {mod} = loadFunctionsModule({
    recipesByShareId: new Map([[SHARE_ID, {id: 'r1', data: {
      title: 'Linsen-Dal',
      authorId: 'uid-geheim',
      ingredients: ['200 g rote Linsen', '1 EL #recipe:paste1:Currypaste', '#recipe:fremd1:Fremdes Rezept'],
      steps: ['Linsen waschen.'],
    }}]]),
    recipesById: new Map([
      ['paste1', {title: 'Currypaste', ingredients: ['Chili'], steps: ['Mörsern.']}],
      // Entwurf: kommt auch über getSharedLinkedRecipes nicht mit
      ['fremd1', {title: 'Fremdes Rezept', isPrivate: true, ingredients: ['Geheim']}],
    ]),
  });
  const res = createShareRes();

  await mod.shareRecipe(shareRequest(CLAUDE_USER_UA), res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.redirectedTo, undefined);
  assert.equal(res.headers['Cache-Control'], 'private, no-store');
  assert.equal(res.headers['X-Robots-Tag'], 'noindex, nofollow');
  assert.match(res.headers['Content-Type'], /^text\/html/);
  assert.match(res.body, /<h1>Linsen-Dal<\/h1>/);
  assert.match(res.body, /<li>200 g rote Linsen<\/li>/);
  assert.match(res.body, /<li>Linsen waschen\.<\/li>/);
  assert.match(res.body, /<h3 id="rezept-paste1">Currypaste<\/h3>/);
  assert.match(res.body, /<li>Mörsern\.<\/li>/);
  assert.ok(!res.body.includes('Geheim'));
  assert.ok(!res.body.includes('uid-geheim'));
  assert.ok(!res.body.includes('http-equiv="refresh"'));
});

test('shareRecipe: zurückgenommene Freigabe ist auch für Claude 404', async () => {
  const {mod} = loadFunctionsModule();
  const res = createShareRes();

  await mod.shareRecipe(shareRequest(CLAUDE_USER_UA), res);

  assert.equal(res.statusCode, 404);
});

test('shareRecipe leitet Browser weiter wie bisher, ohne das Rezept zu lesen', async () => {
  const docReads = [];
  const {mod} = loadFunctionsModule({
    docReads,
    recipesByShareId: new Map([[SHARE_ID, {id: 'r1', data: {title: 'Linsen-Dal'}}]]),
  });
  const res = createShareRes();

  await mod.shareRecipe(
      shareRequest('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15'),
      res,
  );

  assert.equal(res.statusCode, 302);
  assert.equal(res.redirectedTo, `https://broubook.web.app/#share/${SHARE_ID}`);
  assert.equal(res.body, undefined);
  assert.deepEqual(docReads, []);
});

test('shareRecipe gibt Vorschau-Crawlern und ClaudeBot weiter nur die Vorschau', async () => {
  const {mod} = loadFunctionsModule({
    recipesByShareId: new Map([[SHARE_ID, {id: 'r1', data: {
      title: 'Linsen-Dal',
      ingredients: ['200 g rote Linsen'],
      steps: ['Geheimer Schritt.'],
    }}]]),
  });

  for (const ua of [
    'WhatsApp/2.23.20.0',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)',
  ]) {
    const res = createShareRes();
    await mod.shareRecipe(shareRequest(ua), res);

    assert.equal(res.statusCode, 200, ua);
    assert.match(res.body, /<meta property="og:title" content="Linsen-Dal">/, ua);
    assert.ok(!res.body.includes('Geheimer Schritt'), ua);
  }
});

// importSource (Tech-Check S33): der Schnappschuss der Importquelle – bei Foto-Importen die
// Original-Fotos, teils mit GPS – verlässt keine Function, die Rezepte an Nicht-Mitglieder liefert.
const FOTO_QUELLE = {type: 'photo', images: ['/9j/4AAQSkZJRgABAQ']};

test('Freigaben liefern Rezepte ohne importSource', async () => {
  const shareId = '81a9ba26-c6e0-4fde-8501-340c248ae246';
  const {mod} = loadFunctionsModule({
    menusByShareId: new Map([[shareId, {id: 'm1', data: {sections: [{recipeIds: ['r1']}]}}]]),
    recipesByShareId: new Map([[shareId, {
      id: 'geteilt',
      data: {title: 'Pizza', ingredients: ['#recipe:r1:Teig'], importSource: FOTO_QUELLE},
    }]]),
    recipesById: new Map([['r1', {title: 'Teig', importSource: {type: 'web', url: 'https://example.com/teig'}}]]),
  });

  const einzeln = await mod.getSharedRecipeByShareId({data: {shareId}});
  const ausMenue = await mod.getSharedRecipesByIds({data: {shareId, recipeIds: ['r1']}});
  const verlinkt = await mod.getSharedLinkedRecipes({data: {shareId}});

  assert.deepEqual(einzeln, {
    recipe: {id: 'geteilt', title: 'Pizza', ingredients: ['#recipe:r1:Teig']},
  });
  assert.deepEqual(ausMenue, {recipes: [{id: 'r1', title: 'Teig'}]});
  assert.deepEqual(verlinkt, {recipes: [{id: 'r1', title: 'Teig'}]});
});

test('getGuestRecipes liefert sichtbare Rezepte ohne importSource', async () => {
  const {mod} = loadFunctionsModule({
    recipesById: new Map([
      ['foto', {title: 'Kirschtomaten', importSource: FOTO_QUELLE}],
      ['ohne', {title: 'Dal'}],
      ['entwurf', {title: 'Entwurf', isPrivate: true, authorId: 'jemand'}],
      ['import', {title: 'Import läuft', isTemp: true, importSource: FOTO_QUELLE}],
    ]),
  });

  const result = await mod.getGuestRecipes({
    auth: {uid: 'gast', token: {firebase: {sign_in_provider: 'anonymous'}}},
    data: {},
  });

  assert.deepEqual(result, {
    recipes: [
      {id: 'foto', title: 'Kirschtomaten'},
      {id: 'ohne', title: 'Dal'},
    ],
  });
});

test('getGuestRecipes bleibt Gästen vorbehalten', async () => {
  const {mod, MockHttpsError} = loadFunctionsModule({
    recipesById: new Map([['r1', {title: 'Dal'}]]),
  });

  await assert.rejects(
      () => mod.getGuestRecipes({data: {}}),
      (err) => err instanceof MockHttpsError && err.code === 'unauthenticated',
  );
  await assert.rejects(
      () => mod.getGuestRecipes({auth: {uid: 'u1', token: {firebase: {sign_in_provider: 'password'}}}, data: {}}),
      (err) => err instanceof MockHttpsError && err.code === 'permission-denied',
  );
});

// Kategoriebilder (Tech-Check P34, PR 2a): Ein Rezept ohne eigenes Bild zeigt das Bild seiner
// Speisekategorie. Besucher ohne Anmeldung dürfen categoryImages nicht lesen; die Freigaben
// liefern die nötigen Bilder mit, jedes einmal je Antwort, und lesen nichts, solange jedes
// Rezept ein eigenes Bild hat.
const KUCHEN_BILD = 'data:image/png;base64,S1VDSEVO';
const SUPPE_BILD = 'data:image/png;base64,U1VQUEU=';
const KATEGORIEBILDER = () => new Map([
  ['kat-kuchen', {image: KUCHEN_BILD, categories: ['Kuchen', 'Gebäck'], order: 1}],
  ['kat-suppe', {image: SUPPE_BILD, categories: ['Suppe'], order: 0}],
  ['kat-salat', {image: 'data:image/png;base64,U0FMQVQ=', categories: ['Salat'], order: 2}],
]);

test('getSharedRecipeByShareId liefert für ein Rezept ohne Bild sein Kategoriebild mit', async () => {
  const categoryReads = [];
  const {mod} = loadFunctionsModule({
    categoryImages: KATEGORIEBILDER(),
    categoryReads,
    recipesByShareId: new Map([[SHARE_ID, {id: 'r1', data: {title: 'Apfelkuchen', speisekategorie: ['Kuchen']}}]]),
  });

  const result = await mod.getSharedRecipeByShareId({data: {shareId: SHARE_ID}});

  assert.deepEqual(result, {
    recipe: {id: 'r1', title: 'Apfelkuchen', speisekategorie: ['Kuchen']},
    kategorieBilder: [{id: 'kat-kuchen', image: KUCHEN_BILD, categories: ['Kuchen', 'Gebäck'], order: 1}],
  });
  // Index ohne Bilddaten, dann nur das gebrauchte Bild
  assert.deepEqual(categoryReads, ['index', 'kat-kuchen']);
});

test('Freigaben mit eigenen Bildern bleiben wie bisher und lesen keine Kategoriebilder', async () => {
  const categoryReads = [];
  const {mod} = loadFunctionsModule({
    categoryImages: KATEGORIEBILDER(),
    categoryReads,
    menusByShareId: new Map([[SHARE_ID, {id: 'm1', data: {sections: [{recipeIds: ['r2', 'r3']}]}}]]),
    recipesByShareId: new Map([[SHARE_ID, {
      id: 'r1',
      data: {title: 'Apfelkuchen', speisekategorie: ['Kuchen'], image: 'https://example.com/a.jpg'},
    }]]),
    recipesById: new Map([
      ['r2', {title: 'Suppe', speisekategorie: 'Suppe', images: [{url: 'https://example.com/s.jpg', isDefault: true}]}],
      ['r3', {title: 'Salat', speisekategorie: ['Salat'], image: 'https://example.com/b.jpg'}],
    ]),
  });

  const einzeln = await mod.getSharedRecipeByShareId({data: {shareId: SHARE_ID}});
  const ausMenue = await mod.getSharedRecipesByIds({data: {shareId: SHARE_ID, recipeIds: ['r2', 'r3']}});

  assert.equal('kategorieBilder' in einzeln, false);
  assert.equal('kategorieBilder' in ausMenue, false);
  assert.equal(einzeln.recipe.image, 'https://example.com/a.jpg');
  assert.deepEqual(categoryReads, []);
});

test('getSharedRecipesByIds liefert jedes Kategoriebild einmal, auch für mehrere Rezepte', async () => {
  const categoryReads = [];
  const {mod} = loadFunctionsModule({
    categoryImages: KATEGORIEBILDER(),
    categoryReads,
    menusByShareId: new Map([[SHARE_ID, {id: 'm1', data: {sections: [
      {name: 'Vorspeise', recipeIds: ['suppe']},
      {name: 'Dessert', recipeIds: ['kuchen1', 'kuchen2', 'eigen']},
    ]}}]]),
    recipesById: new Map([
      ['suppe', {title: 'Kürbissuppe', speisekategorie: ['Suppe']}],
      // erste Kategorie ohne Bild, die zweite hat eins
      ['kuchen1', {title: 'Zimtschnecken', speisekategorie: ['Frühstück', 'Gebäck']}],
      ['kuchen2', {title: 'Apfelkuchen', speisekategorie: 'Kuchen', images: []}],
      ['eigen', {title: 'Tiramisu', speisekategorie: ['Kuchen'], image: 'https://example.com/t.jpg'}],
    ]),
  });

  const result = await mod.getSharedRecipesByIds({
    data: {shareId: SHARE_ID, recipeIds: ['suppe', 'kuchen1', 'kuchen2', 'eigen']},
  });

  // Rezepte unverändert (nichts wird ins Rezept geschrieben), Bilder in ihrer Reihenfolge
  assert.deepEqual(result.recipes.map((r) => [r.id, r.image]), [
    ['suppe', undefined], ['kuchen1', undefined], ['kuchen2', undefined], ['eigen', 'https://example.com/t.jpg'],
  ]);
  assert.deepEqual(result.kategorieBilder.map((b) => b.id), ['kat-suppe', 'kat-kuchen']);
  assert.deepEqual(categoryReads.filter((r) => r === 'kat-kuchen'), ['kat-kuchen']);
  assert.equal(categoryReads.includes('kat-salat'), false);
});

test('getSharedLinkedRecipes liefert die Kategoriebilder der verlinkten Rezepte ohne Bild', async () => {
  const {mod} = loadFunctionsModule({
    categoryImages: KATEGORIEBILDER(),
    recipesByShareId: new Map([[SHARE_ID, {
      id: 'geteilt',
      data: {title: 'Menü-Suppe', image: 'https://example.com/m.jpg', ingredients: ['#recipe:brühe:Brühe']},
    }]]),
    recipesById: new Map([['brühe', {title: 'Gemüsebrühe', speisekategorie: ['Suppe']}]]),
  });

  const result = await mod.getSharedLinkedRecipes({data: {shareId: SHARE_ID}});

  assert.deepEqual(result.recipes.map((r) => r.id), ['brühe']);
  assert.deepEqual(result.kategorieBilder, [{id: 'kat-suppe', image: SUPPE_BILD, categories: ['Suppe'], order: 0}]);
});

test('Ein Kategoriebild-Eintrag ohne Bilddaten zählt nicht, es gilt die nächste Kategorie', async () => {
  const kategorien = KATEGORIEBILDER();
  kategorien.set('kat-leer', {image: '', categories: ['Frühstück'], order: -1});
  const {mod} = loadFunctionsModule({
    categoryImages: kategorien,
    recipesByShareId: new Map([[SHARE_ID, {id: 'r1', data: {title: 'Zimtschnecken', speisekategorie: ['Frühstück', 'Gebäck']}}]]),
  });

  const result = await mod.getSharedRecipeByShareId({data: {shareId: SHARE_ID}});

  assert.deepEqual(result.kategorieBilder.map((b) => b.id), ['kat-kuchen']);
});

test('getGuestRecipes bleibt unverändert: Gäste lesen Kategoriebilder selbst (angemeldet, anonym)', async () => {
  const categoryReads = [];
  const {mod} = loadFunctionsModule({
    categoryImages: KATEGORIEBILDER(),
    categoryReads,
    recipesById: new Map([['ohne', {title: 'Kürbissuppe', speisekategorie: ['Suppe']}]]),
  });

  const result = await mod.getGuestRecipes({
    auth: {uid: 'gast', token: {firebase: {sign_in_provider: 'anonymous'}}},
    data: {},
  });

  assert.deepEqual(result, {recipes: [{id: 'ohne', title: 'Kürbissuppe', speisekategorie: ['Suppe']}]});
  assert.deepEqual(categoryReads, []);
});

const WHATSAPP_UA = 'WhatsApp/2.23.20.0';

test('shareRecipe: Vorschaubild aus dem Kategoriebild, ohne es ins Rezept zu schreiben', async () => {
  const recipeUpdates = [];
  const storageSaves = [];
  const storageFiles = new Map();
  const {mod} = loadFunctionsModule({
    categoryImages: KATEGORIEBILDER(),
    recipeUpdates,
    storageSaves,
    storageFiles,
    recipesByShareId: new Map([[SHARE_ID, {id: 'r1', data: {title: 'Apfelkuchen', speisekategorie: ['Kuchen']}}]]),
  });

  const erster = createShareRes();
  await mod.shareRecipe(shareRequest(WHATSAPP_UA), erster);
  const zweiter = createShareRes();
  await mod.shareRecipe(shareRequest(WHATSAPP_UA), zweiter);

  const bild = erster.body.match(/<meta property="og:image" content="([^"]+)">/)[1];
  assert.match(bild, /^https:\/\/storage\.googleapis\.com\/test-bucket\/thumbnails\/kategorie_kat-kuchen_[0-9a-f]{16}\.jpg$/);
  assert.match(zweiter.body, new RegExp(`<meta property="og:image" content="${bild.replace(/[.]/g, '\\.')}">`));
  // einmal abgelegt, beim zweiten Abruf wiederverwendet; das Rezept bleibt unverändert
  assert.equal(storageSaves.length, 1);
  assert.deepEqual(recipeUpdates, []);
});

test('shareRecipe: eigenes Bild wie bisher (Vorschaubild ins Rezept), auch nur in images', async () => {
  const recipeUpdates = [];
  const categoryReads = [];
  const {mod} = loadFunctionsModule({
    categoryImages: KATEGORIEBILDER(),
    categoryReads,
    recipeUpdates,
    recipesByShareId: new Map([[SHARE_ID, {id: 'r1', data: {
      title: 'Apfelkuchen',
      speisekategorie: ['Kuchen'],
      images: [{url: 'data:image/jpeg;base64,QUJD', isDefault: true}],
    }}]]),
  });

  const res = createShareRes();
  await mod.shareRecipe(shareRequest(WHATSAPP_UA), res);

  assert.equal(recipeUpdates.length, 1);
  assert.match(recipeUpdates[0].felder.imageThumbnail, /^https:\/\/storage\.googleapis\.com\/test-bucket\/thumbnails\/r1_/);
  assert.match(res.body, new RegExp(`<meta property="og:image" content="${recipeUpdates[0].felder.imageThumbnail}">`));
  assert.deepEqual(categoryReads, []);
});

test('shareRecipe: ohne eigenes Bild und ohne Kategoriebild bleibt das Logo', async () => {
  const {mod} = loadFunctionsModule({
    categoryImages: KATEGORIEBILDER(),
    recipesByShareId: new Map([[SHARE_ID, {id: 'r1', data: {title: 'Brot', speisekategorie: ['Brot']}}]]),
  });

  const res = createShareRes();
  await mod.shareRecipe(shareRequest(WHATSAPP_UA), res);

  assert.equal(res.statusCode, 200);
  assert.ok(!res.body.includes('thumbnails/'));
  assert.match(res.body, /<meta property="og:image" content="https:\/\/[^"]+">/);
});
