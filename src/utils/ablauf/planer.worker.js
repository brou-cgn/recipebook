/** Rechnet neben der Oberfläche: Bei einem großen Menü dauert die Suche auf dem Handy mehrere Sekunden. */
import { erledige } from './auftraege';

globalThis.onmessage = ({ data: { nummer, art, daten } }) => {
  globalThis.postMessage({ nummer, ergebnis: erledige(art, daten) });
};
