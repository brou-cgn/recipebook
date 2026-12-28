/**
 * Protokoll der Importe ohne Personenbezug (Fahrplan zum Abendplaner, Paket 4, PR 3; Tech-Check S41, F31, P4).
 *
 * Jeder Importversuch zählt einmal, in importTage/{JJJJ-MM-TT} (Berliner Tag):
 *   erfolg.<quelle>.<stufe>    gelungen; Stufe, die das Rezept geliefert hat
 *   fehler.<quelle>.<ursache>  gescheitert; Ursache des Fehlschlags
 * Dazu je Fehlschlag ein Eintrag in importFehlschlaege mit Quelle, Ursache, Fehlercode und dem Link in
 * Grundform (linkFuerProtokoll), gelöscht nach 30 Tagen (loeschenAb, Nachtjob importProtokollAufraeumen).
 * Keine Nutzer-ID, kein Titel, kein Fehlertext. Schreiben nur die Functions, lesen nur Admins (firestore.rules).
 * Löst failedWebImports ab (Entscheidung des Eigentümers vom 21.12.2026).
 *
 * Gezählt wird an den Eingängen der Importe (mitImportProtokoll), je Versuch: Ein Neustart oder ein zweiter
 * Lauf des Aufräumers zählt erneut. Nicht gezählt werden der nächtliche Testlauf (AI_IMPORTER_TEST_UID) und
 * Fehler, die die App erreicht, bevor eine Function läuft (etwa kein Netz).
 *
 * Quellen wie die Nutzungszähler (functions/nutzungZaehler.js liest importFehler hieraus): Plattform des
 * Links über erkenneLink (shared/linkQuelle.js), ohne Link 'ohneLink'.
 */

const {FieldValue, Timestamp, getFirestore} = require('firebase-admin/firestore');
const {HttpsError} = require('firebase-functions/v2/https');
const {PLATTFORMEN, erkenneLink} = require('./linkQuelle');
const {anzahlOhneUeberschriften} = require('./rezeptUeberschriften');
const {meldung} = require('./importMeldungen');

const VERSION = 1;
const TAGE_SAMMLUNG = 'importTage';
const FEHLSCHLAG_SAMMLUNG = 'importFehlschlaege';
const LOESCHFRIST_MS = 30 * 24 * 60 * 60 * 1000;

const QUELLEN = Object.freeze([...PLATTFORMEN, 'ohneLink']);
// jsonld, microdata, text, bildschirmfoto: Stufen des Web-Imports (importStufe in runImportFromUrl);
// eingabe: Text oder HTML aus der App bzw. dem Kurzbefehl
const STUFEN = Object.freeze(['jsonld', 'microdata', 'text', 'bildschirmfoto', 'instagram', 'video', 'eingabe',
  'foto', 'sonstige']);
const URSACHEN = Object.freeze(['anmeldung', 'videoZuGross', 'keinRezept', 'nichtErreichbar', 'tageslimit',
  'sonstiges']);

// Abfrageparameter, die einen Inhalt bezeichnen (YouTube v, WordPress p/page_id …). Alle anderen fallen im
// Protokoll weg: Sie tragen oft Kennungen der teilenden Person (si, igsh, fbclid, utm_*).
const INHALTS_PARAMETER = new Set(['v', 'id', 'p', 'page_id', 'recipe', 'rezept', 'rid']);

/** Link erkennen, auch ohne Schema (wie quelleAusUrl in nutzungZaehler.js). */
function erkenne(link) {
  const eingabe = typeof link === 'string' ? link.trim() : '';
  if (!eingabe) return null;
  return erkenneLink(eingabe) || erkenneLink(`https://${eingabe}`);
}

/**
 * Quelle eines Links als feste Kategorie.
 * @param {string|null|undefined} link
 * @returns {string} eine von QUELLEN
 */
function quelleVon(link) {
  if (typeof link !== 'string' || !link.trim()) return 'ohneLink';
  const erkannt = erkenne(link);
  return erkannt && QUELLEN.includes(erkannt.plattform) ? erkannt.plattform : 'web';
}

/**
 * Link in Grundform fürs Protokoll: Instagram-Beiträge ohne Nutzernamen und igsh (erkenneLink), andere
 * Instagram-Seiten (Profile) nur der Host, sonst ohne Zugangsdaten, Anker und Parameter außer
 * INHALTS_PARAMETER.
 * @param {string|null|undefined} link
 * @returns {string|null}
 */
function linkFuerProtokoll(link) {
  const erkannt = erkenne(link);
  if (!erkannt) return null;
  if (erkannt.plattform === 'instagram' && erkannt.art) return erkannt.url;
  const url = new URL(erkannt.url);
  if (erkannt.plattform === 'instagram') return `${url.origin}/`;
  const behalten = [...url.searchParams].filter(([name]) => INHALTS_PARAMETER.has(name));
  url.username = '';
  url.password = '';
  url.hash = '';
  url.search = new URLSearchParams(behalten).toString();
  return url.href.slice(0, 2048);
}

/**
 * Fehler mit Ursache und verständlicher Meldung (importMeldungen.js). Die App zeigt die Meldung übersetzt.
 * @param {'anmeldung'|'videoZuGross'|'keinRezept'} ursache
 * @param {string} code - Fehlercode der Functions, z. B. 'not-found'
 * @param {Object} [werte] - Werte der Meldung ({max})
 * @param {string} [text] - Schlüssel der Meldung, wenn sie genauer ist als die Ursache ('keinRezeptVideo')
 * @returns {HttpsError} mit details.ursache und ursache
 */
function fehlerMitUrsache(ursache, code, werte = {}, text = ursache) {
  const fehler = new HttpsError(code, meldung(text, werte), {ursache});
  fehler.ursache = ursache;
  return fehler;
}

