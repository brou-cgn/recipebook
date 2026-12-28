import { useEffect, useState } from 'react';

const LEER = [];

/**
 * Laufendes Abo einer Sammlung (subscribeTo… in src/utils) als Zustand.
 *
 * @param {function(function(Array): void): (function(): void)} abonniere - meldet jeden Stand an den übergebenen Callback und gibt
 *   zurück, was das Abo beendet. Muss über die Zeichnungen dieselbe Funktion bleiben (Modulebene oder useCallback): Eine neue beginnt das
 *   Abo von vorn, und das kann die ganze Sammlung noch einmal lesen (Tech-Check K1)
 * @param {boolean} [aktiv] - false: kein Abo, etwa ohne die Berechtigung dafür
 * @returns {{daten: Array, geladen: boolean, setDaten: function}} `geladen` ab dem ersten Stand
 */
export default function useAbo(abonniere, aktiv = true) {
  const [daten, setDaten] = useState(LEER);
  const [geladen, setGeladen] = useState(false);

  useEffect(() => {
    if (!aktiv) return undefined;
    return abonniere((stand) => {
      setDaten(stand);
      setGeladen(true);
    });
  }, [abonniere, aktiv]);

  return { daten, geladen, setDaten };
}
