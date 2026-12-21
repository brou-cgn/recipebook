/**
 * Import-Kette für Links und Text (Paket 4, PR 2):
 * - Seiten, die Zutaten und Schritte in ihren Rezeptdaten selbst liefern, brauchen kein Bildschirmfoto, auch wenn das
 *   Rezept kurz ist (Tech-Check F33). Seiten, die ihren Inhalt erst im Browser aufbauen, bleiben bei der alten Regel.
 * - Das Ergebnis nennt die Stufe, die es geliefert hat (importStufe).
 * - Der Neustart eines Imports aus dem Teilen-Dialog folgt derselben Regel für Link und Text wie die App.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const {purgeFunctionsCache} = require('./testSupport');

test.afterEach(() => purgeFunctionsCache());

/** Lädt ein Modul, dessen Abhängigkeiten nach Muster ersetzt werden (Muster → Ersatz aus dem echten Modul). */
function ladeMitStubs(modul, ersatz) {
  purgeFunctionsCache();
  const Module = require('module');
  const originalLoad = Module._load;
  Module._load = function(request, parent, isMain, ...args) {
    for (const [muster, baue] of Object.entries(ersatz)) {
      if (new RegExp(muster).test(request)) return baue(originalLoad.call(this, request, parent, isMain, ...args));
    }
    return originalLoad.call(this, request, parent, isMain, ...args);
  };
  return require(modul);
}

const SEITENTEXT = 'Navigation Rezepte Magazin Newsletter Impressum Datenschutz Kommentare. '.repeat(30);

function seite({jsonLd, text = SEITENTEXT}) {
  return `<!DOCTYPE html><html><head><title>Rezept</title>
<script type="application/ld+json">${JSON.stringify(jsonLd)}</script></head>
<body><main>${text}</main></body></html>`;
}

const DRESSING = {
  '@context': 'https://schema.org',
  '@type': 'Recipe',
  'name': 'Senf-Dressing',
  'recipeIngredient': ['2 EL Senf', '4 EL Öl', '2 EL Essig'],
  'recipeInstructions': [
    {'@type': 'HowToStep', 'text': 'Senf und Essig verrühren.'},
    {'@type': 'HowToStep', 'text': 'Öl langsam unterschlagen.'},
  ],
};

const KURZES_ERGEBNIS = {
  title: 'Senf-Dressing',
  ingredients: ['2 EL Senf', '4 EL Öl', '2 EL Essig'],
  steps: ['Senf und Essig verrühren.', 'Öl langsam unterschlagen.'],
};

/** runImportFromUrl mit gestubbtem Abruf, KI und Browser; zählt Text- und Bildaufrufe der KI. */
function kette(html) {
  const aufrufe = {text: 0, bild: 0, browser: 0};
  const {runImportFromUrl} = ladeMitStubs('./shared/importSources', {
    '(^|/)oeffentlicherAbruf$': (echt) => ({
      ...echt,
      abrufOeffentlich: async () => ({ok: true, status: 200, text: async () => html}),
    }),
    '(^|/)gemini$': (echt) => ({
      ...echt,
      callGeminiTextAPI: async () => {
        aufrufe.text++;
        return KURZES_ERGEBNIS;
      },
      callGeminiAPI: async () => {
        aufrufe.bild++;
        return {title: 'aus Bild', ingredients: ['1 Ei'], steps: ['a', 'b', 'c', 'd']};
      },
    }),
    '(^|/)launchBrowser$': () => ({
      launchBrowser: async () => {
        aufrufe.browser++;
        throw new Error('kein Browser im Test');
      },
    }),
  });
  return {runImportFromUrl, aufrufe};
}

test('kurzes Rezept mit vollständigen Rezeptdaten: kein Bildschirmfoto, Stufe jsonld', async () => {
  const {runImportFromUrl, aufrufe} = kette(seite({jsonLd: DRESSING}));
  const ergebnis = await runImportFromUrl('https://rezepte.example/dressing', {apiKey: 'k'});
  assert.equal(ergebnis.importStufe, 'jsonld');
  assert.deepEqual(ergebnis.steps, KURZES_ERGEBNIS.steps);
  assert.deepEqual(aufrufe, {text: 1, bild: 0, browser: 0});
});

