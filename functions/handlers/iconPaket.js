/**
 * Hält settings/icons aktuell, das Paket mit allen Icons der Knöpfe (Tech-Check P64). Logik in ../shared/iconPaket.js.
 */

const {onDocumentWritten} = require('firebase-functions/v2/firestore');
const {getFirestore} = require('firebase-admin/firestore');
const {baueIconPaket, nacheinander} = require('../shared/iconPaket');

const aktualisiere = nacheinander(() => baueIconPaket({db: getFirestore()}));

/**
 * Trigger: Ein Icon wurde gespeichert oder gelöscht. Nur eine Instanz, damit nie ein älterer Stand einen neueren
 * überschreibt. Geht ein Lauf verloren, holt ihn der Wochenlauf nach (vorschaubilder.js).
 */
exports.iconPaketAktualisieren = onDocumentWritten(
    {
      document: 'buttonIcons/{iconKey}',
      region: 'us-central1',
      memory: '512MiB',
      timeoutSeconds: 120,
      maxInstances: 1,
    },
    async (event) => {
      const ergebnis = await aktualisiere(Date.parse(event.time));
      if (ergebnis?.geschrieben) console.log(`iconPaketAktualisieren: ${ergebnis.anzahl} Icons`);
    },
);
