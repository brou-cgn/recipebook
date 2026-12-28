/**
 * Anzeige des Ablaufprofils in „Ablauf prüfen“ (src/components/AblaufPruefen.js, Paket 6 PR 3,
 * Tracker docs/vorhaben/abendplaner.md). Reine Hilfsfunktionen ohne Firebase; Texte aus
 * src/i18n/texte/ablauf.js über die übergebene Funktion `t`.
 */
import { getCallableErrorDetails } from '../callableErrors';
import { decodeRecipeLink } from '../recipeLinks';
import { schrittNummern } from '../schrittNummern';
import { zubereitung } from './hash';
import { MINUTEN_MIN, MINUTEN_MAX } from './schema';

/**
 * Kurztext eines Abschnitts in der Sprache der App. Englisch und Französisch nur, wenn die Person
 * übersetzte Inhalte sieht (Berechtigung `sprachwahl`, `inhalteUebersetzen` aus useSprache), sonst
 * wie alle Rezeptinhalte das deutsche Original.
 * @param {{kurz?: Object<string, string>}} abschnitt
 * @param {string} sprache
 * @param {boolean} inhalteUebersetzen
 * @returns {string}
 */
export function kurzText(abschnitt, sprache, inhalteUebersetzen) {
  const kurz = abschnitt?.kurz || {};
  if (inhalteUebersetzen && typeof kurz[sprache] === 'string' && kurz[sprache].trim()) return kurz[sprache];
  return typeof kurz.de === 'string' ? kurz.de : '';
}

/** Steht am Plan im Namen, wo der Titel des Rezepts stünde (ohneTitel, ../ablauf/menuePlan.js). */
export const TITEL_PLATZHALTER = '{gericht}';
// Nur was sicher ein Ding ist, danach nur Kleingeschriebenes: „Butter kalt stellen“, „Möhre und Zwiebel schneiden“, „Suppe pürieren und
// verfeinern“. Nicht „Mit Wein ablöschen“, „Abkühlen lassen“, „Anbraten und würzen“, „Teig kneten und Ofen vorheizen“.
const DING = /^(\p{Lu}[\p{L}-]+(?:(?:, | und | & )\p{Lu}[\p{L}-]+)*) (?!lassen$|und )\p{Ll}+(?: \p{Ll}+)*$/u;
const KEIN_DING = /^(?:Mit|Im|In|Am|An|Auf|Aus|Bei|Zum|Zur|Über|Unter|Kalt|Schichtweise|Zubereitung|Zutaten|Gericht|Ofen|Backofen|Grill)\b/;

/**
 * Was nach einem Abschnitt daliegt, in der Sprache der App (`ergebnis`, functions/shared/ablaufNamen.js): „Parmesanchips“, nicht „Parmesanchips
 * entfetten“. Fehlt der Name, etwa in einem älteren Ablauf, steckt er oft im deutschen Kurztext.
 * @param {{ergebnis?: Object<string, string>, kurz?: Object<string, string>}} abschnitt
 * @param {string} sprache
 * @param {boolean} inhalteUebersetzen - wie in kurzText
 * @param {string|null} titel - des Rezepts, null wenn der Betrachter es nicht lesen darf
 * @returns {string|null} null: Es gibt keinen, und raten wäre falsch
 */
export function ergebnisText(abschnitt, sprache, inhalteUebersetzen, titel) {
  const name = kurzText({ kurz: abschnitt?.ergebnis }, sprache, inhalteUebersetzen);
  if (name.includes(TITEL_PLATZHALTER)) return titel ? name.replace(TITEL_PLATZHALTER, () => titel) : null;
  if (name) return name;
  const kurz = kurzText(abschnitt, sprache, inhalteUebersetzen);
  return kurz === abschnitt?.kurz?.de && !KEIN_DING.test(kurz) ? DING.exec(kurz)?.[1] ?? null : null;
}

const normiert = (text) => (typeof text === 'string' ? text.trim().toLocaleLowerCase('de') : '');

/**
 * Alte Minuten des Autors als Vorschlag, nachdem sich das Rezept geändert hat und neu geschätzt
 * wurde. Die Abschnitte der neuen Schätzung heißen a1, a2 … nach ihrer Reihenfolge; eine id sagt
 * deshalb nichts darüber, ob es derselbe Abschnitt ist. Zugeordnet wird über den gleichen deutschen
 * Kurztext, jeder alte Abschnitt höchstens einmal. Nur Abweichungen werden vorgeschlagen.
 * @param {Array<{id: string, kurz: Object, minuten: number}>} abschnitte - gelten jetzt
 * @param {{abschnitte?: Array<object>}|null|undefined} altAutor - veralteter Teil `autor`
 * @returns {Object<string, number>} Minuten je id der neuen Abschnitte
 */
