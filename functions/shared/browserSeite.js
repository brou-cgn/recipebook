/**
 * Seiten im Headless-Chromium (launchBrowser, @sparticuz/chromium über puppeteer-core) öffnen.
 *
 * Genutzt vom Rezeptimport (Bildschirmfoto in Phase 4 von runImportFromUrl, shared/importSources.js) und
 * von der Wein-Analyse (rendereSeite für Shops, deren rohes HTML nur eine leere Hülle ist,
 * handlers/getraenke.js). Jede Seite prüft jede ihrer Anfragen vorab: nur öffentliche Ziele
 * (schuetzeSeite, Tech-Check S28). Das gilt hier ohne Ausnahme, deshalb gibt es Seiten nur über
 * oeffneGeschuetzteSeite.
 *
 * puppeteer-core und Chromium lädt launchBrowser erst beim Aufruf (Kaltstart).
 */

const {launchBrowser} = require('../launchBrowser');
const {schuetzeSeite} = require('./oeffentlicherAbruf');

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

/** Zustimmen-Knöpfe gängiger Consent-Banner, in dieser Reihenfolge versucht; der erste gefundene zählt. */
const CONSENT_SELEKTOREN = [
  'button[data-testid="uc-accept-all-button"]', // Usercentrics (normales DOM)
  '#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll', // Cookiebot
  '.borlabs-cookie-btn-accept-all', // Borlabs Cookie
  'button[id*="accept"][id*="cookie"]', // allgemein
  'button[class*="accept-all"]', // allgemein
  'a.cmplz-btn.cmplz-accept', // Complianz
];

const warte = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Neue Seite im Browser: jede Anfrage nur an öffentliche Ziele (schuetzeSeite, vor allem anderen),
 * 1280 × 800, ohne webdriver-Kennzeichen, als Desktop-Chrome auf Deutsch.
 * @param {import('puppeteer-core').Browser} browser
 * @return {Promise<import('puppeteer-core').Page>}
 */
async function oeffneGeschuetzteSeite(browser) {
  const page = await browser.newPage();
  await schuetzeSeite(page);
  await page.setViewport({width: 1280, height: 800});
  // Das Automatisierungs-Kennzeichen verbergen, bevor Skripte der Seite laufen.
  await page.evaluateOnNewDocument(() => {
    Object.defineProperty(navigator, 'webdriver', {get: () => false});
  });
  await page.setUserAgent(USER_AGENT);
  // Sprache fest, sonst leiten Seiten je nach Standort um.
  await page.setExtraHTTPHeaders({'Accept-Language': 'de-DE,de;q=0.9'});
  return page;
}

/**
 * Consent-Banner schließen: zuerst die JavaScript-API von Usercentrics, dann der erste gefundene
 * Zustimmen-Knopf aus CONSENT_SELEKTOREN (je 800 ms gesucht), zuletzt Usercentrics im Shadow DOM.
 * Fehler werden geschluckt: Ohne Banner ist nichts zu tun.
 * @param {import('puppeteer-core').Page} page
 * @param {{beiApi?: function(): void, beiKnopf?: function(string): void}} [melde] - für Logzeilen des
 *   Aufrufers: beiApi nach dem API-Versuch, beiKnopf mit dem Selektor des geklickten Knopfs
 * @return {Promise<boolean>} true, wenn ein Knopf geklickt wurde
 */
async function akzeptiereConsent(page, {beiApi, beiKnopf} = {}) {
  try {
    await page.evaluate(() => {
      if (window.UC_UI && typeof window.UC_UI.acceptAllConsents === 'function') {
        window.UC_UI.acceptAllConsents();
      }
    });
    await warte(500);
    if (beiApi) beiApi();
  } catch {
    // keine Usercentrics-API
  }

  let geklickt = false;
  for (const selektor of CONSENT_SELEKTOREN) {
    try {
      await page.waitForSelector(selektor, {timeout: 800});
      await page.click(selektor);
      await warte(500);
      if (beiKnopf) beiKnopf(selektor);
      geklickt = true;
      break;
    } catch {
      // nächster Selektor
    }
  }

  // Usercentrics v3 liegt im Shadow DOM, den Selektoren nicht erreichen.
  try {
    await page.evaluate(() => {
      const host = document.querySelector('#usercentrics-root');
      if (host && host.shadowRoot) {
        const btn = host.shadowRoot.querySelector('button[data-testid="uc-accept-all-button"]');
        if (btn) btn.click();
      }
    });
    await warte(500);
  } catch {
    // kein Shadow DOM
  }
  return geklickt;
}

