// Der gemeinsame Aufruf von Gemini (Tech-Check F16) und was er zählt (F30): Anfrage, Text der Antwort, Fehler und
// Tokens je Funktion. Netz und Firestore sind Attrappen.
const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const {HttpsError} = require('firebase-functions/v2/https');
const {firebaseAdminModule, isFirebaseAdminRequest, purgeFunctionsCache} = require('./testSupport');
const {modellFuer} = require('./shared/geminiConfig');

const TEXTMODELL = modellFuer('text').name;
const IMPORTMODELL = modellFuer('import').name;
const echtesFetch = global.fetch;

let gezaehlt;
let zaehlen;
let anfragen;
let aufruf;

const firestore = () => ({
  collection: (sammlung) => ({doc: (id) => ({set: (daten, optionen) => zaehlen(`${sammlung}/${id}`, daten, optionen)})}),
});
firestore.FieldValue = {increment: (wert) => ({plus: wert})};

test.beforeEach((t) => {
  gezaehlt = [];
  zaehlen = async (pfad, daten, optionen) => gezaehlt.push({pfad, daten, optionen});
  anfragen = [];
  purgeFunctionsCache();
  const laden = Module._load;
  Module._load = (request, parent, ...rest) => (isFirebaseAdminRequest(request, parent) ?
    firebaseAdminModule(request, {firestore}) : laden(request, parent, ...rest));
  aufruf = require('./shared/geminiAufruf');
  t.mock.method(console, 'error', () => {});
  t.mock.method(console, 'warn', () => {});
});
test.afterEach(() => {
  global.fetch = echtesFetch;
  purgeFunctionsCache();
});

/** Gemini antwortet mit diesen Daten. */
function antwortet(daten, {status = 200, statusText = ''} = {}) {
  global.fetch = async (url, init) => {
    anfragen.push({url, headers: init.headers, body: JSON.parse(init.body)});
    return {ok: status === 200, status, statusText, json: async () => daten};
  };
}
const mitText = (text, rest = {}) => ({candidates: [{content: {parts: [{text}]}}], ...rest});
const FRAGE = {zweck: 'titel', contents: [{parts: [{text: 'Hallo'}]}]};

test('frageGemini: Modell und Denkstufe der Aufgabe, Key nur im Header', async () => {
  antwortet(mitText('ok'));
  await aufruf.frageGemini('geheim', FRAGE);
  await aufruf.frageGemini('geheim', {...FRAGE, zweck: 'importFoto', aufgabe: 'import', antwort: {maxOutputTokens: 8192}});

  const [text, bild] = anfragen;
  assert.ok(text.url.endsWith(`/v1beta/models/${TEXTMODELL}:generateContent`));
  assert.equal(text.url.includes('geheim'), false);
  assert.equal(text.headers['x-goog-api-key'], 'geheim');
  assert.deepEqual(text.body, {
    contents: FRAGE.contents, generationConfig: {thinkingConfig: {thinkingLevel: modellFuer('text').denkstufe}},
  });
  assert.ok(bild.url.endsWith(`/models/${IMPORTMODELL}:generateContent`));
  assert.deepEqual(bild.body.generationConfig,
      {maxOutputTokens: 8192, thinkingConfig: {thinkingLevel: modellFuer('import').denkstufe}});
});

test('frageGemini: Text aus allen Teilen ohne Gedanken, dazu angefragtes und antwortendes Modell', async () => {
  antwortet({
    candidates: [{content: {parts: [{text: 'Hm …', thought: true}, {text: '{"a":'}, {text: '1}'}]}}],
    modelVersion: 'gemini-umgeleitet-001',
  });
  assert.deepEqual(await aufruf.frageGemini('k', FRAGE),
      {text: '{"a":1}', modell: TEXTMODELL, modellAntwort: 'gemini-umgeleitet-001'});

  antwortet({candidates: []});
  assert.deepEqual(await aufruf.frageGemini('k', FRAGE), {text: '', modell: TEXTMODELL, modellAntwort: null});
});

