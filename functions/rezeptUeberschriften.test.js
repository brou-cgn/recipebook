// Zwischenüberschriften bei Importen: Schreibweise „### Teig“ unterwegs, {type: 'heading', text} im Rezept
// (shared/rezeptUeberschriften.js). Deckt den gemeinsamen Helfer, die Regel in den Gemini-Aufrufen, die Übernahme
// ins Rezept, das Zusammenführen mehrerer Fotos und den Web-Import (JSON-LD, Zutatengruppen aus dem HTML) ab.
const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const {purgeFunctionsCache, isFirebaseAdminRequest} = require('./testSupport');
const {
  mitUeberschriften, istUeberschrift, anzahlOhneUeberschriften, UEBERSCHRIFTEN_REGEL,
} = require('./shared/rezeptUeberschriften');

test('mitUeberschriften: ohne Überschrift bleiben es Texte', () => {
  assert.deepEqual(mitUeberschriften([' 200 g Mehl ', '', '2 Eier'], 'ingredient'), ['200 g Mehl', '2 Eier']);
  assert.deepEqual(mitUeberschriften(undefined, 'step'), []);
});

test('mitUeberschriften: „### Teig“ wird zur Überschrift, alle Einträge werden Objekte', () => {
  assert.deepEqual(mitUeberschriften(['### Für den Teig', '200 g Mehl', '## Füllung:', '100 g Quark'], 'ingredient'), [
    {type: 'heading', text: 'Für den Teig'},
    {type: 'ingredient', text: '200 g Mehl'},
    {type: 'heading', text: 'Füllung'},
    {type: 'ingredient', text: '100 g Quark'},
  ]);
  assert.deepEqual(mitUeberschriften(['### Teig', 'Mehl und Eier verkneten.'], 'step'), [
    {type: 'heading', text: 'Teig'},
    {type: 'step', text: 'Mehl und Eier verkneten.'},
  ]);
});

test('mitUeberschriften: Zutatenzeile mit Doppelpunkt ist eine Überschrift, ein Schritt nicht', () => {
  assert.deepEqual(mitUeberschriften(['Für den Teig:', '200 g Mehl'], 'ingredient')[0],
      {type: 'heading', text: 'Für den Teig'});
  // Mengen sind nie eine Überschrift
  assert.equal(istUeberschrift('2 Esslöffel:', 'ingredient'), false);
  // Schritte nur mit Rauten: ein Schritt darf mit Doppelpunkt enden
  assert.deepEqual(mitUeberschriften(['Vorbereiten:', 'Ofen vorheizen.'], 'step'), ['Vorbereiten:', 'Ofen vorheizen.']);
  // Eine einzelne Raute bleibt Text
  assert.equal(istUeberschrift('# 1 Ofen vorheizen', 'step'), false);
});

test('mitUeberschriften: übernimmt Objekte, verwirft leere und allgemeine Abschnittsnamen', () => {
  assert.deepEqual(mitUeberschriften([
    {type: 'heading', text: ' Sauce '},
    {type: 'ingredient', text: '1 Zwiebel'},
    {text: '2 Tomaten'},
    {type: 'heading', text: ''},
    {foo: 'bar'},
    null,
    '### Zutaten für 4 Personen',
    'Zutaten:',
  ], 'ingredient'), [
    {type: 'heading', text: 'Sauce'},
    {type: 'ingredient', text: '1 Zwiebel'},
    {type: 'ingredient', text: '2 Tomaten'},
  ]);
});

test('anzahlOhneUeberschriften zählt Überschriften nicht mit', () => {
  assert.equal(anzahlOhneUeberschriften(['### Teig', 'Kneten.', {type: 'heading', text: 'Guss'}, {type: 'step', text: 'Gießen.'}], 'step'), 2);
  assert.equal(anzahlOhneUeberschriften(null), 0);
});

test('buildRecipeFieldsFromResult macht aus „###“-Einträgen Überschriften', () => {
  const {buildRecipeFieldsFromResult} = require('./shared/importCore');
  const fields = buildRecipeFieldsFromResult({
    title: 'Käsekuchen',
    ingredients: ['### Für den Boden', '200 g Mehl', '### Für die Füllung', '500 g Quark'],
    steps: ['Boden backen.', 'Füllung verteilen.'],
  });
  assert.deepEqual(fields.ingredients, [
    {type: 'heading', text: 'Für den Boden'},
    {type: 'ingredient', text: '200 g Mehl'},
    {type: 'heading', text: 'Für die Füllung'},
    {type: 'ingredient', text: '500 g Quark'},
  ]);
  // Ohne Überschrift bleibt die bisherige Form (Texte)
  assert.deepEqual(fields.steps, ['Boden backen.', 'Füllung verteilen.']);
});

