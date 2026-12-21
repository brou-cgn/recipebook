/**
 * Getränkeverwaltung: Wein-Analyse über einen Weblink (src/components/DrinkManagementPage.js).
 *
 * analysiereWeinUrl liest eine Händler- oder Weingutseite und lässt Gemini daraus Name, Art,
 * Herkunftsland, Rebsorte(n) und Geschmacksprofil (feste Liste) bestimmen. Gespeichert wird hier
 * nichts: Der Client füllt damit das Getränkeformular, die Person prüft und ändert die Angaben und
 * speichert selbst. Helfer (Seitentext, Prompt, Schema, Prüfung) stehen in shared/weinAnalyse.js.
 *
 * Gelesen wird zuerst einfach per HTTP. Liefert das keinen Inhalt (leere Hülle eines JavaScript-Shops,
 * Bot-Abwehr mit 403/429/503), rendert ein Headless-Chromium die Seite (shared/browserSeite.js). Scheitert
 * auch das, arbeitet die Analyse nur mit der Adresse.
 */

const {onCall, HttpsError} = require('firebase-functions/v2/https');
const {requireAiCaller} = require('../shared/auth');
const {ALLOWED_ORIGINS} = require('../shared/common');
const {checkRateLimit, getRateLimit} = require('../shared/rateLimit');
const {geminiApiKey} = require('../shared/secrets');
const {denkEinstellung, geminiGenerateContentRequest} = require('../shared/geminiConfig');
const {assertPublicUrl} = require('../shared/importSources');
const {abrufOeffentlich} = require('../shared/oeffentlicherAbruf');
const {rendereSeite} = require('../shared/browserSeite');
const {
  WEIN_ANALYSE_RESPONSE_SCHEMA,
  seitenTextAusHtml,
  baueWeinAnalysePrompt,
  pruefeWeinAnalyse,
} = require('../shared/weinAnalyse');

/**
 * Wie der Rezept-Webimport: Die Analyse ist ein Webimport (Knopf im Client nur mit dieser
 * Berechtigung) und zählt gegen dasselbe KI-Tageslimit (aiScanLimits).
 */
const WEIN_ANALYSE_FEATURES = ['webimport'];
const MAX_URL_LAENGE = 2000;
const ABRUF_TIMEOUT_MS = 15000;
const ABRUF_MAX_BYTES = 3 * 1024 * 1024;
const GEMINI_TIMEOUT_MS = 30000;
/**
 * Zeitbudget des Browsers (Start, Navigation 20 s, Überschrift, Consent). Schlimmster Fall je Aufruf:
 * Abruf 15 s + Browser 40 s + Gemini 30 s = 85 s; die Function hat 120 s, der Client wartet 130 s
 * (src/utils/weinAnalyseService.js).
 */
const BROWSER_BUDGET_MS = 40000;
/** Fehlerstatus, hinter denen meist eine Bot-Abwehr steckt, die ein echter Browser passieren kann. */
const BOT_ABWEHR_STATUS = new Set([403, 429, 503]);

const ANFRAGE_HEADER = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'de-DE,de;q=0.9,en;q=0.8',
};

/**
 * Einfacher Abruf per HTTP. Nicht lesbar (Fehlerstatus, kein HTML, Zeitüberschreitung, leere Hülle
 * eines JavaScript-Shops) heißt: leerer Text. Ein Ziel im internen Netz bricht den Aufruf ab.
 * @param {string} url
 * @return {Promise<{seitenText: string, endUrl: string, browserLohnt: boolean}>} browserLohnt: Ein
 *   echter Browser kann hier mehr sehen (leere Hülle oder Bot-Abwehr); nicht nach Zeitüberschreitung
 *   (sonst wartete die Person über eine Minute) und nicht bei Dateien wie PDF.
 */
