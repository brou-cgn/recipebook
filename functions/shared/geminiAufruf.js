/**
 * Der einzige Weg zu Gemini (Tech-Check F16): Anfrage, Zeitlimit, Fehler und Text der Antwort. Bis Dezember 2026 stand
 * das in zwölf Kopien, dazu ein SDK nur für die Nährwerte. Jeder Aufruf nennt seinen Zweck (KI_ZWECKE), denn hier
 * wird auch der Verbrauch gezählt (Tech-Check F30, kiVerbrauch.js).
 */

const {HttpsError} = require('firebase-functions/v2/https');
const {antwortendesModell, denkEinstellung, geminiGenerateContentRequest} = require('./geminiConfig');
const {KI_ZWECKE, zaehleKiVerbrauch} = require('./kiVerbrauch');

/**
 * Warum keine Antwort kam. `art`: 'status' (Gemini lehnt ab, `status` ist der HTTP-Code), 'zeit' (Zeitlimit), 'netz'
 * (nicht erreichbar) oder 'leer' (Antwort ohne Text). Die Meldung nennt den Grund und gehört ins Protokoll.
 */
class GeminiFehler extends Error {
  constructor(art, meldung, status = null) {
    super(meldung);
    this.name = 'GeminiFehler';
    this.art = art;
    this.status = status;
  }
}

/** Text der Antwort. Gedanken des Modells gehören nicht dazu. */
const antwortText = (data) => (data?.candidates?.[0]?.content?.parts ?? [])
    .filter((teil) => !teil?.thought).map((teil) => teil?.text ?? '').join('');

/**
 * Fragt Gemini. Die Denkstufe kommt vom Modell der Aufgabe (geminiConfig.js).
 * @param {string} apiKey
 * @param {object} anfrage
 * @param {string} anfrage.zweck - Schlüssel aus KI_ZWECKE
 * @param {'import'|'text'} [anfrage.aufgabe='text'] - welches Modell
 * @param {Array<object>} anfrage.contents
 * @param {object} [anfrage.antwort] - weitere Felder von generationConfig, etwa responseSchema
 * @param {number} [anfrage.hoechstensMs] - Zeitlimit; ohne gilt nur das der Function
 * @return {Promise<{text: string, modell: string, modellAntwort: (string|null)}>} text: leer, wenn die Antwort keinen
 *   enthält; modell: das angefragte, modellAntwort: das antwortende Modell
 * @throws {GeminiFehler}
 */
async function frageGemini(apiKey, {zweck, aufgabe = 'text', contents, antwort = {}, hoechstensMs = null}) {
  if (!KI_ZWECKE[zweck]) throw new Error(`Unbekannter Zweck eines KI-Aufrufs: ${zweck}`);
  const {url, headers, modell} = geminiGenerateContentRequest(apiKey, aufgabe);
  const controller = new AbortController();
  const timer = hoechstensMs === null ? null : setTimeout(() => controller.abort(), hoechstensMs);
  let data = null;
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({contents, generationConfig: {...antwort, thinkingConfig: denkEinstellung(aufgabe)}}),
    });
    if (!response.ok) {
      const fehler = await response.json().catch(() => null);
      throw new GeminiFehler('status', fehler?.error?.message || response.statusText || 'ohne Meldung', response.status);
    }
    data = await response.json();
  } catch (error) {
    if (error instanceof GeminiFehler) throw error;
    if (error?.name === 'AbortError') throw new GeminiFehler('zeit', 'Zeitüberschreitung');
    throw new GeminiFehler('netz', error?.message || 'nicht erreichbar');
  } finally {
    clearTimeout(timer);
    await zaehleKiVerbrauch(zweck, modell, data);
  }
  return {text: antwortText(data), modell, modellAntwort: antwortendesModell(data)};
}

/**
 * JSON der Antwort. Trotz JSON-Modus steht es manchmal in einem Codeblock oder nach einem Vorspann.
 * @param {string} text
 * @return {*}
 * @throws {GeminiFehler|SyntaxError} 'leer' ohne Text, SyntaxError ohne lesbares JSON
 */
function leseJson(text) {
  if (!text?.trim()) throw new GeminiFehler('leer', 'Antwort ohne Text');
  try {
    return JSON.parse(text);
  } catch (error) {
    const objekt = text.match(/\{[\s\S]*\}/);
    if (!objekt) throw error;
    return JSON.parse(objekt[0]);
  }
}

/**
 * Kurzer Grund eines Fehlers fürs Protokoll, etwa „antwortet 503: overloaded“. Von einer unlesbaren Antwort ohne ihren
 * Text: JSON.parse zitiert den Anfang, und der gehört nicht ins Protokoll.
 * @param {*} error
 * @return {string}
 */
function fehlerGrund(error) {
  if (error instanceof SyntaxError) return 'antwortet ohne lesbares JSON';
  const meldung = String(error?.message || error || 'unbekannter Fehler').replace(/\s+/g, ' ').trim();
  const kurz = meldung.length > 200 ? `${meldung.slice(0, 200)}…` : meldung;
  return error?.art === 'status' ? `antwortet ${error.status}: ${kurz}` : kurz;
}

/**
 * Fehler einer KI-Abfrage als HttpsError. Die Meldung ist ein deutscher Satz, den die App übersetzt; den Grund von
 * Google trägt `details.grund` (die Mail des KI-Importer-Tests nennt ihn).
 * @param {*} error - aus frageGemini, leseJson oder schon ein HttpsError
 * @param {string} wo - Name der Function oder des Schritts, fürs Protokoll
 * @return {HttpsError}
 */
function alsHttpsError(error, wo) {
  if (error instanceof HttpsError) return error;
  const grund = fehlerGrund(error);
  console.error(`${wo}: Gemini: ${grund}`);
  // Weder von Gemini noch beim Lesen der Antwort: ein Fehler im Code, mit Stapel ins Protokoll
  if (!(error instanceof GeminiFehler || error instanceof SyntaxError)) console.error(error);
  const fehler = (code, meldung) => new HttpsError(code, meldung, {grund});
  if (error instanceof SyntaxError) {
    return fehler('invalid-argument', 'Die KI-Antwort war unbrauchbar. Bitte versuche es erneut.');
  }
  if (error?.status === 429) {
    return fehler('resource-exhausted', 'Die KI-API ist momentan ausgelastet. Bitte versuche es in einigen Minuten erneut.');
  }
  if (error?.art === 'zeit') return fehler('deadline-exceeded', 'Zeitüberschreitung. Bitte versuche es erneut.');
  const voruebergehend = error?.art === 'netz' || [502, 503, 504].includes(error?.status);
  return fehler(voruebergehend ? 'unavailable' : 'internal', 'Die KI hat nicht geantwortet. Bitte versuche es erneut.');
}

module.exports = {GeminiFehler, frageGemini, leseJson, fehlerGrund, alsHttpsError};
