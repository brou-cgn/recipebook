// analysiereWeinUrl: Wein-Analyse über einen Weblink (Getränkeverwaltung).
// Geprüft wird serverseitig: Anmeldung, Rolle ab edit mit Berechtigung webimport, gültige und
// öffentliche Adresse, KI-Tageslimit (fail closed), Rückfall auf die Adresse bei nicht lesbarer
// Seite und das Bereinigen der KI-Antwort; dazu die Helfer aus shared/weinAnalyse.js.

const test = require('node:test');
const assert = require('node:assert/strict');
const {isFirebaseAdminRequest, firebaseAdminModule} = require('./testSupport');
const {
  GESCHMACKSPROFIL,
  seitenTextAusHtml,
  baueWeinAnalysePrompt,
  pruefeWeinAnalyse,
} = require('./shared/weinAnalyse');

let userRoles;
let rolePermissions;
let quota;
let quotaFails;
let seite;
let abrufe;
let geminiAntwort;
let geminiAufrufe;
let handlers;

const echterAbruf = require('./shared/oeffentlicherAbruf');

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
      return {onDocumentCreated: (_opts, handler) => handler, onDocumentWritten: (_opts, handler) => handler};
    }
    if (request === 'firebase-functions/v2/storage') return {onObjectFinalized: (_opts, handler) => handler};
    if (request === 'firebase-functions/v2/scheduler') return {onSchedule: (_opts, handler) => handler};
    if (request === 'firebase-functions/params') return {defineSecret: () => ({value: () => 'test-secret'})};
    if (/oeffentlicherAbruf$/.test(request)) {
      return {
        ...echterAbruf,
        abrufOeffentlich: async (url) => {
          abrufe.push(url);
          if (seite instanceof Error) throw seite;
          return {
            ok: seite.status >= 200 && seite.status < 300,
            status: seite.status,
            url: seite.endUrl || url,
            headers: {get: (name) => (name === 'content-type' ? seite.typ : null)},
            text: async () => seite.html,
          };
        },
      };
    }
    if (isFirebaseAdminRequest(request, parent)) {
      const firestoreFactory = () => ({
        collection: (name) => ({
          doc: (id) => ({path: `${name}/${id}`}),
          where: () => ({limit: () => ({get: async () => ({empty: true, docs: []})})}),
        }),
        doc: (path) => ({
          get: async () => {
            if (path.startsWith('users/')) {
              const uid = path.slice('users/'.length);
              return uid in userRoles ?
                {exists: true, data: () => ({role: userRoles[uid]})} :
                {exists: false, data: () => ({})};
            }
            const role = path.slice('rolePermissions/'.length);
            return role in rolePermissions ?
              {exists: true, data: () => rolePermissions[role]} :
              {exists: false, data: () => ({})};
          },
        }),
        runTransaction: async (fn) => {
          if (quotaFails) throw new Error('firestore unavailable');
          return fn({
            get: async (ref) => (ref.path in quota ?
              {exists: true, data: () => ({count: quota[ref.path]})} :
              {exists: false, data: () => ({})}),
            set: (ref, data) => {
              quota[ref.path] = data.count;
            },
            update: (ref) => {
              quota[ref.path] += 1;
            },
          });
        },
      });
      firestoreFactory.FieldValue = {serverTimestamp: () => ({}), increment: (n) => n};
      return firebaseAdminModule(request, {
        initializeApp: () => {},
        firestore: firestoreFactory,
        auth: () => ({}),
        storage: () => ({}),
        messaging: () => ({}),
      });
    }
    if (/^\.\.?\/nutritionNormalization$/.test(request)) {
      return {createNutritionNormalizationUtils: () => ({})};
    }
    if (request === '@google/genai') return {GoogleGenAI: class {}};
    if (request === 'nodemailer') return {createTransport: () => ({sendMail: async () => ({})})};
    if (request === 'sharp') return () => ({});
    return originalLoad.call(this, request, parent, isMain, ...args);
  };

  return require('./index');
}

