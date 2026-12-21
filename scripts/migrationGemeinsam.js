/**
 * Gemeinsame Bausteine der Migrationsskripte (migrateImportQuelle.js, migrateKochdauer.js, migrateAutorName.js):
 * Sicherung außerhalb des Repos und ihr Format.
 *
 * Das Repo ist öffentlich. Eine Sicherung enthält echte Rezepte (Titel, IDs, teils Fotos aus Importen) und darf
 * deshalb nie im Repo liegen: Ein Pfad im Repo wird abgelehnt, eine vorhandene Datei nie überschrieben, die Datei ist
 * nur für den Eigentümer lesbar (600).
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..');

/**
 * Lehnt einen Sicherungspfad im Repo ab.
 * @param {string} datei
 * @param {string} [repoRoot]
 * @returns {string} absoluter Pfad
 */
function pruefeSicherungsPfad(datei, repoRoot = REPO_ROOT) {
  const absolut = path.resolve(datei);
  const relativ = path.relative(repoRoot, absolut);
  if (relativ === '' || (!relativ.startsWith('..') && !path.isAbsolute(relativ))) {
    throw new Error(`Sicherung nicht im Repo ablegen (öffentlich): ${absolut}`);
  }
  return absolut;
}

/**
 * JSON für die Sicherung: Zeitstempel und Dokument-Referenzen lesbar und
 * umkehrbar ablegen (eine Referenz ließe JSON.stringify sonst scheitern).
 */
function sicherungsReplacer(_schluessel, wert) {
  if (wert && typeof wert === 'object') {
    if (typeof wert.toDate === 'function' && typeof wert.toMillis === 'function') {
      return {__zeitstempel: wert.toDate().toISOString()};
    }
    if (typeof wert.path === 'string' && wert.firestore) return {__referenz: wert.path};
  }
  return wert;
}

/** Gegenstück zu sicherungsReplacer beim Lesen einer Sicherung. */
function sicherungsReviver(Timestamp, db) {
  return (_schluessel, wert) => {
    if (wert && typeof wert === 'object' && !Array.isArray(wert) && Object.keys(wert).length === 1) {
      if (typeof wert.__zeitstempel === 'string') return Timestamp.fromDate(new Date(wert.__zeitstempel));
      if (typeof wert.__referenz === 'string') return db.doc(wert.__referenz);
    }
    return wert;
  };
}

/**
 * Standardort einer Sicherung: ~/recipebook-sicherungen/<name>-<Zeit>.json
 * @param {string} name - z. B. 'migration-a', 'kochdauer'
 * @param {Date} [jetzt]
 * @returns {string}
 */
function standardSicherungsPfad(name, jetzt = new Date()) {
  const stempel = jetzt.toISOString().replace(/[:.]/g, '-');
  return path.join(os.homedir(), 'recipebook-sicherungen', `${name}-${stempel}.json`);
}

/**
 * Schreibt eine Sicherung: Pfad außerhalb des Repos, Ordner 700, Datei 600, nie eine vorhandene überschreiben.
 * @param {string} datei
 * @param {Object} inhalt
 * @param {string} [repoRoot]
 * @returns {string} absoluter Pfad
 */
function schreibeSicherung(datei, inhalt, repoRoot = REPO_ROOT) {
  const absolut = pruefeSicherungsPfad(datei, repoRoot);
  fs.mkdirSync(path.dirname(absolut), {recursive: true, mode: 0o700});
  fs.writeFileSync(absolut, JSON.stringify(inhalt, sicherungsReplacer, 1), {flag: 'wx', mode: 0o600});
  return absolut;
}

module.exports = {
  REPO_ROOT,
  pruefeSicherungsPfad,
  sicherungsReplacer,
  sicherungsReviver,
  standardSicherungsPfad,
  schreibeSicherung,
};
