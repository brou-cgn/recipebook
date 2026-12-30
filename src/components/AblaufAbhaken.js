import { useEffect, useRef, useState } from 'react';
import UndoSnackbar from './UndoSnackbar';
import { schrittText } from '../utils/ablauf/planTexte';

const MELDUNG_MS = 6000;
/** Was dran ist, wechselt nach jedem Tipp und mit der Uhr. Ein Tipp so kurz danach galt noch dem, was vorher dort stand */
const WECHSEL_MS = 500;

/**
 * „Erledigt“ an dem, was gerade dran ist (AblaufNaechstes.js, AblaufJetzt.js). Der Schritt verschwindet dabei, deshalb sagt eine
 * Meldung, welcher es war, und nimmt den Haken auf Wunsch zurück.
 *
 * @param {object} parameter
 * @param {{erledigt: Set<string>, setze: function, fehler: ?object}} parameter.haken - useAblaufHaken
 * @param {Array<object>} parameter.schritte - die gerade zum Abhaken dastehen
 * @param {object} parameter.werkzeug - siehe planTexte.js
 * @returns {{erledige: function(object): boolean, gemeldet: ?object, vergiss: function(): void, meldung: React.ReactNode}} `erledige`:
 *   false, wenn der Tipp noch dem galt, was vorher dort stand; `gemeldet`: der Schritt, von dem gerade die Rede ist
 */
export default function useAbhaken({ haken: { erledigt, setze, fehler }, schritte, werkzeug }) {
  const { t } = werkzeug;
  const [gemeldet, setGemeldet] = useState(null);
  useEffect(() => {
    if (!gemeldet) return undefined;
    const ende = setTimeout(() => setGemeldet(null), MELDUNG_MS);
    return () => clearTimeout(ende);
  }, [gemeldet]);

  const steht = schritte.map(({ kennung }) => kennung).join();
  const wechselRef = useRef({ steht, seit: -Infinity });
  useEffect(() => {
    if (wechselRef.current.steht !== steht) wechselRef.current = { steht, seit: Date.now() };
  }, [steht]);
  const erledige = (schritt) => {
    if (Date.now() - wechselRef.current.seit < WECHSEL_MS) return false;
    setze(schritt.kennung, true);
    setGemeldet(schritt);
    return true;
  };

  return {
    erledige,
    gemeldet,
    vergiss: () => setGemeldet(null),
    meldung: (
      <>
        {fehler && <UndoSnackbar art="fehler" mehrzeilig message={t('fehlerHaken')} actionLabel={t('nochEinmal')} onUndo={() => setze(fehler.kennung, fehler.an)} />}
        {!fehler && gemeldet && erledigt.has(gemeldet.kennung) && (
          <UndoSnackbar
            key={gemeldet.kennung}
            mehrzeilig
            dauer={MELDUNG_MS}
            message={t('istErledigt', { schritt: schrittText(gemeldet, werkzeug).titel })}
            onUndo={() => { setze(gemeldet.kennung, false); setGemeldet(null); }}
          />
        )}
      </>
    ),
  };
}
