/**
 * Nachtlauf gegen Aufnahmeorte in öffentlich abrufbaren Fotos (Tech-Check S46). Logik in ../shared/bildMetadatenLauf.js.
 */

const {onSchedule} = require('firebase-functions/v2/scheduler');
const {bereinigeFotos} = require('../shared/bildMetadatenLauf');

/**
 * Jede Nacht um 1:15 (Berlin): entfernt Aufnahmeort, Zeit und Kamera aus Rezept- und Getränkefotos, die noch keinen
 * Vermerk tragen. Heruntergeladen werden nur diese; sind alle sauber, listet der Lauf nur zwei Ordner auf. Mehrfaches
 * Ausführen ist unschädlich.
 */
exports.fotosOhneAufnahmeort = onSchedule(
    {
      schedule: '15 1 * * *',
      timeZone: 'Europe/Berlin',
      memory: '1GiB',
      timeoutSeconds: 540,
      maxInstances: 1,
    },
    async (_event) => {
      const {bereinigt, sauber, offen, fehler} = await bereinigeFotos();
      console.log(`fotosOhneAufnahmeort: ${bereinigt} bereinigt, ${sauber} waren sauber, ${offen} offen`);
      fehler.forEach((grund) => console.warn(`fotosOhneAufnahmeort: ${grund}`));
    },
);
