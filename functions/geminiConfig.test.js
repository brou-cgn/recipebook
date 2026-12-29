const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  GEMINI_MODELLE,
  GEMINI_MODEL,
  GEMINI_IMPORT_MODEL,
  antwortendesModell,
  denkEinstellung,
  geminiGenerateContentRequest,
  modellFuer,
  preisAm,
} = require('./shared/geminiConfig');
const {KI_ZWECKE} = require('./shared/kiVerbrauch');

/** Der Code der Functions ohne Tests: [Pfad ab functions/, Inhalt] */
const codeDateien = (dir = __dirname) => fs.readdirSync(dir, {withFileTypes: true}).flatMap((entry) => {
  const full = path.join(dir, entry.name);
  if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : codeDateien(full);
  const code = entry.name.endsWith('.js') && !entry.name.endsWith('.test.js');
  return code ? [[path.relative(__dirname, full), fs.readFileSync(full, 'utf8')]] : [];
});
const ohneKommentare = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

test('geminiGenerateContentRequest: Key im Header, nicht in der URL', () => {
  const {url, headers, modell} = geminiGenerateContentRequest('geheimer-key');
  assert.ok(url.endsWith(`/models/${GEMINI_MODEL}:generateContent`));
  assert.equal(modell, GEMINI_MODEL);
  assert.ok(!url.includes('geheimer-key'));
  assert.equal(headers['x-goog-api-key'], 'geheimer-key');
  assert.equal(headers['Content-Type'], 'application/json');
});

