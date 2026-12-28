import useLandscapeCameraSide from '../../hooks/useLandscapeCameraSide';
import useTabletOrientation, { useHasCookingMode } from '../../hooks/useTabletOrientation';
import useViewportFitCover from '../../hooks/useViewportFitCover';

const HANDY_MAX_BREITE = 480;
const istHandy = () => Math.min(window.screen?.width || 0, window.screen?.height || 0) <= HANDY_MAX_BREITE;

/**
 * Aufbau des Kochmodus auf diesem Bildschirm (Vorhaben „Parallel kochen“, docs/vorhaben/parallel-kochen.md).
 *
 * - Tablet, für alle (Tech-Check M12): über den ganzen Bildschirm. Mit weiteren Rezepten in der Kochsitzung links das Karussell, rechts
 *   der Kochmodus wie im Hochformat auf dem iPhone, quer wie hochkant. Erst ab dem zweiten Rezept (Feinschliff Tablet, Punkt 7): Eine
 *   leere Spalte kostete quer 31 bis 43 % der Breite, und ein Rezept allein ist der Normalfall.
 * - Handy hochkant: Titelzeile mit „Rezept dazunehmen“, unten die Leiste der Rezepte im Hintergrund.
 * - Handy quer: statt Leiste und Titelzeile die Rezept-Schiene gegenüber der Kamera (Entwurf Q2), immer mit „+“. Ist die Drehrichtung
 *   unbekannt, steht sie links. Beim Drehen ins Querformat reicht die Seite bis an den Displayrand (useViewportFitCover).
 *
 * @param {object} props
 * @param {object} props.sitzung - aus useCookingSession
 * @param {boolean} props.parallel
 * @param {string} props.recipeId - das Rezept vorn
 * @param {boolean} props.quer - Handy im Querformat
 */
export default function useKochlayout({ sitzung, parallel, recipeId, quer }) {
  const hatKochmodus = useHasCookingMode();
  const lage = useTabletOrientation();
  const kamera = useLandscapeCameraSide();
  useViewportFitCover(parallel && istHandy());

  const tablet = lage !== null && !quer;
  const weitere = parallel && sitzung.sessionRecipes.some((entry) => entry.recipe.id !== recipeId);
  const karussell = tablet && weitere;
  return {
    hatKochmodus,
    quer,
    tablet,
    lage,
    karussell,
    leiste: weitere && !quer && !karussell,
    titelzeile: parallel && !quer,
    // Auf dem Tablet steht „Schritt x von y“ dann oben statt in der Schrittkarte (Feinschliff Tablet, Punkt 2)
    schrittInTitelzeile: parallel && tablet,
    schiene: parallel && quer,
    schieneRechts: kamera === 'left',
  };
}

/**
 * Klassen, mit denen RecipeDetail.css den Kochmodus auf dem Inhalt der Rezeptansicht aufbaut.
 *
 * @param {object} layout - aus useKochlayout
 * @param {boolean} chipsAllein - stehen Timer anderer Schritte ohne Titelzeile über den Schritten?
 */
export function kochklassen(layout, chipsAllein) {
  return Object.entries({
    'cooking-mode-active': true,
    'cooking-mode-landscape': layout.quer,
    'cooking-mode-has-dock': layout.leiste,
    'cooking-mode-has-rail': layout.schiene,
    'cooking-mode-rail-right': layout.schiene && layout.schieneRechts,
    'cooking-mode-split': layout.karussell,
    'cooking-mode-tablet-full': layout.tablet && !layout.karussell,
    'cooking-mode-step-in-titlebar': layout.schrittInTitelzeile,
    'cooking-mode-has-timer-chips': chipsAllein,
  }).filter(([, gilt]) => gilt).map(([klasse]) => klasse).join(' ');
}
