import { useSyncExternalStore } from 'react';

/**
 * Eine Übung über mehrere Schritte (.claude/skills/onboarding-videos/regeln.md, R12): Im Kochmodus nimmt das Mitglied ein zweites
 * Rezept dazu und wechselt zurück. Dazwischen liegen drei Schritte, und die Kochsitzung speichert in keinem davon. Das Zeichen an der
 * Stelle (uebung.js) reicht dafür nicht: Es gilt nur, solange ein Schritt seine Stelle zeigt.
 *
 * Solange ein Schritt mit `uebungslauf` dran ist (SeitenEinfuehrung.js), läuft die Übung dieses Namens. Nennt der nächste Schritt
 * denselben, läuft sie ohne Pause weiter. Die Seite fragt mit `useUebungslauf` danach und räumt auf, sobald sie endet: auch nach
 * „Überspringen“.
 *
 * Ohne Einführung läuft keine Übung.
 */
const laufende = new Set();
const hoerer = new Set();

const melde = () => hoerer.forEach((rufe) => rufe());

const abonniere = (rufe) => {
  hoerer.add(rufe);
  return () => hoerer.delete(rufe);
};

/** @param {string} name - Name der Übung, wie der Schritt ihn in `uebungslauf` nennt */
export function beginneUebungslauf(name) {
  laufende.add(name);
  melde();
}

/** @param {string} name */
export function beendeUebungslauf(name) {
  laufende.delete(name);
  melde();
}

/**
 * @param {string} name - Name der Übung
 * @returns {boolean} ob eine Einführung sie gerade laufen lässt
 */
export const useUebungslauf = (name) => useSyncExternalStore(abonniere, () => laufende.has(name));
