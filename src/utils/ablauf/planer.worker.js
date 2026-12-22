/** Rechnet den Plan neben der Oberfläche: Bei einem großen Menü dauert die Suche auf dem Handy mehrere Sekunden. */
import { planeAbend } from './planeAbend';

globalThis.onmessage = ({ data }) => {
  globalThis.postMessage(planeAbend(data.eingabe, data.jetzt));
};
