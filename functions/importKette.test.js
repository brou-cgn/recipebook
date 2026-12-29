/**
 * Import-Kette für Links und Text (Paket 4, PR 2):
 * - Seiten, die Zutaten und Schritte in ihren Rezeptdaten selbst liefern, brauchen kein Bildschirmfoto, auch wenn das
 *   Rezept kurz ist (Tech-Check F33). Seiten, die ihren Inhalt erst im Browser aufbauen, bleiben bei der alten Regel.
 * - Das Ergebnis nennt die Stufe, die es geliefert hat (importStufe).
 * - Der Neustart eines Imports aus dem Teilen-Dialog folgt derselben Regel für Link und Text wie die App.
 * Paket 4, PR 3: Fehlschläge nennen ihre Ursache (Anmeldung nötig, Video zu groß, kein Rezept) mit verständlicher
 * Meldung; ein Ergebnis ohne Zutaten und Schritte ist kein Rezept (Tech-Check F31).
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

/** runImportFromUrl mit gestubbtem Abruf, KI und Browser; zählt Text- und Bildaufrufe der KI. Ohne `browser` startet keiner. */
function kette(html, browser = {}) {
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
    ...browser,
  });
  return {runImportFromUrl, aufrufe};
}

/** Browser, dessen Seite `hoehe` Pixel hoch ist und sich fotografieren lässt. */
const browserMitSeite = (hoehe) => ({
  '(^|/)launchBrowser$': () => ({launchBrowser: async () => ({close: async () => {}})}),
  '(^|/)browserSeite$': () => ({
    akzeptiereConsent: async () => {},
    oeffneGeschuetzteSeite: async () => ({
      goto: async () => {}, waitForSelector: async () => {}, evaluate: async () => hoehe, screenshot: async () => 'A'.repeat(200),
    }),
  }),
});

/** Führt `lauf` mit vorgestellter Uhr aus: Die Import-Kette wartet mehrmals, bis die Seite aufgebaut ist. */
async function ohneWarten(t, lauf) {
  t.mock.timers.enable({apis: ['setTimeout', 'Date'], now: Date.now()});
  let ende = null;
  lauf().then((wert) => { ende = {wert}; }, (fehler) => { ende = {fehler}; });
  while (!ende) {
    await new Promise(setImmediate);
    t.mock.timers.tick(2000);
  }
  t.mock.timers.reset();
  if (ende.fehler) throw ende.fehler;
  return ende.wert;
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
  // Bildschirmfoto gescheitert: das beste Teilergebnis, gezählt als Umweg, denn die Seite nannte Zutaten und Schritte
  assert.deepEqual(ergebnis.steps, KURZES_ERGEBNIS.steps);
  assert.equal(ergebnis.importStufe, 'bildschirmfotoTrotzDaten');
});

