// Seiten im Headless-Chromium (shared/browserSeite.js): geschützte Seite, Consent-Banner und das Rendern
// von JavaScript-Seiten für die Wein-Analyse. Dazu ein Regressionstest für Phase 4 des Rezeptimports
// (runImportFromUrl, shared/importSources.js): Sie nutzt dieselben Helfer und muss dabei genau die Schritte
// machen wie vor dem Auslagern.

const test = require('node:test');
const assert = require('node:assert/strict');
const {purgeFunctionsCache} = require('./testSupport');

let protokoll;
let browserEinstellung;

/**
 * Ein Fake-Browser, der jeden Aufruf in `protokoll` schreibt. `browserEinstellung` legt fest, welche
 * Selektoren es gibt, was goto tut und welches HTML die Seite hat.
 */
function fakeBrowser() {
  const e = browserEinstellung;
  let aktuelleUrl = 'about:blank';
  const page = {
    setRequestInterception: async (wert) => protokoll.push(`setRequestInterception:${wert}`),
    on: (ereignis) => protokoll.push(`on:${ereignis}`),
    setViewport: async (groesse) => protokoll.push(`setViewport:${groesse.width}x${groesse.height}`),
    evaluateOnNewDocument: async () => protokoll.push('evaluateOnNewDocument'),
    setUserAgent: async (ua) => protokoll.push(`setUserAgent:${/Chrome\/120/.test(ua)}`),
    setExtraHTTPHeaders: async (kopf) => protokoll.push(`setExtraHTTPHeaders:${kopf['Accept-Language']}`),
    goto: async (url, optionen) => {
      protokoll.push(`goto:${optionen.waitUntil}:${optionen.timeout}`);
      if (e.gotoWartet) await new Promise((resolve) => setTimeout(resolve, e.gotoWartet));
      if (e.gotoFehler) throw e.gotoFehler;
      aktuelleUrl = e.endUrl || url;
      return {status: () => e.status || 200};
    },
    evaluate: async (fn) => {
      const quelle = String(fn);
      if (quelle.includes('UC_UI')) protokoll.push('evaluate:uc_api');
      else if (quelle.includes('usercentrics-root')) protokoll.push('evaluate:uc_shadow');
      else if (quelle.includes('scrollHeight')) {
        protokoll.push('evaluate:hoehe');
        return 800;
      } else protokoll.push('evaluate:sonst');
      return undefined;
    },
    waitForSelector: async (selektor, optionen) => {
      protokoll.push(`waitForSelector:${selektor}:${optionen.timeout}`);
      const da = (e.selektoren || []).includes(selektor) ||
        (selektor === 'h1' && e.h1NachConsent && protokoll.some((p) => p.startsWith('click:')));
      if (!da) throw Object.assign(new Error('Waiting failed'), {name: 'TimeoutError'});
      return {};
    },
    click: async (selektor) => protokoll.push(`click:${selektor}`),
    screenshot: async (optionen) => {
      protokoll.push(`screenshot:${optionen.fullPage}`);
      return 'A'.repeat(200);
    },
    content: async () => {
      protokoll.push('content');
      return e.html || '<html><body></body></html>';
    },
    url: () => aktuelleUrl,
  };
  // Wie Puppeteer: Nach dem Schließen wirft jeder Aufruf der Seite („Target closed“).
  let geschlossen = false;
  for (const [name, methode] of Object.entries(page)) {
    page[name] = (...args) => {
      if (geschlossen) throw new Error('Target closed');
      return methode(...args);
    };
  }
  return {
    newPage: async () => {
      protokoll.push('newPage');
      return page;
    },
    close: async () => {
      geschlossen = true;
      protokoll.push('close');
    },
  };
}

/** Lädt ein Modul mit gestubbtem launchBrowser (und optional weiteren Stubs). */
function ladeMitStubs(modul, weitere = {}) {
  purgeFunctionsCache();
  const Module = require('module');
  const originalLoad = Module._load;
  Module._load = function(request, parent, isMain, ...args) {
    if (/(^|\/)launchBrowser$/.test(request)) {
      return {
        launchBrowser: async () => {
          protokoll.push('launch');
          if (browserEinstellung.launchFehler) throw browserEinstellung.launchFehler;
          if (browserEinstellung.launchWartet) {
            await new Promise((resolve) => setTimeout(resolve, browserEinstellung.launchWartet));
          }
          return fakeBrowser();
        },
      };
    }
    for (const [muster, ersatz] of Object.entries(weitere)) {
      if (new RegExp(muster).test(request)) return ersatz(originalLoad.call(this, request, parent, isMain, ...args));
    }
    return originalLoad.call(this, request, parent, isMain, ...args);
  };
  return require(modul);
}

