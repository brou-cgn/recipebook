import { useCallback, useEffect, useMemo, useRef } from 'react';

export const LANGER_DRUCK_MS = 450;
// Ab dieser Bewegung ist es ein Scrollen der Liste, kein langer Druck
export const BEWEGUNG_TOLERANZ_PX = 10;
// So lange nach einer Berührung gelten Maus-Ereignisse als vom Browser nachgereicht
const NACHGEREICHTE_MAUS_MS = 800;

/**
 * Langer Druck auf eine Listenzeile (Vorschau wie das Kontextmenü in iOS), ohne dass der
 * normale Tipp auf die Zeile verloren geht:
 *
 *   const langerDruck = useLangerDruck((rezept) => setVorschau(rezept));
 *   <div {...langerDruck.binden(rezept)} onClick={() => { if (langerDruck.klickVerbraucht()) return; waehle(rezept); }}>
 *
 * - Berührung: nach LANGER_DRUCK_MS ohne nennenswerte Bewegung (Scrollen bricht ab). Der Klick,
 *   den der Browser nach dem Loslassen noch schicken kann, wird verschluckt (`klickVerbraucht`).
 * - Maus: Rechtsklick (Kontextmenü), das Gegenstück am Desktop.
 * - Das Kontextmenü des Browsers (iOS-Callout, Android-Menü) wird unterdrückt.
 *
 * Ein Exemplar reicht für eine ganze Liste: Es gibt immer nur eine Berührung zur Zeit.
 *
 * @param {(eintrag: *, info: {rect: (DOMRect|null)}) => void} onLangerDruck - bekommt den Eintrag und
 *   die Lage der gedrückten Zeile im Viewport (für eine Vorschau, die aus ihr herauswächst)
 * @param {{dauer?: number}} [optionen]
 */
export default function useLangerDruck(onLangerDruck, { dauer = LANGER_DRUCK_MS } = {}) {
  const timerRef = useRef(null);
  const startRef = useRef(null);
  const ausgeloestRef = useRef(false);
  const letzteBeruehrungRef = useRef(0);
  const beruehrungAktivRef = useRef(false);
  const callbackRef = useRef(onLangerDruck);

  useEffect(() => {
    callbackRef.current = onLangerDruck;
  }, [onLangerDruck]);

  const abbrechen = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    startRef.current = null;
  }, []);

  useEffect(() => abbrechen, [abbrechen]);

  const ausloesen = useCallback((eintrag, element) => {
    abbrechen();
    ausgeloestRef.current = true;
    // Kurzes haptisches Feedback, wo der Browser es kann (Android); iOS ignoriert es
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(10); } catch { /* ohne Vibration weiter */ }
    }
    // Die Lage der Zeile: Die Vorschau kann aus ihr herauswachsen
    const rect = element && typeof element.getBoundingClientRect === 'function'
      ? element.getBoundingClientRect()
      : null;
    if (callbackRef.current) callbackRef.current(eintrag, { rect });
  }, [abbrechen]);

  const binden = useCallback((eintrag) => ({
    onTouchStart: (e) => {
      ausgeloestRef.current = false;
      beruehrungAktivRef.current = true;
      const punkt = e.touches && e.touches[0];
      if (!punkt || e.touches.length > 1) {
        abbrechen();
        return;
      }
      startRef.current = { x: punkt.clientX, y: punkt.clientY };
      const element = e.currentTarget;
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => ausloesen(eintrag, element), dauer);
    },
    onTouchMove: (e) => {
      const start = startRef.current;
      const punkt = e.touches && e.touches[0];
      if (!start || !punkt) return;
      if (Math.hypot(punkt.clientX - start.x, punkt.clientY - start.y) > BEWEGUNG_TOLERANZ_PX) abbrechen();
    },
    onTouchEnd: (e) => {
      beruehrungAktivRef.current = false;
      letzteBeruehrungRef.current = Date.now();
      abbrechen();
      // Nach dem langen Druck keinen Klick nachschicken lassen (sonst würde die Zeile auch gewählt)
      if (ausgeloestRef.current && e.cancelable) e.preventDefault();
    },
    onTouchCancel: () => {
      beruehrungAktivRef.current = false;
      letzteBeruehrungRef.current = Date.now();
      abbrechen();
    },
    onMouseDown: (e) => {
      // Ein neuer echter Mausklick gilt wieder; nachgereichte Maus-Ereignisse einer Berührung nicht
      if (e.button === 0 && Date.now() - letzteBeruehrungRef.current > NACHGEREICHTE_MAUS_MS) {
        ausgeloestRef.current = false;
      }
    },
    onContextMenu: (e) => {
      e.preventDefault();
      // Android meldet den langen Druck zusätzlich als Kontextmenü: nur einmal öffnen
      const vonBeruehrung = beruehrungAktivRef.current
        || Date.now() - letzteBeruehrungRef.current < NACHGEREICHTE_MAUS_MS;
      if (vonBeruehrung && ausgeloestRef.current) return;
      ausloesen(eintrag, e.currentTarget);
    },
  }), [abbrechen, ausloesen, dauer]);

  /** true, wenn der anstehende Klick zum langen Druck gehört und ignoriert werden soll. */
  const klickVerbraucht = useCallback(() => {
    if (!ausgeloestRef.current) return false;
    ausgeloestRef.current = false;
    return true;
  }, []);

  // Dasselbe Objekt über alle Zeichnungen, damit Zeilen mit React.memo nicht mitzeichnen
  return useMemo(() => ({ binden, klickVerbraucht, abbrechen }), [binden, klickVerbraucht, abbrechen]);
}