/**
 * Ursache eines Fehlschlags: aus fehlerMitUrsache, sonst aus dem Fehlercode.
 * @param {Error} fehler
 * @returns {string} eine von URSACHEN
 */
function ursacheVon(fehler) {
  const ursache = (fehler && (fehler.ursache || (fehler.details && fehler.details.ursache))) || '';
  if (URSACHEN.includes(ursache)) return ursache;
  const code = fehler && fehler.code;
  if (code === 'resource-exhausted') return 'tageslimit';
  if (code === 'deadline-exceeded' || code === 'unavailable') return 'nichtErreichbar';
  return 'sonstiges';
}

/**
 * Hat ein Ergebnis weder Zutaten noch Schritte? Dann ist es kein Rezept, etwa die Bot-Schutz-Seite, die die
 * KI als Rezept „Captcha“ liest (Tech-Check F31).
 * @param {Object|null|undefined} ergebnis
 * @returns {boolean}
 */
function istLeeresRezept(ergebnis) {
  return anzahlOhneUeberschriften(ergebnis && ergebnis.ingredients, 'ingredient') === 0 &&
    anzahlOhneUeberschriften(ergebnis && ergebnis.steps, 'step') === 0;
}

/** Berliner Tag als JJJJ-MM-TT. */
function berlinerTag(datum) {
  return datum.toLocaleDateString('sv-SE', {timeZone: 'Europe/Berlin'});
}

/**
 * Zählt einen Importversuch. Best effort: Ein Fehler beim Schreiben ändert nichts am Import.
 * @param {Object} eintrag
 * @param {string} [eintrag.link] - Link des Imports, sonst Quelle ohneLink
 * @param {string} [eintrag.stufe] - bei Erfolg: eine von STUFEN
 * @param {Error} [eintrag.fehler] - bei Fehlschlag
 * @param {Object} [umgebung] - für Tests: db, jetzt
 * @returns {Promise<void>}
 */
async function protokolliereImport({link, stufe, fehler}, {db, jetzt} = {}) {
  try {
    const firestore = db || getFirestore();
    const zeit = jetzt || new Date();
    const tag = berlinerTag(zeit);
    const quelle = quelleVon(link);
    const tagRef = firestore.collection(TAGE_SAMMLUNG).doc(tag);
    if (!fehler) {
      const art = STUFEN.includes(stufe) ? stufe : 'sonstige';
      await tagRef.set({tag, version: VERSION, erfolg: {[quelle]: {[art]: FieldValue.increment(1)}}}, {merge: true});
      return;
    }
    const ursache = ursacheVon(fehler);
    const code = typeof fehler.code === 'string' ? fehler.code.slice(0, 40) : null;
    const stapel = firestore.batch();
    stapel.set(tagRef, {tag, version: VERSION, fehler: {[quelle]: {[ursache]: FieldValue.increment(1)}}},
        {merge: true});
    stapel.set(firestore.collection(FEHLSCHLAG_SAMMLUNG).doc(), {
      tag, quelle, ursache, code, link: linkFuerProtokoll(link),
      erstelltAm: FieldValue.serverTimestamp(),
      loeschenAb: Timestamp.fromMillis(zeit.getTime() + LOESCHFRIST_MS),
    });
    await stapel.commit();
  } catch (schreibFehler) {
    console.error('protokolliereImport: Schreiben fehlgeschlagen:', schreibFehler && schreibFehler.message);
  }
}

/**
 * Führt einen Import aus und zählt sein Ergebnis (protokolliereImport). Gibt das Ergebnis zurück bzw. wirft
 * den Fehler weiter.
 * @param {Object} art
 * @param {string} [art.link] - Link des Imports
 * @param {string} art.stufe - Stufe, wenn das Ergebnis keine importStufe nennt
 * @param {boolean} [art.testlauf] - nächtlicher Testlauf: nicht zählen
 * @param {Function} ausfuehren - async () => Ergebnis
 * @returns {Promise<*>}
 */
async function mitImportProtokoll({link, stufe, testlauf = false}, ausfuehren) {
  let ergebnis;
  try {
    ergebnis = await ausfuehren();
  } catch (fehler) {
    if (!testlauf) await protokolliereImport({link, fehler});
    throw fehler;
  }
  if (!testlauf) await protokolliereImport({link, stufe: (ergebnis && ergebnis.importStufe) || stufe});
  return ergebnis;
}

/**
 * Löscht Fehlschlag-Einträge nach Ablauf der Frist, in Stapeln. Für den Nachtjob importProtokollAufraeumen.
 * @param {Object} [umgebung] - für Tests: db, jetzt
 * @returns {Promise<number>} Anzahl gelöschter Einträge
 */
async function loescheAbgelaufeneFehlschlaege({db, jetzt} = {}) {
  const firestore = db || getFirestore();
  const grenze = Timestamp.fromMillis((jetzt || new Date()).getTime());
  let geloescht = 0;
  for (;;) {
    const snapshot = await firestore.collection(FEHLSCHLAG_SAMMLUNG)
        .where('loeschenAb', '<=', grenze).limit(400).get();
    if (snapshot.empty) return geloescht;
    const stapel = firestore.batch();
    snapshot.docs.forEach((doc) => stapel.delete(doc.ref));
    await stapel.commit();
    geloescht += snapshot.size;
    if (snapshot.size < 400) return geloescht;
  }
}

module.exports = {
  TAGE_SAMMLUNG, FEHLSCHLAG_SAMMLUNG, LOESCHFRIST_MS, QUELLEN, STUFEN, URSACHEN,
  quelleVon, linkFuerProtokoll, fehlerMitUrsache, ursacheVon, istLeeresRezept, protokolliereImport,
  mitImportProtokoll, loescheAbgelaufeneFehlschlaege,
};
