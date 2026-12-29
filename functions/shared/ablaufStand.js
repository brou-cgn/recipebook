/**
 * Auf welchem Stand der Anweisung ist der Ablauf eines Rezepts, und was fehlt ihm bis zum aktuellen? (Tracker docs/vorhaben/abendplaner.md,
 * Paket I, Regeln des Eigentümers vom 29.12.2026.) Vorschau und Lauf von „Ablaufprofile nachtragen“ (../handlers/ablaufprofil.js) fragen
 * dieselbe Funktion, damit vorher genau das dasteht, was danach geschieht. Ohne KI und ohne Firestore.
 */

const {ANWEISUNG_STAND, geltenderTeil, hatFehlversuch, nummerierteSchritte, pruefeAblaufprofil} = require('./ablaufprofil');
const {brauchtNamen} = require('./ablaufNamen');

/** Was der Lauf mit einem Rezept macht. */
const FALL = {
  // Es gilt eine Schätzung nach einer älteren Anweisung; besteht die neue Antwort die Prüfung nicht, bleibt sie
  NEU_SCHAETZEN: 'neuSchaetzen',
  // Es gilt kein Ablauf
  SCHAETZEN: 'schaetzen',
  // Es gilt ein älterer Ablauf, den jemand bestätigt hat oder für den jemand Minuten gemerkt hat: Beides bleibt
  ERGAENZEN: 'ergaenzen',
  // Der Ablauf ist auf dem aktuellen Stand, nur die Namen der Teilerzeugnisse fehlen
  BENENNEN: 'benennen',
};

/** Warum er ein Rezept auslässt. */
const RUHT = {
  AKTUELL: 'aktuell',
  // Es gilt kein Ablauf, und die Antwort nach dieser Anweisung wurde schon verworfen
  FEHLVERSUCH: 'fehlversuch',
  // Ebenso verworfen, aber der bisherige Ablauf gilt weiter
  BLEIBT: 'bleibt',
  // Bestätigt oder mit gemerkten Minuten, besteht aber die heutige Prüfung nicht: Das muss ein Mensch ansehen
  REGELN: 'regeln',
  KEINE_SCHRITTE: 'keineSchritte',
  IMPORT_LAEUFT: 'importLaeuft',
};

/**
 * Tokens aller Fragen zu einem Rezept, samt zweitem Versuch und Namen, und Sekunden je Rezept, wenn vier zugleich laufen. Gemessen am
 * 29.12.2026 mit der echten KI und der Anweisung von Stand 3 an 20 Schätzungen und 11 Ergänzungen, für die Vorschau.
 */
const AUFWAND = {
  [FALL.NEU_SCHAETZEN]: {eingabe: 4800, ausgabe: 1430, sekunden: 3.4},
  [FALL.SCHAETZEN]: {eingabe: 4800, ausgabe: 1430, sekunden: 3.4},
  [FALL.ERGAENZEN]: {eingabe: 5120, ausgabe: 720, sekunden: 2},
  [FALL.BENENNEN]: {eingabe: 1140, ausgabe: 220, sekunden: 1},
};

/**
 * Nach welchem Stand der Anweisung ist dieser Teil entstanden? Bis zum 29.12.2026 stand das nirgends. `arbeitFehlt` schreibt erst die
 * Anweisung von Stand 2: Eine Liste, auch eine leere, heißt also Stand 2, sonst ist der Teil älter. Modell und Datum reichen dafür nicht:
 * Eine Bestätigung nennt kein Modell und kann jünger sein als die Schätzung, aus der sie stammt.
 * @param {object} teil - dokument.ki oder dokument.autor
 * @return {number}
 */
const anweisungStandVon = (teil) => teil.anweisungStand ?? (Array.isArray(teil.arbeitFehlt) ? 2 : 1);

/**
 * Hat die KI zu genau diesem Rezeptinhalt schon nach der aktuellen Anweisung geantwortet, und die Antwort wurde verworfen? Dann fragt von
 * selbst niemand noch einmal, gleich ob es eine Schätzung, eine Ergänzung oder die Namen waren. Ältere Vermerke tragen `regelStand`.
 * @param {*} dokument - Daten aus ablaufprofile/{recipeId}
 * @param {string} inputHash
 * @return {boolean}
 */
