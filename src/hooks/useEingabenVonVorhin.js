import { useLayoutEffect, useState } from 'react';
import { restoreScrollPosition } from '../utils/sessionRestore';

/**
 * Was in diesem Formular schon einmal stand und nicht gespeichert ist: nach „Rückgängig“, nach den Einstellungen oder nach einem Neustart
 * (src/app/useUngespeicherteEingaben.js). Die Seite steht dann wieder dort, wo zuletzt jemand etwas geändert hat.
 *
 * @param {{lies: function(): object|undefined}} [anschluss]
 * @returns {object|undefined}
 */
export default function useEingabenVonVorhin(anschluss) {
  const [vorhin] = useState(() => anschluss?.lies());
  useLayoutEffect(() => {
    if (!vorhin) return undefined;
    // eslint-disable-next-line no-restricted-syntax -- löst es dasselbe Formular ab, ist das für useSeitenstelle kein Wechsel
    window.scrollTo(0, 0);
    return restoreScrollPosition(vorhin.y);
  }, [vorhin]);
  return vorhin;
}