export function vorschlaegeAusAltemAutor(abschnitte, altAutor) {
  const alt = Array.isArray(altAutor?.abschnitte) ? [...altAutor.abschnitte] : [];
  const vorschlaege = {};
  for (const abschnitt of Array.isArray(abschnitte) ? abschnitte : []) {
    const name = normiert(abschnitt?.kurz?.de);
    if (!name) continue;
    const index = alt.findIndex((eintrag) => normiert(eintrag?.kurz?.de) === name);
    if (index < 0) continue;
    const [treffer] = alt.splice(index, 1);
    const minuten = treffer?.minuten;
    if (Number.isInteger(minuten) && minuten >= MINUTEN_MIN && minuten <= MINUTEN_MAX && minuten !== abschnitt.minuten) {
      vorschlaege[abschnitt.id] = minuten;
    }
  }
  return vorschlaege;
}

/**
 * Eingabe im Minutenfeld als ganze Zahl im erlaubten Bereich, sonst null.
 * @param {*} eingabe
 * @returns {number|null}
 */
export function minutenAusEingabe(eingabe) {
  const text = String(eingabe ?? '').trim();
  if (!/^\d+$/.test(text)) return null;
  const minuten = Number(text);
  return minuten >= MINUTEN_MIN && minuten <= MINUTEN_MAX ? minuten : null;
}

/**
 * Was der Abschnitt von einem braucht: Schneiden, andere Arbeit mit den Händen oder wie oft man nachsehen muss.
 * @param {{haende: boolean, betreuung: string, schneiden?: boolean}} abschnitt
 * @param {Function} t
 * @returns {string}
 */
export function artText(abschnitt, t) {
  if (abschnitt.haende) return t(abschnitt.schneiden === true ? 'schneiden' : 'mitHaenden');
  if (abschnitt.betreuung === 'dauernd') return t('nichtVerlassen');
  if (abschnitt.betreuung === 'ab_und_zu') return t('abUndZu');
  return t('laeuftAllein');
}

const HEIZART_SCHLUESSEL = { ober_unterhitze: 'oberUnterhitze', umluft: 'umluft', grill: 'grill' };

/**
 * Gerät des Abschnitts; null bei `keins` (Arbeitsfläche). Ofen ohne Grad: ausgeschaltet, aber belegt.
 * @param {{geraet: string, grad?: number, heizart?: string}} abschnitt
 * @param {Function} t
 * @returns {string|null}
 */
export function geraetText(abschnitt, t) {
  if (abschnitt.geraet === 'ofen') {
    if (abschnitt.grad === null || abschnitt.grad === undefined) return t('ofenAus');
    return t('ofen', { grad: abschnitt.grad, heizart: t(HEIZART_SCHLUESSEL[abschnitt.heizart] || 'oberUnterhitze') });
  }
  if (abschnitt.geraet === 'herd') return t('herd');
  if (abschnitt.geraet === 'grill') return t('aufDemGrill');
  if (abschnitt.geraet === 'pizzaofen') return t('pizzaofen');
  if (abschnitt.geraet === 'kuehlschrank') return t('kuehlschrank');
  return null;
}

/**
 * Das Ablaufprofil zählt die Rezeptschritte durch (nummerierteSchritte). Gezeigt wird die Nummer, die in der Rezeptansicht am
 * Schritt steht: bei mehr als einer Zwischenüberschrift 2.1 statt 4.
 * @param {Object} rezept
 * @returns {(nr: number) => string}
 */
export function nummerImRezept(rezept) {
  const eintraege = zubereitung(rezept).map(({ art, text }) => ({ type: art === 'ueberschrift' ? 'heading' : 'step', text }));
  const nummern = schrittNummern(eintraege).filter((nummer) => nummer !== null);
  return (nr) => nummern[nr - 1] ?? String(nr);
}

/**
 * Nummern der Rezeptschritte („Schritte 1, 2“).
 * @param {{schritte: number[]}} abschnitt
 * @param {Function} t
 * @param {(nr: number) => string} [nummer] - aus nummerImRezept
 * @returns {string|null}
 */
