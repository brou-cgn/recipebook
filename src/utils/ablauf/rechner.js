/**
 * Startet den Planer im Web Worker. Geht das nicht (alter Browser, Datei ohne Netz nicht im Cache), rechnet er in der
 * Seite: Die Oberfläche steht dann so lange still, das Ergebnis ist dasselbe. In Jest gibt es keinen Worker
 * (config/jest/workerStub.js), dort läuft immer dieser zweite Weg.
 */
import AblaufWorker from './planer.worker.js?worker';

const inDerSeite = async (eingabe, jetzt) => (await import('./planeAbend')).planeAbend(eingabe, jetzt);

/**
 * @param {object} eingabe - für planeAblauf
 * @param {number|null} [jetzt] - siehe planeAbend
 * @returns {Promise<object>} Ergebnis von planeAbend
 */
export function rechneAblauf(eingabe, jetzt = null) {
  let worker;
  try {
    worker = new AblaufWorker();
  } catch {
    return inDerSeite(eingabe, jetzt);
  }
  return new Promise((resolve, reject) => {
    worker.onmessage = ({ data }) => {
      worker.terminate();
      resolve(data);
    };
    worker.onerror = () => {
      worker.terminate();
      inDerSeite(eingabe, jetzt).then(resolve, reject);
    };
    worker.postMessage({ eingabe, jetzt });
  });
}
