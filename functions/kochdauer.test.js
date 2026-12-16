// Kochdauer bei Importen (shared/kochdauer.js): Vorbereitung + Garen in Minuten, ohne Ruhezeit, aufgerundet; ohne
// Zeit fehlt das Feld. Deckt den Helfer, die Regel in allen Gemini-Aufrufen und die Übernahme ins Rezept ab. Der
// Gleichlauf mit dem Client steht in src/utils/kochdauer.test.js, die API in index.shortcutAuth.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const {purgeFunctionsCache, isFirebaseAdminRequest, firebaseAdminModule} = require('./testSupport');
const {minutenAus, kochdauerAus, kochdauerAufrunden, ZEITEN_REGEL} = require('./shared/kochdauer');

test('minutenAus versteht Zahlen, Text, ISO-Dauern und Spannen, ohne aufzurunden', () => {
  const faelle = [
    [30, 30], ['30', 30], ['30 min', 30], ['37 Minuten', 37], ['1 Std. 30 Min.', 90], ['1 h 30 min', 90],
    ['PT1H30M', 90], ['PT20M', 20], ['30-40 Minuten', 30], ['30 – 40 Min.', 30], ['10 bis 12 Minuten', 10],
    ['1-2 Std.', 60], ['1,5 Std.', 90], ['1.5 hours', 90], ['½ Std.', 30], ['ca. 1:30 h', 90],
  ];
  for (const [wert, minuten] of faelle) assert.equal(minutenAus(wert), minuten, JSON.stringify(wert));
});

test('minutenAus: ohne Zeit null', () => {
  for (const wert of [null, undefined, '', 0, '0', 'PT0M', 'keine Angabe', -5, true]) {
    assert.equal(minutenAus(wert), null, JSON.stringify(wert));
  }
});

test('kochdauerAus: beide Zeiten addieren, nur eine nehmen, keine: null', () => {
  assert.equal(kochdauerAus('15 min', '25 min'), 40);
  assert.equal(kochdauerAus('PT15M', null), 15);
  assert.equal(kochdauerAus('', 'PT30M'), 30);
  assert.equal(kochdauerAus(null, undefined), null);
  assert.equal(kochdauerAus('', ''), null);
});

test('kochdauerAus rundet immer auf: 5er bis 45, 15er bis 120, 30er bis 300, darüber 60er', () => {
  const grenzen = [[41, 45], [45, 45], [46, 60], [80, 90], [120, 120], [121, 150], [220, 240], [300, 300],
    [301, 360], [390, 420]];
  for (const [minuten, erwartet] of grenzen) {
    assert.equal(kochdauerAus(minuten, null), erwartet, `${minuten}`);
    assert.equal(kochdauerAufrunden(minuten), erwartet, `${minuten}`);
  }
  // Die Summe wird gerundet, nicht die Teile: 12 + 31 = 43 → 45
  assert.equal(kochdauerAus(12, 31), 45);
});

test('buildRecipeFieldsFromResult: kochdauer aus Vorbereitung und Garen, ohne Zeit kein Schlüssel', () => {
  const {buildRecipeFieldsFromResult} = require('./shared/importCore');
  const basis = {title: 'Gulasch', ingredients: ['1 kg Rind'], steps: ['Schmoren.']};
  assert.equal(buildRecipeFieldsFromResult({...basis, prepTime: 20, cookTime: 90}).kochdauer, 120);
  assert.equal(buildRecipeFieldsFromResult({...basis, prepTime: '', cookTime: 37}).kochdauer, 40);
  assert.equal(buildRecipeFieldsFromResult({...basis, prepTime: 10, cookTime: ''}).kochdauer, 10);
  const ohne = buildRecipeFieldsFromResult({...basis, prepTime: '', cookTime: ''});
  assert.equal('kochdauer' in ohne, false);
  // Nie undefined: Firestore lehnt das Update sonst ab
  assert.deepEqual(Object.entries(ohne).filter(([, wert]) => wert === undefined), []);
});

/**
 * Lädt shared/gemini.js und shared/importJobs.js mit Firestore-Fake (Prompt aus settings/app) und fängt die Anfragen
 * an Gemini ab.
 * @return {{gemini: Object, importJobs: Object, anfragen: Object[], wiederherstellen: Function}}
 */