test('Rezeptdaten mit Schritten als ein Text zählen ebenso', async () => {
  const {runImportFromUrl, aufrufe} = kette(seite({jsonLd: {...DRESSING, recipeInstructions: 'Alles verrühren.'}}));
  const ergebnis = await runImportFromUrl('https://rezepte.example/dressing', {apiKey: 'k'});
  assert.equal(ergebnis.importStufe, 'jsonld');
  assert.equal(aufrufe.browser, 0);
});

test('leere Hülle mit Teaser in den Rezeptdaten: weiter wie bisher bis zum Bildschirmfoto', async () => {
  // Seiten, die erst im Browser aufbauen (Anlass der Längenregel), haben im HTML kaum Text
  const {runImportFromUrl, aufrufe} = kette(seite({jsonLd: DRESSING, text: 'Lädt …'}));
  const ergebnis = await runImportFromUrl('https://spa.example/rezept', {apiKey: 'k'});
  assert.equal(aufrufe.browser, 1);
  // Bildschirmfoto gescheitert: das beste Teilergebnis, mit seiner Stufe
  assert.equal(ergebnis.importStufe, 'jsonld');
});

test('Rezeptdaten ohne Schritte: alte Regel, nächste Stufe ist der Seitentext', async () => {
  const ohneSchritte = {...DRESSING};
  delete ohneSchritte.recipeInstructions;
  const {runImportFromUrl, aufrufe} = kette(seite({jsonLd: ohneSchritte}));
  const ergebnis = await runImportFromUrl('https://rezepte.example/dressing', {apiKey: 'k'});
  // Der Seitentext ist lang, das kurze Ergebnis daraus gilt: Stufe text, ohne Bildschirmfoto
  assert.equal(ergebnis.importStufe, 'text');
  assert.equal(aufrufe.text, 2);
  assert.equal(aufrufe.browser, 0);
});

test('rezeptdatenVollstaendig und looksLikeIncompleteRecipe', () => {
  const {rezeptdatenVollstaendig, looksLikeIncompleteRecipe} = require('./shared/htmlExtraction');
  assert.equal(rezeptdatenVollstaendig(DRESSING, SEITENTEXT), true);
  assert.equal(rezeptdatenVollstaendig(DRESSING, 'kurz'), false);
  assert.equal(rezeptdatenVollstaendig({...DRESSING, recipeIngredient: []}, SEITENTEXT), false);
  assert.equal(rezeptdatenVollstaendig({...DRESSING, recipeInstructions: '  '}, SEITENTEXT), false);
  assert.equal(rezeptdatenVollstaendig(null, SEITENTEXT), false);

  assert.equal(looksLikeIncompleteRecipe(KURZES_ERGEBNIS, 'kurz'), true);
  assert.equal(looksLikeIncompleteRecipe(KURZES_ERGEBNIS, 'kurz', {rezeptdatenVollstaendig: true}), false);
  assert.equal(looksLikeIncompleteRecipe({...KURZES_ERGEBNIS, steps: []}, 'kurz', {rezeptdatenVollstaendig: true}), true);
});

/** runImportFromUniversalSource mit gestubbten Wegen; hält fest, welcher Weg mit welchem Link lief. */
function neustart() {
  const wege = [];
  const {runImportFromUniversalSource} = ladeMitStubs('./shared/importJobs', {
    '(^|/)importSources$': (echt) => ({
      ...echt,
      runImportFromInstagram: async (url) => {
        wege.push(['instagram', url]);
        return {...KURZES_ERGEBNIS, sourceUrl: 'https://www.instagram.com/reel/DTXPDu9DHHb/'};
      },
      runImportFromUrl: async (url) => {
        wege.push(['web', url]);
        return {...KURZES_ERGEBNIS, importStufe: 'jsonld'};
      },
    }),
    '(^|/)gemini$': (echt) => ({
      ...echt,
      callGeminiTextAPI: async (text) => {
        wege.push(['text', text]);
        return KURZES_ERGEBNIS;
      },
    }),
  });
  return {runImportFromUniversalSource, wege};
}

test('Neustart Teilen-Dialog: Instagram-Link im Text geht in den Instagram-Weg', async () => {
  const {runImportFromUniversalSource, wege} = neustart();
  const ergebnis = await runImportFromUniversalSource(
      {text: 'Reel https://www.instagram.com/kochprofi/reel/DTXPDu9DHHb/?igsh=MWx0', url: ''}, {apiKey: 'k'});
  assert.deepEqual(wege, [['instagram', 'https://www.instagram.com/kochprofi/reel/DTXPDu9DHHb/?igsh=MWx0']]);
  assert.equal(ergebnis.sourceUrl, 'https://www.instagram.com/reel/DTXPDu9DHHb/');
});

