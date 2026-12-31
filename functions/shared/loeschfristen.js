/**
 * Löschfristen: Was nach kurzer Zeit keinen Zweck mehr hat, löscht der Nachtjob nightlyLoeschfristen
 * (handlers/loeschfristen.js; Tech-Check K5 und S32). Eine Liste für alle Sammlungen; den Bestand in der
 * Recalc-Mail (firestoreInventory.js) speist dieselbe Liste.
 *
 * art sagt, wie das Feld die Zeit hält. Firestore vergleicht nur gleiche Typen: Ein Dokument mit einem
 * anderen Typ im Feld bliebe liegen, zu früh gelöscht würde es nie.
 *   tag        Tag als Text (JJJJ-MM-TT)
 *   zeitpunkt  Firestore-Zeitstempel
 *   millis     Millisekunden als Zahl
 */

const {Timestamp, getFirestore} = require('firebase-admin/firestore');

const TAG_MS = 24 * 60 * 60 * 1000;
const STAPEL = 400;
// Obergrenze je Sammlung und Nacht; was darüber hinausgeht, folgt in der nächsten.
const MAX_STAPEL = 25;

// Gelesen wird von einem Tageszähler nur der heutige Tag, von den Nutzungszählern (nutzungZaehler.js)
// aiScanLimits der letzten sieben. Der Rest der Frist ist für Rückfragen.
const ZAEHLER_TAGE = 30;

/** Tageszähler: ein Dokument je Person (oder Dienst) und Tag; Wert ist das Feld mit dem Tag. */
const TAGESZAEHLER = Object.freeze({
  aiScanLimits: 'date',
  aiNutritionLimits: 'date',
  aiRephraseLimits: 'date',
  aiVersionLimits: 'date',
  aiWeinprofilLimits: 'date',
  aiAblaufprofilLimits: 'date',
  aiTitelUebersetzungLimits: 'date',
  aiInhaltUebersetzungLimits: 'date',
  aiListenUebersetzungLimits: 'date',
  importSweeperLimits: 'date',
  followLimits: 'day',
  invitationLimits: 'day',
  listPushLimits: 'day',
  wichtelMailLimits: 'tag',
});

/** Gelöscht wird, was im Feld vor (jetzt minus tage) liegt. */
const LOESCHFRISTEN = Object.freeze([
  ...Object.entries(TAGESZAEHLER).map(([sammlung, feld]) => ({sammlung, feld, art: 'tag', tage: ZAEHLER_TAGE})),
  // Zähler der Registrierungen je Stunde samt Salz des Tages (shared/registrierungsLimit.js)
  {sammlung: 'registrationLimits', feld: 'createdAt', art: 'zeitpunkt', tage: 1},
  // Verbrauch der KI (kiVerbrauch.js): Die Recalc-Mail zeigt 30 Tage
  {sammlung: 'kiVerbrauchTage', feld: 'tag', art: 'tag', tage: 60},
  // Fehler auf den Geräten je Tag (fehlerProtokoll.js): Die Recalc-Mail zeigt 30 Tage
  {sammlung: 'fehlerTage', feld: 'tag', art: 'tag', tage: 60},
  // Aufrufe je Rezept (rezeptAufrufe.js): „Im Trend“ zählt so viele Tage zurück, wie Admins einstellen
  {sammlung: 'rezeptAufrufTage', feld: 'tag', art: 'tag', tage: 400},
  // Mit eigener Frist am Dokument
  {sammlung: 'fehlerFaelle', feld: 'loeschenAb', art: 'zeitpunkt', tage: 0},
  {sammlung: 'importFehlschlaege', feld: 'loeschenAb', art: 'zeitpunkt', tage: 0},
  {sammlung: 'importFotos', feld: 'loeschenAb', art: 'zeitpunkt', tage: 0},
  {sammlung: 'imports', feld: 'expiresAt', art: 'millis', tage: 0},
  {sammlung: 'bringExports', feld: 'expiresAt', art: 'millis', tage: 0},
]);

/** Grenzwert in der Art des Feldes. */
function grenzeFuer({art, tage}, jetzt) {
  const ms = jetzt.getTime() - tage * TAG_MS;
  if (art === 'tag') return new Date(ms).toISOString().slice(0, 10);
  if (art === 'millis') return ms;
  return Timestamp.fromMillis(ms);
}

async function loescheVorGrenze(db, frist, jetzt) {
  const grenze = grenzeFuer(frist, jetzt);
  let geloescht = 0;
  for (let i = 0; i < MAX_STAPEL; i++) {
    // select() ohne Felder: nur die Verweise laden. Ein Importfoto allein kann fast 1 MB haben.
    const treffer = await db.collection(frist.sammlung).where(frist.feld, '<', grenze).select().limit(STAPEL).get();
    if (treffer.empty) break;
    const stapel = db.batch();
    treffer.docs.forEach((doc) => stapel.delete(doc.ref));
    await stapel.commit();
    geloescht += treffer.size;
    if (treffer.size < STAPEL) break;
  }
  return geloescht;
}

/**
 * Löscht in jeder Sammlung, was abgelaufen ist. Scheitert eine, laufen die übrigen trotzdem.
 * @param {Object} [umgebung] - für Tests: db, jetzt, fristen
 * @return {Promise<{geloescht: Object<string, number>, fehler: Array<{sammlung: string, grund: string}>}>}
 */
async function loescheAbgelaufenes({db = getFirestore(), jetzt = new Date(), fristen = LOESCHFRISTEN} = {}) {
  const geloescht = {};
  const fehler = [];
  for (const frist of fristen) {
    try {
      const anzahl = await loescheVorGrenze(db, frist, jetzt);
      if (anzahl > 0) geloescht[frist.sammlung] = anzahl;
    } catch (err) {
      fehler.push({sammlung: frist.sammlung, grund: (err && err.message) || 'unbekannt'});
    }
  }
  return {geloescht, fehler};
}

module.exports = {TAGESZAEHLER, LOESCHFRISTEN, ZAEHLER_TAGE, grenzeFuer, loescheAbgelaufenes};
