import { useEffect, useState } from 'react';
import { getAllCookDatesForUser } from '../utils/recipeCookDates';
import { KOCHDATEN_GEAENDERT } from '../utils/kochdatenEreignis';

/** Vorgabe für Ansichten ohne Kochdaten; ein und dieselbe Map, damit Memos nicht bei jedem Rendern neu rechnen */
export const KEINE_KOCHDATEN = new Map();

/**
 * Eigene Kochdaten des Nutzers als Map Rezept-ID → letztes Kochdatum (ms). Einmal je Sitzung mit einer Abfrage
 * geladen und neu geladen, sobald ein Kochdatum angelegt oder gelöscht wird (kochdatenEreignis). Startseite und
 * Kochbuch bekommen sie von der App, statt je Rezept selbst nachzufragen (Tech-Check P32).
 *
 * @param {string|undefined} userId
 * @returns {{ kochdaten: Map<string, number>, geladen: boolean }} `geladen` ist false, bis die erste Abfrage
 *   für diesen Nutzer zurück ist (auch bei einem Fehler wird es true, dann mit leerer Map).
 */
export default function useEigeneKochdaten(userId) {
  const [stand, setStand] = useState({ userId: null, kochdaten: KEINE_KOCHDATEN, geladen: false });

  useEffect(() => {
    if (!userId) return undefined;
    let aktiv = true;
    let runde = 0;
    const laden = () => {
      runde += 1;
      const dieseRunde = runde;
      getAllCookDatesForUser(userId)
        .catch(() => new Map())
        .then((kochdaten) => {
          // Nur die letzte Runde zählt: Eine ältere Antwort darf eine neuere nicht überschreiben.
          if (!aktiv || dieseRunde !== runde) return;
          setStand({ userId, kochdaten: kochdaten instanceof Map ? kochdaten : new Map(), geladen: true });
        });
    };
    laden();
    window.addEventListener(KOCHDATEN_GEAENDERT, laden);
    return () => {
      aktiv = false;
      window.removeEventListener(KOCHDATEN_GEAENDERT, laden);
    };
  }, [userId]);

  if (!userId || stand.userId !== userId) return { kochdaten: KEINE_KOCHDATEN, geladen: false };
  return stand;
}
