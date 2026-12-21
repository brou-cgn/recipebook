const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {GEMINI_MODEL, antwortendesModell, geminiGenerateContentRequest} = require('./shared/geminiConfig');

test('geminiGenerateContentRequest: Key im Header, nicht in der URL', () => {
  const {url, headers} = geminiGenerateContentRequest('geheimer-key');
  assert.ok(url.endsWith(`/models/${GEMINI_MODEL}:generateContent`));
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

test('antwortendesModell: Name aus modelVersion, sonst der eingestellte', () => {
  assert.equal(antwortendesModell({modelVersion: 'gemini-umgeleitet-001'}), 'gemini-umgeleitet-001');
  assert.equal(antwortendesModell({modelVersion: '  gemini-umgeleitet-001 '}), 'gemini-umgeleitet-001');
  for (const data of [undefined, null, {}, {modelVersion: ''}, {modelVersion: '  '}, {modelVersion: 7},
    {modelVersion: 'x'.repeat(101)}]) {
    assert.equal(antwortendesModell(data), GEMINI_MODEL);
  }
});
