import atelier from './atelier';
import chefkoch from './chefkoch';
import festtafel from './festtafel';
import folgenVon from './folgen';
import kochbuch from './kochbuch';
import kueche from './kueche';
import menue from './menue';

/**
 * Die Seiten mit einer Einführung, in der Reihenfolge der unteren Leiste, danach das Menü oben rechts; je Seite `bereich` (ihr Name
 * in i18n/texte/bereiche.js) und `schritte` (Aufbau: SeitenEinfuehrung.js). Das ist die Folge der Seite selbst, sie heißt wie die Seite.
 *
 * Kam später eine Funktion dazu, hat die Seite außerdem `folgen`: je weiterer Folge ihr Name und ihre Schritte
 * (`{ 'kochbuch-vorrat': [...] }`, regeln.md R8). Dieselben Namen stehen in folgen.js, dort entscheidet sich die Reihenfolge. Der Name
 * einer Folge ist auch ihr Eintrag in `einfuehrungenGesehen` am Profil (app/useSeitenEinfuehrung.js).
 *
 * Eine neue Seite braucht hier ihren Eintrag, ihre Sätze in i18n/texte/einfuehrung.js und in app/Hauptapp.js die Angabe, wann sie offen
 * dasteht. Die Felder in Einstellungen › Allgemein entstehen daraus von selbst, auch die einer weiteren Folge.
 */
const SEITEN = { kueche, kochbuch, festtafel, atelier, chefkoch, menue };

export default SEITEN;

/** Die Schritte jeder Folge unter ihrem Namen */
const SCHRITTE = Object.fromEntries(
  Object.entries(SEITEN).flatMap(([seite, { schritte, folgen }]) => [[seite, schritte], ...Object.entries(folgen || {})])
);

/**
 * @param {string} seite - Schlüssel aus SEITEN
 * @returns {Array<object>} die Schritte aller ihrer Folgen, in der Reihenfolge, in der sie laufen
 */
export const alleSchritte = (seite) => folgenVon(seite).flatMap((folge) => SCHRITTE[folge]);

/**
 * @param {string} folge - Name einer Folge (folgen.js)
 * @param {object} kontext
 * @param {object} kontext.currentUser - mit den Rechten seiner Rolle
 * @param {Array} kontext.listen - Listen, in die er Rezepte legen darf (assignableLists)
 * @param {Array} kontext.menues - Menüs, die er auf der Festtafel sieht
 * @returns {Array<object>} die Schritte, die es für ihn gibt: Was seine Rolle nicht hat (`wenn`), kommt nicht vor
 */
export function schritteFuer(folge, kontext) {
  return SCHRITTE[folge].filter((schritt) => !schritt.wenn || schritt.wenn(kontext));
}