test('Bildschirmfoto gelingt: Nannte die Seite Zutaten und Schritte, zählt es als Umweg, sonst nicht', async (t) => {
  const ohneSchritte = {...DRESSING, recipeInstructions: undefined};
  for (const [jsonLd, hoehe, bilder, stufe] of [
    [DRESSING, 800, 1, 'bildschirmfotoTrotzDaten'],
    [DRESSING, 2000, 3, 'bildschirmfotoTrotzDaten'], // lange Seite in mehreren Bildern
    [ohneSchritte, 800, 1, 'bildschirmfoto'],
  ]) {
    const {runImportFromUrl, aufrufe} = kette(seite({jsonLd, text: 'Lädt …'}), browserMitSeite(hoehe));
    const ergebnis = await ohneWarten(t, () => runImportFromUrl('https://spa.example/rezept', {apiKey: 'k'}));
    assert.deepEqual([ergebnis.title, aufrufe.bild, ergebnis.importStufe], ['aus Bild', bilder, stufe]);
  }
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

test('kuerzeHtml: lässt echte Seiten unverändert und schneidet erst nach sehr vielen Tags, vor dem nächsten', () => {
  const {kuerzeHtml, MAX_TAGS} = require('./shared/htmlExtraction');
  const echt = seite({jsonLd: DRESSING});
  assert.equal(kuerzeHtml(echt), echt);
  assert.equal(kuerzeHtml('<p>x'.repeat(MAX_TAGS)), '<p>x'.repeat(MAX_TAGS));
  assert.equal(kuerzeHtml('<p>x'.repeat(MAX_TAGS + 500)), '<p>x'.repeat(MAX_TAGS));
  assert.equal(kuerzeHtml(''), '');
});

test('Import, Wein-Analyse und Link-Vorschau lesen nur den Anfang einer präparierten Seite (Tech-Check F36)', async () => {
  const {MAX_TAGS} = require('./shared/htmlExtraction');
  const liest = async (tagsDavor) => {
    const html = '<br>'.repeat(tagsDavor) + seite({jsonLd: DRESSING});
    const {runImportFromUrl, aufrufe} = kette(html);
    await runImportFromUrl('https://rezepte.example/dressing', {apiKey: 'k'}).catch(() => {});
    const {titel} = require('./linkVorschau')._internal.leseVorschauAusHtml(html, 'https://rezepte.example/');
    return {import: aufrufe.text > 0, vorschau: titel !== null, wein: require('./shared/weinAnalyse').seitenTextAusHtml(html) !== ''};
  };
  assert.deepEqual(await liest(100), {import: true, vorschau: true, wein: true});
  assert.deepEqual(await liest(MAX_TAGS), {import: false, vorschau: false, wein: false});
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

// ── Paket 4, PR 3: Ursache statt leerem Rezept oder unverständlicher Meldung ────────────────────────────

const {MELDUNGEN} = require('./shared/importMeldungen');

/** Erwartet einen Fehler mit Ursache und verständlicher Meldung; text: Schlüssel der Meldung, wenn er abweicht. */
function mitUrsache(ursache, text = ursache) {
  return (fehler) => {
    assert.equal(fehler.details && fehler.details.ursache, ursache);
    assert.equal(fehler.code, ursache === 'videoZuGross' ? 'invalid-argument' : 'not-found');
    assert.ok(fehler.message.startsWith(MELDUNGEN[text].split('{')[0]), fehler.message);
    return true;
  };
}

test('Web: ein Ergebnis ohne Zutaten und Schritte ist kein Rezept, auch als letzter Rest (Tech-Check F31)', async () => {
  const {runImportFromUrl} = ladeMitStubs('./shared/importSources', {
    '(^|/)oeffentlicherAbruf$': (echt) => ({
      ...echt, abrufOeffentlich: async () => ({ok: true, status: 200, text: async () => seite({jsonLd: DRESSING})}),
    }),
    '(^|/)gemini$': (echt) => ({...echt, callGeminiTextAPI: async () => ({title: 'Captcha', ingredients: [], steps: []})}),
    '(^|/)launchBrowser$': () => ({launchBrowser: async () => {
      throw new Error('kein Browser im Test');
    }}),
  });
  await assert.rejects(runImportFromUrl('https://www.rewe.de/rezepte/x/', {apiKey: 'k'}), mitUrsache('keinRezept'));
});

/** Browser-Ersatz für den Instagram-Weg: Login-Wall oder Seite mit Text, ohne Video. */
function instagramBrowser({loginWall = false, bodyText = ''} = {}) {
  let evaluate = 0;
  const page = {
    setUserAgent: async () => {}, setViewport: async () => {}, setExtraHTTPHeaders: async () => {},
    evaluateOnNewDocument: async () => {}, on: () => {}, cookies: async () => [],
    setRequestInterception: async () => {},
    goto: async () => ({status: () => 200}),
    url: () => loginWall ? 'https://www.instagram.com/accounts/login/?next=%2Freel%2FABC%2F' :
      'https://www.instagram.com/reel/ABC/',
    waitForSelector: async () => {
      throw new Error('timeout');
    },
    evaluate: async () => (++evaluate === 1 ? false : {title: '', description: '', bodyText}),
  };
  return {newPage: async () => page, close: async () => {}};
}

function instagramKette(browserArt, kiErgebnis) {
  return ladeMitStubs('./shared/importSources', {
    '(^|/)launchBrowser$': () => ({launchBrowser: async () => instagramBrowser(browserArt)}),
    '(^|/)gemini$': (echt) => ({...echt, callGeminiTextAPI: async () => kiErgebnis}),
  }).runImportFromInstagram;
}

const holeReel = (t, runImportFromInstagram) =>
  ohneWarten(t, () => runImportFromInstagram('https://www.instagram.com/reel/ABC/', {apiKey: 'k'}));

test('Instagram: Login-Wall meldet „Anmeldung nötig“ mit dem Weg über den Video-Upload', async (t) => {
  const runImportFromInstagram = instagramKette({loginWall: true}, KURZES_ERGEBNIS);
  await assert.rejects(holeReel(t, runImportFromInstagram), mitUrsache('anmeldung'));
});

test('Instagram: eine leere KI-Antwort ist kein Rezept (Tech-Check F31)', async (t) => {
  const text = 'Bildunterschrift mit vielen Worten über das Abendessen. '.repeat(10);
  const runImportFromInstagram = instagramKette({bodyText: text}, {title: 'Reel', ingredients: [], steps: []});
  await assert.rejects(holeReel(t, runImportFromInstagram), mitUrsache('keinRezept'));
});

test('Instagram: ein Ergebnis nennt die Stufe instagram', async (t) => {
  const text = 'Bildunterschrift mit vielen Worten über das Abendessen. '.repeat(10);
  const runImportFromInstagram = instagramKette({bodyText: text}, KURZES_ERGEBNIS);
  const ergebnis = await holeReel(t, runImportFromInstagram);
  assert.equal(ergebnis.importStufe, 'instagram');
});

test('Video-Upload: zu groß meldet „Video zu groß“ mit der Grenze 14,9 MB', async () => {
  const {runImportFromVideoSource} = ladeMitStubs('./shared/importJobs', {
    '^firebase-admin/storage$': (echt) => ({
      ...echt,
      getStorage: () => ({bucket: () => ({file: () => ({getMetadata: async () => [{size: 40 * 1024 * 1024}]})})}),
    }),
  });
  await assert.rejects(runImportFromVideoSource({storagePath: 'videoImports/u/x.mp4'}, {apiKey: 'k'}),
      (fehler) => mitUrsache('videoZuGross')(fehler) && fehler.message.includes('(höchstens 14,9 MB)'));
});

test('Video-Upload: ohne Rezept im Video sagt die Meldung das, statt ein leeres Rezept anzulegen (Tech-Check F32)', async () => {
  const lade = (transkript, rezept, gefragt = []) => ladeMitStubs('./shared/importJobs', {
    '^firebase-admin/storage$': (echt) => ({
      ...echt,
      getStorage: () => ({bucket: () => ({file: () => ({
        getMetadata: async () => [{size: 1024}], download: async () => [Buffer.from('video')],
      })})}),
    }),
    '(^|/)gemini$': (echt) => ({
      ...echt,
      transcribeVideoWithGemini: async (_video, _sprache, _key, mimeType) => {
        gefragt.push(mimeType);
        return transkript;
      },
      callGeminiTextAPI: async (text) => {
        gefragt.push(text);
        return rezept;
      },
    }),
  }).runImportFromVideoSource;
  const quelle = {storagePath: 'pending-video-imports/u/x.m4a', mimeType: 'audio/mp4'};
  const keinRezept = (fehler) => mitUrsache('keinRezept', 'keinRezeptVideo')(fehler);

  // Weder Sprache noch Text noch Bildunterschrift: Die KI wird gar nicht erst nach einem Rezept gefragt
  const gefragt = [];
  await assert.rejects(lade(null, KURZES_ERGEBNIS, gefragt)(quelle, {apiKey: 'k'}), keinRezept);
  assert.deepEqual(gefragt, ['audio/mp4']);
  await assert.rejects(lade('Gesprochener Inhalt:\nDie Welle spülte den Ball weg.', {title: 'Video', ingredients: [], steps: []})(
      quelle, {apiKey: 'k'}), keinRezept);

  const mitText = [];
  const ergebnis = await lade('Gesprochener Inhalt:\nSenf dazu.', KURZES_ERGEBNIS, mitText)(
      {...quelle, caption: '2 EL Senf'}, {apiKey: 'k'});
  assert.equal(ergebnis, KURZES_ERGEBNIS);
  assert.equal(mitText[1], 'Caption:\n2 EL Senf\n\nGesprochener Inhalt:\nSenf dazu.');
});

test('Server-Job mit nur einem Link: dessen Fehler kommt mit Ursache an, nicht als Sammelfehler', async () => {
  const {runImportFromUniversalSource} = ladeMitStubs('./shared/importJobs', {
    '(^|/)importSources$': (echt) => ({
      ...echt,
      runImportFromInstagram: async () => {
        throw require('./shared/importProtokoll').fehlerMitUrsache('anmeldung', 'not-found');
      },
    }),
  });
  await assert.rejects(
      runImportFromUniversalSource({url: 'https://www.instagram.com/reel/ABC/'}, {apiKey: 'k'}),
      mitUrsache('anmeldung'));
});