async function leseEinfach(url) {
  try {
    const antwort = await abrufOeffentlich(url, {
      headers: ANFRAGE_HEADER,
      timeoutMs: ABRUF_TIMEOUT_MS,
      maxBytes: ABRUF_MAX_BYTES,
    });
    const endUrl = antwort.url || url;
    const typ = antwort.headers.get('content-type') || '';
    if (!antwort.ok || (!typ.includes('text/html') && !typ.includes('application/xhtml'))) {
      console.warn(`analysiereWeinUrl: Seite nicht lesbar (Status ${antwort.status})`);
      return {seitenText: '', endUrl, browserLohnt: BOT_ABWEHR_STATUS.has(antwort.status)};
    }
    const seitenText = seitenTextAusHtml(await antwort.text());
    if (!seitenText) console.warn('analysiereWeinUrl: Seite ohne Inhalt (leere Hülle, lädt per JavaScript)');
    return {seitenText, endUrl, browserLohnt: !seitenText};
  } catch (error) {
    if (error?.code === 'ZIEL_GESPERRT') {
      throw new HttpsError('invalid-argument', 'URL targets a disallowed host');
    }
    console.warn(`analysiereWeinUrl: Abruf fehlgeschlagen: ${error?.name || 'Fehler'}`);
    return {seitenText: '', endUrl: url, browserLohnt: false};
  }
}

/**
 * Rendert die Seite im Headless-Chromium (jede Anfrage nur an öffentliche Ziele, Consent-Banner,
 * Warten auf die Überschrift) und macht aus dem HTML Text. Jeder Fehler und eine weiterhin leere Seite
 * ergeben leeren Text: Die Analyse arbeitet dann mit der Adresse.
 * @param {string} url
 * @param {string} endUrl - Adresse nach den Weiterleitungen des einfachen Abrufs
 * @return {Promise<{seitenText: string, endUrl: string}>}
 */
async function leseImBrowser(url, endUrl) {
  const start = Date.now();
  try {
    const seite = await rendereSeite(url, {gesamtMs: BROWSER_BUDGET_MS});
    const seitenText = seitenTextAusHtml(seite.html);
    console.log(
        `analysiereWeinUrl: Browser ${seitenText ? 'mit Inhalt' : 'weiterhin ohne Inhalt'} ` +
        `(Überschrift=${seite.ueberschrift}, Consent=${seite.consent}, ${Date.now() - start} ms)`,
    );
    return seitenText ? {seitenText, endUrl: seite.endUrl || endUrl} : {seitenText: '', endUrl};
  } catch (error) {
    console.warn(`analysiereWeinUrl: Browser fehlgeschlagen: ${error?.name || 'Fehler'} (${Date.now() - start} ms)`);
    return {seitenText: '', endUrl};
  }
}

/**
 * Lädt die Seite und macht daraus Text: erst einfach, ohne Inhalt im Browser. Leerer Text heißt, die
 * Analyse arbeitet nur mit der Adresse.
 * @param {string} url
 * @return {Promise<{seitenText: string, endUrl: string, browser: boolean}>}
 */
async function leseSeite(url) {
  const einfach = await leseEinfach(url);
  if (einfach.seitenText || !einfach.browserLohnt) {
    return {seitenText: einfach.seitenText, endUrl: einfach.endUrl, browser: false};
  }
  return {...await leseImBrowser(url, einfach.endUrl), browser: true};
}

/**
 * Ein Gemini-Aufruf (JSON mit festem Schema).
 * @param {string} apiKey
 * @param {string} prompt
 * @return {Promise<object>} geprüfte Analyse
 */
