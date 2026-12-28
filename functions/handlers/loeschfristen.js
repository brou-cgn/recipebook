/**
 * Nachtjob für die Löschfristen (Tech-Check K5 und S32). Liste und Logik in ../shared/loeschfristen.js.
 */

const {onSchedule} = require('firebase-functions/v2/scheduler');
const {loescheAbgelaufenes} = require('../shared/loeschfristen');
const {raeumeAltbestandAuf} = require('../shared/altbestand');

/**
 * Täglich um 1:30 (Berlin): löscht Tageszähler nach 30 Tagen, die Zähler der Registrierungen nach einem Tag und
 * alles mit abgelaufener eigener Frist (Fehlschläge des Imports, Übergaben an Kurzbefehl und Bring!). Mehrfaches
 * Ausführen ist unschädlich. Löst importProtokollAufraeumen ab, das nur die Fehlschläge des Imports löschte.
 * Scheitert eine Sammlung, laufen die übrigen trotzdem; der Lauf gilt danach als fehlgeschlagen.
 * Räumt außerdem einmal den Altbestand auf (../shared/altbestand.js).
 */
exports.nightlyLoeschfristen = onSchedule(
    {
      schedule: '30 1 * * *',
      timeZone: 'Europe/Berlin',
      maxInstances: 1,
    },
    async (_event) => {
      const {geloescht, fehler} = await loescheAbgelaufenes();
      const liste = Object.entries(geloescht).map(([sammlung, anzahl]) => `${sammlung} ${anzahl}`).join(', ');
      console.log(`nightlyLoeschfristen: ${liste || 'nichts abgelaufen'}`);
      try {
        const {felder, rezepte} = await raeumeAltbestandAuf();
        if (felder || rezepte) console.log(`nightlyLoeschfristen: Altbestand, ${felder} Felder und ${rezepte} Rezepte`);
      } catch (err) {
        fehler.push({sammlung: 'Altbestand', grund: (err && err.message) || 'unbekannt'});
      }
      if (fehler.length > 0) {
        throw new Error('nightlyLoeschfristen: nicht aufgeräumt: ' +
          fehler.map(({sammlung, grund}) => `${sammlung} (${grund})`).join('; '));
      }
    },
);