export function schritteText(abschnitt, t, nummer = String) {
  const schritte = Array.isArray(abschnitt.schritte) ? abschnitt.schritte : [];
  if (schritte.length === 0) return null;
  return t('schritte', { anzahl: schritte.length, liste: schritte.map((nr) => nummer(nr)).join(', ') });
}

/**
 * Titel der verlinkten Rezepte in den Zutaten (`#recipe:<id>:<Titel>`), nach recipeId. Überschriften zählen nicht.
 * @param {Array<string|{type?: string, text?: string}>} ingredients
 * @returns {Object<string, string>}
 */
export function titelVerlinkterRezepte(ingredients) {
  const titel = {};
  for (const eintrag of Array.isArray(ingredients) ? ingredients : []) {
    if (eintrag && typeof eintrag === 'object' && eintrag.type === 'heading') continue;
    const verweis = decodeRecipeLink(typeof eintrag === 'string' ? eintrag : eintrag?.text);
    if (verweis && !(verweis.recipeId in titel)) titel[verweis.recipeId] = verweis.recipeName.trim();
  }
  return titel;
}

/**
 * Verlinkte Rezepte, die fertig sein müssen, bevor der Abschnitt beginnt („Braucht fertiges Rezept: Pizzateig“).
 * Ihre Zeit steckt nicht im Abschnitt, sie haben ein eigenes Ablaufprofil. Eine ID ohne passende Zutat fällt weg.
 * @param {{rezepte?: string[]}} abschnitt
 * @param {Object<string, string>} titelNachId - aus titelVerlinkterRezepte
 * @param {Function} t
 * @returns {string|null}
 */
export function rezepteText(abschnitt, titelNachId, t) {
  const titel = (Array.isArray(abschnitt.rezepte) ? abschnitt.rezepte : [])
    .map((recipeId) => titelNachId?.[recipeId])
    .filter(Boolean);
  if (titel.length === 0) return null;
  return t('brauchtRezepte', { anzahl: titel.length, liste: titel.join(', ') });
}

// Grund aus der Antwort von generateAblaufprofile (fehlerGruende) → Schlüssel in ablauf.js
const GRUND_SCHLUESSEL = {
  tageslimit: 'fehlerTageslimit',
  kiUngueltig: 'fehlerKiUngueltig',
  fehlversuch: 'fehlversuch',
  kiFehler: 'fehlerKiFehler',
  importLaeuft: 'fehlerImportLaeuft',
  keineSchritte: 'ohneSchritte',
  keinZugriff: 'fehlerRolle',
};

/**
 * Fehlertext für „Ablauf schätzen“: ein Grund aus der Antwort oder ein geworfener Callable-Fehler.
 * @param {string|Error} grundOderFehler
 * @param {Function} t
 * @returns {string}
 */
export function schaetzenFehlertext(grundOderFehler, t) {
  if (typeof grundOderFehler === 'string') return t(GRUND_SCHLUESSEL[grundOderFehler] || 'fehlerAllgemein');
  const { code } = getCallableErrorDetails(grundOderFehler);
  if (code === 'resource-exhausted') return t('fehlerTageslimit');
  if (code === 'permission-denied') return t('fehlerRolle');
  return t('fehlerAllgemein');
}

/**
 * Fehlertext für „Ablauf bestätigen“. failed-precondition heißt: Das Rezept oder die Schätzung
 * passt nicht mehr zu dem, was angezeigt wird; mit details.grund 'regeln' erfüllt der Ablauf die
 * verschärften Prüfregeln nicht mehr. invalid-argument mit details.fehler 'zeit_fehlt': Die Minuten
 * unterschreiten eine Zeit, die ein Schritt nennt (bestaetigeAblaufprofil).
 * @param {Error} fehler
 * @param {Function} t
 * @returns {{text: string, neuLaden: boolean}}
 */
export function bestaetigenFehler(fehler, t) {
  const { code } = getCallableErrorDetails(fehler);
  const details = fehler?.details;
  if (code === 'invalid-argument' && details?.fehler === 'zeit_fehlt') {
    const { schritt, mindestens, abgedeckt } = details;
    return { text: t('fehlerZeitFehlt', { schritt, mindestens, abgedeckt }), neuLaden: false };
  }
  if (code === 'failed-precondition' && details?.grund === 'regeln') return { text: t('fehlerRegeln'), neuLaden: false };
  if (code === 'failed-precondition') return { text: t('fehlerVeraendert'), neuLaden: true };
  if (code === 'permission-denied') return { text: t('fehlerRolle'), neuLaden: false };
  return { text: t('fehlerAllgemein'), neuLaden: false };
}
