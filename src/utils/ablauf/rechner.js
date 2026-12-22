/**
 * Startet den Planer im Web Worker. Geht das nicht (alter Browser, Datei ohne Netz nicht im Cache), rechnet er in der
 * Seite: Die Oberfläche steht dann so lange still, das Ergebnis ist dasselbe. In Jest gibt es keinen Worker
 * (config/jest/workerStub.js), dort läuft immer dieser zweite Weg.
 */
import AblaufWorker from './planer.worker.js?worker';

const inDerSeite = async ({ art, daten }) => (await import('./auftraege')).erledige(art, daten);

/**
 * Ein Rechner für mehrere Fragen nacheinander, etwa solange der Kalender offen ist. Der Worker startet mit der ersten.
 * @returns {{frage: function(string, object): Promise<object>, schliesse: function(): void}} `frage`: Auftrag aus
 *   auftraege.js; nach `schliesse` bleiben offene Fragen ohne Antwort
 */
export function oeffneRechner() {
  const offen = new Map();
  let worker = null;
  let geht = true;
  let nummer = 0;

  const ohneWorker = () => {
    geht = false;
    worker?.terminate();
    worker = null;
    offen.forEach((auftrag) => inDerSeite(auftrag).then(auftrag.resolve, auftrag.reject));
    offen.clear();
  };
  const starte = () => {
    worker = new AblaufWorker();
    worker.onmessage = ({ data }) => {
      const auftrag = offen.get(data.nummer);
      offen.delete(data.nummer);
      auftrag?.resolve(data.ergebnis);
    };
    worker.onerror = ohneWorker;
  };

  return {
    frage: (art, daten) => new Promise((resolve, reject) => {
      const auftrag = { nummer: ++nummer, art, daten };
      offen.set(auftrag.nummer, { ...auftrag, resolve, reject });
      try {
        if (geht && !worker) starte();
        if (geht) worker.postMessage(auftrag);
        else ohneWorker();
      } catch {
        ohneWorker();
      }
    }),
    schliesse: () => {
      worker?.terminate();
      worker = null;
      offen.clear();
    },
  };
}

/**
 * @param {object} eingabe - für planeAblauf, auch mit `fest` und `ereignisse`
 * @param {number|null} [jetzt] - siehe planeAbend
 * @returns {Promise<object>} Ergebnis von planeAbend
 */
export function rechneAblauf(eingabe, jetzt = null) {
  const rechner = oeffneRechner();
  return rechner.frage('plane', { eingabe, jetzt }).finally(rechner.schliesse);
}