test('mergePhotoAiResultsServer: Überschriften nur bei gleichem Wortlaut doppelt', () => {
  const {mergePhotoAiResultsServer} = require('./shared/importSources');
  const merged = mergePhotoAiResultsServer([
    {title: 'Kuchen', ingredients: ['### Teig', '200 g Mehl'], steps: ['### Teig', 'Kneten.']},
    {ingredients: ['### Guss', '### Teig', '200 g Mehl', '100 g Puderzucker'], steps: ['### Guss', 'Glasieren.']},
  ]);
  assert.deepEqual(merged.ingredients, ['### Teig', '200 g Mehl', '### Guss', '100 g Puderzucker']);
  assert.deepEqual(merged.steps, ['### Teig', 'Kneten.', '### Guss', 'Glasieren.']);
});

test('looksLikeIncompleteRecipe zählt Überschriften nicht als Schritte', () => {
  const {looksLikeIncompleteRecipe} = require('./shared/htmlExtraction');
  const result = {ingredients: ['Mehl'], steps: ['### Teig', 'Kneten.', '### Guss', 'Gießen.', 'Backen.']};
  assert.equal(looksLikeIncompleteRecipe(result, 'kurz'), true);
});

test('jsonLdCandidateToText: Abschnitte aus HowToSection und Zutatengruppen stehen als „###“ im Text', () => {
  const {jsonLdCandidateToText} = require('./shared/htmlExtraction');
  const text = jsonLdCandidateToText({
    name: 'Zwetschgenkuchen',
    recipeIngredient: ['300 g Mehl', '1 Ei', '1 kg Zwetschgen'],
    recipeInstructions: [
      {'@type': 'HowToSection', 'name': 'Für den Teig', 'itemListElement': [{'@type': 'HowToStep', 'text': 'Kneten.'}]},
      {'@type': 'HowToSection', 'name': 'Anleitung', 'itemListElement': [{'@type': 'HowToStep', 'text': 'Backen.'}]},
    ],
  }, ['Teig', null, 'Belag']);
  assert.match(text, /Zutaten:\n### Teig\n- 300 g Mehl\n- 1 Ei\n### Belag\n- 1 kg Zwetschgen\n/);
  assert.match(text, /Zubereitung:\n### Für den Teig\n- Kneten\.\n- Backen\.\n/);
  // Ohne Gruppen wie bisher
  assert.doesNotMatch(jsonLdCandidateToText({recipeIngredient: ['1 Ei']}), /###/);
});

const KANDIDAT = {
  name: 'Zwetschgenkuchen',
  recipeIngredient: ['300 g Mehl', '150 g Butter', '1 Ei', '1 kg Zwetschgen', '2 Esslöffel Zucker'],
};

test('extractIngredientGroupsFromHtml: Gruppen wie bei WP Recipe Maker', () => {
  const {extractIngredientGroupsFromHtml} = require('./shared/htmlExtraction');
  const html = `<html><body><h2>Zwetschgenkuchen</h2><h3>Zutaten</h3>
    <div class="wprm-recipe-ingredient-group"><h4 class="wprm-recipe-group-name">Für den Teig:</h4><ul>
      <li class="wprm-recipe-ingredient">▢ 300 g Mehl</li><li>150 g Butter weich</li><li>1 Ei</li></ul></div>
    <div class="wprm-recipe-ingredient-group"><h4 class="wprm-recipe-group-name">Für den Belag</h4><ul>
      <li>1 kg Zwetschgen</li><li>2 EL Zucker</li></ul></div><h3>Zubereitung</h3><ol><li>Kneten.</li></ol>
    </body></html>`;
  assert.deepEqual(extractIngredientGroupsFromHtml(html, KANDIDAT),
      ['Für den Teig', null, null, 'Für den Belag', null]);
});

test('extractIngredientGroupsFromHtml: Tabellen mit Überschrift im Kopf und verschachtelte Listen', () => {
  const {extractIngredientGroupsFromHtml} = require('./shared/htmlExtraction');
  const tabellen = `<table><thead><tr><th><h3>Für den Teig</h3></th></tr></thead><tbody>
      <tr><td>300 g</td><td>Mehl</td></tr><tr><td>150 g</td><td>Butter</td></tr><tr><td>1</td><td>Ei</td></tr></tbody></table>
    <table><thead><tr><th><h3>Für den Belag</h3></th></tr></thead><tbody>
      <tr><td>1 kg</td><td>Zwetschgen</td></tr><tr><td>2 Esslöffel</td><td>Zucker</td></tr></tbody></table>`;
  assert.deepEqual(extractIngredientGroupsFromHtml(tabellen, KANDIDAT),
      ['Für den Teig', null, null, 'Für den Belag', null]);

  const verschachtelt = `<ul><li><strong>Teig</strong><ul><li>300 g Mehl</li><li>150 g Butter</li><li>1 Ei</li></ul></li>
    <li><strong>Belag</strong><ul><li>1 kg Zwetschgen</li><li>2 Esslöffel Zucker</li></ul></li></ul>`;
  assert.deepEqual(extractIngredientGroupsFromHtml(verschachtelt, KANDIDAT), ['Teig', null, null, 'Belag', null]);
});

test('extractIngredientGroupsFromHtml: ohne Abschnitte oder ohne passende Liste null', () => {
  const {extractIngredientGroupsFromHtml} = require('./shared/htmlExtraction');
  const flach = `<h2>Zwetschgenkuchen</h2><h3>Zutaten</h3><ul><li>300 g Mehl</li><li>150 g Butter</li><li>1 Ei</li>
    <li>1 kg Zwetschgen</li><li>2 Esslöffel Zucker</li></ul><h3>Zubereitung</h3>`;
  assert.equal(extractIngredientGroupsFromHtml(flach, KANDIDAT), null);
  assert.equal(extractIngredientGroupsFromHtml('<h4>Teig</h4><ul><li>Anderes</li></ul><h4>Belag</h4>', KANDIDAT), null);
  assert.equal(extractIngredientGroupsFromHtml('', KANDIDAT), null);
});

/**
 * Lädt shared/gemini.js mit einem Firestore-Fake (Prompt aus settings/app) und fängt die Anfragen an Gemini ab.
 * @param {Object} antwort - JSON, das Gemini zurückgibt
 * @return {{gemini: Object, anfragen: Object[], wiederherstellen: Function}}
 */
function ladeGemini(antwort) {
  purgeFunctionsCache();
  const echtesLaden = Module._load;
  const firestore = {
    collection: () => ({doc: () => ({
      get: async () => ({exists: true, data: () => ({
        aiRecipePrompt: 'Prompt {{CUISINE_TYPES}} {{MEAL_CATEGORIES}} imperiale ergänze KEINE zusätzlichen ' +
          'Arbeitsschritte sachlichen Du-Ton',
        cuisineTypes: ['Deutsche Küche'],
        mealCategories: ['Desserts'],
      })}),
    })}),
  };
  Module._load = function(request, parent, ...rest) {
    if (isFirebaseAdminRequest(request, parent) && request === 'firebase-admin/firestore') {
      return {getFirestore: () => firestore, FieldValue: {}, Timestamp: {}};
    }
    return echtesLaden.call(this, request, parent, ...rest);
  };
  const gemini = require('./shared/gemini');
  const anfragen = [];
  const echtesFetch = global.fetch;
  global.fetch = async (url, options) => {
    anfragen.push(JSON.parse(options.body));
    return {
      ok: true,
      json: async () => ({candidates: [{content: {parts: [{text: JSON.stringify(antwort)}]}}]}),
    };
  };
  return {
    gemini,
    anfragen,
    wiederherstellen: () => {
      global.fetch = echtesFetch;
      purgeFunctionsCache();
    },
  };
}

test('Gemini-Aufrufe für Bild und Text hängen die Regel zu Zwischenüberschriften an', async () => {
  const antwort = {titel: 'Kuchen', zutaten: ['### Teig', '200 g Mehl'], zubereitung: ['Kneten.']};
  const {gemini, anfragen, wiederherstellen} = ladeGemini(antwort);
  try {
    const bild = await gemini.callGeminiAPI('AAAA', 'image/jpeg', 'de', 'key');
    const text = await gemini.callGeminiTextAPI('<p>Rezept</p>', 'de', 'key');
    assert.equal(anfragen.length, 2);
    for (const anfrage of anfragen) {
      assert.ok(anfrage.contents[0].parts[0].text.includes(UEBERSCHRIFTEN_REGEL.trim()));
    }
    // Bis zur Übernahme ins Rezept bleibt die Überschrift ein Text mit „### “
    assert.deepEqual(bild.ingredients, ['### Teig', '200 g Mehl']);
    assert.deepEqual(text.ingredients, ['### Teig', '200 g Mehl']);
  } finally {
    wiederherstellen();
  }
});