async function frageGemini(apiKey, prompt) {
  const {url, headers} = geminiGenerateContentRequest(apiKey);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{parts: [{text: prompt}]}],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: WEIN_ANALYSE_RESPONSE_SCHEMA,
          thinkingConfig: denkEinstellung(),
        },
      }),
    });
    if (!response.ok) {
      console.error(`analysiereWeinUrl: Gemini antwortet ${response.status}`);
      throw new HttpsError('internal', 'Die KI hat nicht geantwortet. Bitte versuche es erneut.');
    }
    const data = await response.json();
    let geparst;
    try {
      geparst = JSON.parse(data?.candidates?.[0]?.content?.parts?.[0]?.text);
    } catch {
      geparst = null;
    }
    const analyse = pruefeWeinAnalyse(geparst);
    if (!analyse) {
      console.error('analysiereWeinUrl: Antwort von Gemini unbrauchbar');
      throw new HttpsError('internal', 'Die KI-Antwort war unbrauchbar. Bitte versuche es erneut.');
    }
    return analyse;
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    const zeit = error?.name === 'AbortError';
    console.error(`analysiereWeinUrl: Gemini nicht erreichbar: ${zeit ? 'Zeitüberschreitung' : error?.message}`);
    throw new HttpsError(zeit ? 'deadline-exceeded' : 'internal', 'Die KI hat nicht geantwortet. Bitte versuche es erneut.');
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Cloud Function: Wein oder Sekt über einen Weblink bestimmen.
 *
 * Eingabe: {url: string} (http/https, öffentliches Ziel). Rolle ab edit mit der Berechtigung
 * webimport (requireAiCaller), KI-Tageslimit wie beim Webimport (checkRateLimit, fail closed).
 *
 * Antwort: {erkannt, name, art, herkunftsland, rebsorten, geschmacksprofil, geschaetzt,
 * seiteGelesen, url, remainingRequests, dailyLimit}. `art` ist weisswein, rotwein, rose,
 * schaumwein, wein oder kein_wein; `geschmacksprofil` enthält nur ids aus der festen Liste.
 * `seiteGelesen: false` heißt, die Seite war nicht lesbar und alles stammt aus der Adresse.
 */
exports.analysiereWeinUrl = onCall(
    {
      secrets: [geminiApiKey],
      cors: ALLOWED_ORIGINS,
      invoker: 'public',
      maxInstances: 5,
      // Chromium für den Browser-Rückfall braucht mehr als 1,5 GB. Eine Anfrage je Instanz: Mit 2 GiB
      // ließe Cloud Run sonst bis zu 80 gleichzeitig zu, und mehrere Browser sprengten den Speicher.
      memory: '2GiB',
      concurrency: 1,
      // Schlimmster Fall 85 s (siehe BROWSER_BUDGET_MS)
      timeoutSeconds: 120,
    },
    async (request) => {
      if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Anmeldung erforderlich');
      }
      const url = typeof request.data?.url === 'string' ? request.data.url.trim() : '';
      if (!url || url.length > MAX_URL_LAENGE) {
        throw new HttpsError('invalid-argument', 'url muss eine Adresse mit höchstens 2000 Zeichen sein');
      }
      assertPublicUrl(url);
      const {userId, isAuthenticated, isAdmin, isModerator} = await requireAiCaller(request.auth, WEIN_ANALYSE_FEATURES);

      const apiKey = geminiApiKey.value();
      if (!apiKey) {
        console.error('analysiereWeinUrl: GEMINI_API_KEY ist nicht gesetzt');
        throw new HttpsError('failed-precondition', 'Der KI-Dienst ist nicht eingerichtet.');
      }

      const quota = await checkRateLimit(userId, isAuthenticated, isAdmin, isModerator);
      if (!quota.allowed) {
        const limit = getRateLimit(isAdmin, isAuthenticated, isModerator);
        throw new HttpsError(
            'resource-exhausted',
            `Tageslimit erreicht (${limit}/${limit} Anfragen). Versuche es morgen erneut.`,
        );
      }

      const {seitenText, endUrl, browser} = await leseSeite(url);
      const analyse = await frageGemini(apiKey, baueWeinAnalysePrompt({url: endUrl, seitenText}));
      console.log(
          `analysiereWeinUrl: Nutzer ${userId}, erkannt=${analyse.erkannt}, seiteGelesen=${Boolean(seitenText)}, ` +
          `browser=${browser}`,
      );
      return {
        ...analyse,
        seiteGelesen: Boolean(seitenText),
        url,
        remainingRequests: quota.remaining,
        dailyLimit: quota.limit,
      };
    },
);
