import { useCallback, useEffect, useState } from 'react';
import { saveVorrat, subscribeVorrat } from '../utils/vorratFirestore';

const LAEDT = { status: 'laedt', zutaten: [] };

/**
 * Vorrat einer Person für die Einkaufsliste (docs/vorhaben/vorrat.md).
 *
 * @param {string|null} uid - ohne uid (Gast, geteilte Ansicht, Event) gibt es keinen Vorrat
 * @returns {{
 *   status: 'aus'|'laedt'|'fehler'|'ungefragt'|'bereit',
 *   zutaten: string[],
 *   speichere: (zutaten: string[]) => Promise<boolean>,
 * }} `speichere` liefert false, wenn der Server die Auswahl abgelehnt hat.
 */
export default function useVorrat(uid) {
  const [stand, setStand] = useState(LAEDT);

  useEffect(() => {
    setStand(LAEDT);
    if (!uid) return undefined;
    return subscribeVorrat(
      uid,
      (zutaten) => setStand(zutaten === null ? { status: 'ungefragt', zutaten: [] } : { status: 'bereit', zutaten }),
      (error) => {
        console.error('Vorrat laden:', error);
        setStand({ status: 'fehler', zutaten: [] });
      }
    );
  }, [uid]);

  const speichere = useCallback(async (zutaten) => {
    // Sofort anzeigen; lehnt der Server ab, meldet das Abo den alten Stand von selbst zurück
    setStand({ status: 'bereit', zutaten });
    try {
      await saveVorrat(uid, zutaten);
      return true;
    } catch (error) {
      console.error('Vorrat speichern:', error);
      return false;
    }
  }, [uid]);

  return { ...(uid ? stand : { status: 'aus', zutaten: [] }), speichere };
}
