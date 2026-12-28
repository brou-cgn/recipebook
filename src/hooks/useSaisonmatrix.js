import { useEffect, useState } from 'react';
import { getSeasonMatrixOnce } from '../utils/seasonMatrix';

/** Vorgabe für Ansichten ohne Saisonmatrix; immer dasselbe Array (siehe KEINE_KOCHDATEN) */
export const KEINE_SAISONEINTRAEGE = [];

/**
 * Saisonmatrix, einmal je Anmeldung geladen. Die App reicht sie an Kochbuch und Startseite weiter; die Startseite
 * abonniert sie nicht mehr selbst (Tech-Check P32).
 *
 * @param {string|undefined} userId - ohne angemeldeten Nutzer wird nichts geladen
 * @returns {{ eintraege: Array, geladen: boolean }} `geladen` ist false, bis die Abfrage für diesen Nutzer zurück
 *   ist (auch bei einem Fehler wird es true, dann ohne Einträge).
 */
export default function useSaisonmatrix(userId) {
  const [stand, setStand] = useState({ userId: null, eintraege: KEINE_SAISONEINTRAEGE, geladen: false });

  useEffect(() => {
    if (!userId) return undefined;
    let aktiv = true;
    getSeasonMatrixOnce()
      .catch(() => [])
      .then((eintraege) => {
        if (aktiv) setStand({ userId, eintraege: Array.isArray(eintraege) ? eintraege : [], geladen: true });
      });
    return () => { aktiv = false; };
  }, [userId]);

  if (!userId || stand.userId !== userId) return { eintraege: KEINE_SAISONEINTRAEGE, geladen: false };
  return stand;
}
