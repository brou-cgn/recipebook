/**
 * Smoke tests for the scanRecipeWithAI callable Cloud Function.
 *
 * These tests cover the client → callable auth/invoker boundary that the
 * existing dailyAiImporterTest deliberately does NOT exercise:
 *
 *  - Unauthenticated callers must be rejected with code "unauthenticated".
 *  - Authenticated callers with valid input must receive a structured recipe.
 *  - Callers below the edit role (incl. anonymous guests) must be rejected
 *    with code "permission-denied" (Tech-Check S4).
 *  - Rate-limit exhaustion must be signalled with code "resource-exhausted".
 *  - A failing role lookup or rate-limit check must refuse the request with
 *    code "unavailable" instead of letting it through (fail closed).
 *  - Invalid image data must be rejected with code "invalid-argument".
 *  - An unsupported language must be rejected with code "invalid-argument".
 *  - A missing Gemini API key must be signalled with code "failed-precondition".
 *
 * Rationale (see issue #2611): the daily self-test only validates the
 * server-side Gemini pipeline (config, HTML extraction, HTTP fetch).  It
 * cannot detect an IAM / Cloud-Run-Invoker mis-configuration that causes
 * every client call to `httpsCallable(functions, 'scanRecipeWithAI')` to
 * fail with HTTP 401 "access token could not be verified".  The present file
 * adds a complementary unit-level check that exercises the auth guard and
 * the full handler path so such regressions are caught before they reach
 * production.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const {isFirebaseAdminRequest, firebaseAdminModule} = require('./testSupport');

// Minimal valid JPEG base64 string (length > 100 chars, JPEG MIME type)
const VALID_IMAGE = 'data:image/jpeg;base64,' + 'A'.repeat(200);

// A recipe prompt that satisfies the placeholder/migration checks in
// getRecipeExtractionPrompt() without needing the real 2 KB default prompt.
const TEST_PROMPT =
  'Extrahiere Rezept. {{CUISINE_TYPES}} {{MEAL_CATEGORIES}} imperiale Einheiten. ergänze KEINE zusätzlichen Arbeitsschritte. In einem sachlichen Du-Ton.';

// Gemini API response that parses to a valid German-locale recipe.
const GEMINI_JSON = JSON.stringify({
  titel: 'Rührei',
  portionen: 2,
  zubereitungszeit: 10,
  schwierigkeit: 1,
  kulinarik: 'Deutsch',
  kategorie: 'Frühstück',
  tags: [],
  zutaten: ['4 Eier', '2 Esslöffel Butter', '1 Prise Salz'],
  zubereitung: ['Eier verquirlen.', 'Butter schmelzen.', 'Eier stocken lassen.'],
  notizen: '',
});

const GEMINI_SUCCESS_BODY = {
  candidates: [{content: {parts: [{text: GEMINI_JSON}]}}],
};

// ---------------------------------------------------------------------------
// Per-test state
// ---------------------------------------------------------------------------

let scanRecipeWithAI;
// null  → no scan recorded today (allows the request)
// number → scan count for today (>= limit blocks the request)
let rateLimitCount;
let settingsData;
let geminiSecretValue;
let fetchResponses; // stack of Response-like objects popped by the mock fetch
// uid -> role of users/{uid}; a uid missing here has no user document
let userRoles;
let userLookupFails;
let rolePermissions;
let rolePermissionsLookupFails;
let rateLimitFails;

// ---------------------------------------------------------------------------
// Module loader with stubbed dependencies
// ---------------------------------------------------------------------------

function loadFunction() {
  require('./testSupport').purgeFunctionsCache();

  const Module = require('module');
  const originalLoad = Module._load;

  Module._load = function(request, parent, isMain, ...args) {
    // ── Firebase Functions v2 ──────────────────────────────────────────────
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
      return {onSchedule: (_opts, handler) => handler};
    }

    if (request === 'firebase-functions/params') {
      return {
        defineSecret: () => ({value: () => geminiSecretValue}),
      };
    }

    // ── Google Generative AI SDK (not used by scanRecipeWithAI directly) ───
    if (request === '@google/genai') {
      return {GoogleGenAI: class {}};
    }

    // ── Internal helpers ───────────────────────────────────────────────────
    if (/^\.\.?\/nutritionNormalization$/.test(request)) {
      return {
        createNutritionNormalizationUtils: () => ({
          parseIngredientForNutrition: () => null,
        }),
      };
    }

    if (request === 'nodemailer') {
      return {createTransport: () => ({sendMail: async () => ({})})};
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

    // ── Firebase Admin ─────────────────────────────────────────────────────
    if (isFirebaseAdminRequest(request, parent)) {
      const firestoreFactory = () => ({
        collection: (name) => {
          if (name === 'settings') {
            return {
              doc: (docId) => ({
                get: async () =>
                  settingsData[docId]
                    ? {exists: true, data: () => settingsData[docId]}
                    : {exists: false, data: () => ({})},
                update: async () => {},
              }),
            };
          }

          // aiScanLimits – only accessed via runTransaction
          if (name === 'aiScanLimits') {
            return {doc: (_key) => ({})};
          }

          // Fallback for all other collections (users, recipes, …)
          return {
            where: () => ({
              limit: () => ({get: async () => ({empty: true, docs: []})}),
              get: async () => ({forEach: () => {}, docs: []}),
            }),
            get: async () => ({docs: []}),
            doc: () => ({
              get: async () => ({exists: false, data: () => ({})}),
              set: async () => {},
              update: async () => {},
            }),
          };
        },
        // Top-level doc() is used by requireAiCaller for users/{uid}
        doc: (path) => ({
          get: async () => {
            if (path.startsWith('rolePermissions/')) {
              if (rolePermissionsLookupFails) throw new Error('firestore unavailable');
              const flags = rolePermissions[path.replace(/^rolePermissions\//, '')];
              return flags ? {exists: true, data: () => flags} : {exists: false, data: () => ({})};
            }
            if (userLookupFails) throw new Error('firestore unavailable');
            const uid = path.replace(/^users\//, '');
            return uid in userRoles
              ? {exists: true, data: () => ({role: userRoles[uid]})}
              : {exists: false, data: () => ({})};
          },
        }),
        // Transaction used exclusively by checkRateLimit
        runTransaction: async (fn) => {
          if (rateLimitFails) throw new Error('transaction aborted');
          const snap =
            rateLimitCount === null
              ? {exists: false, data: () => ({})}
              : {exists: true, data: () => ({count: rateLimitCount})};

          return fn({
            get: async (_ref) => snap,
            set: (_ref, data) => {
              rateLimitCount = data.count;
            },
            update: (_ref, _data) => {},
          });
        },
      });

      firestoreFactory.FieldValue = {
        serverTimestamp: () => ({seconds: 0, nanos: 0}),
        increment: (n) => n,
      };

      return firebaseAdminModule(request, {
        initializeApp: () => {},
        firestore: firestoreFactory,
      });
    }

    return originalLoad.call(this, request, parent, isMain, ...args);
  };

  scanRecipeWithAI = require('./index').scanRecipeWithAI;
  // Stubs bleiben aktiv: Handler laden sharp/nodemailer erst beim Aufruf (testSupport setzt zurück).
}

// ---------------------------------------------------------------------------
// Helper to build a minimal fake fetch response
// ---------------------------------------------------------------------------

function okResponse(body) {
  return {
    ok: true,
    status: 200,
    statusText: 'OK',
    json: async () => body,
    text: async () => JSON.stringify(body),
  };
}

// ---------------------------------------------------------------------------
// Test lifecycle
// ---------------------------------------------------------------------------

test.beforeEach(() => {
  geminiSecretValue = 'test-gemini-api-key';
  rateLimitCount = null; // no scans today → first scan allowed
  settingsData = {app: {aiRecipePrompt: TEST_PROMPT}};
  fetchResponses = [];
  userRoles = {'user-123': 'edit', 'user-456': 'edit', 'admin-1': 'admin'};
  userLookupFails = false;
  rolePermissions = {edit: {fotoscan: true}};
  rolePermissionsLookupFails = false;
  rateLimitFails = false;

  // Default mock fetch: returns a successful Gemini response
  global.fetch = async (url) => {
    if (fetchResponses.length > 0) {
      return fetchResponses.shift();
    }
    if (url && url.includes('generativelanguage.googleapis.com')) {
      return okResponse(GEMINI_SUCCESS_BODY);
    }
    return okResponse({});
  };

  loadFunction();
});

// ---------------------------------------------------------------------------
// Auth / callable boundary tests (core of this smoke suite)
// ---------------------------------------------------------------------------

test('rejects unauthenticated request with code "unauthenticated"', async () => {
  // This mirrors the HTTP 401 scenario seen in production when the Cloud Run
  // Invoker / IAM configuration is wrong and Firebase cannot verify the token.
  await assert.rejects(
    () => scanRecipeWithAI({auth: null, data: {imageBase64: VALID_IMAGE}}),
    (err) => err.code === 'unauthenticated',
  );
});

test('rejects request with missing auth field', async () => {
  await assert.rejects(
    () => scanRecipeWithAI({data: {imageBase64: VALID_IMAGE}}),
    (err) => err.code === 'unauthenticated',
  );
});

// ---------------------------------------------------------------------------
// Happy path – authenticated user receives a structured recipe
// ---------------------------------------------------------------------------

test('returns structured recipe for authenticated user with valid image', async () => {
  const result = await scanRecipeWithAI({
    auth: {
      uid: 'user-123',
      token: {firebase: {sign_in_provider: 'password'}, admin: false},
    },
    data: {imageBase64: VALID_IMAGE, language: 'de'},
  });

  assert.equal(result.title, 'Rührei');
  assert.ok(Array.isArray(result.ingredients), 'ingredients should be an array');
  assert.ok(result.ingredients.length >= 1, 'at least one ingredient expected');
  assert.ok(Array.isArray(result.steps), 'steps should be an array');
  assert.ok(result.steps.length >= 1, 'at least one step expected');
  assert.ok(typeof result.remainingScans === 'number', 'remainingScans should be a number');
  assert.ok(typeof result.dailyLimit === 'number', 'dailyLimit should be a number');
});

test('maps the AI cuisine onto the configured cuisine type', async () => {
  const auth = {
    uid: 'user-123',
    token: {firebase: {sign_in_provider: 'password'}, admin: false},
  };

  // No list sent by the caller (Shortcut jobs): settings/app has none in this
  // mock either, so the default list applies - "Deutsch" -> "Deutsche Küche".
  const fromDefaults = await scanRecipeWithAI({auth, data: {imageBase64: VALID_IMAGE, language: 'de'}});
  assert.equal(fromDefaults.cuisine, 'Deutsche Küche');
  assert.deepEqual(fromDefaults.cuisines, ['Deutsche Küche']);
  assert.deepEqual(fromDefaults.cuisineSuggestions, []);

  // A value without a configured counterpart is not stored, only offered as
  // a new type in the list's style.
  const unmatched = await scanRecipeWithAI({
    auth,
    data: {imageBase64: VALID_IMAGE, language: 'de', cuisineTypes: ['Italienische Küche']},
  });
  assert.equal(unmatched.cuisine, '');
  assert.deepEqual(unmatched.cuisines, []);
  assert.deepEqual(unmatched.cuisineSuggestions, ['Deutsche Küche']);
});

test('returns structured recipe for admin user', async () => {
  // Admin status comes from users/{uid}.role, not from a custom claim
  // (the project never sets one).
  const result = await scanRecipeWithAI({
    auth: {
      uid: 'admin-1',
      token: {firebase: {sign_in_provider: 'password'}},
    },
    data: {imageBase64: VALID_IMAGE, language: 'de'},
  });

  assert.equal(result.title, 'Rührei');
  assert.equal(result.dailyLimit, 1000);
});

// ---------------------------------------------------------------------------
// Role gate (Tech-Check S4)
// ---------------------------------------------------------------------------

test('rejects anonymous guest without user document', async () => {
  await assert.rejects(
    () =>
      scanRecipeWithAI({
        auth: {uid: 'anon-1', token: {firebase: {sign_in_provider: 'anonymous'}}},
        data: {imageBase64: VALID_IMAGE},
      }),
    (err) => err.code === 'permission-denied',
  );
  assert.equal(rateLimitCount, null, 'a refused caller must not touch the quota');
});

test('rejects member with read role', async () => {
  userRoles['reader-1'] = 'read';
  await assert.rejects(
    () =>
      scanRecipeWithAI({
        auth: {uid: 'reader-1', token: {firebase: {sign_in_provider: 'password'}}},
        data: {imageBase64: VALID_IMAGE},
      }),
    (err) => err.code === 'permission-denied',
  );
});

test('refuses request when the role lookup fails (fail closed)', async () => {
  userLookupFails = true;
  await assert.rejects(
    () =>
      scanRecipeWithAI({
        auth: {uid: 'user-123', token: {firebase: {sign_in_provider: 'password'}}},
        data: {imageBase64: VALID_IMAGE},
      }),
    (err) => err.code === 'unavailable',
  );
});

// ---------------------------------------------------------------------------
// Feature rights (rolePermissions) - the UI hides the import buttons, the
// callable has to refuse the same callers on its own
// ---------------------------------------------------------------------------

const EDIT_AUTH = {uid: 'user-123', token: {firebase: {sign_in_provider: 'password'}}};

test('rejects edit role whose rolePermissions hold no import feature', async () => {
  rolePermissions = {edit: {fotoscan: false, webimport: false, recipeImport: false}};
  await assert.rejects(
    () => scanRecipeWithAI({auth: EDIT_AUTH, data: {imageBase64: VALID_IMAGE}}),
    (err) => err.code === 'permission-denied',
  );
  assert.equal(rateLimitCount, null, 'a refused caller must not touch the quota');
});

test('treats a role without a rolePermissions document as having no import feature', async () => {
  rolePermissions = {};
  await assert.rejects(
    () => scanRecipeWithAI({auth: EDIT_AUTH, data: {imageBase64: VALID_IMAGE}}),
    (err) => err.code === 'permission-denied',
  );
});

test('accepts edit role with only webimport or only recipeImport', async () => {
  for (const feature of ['webimport', 'recipeImport']) {
    rolePermissions = {edit: {[feature]: true}};
    const result = await scanRecipeWithAI({auth: EDIT_AUTH, data: {imageBase64: VALID_IMAGE}});
    assert.equal(result.title, 'Rührei');
  }
});

test('lets an admin through without any rolePermissions flag', async () => {
  rolePermissions = {};
  const result = await scanRecipeWithAI({
    auth: {uid: 'admin-1', token: {firebase: {sign_in_provider: 'password'}}},
    data: {imageBase64: VALID_IMAGE},
  });
  assert.equal(result.title, 'Rührei');
});

test('exempts the nightly importer test account from the feature check', async () => {
  rolePermissions = {};
  userRoles['nightly-ai-importer-test'] = 'edit';
  const result = await scanRecipeWithAI({
    auth: {uid: 'nightly-ai-importer-test', token: {firebase: {sign_in_provider: 'custom'}}},
    data: {imageBase64: VALID_IMAGE},
  });
  assert.equal(result.title, 'Rührei');
});

test('refuses request when the rolePermissions lookup fails (fail closed)', async () => {
  rolePermissionsLookupFails = true;
  await assert.rejects(
    () => scanRecipeWithAI({auth: EDIT_AUTH, data: {imageBase64: VALID_IMAGE}}),
    (err) => err.code === 'unavailable',
  );
});

// ---------------------------------------------------------------------------
// Rate limiting
// ---------------------------------------------------------------------------

test('refuses request when the rate-limit check fails (fail closed)', async () => {
  rateLimitFails = true;
  await assert.rejects(
    () =>
      scanRecipeWithAI({
        auth: {uid: 'user-123', token: {firebase: {sign_in_provider: 'password'}}},
        data: {imageBase64: VALID_IMAGE},
      }),
    (err) => err.code === 'unavailable',
  );
});

test('rejects request when daily scan limit is exhausted', async () => {
  // Authenticated users are capped at 20 scans per day
  rateLimitCount = 20;

  await assert.rejects(
    () =>
      scanRecipeWithAI({
        auth: {
          uid: 'user-456',
          token: {firebase: {sign_in_provider: 'password'}, admin: false},
        },
        data: {imageBase64: VALID_IMAGE},
      }),
    (err) => err.code === 'resource-exhausted',
  );
});

// ---------------------------------------------------------------------------
// Input validation
// ---------------------------------------------------------------------------

test('rejects image data that is too short', async () => {
  await assert.rejects(
    () =>
      scanRecipeWithAI({
        auth: {
          uid: 'user-123',
          token: {firebase: {sign_in_provider: 'password'}, admin: false},
        },
        data: {imageBase64: 'data:image/jpeg;base64,short'},
      }),
    (err) => err.code === 'invalid-argument',
  );
});

test('rejects unsupported image MIME type', async () => {
  const gifImage = 'data:image/gif;base64,' + 'A'.repeat(200);

  await assert.rejects(
    () =>
      scanRecipeWithAI({
        auth: {
          uid: 'user-123',
          token: {firebase: {sign_in_provider: 'password'}, admin: false},
        },
        data: {imageBase64: gifImage},
      }),
    (err) => err.code === 'invalid-argument',
  );
});

test('rejects unsupported language code', async () => {
  await assert.rejects(
    () =>
      scanRecipeWithAI({
        auth: {
          uid: 'user-123',
          token: {firebase: {sign_in_provider: 'password'}, admin: false},
        },
        data: {imageBase64: VALID_IMAGE, language: 'fr'},
      }),
    (err) => err.code === 'invalid-argument',
  );
});

// ---------------------------------------------------------------------------
// Configuration checks
// ---------------------------------------------------------------------------

test('reports failed-precondition when Gemini API key is missing', async () => {
  geminiSecretValue = ''; // simulate unconfigured secret
  loadFunction(); // reload with empty secret

  await assert.rejects(
    () =>
      scanRecipeWithAI({
        auth: {
          uid: 'user-123',
          token: {firebase: {sign_in_provider: 'password'}, admin: false},
        },
        data: {imageBase64: VALID_IMAGE},
      }),
    (err) => err.code === 'failed-precondition',
  );
});

// ---------------------------------------------------------------------------
// Primärsprache: Das Rezept kommt immer deutsch, auch mit „English“ (Tech-Check F23)
// ---------------------------------------------------------------------------

const AUTH_EDIT = {uid: 'user-123', token: {firebase: {sign_in_provider: 'password'}, admin: false}};

/** Zeichnet die Anfragen an Gemini auf und antwortet wie der Standard-Mock. */
function geminiAufzeichnen() {
  const anfragen = [];
  global.fetch = async (url, init) => {
    if (url && url.includes('generativelanguage.googleapis.com')) {
      anfragen.push(JSON.parse(init.body));
      return okResponse(GEMINI_SUCCESS_BODY);
    }
    return okResponse({});
  };
  return anfragen;
}

