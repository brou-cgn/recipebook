/**
 * Nachtjob für die Löschfristen (Tech-Check K5 und S32) und für Collagen ohne Menü (S51). Logik in ../shared/loeschfristen.js
 * und ../shared/menueCollagen.js.
 */

const {onSchedule} = require('firebase-functions/v2/scheduler');
const {loescheAbgelaufenes} = require('../shared/loeschfristen');
const {raeumeCollagenAuf} = require('../shared/menueCollagen');

/**
 * Täglich um 1:30 (Berlin): löscht Tageszähler nach 30 Tagen, die Zähler der Registrierungen nach einem Tag und
 * alles mit abgelaufener eigener Frist (Fehlschläge des Imports, Übergaben an Kurzbefehl und Bring!), dazu die Collagen,
 * die kein Menü mehr zeigt. Mehrfaches Ausführen ist unschädlich. Scheitert ein Teil, laufen die übrigen trotzdem; der
 * Lauf gilt danach als fehlgeschlagen.
 */
exports.nightlyLoeschfristen = onSchedule(
    {
      schedule: '30 1 * * *',
      timeZone: 'Europe/Berlin',
      maxInstances: 1,
    },
    async (_event) => {
      const {geloescht, fehler} = await loescheAbgelaufenes();
      try {
        const collagen = await raeumeCollagenAuf();
        if (collagen > 0) geloescht['Collagen ohne Menü'] = collagen;
      } catch (err) {
        fehler.push({sammlung: 'Collagen', grund: (err && err.message) || 'unbekannt'});
      }
      const liste = Object.entries(geloescht).map(([sammlung, anzahl]) => `${sammlung} ${anzahl}`).join(', ');
      console.log(`nightlyLoeschfristen: ${liste || 'nichts abgelaufen'}`);
      if (fehler.length > 0) {
        throw new Error('nightlyLoeschfristen: nicht aufgeräumt: ' +
          fehler.map(({sammlung, grund}) => `${sammlung} (${grund})`).join('; '));
      }
    },
);