function ladeGemini() {
  purgeFunctionsCache();
  const echtesLaden = Module._load;
  const db = {
    collection: () => ({doc: () => ({
      get: async () => ({exists: true, data: () => ({
        // Mit den Stichworten, die getRecipeExtractionPrompt als aktuell erkennt, und dem Beispiel aus dem Prompt
        aiRecipePrompt: 'Prompt {{CUISINE_TYPES}} {{MEAL_CATEGORIES}} imperiale ergänze KEINE zusätzlichen ' +
          'Arbeitsschritte sachlichen Du-Ton "zubereitungszeit": 30',
        cuisineTypes: ['Deutsche Küche'],
        mealCategories: ['Desserts'],
      })}),
    })}),
  };
  const firestore = () => db;
  firestore.FieldValue = {};
  firestore.Timestamp = {};
  Module._load = function(request, parent, ...rest) {
    if (isFirebaseAdminRequest(request, parent)) {
      return firebaseAdminModule(request, {firestore, storage: () => ({}), messaging: () => ({}), apps: []});
    }
    return echtesLaden.call(this, request, parent, ...rest);
  };
  let gemini;
  let importJobs;
  try {
    gemini = require('./shared/gemini');
    importJobs = require('./shared/importJobs');
  } finally {
    Module._load = echtesLaden;
  }
  const anfragen = [];
  const echtesFetch = global.fetch;
  global.fetch = async (_url, options) => {
    anfragen.push(JSON.parse(options.body));
    const antwort = {titel: 'Kuchen', zubereitungszeit: 20, kochzeit: 35, zutaten: ['200 g Mehl'], zubereitung: ['Backen.']};
    return {ok: true, json: async () => ({candidates: [{content: {parts: [{text: JSON.stringify(antwort)}]}}]})};
  };
  return {
    gemini,
    importJobs,
    anfragen,
    wiederherstellen: () => {
      global.fetch = echtesFetch;
      purgeFunctionsCache();
    },
  };
}

test('Gemini-Aufrufe (Bild, Text, mehrere Bilder) hängen die Regel zu Zeiten an, nach den Überschriften', async () => {
  const {gemini, importJobs, anfragen, wiederherstellen} = ladeGemini();
  const {UEBERSCHRIFTEN_REGEL} = require('./shared/rezeptUeberschriften');
  try {
    const bild = await gemini.callGeminiAPI('AAAA', 'image/jpeg', 'de', 'key');
    await gemini.callGeminiTextAPI('<p>Rezept</p>', 'de', 'key');
    await importJobs.callGeminiMultiImageAPI([{mimeType: 'image/jpeg', base64Data: 'AAAA'}, {mimeType: 'image/jpeg', base64Data: 'BBBB'}], 'de', 'key');
    assert.equal(anfragen.length, 3);
    for (const anfrage of anfragen) {
      const text = anfrage.contents[0].parts[0].text;
      assert.ok(text.includes(ZEITEN_REGEL.trim()));
      // Hinter dem Prompt aus den Einstellungen und seinem Beispiel, damit die Regel ihm vorgeht
      assert.ok(text.indexOf(ZEITEN_REGEL.trim()) > text.indexOf('"zubereitungszeit": 30'));
      assert.ok(text.indexOf(ZEITEN_REGEL.trim()) > text.indexOf(UEBERSCHRIFTEN_REGEL.trim()));
    }
    // Beide Zeiten kommen getrennt an; erst die Übernahme ins Rezept addiert sie
    assert.equal(bild.prepTime, 20);
    assert.equal(bild.cookTime, 35);
  } finally {
    wiederherstellen();
  }
});

test('ZEITEN_REGEL nennt die vereinbarten Fälle', () => {
  for (const teil of [
    'Ruhe-, Kühl-, Geh- und Marinierzeit zählt in keinem der beiden Felder',
    'Kochzeit ausdrücklich, übernimm sie und benutze eine Gesamtzeit nicht',
    'ziehe von der Gesamtzeit zuerst alle Ruhe-, Kühl-, Geh- und Marinierzeiten ab',
    'dieser Rest minus die Zubereitungszeit, wenn das größer als 0 ist, sonst null',
    'kommt der Rest ganz in "zubereitungszeit" und "kochzeit" ist null',
    'was gleichzeitig läuft, zählt nur einmal',
    '"zubereitungszeit" schätzt du dann in 5er-Schritten',
    'Steht nirgends eine Zeit, sind "zubereitungszeit" und "kochzeit" null',
    'Diese Regel geht dem Beispiel oben vor',
  ]) {
    assert.ok(ZEITEN_REGEL.includes(teil), teil);
  }
});