// Die festen Wartezeiten (500 ms bis 2 s) der Consent- und Screenshot-Schritte laufen im Test sofort ab.
const echtesSetTimeout = global.setTimeout;
test.beforeEach(() => {
  protokoll = [];
  browserEinstellung = {};
  global.setTimeout = (fn, ms, ...rest) => echtesSetTimeout(fn, ms >= 100 && ms <= 2000 ? 0 : ms, ...rest);
});
test.afterEach(() => {
  global.setTimeout = echtesSetTimeout;
  purgeFunctionsCache();
});

const COOKIE_SELEKTOREN = [
  'button[data-testid="uc-accept-all-button"]',
  '#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll',
  '.borlabs-cookie-btn-accept-all',
  'button[id*="accept"][id*="cookie"]',
  'button[class*="accept-all"]',
  'a.cmplz-btn.cmplz-accept',
];

test('Rezeptimport Phase 4: Schritte wie vor dem Auslagern der Browser-Helfer', async () => {
  // Phase 1 scheitert (kein HTML), damit der Import direkt zum Bildschirmfoto geht.
  const geminiAufrufe = [];
  const {runImportFromUrl} = ladeMitStubs('./shared/importSources', {
    '(^|/)oeffentlicherAbruf$': (echt) => ({
      ...echt,
      abrufOeffentlich: async () => {
        throw new Error('fetch failed');
      },
    }),
    '(^|/)gemini$': (echt) => ({
      ...echt,
      callGeminiAPI: async (base64, mime) => {
        geminiAufrufe.push(mime);
        return {title: 'Rezept', ingredients: ['1 Ei'], steps: ['Kochen']};
      },
    }),
  });
  browserEinstellung = {selektoren: ['.borlabs-cookie-btn-accept-all', 'h1']};

  const ergebnis = await runImportFromUrl('https://rezepte.example/kuchen', {apiKey: 'k'});

  assert.equal(ergebnis.title, 'Rezept');
  assert.deepEqual(geminiAufrufe, ['image/jpeg']);
  assert.deepEqual(protokoll, [
    'launch',
    'newPage',
    'setRequestInterception:true',
    'on:request',
    'setViewport:1280x800',
    'evaluateOnNewDocument',
    'setUserAgent:true',
    'setExtraHTTPHeaders:de-DE,de;q=0.9',
    'goto:domcontentloaded:30000',
    'evaluate:uc_api',
    `waitForSelector:${COOKIE_SELEKTOREN[0]}:800`,
    `waitForSelector:${COOKIE_SELEKTOREN[1]}:800`,
    `waitForSelector:${COOKIE_SELEKTOREN[2]}:800`,
    `click:${COOKIE_SELEKTOREN[2]}`,
    'evaluate:uc_shadow',
    'waitForSelector:h1:3000',
    'evaluate:hoehe',
    'screenshot:true',
    'close',
  ]);
});

const warteBis = async (bedingung, ms = 4000) => {
  const ende = Date.now() + ms;
  while (!bedingung() && Date.now() < ende) await new Promise((resolve) => echtesSetTimeout(resolve, 20));
};

test('oeffneGeschuetzteSeite: Prüfung jeder Anfrage zuerst, dann Fenster, Kennzeichen, Desktop-Chrome, Deutsch', async () => {
  const {oeffneGeschuetzteSeite} = ladeMitStubs('./shared/browserSeite');
  await oeffneGeschuetzteSeite(fakeBrowser());
  assert.deepEqual(protokoll, [
    'newPage',
    'setRequestInterception:true',
    'on:request',
    'setViewport:1280x800',
    'evaluateOnNewDocument',
    'setUserAgent:true',
    'setExtraHTTPHeaders:de-DE,de;q=0.9',
  ]);
});

test('akzeptiereConsent: API, erster gefundener Knopf, Shadow DOM; meldet API und Knopf', async () => {
  const {akzeptiereConsent} = ladeMitStubs('./shared/browserSeite');
  browserEinstellung = {selektoren: ['button[class*="accept-all"]', 'a.cmplz-btn.cmplz-accept']};
  const page = await fakeBrowser().newPage();
  protokoll = [];
  const meldungen = [];
  const geklickt = await akzeptiereConsent(page, {
    beiApi: () => meldungen.push('api'),
    beiKnopf: (selektor) => meldungen.push(selektor),
  });
  assert.equal(geklickt, true);
  assert.deepEqual(meldungen, ['api', 'button[class*="accept-all"]']);
  assert.deepEqual(protokoll.filter((p) => p.startsWith('click:')), ['click:button[class*="accept-all"]']);
  assert.equal(protokoll.at(-1), 'evaluate:uc_shadow');

  browserEinstellung = {};
  const ohneBanner = await fakeBrowser().newPage();
  assert.equal(await akzeptiereConsent(ohneBanner), false, 'ohne Banner nichts geklickt');
});

