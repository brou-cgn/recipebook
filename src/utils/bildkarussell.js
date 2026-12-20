/**
 * Wem gehört ein Wischen nach rechts, das im Bildkarussell einer Rezeptkachel beginnt (Rückmeldung 20.12.2026)?
 * Kachel (zur Seite schieben, „Zur Liste“) und Karussell (zurück zum vorigen Bild) hören auf dieselbe
 * Fingerbewegung. Wie bei verschachtelten Scrollbereichen in iOS gewinnt das Innere, solange es sich noch
 * bewegen kann: Steht das Karussell nicht auf dem ersten Bild, gehört die Geste ihm; auf dem ersten Bild
 * (und bei nur einem Bild) gibt es kein Zurück, dann schiebt dieselbe Geste die Kachel.
 *
 * Entschieden wird beim Aufsetzen des Fingers, nicht unterwegs: Wer auf Bild 2 zurückwischt, landet auf Bild 1,
 * erst das nächste Wischen schiebt die Kachel.
 */

// Spur des Karussells (RecipeImageCarousel.js), der Bereich, der seitlich scrollt
const SPUR = '.ric-track';

// Toleranz für Bruchteile eines Pixels, die das Einrasten (scroll-snap) auf Bild 1 stehen lassen kann
const TOLERANZ_PX = 1;

/** Beginnt die Berührung auf `ziel` in einem Bildkarussell, das noch ein Bild zurück kann? */
export function bildkarussellKannZurueck(ziel) {
  const spur = ziel && typeof ziel.closest === 'function' ? ziel.closest(SPUR) : null;
  return Boolean(spur) && spur.scrollLeft > TOLERANZ_PX;
}
