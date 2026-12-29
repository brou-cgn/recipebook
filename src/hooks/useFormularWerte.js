import { useCallback, useState } from 'react';

/**
 * Alles, was in einem Formular steht, als ein Objekt. Geändert wird es nur über `setze(feld, wert)`. `wert` kann eine Funktion des jetzigen
 * Werts sein: für alles, was dauert (Hochladen, „Rückgängig“), denn in der Zeit ändert sich das Formular weiter.
 *
 * @param {object|function(): object} anfang
 * @returns {[object, function(string, *): void]}
 */
export default function useFormularWerte(anfang) {
  const [werte, setWerte] = useState(anfang);
  const setze = useCallback((feld, wert) => {
    setWerte((jetzt) => ({ ...jetzt, [feld]: typeof wert === 'function' ? wert(jetzt[feld]) : wert }));
  }, []);
  return [werte, setze];
}
