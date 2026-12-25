/**
 * Gemini-Modelle und Aufrufdaten an einer Stelle (Tech-Check F16). Vorher stand der
 * Modellname an sieben Stellen und der API-Key als URL-Parameter in sechs selbst
 * gebauten fetch-Aufrufen. Ein Modellwechsel geschieht hier.
 * Ohne Abhängigkeiten, damit jede Datei es laden kann (auch nutritionNormalization.js).
 */

// Modelle je Aufgabe (Tech-Check F29). Gewählt am 21.12.2026 nach einem Vergleich an echten Importen
// (Webseite, Foto, Video; je Quelle zwei Läufe je Modell, bewertet nach Zutaten, Mengen, Schritten
// und Zeiten): gemini-3.8-flash mit Denkstufe LOW kam auf 111 von 112 Punkten, gemini-3.5-flash-lite
// auf 100. Für Textaufgaben (Übersetzung, Nährwerte, Weinprofil, Umformulieren, Abwandlung, Wein aus
// Link) bleibt gemini-3.5-flash-lite: günstiger, und Google nennt es ausdrücklich für Übersetzung und
// JSON-Extraktion. Das Ablaufprofil rechnet seit dem 25.12.2026 mit dem Modell des Imports: Von 42 Rezepten,
// in denen Handarbeit fehlte, fehlte sie nach einer neuen Schätzung noch in 10 (3.5 Flash-Lite) und in 1 (3.8 Flash).
//
// Je Modell:
// - denkstufe: generationConfig.thinkingConfig.thinkingLevel. Ausdrücklich gesetzt, weil die
//   Voreinstellung je Modell anders ist (3.5 Flash-Lite MINIMAL, 3.8 Flash MEDIUM) und Denk-Tokens
//   zu maxOutputTokens zählen: Mehr Denken kann Antworten abschneiden. 3.8 Flash kennt kein MINIMAL.
// - abschaltung: Abschaltdatum laut Google als 'JJJJ-MM-TT', null = nicht angekündigt.
// - geprueftAm: wann zuletzt in https://aistudio.google.com/docs/deprecations nachgesehen.
// Die nächtliche Recalc-Mail nennt beides und warnt 60 Tage vor der Abschaltung oder wenn die
// letzte Prüfung älter als 90 Tage ist (shared/modellHinweis.js). Nach dem Nachsehen geprueftAm
// hier aktualisieren, auch wenn sich sonst nichts ändert.
const GEMINI_MODELLE = Object.freeze({
  import: Object.freeze({
    name: 'gemini-3.8-flash',
    denkstufe: 'LOW',
    abschaltung: null,
    geprueftAm: '2026-12-21',
    zweck: 'Rezeptimport (Foto, Webseite, Text, Video), Ablaufprofil',
  }),
  text: Object.freeze({
    name: 'gemini-3.5-flash-lite',
    denkstufe: 'MINIMAL',
    abschaltung: null,
    geprueftAm: '2026-12-21',
    zweck: 'Textaufgaben (Übersetzung, Nährwerte, Weinprofil, Umformulieren, Abwandlung, Wein aus Link)',
  }),
});

// Standardmodell (Textaufgaben). Bis 21.12.2026 stand hier gemini-2.5-flash, von Google zum 01.12.2026
// abgekündigt und seitdem still auf gemini-3.5-flash-lite umgeleitet.
const GEMINI_MODEL = GEMINI_MODELLE.text.name;
const GEMINI_IMPORT_MODEL = GEMINI_MODELLE.import.name;

// Keine Sampling-Parameter (temperature, topK, topP) setzen: Ab Gemini 3.5 Flash-Lite sind
// sie abgekündigt, Google empfiehlt, sie aus allen Anfragen zu entfernen. topK und Werte
// außerhalb des Bereichs beantwortet die API mit 400, künftige Modelle womöglich jeden Wert.
// Geprüft in geminiConfig.test.js.

// JSON-Modus (responseMimeType: 'application/json') gibt es nur in v1beta. @google/genai
// ab 3.x schickt ohne Angabe an v1 und bekommt dann „JSON mode is not enabled for api
// version v1“ (400) – das legte alle Nährwert-Aufrufe über das SDK lahm (Tech-Check F22).
const GEMINI_API_VERSION = 'v1beta';

/**
 * Das Modell für eine Aufgabe.
 * @param {'import'|'text'} [aufgabe='text']
 * @return {{name: string, denkstufe: string, abschaltung: (string|null), geprueftAm: string, zweck: string}}
 */
function modellFuer(aufgabe = 'text') {
  const modell = GEMINI_MODELLE[aufgabe];
  if (!modell) throw new Error(`Unbekannte KI-Aufgabe: ${aufgabe}`);
  return modell;
}

/**
 * thinkingConfig für generationConfig (REST und @google/genai): die Denkstufe des Modells der Aufgabe.
 * @param {'import'|'text'} [aufgabe='text']
 * @return {{thinkingLevel: string}}
 */
function denkEinstellung(aufgabe = 'text') {
  return {thinkingLevel: modellFuer(aufgabe).denkstufe};
}

/**
 * URL und Header für einen generateContent-Aufruf über REST. Der API-Key steht im
 * Header x-goog-api-key statt in der URL, damit er nicht mit geloggten URLs mitläuft.
 * @param {string} apiKey - Gemini API key
 * @param {'import'|'text'} [aufgabe='text'] - welches Modell (GEMINI_MODELLE)
 * @return {{url: string, headers: object, modell: string}} modell: der angefragte Modellname
 */
function geminiGenerateContentRequest(apiKey, aufgabe = 'text') {
  const {name} = modellFuer(aufgabe);
  return {
    url: `https://generativelanguage.googleapis.com/${GEMINI_API_VERSION}/models/${name}:generateContent`,
    headers: {'Content-Type': 'application/json', 'x-goog-api-key': apiKey},
    modell: name,
  };
}

/**
 * Das Modell, das tatsächlich geantwortet hat, zum Mitspeichern als `modellAntwort` neben dem
 * angefragten `modell`. Google kann Anfragen auf ein anderes Modell umleiten (so geschehen mit
 * gemini-2.5-flash ab 01.12.2026); die REST-Antwort nennt es in `modelVersion`.
 * @param {*} data - geparste Antwort von generateContent
 * @return {string|null} null, wenn die Antwort kein Modell nennt
 */
function antwortendesModell(data) {
  const name = typeof data?.modelVersion === 'string' ? data.modelVersion.trim() : '';
  return name && name.length <= 100 ? name : null;
}

module.exports = {
  GEMINI_MODELLE,
  GEMINI_MODEL,
  GEMINI_IMPORT_MODEL,
  GEMINI_API_VERSION,
  modellFuer,
  denkEinstellung,
  geminiGenerateContentRequest,
  antwortendesModell,
};
