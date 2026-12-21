/**
 * Gemini-Modell und Aufrufdaten an einer Stelle (Tech-Check F16). Vorher stand der
 * Modellname an sieben Stellen und der API-Key als URL-Parameter in sechs selbst
 * gebauten fetch-Aufrufen. Ein Modellwechsel geschieht hier.
 * Ohne Abhängigkeiten, damit jede Datei es laden kann (auch nutritionNormalization.js).
 */

// Tech-Check F29: Bis 21.12.2026 stand hier gemini-2.5-flash. Google hat es zum 01.12.2026
// abgekündigt und leitet Anfragen seitdem still auf gemini-3.5-flash-lite um. Der Name hier
// ist also das Modell, das schon seit dem 01.12. antwortet. Abschaltdatum laut Google
// (Stand 21.12.2026): keins angekündigt, https://aistudio.google.com/docs/deprecations
const GEMINI_MODEL = 'gemini-3.5-flash-lite';

// Keine Sampling-Parameter (temperature, topK, topP) setzen: Ab Gemini 3.5 Flash-Lite sind
// sie abgekündigt, Google empfiehlt, sie aus allen Anfragen zu entfernen. topK und Werte
// außerhalb des Bereichs beantwortet die API mit 400, künftige Modelle womöglich jeden Wert.
// Geprüft in geminiConfig.test.js.

// JSON-Modus (responseMimeType: 'application/json') gibt es nur in v1beta. @google/genai
// ab 3.x schickt ohne Angabe an v1 und bekommt dann „JSON mode is not enabled for api
// version v1“ (400) – das legte alle Nährwert-Aufrufe über das SDK lahm (Tech-Check F22).
const GEMINI_API_VERSION = 'v1beta';

/**
 * URL und Header für einen generateContent-Aufruf über REST. Der API-Key steht im
 * Header x-goog-api-key statt in der URL, damit er nicht mit geloggten URLs mitläuft.
 * @param {string} apiKey - Gemini API key
 * @return {{url: string, headers: object}}
 */
function geminiGenerateContentRequest(apiKey) {
  return {
    url: `https://generativelanguage.googleapis.com/${GEMINI_API_VERSION}/models/${GEMINI_MODEL}:generateContent`,
    headers: {'Content-Type': 'application/json', 'x-goog-api-key': apiKey},
  };
}

/**
 * Das Modell, das tatsächlich geantwortet hat, zum Mitspeichern an Ergebnissen. Google kann
 * Anfragen auf ein anderes Modell umleiten; die REST-Antwort nennt es in `modelVersion`.
 * Fehlt die Angabe, bleibt der eingestellte Name.
 * @param {*} data - geparste Antwort von generateContent
 * @return {string}
 */
function antwortendesModell(data) {
  const name = typeof data?.modelVersion === 'string' ? data.modelVersion.trim() : '';
  return name && name.length <= 100 ? name : GEMINI_MODEL;
}

module.exports = {GEMINI_MODEL, GEMINI_API_VERSION, geminiGenerateContentRequest, antwortendesModell};
