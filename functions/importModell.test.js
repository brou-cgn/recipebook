// Welches KI-Modell ein Rezept importiert hat (Tech-Check F29): rezeptAusAntwort gibt angefragtes und
// antwortendes Modell mit, die Zusammenführung mehrerer Teile behält es, buildRecipeFieldsFromResult schreibt
// es als importModell/importModellAntwort ans Rezept. Der Gleichlauf mit dem Client steht in
// src/utils/ocrParser.importModell.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');

const {GEMINI_IMPORT_MODEL} = require('./shared/geminiConfig');
const {rezeptAusAntwort, transcribeVideoWithGemini} = require('./shared/gemini');
const {buildRecipeFieldsFromResult} = require('./shared/importCore');
const {mergeUniversalAiResultsServer} = require('./shared/importJobs');
const {mergePhotoAiResultsServer} = require('./shared/importSources');

const KI = {modell: GEMINI_IMPORT_MODEL, modellAntwort: 'gemini-umgeleitet-001'};

test('rezeptAusAntwort: angefragtes und antwortendes Modell, ohne Angabe null', () => {
  const mit = rezeptAusAntwort({titel: 'Rührei'}, '{}', undefined, KI);
  assert.equal(mit.modell, GEMINI_IMPORT_MODEL);
  assert.equal(mit.modellAntwort, 'gemini-umgeleitet-001');
  const ohne = rezeptAusAntwort({titel: 'Rührei'}, '{}', undefined);
  assert.equal(ohne.modell, null);
  assert.equal(ohne.modellAntwort, null);
});

test('buildRecipeFieldsFromResult: importModell und importModellAntwort, ohne KI keine Schlüssel', () => {
  const basis = {title: 'Rührei', ingredients: ['4 Eier'], steps: ['Verquirlen.']};
  const mit = buildRecipeFieldsFromResult({...basis, ...KI});
  assert.equal(mit.importModell, GEMINI_IMPORT_MODEL);
  assert.equal(mit.importModellAntwort, 'gemini-umgeleitet-001');
  assert.equal('modell' in mit, false, 'am Rezept nur mit Präfix: modell allein wäre mehrdeutig');

  // JSON-LD und Rezeptseiten ohne KI; Antwort ohne modelVersion
  for (const ohne of [basis, {...basis, modell: null, modellAntwort: null}, {...basis, modell: '  '},
    {...basis, modell: 7}, {...basis, modell: 'x'.repeat(101)}]) {
    const felder = buildRecipeFieldsFromResult(ohne);
    assert.equal('importModell' in felder, false, JSON.stringify(ohne.modell));
    assert.equal('importModellAntwort' in felder, false);
  }
  const nurAngefragt = buildRecipeFieldsFromResult({...basis, modell: GEMINI_IMPORT_MODEL, modellAntwort: null});
  assert.equal(nurAngefragt.importModell, GEMINI_IMPORT_MODEL);
  assert.equal('importModellAntwort' in nurAngefragt, false);
});

test('Zusammenführung: Modell des ersten Teils, der die KI gefragt hat', () => {
  const ohneKi = {title: 'Rührei', ingredients: ['4 Eier'], steps: ['Verquirlen.']};
  const mitKi = {title: 'Rührei', ingredients: ['Salz'], steps: ['Braten.'], ...KI};
  for (const zusammenfuehren of [mergeUniversalAiResultsServer, mergePhotoAiResultsServer]) {
    const gemischt = zusammenfuehren([ohneKi, {error: 'x'}, mitKi]);
    assert.equal(gemischt.modell, GEMINI_IMPORT_MODEL);
    assert.equal(gemischt.modellAntwort, 'gemini-umgeleitet-001');
    const nurOhne = zusammenfuehren([ohneKi]);
    assert.equal(nurOhne.modell, null);
  }
});

test('Video-Transkription fragt das Importmodell mit Denkstufe LOW', async () => {
  const vorher = global.fetch;
  const aufrufe = [];
  global.fetch = async (url, init) => {
    aufrufe.push({url, body: JSON.parse(init.body)});
    return {ok: true, json: async () => ({candidates: [{content: {parts: [{text: '200 g Mehl'}]}}]})};
  };
  try {
    const text = await transcribeVideoWithGemini(Buffer.from('video'), 'de', 'k');
    assert.equal(text, '200 g Mehl');
  } finally {
    global.fetch = vorher;
  }
  assert.equal(aufrufe.length, 1);
  assert.ok(aufrufe[0].url.endsWith(`/models/${GEMINI_IMPORT_MODEL}:generateContent`));
  assert.deepEqual(aufrufe[0].body.generationConfig.thinkingConfig, {thinkingLevel: 'LOW'});
});
