import { auth } from '../firebase';
import { melde } from './fehlerMeldung';

/**
 * Fehlerbehandlung eines Live-Abos (`onSnapshot`), die den Fehler auch meldet (fehlerMeldung.js). Danach ist das Abo zu Ende, und die meisten
 * Ansichten zeigen dann eine leere Liste, als gäbe es nichts: Ohne Meldung fiele das niemandem auf (Tech-Check M29).
 * Beim Abmelden lehnt Firestore laufende Abos ab, und Gäste dürfen manches von vornherein nicht lesen: Beides zählt nicht.
 *
 * @param {string} name - Name der Sammlung oder kurz, was fehlt; steht in der Meldung, also nie eine ID
 * @param {function(Error): void} [beiFehler] - was die Ansicht dann tut
 * @returns {function(Error): void}
 */
export const aboFehler = (name, beiFehler) => (fehler) => {
  if (auth?.currentUser?.isAnonymous === false) melde('zugriff', fehler, `${name}: ${fehler?.code || fehler}`);
  beiFehler?.(fehler);
};
