// Importe in der Recalc-Mail (Tech-Check F33): Summen je Quelle und Ergebnis, der Umweg übers Bildschirmfoto fällt auf.
// Was ein Import zählt, prüft importProtokoll.test.js, welche Stufe er nennt, importKette.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const bericht = require('./shared/importBericht');
const protokoll = require('./shared/importProtokoll');

const {buildImportSection, ladeImporte} = bericht;
const GESTERN = '2026-12-28';
const TAGE = [
  {tag: '2026-12-22', version: 1, erfolg: {web: {jsonld: 2, text: 1}, ohneLink: {foto: 4}}, fehler: {web: {keinRezept: 1}}},
  {tag: GESTERN, version: 1, erfolg: {web: {jsonld: 3, microdata: 1}, instagram: {instagram: 2}}},
];
const zeilenVon = (tage) => buildImportSection({gestern: GESTERN, tage}).text.trim().split('\n');

test('liest die Tageszähler der letzten 30 Berliner Tage bis gestern', async () => {
  const abfrage = [];
  const kette = new Proxy({}, {get: (_, name) => (...werte) => {
    if (name === 'get') return Promise.resolve({docs: TAGE.map((tag) => ({data: () => tag}))});
    abfrage.push([name, ...werte]);
    return kette;
  }});
  assert.deepEqual(await ladeImporte(kette, Date.parse('2026-12-29T01:00:00Z')), {gestern: GESTERN, tage: TAGE});
  assert.deepEqual(abfrage, [
    ['collection', 'importTage'], ['where', 'tag', '>=', '2026-11-29'], ['where', 'tag', '<=', GESTERN],
    ['orderBy', 'tag'], ['limit', 30],
  ]);
});

test('Summen je Quelle und Ergebnis, häufigste zuerst; JSON-LD und Microdata sind beides Rezeptdaten', () => {
  assert.deepEqual(zeilenVon(TAGE), [
    'Importe (letzte 30 Tage)',
    'Quelle | Ergebnis | gestern | gesamt',
    'Webseite | Rezeptdaten der Seite | 4 | 6',
    'Ohne Link | Foto | 0 | 4',
    'Instagram | Beitrag | 2 | 2',
    'Webseite | Text der Seite | 0 | 1',
    'Webseite | Gescheitert: kein Rezept gefunden | 0 | 1',
  ]);
  assert.match(buildImportSection({gestern: GESTERN, tage: TAGE}).html, /<h3>Importe \(letzte 30 Tage\)<\/h3><table.*>6<\/td>/);
});

test('ging ein Import trotz Rezeptdaten bis zum Bildschirmfoto, steht eine Warnung dabei, sonst nicht', () => {
  const tag = (web) => [{tag: '2026-12-20', erfolg: {web}}];
  assert.match(zeilenVon(tag({bildschirmfotoTrotzDaten: 1})).at(-1), /^⚠️ 1 Import ging bis zum Bildschirmfoto, obwohl/);
  assert.match(zeilenVon(tag({bildschirmfotoTrotzDaten: 3})).at(-1), /^⚠️ 3 Importe gingen bis zum Bildschirmfoto, obwohl/);
  assert.equal(zeilenVon(tag({bildschirmfoto: 5})).at(-1), 'Webseite | Bildschirmfoto | 0 | 5');
});

test('keine Importe, nicht verfügbar, unbekannte Schlüssel aus alten Tagen', () => {
  assert.match(buildImportSection({gestern: GESTERN, tage: []}).text, /Keine Importe\./);
  assert.match(buildImportSection({error: 'Zeit <b>'}).html, /Nicht verfügbar: Zeit &lt;b&gt;\./);
  assert.equal(zeilenVon([{tag: '2026-12-20', erfolg: {frueher: {alt: 2}}}]).at(-1), 'frueher | alt | 0 | 2');
});

test('jede Quelle, Stufe und Ursache des Protokolls hat einen Namen in der Mail', () => {
  for (const liste of ['QUELLEN', 'STUFEN', 'URSACHEN']) {
    assert.deepEqual(Object.keys(bericht[liste]).sort(), [...protokoll[liste]].sort(), liste);
  }
});
