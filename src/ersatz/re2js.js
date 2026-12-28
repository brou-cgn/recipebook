/**
 * Ersatz für das Paket re2js, eingesetzt beim Build (resolve.alias in vite.config.mjs, Tech-Check P24).
 *
 * Firestore bindet re2js fest ein, rund 146 KiB bei jedem Start. Es braucht die Bibliothek nur, um in
 * Pipeline-Abfragen (`firebase/firestore/pipelines`) reguläre Ausdrücke auf dem Gerät auszuwerten, und solche
 * Abfragen hat die App nicht. Kämen welche dazu, würde Firestore diesen Fehler fangen und die Abfrage ohne
 * Treffer lassen: Dann muss der Ersatz weg. Beides prüft src/startBundlePolicy.test.js.
 */
export const RE2JS = {
  compile() {
    throw new Error('re2js ist im Build ersetzt, siehe src/ersatz/re2js.js');
  },
};
