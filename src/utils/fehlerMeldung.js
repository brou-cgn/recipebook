/**
 * Meldet Fehler, die sonst nur in der Konsole des Geräts stünden (Tech-Check M29). Die Function meldeFehler zählt sie, die tägliche Mail an
 * die Admins zeigt sie. Dieses Modul ist der erste Import in src/index.js: Es hört schon zu, wenn der Rest der App noch startet.
 *
 * Mit geht: Fehlerart, Ansicht, Fehlertext, Stelle im Programm und App-Version. Nie wer angemeldet ist und nie die Adresse der Seite.
 * Der Text kann trotzdem Inhalte tragen, der Server bereinigt ihn vor dem Speichern (functions/shared/fehlerText.js). Fehlerarten und
 * Ansichten stehen in functions/shared/fehlerListen.js, Unbekanntes zählt dort als „sonstige“.
 */

const SPEICHER = 'fehlerMeldungen';
const JE_TAG = 10;
// Eine Flut gleicher Art soll keinen Absturz verdrängen
const JE_ART = 3;
const MAX_TEXT = 500;

const projekt = process.env.REACT_APP_FIREBASE_PROJECT_ID;
const ADRESSE = process.env.REACT_APP_USE_EMULATORS === 'true'
  ? `http://127.0.0.1:5001/${projekt}/us-central1/meldeFehler`
  : `https://us-central1-${projekt}.cloudfunctions.net/meldeFehler`;

let ansicht = 'start';
/** Welche Ansicht gerade zu sehen ist, als fester Name ohne ID (ANSICHTEN in functions/shared/fehlerListen.js) */
export const merkeAnsicht = (name) => { ansicht = name; };

// Was heute schon gemeldet ist. Bleibt der Speicher des Geräts zu, gilt der Stand dieser Seite.
let heute = {};
function darfMelden(art, schluessel) {
  try {
    heute = JSON.parse(localStorage.getItem(SPEICHER)) || heute;
  } catch { /* gesperrt */ }
  const tag = new Date().toDateString();
  const liste = heute.tag === tag ? heute.liste : [];
  if (liste.length >= JE_TAG || liste.includes(schluessel) || liste.filter((eintrag) => eintrag.startsWith(art)).length >= JE_ART) return false;
  heute = { tag, liste: [...liste, schluessel] };
  try {
    localStorage.setItem(SPEICHER, JSON.stringify(heute));
  } catch { /* voll */ }
  return true;
}

const gemeldet = new WeakSet();

/**
 * Meldet einen Fehler, denselben nur einmal am Tag. Nur in der gebauten App.
 * @param {'absturz'|'ladefehler'|'skript'|'versprechen'|'zugriff'|'richtlinie'} art
 * @param {*} fehler - meist ein Error, nach einem abgelehnten Promise auch alles andere
 * @param {string} [text] - statt Name und Text des Fehlers
 */
export function melde(art, fehler, text = `${fehler?.name || 'Error'}: ${fehler?.message ?? fehler}`) {
  // Abgebrochen hat die App selbst. Ein Fehler kann auf zwei Wegen ankommen, erst als Ladefehler, dann in der Fehlergrenze.
  if (process.env.NODE_ENV !== 'production' || fehler?.name === 'AbortError' || gemeldet.has(fehler)) return;
  if (fehler instanceof Object) gemeldet.add(fehler);
  if (!darfMelden(art, `${art}|${ansicht}|${text.slice(0, 80)}`)) return;
  const stelle = String(fehler?.stack).match(/[\w.-]+\.js:\d+:\d+/g)?.slice(0, 3);
  // Als einfache Anfrage ohne Cookie: Die Antwort ist leer, niemand liest sie
  fetch(ADRESSE, {
    method: 'POST',
    mode: 'no-cors',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    keepalive: true,
    body: JSON.stringify({
      art, ansicht, text: text.slice(0, MAX_TEXT), stelle, version: process.env.REACT_APP_VERSION, finger: navigator.maxTouchPoints > 1,
    }),
  }).catch(() => {});
}

window.addEventListener('vite:preloadError', ({ payload }) => melde('ladefehler', payload));
window.addEventListener('unhandledrejection', ({ reason }) => melde('versprechen', reason));
window.addEventListener('error', ({ error, message }) => {
  // Fremde Skripte ohne Angaben und ein Hinweis des Browsers, der keiner Behebung bedarf
  if (error || !/^(Script error|ResizeObserver)/.test(message)) melde('skript', error || message);
});

// Was gegen die Content-Security-Policy verstößt (firebase.json, Tech-Check M5): welche Regel und welcher Host, nie die ganze Adresse.
// Erweiterungen des Browsers gehören nicht zur App.
window.addEventListener('securitypolicyviolation', ({ effectiveDirective, blockedURI, sourceFile, lineNumber, columnNumber }) => {
  if ([blockedURI, sourceFile].some((adresse) => /^[\w-]+-extension\b/.test(adresse))) return;
  const host = blockedURI.replace(/^\w+:\/\//, '').split(/[/?#:]/)[0];
  melde('richtlinie', { stack: `${sourceFile}:${lineNumber}:${columnNumber}` }, `${effectiveDirective} ${host}`);
});
