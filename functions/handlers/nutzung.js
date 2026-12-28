/**
 * Nutzungszähler ohne Personenbezug (Fahrplan zum Abendplaner, Paket 5). Logik und Zähler in
 * ../nutzungZaehler.js, Tracker docs/vorhaben/abendplaner.md.
 */

const {onSchedule} = require('firebase-functions/v2/scheduler');
const {onDocumentCreated, onDocumentWritten} = require('firebase-functions/v2/firestore');
const {getFirestore, FieldValue} = require('firebase-admin/firestore');
const {nutzungZaehlen, zaehleKochsitzung, formatiereZusammenfassung} = require('../nutzungZaehler');
const {zaehleRezeptAufruf} = require('../shared/rezeptAufrufe');

/**
 * Täglich um 4:45 (Berlin): rechnet die Zähler der letzten 7 Tage neu und schreibt je Tag ein
 * Dokument nutzungTage/{JJJJ-MM-TT}, nur Summen über alle. Nach nightlyCallLogConsolidation
 * (4:30), die App-Aufrufe der letzten 14 Tage bleiben dabei einzeln stehen. Mehrfaches Ausführen
 * ist unschädlich (jeder Lauf überschreibt dieselben Felder); in Cloud Scheduler lässt er sich auch
 * von Hand starten. Erreicht eine Abfrage ihr Limit, schlägt der Lauf fehl, statt zu wenig zu zählen.
 */
exports.nightlyNutzungszaehler = onSchedule(
    {
      schedule: '45 4 * * *',
      timeZone: 'Europe/Berlin',
      timeoutSeconds: 300,
      maxInstances: 1,
    },
    async (_event) => {
      const ergebnis = await nutzungZaehlen({db: getFirestore(), FieldValue, jetzt: new Date()});
      console.log(`nightlyNutzungszaehler: ${formatiereZusammenfassung(ergebnis)}`);
    },
);

/**
 * Zählt Kochsitzungen, die auf mindestens zwei Rezepte wachsen (Parallel kochen). Eine Sitzung ist
 * ein Dokument je Nutzer ohne Verlauf, das am Ende geleert wird; nachts ließe sie sich nicht mehr
 * zählen. Geschrieben wird nur der Zähler im Tagesdokument, keine Kennung.
 */
exports.zaehleKochsitzung = onDocumentWritten(
    {document: 'cookingSessions/{userId}'},
    async (event) => {
      const vorher = event.data && event.data.before && event.data.before.exists ? event.data.before.data() : null;
      const nachher = event.data && event.data.after && event.data.after.exists ? event.data.after.data() : null;
      await zaehleKochsitzung({db: getFirestore(), FieldValue, jetzt: new Date(), vorher, nachher});
    },
);

/** Zählt jeden Rezeptaufruf in rezeptAufrufTage, ohne Namen (Tech-Check S42, shared/rezeptAufrufe.js). */
exports.zaehleRezeptAufruf = onDocumentCreated(
    {document: 'recipeCalls/{callId}'},
    (event) => zaehleRezeptAufruf(getFirestore(), event.data?.data()),
);
