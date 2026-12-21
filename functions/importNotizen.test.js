// Notizen eines Rezepts (Tech-Check P39): Die KI liest Hinweise als „notizen“ mit aus, rezeptAusAntwort legt sie als
// notes ab, buildRecipeFieldsFromResult schreibt sie als notizen ans Rezept. Mehrere Fotos und Teile führen ihre
// Notizen zusammen. Dieselbe Falltabelle prüft das Gegenstück im Client (src/utils/ocrParser.notizen.test.js).
const test = require('node:test');
const assert = require('node:assert/strict');

const {rezeptAusAntwort} = require('./shared/gemini');
const {buildRecipeFieldsFromResult, notizenFelder} = require('./shared/importCore');
const {mergeUniversalAiResultsServer} = require('./shared/importJobs');
const {mergePhotoAiResultsServer} = require('./shared/importSources');

// Gleiche Tabelle wie in src/utils/ocrParser.notizen.test.js
const FAELLE = [
  [{notes: 'Pfanne vom Herd nehmen.'}, {notizen: 'Pfanne vom Herd nehmen.'}],
  [{notes: '  Für Kinder halb dosieren.\n'}, {notizen: 'Für Kinder halb dosieren.'}],
  [{notes: 'Zeile 1\nZeile 2'}, {notizen: 'Zeile 1\nZeile 2'}],
  [{notizen: 'Aus der API-Form'}, {notizen: 'Aus der API-Form'}],
  [{notes: 'notes gewinnt', notizen: 'notizen'}, {notizen: 'notes gewinnt'}],
  [{notes: ''}, {}],
  [{notes: '   '}, {}],
  [{notes: null}, {}],
  [{notes: 7}, {}],
  [{}, {}],
  [undefined, {}],
];

test('notizenFelder: Text getrimmt als notizen, sonst kein Schlüssel', () => {
  for (const [ergebnis, erwartet] of FAELLE) {
    assert.deepEqual(notizenFelder(ergebnis), erwartet, JSON.stringify(ergebnis));
  }
});

test('buildRecipeFieldsFromResult übernimmt die Notizen, ohne Notizen kein Feld', () => {
  const basis = {title: 'Rührei', ingredients: ['4 Eier'], steps: ['Verquirlen.']};
  assert.equal(buildRecipeFieldsFromResult({...basis, notes: 'Nicht zu heiß.'}).notizen, 'Nicht zu heiß.');
  assert.equal('notizen' in buildRecipeFieldsFromResult({...basis, notes: ''}), false);
  assert.equal('notes' in buildRecipeFieldsFromResult({...basis, notes: 'x'}), false, 'am Rezept nur notizen');
});

test('Von der KI-Antwort bis ins Rezept: notizen → notes → notizen', () => {
  const ergebnis = rezeptAusAntwort({
    titel: 'Carbonara', zutaten: ['200 g Spaghetti'], zubereitung: ['Kochen.'],
    notizen: 'Wichtig: Die Pfanne muss von der Hitze genommen werden.',
  }, '{}', undefined);
  assert.equal(ergebnis.notes, 'Wichtig: Die Pfanne muss von der Hitze genommen werden.');
  assert.equal(buildRecipeFieldsFromResult(ergebnis).notizen, 'Wichtig: Die Pfanne muss von der Hitze genommen werden.');
});

test('Mehrere Fotos oder Teile: Notizen aller Teile, leere übergangen', () => {
  const teile = [
    {title: 'Kuchen', ingredients: ['Mehl'], steps: ['Backen.'], notes: 'Form fetten.'},
    {title: 'Kuchen', ingredients: ['Zucker'], steps: ['Abkühlen.'], notes: ''},
    {title: 'Kuchen', ingredients: ['Eier'], steps: ['Servieren.'], notes: 'Hält drei Tage.'},
  ];
  for (const zusammenfuehren of [mergePhotoAiResultsServer, mergeUniversalAiResultsServer]) {
    const rezept = buildRecipeFieldsFromResult(zusammenfuehren(teile));
    assert.equal(rezept.notizen, 'Form fetten.\n\nHält drei Tage.', zusammenfuehren.name);
  }
});
