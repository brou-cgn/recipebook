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
} = require('./shared/geminiConfig');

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
  const files = (dir) => fs.readdirSync(dir, {withFileTypes: true}).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : files(full);
    return entry.name.endsWith('.js') && !entry.name.endsWith('.test.js') ? [full] : [];
  });
  const offenders = files(__dirname)
      .filter((file) => !file.endsWith(path.join('shared', 'geminiConfig.js')))
      .filter((file) => /['"`]gemini-\d/.test(fs.readFileSync(file, 'utf8')))
      .map((file) => path.relative(__dirname, file));
  assert.deepEqual(offenders, []);
});

// Tech-Check F29: Ab Gemini 3.5 Flash-Lite sind temperature, topK und topP abgekündigt. topK
// beantwortet die API mit 400, künftige Modelle womöglich jeden Wert. Gesucht wird der Schlüssel
// (`temperature:`), Kommentare zählen nicht.
test('keine Sampling-Parameter (temperature, topK, topP) in Gemini-Anfragen', () => {
  const files = (dir) => fs.readdirSync(dir, {withFileTypes: true}).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : files(full);
    return entry.name.endsWith('.js') && !entry.name.endsWith('.test.js') ? [full] : [];
  });
  const ohneKommentare = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const offenders = files(__dirname)
      .filter((file) => /\b(temperature|topK|topP|top_k|top_p)['"]?\s*:/.test(ohneKommentare(fs.readFileSync(file, 'utf8'))))
      .map((file) => path.relative(__dirname, file));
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

// Jede Anfrage setzt die Denkstufe ausdrücklich: Die Voreinstellung ist je Modell anders, und Denk-Tokens
// zählen zu maxOutputTokens. Gezählt werden generationConfig-Blöcke ohne thinkingConfig.
test('jede generationConfig setzt thinkingConfig', () => {
  const files = (dir) => fs.readdirSync(dir, {withFileTypes: true}).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : files(full);
    return entry.name.endsWith('.js') && !entry.name.endsWith('.test.js') ? [full] : [];
  });
  // Der Block bis zur passenden schließenden Klammer (responseSchema enthält eigene Klammern)
  const block = (src, start) => {
    let tiefe = 0;
    for (let i = start; i < src.length; i += 1) {
      if (src[i] === '{') tiefe += 1;
      if (src[i] === '}' && --tiefe === 0) return src.slice(start, i + 1);
    }
    return src.slice(start);
  };
  const offenders = [];
  let bloecke = 0;
  for (const file of files(__dirname)) {
    const src = fs.readFileSync(file, 'utf8');
    for (const treffer of src.matchAll(/generationConfig:\s*\{/g)) {
      bloecke += 1;
      const inhalt = block(src, treffer.index + treffer[0].length - 1);
      if (!/thinkingConfig:/.test(inhalt)) offenders.push(path.relative(__dirname, file));
    }
  }
  assert.ok(bloecke >= 10, `nur ${bloecke} generationConfig-Blöcke gefunden`);
  assert.deepEqual(offenders, []);
});
