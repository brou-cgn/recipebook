/**
 * Wochenlauf für verkleinerte Bilder: Vorschaubilder der Rezeptfotos (Tech-Check P54, Logik in
 * ../shared/vorschaubilder.js) und das Paket der Knopf-Icons (P64, ../shared/iconPaket.js).
 */

const {onSchedule} = require('firebase-functions/v2/scheduler');
const {getFirestore} = require('firebase-admin/firestore');
const {baueIconPaket} = require('../shared/iconPaket');
const {holeVorschaubilderNach} = require('../shared/vorschaubilder');

/**
 * Dienstags um 1:45 (Berlin): erzeugt Vorschaubilder für Rezeptfotos, denen eines fehlt oder die noch das alte kleine
 * haben. Neue Fotos bringen ihres aus der App mit; der Lauf findet nur, wo das nicht geklappt hat, und kommt deshalb
 * nur einmal pro Woche: Er liest jedes Rezept. Mehrfaches Ausführen ist unschädlich. Löst die Callable
 * backfillRecipeThumbnails ab, die in der App niemand aufrief. Zuerst baut er das Icon-Paket neu, falls dem Trigger
 * iconPaketAktualisieren eine Änderung entgangen ist.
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
      const db = getFirestore();
      try {
        const {anzahl, geschrieben} = await baueIconPaket({db});
        console.log(`vorschaubilderNachtragen: Icon-Paket ${geschrieben ? 'neu gebaut' : 'aktuell'}, ${anzahl} Icons`);
      } catch (error) {
        console.error('vorschaubilderNachtragen: Icon-Paket nicht gebaut:', error);
      }

      const {erzeugt, offen, fehler} = await holeVorschaubilderNach({db});
      console.log(`vorschaubilderNachtragen: ${erzeugt} erzeugt, ${offen} offen`);
      fehler.forEach(({rezeptId, grund}) => console.warn(`vorschaubilderNachtragen: Rezept ${rezeptId}: ${grund}`));
    },
);
