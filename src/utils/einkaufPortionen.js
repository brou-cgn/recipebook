/**
 * Portionen der angefangenen Einkaufsliste (Vorhaben docs/vorhaben/vorrat.md, PR 4): Wer für 6 statt 4 einkauft,
 * soll dieselbe Liste mit seinen Haken wiederfinden.
 *
 * Portionen sind hier immer { [Schlüssel]: Anzahl }: Schlüssel ist die Rezept-ID, bei verlinkten Rezepten
 * verlinktSchluessel(ID), weil dasselbe Rezept im Menü stehen und zugleich verlinkt sein kann. Die „Vorgabe“ sind
 * die Portionen ohne eigene Auswahl (aus Rezept, Menü oder Event).
 */
import { fingerabdruckVon } from './einkaufsliste';

// Dieselbe Grenze wie in firestore.rules
export const MAX_PORTIONEN = 200;

export const verlinktSchluessel = (recipeId) => `verlinkt:${recipeId}`;

const abdruck = (vorgabe) => fingerabdruckVon(Object.entries(vorgabe).map(([id, anzahl]) => `${id}=${anzahl}`));

/**
 * Was mit den Haken gemerkt wird: nur, was von der Vorgabe abweicht, und ein Fingerabdruck der Vorgabe.
 * @returns {{ portionen: Object, vorgabe: string }|null} null, wenn nichts abweicht
 */
export function portionenZumMerken(vorgabe, gewaehlt) {
  const abweichend = Object.entries(gewaehlt).filter(([id, anzahl]) => anzahl !== vorgabe[id]);
  if (abweichend.length === 0 || abweichend.length > MAX_PORTIONEN) return null;
  return { portionen: Object.fromEntries(abweichend), vorgabe: abdruck(vorgabe) };
}

/**
 * Portionen, mit denen eine angefangene Liste wieder aufgeht.
 *
 * @param {{ portionen?: Object, vorgabe?: string }|null} gemerkt - gemerkter Stand (einkaufslistenFirestore.js)
 * @param {Object} vorgabe - Portionen ohne eigene Auswahl, jetzt
 * @param {Object|null} gewaehlt - was in dieser Ansicht schon ausgewählt ist; das geht vor
 * @returns {Object|null} alle Portionen, oder null: nichts gemerkt, die Vorgabe hat sich geändert (anderes Rezept im
 *   Menü, andere Portionen) oder in dieser Ansicht ist etwas anderes ausgewählt
 */
export function gemerktePortionen(gemerkt, vorgabe, gewaehlt = null) {
  if (!gemerkt?.portionen || gemerkt.vorgabe !== abdruck(vorgabe)) return null;
  const portionen = { ...vorgabe, ...gemerkt.portionen };
  const andereAuswahl = Object.entries(gewaehlt || {}).some(([id, anzahl]) => portionen[id] !== anzahl);
  return andereAuswahl ? null : portionen;
}
