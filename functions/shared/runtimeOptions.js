/**
 * Gemeinsame Laufzeit-Optionen aller Cloud Functions (Tech-Check S15, F37).
 *
 * REGION ist die Region aller Functions, die App ruft sie dort auf (getFunctions in src/firebase.js). Ohne Angabe
 * entschiede die Firebase-CLI: Version 16 legt einen neuen Firestore-Trigger dann in die Region der Datenbank.
 *
 * FUNCTIONS_SERVICE_ACCOUNT ist das Dienstkonto, unter dem alle Functions laufen. Es hat nur die
 * Rollen aus docs/setup/functions-dienstkonto.md; braucht eine Function ein neues Recht, muss es
 * dort und am Konto ergänzt werden. Eine Änderung gilt beim nächsten Deploy für alle Functions auf
 * einmal. Geplante Jobs, die es schon gibt, danach von Hand umstellen: Bei den meisten lässt die
 * Firebase-CLI das alte Konto stehen (Tech-Check S53, Schritt 5a der Anleitung).
 *
 * null ist kein Weg zurück. Dann liefen alle unter dem Compute-Standardkonto, und dem nimmt S53 die
 * Projektrolle Bearbeiter: Der Deploy wäre grün, aber keine Function käme mehr an Firestore.
 *
 * firebase-functions liest die globalen Optionen, wenn eine Function definiert wird, nicht erst
 * beim Deploy. functions/index.js ruft applyGlobalOptions deshalb vor dem ersten Handler auf
 * (geprüft in runtimeOptions.test.js).
 */

const {setGlobalOptions} = require('firebase-functions/v2/options');

const REGION = 'us-central1';

/** Seit der Umstellung aus S15; nicht auf null setzen, siehe oben. */
const FUNCTIONS_SERVICE_ACCOUNT = 'recipebook-functions@broubook.iam.gserviceaccount.com';

// Konto-ID nach den Regeln von Google Cloud (6 bis 30 Zeichen), immer die volle Adresse.
const SERVICE_ACCOUNT_EMAIL = /^[a-z][a-z0-9-]{4,28}[a-z0-9]@[a-z][a-z0-9-]{4,28}[a-z0-9]\.iam\.gserviceaccount\.com$/;

/**
 * Globale Optionen: immer die Region, dazu das Dienstkonto, wenn eins eingetragen ist.
 * @param {(string|null)} serviceAccount
 * @return {{region: string, serviceAccount: (string|undefined)}}
 * @throws {Error} bei einer Adresse, die kein Dienstkonto eines Projekts ist (bricht den Deploy ab,
 *   statt alle Functions mit einem falschen Konto auszurollen)
 */
function globalOptionsFor(serviceAccount) {
  if (serviceAccount === null || serviceAccount === undefined) return {region: REGION};
  if (typeof serviceAccount !== 'string' || !SERVICE_ACCOUNT_EMAIL.test(serviceAccount)) {
    throw new Error(
        `FUNCTIONS_SERVICE_ACCOUNT muss die volle Adresse eines Dienstkontos sein (…@<projekt>.iam.gserviceaccount.com), nicht „${serviceAccount}“.`,
    );
  }
  return {region: REGION, serviceAccount};
}

/**
 * Setzt die globalen Optionen.
 * @param {(string|null)} [serviceAccount]
 */
function applyGlobalOptions(serviceAccount = FUNCTIONS_SERVICE_ACCOUNT) {
  setGlobalOptions(globalOptionsFor(serviceAccount));
}

module.exports = {FUNCTIONS_SERVICE_ACCOUNT, applyGlobalOptions, globalOptionsFor};
