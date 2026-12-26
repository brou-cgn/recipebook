/** Was die Oberfläche vom Planer wissen will; läuft im Worker (planer.worker.js), notfalls in der Seite (rechner.js). */
import { aendereAblauf } from './aendern';
import { findeZeiten, legeAufgabe } from './aufgabe';
import { aendereDauer } from './dauer';
import { planeAbend } from './planeAbend';
import { spielraum, verschiebe } from './verschieben';

const AUFTRAEGE = {
  plane: ({ eingabe, jetzt }) => planeAbend(eingabe, jetzt),
  spielraum: ({ eingabe, bisher, wen, jetzt }) => spielraum(eingabe, bisher, wen, { jetzt }),
  verschiebe: ({ eingabe, bisher, wen, von, jetzt }) => verschiebe(eingabe, bisher, wen, von, { jetzt }),
  dauer: aendereDauer,
  zeiten: findeZeiten,
  aufgabe: legeAufgabe,
  aendere: ({ eingabe, bisher, jetzt }) => aendereAblauf(eingabe, bisher, { jetzt }),
};

/** @param {string} art - Name eines Auftrags oben @param {object} daten */
export const erledige = (art, daten) => AUFTRAEGE[art](daten);
