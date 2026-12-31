/**
 * Fehler auf den Geräten sammeln (Tech-Check M29). Logik in ../shared/fehlerProtokoll.js, gemeldet wird in
 * src/utils/fehlerMeldung.js.
 */

const {onRequest} = require('firebase-functions/v2/https');
const {getFirestore} = require('firebase-admin/firestore');
const {nimmFehlerAn} = require('../shared/fehlerProtokoll');

/**
 * Nimmt eine Meldung der App an, ohne Anmeldung. Antwortet immer leer: Wer hier etwas ausprobiert, erfährt nicht, was angenommen
 * wurde. Eine Instanz genügt, sie begrenzt auch die Kosten, wenn jemand die Adresse mit Anfragen überhäuft.
 */
exports.meldeFehler = onRequest(
    {maxInstances: 1, timeoutSeconds: 15, invoker: 'public'},
    async (req, res) => {
      if (req.method === 'POST') await nimmFehlerAn(req, {db: getFirestore()});
      res.status(204).send('');
    },
);
