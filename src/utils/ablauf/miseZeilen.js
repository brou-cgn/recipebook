/**
 * Eigene Änderungen an der Liste der Mise en Place (Abendplaner, Tracker docs/vorhaben/abendplaner.md): Zeilen, die anders heißen oder nicht
 * mehr dastehen sollen. Sie stehen am Rezept und nicht am Menü, damit sie in jedem künftigen Ablauf gelten; Zutaten und Schritte des Rezepts,
 * sein Ablaufprofil und die Pläne kennen sie nicht.
 *
 *   recipes/{id}.miseZeilen   { Schlüssel: { text?, menge?, rest?, weg? } }
 *     Schlüssel  „teil|suppensud“ oder „zutat|butter“, siehe unten
 *     text       wie die Zeile heißt, in allen Sprachen. Bei einer Zutat ohne ihre Menge, die weiter aus dem Rezept kommt
 *     menge      { faktor, zeile }: Auch die Menge ist eine andere und steht vorn in `text`. `faktor`: Portionen, für die sie eingetippt wurde;
 *                `zeile`: Zutat im Rezept, für die sie gilt. Ändert sich die, gilt wieder die Menge aus dem Rezept
 *     rest       wie die Zutat heißt, wenn ein Teil von ihr schon verarbeitet ist
 *     weg        true: steht nicht mehr da
 *
 * Geschrieben wird immer nur ein Eintrag (saveRecipeMiseZeile in src/utils/recipeFirestore.js), damit sich zwei Geräte nicht überschreiben.
 */
import { formatIngredientAsFraction, parseIngredientPartsSync, scaleIngredient } from '../ingredientUtils';

const SCHLUESSEL_HOECHSTENS = 160;
export const TEXT_HOECHSTENS = 200;

const alsSchluessel = (art, name) => `${art}|${String(name ?? '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('de')}`.slice(0, SCHLUESSEL_HOECHSTENS);

/**
 * Schlüssel für Vorbereitetes: der Name dessen, was daliegt. So gilt eine Änderung auch, wenn in einem anderen Ablauf ein anderer Schritt es
 * fertig macht. Ablaufprofile bekamen Namen erst später, deshalb zählt auch ein Eintrag unter dem Namen des Schritts.
 * @param {Array<object>} abschnitte - in der Reihenfolge der Liste
 * @param {object} eintraege - `miseZeilen`
 * @returns {string[]} zu jedem Abschnitt einer, keiner doppelt
 */
export function schluesselDerTeile(abschnitte, eintraege) {
  const vergeben = new Set();
  return abschnitte.map(({ id, ergebnis, kurz }) => {
    const moegliche = [ergebnis?.de, kurz?.de, `${kurz?.de ?? ''} ${id}`].filter(Boolean).map((name) => alsSchluessel('teil', name)).filter((x) => !vergeben.has(x));
    const schluessel = moegliche.find((x) => eintraege[x]) ?? moegliche[0];
    vergeben.add(schluessel);
    return schluessel;
  });
}

/** Schlüssel für die Zutaten: ihr Name ohne Menge. @param {string[]} zeilen - alle Zutaten des Rezepts @returns {string[]} */
export function schluesselDerZutaten(zeilen) {
  const wieOft = new Map();
  return zeilen.map((zeile) => {
    const schluessel = alsSchluessel('zutat', parseIngredientPartsSync(zeile).name);
    const mal = (wieOft.get(schluessel) ?? 0) + 1;
    wieOft.set(schluessel, mal);
    return mal === 1 ? schluessel : `${schluessel}|${mal}`;
  });
}

/** Zutat in der Menge des Abends */
export const inMenge = (zeile, faktor) => formatIngredientAsFraction(scaleIngredient(zeile, faktor));
/** „200 g “ aus „200 g Mehl“, sonst leer */
const mengeVorn = (text) => {
  const { amount, name } = parseIngredientPartsSync(text);
  return amount === null ? '' : text.slice(0, text.length - name.length);
};

/**
 * Wie eine ganze Zutat heißt, in der Menge des Abends.
 * @param {object|undefined} eintrag
 * @param {string} zeile - Zutat im Rezept
 * @param {number} faktor - Portionen im Verhältnis zum Rezept
 * @returns {string|null} null: niemand hat sie umbenannt
 */
export function eigeneZutat(eintrag, zeile, faktor) {
  if (!eintrag?.text) return null;
  const { text, menge } = eintrag;
  const ausDemRezept = mengeVorn(inMenge(zeile, faktor));
  if (!menge) return ausDemRezept + text;
  const eigene = mengeVorn(text);
  if (eigene !== '' && menge.zeile !== zeile) return ausDemRezept + text.slice(eigene.length);
  return inMenge(text, faktor / menge.faktor);
}

/** Dasselbe ohne Menge */
export const eigenerName = (eintrag) => (eintrag?.text ? eintrag.text.slice(eintrag.menge ? mengeVorn(eintrag.text).length : 0) : null);

/**
 * Eintrag, nachdem jemand eine Zeile bearbeitet hat.
 * @param {object|undefined} bisher
 * @param {object} reihe - Zeile aus `bereitstellen` (miseListe.js)
 * @param {string} getippt - leer oder wie von selbst: Die Zeile heißt wieder, wie sie ohne eigenen Text hieße
 * @param {string} vonSelbst - wie sie ohne eigenen Text dasteht
 * @returns {object|null} null: nichts Eigenes mehr
 */
export function umbenannt(bisher, { rest = false, zeile, faktor }, getippt, vonSelbst) {
  const text = getippt.trim().replace(/\s+/g, ' ').slice(0, TEXT_HOECHSTENS);
  const eigener = text !== '' && text !== vonSelbst;
  const neu = { ...bisher };
  if (rest) {
    delete neu.rest;
    if (eigener) neu.rest = text;
  } else {
    delete neu.text;
    delete neu.menge;
    const vorn = zeile === undefined ? '' : mengeVorn(inMenge(zeile, faktor));
    const dieselbeMenge = zeile === undefined || mengeVorn(text) === vorn;
    if (eigener) Object.assign(neu, dieselbeMenge ? { text: text.slice(vorn.length) } : { text, menge: { faktor, zeile } });
  }
  return leerIstNichts(neu);
}

const leerIstNichts = (eintrag) => (Object.keys(eintrag).length > 0 ? eintrag : null);
export const entfernt = (bisher) => ({ ...bisher, weg: true });
/** Steht wieder da, mit dem Text, den ihr jemand gegeben hatte */
export const zurueckgeholt = ({ weg: _weg, ...rest }) => leerIstNichts(rest);

/** Sagen zwei Einträge dasselbe? Firestore gibt die Felder in anderer Reihenfolge zurück */
export const gleicherEintrag = (a, b) => ['text', 'rest', 'weg'].every((feld) => a?.[feld] === b?.[feld])
  && ['faktor', 'zeile'].every((feld) => a?.menge?.[feld] === b?.menge?.[feld]);

/** Name für einen Satz, der ihn selbst in Anführungszeichen setzt: „Ergebnis von ‚Mit Wein ablöschen‘“ stünde sonst doppelt darin */
export const ohneZitat = (name) => name.replace(/[„“”]|«\u00a0?|\u00a0?»/g, '');

/** Kennung des Hakens an einer Zeile (haken.js): gilt an diesem Menü, nicht am Rezept */
export const zeilenKennung = (ereignis, gericht, schluessel) => `mise|${ereignis}|${gericht}|${schluessel}`;