test('rendereSeite: mit Überschrift kein Consent, HTML und Endadresse, Browser zu', async () => {
  const {rendereSeite} = ladeMitStubs('./shared/browserSeite');
  browserEinstellung = {selektoren: ['h1'], html: '<h1>Wein</h1>', endUrl: 'https://shop.example/wein?x=1'};
  const ergebnis = await rendereSeite('https://shop.example/wein');
  assert.deepEqual(ergebnis, {html: '<h1>Wein</h1>', endUrl: 'https://shop.example/wein?x=1', ueberschrift: true, consent: false});
  assert.ok(protokoll.indexOf('setRequestInterception:true') < protokoll.indexOf('goto:domcontentloaded:20000'));
  assert.ok(!protokoll.includes('evaluate:uc_api'), 'kein Consent nötig');
  assert.equal(protokoll.at(-1), 'close');
});

test('rendereSeite: ohne Überschrift Consent-Banner schließen und noch einmal warten', async () => {
  const {rendereSeite} = ladeMitStubs('./shared/browserSeite');
  browserEinstellung = {selektoren: ['#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll'], h1NachConsent: true, html: '<h1>Wein</h1>'};
  const ergebnis = await rendereSeite('https://shop.example/wein', {ueberschriftMs: 4000, nachConsentMs: 2500});
  assert.equal(ergebnis.ueberschrift, true);
  assert.equal(ergebnis.consent, true);
  assert.deepEqual(protokoll.filter((p) => p.startsWith('waitForSelector:h1')), ['waitForSelector:h1:4000', 'waitForSelector:h1:2500']);

  // Ohne Überschrift auch danach: HTML trotzdem, der Aufrufer prüft den Inhalt
  protokoll = [];
  browserEinstellung = {html: '<div id="root"></div>'};
  const ohne = await rendereSeite('https://shop.example/wein');
  assert.equal(ohne.ueberschrift, false);
  assert.equal(ohne.html, '<div id="root"></div>');
});

test('rendereSeite: HTML auf maxZeichen gekürzt', async () => {
  const {rendereSeite} = ladeMitStubs('./shared/browserSeite');
  browserEinstellung = {selektoren: ['h1'], html: 'x'.repeat(5000)};
  assert.equal((await rendereSeite('https://shop.example/wein', {maxZeichen: 100})).html.length, 100);
});

test('rendereSeite: Fehler werfen, der Browser wird trotzdem geschlossen', async () => {
  const {rendereSeite} = ladeMitStubs('./shared/browserSeite');
  for (const [fall, erwartet] of [
    [{gotoFehler: new Error('net::ERR_BLOCKED_BY_CLIENT')}, /ERR_BLOCKED_BY_CLIENT/],
    [{gotoFehler: Object.assign(new Error('Navigation timeout'), {name: 'TimeoutError'})}, /nicht geladen/],
    [{status: 403, html: '<p>Zugriff verweigert</p>'}, /Status 403/],
  ]) {
    protokoll = [];
    browserEinstellung = fall;
    await assert.rejects(rendereSeite('https://shop.example/wein'), erwartet);
    assert.equal(protokoll.at(-1), 'close', JSON.stringify(fall));
  }
  protokoll = [];
  browserEinstellung = {launchFehler: new Error('kein Chromium')};
  await assert.rejects(rendereSeite('https://shop.example/wein'), /kein Chromium/);
});

test('rendereSeite: Zeitbudget beendet hängende Navigation und schließt den Browser', async () => {
  const {rendereSeite} = ladeMitStubs('./shared/browserSeite');
  browserEinstellung = {gotoWartet: 60, selektoren: ['h1']};
  await assert.rejects(rendereSeite('https://shop.example/wein', {gesamtMs: 10}), {name: 'TimeoutError'});
  assert.equal(protokoll.at(-1), 'close');
  // Die Navigation endet später; danach geschieht auf der geschlossenen Seite nichts mehr.
  await new Promise((resolve) => echtesSetTimeout(resolve, 100));
  assert.equal(protokoll.at(-1), 'close');
  assert.ok(!protokoll.includes('content'));
});

test('rendereSeite: Browser startet erst nach Ablauf des Budgets: wird gleich wieder geschlossen', async () => {
  const {rendereSeite} = ladeMitStubs('./shared/browserSeite');
  browserEinstellung = {launchWartet: 60};
  await assert.rejects(rendereSeite('https://shop.example/wein', {gesamtMs: 10}), {name: 'TimeoutError'});
  assert.deepEqual(protokoll, ['launch']);
  await warteBis(() => protokoll.includes('close'));
  assert.deepEqual(protokoll, ['launch', 'close'], 'kein newPage, kein goto nach Ablauf');
});