test('liest bei language "en" die deutschen Felder des Antwortschemas', async () => {
  const result = await scanRecipeWithAI({auth: AUTH_EDIT, data: {imageBase64: VALID_IMAGE, language: 'en'}});

  // Vorher las der Scan bei "en" title/ingredients/steps und bekam ein leeres Rezept.
  assert.equal(result.title, 'Rührei');
  assert.deepEqual(result.ingredients, ['4 Eier', '2 Esslöffel Butter', '1 Prise Salz']);
  assert.equal(result.steps.length, 3);
  assert.equal(result.servings, 2);
  assert.equal(result.cuisine, 'Deutsche Küche');
});

test('verlangt für jede Auswahl Deutsch und gibt „English“ als Hinweis mit (Mehrsprachigkeit PR 6r)', async () => {
  const {scanSpracheRegel} = require('./shared/gemini');
  const anfragen = geminiAufzeichnen();

  await scanRecipeWithAI({auth: AUTH_EDIT, data: {imageBase64: VALID_IMAGE, language: 'de'}});
  await scanRecipeWithAI({auth: AUTH_EDIT, data: {imageBase64: VALID_IMAGE, language: 'en'}});

  assert.equal(anfragen.length, 2);
  const [deutsch, englisch] = anfragen.map((anfrage) => anfrage.contents[0].parts[0].text);
  for (const text of [deutsch, englisch]) {
    assert.ok(text.startsWith('Extrahiere Rezept.'), 'der Prompt aus den Einstellungen bleibt vorn');
    assert.match(text, /Gib Titel, Zutaten, Zubereitungsschritte und Notizen immer auf Deutsch zurück\./);
  }
  // Die Regel steht als letzte Anweisung vor dem Bild
  assert.ok(deutsch.endsWith(scanSpracheRegel('de')));
  assert.ok(englisch.endsWith(scanSpracheRegel('en')));
  assert.match(englisch, /SPRACHE: Das Rezept im Bild ist laut Auswahl auf Englisch\./);
  assert.doesNotMatch(deutsch, /laut Auswahl/);
});