test('frageGemini: Fehler tragen ihre Art, Status und den Grund von Google', async () => {
  antwortet({error: {message: 'overloaded'}}, {status: 503});
  await assert.rejects(() => aufruf.frageGemini('k', FRAGE), {name: 'GeminiFehler', art: 'status', status: 503, message: 'overloaded'});

  global.fetch = async () => ({ok: false, status: 502, statusText: 'Bad Gateway', json: async () => JSON.parse('<html>')});
  await assert.rejects(() => aufruf.frageGemini('k', FRAGE), {art: 'status', status: 502, message: 'Bad Gateway'});

  global.fetch = async () => {
    throw new TypeError('fetch failed');
  };
  await assert.rejects(() => aufruf.frageGemini('k', FRAGE), {art: 'netz', message: 'fetch failed'});

  global.fetch = (_url, {signal}) => new Promise((_, ablehnen) => {
    signal.addEventListener('abort', () => ablehnen(Object.assign(new Error('aborted'), {name: 'AbortError'})));
  });
  await assert.rejects(() => aufruf.frageGemini('k', {...FRAGE, hoechstensMs: 5}), {art: 'zeit'});
});

test('frageGemini zählt Aufrufe und Tokens je Tag, Funktion und Modell, auch ohne Antwort', async () => {
  antwortet(mitText('ok', {
    usageMetadata: {promptTokenCount: 1200, candidatesTokenCount: 300, thoughtsTokenCount: 40, totalTokenCount: 1540},
  }));
  await aufruf.frageGemini('k', FRAGE);
  antwortet({candidates: [{finishReason: 'MAX_TOKENS', content: {parts: [{text: '{"a'}]}}], usageMetadata: {promptTokenCount: 5}});
  await aufruf.frageGemini('k', {...FRAGE, zweck: 'importFoto', aufgabe: 'import'});
  antwortet({}, {status: 500});
  await assert.rejects(() => aufruf.frageGemini('k', FRAGE));

  const heute = new Date().toLocaleDateString('sv-SE', {timeZone: 'Europe/Berlin'});
  assert.deepEqual(gezaehlt, [
    {titel: {[TEXTMODELL]: {aufrufe: {plus: 1}, eingabe: {plus: 1200}, ausgabe: {plus: 300}, denken: {plus: 40}}}},
    {importFoto: {[IMPORTMODELL]: {aufrufe: {plus: 1}, abgeschnitten: {plus: 1}, eingabe: {plus: 5}}}},
    {titel: {[TEXTMODELL]: {aufrufe: {plus: 1}, ohneAntwort: {plus: 1}}}},
  ].map((zwecke) => ({pfad: `kiVerbrauchTage/${heute}`, daten: {tag: heute, zwecke}, optionen: {merge: true}})));
});

test('frageGemini: scheitert das Zählen, kommt die Antwort trotzdem', async () => {
  antwortet(mitText('ok'));
  zaehlen = async () => {
    throw new Error('Firestore nicht erreichbar');
  };
  assert.equal((await aufruf.frageGemini('k', FRAGE)).text, 'ok');
  assert.match(console.warn.mock.calls[0].arguments[0], /titel nicht gezählt: Firestore nicht erreichbar/);
});

test('frageGemini: hängt das Zählen, kommt die Antwort nach drei Sekunden', async (t) => {
  t.mock.timers.enable({apis: ['setTimeout']});
  antwortet(mitText('ok'));
  let angefangen;
  const begonnen = new Promise((resolve) => (angefangen = resolve));
  zaehlen = () => {
    angefangen();
    return new Promise(() => {});
  };
  const antwort = aufruf.frageGemini('k', FRAGE);
  await begonnen;
  await new Promise((resolve) => setImmediate(resolve));
  t.mock.timers.tick(3000);
  assert.equal((await antwort).text, 'ok');
});

