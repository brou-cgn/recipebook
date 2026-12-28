/**
 * Aufräumen von Rezeptfotos in Storage (Tech-Check P56). Logik in ../shared/rezeptFotos.js.
 */

const {onDocumentWritten} = require('firebase-functions/v2/firestore');
const {getFirestore} = require('firebase-admin/firestore');
const {getStorage} = require('firebase-admin/storage');
const {raeumeFotosAuf} = require('../shared/rezeptFotos');

/**
 * Trigger: Fällt an einem Rezept ein Foto weg oder wird das Rezept gelöscht, löscht er die Datei samt Vorschaubildern,
 * sofern kein anderes Rezept sie zeigt. Bei jeder anderen Änderung endet er, ohne etwas zu lesen.
 */
exports.raeumeRezeptFotosAuf = onDocumentWritten(
    {
      document: 'recipes/{recipeId}',
      region: 'us-central1',
      memory: '256MiB',
      timeoutSeconds: 60,
      maxInstances: 5,
    },
    async (event) => {
      const {before, after} = event.data || {};
      if (!before?.exists) return;
      const rezeptId = event.params.recipeId;
      const geloescht = await raeumeFotosAuf({
        db: getFirestore(), bucket: getStorage().bucket(), rezeptId, vorher: before.data(), nachher: after?.data(),
      });
      if (geloescht > 0) console.log(`raeumeRezeptFotosAuf: Rezept ${rezeptId}, gelöschte Dateien: ${geloescht}`);
    },
);