test('mehrere Bilder: deutscher Hinweis, Regel und deutsche Felder, auch bei "en"', async () => {
  const {scanSpracheRegel} = require('./shared/gemini');
  const {callGeminiMultiImageAPI} = require('./shared/importJobs');
  const anfragen = geminiAufzeichnen();
  const bild = {mimeType: 'image/jpeg', base64Data: 'A'.repeat(200)};

  const result = await callGeminiMultiImageAPI([bild, bild], 'en', 'test-gemini-api-key');

  assert.equal(result.title, 'Rührei');
  assert.equal(result.ingredients.length, 3);
  const parts = anfragen[0].contents[0].parts;
  assert.equal(parts.length, 3, 'Prompt und zwei Bilder');
  assert.ok(parts[0].text.includes(scanSpracheRegel('en')));
  assert.match(parts[0].text, /WICHTIGER HINWEIS ZU DEN BILDERN/);
  assert.doesNotMatch(parts[0].text, /IMPORTANT NOTE ABOUT THE IMAGES/);
});

// Tech-Check F29: Der Rezeptimport fragt das Importmodell mit Denkstufe LOW und gibt angefragtes und
// antwortendes Modell mit (landen als importModell/importModellAntwort am Rezept).
test('Import fragt das Importmodell mit Denkstufe LOW und nennt angefragtes und antwortendes Modell', async () => {
  const {GEMINI_IMPORT_MODEL} = require('./shared/geminiConfig');
  const {callGeminiTextAPI} = require('./shared/gemini');
  const {callGeminiMultiImageAPI} = require('./shared/importJobs');
  const aufrufe = [];
  global.fetch = async (url, init) => {
    if (url && url.includes('generativelanguage.googleapis.com')) {
      aufrufe.push({url, body: JSON.parse(init.body)});
      return okResponse({...GEMINI_SUCCESS_BODY, modelVersion: 'gemini-umgeleitet-001'});
    }
    return okResponse({});
  };
  const bild = {mimeType: 'image/jpeg', base64Data: 'A'.repeat(200)};

  const ergebnisse = [
    await scanRecipeWithAI({auth: AUTH_EDIT, data: {imageBase64: VALID_IMAGE, language: 'de'}}),
    await callGeminiMultiImageAPI([bild, bild], 'de', 'test-gemini-api-key'),
    await callGeminiTextAPI('<p>Rührei</p>', 'de', 'test-gemini-api-key'),
  ];

  assert.equal(aufrufe.length, 3);
  for (const {url, body} of aufrufe) {
    assert.ok(url.endsWith(`/models/${GEMINI_IMPORT_MODEL}:generateContent`), url);
    assert.deepEqual(body.generationConfig.thinkingConfig, {thinkingLevel: 'LOW'});
  }
  for (const ergebnis of ergebnisse) {
    assert.equal(ergebnis.modell, GEMINI_IMPORT_MODEL);
    assert.equal(ergebnis.modellAntwort, 'gemini-umgeleitet-001');
  }
});