const auth = (uid) => ({uid, token: {firebase: {sign_in_provider: 'password'}}});
const call = (uid, data) => handlers.analysiereWeinUrl({auth: uid ? auth(uid) : null, data});
const heute = () => new Date().toLocaleDateString('sv-SE', {timeZone: 'Europe/Berlin'});

const WEIN_HTML = `<!doctype html><html><head><title>Keller Riesling trocken 2022 | Weinshop</title>
<meta name="description" content="Riesling aus Rheinhessen, trocken, mineralisch.">
<script type="application/ld+json">{"@type":"Product","name":"Keller Riesling trocken"}</script>
<script>var tracking = "geheim";</script><style>.x{color:red}</style></head>
<body><nav>Startseite Weißwein Rotwein</nav><h1>Keller Riesling trocken 2022</h1>
<p>Rebsorte: Riesling. Geschmack: trocken, frisch, mineralisch.</p><footer>Impressum</footer></body></html>`;

const ANTWORT = {
  erkannt: true,
  name: 'Weingut Keller Riesling trocken',
  art: 'weisswein',
  herkunftsland: 'de',
  rebsorten: ['Riesling'],
  geschmacksprofil: ['trocken', 'frisch', 'mineralisch'],
  geschaetzt: false,
};

const geminiFetch = async (url, optionen) => {
  geminiAufrufe.push({url, body: JSON.parse(optionen.body)});
  if (geminiAntwort instanceof Error) throw geminiAntwort;
  return {
    ok: true,
    json: async () => ({candidates: [{content: {parts: [{text: JSON.stringify(geminiAntwort)}]}}]}),
  };
};

const echtesFetch = global.fetch;

test.beforeEach(() => {
  userRoles = {editor: 'edit', leser: 'read', admin1: 'admin'};
  rolePermissions = {edit: {webimport: true}};
  quota = {};
  quotaFails = false;
  seite = {status: 200, typ: 'text/html; charset=utf-8', html: WEIN_HTML};
  abrufe = [];
  geminiAntwort = ANTWORT;
  geminiAufrufe = [];
  global.fetch = geminiFetch;
  handlers = loadHandlers();
});

test.afterEach(() => {
  global.fetch = echtesFetch;
  require('./testSupport').purgeFunctionsCache();
});

test('ohne Anmeldung: unauthenticated', async () => {
  await assert.rejects(call(null, {url: 'https://shop.example/wein'}), {code: 'unauthenticated'});
  assert.equal(geminiAufrufe.length, 0);
});

test('Rolle read wird abgelehnt, ebenso edit ohne Berechtigung webimport', async () => {
  await assert.rejects(call('leser', {url: 'https://shop.example/wein'}), {code: 'permission-denied'});
  rolePermissions = {edit: {webimport: false, fotoscan: true}};
  await assert.rejects(call('editor', {url: 'https://shop.example/wein'}), {code: 'permission-denied'});
  assert.equal(abrufe.length, 0);
  assert.equal(geminiAufrufe.length, 0);
});

test('ungültige oder interne Adressen: invalid-argument ohne Abruf', async () => {
  for (const url of ['', 'kein link', 'ftp://shop.example/wein', 'http://localhost/wein', 'http://10.0.0.1/x', 42]) {
    await assert.rejects(call('editor', {url}), {code: 'invalid-argument'}, String(url));
  }
  assert.equal(abrufe.length, 0);
});

test('liest die Seite, fragt Gemini mit Schema und gibt die bereinigte Analyse zurück', async () => {
  const ergebnis = await call('editor', {url: ' https://shop.example/keller-riesling '});
  assert.deepEqual(abrufe, ['https://shop.example/keller-riesling']);
  assert.equal(geminiAufrufe.length, 1);
  const anfrage = geminiAufrufe[0].body;
  assert.equal(anfrage.generationConfig.responseMimeType, 'application/json');
  assert.ok(anfrage.generationConfig.responseSchema.properties.geschmacksprofil);
  const prompt = anfrage.contents[0].parts[0].text;
  assert.match(prompt, /Keller Riesling trocken 2022/);
  assert.match(prompt, /Rebsorte: Riesling/);
  assert.doesNotMatch(prompt, /tracking/, 'Skripte gehen nicht an Gemini');
  assert.deepEqual(
      {...ergebnis, remainingRequests: undefined, dailyLimit: undefined},
      {
        erkannt: true,
        name: 'Weingut Keller Riesling trocken',
        art: 'weisswein',
        herkunftsland: 'DE',
        rebsorten: ['Riesling'],
        geschmacksprofil: ['trocken', 'frisch', 'mineralisch'],
        geschaetzt: false,
        seiteGelesen: true,
        url: 'https://shop.example/keller-riesling',
        remainingRequests: undefined,
        dailyLimit: undefined,
      },
  );
  assert.equal(ergebnis.dailyLimit, 20);
  assert.equal(ergebnis.remainingRequests, 19);
  assert.equal(quota[`aiScanLimits/editor_${heute()}`], 1, 'zählt gegen das KI-Tageslimit des Webimports');
});

