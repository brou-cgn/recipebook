import { useCallback, useState } from 'react';

/**
 * Vom Ablauf eines Menüs in den Kochmodus eines Rezepts und zurück (Abendplaner Paket 10, PR 6). Auf dem Weg wird die Menüansicht ab-
 * und wieder aufgebaut; hier steht so lange, was geöffnet wurde und wie der Ablauf davor stand.
 *
 * Der Weg endet, wenn jemand den Ablauf schließt (`beende`) oder das Menü verlässt. Solange er besteht, führt jedes Zurück aus dem
 * Rezept wieder in den offenen Ablauf.
 * @param {string|undefined} menuId - Menü, das gerade offen ist
 * @returns {{weg: {rezeptId: string, stepIndex: number|null, portionen: number|null, stand: object}|null,
 *   gehe: function(object): void, angekommen: function(): void, beende: function(): void}} `stepIndex` gilt nur bis `angekommen`:
 *   Öffnet sich dasselbe Rezept danach noch einmal (Kochsitzung, nach dem Bearbeiten), dann nicht wieder an diesem Schritt
 */
export default function useAblaufWeg(menuId) {
  const [weg, setWeg] = useState(null);
  // Noch vor dem Zeichnen, sonst ginge im nächsten Menü der Ablauf von selbst auf
  if (weg && weg.menuId !== menuId) setWeg(null);

  const gehe = useCallback((ziel) => setWeg({ ...ziel, menuId }), [menuId]);
  const angekommen = useCallback(() => setWeg((bisher) => bisher && { ...bisher, stepIndex: null }), []);
  const beende = useCallback(() => setWeg(null), []);
  return { weg, gehe, angekommen, beende };
}