// Tech-Check F16: das Modell steht nur in shared/geminiConfig.js.
test('kein Gemini-Modellname außerhalb von shared/geminiConfig.js', () => {
  const offenders = codeDateien()
      .filter(([datei, src]) => datei !== path.join('shared', 'geminiConfig.js') && /['"`]gemini-\d/.test(src))
      .map(([datei]) => datei);
  assert.deepEqual(offenders, []);
});

// Tech-Check F29: Ab Gemini 3.5 Flash-Lite sind temperature, topK und topP abgekündigt. topK
// beantwortet die API mit 400, künftige Modelle womöglich jeden Wert. Gesucht wird der Schlüssel
// (`temperature:`), Kommentare zählen nicht.
test('keine Sampling-Parameter (temperature, topK, topP) in Gemini-Anfragen', () => {
  const offenders = codeDateien()
      .filter(([, src]) => /\b(temperature|topK|topP|top_k|top_p)['"]?\s*:/.test(ohneKommentare(src)))
      .map(([datei]) => datei);
  assert.deepEqual(offenders, []);
});

// Tech-Check F29: Das angefragte Modell speichert der Aufrufer als modell, das antwortende als
// modellAntwort. Nennt die Antwort keins, bleibt modellAntwort leer, statt das angefragte zu raten.
test('antwortendesModell: Name aus modelVersion, sonst null', () => {
  assert.equal(antwortendesModell({modelVersion: 'gemini-umgeleitet-001'}), 'gemini-umgeleitet-001');
  assert.equal(antwortendesModell({modelVersion: '  gemini-umgeleitet-001 '}), 'gemini-umgeleitet-001');
  for (const data of [undefined, null, {}, {modelVersion: ''}, {modelVersion: '  '}, {modelVersion: 7},
    {modelVersion: 'x'.repeat(101)}]) {
    assert.equal(antwortendesModell(data), null);
  }
});

// Tech-Check F29: Rezeptimport und Textaufgaben haben je ein eigenes Modell (Vergleich vom 21.12.2026).
test('modellFuer: Import- und Textmodell, Text ist die Voreinstellung', () => {
  assert.equal(modellFuer('import').name, GEMINI_IMPORT_MODEL);
  assert.equal(modellFuer('text').name, GEMINI_MODEL);
  assert.equal(modellFuer().name, GEMINI_MODEL);
  assert.throws(() => modellFuer('bild'), /Unbekannte KI-Aufgabe/);
  const {url, modell} = geminiGenerateContentRequest('k', 'import');
  assert.ok(url.endsWith(`/models/${GEMINI_IMPORT_MODEL}:generateContent`));
  assert.equal(modell, GEMINI_IMPORT_MODEL);
});

test('denkEinstellung: Denkstufe des Modells der Aufgabe', () => {
  assert.deepEqual(denkEinstellung('import'), {thinkingLevel: GEMINI_MODELLE.import.denkstufe});
  assert.deepEqual(denkEinstellung(), {thinkingLevel: GEMINI_MODELLE.text.denkstufe});
});

// Jedes Modell braucht, was die Recalc-Mail anzeigt (shared/modellHinweis.js): Abschaltdatum (oder null
// für nicht angekündigt) und Prüfdatum als JJJJ-MM-TT, eine gültige Denkstufe und einen Zweck.
test('GEMINI_MODELLE: Abschaltdatum, Prüfdatum, Denkstufe und Zweck je Modell', () => {
  const datum = /^\d{4}-\d{2}-\d{2}$/;
  for (const [aufgabe, modell] of Object.entries(GEMINI_MODELLE)) {
    assert.match(modell.name, /^gemini-/, aufgabe);
    assert.ok(['MINIMAL', 'LOW', 'MEDIUM', 'HIGH'].includes(modell.denkstufe), aufgabe);
    assert.ok(modell.abschaltung === null || datum.test(modell.abschaltung), aufgabe);
    assert.match(modell.geprueftAm, datum, aufgabe);
    assert.ok(modell.zweck, aufgabe);
  }
});

// Die Vorschau von „Ablaufprofile nachtragen“ rechnet damit (Tracker docs/vorhaben/abendplaner.md, Paket I): Wechselt das Modell für den
// Import, wechseln auch seine Preise.
test('preisAm: der Preis, der an diesem Tag gilt', () => {
  const [heute, spaeter] = GEMINI_MODELLE.import.preise;
  assert.equal(preisAm('2026-12-29', 'import'), heute);
  assert.equal(preisAm('2026-12-31', 'import'), heute);
  assert.equal(preisAm(spaeter.ab, 'import'), spaeter);
  assert.equal(preisAm('2031-01-01', 'import'), GEMINI_MODELLE.import.preise.at(-1));
  for (const {ab, eingabe, ausgabe} of GEMINI_MODELLE.import.preise) {
    assert.match(ab, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(eingabe > 0 && ausgabe > eingabe);
  }
  assert.equal(preisAm('2026-12-29', 'text'), undefined);
});

// Tech-Check F16, F30: Ein Aufruf an frageGemini vorbei setzt keine Denkstufe (die Voreinstellung ist je Modell
// anders), kennt weder Zeitlimit noch die deutschen Meldungen, und sein Verbrauch fehlt in der Recalc-Mail.
test('nur shared/geminiAufruf.js fragt Gemini', () => {
  const erlaubt = ['geminiAufruf.js', 'geminiConfig.js'].map((datei) => path.join('shared', datei));
  const offenders = codeDateien()
      .filter(([datei, src]) => !erlaubt.includes(datei) &&
        /generativelanguage\.googleapis|geminiGenerateContentRequest|generationConfig|@google\/genai/.test(ohneKommentare(src)))
      .map(([datei]) => datei);
  assert.deepEqual(offenders, []);
});

test('jeder Zweck in KI_ZWECKE wird benutzt, und jeder benutzte steht dort', () => {
  const quelle = path.join('shared', 'kiVerbrauch.js');
  const code = codeDateien().filter(([datei]) => datei !== quelle && datei !== path.join('shared', 'geminiConfig.js'))
      .map(([, src]) => src).join('\n');
  const benutzt = [...code.matchAll(/\bzweck: '(\w+)'/g)].map((treffer) => treffer[1]);
  assert.deepEqual(benutzt.filter((zweck) => !KI_ZWECKE[zweck]), []);
  assert.deepEqual(Object.keys(KI_ZWECKE).filter((zweck) => !code.includes(`'${zweck}'`)), []);
});