test('nicht lesbare Seite (Bot-Abwehr, Fehlerstatus, Zeitüberschreitung): nur die Adresse geht an Gemini', async () => {
  for (const nichtLesbar of [
    {status: 403, typ: 'text/html', html: '<title>Just a moment...</title>'},
    {status: 200, typ: 'application/pdf', html: ''},
    Object.assign(new Error('timeout'), {name: 'TimeoutError'}),
  ]) {
    seite = nichtLesbar;
    geminiAufrufe = [];
    geminiAntwort = {...ANTWORT, geschaetzt: true};
    const ergebnis = await call('editor', {url: 'https://shop.example/keller-riesling-trocken'});
    assert.equal(ergebnis.seiteGelesen, false);
    assert.equal(ergebnis.erkannt, true);
    const prompt = geminiAufrufe[0].body.contents[0].parts[0].text;
    assert.match(prompt, /nur ihre Adresse: https:\/\/shop\.example\/keller-riesling-trocken/);
    assert.doesNotMatch(prompt, /Just a moment/);
  }
});

// Leere Hülle eines JavaScript-Shops (z. B. jacques.de): Das rohe HTML nennt im Titel nur den Shop, der
// Wein kommt erst per JavaScript. Früher galt das als gelesen, Gemini sah nur den Shop-Titel (doppelt,
// über $.root() auch als „Seitentext“) und meldete „kein Wein“, statt den Link zu nutzen.
const SHOP_HUELLE = `<!doctype html><html lang="de"><head><meta charset="utf-8">
<title>Jacques’ Wein-Depot | Wein online kaufen</title>
<meta name="description" content="Über 1.000 Weine aus aller Welt im Online-Shop von Jacques’ Wein-Depot.">
<meta property="og:title" content="Jacques’ Wein-Depot">
<link rel="stylesheet" href="/static/app.css"><script defer src="/static/app.js"></script></head>
<body><div id="root"></div><noscript>Bitte aktiviere JavaScript, um diese Seite zu nutzen.</noscript></body></html>`;

test('leere Shop-Hülle: gilt als nicht gelesen, nur die Adresse geht an Gemini', async () => {
  seite = {status: 200, typ: 'text/html; charset=utf-8', html: SHOP_HUELLE};
  geminiAntwort = {...ANTWORT, name: 'Winter Grauburgunder', rebsorten: ['Grauburgunder'], geschaetzt: true};
  const ergebnis = await call('editor', {url: 'https://www.jacques.de/wein/14702/Winter-Grauburgunder'});
  assert.equal(ergebnis.seiteGelesen, false);
  assert.equal(ergebnis.erkannt, true);
  const prompt = geminiAufrufe[0].body.contents[0].parts[0].text;
  assert.match(prompt, /nur ihre Adresse: https:\/\/www\.jacques\.de\/wein\/14702\/Winter-Grauburgunder/);
  assert.doesNotMatch(prompt, /Wein-Depot|<seite>/, 'kein Shop-Titel als Seiteninhalt');
});

test('leere Shop-Hülle und nichts aus der Adresse: erkannt false, seiteGelesen false', async () => {
  seite = {status: 200, typ: 'text/html', html: SHOP_HUELLE};
  geminiAntwort = {...ANTWORT, erkannt: false};
  const ergebnis = await call('editor', {url: 'https://www.jacques.de/p/14702'});
  assert.equal(ergebnis.erkannt, false);
  assert.equal(ergebnis.seiteGelesen, false);
});