test('Neustart Teilen-Dialog: Webseite durch die Kette, Link wird Quelle', async () => {
  const {runImportFromUniversalSource, wege} = neustart();
  const ergebnis = await runImportFromUniversalSource({url: 'https://www.chefkoch.de/r/1', text: ''}, {apiKey: 'k'});
  assert.deepEqual(wege, [['web', 'https://www.chefkoch.de/r/1']]);
  assert.equal(ergebnis.sourceUrl, 'https://www.chefkoch.de/r/1');
});

test('Neustart Teilen-Dialog: langer Text mit Link geht als Text an die KI, Link nur Quelle', async () => {
  const {runImportFromUniversalSource, wege} = neustart();
  const text = `${'Zutaten und Schritte. '.repeat(20)}\nhttps://www.chefkoch.de/r/1`;
  const ergebnis = await runImportFromUniversalSource({url: '', text}, {apiKey: 'k'});
  assert.deepEqual(wege, [['text', text]]);
  assert.equal(ergebnis.sourceUrl, 'https://www.chefkoch.de/r/1');
});

/** Die Import-Callables mit gestubbten Diensten; hält fest, womit ein Auftrag abgeschlossen wird. */
function callables() {
  const abgeschlossen = [];
  const handlers = ladeMitStubs('./handlers/importApp', {
    '^firebase-functions/v2/https$': (echt) => ({...echt, onCall: (_opts, handler) => handler}),
    '(^|/)shared/auth$': (echt) => ({
      ...echt,
      requireAiCaller: async () => ({userId: 'u1', isAuthenticated: true, isAdmin: false, isModerator: false}),
    }),
    '(^|/)shared/rateLimit$': (echt) => ({
      ...echt,
      checkRateLimit: async () => ({allowed: true, remaining: 9, limit: 10}),
    }),
    '(^|/)shared/secrets$': () => ({geminiApiKey: {value: () => 'k'}}),
    '(^|/)shared/gemini$': (echt) => ({...echt, callGeminiTextAPI: async () => KURZES_ERGEBNIS}),
    '(^|/)shared/importSources$': (echt) => ({
      ...echt,
      assertPublicUrl: () => {},
      runImportFromUrl: async () => ({...KURZES_ERGEBNIS, importStufe: 'jsonld'}),
    }),
    '(^|/)shared/importCore$': (echt) => ({
      ...echt,
      finalizeImportJob: async (jobId, authorId, ergebnis) => abgeschlossen.push(ergebnis),
      failImportJob: async () => {},
    }),
  });
  return {handlers, abgeschlossen};
}

const ANFRAGE = {auth: {uid: 'u1', token: {}}};

test('processHtmlWithAI: Text mit Quelle, der Auftrag bekommt den Link', async () => {
  const {handlers, abgeschlossen} = callables();
  const ergebnis = await handlers.processHtmlWithAI({...ANFRAGE, data: {
    rawHtml: 'Rezepttext', jobId: 'job1', sourceUrl: 'https://www.instagram.com/reel/DTXPDu9DHHb/',
  }});
  assert.equal(ergebnis.sourceUrl, 'https://www.instagram.com/reel/DTXPDu9DHHb/');
  assert.equal(abgeschlossen[0].sourceUrl, 'https://www.instagram.com/reel/DTXPDu9DHHb/');
});

test('processHtmlWithAI: unbrauchbare Quelle fällt still weg', async () => {
  const {handlers, abgeschlossen} = callables();
  for (const sourceUrl of ['javascript:alert(1)', 42, `https://x.example/${'a'.repeat(2100)}`]) {
    await handlers.processHtmlWithAI({...ANFRAGE, data: {rawHtml: 'Rezepttext', jobId: 'job1', sourceUrl}});
  }
  assert.deepEqual(abgeschlossen.map((e) => e.sourceUrl), [undefined, undefined, undefined]);
});

test('importRecipeCallable: der abgeschlossene Auftrag behält den Link', async () => {
  const {handlers, abgeschlossen} = callables();
  await handlers.importRecipeCallable({...ANFRAGE, data: {url: 'https://www.chefkoch.de/r/1', jobId: 'job1'}});
  assert.equal(abgeschlossen[0].sourceUrl, 'https://www.chefkoch.de/r/1');
  assert.equal(abgeschlossen[0].importStufe, 'jsonld');
});
