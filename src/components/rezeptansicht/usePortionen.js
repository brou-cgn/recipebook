import { stepToNextMultiple } from '../../hooks/useAcceleratingLongPress';
import useStabilerCallback from '../../hooks/useStabilerCallback';
import { useListenwerte } from '../../contexts/SpracheContext';
import { formatIngredientAsFraction, scaleIngredient } from '../../utils/ingredientUtils';
import { getMenuRecipeIds } from '../../utils/menuSections';

/**
 * Portionen des gezeigten Rezepts: wie viele, wie sie dastehen und die Zutaten in dieser Menge.
 *
 * @param {object} props
 * @param {object} props.stand - aus useRezeptStand
 * @param {object|null} props.menu - offene Festtafel
 * @param {function(string, number): void} [props.onPortionCountChange] - schreibt die Portionen ins Menü
 * @param {object[]} props.einheiten - Portionseinheiten aus den Einstellungen
 */
export default function usePortionen({ stand: { recipe, faktor, waehlePortionen }, menu, onPortionCountChange, einheiten }) {
  const listen = useListenwerte();
  const grundmenge = recipe.portionen || 4;
  // Verlinkte Rezepte öffnen auch mit Bruchteilen. Gerundet wird nur das Rauschen des Faktors (9,999999999999998), sonst fände die
  // Einkaufsliste ihre Haken nicht wieder
  const anzahl = Math.round(grundmenge * faktor * 1e6) / 1e6;
  // Angezeigt werden sie wie in der Zutat („3 1/3 Portionen“), ab 10 als ganze („169 ml“); von dort zählen Plus und Minus weiter
  const gezeigt = anzahl < 10 ? anzahl : Math.round(anzahl);

  const rechneUm = (zutat) => formatIngredientAsFraction(scaleIngredient(zutat, faktor));

  const einheit = einheiten.find((e) => e.id === (recipe.portionUnitId || 'portion')) || { id: 'portion', singular: 'Portion', plural: 'Portionen' };
  const einheitFuer = (portionen) => listen.einheit('portionUnits', einheit, Math.max(1, portionen)); // „2/3 Portion“

  // Beim Halten der Knöpfe läuft ein Takt: Er braucht immer die Fassung mit den gerade gezeigten Portionen
  const aendere = useStabilerCallback((richtung, schrittweite) => {
    const neue = Math.max(1, stepToNextMultiple(gezeigt, richtung, schrittweite));
    waehlePortionen(neue);
    // Nur Rezepte der offenen Festtafel schreiben ihre Portionen dorthin, dazugenommene nicht
    if (onPortionCountChange && (!menu || getMenuRecipeIds(menu).includes(recipe.id))) onPortionCountChange(recipe.id, neue);
  });

  return {
    grundmenge,
    anzahl,
    text: `${anzahl < 10 ? rechneUm(String(grundmenge)) : gezeigt} ${einheitFuer(anzahl)}`,
    einheitFuer,
    rechneUm,
    aendere,
  };
}
