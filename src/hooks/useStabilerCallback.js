import { useCallback, useLayoutEffect, useRef } from 'react';

/**
 * Funktion, die über alle Zeichnungen hinweg dieselbe bleibt und immer die neueste Fassung ruft. Gedacht für Callbacks an Komponenten
 * mit React.memo (Rezeptkarten, Tech-Check P3): Eine bei jedem Zeichnen neu angelegte Funktion ließe sie jedes Mal mitzeichnen.
 * Nur aus Ereignissen rufen, nicht beim Zeichnen: Die neue Fassung gilt erst, wenn die Ansicht steht.
 *
 * @template {Function} F
 * @param {F} fn
 * @returns {F}
 */
export default function useStabilerCallback(fn) {
  const neueste = useRef(fn);
  useLayoutEffect(() => {
    neueste.current = fn;
  });
  return useCallback((...args) => neueste.current(...args), []);
}