test('frageGemini: ein unbekannter Zweck scheitert vor der Anfrage', async () => {
  antwortet(mitText('ok'));
  await assert.rejects(() => aufruf.frageGemini('k', {...FRAGE, zweck: 'neu'}), /Unbekannter Zweck eines KI-Aufrufs: neu/);
  assert.deepEqual(anfragen, []);
});

test('leseJson: nackt, im Codeblock und nach einem Vorspann', () => {
  for (const text of ['{"a":1}', '```json\n{"a":1}\n```', 'Hier ist das Rezept:\n{"a":1}\nGuten Appetit!']) {
    assert.deepEqual(aufruf.leseJson(text), {a: 1});
  }
  assert.deepEqual(aufruf.leseJson('["x","y"]'), ['x', 'y']);
  assert.throws(() => aufruf.leseJson('Kein Rezept zu sehen'), SyntaxError);
  assert.throws(() => aufruf.leseJson('{"a":1,'), SyntaxError);
  for (const leer of ['', '  ', undefined]) assert.throws(() => aufruf.leseJson(leer), {name: 'GeminiFehler', art: 'leer'});
});

test('fehlerGrund: kurz, mit Status, und nie mit dem Text der Antwort', () => {
  const {GeminiFehler, fehlerGrund, leseJson} = aufruf;
  assert.equal(fehlerGrund(new GeminiFehler('status', 'overloaded', 503)), 'antwortet 503: overloaded');
  assert.equal(fehlerGrund(new GeminiFehler('zeit', 'Zeitüberschreitung')), 'Zeitüberschreitung');
  assert.equal(fehlerGrund(new Error('a\n'.repeat(500))).length, 201);
  let grund;
  try {
    leseJson('Omas Rotkohl steht auf dem Zettel');
  } catch (error) {
    assert.match(error.message, /Omas/); // das täte JSON.parse ohne fehlerGrund ins Protokoll
    grund = fehlerGrund(error);
  }
  assert.equal(grund, 'antwortet ohne lesbares JSON');
});

test('alsHttpsError: Code für die App, deutsche Meldung, Grund in details', () => {
  const {GeminiFehler, alsHttpsError} = aufruf;
  const faelle = [
    [new GeminiFehler('status', 'quota', 429), 'resource-exhausted', /ausgelastet/, 'antwortet 429: quota'],
    [new GeminiFehler('status', 'overloaded', 503), 'unavailable', /nicht geantwortet/, 'antwortet 503: overloaded'],
    [new GeminiFehler('status', 'API key not valid', 400), 'internal', /nicht geantwortet/, 'antwortet 400: API key not valid'],
    [new GeminiFehler('netz', 'fetch failed'), 'unavailable', /nicht geantwortet/, 'fetch failed'],
    [new GeminiFehler('zeit', 'Zeitüberschreitung'), 'deadline-exceeded', /^Zeitüberschreitung/, 'Zeitüberschreitung'],
    [new GeminiFehler('leer', 'Antwort ohne Text'), 'internal', /nicht geantwortet/, 'Antwort ohne Text'],
    [new SyntaxError('Unexpected token'), 'invalid-argument', /unbrauchbar/, 'antwortet ohne lesbares JSON'],
    [new TypeError('x is not a function'), 'internal', /nicht geantwortet/, 'x is not a function'],
  ];
  for (const [error, code, meldung, grund] of faelle) {
    const https = alsHttpsError(error, 'importFoto');
    assert.ok(https instanceof HttpsError, code);
    assert.equal(https.code, code, grund);
    assert.match(https.message, meldung);
    assert.deepEqual(https.details, {grund});
  }
  // Ein Fehler im eigenen Code geht mit Stapel ins Protokoll
  assert.ok(console.error.mock.calls.some(({arguments: [erstes]}) => erstes instanceof TypeError));

  const fertig = new HttpsError('not-found', 'gibt es nicht');
  assert.equal(alsHttpsError(fertig, 'importFoto'), fertig);
});