/**
 * Wartet auf ein Element; false statt Fehler, wenn es nicht kommt.
 * @param {import('puppeteer-core').Page} page
 * @param {string} selektor
 * @param {number} timeout
 * @return {Promise<boolean>}
 */
async function erscheint(page, selektor, timeout) {
  try {
    await page.waitForSelector(selektor, {timeout});
    return true;
  } catch {
    return false;
  }
}

/**
 * Rendert eine Seite, die ihren Inhalt per JavaScript lädt, und gibt ihr HTML zurück.
 *
 * Ablauf: Browser starten, geschützte Seite, Navigation bis domcontentloaded, auf die Überschrift (h1)
 * warten. Kommt sie nicht, Consent-Banner schließen und noch einmal kurz warten; ohne Überschrift kommt
 * das HTML trotzdem (der Aufrufer entscheidet, ob es Inhalt hat). Für alles zusammen gilt `gesamtMs`;
 * der Browser wird in jedem Fall geschlossen.
 *
 * Fehler (Start, Navigation abgebrochen oder blockiert, Fehlerseite, Fehlerstatus ohne Überschrift,
 * Zeitbudget) werfen. Eine Navigation, die nur zu lange lädt, gilt nicht als Fehler: Die Seite ist dann
 * meist schon nutzbar.
 * @param {string} url - geprüfte öffentliche Adresse
 * @param {object} [optionen]
 * @param {number} [optionen.gesamtMs=40000]
 * @param {number} [optionen.navigationMs=20000]
 * @param {number} [optionen.ueberschriftMs=5000] - erstes Warten auf h1
 * @param {number} [optionen.nachConsentMs=3000] - zweites Warten auf h1 nach dem Consent-Banner
 * @param {number} [optionen.maxZeichen=3145728] - so viel HTML höchstens
 * @return {Promise<{html: string, endUrl: string, ueberschrift: boolean, consent: boolean}>}
 */
async function rendereSeite(url, {
  gesamtMs = 40000,
  navigationMs = 20000,
  ueberschriftMs = 5000,
  nachConsentMs = 3000,
  maxZeichen = 3 * 1024 * 1024,
} = {}) {
  let browser = null;
  let beendet = false;

  const arbeit = async () => {
    const gestartet = await launchBrowser();
    if (beendet) {
      await gestartet.close().catch(() => {});
      throw new Error('Browser erst nach Ablauf der Zeit gestartet');
    }
    browser = gestartet;
    const page = await oeffneGeschuetzteSeite(browser);

    let antwort = null;
    try {
      antwort = await page.goto(url, {waitUntil: 'domcontentloaded', timeout: navigationMs});
    } catch (fehler) {
      // Nur zu lange geladen: weiter mit dem, was da ist. Abgebrochen oder blockiert: Fehler.
      if (fehler?.name !== 'TimeoutError') throw fehler;
    }
    if (!/^https?:/.test(page.url())) throw new Error('Seite nicht geladen');

    let ueberschrift = await erscheint(page, 'h1', ueberschriftMs);
    let consent = false;
    if (!ueberschrift) {
      consent = await akzeptiereConsent(page);
      ueberschrift = await erscheint(page, 'h1', nachConsentMs);
    }
    const status = typeof antwort?.status === 'function' ? antwort.status() : 0;
    if (status >= 400 && !ueberschrift) throw new Error(`Status ${status}`);
    if (ueberschrift) await warte(1000); // Details unter der Überschrift laden oft kurz danach

    const html = String(await page.content() || '').slice(0, maxZeichen);
    return {html, endUrl: page.url(), ueberschrift, consent};
  };

  let timer;
  const frist = new Promise((_, reject) => {
    timer = setTimeout(
        () => reject(Object.assign(new Error('Zeitbudget des Browsers überschritten'), {name: 'TimeoutError'})),
        gesamtMs,
    );
  });
  try {
    return await Promise.race([arbeit(), frist]);
  } finally {
    clearTimeout(timer);
    beendet = true;
    if (browser) await browser.close().catch(() => {});
  }
}

module.exports = {CONSENT_SELEKTOREN, oeffneGeschuetzteSeite, akzeptiereConsent, rendereSeite};
