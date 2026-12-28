// Verbrauch der KI in der Recalc-Mail (Tech-Check F30): Zeitraum, Summen je Funktion und Modell, Auffälliges.
// Was ein Aufruf zählt, prüft geminiAufruf.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const {KI_ZWECKE, buildKiVerbrauchSection, ladeKiVerbrauch} = require('./shared/kiVerbrauch');

const TAGE = [
  {tag: '2026-12-26', zwecke: {
    importFoto: {'modell-a': {aufrufe: 2, eingabe: 9000, ausgabe: 1500, denken: 700, abgeschnitten: 1}},
    titel: {'modell-b': {aufrufe: 1, eingabe: 200, ausgabe: 50}},
  }},
  {tag: '2026-12-27', zwecke: {
    importFoto: {'modell-a': {aufrufe: 3, eingabe: 11000, ausgabe: 1800, denken: 300}, 'modell-neu': {aufrufe: 1, eingabe: 10}},
    titel: {'modell-b': {aufrufe: 4, eingabe: 800, ausgabe: 210, ohneAntwort: 1}},
  }},
];

test('ladeKiVerbrauch: 30 Berliner Tage bis gestern', async () => {
  const abfrage = [];
  const kette = new Proxy({}, {get: (_, name) => (...werte) => {
    if (name === 'get') return Promise.resolve({docs: TAGE.map((tag) => ({data: () => tag}))});
    abfrage.push([name, ...werte]);
    return kette;
  }});
  // 23:30 UTC ist in Berlin schon der 28.12.
  const {gestern, tage} = await ladeKiVerbrauch(kette, Date.parse('2026-12-27T23:30:00Z'));
  assert.equal(gestern, '2026-12-27');
  assert.deepEqual(tage, TAGE);
  assert.deepEqual(abfrage, [
    ['collection', 'kiVerbrauchTage'], ['where', 'tag', '>=', '2026-11-28'], ['where', 'tag', '<=', '2026-12-27'],
    ['orderBy', 'tag'], ['limit', 30],
  ]);
});

test('Abschnitt der Mail: Summen je Funktion und Modell, größter Verbrauch zuerst, Denken zählt zur Ausgabe', () => {
  const {text, html} = buildKiVerbrauchSection({gestern: '2026-12-27', tage: TAGE});
  const zeilen = text.trim().split('\n');
  assert.deepEqual(zeilen.slice(0, 5), [
    'KI-Verbrauch in Tokens (letzte 30 Tage)',
    'Funktion | Modell | Aufrufe gestern | Aufrufe | Eingabe | Ausgabe | davon Denken',
    'Import: Fotos | modell-a | 3 | 5 | 20.000 | 4.300 | 1.000',
    'Übersetzung: Titel | modell-b | 4 | 5 | 1.000 | 260 | 0',
    'Import: Fotos | modell-neu | 1 | 1 | 10 | 0 | 0',
  ]);
  assert.deepEqual(zeilen.slice(5, 7), [
    '⚠️ Import: Fotos: 1 von 5 abgeschnitten (maxOutputTokens erreicht)',
    '⚠️ Übersetzung: Titel: 1 von 5 ohne Antwort',
  ]);
  assert.match(html, /<h3>KI-Verbrauch in Tokens \(letzte 30 Tage\)<\/h3>/);
  assert.match(html, />20\.000<\/td>/);
});

test('Abschnitt der Mail: noch nichts gezählt, nicht verfügbar, unbekannter Zweck', () => {
  assert.match(buildKiVerbrauchSection({gestern: '2026-12-27', tage: []}).text, /Noch keine Aufrufe gezählt\./);
  assert.match(buildKiVerbrauchSection({error: 'Zeit <b>'}).html, /Nicht verfügbar: Zeit &lt;b&gt;\./);
  // Ein Zweck, den es im Code nicht mehr gibt, steht bis zur Löschfrist noch in alten Tagen
  const alt = buildKiVerbrauchSection({gestern: '2026-12-27', tage: [{tag: '2026-12-20', zwecke: {frueher: {m: {aufrufe: 2}}}}]});
  assert.match(alt.text, /frueher \| m \| 0 \| 2 \|/);
});

test('jeder Zweck hat einen eigenen Namen in der Mail', () => {
  const namen = Object.values(KI_ZWECKE);
  assert.equal(new Set(namen).size, namen.length);
});