test('Weiterleitung ins interne Netz bricht ab: invalid-argument, kein Gemini-Aufruf', async () => {
  seite = Object.assign(new Error('Ziel nicht erlaubt'), {code: 'ZIEL_GESPERRT'});
  await assert.rejects(call('editor', {url: 'https://shop.example/umleitung'}), {code: 'invalid-argument'});
  assert.equal(geminiAufrufe.length, 0);
});

test('Tageslimit erreicht: resource-exhausted vor Abruf und KI', async () => {
  quota[`aiScanLimits/editor_${heute()}`] = 20;
  await assert.rejects(call('editor', {url: 'https://shop.example/wein'}), {code: 'resource-exhausted'});
  assert.equal(abrufe.length, 0);
  assert.equal(geminiAufrufe.length, 0);
});

test('Limit nicht prüfbar: unavailable (fail closed)', async () => {
  quotaFails = true;
  await assert.rejects(call('editor', {url: 'https://shop.example/wein'}), {code: 'unavailable'});
  assert.equal(geminiAufrufe.length, 0);
});

test('unbrauchbare oder fehlende KI-Antwort: internal bzw. deadline-exceeded', async () => {
  geminiAntwort = 'kein objekt';
  await assert.rejects(call('editor', {url: 'https://shop.example/wein'}), {code: 'internal'});
  geminiAntwort = Object.assign(new Error('abort'), {name: 'AbortError'});
  await assert.rejects(call('editor', {url: 'https://shop.example/wein'}), {code: 'deadline-exceeded'});
});

test('Admin braucht keine Berechtigung webimport', async () => {
  rolePermissions = {};
  const ergebnis = await call('admin1', {url: 'https://shop.example/wein'});
  assert.equal(ergebnis.erkannt, true);
});

test('pruefeWeinAnalyse: nur bekannte Begriffe, höchstens einer je Süße und Körper, Reihenfolge der Liste', () => {
  const ergebnis = pruefeWeinAnalyse({
    erkannt: true,
    name: '  Cuvée   Rot  ',
    art: 'rotwein',
    herkunftsland: 'Frankreich',
    rebsorten: ['Merlot', ' merlot ', '', 'Cabernet Sauvignon', 7, 'x'.repeat(61)],
    geschmacksprofil: ['holzbetont', 'trocken', 'suess', 'kraeftig', 'leicht', 'lecker', 'samtig', 'holzbetont'],
    geschaetzt: 'ja',
  });
  assert.deepEqual(ergebnis, {
    erkannt: true,
    name: 'Cuvée Rot',
    art: 'rotwein',
    herkunftsland: '',
    rebsorten: ['Merlot', 'Cabernet Sauvignon'],
    geschmacksprofil: ['trocken', 'kraeftig', 'samtig', 'holzbetont'],
    geschaetzt: false,
  });
});

test('pruefeWeinAnalyse: nicht erkannt oder kein Wein ergibt leere Felder, Unbrauchbares null', () => {
  const leer = {erkannt: false, name: '', art: 'kein_wein', herkunftsland: '', rebsorten: [], geschmacksprofil: [], geschaetzt: false};
  assert.deepEqual(pruefeWeinAnalyse({...ANTWORT, erkannt: false}), leer);
  assert.deepEqual(pruefeWeinAnalyse({...ANTWORT, art: 'kein_wein'}), leer);
  assert.deepEqual(pruefeWeinAnalyse({...ANTWORT, art: 'bier'}), leer);
  assert.equal(pruefeWeinAnalyse(null), null);
  assert.equal(pruefeWeinAnalyse([]), null);
  assert.equal(pruefeWeinAnalyse('text'), null);
});

