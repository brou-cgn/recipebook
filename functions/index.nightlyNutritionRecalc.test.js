const test = require('node:test');
const assert = require('node:assert/strict');
const {isFirebaseAdminRequest, firebaseAdminModule} = require('./testSupport');

let manualHandler;
let requestHandler;
let lowCarbHandler;
let mockDbState;
let sentMails;

/** Rezept wie von Firestore: gelesen wird der Stand von jetzt, geschrieben nur, wenn ihn seitdem niemand geändert hat. */
function createDocSnapshot(id, recipe) {
  const gelesen = structuredClone(recipe);
  const updateTime = `v${recipe.version || 0}`;
  return {
    id,
    exists: true,
    updateTime,
    data: () => gelesen,
    ref: {
      update: async (payload, precondition) => {
        if (recipe.zwischendurch) {
          Object.assign(recipe, recipe.zwischendurch, { version: 1 });
        }
        if (precondition && precondition.lastUpdateTime !== `v${recipe.version || 0}`) {
          throw new Error('Zwischenzeitlich geändert');
        }
        mockDbState.writes.push(id);
        Object.assign(recipe, payload);
      },
    },
  };
}

// Zählbare Collection für den Bestand: count() liefert die Gesamtzahl,
// gefilterte Zählungen (älter als 90 Tage) liefern 0.
function countable(id, count) {
  return {
    id,
    count: () => ({ get: async () => ({ data: () => ({ count }) }) }),
    where: () => countable(id, 0),
  };
}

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
      return {
        onCall: (_opts, handler) => handler,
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


    if (/^\.\.?\/nutritionNormalization$/.test(request)) {
      return {
        createNutritionNormalizationUtils: () => ({
          parseIngredientForNutrition: (text) => ({
            amountG: 100,
            name: String(text || '').replace(/^\d+\s*g\s*/i, '').trim().toLowerCase(),
            searchName: 'tomato',
          }),
          normalizeIngredientWithGemini: async () => null,
          estimateNutritionWithGemini: async () => null,
          generateSearchTermWithGemini: async () => 'tomato',
        }),
      };
    }

    if (request === 'nodemailer') {
      return {
        createTransport: () => ({
          sendMail: async (mail) => {
            sentMails.push(mail);
          },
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

    if (isFirebaseAdminRequest(request, parent)) {
      const firestoreFactory = () => ({
        collection: (name) => {
          if (name === 'nutritionReferences') {
            return {
              where: (field, op, value) => ({
                get: async () => ({
                  docs: Object.entries(mockDbState.nutritionReferences)
                    .filter(([, entry]) => field === 'recalc' && op === '==' && entry.recalc === value)
                    .map(([id, entry]) => ({
                      id,
                      data: () => entry,
                      ref: { update: async (payload) => Object.assign(entry, payload) },
                    })),
                }),
              }),
              doc: (id) => ({ id }),
            };
          }
          if (name === 'recipes') {
            const get = async () => ({
              docs: Object.entries(mockDbState.recipes).map(([id, recipe]) => createDocSnapshot(id, recipe)),
            });
            return { get, select: () => ({ get }) };
          }
          if (name === 'users') {
            return {
              where: () => ({
                get: async () => ({
                  forEach: (cb) => {
                    mockDbState.adminUsers.forEach((entry, index) => {
                      cb({ id: `admin-${index}`, data: () => entry });
                    });
                  },
                }),
              }),
            };
          }
          if (name === 'jobRequests') {
            return {
              add: async (payload) => {
                mockDbState.jobRequests.push(payload);
                return { id: `job-${mockDbState.jobRequests.length}` };
              },
            };
          }
          return { get: async () => ({ docs: [] }) };
        },
        getAll: async (...refs) => refs.map(({ id }) => ({
          id,
          exists: Boolean(mockDbState.nutritionReferences[id]),
          data: () => mockDbState.nutritionReferences[id],
        })),
        // Bestand je Collection (firestoreInventory): nur wenn ein Test ihn vorgibt.
        listCollections: async () => {
          if (!mockDbState.inventory) throw new Error('listCollections nicht verfügbar');
          return Object.entries(mockDbState.inventory.collections).map(([id, count]) => countable(id, count));
        },
        collectionGroup: (group) => countable(group, (mockDbState.inventory?.groups || {})[group] || 0),
        doc: (path) => {
          if (path === 'appConfig/firestoreInventory') {
            return {
              get: async () => ({
                exists: Boolean(mockDbState.inventorySnapshot),
                data: () => mockDbState.inventorySnapshot,
              }),
              set: async (data) => { mockDbState.inventorySnapshot = data; },
            };
          }
          return {
            get: async () => {
              const uid = path.split('/')[1];
              const user = mockDbState.userById[uid];
              return {
                exists: Boolean(user),
                data: () => user || {},
              };
            },
          };
        },
        batch: () => {
          const updates = [];
          return {
            update: (ref, payload) => updates.push({ ref, payload }),
            commit: async () => {
              updates.forEach(({ ref, payload }) => ref.update(payload));
            },
          };
        },
      });
      firestoreFactory.FieldValue = {
        serverTimestamp: () => ({ seconds: 0, nanos: 0 }),
      };
      return firebaseAdminModule(request, {
        initializeApp: () => {},
        firestore: firestoreFactory,
      });
    }

    return originalLoad.call(this, request, parent, isMain, ...args);
  };

  manualHandler = require('./index').runNutritionRecalcForFlaggedRecipes;
  requestHandler = require('./index').processNutritionRecalcRequest;
  lowCarbHandler = require('./index').runLowCarbFullTagging;
  // Stubs bleiben aktiv: Handler laden sharp/nodemailer erst beim Aufruf (testSupport setzt zurück).
}

// Runs the queued manual-recalc requests the way the Firestore trigger would.
async function runQueuedJobRequests() {
  const queued = mockDbState.jobRequests.splice(0);
  for (const payload of queued) {
    await requestHandler({
      data: {
        data: () => payload,
        ref: { delete: async () => { mockDbState.deletedJobRequests += 1; } },
      },
    });
  }
}

test.beforeEach(() => {
  sentMails = [];
  mockDbState = {
    nutritionReferences: {
      tomate: { ingredientID: 'tomate', recalc: true, source: 'openfoodfacts', kalorien: 18 },
    },
    recipes: {
      r1: {
        title: 'Tomatensuppe',
        portionen: 2,
        zutaten: [{ type: 'ingredient', text: '100 g tomate', ingredientID: 'tomate' }],
        naehrwerte: { calcCompletedAt: 1700000000000 },
      },
    },
    writes: [],
    adminUsers: [{ email: 'admin@example.com', role: 'admin' }],
    jobRequests: [],
    deletedJobRequests: 0,
    userById: {
      'admin-1': { role: 'admin' },
      'moderator-1': { role: 'moderator' },
      'user-1': { role: 'user' },
    },
  };

  loadHandlers();
});

test('manual recalc job updates impacted recipes, resets recalc flags and sends report mail', async () => {
  const result = await manualHandler({
    auth: { uid: 'admin-1' },
    data: {},
  });

  assert.deepEqual(result, {
    started: true,
    message: 'Recalc-Job gestartet. Ergebnis wird per E-Mail gesendet.',
  });

  await runQueuedJobRequests();

  assert.equal(mockDbState.nutritionReferences.tomate.recalc, false);
  assert.equal(mockDbState.recipes.r1.naehrwerte.calcFoundCount, 1);
  assert.equal(sentMails.length, 1);
});

test('manual recalc only queues a job request; the trigger runs it and deletes the request', async () => {
  await manualHandler({ auth: { uid: 'admin-1' }, data: {} });

  // Nothing runs after the callable has answered.
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(sentMails.length, 0);
  assert.equal(mockDbState.recipes.r1.naehrwerte.calcFoundCount, undefined);
  assert.equal(mockDbState.jobRequests.length, 1);
  assert.equal(mockDbState.jobRequests[0].type, 'nutritionRecalc');
  assert.equal(mockDbState.jobRequests[0].triggeredBy, 'manual:admin-1');

  await runQueuedJobRequests();

  assert.equal(mockDbState.recipes.r1.naehrwerte.calcFoundCount, 1);
  assert.equal(sentMails.length, 1);
  assert.match(sentMails[0].text, /Trigger: manual:admin-1/);
  assert.equal(mockDbState.deletedJobRequests, 1);
});

test('job request trigger ignores requests of other types', async () => {
  await requestHandler({
    data: {
      data: () => ({ type: 'somethingElse' }),
      ref: { delete: async () => { mockDbState.deletedJobRequests += 1; } },
    },
  });

  assert.equal(sentMails.length, 0);
  assert.equal(mockDbState.deletedJobRequests, 0);
});

test('recalc report mail carries the Firestore usage section, even when Monitoring is unavailable', async () => {
  // The firebase-admin mock has no credential, so the usage lookup fails;
  // the mail must still go out and say why the numbers are missing.
  const originalWarn = console.warn;
  console.warn = () => {};
  try {
    await manualHandler({ auth: { uid: 'admin-1' }, data: {} });
    await runQueuedJobRequests();
  } finally {
    console.warn = originalWarn;
  }

  assert.equal(sentMails.length, 1);
  const { text, html } = sentMails[0];
  assert.match(text, /Firestore-Nutzung \(letzte 7 Tage, UTC\)\nNicht verfügbar:/);
  assert.doesNotMatch(text, /Monitoring-Betrachter/);
  assert.match(html, /<h3>Firestore-Nutzung \(letzte 7 Tage, UTC\)<\/h3>/);
  // Auch Bestand, Verbrauch der KI und Importe fallen ohne Daten auf einen Hinweis zurück.
  assert.match(text, /Firestore-Bestand je Collection\nNicht verfügbar: listCollections nicht verfügbar\./);
  assert.match(text, /KI-Verbrauch in Tokens \(letzte 30 Tage\)\nNicht verfügbar:/);
  assert.match(text, /Importe \(letzte 30 Tage\)\nNicht verfügbar:/);
});

test('recalc report mail lists the Firestore inventory after the usage section', async () => {
  mockDbState.inventory = {
    collections: { recipes: 120, appCalls: 4800 },
    groups: { favorites: 35 },
  };
  mockDbState.inventorySnapshot = {
    snapshots: { '2000-01-01': { counts: { recipes: 118, appCalls: 4700 } } },
  };
  const originalWarn = console.warn;
  console.warn = () => {};
  try {
    await manualHandler({ auth: { uid: 'admin-1' }, data: {} });
    await runQueuedJobRequests();
  } finally {
    console.warn = originalWarn;
  }

  assert.equal(sentMails.length, 1);
  const { text, html } = sentMails[0];
  // Reihenfolge: Nutzung zuerst (die geplante Aufgabe „K1-Recalc“ liest sie), dann Bestand.
  assert.ok(text.indexOf('Firestore-Nutzung (letzte 7 Tage, UTC)') < text.indexOf('Firestore-Bestand je Collection'));
  assert.match(text, /Collection \| Dokumente \| älter als 90 Tage \| ± seit 01\.01\.\n/);
  assert.match(text, /appCalls \| 4\.800 \| 0 \(0 %\) \| \+100\n/);
  assert.match(text, /recipes \| 120 \| – \| \+2\n/);
  assert.match(text, /users\/\*\/favorites \| 35 \| – \| \+35 \(neu\)\n/);
  assert.match(html, /<h3>Firestore-Bestand je Collection \(Stand /);
  // Der heutige Stand liegt für den Vergleich morgen bereit.
  const storedDays = Object.keys(mockDbState.inventorySnapshot.snapshots);
  assert.equal(storedDays.length, 2);
});

test('wer das Rezept während des Laufs speichert, behält seinen Stand; der nächste Lauf holt es nach', async () => {
  mockDbState.recipes.r1.zwischendurch = { title: 'Tomatensuppe mit Basilikum' };

  await manualHandler({ auth: { uid: 'admin-1' }, data: {} });
  await runQueuedJobRequests();

  assert.equal(mockDbState.recipes.r1.title, 'Tomatensuppe mit Basilikum');
  assert.deepEqual(mockDbState.recipes.r1.naehrwerte, { calcCompletedAt: 1700000000000 });
  assert.match(sentMails[0].text, /- Tomatensuppe \(r1\): Zwischenzeitlich geändert/);
  // Die Referenz bleibt vorgemerkt, sonst käme das Rezept nicht wieder dran.
  assert.equal(mockDbState.nutritionReferences.tomate.recalc, true);

  await manualHandler({ auth: { uid: 'admin-1' }, data: {} });
  await runQueuedJobRequests();

  assert.equal(mockDbState.recipes.r1.naehrwerte.calcFoundCount, 1);
  assert.equal(mockDbState.nutritionReferences.tomate.recalc, false);
});

test('gespeichert werden Summen für das ganze Rezept, nicht je Portion', async () => {
  // Der Nachtlauf hat hier 9 kcal gespeichert, den Wert je Portion; die Angaben je Zutat sind von der App.
  mockDbState.nutritionReferences.tomate.recalc = false;
  mockDbState.recipes.r1.naehrwerte = {
    kalorien: 9,
    calcCompletedAt: 1700000000000,
    calcIngredientDetails: [{ ingredient: '100 g tomate', naehrwerte: { kalorien: 18 }, amountG: 100 }],
  };

  await manualHandler({ auth: { uid: 'admin-1' }, data: {} });
  await runQueuedJobRequests();

  assert.equal(mockDbState.recipes.r1.naehrwerte.kalorien, 18);
  assert.match(sentMails[0].text, /Summen korrigiert: 1\n/);
  assert.match(sentMails[0].text, /- Tomatensuppe \(r1\) – Summe korrigiert, Low Carb ergänzt\n/);
  assert.match(sentMails[0].html, /<strong>Summen korrigiert:<\/strong> 1/);

  // Danach stimmt es: Der nächste Lauf schreibt nichts mehr.
  mockDbState.writes = [];
  await manualHandler({ auth: { uid: 'admin-1' }, data: {} });
  await runQueuedJobRequests();

  assert.deepEqual(mockDbState.writes, []);
  assert.match(sentMails[1].text, /Betroffene Rezepte: 0\n/);
});

test('ändert sich ein verlinktes Rezept, rechnet derselbe Lauf auch die Rezepte neu, die es verwenden', async () => {
  const pesto = '50 g #recipe:pesto:Pesto';
  mockDbState.recipes = {
    nudeln: {
      title: 'Nudeln mit Pesto',
      portionen: 2,
      ingredients: [{ type: 'ingredient', text: pesto }],
      naehrwerte: {
        kalorien: 100,
        calcCompletedAt: 1700000000000,
        calcIngredientDetails: [{ ingredient: pesto, naehrwerte: { kalorien: 100 }, amountG: 50 }],
      },
    },
    pesto: {
      title: 'Pesto',
      portionen: 1,
      ingredients: [{ type: 'ingredient', text: '100 g Basilikum', ingredientID: 'tomate' }],
      naehrwerte: { kalorien: 200, calcCompletedAt: 1700000000000 },
    },
  };

  await manualHandler({ auth: { uid: 'admin-1' }, data: {} });
  await runQueuedJobRequests();

  assert.deepEqual(mockDbState.writes, ['pesto', 'nudeln']);
  assert.equal(mockDbState.recipes.nudeln.naehrwerte.kalorien, 9);
  assert.match(sentMails[0].text, /- Nudeln mit Pesto \(nudeln\) – verlinktes Rezept neu berechnet, Low Carb ergänzt\n/);
});

test('eine unbrauchbare ingredientID hält den Lauf für die anderen Rezepte nicht auf', async () => {
  mockDbState.recipes.r1.zutaten.push({ type: 'ingredient', text: '1 Prise Unfug', ingredientID: 'a/b' });

  await manualHandler({ auth: { uid: 'admin-1' }, data: {} });
  await runQueuedJobRequests();

  assert.equal(mockDbState.recipes.r1.naehrwerte.kalorien, 18);
  assert.deepEqual(mockDbState.recipes.r1.naehrwerte.calcNotIncluded, [
    { ingredient: '1 Prise Unfug', error: 'Keine ingredientID zugeordnet' },
  ]);
});

test('manual recalc job allows moderator privileges', async () => {
  const result = await manualHandler({
    auth: { uid: 'moderator-1' },
    data: {},
  });

  assert.deepEqual(result, {
    started: true,
    message: 'Recalc-Job gestartet. Ergebnis wird per E-Mail gesendet.',
  });
});

test('manual recalc job rejects users without required role', async () => {
  await assert.rejects(
    manualHandler({
      auth: { uid: 'user-1' },
      data: {},
    }),
    (error) => error && error.code === 'permission-denied'
  );
});

test('manual recalc job skips recipe whose calcCompletedAt is after recalcDate', async () => {
  const recalcDate = 1700000000000;
  const calcCompletedAt = 1800000000000; // after recalcDate → already recalculated
  mockDbState.nutritionReferences.tomate.recalcDate = recalcDate;
  mockDbState.recipes.r1.naehrwerte = { calcCompletedAt };

  await manualHandler({ auth: { uid: 'admin-1' }, data: {} });
  await runQueuedJobRequests();

  // Recipe was not affected because calcCompletedAt > recalcDate
  assert.equal(mockDbState.recipes.r1.naehrwerte.calcFoundCount, undefined);
  assert.equal(sentMails.length, 1);
});

test('manual recalc job recalculates recipe whose calcCompletedAt is before recalcDate', async () => {
  const recalcDate = 1800000000000;
  const calcCompletedAt = 1700000000000; // before recalcDate → needs recalculation
  mockDbState.nutritionReferences.tomate.recalcDate = recalcDate;
  mockDbState.recipes.r1.naehrwerte = { calcCompletedAt };

  await manualHandler({ auth: { uid: 'admin-1' }, data: {} });
  await runQueuedJobRequests();

  assert.equal(mockDbState.recipes.r1.naehrwerte.calcFoundCount, 1);
  assert.equal(sentMails.length, 1);
});

test('manual recalc job skips recipe with no calcCompletedAt', async () => {
  mockDbState.nutritionReferences.tomate.recalcDate = 1700000000000;
  mockDbState.recipes.r1.naehrwerte = {}; // no calcCompletedAt

  await manualHandler({ auth: { uid: 'admin-1' }, data: {} });
  await runQueuedJobRequests();

  assert.equal(mockDbState.recipes.r1.naehrwerte.calcFoundCount, undefined);
  assert.equal(sentMails.length, 1);
});

test('manual recalc job preserves yield fields and stores per-100g values', async () => {
  mockDbState.recipes.r1.naehrwerte = {
    calcCompletedAt: 1700000000000,
    calcYieldGrams: 80,
  };

  await manualHandler({ auth: { uid: 'admin-1' }, data: {} });
  await runQueuedJobRequests();

  assert.equal(mockDbState.recipes.r1.naehrwerte.calcYieldGrams, 80);
  assert.equal(mockDbState.recipes.r1.naehrwerte.calcFinalWeightGrams, 80);
  assert.deepEqual(mockDbState.recipes.r1.naehrwerte.calcPer100g, {
    kalorien: 23,
    protein: 0,
    fett: 0,
    kohlenhydrate: 0,
    zucker: 0,
    ballaststoffe: 0,
    salz: 0,
  });
});

test('manual recalc job tags a qualifying recipe as low carb', async () => {
  mockDbState.recipes.r1.kulinarik = ['Italienische Küche'];

  await manualHandler({ auth: { uid: 'admin-1' }, data: {} });
  await runQueuedJobRequests();

  // The tag is appended; the cuisine type that was already there survives.
  assert.deepEqual(mockDbState.recipes.r1.kulinarik, ['Italienische Küche', 'Low Carb']);
});

test('manual recalc job drops the tag once a recipe stops qualifying', async () => {
  mockDbState.nutritionReferences.tomate.kalorien = 100;
  mockDbState.nutritionReferences.tomate.kohlenhydrate = 50;
  mockDbState.recipes.r1.kulinarik = ['Italienische Küche', 'Low Carb'];

  await manualHandler({ auth: { uid: 'admin-1' }, data: {} });
  await runQueuedJobRequests();

  assert.deepEqual(mockDbState.recipes.r1.kulinarik, ['Italienische Küche']);
});

test('manual recalc job leaves kulinarik alone when the verdict has not changed', async () => {
  mockDbState.recipes.r1.kulinarik = ['Italienische Küche', 'Low Carb'];

  await manualHandler({ auth: { uid: 'admin-1' }, data: {} });
  await runQueuedJobRequests();

  // Still qualifying and already tagged - no duplicate, no rewrite.
  assert.deepEqual(mockDbState.recipes.r1.kulinarik, ['Italienische Küche', 'Low Carb']);
});

test('manual recalc job leaves an unreadable recipe alone instead of untagging it', async () => {
  // Zero calories means the verdict cannot be reached at all. Such a recipe is
  // skipped - which has to be visibly different from "does not qualify", so the
  // tag it already carries must survive.
  mockDbState.nutritionReferences.tomate.kalorien = 0;
  mockDbState.recipes.r1.kulinarik = ['Italienische Küche', 'Low Carb'];

  await manualHandler({ auth: { uid: 'admin-1' }, data: {} });
  await runQueuedJobRequests();

  assert.deepEqual(mockDbState.recipes.r1.kulinarik, ['Italienische Küche', 'Low Carb']);
  // And the run really did reach this recipe, rather than filtering it out earlier.
  assert.match(sentMails[0].text, /Übersprungen: 1\n/);
});

test('summary mail reports the low carb changes, not just the recalc', async () => {
  mockDbState.recipes.r1.kulinarik = ['Italienische Küche'];

  await manualHandler({ auth: { uid: 'admin-1' }, data: {} });
  await runQueuedJobRequests();

  assert.equal(sentMails.length, 1);
  const { text, html } = sentMails[0];

  // The counters an admin skims first.
  assert.match(text, /Low Carb ergänzt: 1/);
  assert.match(text, /Low Carb entfernt: 0/);
  assert.match(html, /<strong>Low Carb ergänzt:<\/strong> 1/);

  // And the recipe itself is named with what happened to it.
  assert.match(text, /- Tomatensuppe \(r1\) – Low Carb ergänzt/);
  assert.match(html, /Tomatensuppe \(r1\).*Low Carb ergänzt/);
});

test('summary mail names a recipe that lost the tag', async () => {
  mockDbState.nutritionReferences.tomate.kalorien = 100;
  mockDbState.nutritionReferences.tomate.kohlenhydrate = 50;
  mockDbState.recipes.r1.kulinarik = ['Italienische Küche', 'Low Carb'];

  await manualHandler({ auth: { uid: 'admin-1' }, data: {} });
  await runQueuedJobRequests();

  const { text } = sentMails[0];
  assert.match(text, /Low Carb ergänzt: 0/);
  assert.match(text, /Low Carb entfernt: 1/);
  assert.match(text, /- Tomatensuppe \(r1\) – Low Carb entfernt/);
});

test('summary mail stays quiet about recipes whose tag did not move', async () => {
  mockDbState.recipes.r1.kulinarik = ['Italienische Küche', 'Low Carb'];

  await manualHandler({ auth: { uid: 'admin-1' }, data: {} });
  await runQueuedJobRequests();

  const { text } = sentMails[0];
  assert.match(text, /Low Carb ergänzt: 0/);
  assert.match(text, /Low Carb entfernt: 0/);
  // The recipe is still listed as recalculated, just without a tag note.
  assert.match(text, /- Tomatensuppe \(r1\)\n/);
});

test('low-carb full tagging adds, removes and skips, and reports the counters', async () => {
  mockDbState.recipes.lowcarb = {
    title: 'Brokkoli mit Butter',
    portionen: 2,
    kulinarik: ['Deutsch'],
    naehrwerte: { kalorien: 400, kohlenhydrate: 10, ballaststoffe: 4 },
  };
  mockDbState.recipes.highcarb = {
    title: 'Nudelauflauf',
    portionen: 2,
    kulinarik: ['Italienisch', 'Low Carb'],
    naehrwerte: { kalorien: 500, kohlenhydrate: 80 },
  };

  const result = await lowCarbHandler({ auth: { uid: 'admin-1' }, data: {} });

  assert.equal(result.completed, true);
  assert.equal(result.total, 3);
  assert.equal(result.added, 1);
  assert.equal(result.removed, 1);
  // r1 carries no kcal/carbs at all, so it is skipped rather than guessed at.
  assert.equal(result.skipped, 1);
  assert.equal(result.failed, 0);
  assert.equal(result.written, 2);

  assert.deepEqual(mockDbState.recipes.lowcarb.kulinarik, ['Deutsch', 'Low Carb']);
  assert.deepEqual(mockDbState.recipes.highcarb.kulinarik, ['Italienisch']);
});

test('low-carb full tagging leaves a recipe whose tag is already correct untouched', async () => {
  mockDbState.recipes.lowcarb = {
    title: 'Brokkoli mit Butter',
    portionen: 2,
    kulinarik: ['Deutsch', 'Low Carb'],
    naehrwerte: { kalorien: 400, kohlenhydrate: 10 },
  };

  const result = await lowCarbHandler({ auth: { uid: 'admin-1' }, data: {} });

  assert.equal(result.added, 0);
  assert.equal(result.removed, 0);
  assert.equal(result.unchanged, 1);
  assert.equal(result.written, 0);
  assert.deepEqual(mockDbState.recipes.lowcarb.kulinarik, ['Deutsch', 'Low Carb']);
});

test('low-carb full tagging never skips a recipe that is merely untagged', async () => {
  mockDbState.recipes.lowcarb = {
    title: 'Salat',
    portionen: 1,
    naehrwerte: { kalorien: 200, kohlenhydrate: 5 },
  };

  const result = await lowCarbHandler({ auth: { uid: 'admin-1' }, data: {} });

  assert.equal(result.added, 1);
  assert.deepEqual(mockDbState.recipes.lowcarb.kulinarik, ['Low Carb']);
});

test('low-carb full tagging rejects unauthenticated callers', async () => {
  await assert.rejects(
      lowCarbHandler({ data: {} }),
      (err) => err.code === 'unauthenticated'
  );
});

test('low-carb full tagging rejects callers without admin or moderator role', async () => {
  await assert.rejects(
      lowCarbHandler({ auth: { uid: 'user-1' }, data: {} }),
      (err) => err.code === 'permission-denied'
  );
});

test('low-carb full tagging may be started by a moderator', async () => {
  const result = await lowCarbHandler({ auth: { uid: 'moderator-1' }, data: {} });
  assert.equal(result.completed, true);
});

test('low-carb full tagging mails the recipe list, not just the counters', async () => {
  mockDbState.recipes.lowcarb = {
    title: 'Brokkoli mit Butter',
    portionen: 2,
    kulinarik: ['Deutsch'],
    naehrwerte: { kalorien: 400, kohlenhydrate: 10 },
  };
  mockDbState.recipes.highcarb = {
    title: 'Nudelauflauf',
    portionen: 2,
    kulinarik: ['Italienisch', 'Low Carb'],
    naehrwerte: { kalorien: 500, kohlenhydrate: 80 },
  };

  const result = await lowCarbHandler({ auth: { uid: 'admin-1' }, data: {} });

  assert.equal(result.mailed, true);
  assert.match(result.message, /per E-Mail verschickt/);
  assert.equal(sentMails.length, 1);

  const { subject, text, html } = sentMails[0];
  assert.match(subject, /Low-Carb-Klassifikation/);

  // Each recipe is named, in the section that matches what happened to it.
  assert.match(text, /Neu als Low Carb getaggt \(1\):/);
  assert.match(text, /- Brokkoli mit Butter \(lowcarb\):/);
  assert.match(text, /Tag entfernt \(1\):/);
  assert.match(text, /- Nudelauflauf \(highcarb\):/);
  assert.match(text, /Übersprungen \(1\):/);
  assert.match(text, /- Tomatensuppe \(r1\): unvollständige Nährwerte/);

  // And the numbers the verdict rested on travel with it.
  assert.match(text, /10\.0 % Energie aus KH, 5\.0 g KH\/Portion \(2 Portion\(en\), Basis: total\)/);
  assert.match(html, /Brokkoli mit Butter/);
});

test('low-carb full tagging reports which basis the verdicts rested on', async () => {
  // Unambiguous: per-100-g values plus a final weight.
  mockDbState.recipes.per100 = {
    title: 'Mit 100-g-Werten',
    portionen: 4,
    kulinarik: [],
    naehrwerte: {
      kalorien: 99999,
      kohlenhydrate: 99999,
      calcFinalWeightGrams: 800,
      calcPer100g: { kalorien: 200, kohlenhydrate: 5 },
    },
  };
  // Ambiguous: stored totals only.
  mockDbState.recipes.totalsOnly = {
    title: 'Nur Gesamtwerte',
    portionen: 2,
    kulinarik: [],
    naehrwerte: { kalorien: 400, kohlenhydrate: 10 },
  };

  const result = await lowCarbHandler({ auth: { uid: 'admin-1' }, data: {} });

  // r1 is skipped and therefore counts towards neither basis.
  assert.deepEqual(result.basisCounts, { per100g: 1, total: 1 });

  const { text } = sentMails[0];
  assert.match(text, /Rechengrundlage: 1 x 100-g-Werte, 1 x Gesamtwerte/);
  assert.match(text, /1 von 2 bewerteten Rezepten wurden auf Basis der gespeicherten Gesamtwerte/);
});

test('low-carb full tagging keeps the per-recipe lists out of the response', async () => {
  mockDbState.recipes.lowcarb = {
    title: 'Brokkoli mit Butter',
    portionen: 2,
    kulinarik: [],
    naehrwerte: { kalorien: 400, kohlenhydrate: 10 },
  };

  const result = await lowCarbHandler({ auth: { uid: 'admin-1' }, data: {} });

  assert.equal(result.added, 1);
  assert.equal(result.addedRecipes, undefined);
  assert.equal(result.skippedRecipes, undefined);
  assert.equal(result.removedRecipes, undefined);
  assert.equal(result.failedRecipes, undefined);
});

test('low-carb full tagging still tags when the mail cannot be sent', async () => {
  mockDbState.adminUsers = [];
  mockDbState.recipes.lowcarb = {
    title: 'Brokkoli mit Butter',
    portionen: 2,
    kulinarik: ['Deutsch'],
    naehrwerte: { kalorien: 400, kohlenhydrate: 10 },
  };

  const result = await lowCarbHandler({ auth: { uid: 'admin-1' }, data: {} });

  // The tagging is the point of the call; the mail is a report about it.
  assert.equal(result.completed, true);
  assert.equal(result.written, 1);
  assert.equal(result.mailed, false);
  assert.doesNotMatch(result.message, /per E-Mail/);
  assert.deepEqual(mockDbState.recipes.lowcarb.kulinarik, ['Deutsch', 'Low Carb']);
  assert.equal(sentMails.length, 0);
});
