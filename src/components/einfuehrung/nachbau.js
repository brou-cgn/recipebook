import { useSyncExternalStore } from 'react';

/**
 * Eine nachgebaute Stelle in einer Einführung (.claude/skills/onboarding-videos/regeln.md, R14): Manche Stelle hat eine Seite erst,
 * wenn es Daten dafür gibt; den Knopf „Zum Tagesmenü“ im Kochatelier erst mit einem gemeinsamen Kandidaten. Ein neues Mitglied
 * sähe sie in der Einführung nie. Solange ein Schritt mit `nachbau` dran ist (SeitenEinfuehrung.js), zeigt die Seite die Stelle
 * deshalb trotzdem: dasselbe Element an seinem Platz, nur ohne Wirkung.
 *
 * Die Seite fragt mit `useNachbau` danach und zeichnet die Stelle selbst. So ist sie von der echten nicht zu unterscheiden, und was
 * sich nach ihr richtet (ein Nachbarknopf rückt), tut es wie im Betrieb.
 *
 * Ohne Einführung ist keine Stelle gefragt, und die Seite zeigt nur, was sie wirklich hat.
 */
const gefragt = new Set();
const hoerer = new Set();

const melde = () => hoerer.forEach((rufe) => rufe());

const abonniere = (rufe) => {
  hoerer.add(rufe);
  return () => hoerer.delete(rufe);
};

/** @param {string} name - Name der Stelle, wie der Schritt ihn in `nachbau` nennt */
export function zeigeNachbau(name) {
  gefragt.add(name);
  melde();
}

/** @param {string} name */
export function verbergeNachbau(name) {
  gefragt.delete(name);
  melde();
}

/**
 * @param {string} name - Name der Stelle
 * @returns {boolean} ob eine Einführung die Stelle gerade zeigt, auch wenn die Seite sie noch nicht hat
 */
export const useNachbau = (name) => useSyncExternalStore(abonniere, () => gefragt.has(name));
