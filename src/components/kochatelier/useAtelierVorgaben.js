import { useEffect, useState } from 'react';
import { getGroupStatusThresholds, getMaxKandidatenSchwelle } from '../../utils/customLists';

/**
 * Vorgaben aus „Einstellungen › Kochatelier“: ab wann sich eine Liste einig ist (`schwellen`) und bei welchem Kandidaten-Wert der
 * Stapel endet (`grenze`, Infinity: nie).
 *
 * @returns {{ schwellen: object|undefined, grenze: number }|null} null, solange sie noch laden
 */
export default function useAtelierVorgaben() {
  const [vorgaben, setVorgaben] = useState(null);

  useEffect(() => {
    Promise.all([
      getGroupStatusThresholds().catch(() => undefined), // recipeSwipeFlags.js rechnet dann mit seinen Vorgaben
      getMaxKandidatenSchwelle().catch(() => Infinity),
    ]).then(([schwellen, grenze]) => setVorgaben({ schwellen, grenze }));
  }, []);

  return vorgaben;
}
