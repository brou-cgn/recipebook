/**
 * Ablaufprofil je Rezept im Client (Paket 6, Tracker docs/vorhaben/abendplaner.md): Wertelisten
 * und was die App selbst ausrechnet, ohne die Cloud Function zu fragen. Geschrieben wird das
 * Profil nur von Cloud Functions (functions/shared/ablaufprofil.js); konsistenz.test.js prüft,
 * dass die Listen hier und dort gleich sind.
 */

// 2 seit 21.12.2026: Feld `rezepte` je Abschnitt (verlinkte Rezepte rechnen nicht mit).
export const SCHEMA_VERSION = 2;

export const HEISSE_GERAETE = ['ofen', 'herd', 'grill', 'pizzaofen'];

/**
 * Die übrigen Werte, die ein Abschnitt tragen kann. Die App vergleicht einzelne davon, die ganzen Listen braucht nur
 * konsistenz.test.js: Kommt in den Functions ein Wert dazu, fällt es hier auf.
 * @internal
 */
export const WERTELISTEN = {
  BETREUUNG: ['keine', 'ab_und_zu', 'dauernd'],
  GERAETE: ['ofen', 'herd', 'grill', 'pizzaofen', 'kuehlschrank', 'keins'],
  HEIZARTEN: ['ober_unterhitze', 'umluft', 'grill'],
  GRIFFE: ['einschieben', 'herausnehmen', 'vom_herd', 'abseihen', 'kalt_stellen', 'bepinseln', 'umruehren'],
  // `fleisch` (Rind, Schwein, Kalb, Lamm, Wild am Stück) und `raeucherfisch` (auch Sardellen) kommen seit dem 22.12.2026 dazu
  EMPFINDLICH: ['gefluegel', 'hackfleisch', 'fisch', 'ei', 'sahne', 'fleisch', 'raeucherfisch'],
  QUELLEN: ['rezept', 'geschaetzt'],
};

/**
 * Wie lange das Ergebnis eines Abschnitts warten darf, als Stufe statt in Minuten (Feld `stufe`, seit dem 22.12.2026; an
 * älteren Abläufen trägt es ergaenzeAblaufStufen nach). Die Minuten stehen in den Regeln des Planers (src/utils/ablauf/regeln.js), damit sie sich ändern lassen,
 * ohne neu zu schätzen. Fehlt das Feld, gelten `wartetHoechstens` und `vorab` wie bisher. `bereit` (Salat ohne Dressing) gibt es
 * seit dem 25.12.2026; ältere App-Versionen kennen die Stufe nicht und nehmen ebenfalls `wartetHoechstens`.
 */
export const STUFEN = ['sofort', 'kurz', 'bereit', 'kuehl', 'vortag', 'haltbar'];

export const MINUTEN_MIN = 1;
export const MINUTEN_MAX = 2880;
export const STANDARD_PORTIONEN = 4;

// Arbeit mit den Händen wächst mit der Menge, aber langsamer: doppelte Menge etwa 1,6-mal so lang,
// halbe Menge etwa 0,6-mal. Ofen, Herd und Kühlschrank brauchen gleich lang.
const SKALIERUNG_EXPONENT = 0.7;

// Weichen Profil und kochdauer um mehr als diesen Faktor voneinander ab, gilt das Profil als unsicher.
const UNSICHER_FAKTOR = 2;

/**
 * Minuten eines Abschnitts für eine andere Portionenzahl. Nur Abschnitte mit Händen wachsen mit, und auch die nicht, wenn sie
 * bloß ein Gerät einrichten (`nurGeraet`, siehe bereinigen.js).
 * @param {{minuten: number, haende: boolean, nurGeraet?: boolean}} abschnitt
 * @param {number} zielPortionen
 * @param {number} basisPortionen - portionenBasis, für die das Profil geschätzt wurde
 * @returns {number}
 */
export function minutenFuerPortionen(abschnitt, zielPortionen, basisPortionen) {
  const ziel = Number(zielPortionen);
  const basis = Number(basisPortionen);
  if (!abschnitt.haende || abschnitt.nurGeraet || !(ziel > 0) || !(basis > 0) || ziel === basis) return abschnitt.minuten;
  return Math.max(MINUTEN_MIN, Math.round(abschnitt.minuten * (ziel / basis) ** SKALIERUNG_EXPONENT));
}

/**
 * Umgekehrt: So viele Minuten stehen im Rezept, damit der Abschnitt für `portionen` so lange dauert wie `minuten`. Wegen des
 * Rundens kommt nicht jede Dauer genau wieder heraus, dann die nächste.
 * @param {{haende: boolean, nurGeraet?: boolean}} abschnitt
 * @param {number} minuten
 * @param {number} portionen
 * @param {number} basisPortionen
 * @returns {number}
 */
export function minutenFuersRezept(abschnitt, minuten, portionen, basisPortionen) {
  const ungefaehr = minutenFuerPortionen({ ...abschnitt, minuten }, basisPortionen, portionen);
  const abstand = (kandidat) => Math.abs(minutenFuerPortionen({ ...abschnitt, minuten: kandidat }, portionen, basisPortionen) - minuten);
  return [ungefaehr, ungefaehr - 1, ungefaehr + 1].filter((kandidat) => kandidat >= MINUTEN_MIN).reduce((a, b) => (abstand(b) < abstand(a) ? b : a));
}

/**
 * Passt das Profil nicht zur kochdauer des Rezepts? Verglichen wird, was die kochdauer zählt:
 * Arbeit mit den Händen sowie Ofen, Herd, Grill und Pizzaofen, ohne Ruhe-, Kühl- und Wartezeiten (auch nicht im
 * ausgeschalteten Ofen, grad null). Die kochdauer selbst bleibt unverändert; sie ist oft auch nur
 * geschätzt, deshalb markiert das nur, statt zu verwerfen.
 * @param {Array<{minuten: number, haende: boolean, geraet: string, grad?: (number|null)}>} abschnitte
 * @param {*} kochdauer - Feld kochdauer des Rezepts in Minuten
 * @returns {boolean}
 */
export function istUnsicher(abschnitte, kochdauer) {
  const dauer = Number(kochdauer);
  if (!Number.isFinite(dauer) || dauer <= 0 || !Array.isArray(abschnitte)) return false;
  const vergleich = abschnitte
    // Ofen mit grad null: ruht im ausgeschalteten Ofen, also Ruhezeit. Grill und Pizzaofen haben nie Grad.
    .filter((abschnitt) => abschnitt.haende ||
      (HEISSE_GERAETE.includes(abschnitt.geraet) && !(abschnitt.geraet === 'ofen' && abschnitt.grad === null)))
    .reduce((summe, abschnitt) => summe + abschnitt.minuten, 0);
  if (vergleich <= 0) return true;
  return vergleich > dauer * UNSICHER_FAKTOR || dauer > vergleich * UNSICHER_FAKTOR;
}
