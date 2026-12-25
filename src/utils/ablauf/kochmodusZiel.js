/**
 * Vom Plan in den Kochmodus (Abendplaner Paket 10, PR 6): was sich öffnet, wenn jemand in „Als Nächstes“ auf den Topf tippt. Welche
 * Rezeptschritte zu einem Abschnitt gehören, sagt sein Ablaufprofil und seit Version 6 auch der Plan (`schritte`, menuePlan.js).
 */
import { nummerierteSchritte } from '../ablaufprofil/hash';
import { verlinktSchluessel } from '../einkaufPortionen';
import { portionenMitVerlinkten } from '../einkaufVerweise';

/**
 * Was am Anfang eines Abschnitts steht (vorheizen, hineinstellen, Handarbeit), öffnet seinen ersten Rezeptschritt, was am Ende steht
 * (herausnehmen, später aufwärmen), den letzten.
 * @param {object} schritt - baueSchritte (planAnsicht.js)
 * @returns {number|null} Nummer wie in nummerierteSchritte; null, wenn der Plan keine kennt
 */
export function rezeptschrittFuer({ art, aufwaermen, abschnitt }) {
  const nummern = abschnitt.schritte ?? [];
  return (art === 'ende' || aufwaermen ? nummern[nummern.length - 1] : nummern[0]) ?? null;
}

/**
 * Wo der Rezeptschritt `nummer` im Kochmodus steht. Der blättert durch alles außer Zwischenüberschriften, auch durch leere Schritte
 * und den Signature-Satz; beide haben keine Nummer.
 * @param {Object} rezept
 * @param {number|null} nummer
 * @returns {number} ab 0; ohne Nummer oder mit einer, die es nicht mehr gibt, der Anfang
 */
export function stelleImKochmodus(rezept, nummer) {
  const karten = (rezept.steps || []).filter((eintrag) => eintrag?.type !== 'heading');
  let nr = 0;
  const stelle = karten.findIndex((eintrag) => {
    nr += nummerierteSchritte({ steps: [eintrag] }).length;
    return nr === nummer;
  });
  return Math.max(stelle, 0);
}

/**
 * Rezept, Schritt und Portionen zu einem Schritt des Plans. Die Portionen rechnet dieselbe Stelle wie für die Einkaufsliste, sonst
 * stünde ein verlinktes Rezept (Tatar, Karamell) mit einer anderen Menge da, als eingekauft wurde.
 * @param {object} schritt - baueSchritte; sein Rezept muss in `recipes` stehen
 * @param {object} menue
 * @param {Object[]} menue.gerichte - Rezepte, die im Menü stehen
 * @param {Object[]} menue.recipes - alle, auch die verlinkten
 * @param {Object} [menue.portionCounts] - Portionen am Menü
 * @returns {{rezept: Object, stepIndex: number, portionen: number|null}}
 */
export function kochmodusZiel(schritt, { gerichte, recipes, portionCounts = {} }) {
  const rezept = recipes.find(({ id }) => id === schritt.gericht);
  const mengen = portionenMitVerlinkten(gerichte, recipes, portionCounts);
  return {
    rezept,
    stepIndex: stelleImKochmodus(rezept, rezeptschrittFuer(schritt)),
    portionen: mengen[rezept.id] ?? mengen[verlinktSchluessel(rezept.id)] ?? null,
  };
}
