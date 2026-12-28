/**
 * Listen der Einstellungen (Küchentypen, Speisekategorien): Umbenannte und gelöschte Einträge in Rezepte, Kochschule, Themen,
 * Symbole und Kategoriebilder übernehmen (Tech-Check P61). Logik und Rechte in ../listenAenderungen.js.
 */

const {onCall, HttpsError} = require('firebase-functions/v2/https');
const {FieldValue, getFirestore} = require('firebase-admin/firestore');
const {ListenFehler, uebernimmListenAenderungen} = require('../listenAenderungen');
const {ALLOWED_ORIGINS} = require('../shared/common');

/** Kein KI-Aufruf, daher kein Tageslimit. */
exports.uebernimmListenAenderungen = onCall(
    {maxInstances: 2, timeoutSeconds: 60, cors: ALLOWED_ORIGINS, invoker: 'public'},
    async (request) => {
      if (!request.auth) throw new HttpsError('unauthenticated', 'Bitte melde dich an.');
      try {
        const geaendert = await uebernimmListenAenderungen({
          db: getFirestore(), FieldValue, uid: request.auth.uid, data: request.data,
        });
        console.log(`uebernimmListenAenderungen (${request.data.liste}):`, geaendert);
        return geaendert;
      } catch (err) {
        if (err instanceof ListenFehler) throw new HttpsError(err.code, err.message);
        console.error('uebernimmListenAenderungen fehlgeschlagen:', err);
        throw new HttpsError('internal', 'Die Änderung konnte nicht übernommen werden.');
      }
    },
);