test('seitenTextAusHtml: Titel, Beschreibung, JSON-LD und sichtbarer Text ohne Skripte und Navigation', () => {
  const text = seitenTextAusHtml(WEIN_HTML);
  assert.match(text, /^Titel: Keller Riesling trocken 2022 \| Weinshop/);
  assert.match(text, /Beschreibung: Riesling aus Rheinhessen/);
  assert.match(text, /Strukturierte Daten: \{"@type":"Product"/);
  assert.match(text, /Seitentext: Keller Riesling trocken 2022 Rebsorte: Riesling/);
  assert.doesNotMatch(text, /tracking|color:red|Startseite|Impressum/);
  assert.equal(seitenTextAusHtml(''), '');
  assert.equal(seitenTextAusHtml(null), '');
  assert.ok(seitenTextAusHtml(`<p>${'Wein '.repeat(20000)}</p>`).length <= 30000);
});

test('seitenTextAusHtml: leere Hülle (wenig sichtbarer Text, kein Produkt) ergibt leeren Text', () => {
  assert.equal(seitenTextAusHtml(SHOP_HUELLE), '');
  // Text nur in Kopf, Navigation und Fußzeile zählt nicht.
  assert.equal(seitenTextAusHtml(
      `<title>Shop</title><body><header>${'Menü '.repeat(60)}</header><nav>${'Weißwein '.repeat(40)}</nav>` +
      `<div id="app"></div><footer>${'Impressum '.repeat(40)}</footer></body>`,
  ), '');
  // Andere strukturierte Daten machen eine Hülle nicht lesbar.
  assert.equal(seitenTextAusHtml(
      '<title>Shop</title><script type="application/ld+json">{"@type":"Organization","name":"Shop"}</script><body></body>',
  ), '');
});

test('seitenTextAusHtml: leerer Body bringt den Titel nicht ein zweites Mal als Seitentext', () => {
  const text = seitenTextAusHtml(
      '<title>Weingut Winter Grauburgunder</title>' +
      '<script type="application/ld+json">{"@type":"Product","name":"Winter Grauburgunder"}</script><body></body>',
  );
  assert.match(text, /^Titel: Weingut Winter Grauburgunder/);
  assert.doesNotMatch(text, /Seitentext/);
});

test('seitenTextAusHtml: Produkt in den strukturierten Daten zählt auch ohne sichtbaren Text', () => {
  for (const jsonLd of [
    '{"@context":"https://schema.org","@graph":[{"@type":"WebPage"},{"@type":["Product","Thing"],"name":"Winter Grauburgunder"}]}',
    '[{"@type":"BreadcrumbList"},{"@type":"https://schema.org/ProductGroup","name":"Winter Grauburgunder"}]',
    '{"@type":"WebPage","mainEntity":{"@type":"IndividualProduct","name":"Winter Grauburgunder"}}',
    '{"@type": "Product", "name": "Winter Grauburgunder", kaputt}',
  ]) {
    const text = seitenTextAusHtml(`<title>Shop</title><script type="application/ld+json">${jsonLd}</script><body><div id="root"></div></body>`);
    assert.match(text, /Strukturierte Daten: .*Winter Grauburgunder/, jsonLd);
  }
});

test('seitenTextAusHtml: genug sichtbarer Text ohne strukturierte Daten zählt als gelesen', () => {
  const beschreibung = 'Der Grauburgunder vom Weingut Winter ist trocken, vollmundig und duftet nach Birne und Nuss. ';
  const text = seitenTextAusHtml(`<title>Shop</title><body><h1>Winter Grauburgunder</h1><p>${beschreibung.repeat(3)}</p></body>`);
  assert.match(text, /Seitentext: Winter Grauburgunder Der Grauburgunder/);
});

test('baueWeinAnalysePrompt: Seite in Begrenzern, ohne Seite nur die Adresse', () => {
  const mitSeite = baueWeinAnalysePrompt({url: 'https://a.example/w', seitenText: 'Titel: X'});
  assert.match(mitSeite, /<seite>\nTitel: X\n<\/seite>/);
  for (const id of GESCHMACKSPROFIL) assert.ok(mitSeite.includes(id), id);
  const ohneSeite = baueWeinAnalysePrompt({url: 'https://a.example/w', seitenText: ''});
  assert.match(ohneSeite, /nur ihre Adresse: https:\/\/a\.example\/w/);
  assert.doesNotMatch(ohneSeite, /<seite>/);
});
