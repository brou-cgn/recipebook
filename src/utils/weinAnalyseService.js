/**
 * Wein-Analyse über einen Weblink (Getränkeverwaltung): ruft die Cloud Function analysiereWeinUrl
 * (functions/handlers/getraenke.js) auf. Eigene Datei, damit die Getränkeseite nicht den ganzen
 * Web-Import-Service mitlädt (wie callableErrors.js, Tech-Check P2).
 */
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase';
import { getCallableErrorDetails } from './callableErrors';

// Länger als die 120 s der Function (die im schlimmsten Fall einen Browser startet, 85 s): So kommt deren
// Fehlermeldung an, statt dass der Client vorher mit deadline-exceeded abbricht. Standard wären 70 s.
export const ANALYSE_TIMEOUT_MS = 130000;

// Fehlercodes der Callable → Grund für den Text analyseFehler_<grund> in src/i18n/texte/getraenke.js
const GRUENDE = {
  unauthenticated: 'anmeldung',
  'permission-denied': 'berechtigung',
  'resource-exhausted': 'tageslimit',
  'invalid-argument': 'adresse',
  'deadline-exceeded': 'zeit',
  'failed-precondition': 'dienst',
};

/**
 * Lässt die KI einen Wein oder Sekt über seinen Weblink bestimmen.
 * @param {string} url - geprüfte Adresse (httpUrlAusEingabe in importUrl.js)
 * @returns {Promise<{erkannt: boolean, name: string, art: string, herkunftsland: string, rebsorten: string[],
 *   geschmacksprofil: string[], geschaetzt: boolean, seiteGelesen: boolean, url: string}>}
 * @throws {Error} mit `grund` (anmeldung, berechtigung, tageslimit, adresse, zeit, dienst, allgemein)
 */
export async function analysiereWeinUrl(url) {
  try {
    const ergebnis = await httpsCallable(functions, 'analysiereWeinUrl', { timeout: ANALYSE_TIMEOUT_MS })({ url });
    return ergebnis.data;
  } catch (error) {
    const { code } = getCallableErrorDetails(error);
    const fehler = new Error(`Wein-Analyse fehlgeschlagen (${code || 'unbekannt'})`, { cause: error });
    fehler.grund = GRUENDE[code] || 'allgemein';
    throw fehler;
  }
}
