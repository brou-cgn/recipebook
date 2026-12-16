/**
 * Geometrie des eigenen Scrollbalkens (Scrollbalken.js, Rückmeldung 16.12.2026: „wie in der
 * Fotos-App“). Maße aus der Bildschirmaufnahme der Fotos-App (iPhone, 3-fach): Balken 3 pt breit, 3 pt vom
 * rechten Rand, die Spur beginnt unter der Kopfzeile und endet über der Tab-Leiste; überzieht man am Anfang,
 * schrumpft der Daumen bis auf einen Punkt von 7 pt.
 *
 * Reine Rechnung ohne DOM, damit sie sich ohne Browser prüfen lässt.
 */

// Abstand der Spur zu den Leisten (Kopfzeile, Bottom-Bar) bzw. zum Displayrand
export const SPUR_RAND = 3;
// Kürzester Daumen beim normalen Scrollen: auch bei sehr langen Listen greifbar sichtbar
export const DAUMEN_MIN = 36;
// Beim Überziehen über ein Ende staucht der Daumen bis auf diesen Punkt (Video: 7 pt)
export const DAUMEN_GESTAUCHT_MIN = 7;

function begrenzt(wert, min, max) {
  return Math.min(max, Math.max(min, wert));
}

/**
 * Lage und Höhe des Daumens in Viewport-Koordinaten.
 *
 * @param {object} p
 * @param {number} p.scrollTop      Scroll-Position der Seite (auf iOS beim Überziehen auch < 0 oder > Überstand)
 * @param {number} p.scrollHeight   Höhe des ganzen Inhalts
 * @param {number} p.viewportHeight Höhe des sichtbaren Bereichs
 * @param {number} p.spurOben       Oberkante der Spur (unter der Kopfzeile)
 * @param {number} p.spurUnten      Unterkante der Spur (über der Bottom-Bar)
 * @returns {null | {oben: number, hoehe: number, spurOben: number, spurUnten: number, ueberstand: number}}
 *   null, wenn nichts zu scrollen ist oder die Spur für einen Daumen zu kurz ist.
 */
export function daumenGeometrie({ scrollTop, scrollHeight, viewportHeight, spurOben, spurUnten }) {
  const ueberstand = scrollHeight - viewportHeight;
  const spur = spurUnten - spurOben;
  // 1 px Rundungsspielraum wie in useScrollIndicator
  if (!(ueberstand > 1) || !(spur >= DAUMEN_MIN * 2)) return null;

  const hoehe = begrenzt(Math.round((spur * viewportHeight) / scrollHeight), DAUMEN_MIN, spur);
  if (scrollTop < 0) {
    return { oben: spurOben, hoehe: Math.max(DAUMEN_GESTAUCHT_MIN, hoehe + scrollTop), spurOben, spurUnten, ueberstand };
  }
  if (scrollTop > ueberstand) {
    const gestaucht = Math.max(DAUMEN_GESTAUCHT_MIN, hoehe - (scrollTop - ueberstand));
    return { oben: spurUnten - gestaucht, hoehe: gestaucht, spurOben, spurUnten, ueberstand };
  }
  const oben = spurOben + (spur - hoehe) * (scrollTop / ueberstand);
  return { oben: Math.round(oben), hoehe, spurOben, spurUnten, ueberstand };
}

/**
 * Umkehrung beim Ziehen am Daumen: Welche Scroll-Position gehört zu dieser Oberkante des Daumens?
 */
export function scrollTopFuerDaumen(geometrie, daumenOben) {
  const { spurOben, spurUnten, hoehe, ueberstand } = geometrie;
  const weg = spurUnten - spurOben - hoehe;
  if (weg <= 0) return 0;
  return Math.round(begrenzt((daumenOben - spurOben) / weg, 0, 1) * ueberstand);
}
