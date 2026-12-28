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

/** transcribeVideoWithGemini mit vorgegebener Antwort der KI; gibt Ergebnis und gestellte Anfragen zurück. */
async function transkribiere(antwort, {language = 'de', mimeType} = {}) {
  const vorher = global.fetch;
  const aufrufe = [];
  global.fetch = async (url, init) => {
    aufrufe.push({url, body: JSON.parse(init.body)});
    const text = typeof antwort === 'string' ? antwort : JSON.stringify(antwort);
    return {ok: true, json: async () => ({candidates: [{content: {parts: [{text}]}}]})};
  };
  try {
    return {text: await transcribeVideoWithGemini(Buffer.from('video'), language, 'k', mimeType), aufrufe};
  } finally {
    global.fetch = vorher;
  }
}

test('Video-Transkription fragt das Importmodell mit Denkstufe LOW', async () => {
  const {aufrufe} = await transkribiere({spricht: false, gesprochen: '', textImBild: false, eingeblendet: ''});
  assert.equal(aufrufe.length, 1);
  assert.ok(aufrufe[0].url.endsWith(`/models/${GEMINI_IMPORT_MODEL}:generateContent`));
  assert.deepEqual(aufrufe[0].body.generationConfig.thinkingConfig, {thinkingLevel: 'LOW'});
});

test('Video-Transkription liest Gesprochenes und eingeblendeten Text, je mit Überschrift (Tech-Check F32)', async () => {
  const antwort = {spricht: true, gesprochen: 'Mehl und Zucker dazu.', textImBild: true, eingeblendet: '250 g Mehl\n80 g Zucker'};
  const de = await transkribiere(antwort);
  assert.equal(de.text, 'Gesprochener Inhalt (Audiotranskription):\nMehl und Zucker dazu.\n\n' +
    'Eingeblendeter Text im Video:\n250 g Mehl\n80 g Zucker');
  const {responseSchema, responseMimeType} = de.aufrufe[0].body.generationConfig;
  assert.equal(responseMimeType, 'application/json');
  assert.deepEqual(responseSchema.propertyOrdering, ['spricht', 'gesprochen', 'textImBild', 'eingeblendet']);
  assert.match(de.aufrufe[0].body.contents[0].parts[0].text, /eingeblendete Text mit Rezeptinformationen/);

  const en = await transkribiere(antwort, {language: 'en'});
  assert.equal(en.text, 'Spoken Content (Audio Transcription):\nMehl und Zucker dazu.\n\n' +
    'On-Screen Text in the Video:\n250 g Mehl\n80 g Zucker');
});

test('Video-Transkription: ohne Sprache und Text nichts, auch wenn die KI trotzdem etwas schreibt (F32)', async () => {
  const ohne = {spricht: false, gesprochen: 'Heute backen wir.', textImBild: false, eingeblendet: '500 g Mehl'};
  assert.equal((await transkribiere(ohne)).text, null);
  assert.equal((await transkribiere({...ohne, spricht: true, gesprochen: '  '})).text, null);
  assert.equal((await transkribiere({...ohne, textImBild: true})).text, 'Eingeblendeter Text im Video:\n500 g Mehl');
  assert.equal((await transkribiere('abgeschnitten {"spricht": tr')).text, null);
});

test('Reine Tonspur: gefragt ist nur das Gesprochene, und die Anweisung nennt keine Rezepte (F32)', async () => {
  for (const language of ['de', 'en']) {
    const {text, aufrufe} = await transkribiere({spricht: true, gesprochen: 'Eier trennen.'}, {language, mimeType: 'audio/mp4'});
    assert.match(text, /:\nEier trennen\.$/);
    const {contents: [{parts: [frage, datei]}], generationConfig} = aufrufe[0].body;
    assert.equal(datei.inline_data.mime_type, 'audio/mp4');
    assert.deepEqual(Object.keys(generationConfig.responseSchema.properties), ['spricht', 'gesprochen']);
    assert.doesNotMatch(frage.text, /rezept|recipe|zutat|ingredient/i);
  }
});
