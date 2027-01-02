import atelier from './atelier';
import chefkoch from './chefkoch';
import einkaufsliste from './einkaufsliste';
import festtafel from './festtafel';
import folgenVon from './folgen';
import kochbuch from './kochbuch';
import kochmodus from './kochmodus';
import kueche from './kueche';
import menue from './menue';
import menueansicht from './menueansicht';
import rezeptansicht from './rezeptansicht';
import rezeptformular from './rezeptformular';
import tagesmenue from './tagesmenue';

/**
 * Die Seiten mit einer Einführung, in der Reihenfolge der unteren Leiste (nach dem Kochatelier sein Tagesmenü), danach das Menü oben
 * rechts, das geöffnete Rezept mit seinem Kochmodus, das geöffnete Menü, die Einkaufsliste, ein Fenster über beiden, und das Formular
 * für ein neues Rezept; je Seite `bereich` (ihr Name in i18n/texte/bereiche.js) und `schritte` (Aufbau: SeitenEinfuehrung.js). Das ist
 * die Folge der Seite selbst, sie heißt wie die Seite.
 *
 * Kam später eine Funktion dazu, hat die Seite außerdem `folgen`: je weiterer Folge ihr Name und ihre Schritte
 * (`{ 'kochbuch-vorrat': [...] }`, regeln.md R8). Dieselben Namen stehen in folgen.js, dort entscheidet sich die Reihenfolge. Der Name
 * einer Folge ist auch ihr Eintrag in `einfuehrungenGesehen` am Profil (app/useSeitenEinfuehrung.js).
 *
 * Baut sich eine Seite erst auf, nachdem sie geöffnet ist, hat sie außerdem `bereit()`: ob sie so dasteht, dass die Einführung
 * beginnen kann. Bis dahin wartet jede ihrer Folgen (Einfuehrung.js), und `wenn` ihrer Schritte darf an der Seite ablesen, was es
 * dort gibt.
 *
 * Eine neue Seite braucht hier ihren Eintrag, ihre Sätze in i18n/texte/einfuehrung.js und in app/Hauptapp.js die Angabe, wann sie offen
 * dasteht. Die Felder in Einstellungen › Allgemein entstehen daraus von selbst, auch die einer weiteren Folge.
 */
const SEITEN = {
  kueche, kochbuch, festtafel, atelier, tagesmenue, chefkoch, menue, rezeptansicht, kochmodus, menueansicht, einkaufsliste, rezeptformular,
};

export default SEITEN;

/** Die Schritte jeder Folge unter ihrem Namen */
const SCHRITTE = Object.fromEntries(
  Object.entries(SEITEN).flatMap(([seite, { schritte, folgen }]) => [[seite, schritte], ...Object.entries(folgen || {})])
);

/** `bereit` der Seite, zu der eine Folge gehört, unter dem Namen der Folge */
const BEREIT = Object.fromEntries(
  Object.entries(SEITEN).flatMap(([seite, { bereit, folgen }]) => [seite, ...Object.keys(folgen || {})].map((folge) => [folge, bereit]))
);

/**
 * @param {string} folge - Name einer Folge (folgen.js)
 * @returns {boolean} ob ihre Seite so dasteht, dass die Folge beginnen kann; Seiten ohne `bereit` immer
 */
export const istBereit = (folge) => BEREIT[folge]?.() ?? true;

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
 * @param {Array} kontext.rezepte - Rezepte, die er im Kochbuch sieht
 * @returns {Array<object>} die Schritte, die es für ihn gibt: Was seine Rolle nicht hat (`wenn`), kommt nicht vor
 */
export function schritteFuer(folge, kontext) {
  return SCHRITTE[folge].filter((schritt) => !schritt.wenn || schritt.wenn(kontext));
}
