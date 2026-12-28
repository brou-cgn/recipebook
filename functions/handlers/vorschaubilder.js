/**
 * Wochenlauf für die Vorschaubilder der Rezeptfotos (Tech-Check P54). Logik in ../shared/vorschaubilder.js.
 */

const {onSchedule} = require('firebase-functions/v2/scheduler');
const {getFirestore} = require('firebase-admin/firestore');
const {holeVorschaubilderNach} = require('../shared/vorschaubilder');

/**
 * Dienstags um 1:45 (Berlin): erzeugt Vorschaubilder für Rezeptfotos, denen eines fehlt oder die noch das alte kleine
 * haben. Neue Fotos bringen ihres aus der App mit; der Lauf findet nur, wo das nicht geklappt hat, und kommt deshalb
 * nur einmal pro Woche: Er liest jedes Rezept. Mehrfaches Ausführen ist unschädlich. Löst die Callable
 * backfillRecipeThumbnails ab, die in der App niemand aufrief.
 */
exports.vorschaubilderNachtragen = onSchedule(
    {
      schedule: '45 1 * * 2',
      timeZone: 'Europe/Berlin',
      memory: '1GiB',
      timeoutSeconds: 540,
      maxInstances: 1,
    },
    async (_event) => {
      const {erzeugt, offen, fehler} = await holeVorschaubilderNach({db: getFirestore()});
      console.log(`vorschaubilderNachtragen: ${erzeugt} erzeugt, ${offen} offen`);
      fehler.forEach(({rezeptId, grund}) => console.warn(`vorschaubilderNachtragen: Rezept ${rezeptId}: ${grund}`));
    },
);
