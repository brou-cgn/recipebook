#!/usr/bin/env node
/**
 * Löscht den Altbestand der Sammlung failedWebImports (Fahrplan zum Abendplaner, Paket 4, PR 3; Tech-Check S41).
 *
 * Seit Paket 4, PR 3 schreibt niemand mehr dorthin: Das Import-Protokoll ohne Personenbezug steht in importTage
 * und importFehlschlaege (functions/shared/importProtokoll.js), die Regel für failedWebImports ist entfernt.
 * Die alten Einträge enthalten Nutzer-IDs, Links, Rezepttitel und Fehlertexte, Fehlschläge ohne Löschfrist.
 * Entscheidung des Eigentümers vom 21.12.2026: alles löschen. Ohne Sicherung, weil eine Sicherung genau diese
 * Daten wieder ablegen würde.
 *
 * Aufruf (Application Default Credentials oder GOOGLE_APPLICATION_CREDENTIALS), erst nach dem Deploy von PR 3:
 *   node scripts/loescheFailedWebImports.js --projekt broubook
 *       Dry-Run: zählt die Einträge, löscht nichts
 *   node scripts/loescheFailedWebImports.js --projekt broubook --apply
 *       löscht alle Einträge in Stapeln zu 400
 *
 * Die Ausgabe nennt nur Zahlen, keine IDs, Links oder Namen. Ein zweiter Lauf findet nichts mehr.
 * Exit-Code 1, wenn nach dem Löschen noch Einträge übrig sind oder ein Fehler auftritt.
 */

const SAMMLUNG = 'failedWebImports';
const STAPEL = 400;

function leseArgumente(argv) {
  const args = {apply: false, projekt: ''};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--apply') args.apply = true;
    else if (arg === '--projekt') args.projekt = argv[++i] || '';
    else throw new Error(`Unbekanntes Argument: ${arg}`);
  }
  if (!args.projekt) throw new Error('--projekt <id> fehlt (z. B. --projekt broubook)');
  return args;
}

async function zaehle(db) {
  const snapshot = await db.collection(SAMMLUNG).count().get();
  return snapshot.data().count;
}

/**
 * Zählt die Einträge und löscht sie mit apply in Stapeln.
 * @param {Object} db - Firestore (Admin SDK)
 * @param {{apply: boolean, projekt?: string}} args
 * @param {Function} [log]
 * @returns {Promise<{anzahl: number, geloescht: number, rest: number}>}
 */
async function loescheAltbestand(db, args, log = console.log) {
  const anzahl = await zaehle(db);
  log(`${SAMMLUNG} löschen (Paket 4, PR 3) · Projekt ${args.projekt || '?'} · ` +
    `${args.apply ? 'LÖSCHMODUS' : 'DRY-RUN, es wird nichts gelöscht'}`);
  log(`Einträge: ${anzahl}`);
  if (!args.apply || anzahl === 0) return {anzahl, geloescht: 0, rest: anzahl};
  let geloescht = 0;
  for (;;) {
    const snapshot = await db.collection(SAMMLUNG).limit(STAPEL).get();
    if (snapshot.empty) break;
    const stapel = db.batch();
    snapshot.docs.forEach((doc) => stapel.delete(doc.ref));
    await stapel.commit();
    geloescht += snapshot.size;
    log(`gelöscht: ${geloescht}`);
    if (snapshot.size < STAPEL) break;
  }
  const rest = await zaehle(db);
  log(`Fertig: ${geloescht} gelöscht, ${rest} übrig`);
  return {anzahl, geloescht, rest};
}

async function main() {
  const args = leseArgumente(process.argv.slice(2));
  const {initializeApp} = require('firebase-admin/app');
  const {getFirestore} = require('firebase-admin/firestore');
  initializeApp({projectId: args.projekt});
  const {rest} = await loescheAltbestand(getFirestore(), args);
  process.exitCode = args.apply && rest > 0 ? 1 : 0;
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message || error);
    process.exitCode = 1;
  });
}

module.exports = {SAMMLUNG, STAPEL, leseArgumente, loescheAltbestand};
