/**
 * Kurzer Hinweis am unteren Rand statt alert() (Tech-Check S40, M15): von überall aufrufbar, auch aus
 * src/utils. Gezeigt wird er vom einen HinweisAnzeige-Element in src/index.js, das neben der App steht
 * und deshalb in jeder Ansicht gilt. Es gibt höchstens einen Hinweis; ein neuer ersetzt den alten.
 *
 *   zeigeHinweis(t('fehlerSpeichern'), { art: 'fehler' });
 *   zeigeHinweis(langeListe, { bleibt: true }); // steht, bis ihn jemand schließt
 */
let aktuell = null;
let laufendeNummer = 0;
const zuhoerer = new Set();

const melden = () => zuhoerer.forEach((fn) => fn());

/**
 * @param {string} text - schon in der geltenden Sprache; Zeilenumbrüche bleiben
 * @param {{art?: 'hinweis'|'laeuft'|'fertig'|'fehler', symbol?: 'drucken', bleibt?: boolean, aktion?: {text: string, tue: () => void}}} [optionen]
 *   `art`: Symbol und Farbe (UndoSnackbar), `symbol`: ein anderes Symbol. `bleibt`: geht nicht von selbst weg,
 *   für Texte, die man in Ruhe lesen muss. `aktion`: Knopf statt „OK“, der den Hinweis schließt und `tue` ausführt
 */
export function zeigeHinweis(text, { art = 'hinweis', symbol, bleibt = false, aktion = null } = {}) {
  if (!text) return;
  laufendeNummer += 1;
  aktuell = { nummer: laufendeNummer, text: String(text), art, symbol, bleibt, aktion };
  melden();
}

export function schliesseHinweis() {
  if (!aktuell) return;
  aktuell = null;
  melden();
}

/** Für useSyncExternalStore: liefert die Abmeldung. */
export function abonniereHinweis(fn) {
  zuhoerer.add(fn);
  return () => zuhoerer.delete(fn);
}

/** @returns {{nummer: number, text: string, art: string, symbol: string|undefined, bleibt: boolean, aktion: Object|null}|null} dasselbe Objekt, solange sich nichts ändert */
export const aktuellerHinweis = () => aktuell;

/**
 * Wie lange ein Hinweis stehen bleibt: Zeit zum Lesen, mindestens 6 Sekunden (wie „Rückgängig“),
 * höchstens 15.
 */
export const hinweisDauer = (text) => Math.min(15000, Math.max(6000, 2500 + String(text || '').length * 60));
