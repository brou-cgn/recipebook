import { useEffect } from 'react';

function gibFrei(sperre) {
  try {
    const ergebnis = sperre.release();
    if (ergebnis && typeof ergebnis.catch === 'function') ergebnis.catch(() => {});
  } catch {
    // schon freigegeben
  }
}

let aktive = 0;

/** Läuft gerade etwas, das nicht abbrechen soll (siehe useBildschirmWach)? Gilt auch, wo der Browser den Bildschirm nicht wach halten kann */
export const istWach = () => aktive > 0;

/**
 * Hält den Bildschirm wach, solange `aktiv` gilt: im Kochmodus, solange ein Timer läuft (CookingSessionContext.js) und während alle Abläufe
 * nachgetragen werden (AblaufNachtragen.js).
 *
 * @param {boolean} aktiv
 */
export default function useBildschirmWach(aktiv) {
  useEffect(() => {
    if (!aktiv) return undefined;
    aktive += 1;
    return () => {
      aktive -= 1;
    };
  }, [aktiv]);

  useEffect(() => {
    if (!aktiv || !('wakeLock' in navigator)) return undefined;
    let gilt = true;
    let sperre = null;
    const hole = async () => {
      try {
        const neue = await navigator.wakeLock.request('screen');
        if (!neue) return;
        // Die Antwort kam erst nach dem Verlassen: Sonst bliebe der Bildschirm an, bis die Seite in den Hintergrund geht
        if (!gilt) {
          gibFrei(neue);
          return;
        }
        if (sperre) gibFrei(sperre);
        sperre = neue;
      } catch {
        // Nicht erlaubt (z. B. Energiesparmodus): Der Bildschirm geht dann aus wie sonst auch
      }
    };
    hole();
    // Der Browser gibt die Sperre frei, wenn die Seite verdeckt wird
    const beiSichtbarkeit = () => {
      if (document.visibilityState === 'visible') hole();
    };
    document.addEventListener('visibilitychange', beiSichtbarkeit);
    return () => {
      gilt = false;
      document.removeEventListener('visibilitychange', beiSichtbarkeit);
      if (sperre) gibFrei(sperre);
    };
  }, [aktiv]);
}
