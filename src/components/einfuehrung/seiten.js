import atelier from './atelier';
import chefkoch from './chefkoch';
import festtafel from './festtafel';
import kochbuch from './kochbuch';
import kueche from './kueche';

/**
 * Die Seiten mit einer Einführung, in der Reihenfolge der unteren Leiste, je Seite `bereich` (ihr Name in i18n/texte/bereiche.js) und
 * `schritte` (Aufbau: SeitenEinfuehrung.js). Der Schlüssel ist auch der Eintrag in `einfuehrungenGesehen` am Profil
 * (app/useSeitenEinfuehrung.js).
 *
 * Eine neue Seite braucht hier ihren Eintrag, ihre Sätze in i18n/texte/einfuehrung.js und in app/Hauptapp.js die Angabe, wann sie offen
 * dasteht. Die Felder in Einstellungen › Allgemein entstehen daraus von selbst.
 */
const SEITEN = { kueche, kochbuch, festtafel, atelier, chefkoch };

export default SEITEN;

/**
 * @param {string} seite - Schlüssel aus SEITEN
 * @param {object} kontext
 * @param {object} kontext.currentUser - mit den Rechten seiner Rolle
 * @param {Array} kontext.listen - Listen, in die er Rezepte legen darf (assignableLists)
 * @param {Array} kontext.menues - Menüs, die er auf der Festtafel sieht
 * @returns {Array<object>} die Schritte, die es für ihn gibt: Was seine Rolle nicht hat (`wenn`), kommt nicht vor
 */
export function schritteFuer(seite, kontext) {
  return SEITEN[seite].schritte.filter((schritt) => !schritt.wenn || schritt.wenn(kontext));
}