function schonVersucht(dokument, inputHash) {
  if (!hatFehlversuch(dokument, inputHash)) return false;
  const {anweisungStand, regelStand, fehler} = dokument.fehlversuch;
  // Länger als MINUTEN_MAX, etwa sieben Tage Fermentieren: Das ändert auch die nächste Anweisung nicht
  if (fehler === 'minuten' && !geltenderTeil(dokument, inputHash)) return true;
  return (anweisungStand ?? regelStand ?? 1) >= ANWEISUNG_STAND;
}

/**
 * Besteht der gespeicherte Teil die aktuelle Prüfung? Nach einer Verschärfung der Regeln (ohne neue
 * SCHEMA_VERSION) gilt ein älterer Teil sonst weiter, obwohl eine neue Antwort gleichen Inhalts verworfen würde.
 * @param {object} teil - dokument.ki oder dokument.autor
 * @param {object} rezept
 * @return {boolean}
 */
const erfuelltRegeln = (teil, rezept) => !pruefeAblaufprofil({abschnitte: teil.abschnitte}, rezept, {gespeichert: true}).fehler;

/**
 * @param {object} rezept
 * @return {string|null} Warum es zu diesem Rezept nichts zu fragen gibt
 */
function ohneKi(rezept) {
  if (rezept.importStatus) return RUHT.IMPORT_LAEUFT;
  return nummerierteSchritte(rezept).length === 0 ? RUHT.KEINE_SCHRITTE : null;
}

/**
 * Was braucht dieses Rezept, um auf dem aktuellen Stand zu sein?
 * @param {object} rezept
 * @param {*} dokument - Daten aus ablaufprofile/{recipeId} oder undefined
 * @param {string} inputHash
 * @param {boolean} [fehlversucheWiederholen] - auch fragen, wenn nach dieser Anweisung schon eine Antwort verworfen wurde
 * @return {{fall: (string|null), grund?: string, teil: ('autor'|'ki'|null), geschuetzt: boolean}} fall aus FALL oder null mit grund aus RUHT;
 *   teil: was gilt; geschuetzt: bestätigt oder mit gemerkten Minuten, wird nie neu geschätzt
 */
function fallFuer(rezept, dokument, inputHash, fehlversucheWiederholen = false) {
  const teil = geltenderTeil(dokument, inputHash);
  const lage = {teil, geschuetzt: teil === 'autor' || Boolean(teil && dokument[teil].minutenGemerktAm)};
  const ruht = (grund) => ({...lage, fall: null, grund});
  const versucht = !fehlversucheWiederholen && schonVersucht(dokument, inputHash);
  const frage = (fall) => (versucht ? ruht(teil ? RUHT.BLEIBT : RUHT.FEHLVERSUCH) : {...lage, fall});

  const grund = ohneKi(rezept);
  if (grund) return ruht(grund);
  if (!teil) return frage(FALL.SCHAETZEN);
  const geltend = dokument[teil];
  if (!erfuelltRegeln(geltend, rezept)) return lage.geschuetzt ? ruht(RUHT.REGELN) : frage(FALL.NEU_SCHAETZEN);
  if (anweisungStandVon(geltend) < ANWEISUNG_STAND) return frage(lage.geschuetzt ? FALL.ERGAENZEN : FALL.NEU_SCHAETZEN);
  return brauchtNamen(geltend.abschnitte) ? frage(FALL.BENENNEN) : ruht(RUHT.AKTUELL);
}

/**
 * Was kostet ein Lauf, und wie lange dauert er?
 * @param {Object<string, number>} anzahl - Rezepte je Fall
 * @param {{eingabe: number, ausgabe: number}} preis - US-Dollar je Million Tokens (preisAm in ./geminiConfig.js)
 * @return {{dollar: number, minuten: number}}
 */
function schaetzeAufwand(anzahl, preis) {
  const summe = (jeRezept) => Object.entries(AUFWAND).reduce((bisher, [fall, aufwand]) => bisher + (anzahl[fall] ?? 0) * jeRezept(aufwand), 0);
  return {
    dollar: summe(({eingabe, ausgabe}) => eingabe * preis.eingabe + ausgabe * preis.ausgabe) / 1e6,
    minuten: Math.ceil(summe(({sekunden}) => sekunden) / 60),
  };
}

module.exports = {FALL, RUHT, anweisungStandVon, schonVersucht, erfuelltRegeln, ohneKi, fallFuer, schaetzeAufwand};
