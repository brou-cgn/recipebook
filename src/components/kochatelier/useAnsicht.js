import { useEffect, useState } from 'react';
import { isFuerDichEntdecktList } from '../../utils/fuerDichEntdeckt';

/** „Für dich entdeckt“ öffnet ihre Kachel auf der Startseite, von selbst kommt zuerst eine andere Liste */
const ersteListe = (listen) => listen.find((liste) => !isFuerDichEntdecktList(liste)) ?? listen[0] ?? null;

/**
 * Was im Kochatelier offen ist: eine Liste, darin der Stapel oder die Ergebnisse, und darüber vielleicht „Meine Auswahl“ (`auswahl`)
 * oder die Kandidaten aller Listen (`alle`). Der Stapel geht von selbst in die Ergebnisse über, wenn er zu Ende ist (useStapel.js).
 *
 * `mitgenommen`: Die Ergebnisse waren offen, als man die Liste wechselte. Dann bleiben sie es nur, wenn die neue Liste gemeinsame
 * Kandidaten hat, sonst liegt dort der Stapel.
 *
 * @param {Array<object>} listen - die interaktiven Listen
 * @param {{ listId: string, view?: 'stack'|'results'|'auswahl' }|null} [zurueck] - woher das Rezept kam, das gerade geschlossen wurde, oder welche
 *   Liste sich öffnen soll
 * @param {function(): void} [onZurueck] - `zurueck` ist verbraucht
 */
export default function useAnsicht(listen, zurueck, onZurueck) {
  const [stand, setStand] = useState(() => {
    const { listId, view } = listen.some(({ id }) => id === zurueck?.listId) ? zurueck : { listId: ersteListe(listen)?.id };
    return { listId, ergebnisse: view === 'results', mitgenommen: false, darueber: view === 'auswahl' ? 'auswahl' : null };
  });
  useEffect(() => {
    onZurueck?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const liste = listen.find(({ id }) => id === stand.listId) ?? ersteListe(listen);
  const aendere = (neu) => setStand((alt) => ({ ...alt, ...neu }));

  return {
    ...stand,
    liste,
    zeigeStapel: () => aendere({ ergebnisse: false, mitgenommen: false }),
    /** Lässt „Meine Auswahl“ und die Kandidaten aller Listen offen, wenn sie es sind */
    halteErgebnisse: () => aendere({ ergebnisse: true, mitgenommen: false }),
    zeigeErgebnisse: () => aendere({ ergebnisse: true, mitgenommen: false, darueber: null }),
    zeigeAlleListen: () => aendere({ darueber: 'alle' }),
    wechsleAuswahl: () => aendere({ darueber: stand.darueber === 'auswahl' ? null : 'auswahl' }),
    /** @param {boolean} mitKacheln - gerade stehen Kacheln da, kein Stapel */
    waehleListe: (listId, mitKacheln) => {
      if (listId !== liste?.id) setStand({ listId, ergebnisse: mitKacheln, mitgenommen: mitKacheln, darueber: null });
      else if (stand.darueber === 'alle') aendere({ darueber: null });
    },
  };
}
