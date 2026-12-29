import { useEffect, useRef } from 'react';
import { restoreScrollPosition, saveSessionSnapshot, trackSessionScroll } from '../utils/sessionRestore';

/**
 * Merkt sich laufend, wo jemand ist, und führt nach einem ungewollten Neustart (iOS räumt die App weg) dorthin zurück. Den Bereich dafür
 * setzt schon die erste Zeichnung (`bestimmeStart` in Hauptapp.js), hier folgen das offene Rezept und die Stelle auf der Seite.
 *
 * @param {{recipeId: string|null, scrollY: number}|null} vorher - Stand vor dem Neustart (readRecoverySnapshot)
 * @param {object} daten - aus useAppDaten
 * @param {object} nav - aus useNavigation
 */
export default function useWiederherstellung(vorher, { recipes, recipesLoaded }, { currentView, selectedRecipe, oeffne }) {
  const offen = useRef(vorher);
  const haltAn = useRef(null);

  const recipeId = selectedRecipe?.id || null;
  // Erst mit den Rezepten: Gemerkt ist nur die ID, und wer das Rezept nicht mehr sehen darf, bleibt in der Übersicht
  useEffect(() => {
    if (!offen.current || !recipesLoaded) return;
    const { recipeId: gemerkt, scrollY } = offen.current;
    const recipe = recipes.find((r) => r.id === gemerkt);
    if (recipe && recipeId !== gemerkt) {
      // Es beginnt oben (useSeitenstelle.js). Ist es zu sehen, läuft dieser Effekt noch einmal und geht zur Stelle.
      oeffne({ selectedRecipe: recipe });
      return;
    }
    offen.current = null;
    // Versucht es eine Weile, bis die Seite hoch genug ist. Das Ende steht in einem Ref: Räumte es dieser Effekt auf, bräche der nächste
    // Stand der Rezepte es ab, und davon kommen kurz nach dem Start mehrere.
    haltAn.current = restoreScrollPosition(scrollY);
  }, [recipes, recipesLoaded, recipeId, oeffne]);
  useEffect(() => () => haltAn.current?.(), []);

  const stand = useRef(null);
  useEffect(() => {
    stand.current = { view: currentView, recipeId };
    // Erst im nächsten Bild steht die Seite dort, wo der neue Bereich beginnt
    const bild = requestAnimationFrame(() => saveSessionSnapshot({ view: currentView, recipeId, scrollY: window.scrollY }));
    return () => cancelAnimationFrame(bild);
  }, [currentView, recipeId]);
  useEffect(() => trackSessionScroll(() => stand.current), []);
}
