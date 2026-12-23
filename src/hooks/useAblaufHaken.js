import { useCallback, useMemo, useState } from 'react';
import { liesHaken, neuerHaken } from '../utils/ablauf/haken';
import { saveMenuAblaufHaken } from '../utils/menuFirestore';

/**
 * Haken der Ansicht „Als Nächstes“ (Aufbau: src/utils/ablauf/haken.js). Ein Tipp gilt sofort, auch ohne Netz: Bis der Stand am
 * Menü dasselbe sagt, zählt der hier, danach wieder nur das Menü, also auch, was auf einem anderen Gerät getippt wurde.
 *
 * @param {object} parameter
 * @param {string} parameter.menuId
 * @param {string} parameter.menuDate
 * @param {object|undefined} parameter.gespeichert - `menus/{id}.ablaufHaken`, laufender Stand
 * @returns {{erledigt: Set<string>, setze: function(string, boolean): void, fehler: {kennung: string, an: boolean}|null}}
 *   `erledigt`: Kennungen der abgehakten Schritte; `fehler`: dieser Haken ließ sich nicht speichern und gilt nicht
 */
export default function useAblaufHaken({ menuId, menuDate, gespeichert }) {
  const amMenue = useMemo(() => liesHaken(gespeichert, menuDate), [gespeichert, menuDate]);
  const [unterwegs, setUnterwegs] = useState(() => new Map()); // Kennung → an, noch nicht am Menü angekommen
  const [fehler, setFehler] = useState(null);
  const [gesehen, setGesehen] = useState(amMenue);
  if (gesehen !== amMenue) {
    setGesehen(amMenue);
    setUnterwegs((bisher) => new Map([...bisher].filter(([kennung, an]) => amMenue.has(kennung) !== an)));
  }

  const erledigt = useMemo(() => {
    const alle = new Set(amMenue);
    unterwegs.forEach((an, kennung) => (an ? alle.add(kennung) : alle.delete(kennung)));
    return alle;
  }, [amMenue, unterwegs]);

  // Wartet nicht auf den Server: Ohne Netz kommt die Antwort erst, wenn es wieder da ist
  const setze = useCallback((kennung, an) => {
    setFehler(null);
    setUnterwegs((bisher) => new Map(bisher).set(kennung, an));
    saveMenuAblaufHaken(menuId, kennung, an ? neuerHaken(menuDate) : null).catch((error) => {
      console.error('Error saving done step:', error);
      setUnterwegs((bisher) => {
        const rest = new Map(bisher);
        rest.delete(kennung);
        return rest;
      });
      setFehler({ kennung, an });
    });
  }, [menuId, menuDate]);

  return { erledigt, setze, fehler };
}
