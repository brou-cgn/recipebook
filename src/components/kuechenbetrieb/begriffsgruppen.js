import { COMMON_ADJECTIVE_GROUPS, COMMON_UNIT_GROUPS } from '../../utils/customLists';

const ADJEKTIVE = {
  temperature: ['Temperatur', 'Zusätzliche Temperatur-Adjektive für das ingredientID-Matching. Die eingebauten (warm, kalt, heiß, …) gelten immer.'],
  state: ['Zustand', 'Zusätzliche Zustands-Adjektive für das ingredientID-Matching. Die eingebauten (frisch, reif, getrocknet, …) gelten immer.'],
  sizing: ['Größe', 'Zusätzliche Größen-Adjektive für das ingredientID-Matching. Die eingebauten (groß, klein, mittel) gelten immer.'],
  protected: ['Geschützt', 'Geschützte Adjektive, die beim ingredientID-Matching erhalten bleiben.'],
};
const EINHEITEN = {
  volume: ['Volumen', 'Zusätzliche Volumeneinheiten. Eingebaut und immer aktiv: ml, l, dl, cl, Liter.'],
  kitchenSize: ['Küchenmaße', 'Zusätzliche Kücheneinheiten. Eingebaut und immer aktiv: EL, TL, Tasse, Prise, Beutel, Dose, Packung, …'],
  weight: ['Gewicht', 'Zusätzliche Gewichtseinheiten. Eingebaut und immer aktiv: g, kg, mg, Pfund.'],
  dimension: ['Maße', 'Zusätzliche Maßeinheiten. Eingebaut und immer aktiv: cm, mm.'],
};

const liste = (gruppen, texte) => gruppen.map((gruppe) => ({ gruppe, titel: texte[gruppe][0], beschreibung: texte[gruppe][1] }));

/** Gruppen der Adjektive und Einheiten (useStandardbegriffe) mit Titel und Beschreibung, in Reihenfolge der Anzeige */
export const ADJEKTIVGRUPPEN = liste(COMMON_ADJECTIVE_GROUPS, ADJEKTIVE);
export const EINHEITENGRUPPEN = liste(COMMON_UNIT_GROUPS, EINHEITEN);
