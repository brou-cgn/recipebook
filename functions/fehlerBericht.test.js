// „Fehler auf den Geräten“ in der Recalc-Mail (Tech-Check M29). Was gesammelt wird, prüft fehlerProtokoll.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const {buildGeraeteFehlerSection, ladeGeraeteFehler} = require('./shared/fehlerBericht');

const GESTERN = '2026-12-30';
const TAGE = [
  {tag: '2026-12-22', anzahl: 9, fehler: {absturz: {rezept: 3}, versprechen: {recipes: 6}}},
  {tag: GESTERN, anzahl: 3, fehler: {absturz: {rezept: 2}, zugriff: {recipes: 1}}},
];
const fall = (teil) => ({
  text: 'TypeError: undefined is not an object (evaluating \'a.titel\')', ansicht: 'rezept', geraet: 'iPhone', version: '4.12.0',
  stelle: ['RecipeDetail-DjK3x9_a.js:1:48213'], anzahl: 1, ...teil,
});

test('lädt die Zähler bis gestern und die Fälle von gestern, häufigste zuerst', async () => {
  const abfragen = [];
  const antworten = {fehlerTage: TAGE, fehlerFaelle: [fall(), fall({anzahl: 4})]};
  const db = {collection: (name) => {
    const abfrage = [name];
    abfragen.push(abfrage);
    const kette = new Proxy({}, {get: (_, methode) => (...werte) => {
      if (methode === 'get') return Promise.resolve({docs: antworten[name].map((daten) => ({data: () => daten}))});
      abfrage.push([methode, ...werte]);
      return kette;
    }});
    return kette;
  }};
  const daten = await ladeGeraeteFehler(db, Date.parse('2026-12-31T01:00:00Z'));
  assert.deepEqual([daten.gestern, daten.tage, daten.faelle.map(({anzahl}) => anzahl)], [GESTERN, TAGE, [4, 1]]);
  assert.deepEqual(abfragen[1], ['fehlerFaelle', ['where', 'tag', '==', GESTERN], ['limit', 50]]);
});

test('nennt je Art und Ansicht gestern und gesamt, darunter die Fehler von gestern; im Betreff steht ihre Zahl', () => {
  const abschnitt = buildGeraeteFehlerSection({
    gestern: GESTERN, tage: TAGE,
    faelle: [fall({anzahl: 2}), fall({text: 'recipes: permission-denied', ansicht: 'recipes', version: 'unbekannt', stelle: []})],
  });
  assert.deepEqual(abschnitt.text.trim().split('\n'), [
    'Fehler auf den Geräten (letzte 30 Tage)',
    'Art | Ansicht | gestern | gesamt',
    'Ansicht abgestürzt | Rezept | 2 | 5',
    'Daten nicht lesbar | Kochbuch | 1 | 1',
    'Fehler im Hintergrund | Kochbuch | 0 | 6',
    '',
    'Gestern im Einzelnen',
    '2× TypeError: undefined is not an object (evaluating \'a.titel\')',
    '   Rezept · iPhone · v4.12.0 · RecipeDetail-DjK3x9_a.js:1:48213',
    '1× recipes: permission-denied',
    '   Kochbuch · iPhone · Version unbekannt',
  ]);
  assert.equal(abschnitt.betreff, '⚠️ 3 Gerätefehler');
});

test('eine Meldung ist nicht vertrauenswürdig: In der Mail wird kein HTML daraus', () => {
  const {html} = buildGeraeteFehlerSection({gestern: GESTERN, tage: TAGE, faelle: [fall({text: 'Error: <img src=x onerror=alert(1)>'})]});
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /&lt;img/);
});

test('nur die zehn häufigsten einzeln, und eine erreichte Tagesgrenze fällt auf', () => {
  const {text} = buildGeraeteFehlerSection({
    gestern: GESTERN, tage: [{...TAGE[1], anzahl: 500}], faelle: Array.from({length: 13}, () => fall()),
  });
  assert.equal(text.match(/^1× /gm).length, 10);
  assert.match(text, /die 10 häufigsten, 3 weitere in fehlerFaelle/);
  assert.match(text, /⚠️ Grenze von 500 Meldungen am Tag erreicht, mehr ist nicht gezählt: 30\.12\.2026\./);
});

test('ohne Fehler, ohne Fehler gestern und ohne Daten', () => {
  assert.match(buildGeraeteFehlerSection({gestern: GESTERN, tage: [], faelle: []}).text, /Keine Fehler gemeldet\./);
  const ruhig = buildGeraeteFehlerSection({gestern: GESTERN, tage: [TAGE[0]], faelle: []});
  assert.equal(ruhig.betreff, undefined);
  assert.doesNotMatch(ruhig.text, /im Einzelnen/);
  assert.match(buildGeraeteFehlerSection({error: 'Zeit <b>'}).html, /Nicht verfügbar: Zeit &lt;b&gt;\./);
});
