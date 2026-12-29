import { useEffect, useLayoutEffect, useRef } from 'react';
import { restoreScrollPosition } from '../utils/sessionRestore';

/**
 * Wo die Seite steht, wenn statt einer Ansicht eine andere zu sehen ist (Tech-Check P77): Was aufgeht, beginnt oben, und was darunter lag,
 * steht beim Zurück wieder dort, wo es war. Der Browser bliebe auf derselben Höhe und zeigte die neue Ansicht mittendrin.
 *
 * Gehört in die Komponente, die zwischen den Ansichten wechselt und dabei stehen bleibt.
 *
 * @param {string|boolean|undefined} ort - welche Ansicht zu sehen ist; beim Zurück wieder derselbe Wert
 * @param {*} [anfang] - ein neuer Wert beginnt von vorn, auch am selben Ort: Dahinter führt kein Zurück mehr
 */
export default function useSeitenstelle(ort, anfang) {
  const gezeigt = useRef({ ort, anfang });
  const darunter = useRef([]); // { ort, y } der Ansichten unter dieser, die unterste zuerst
  const haltAn = useRef(null);

  const gewechselt = () => gezeigt.current.ort !== ort || gezeigt.current.anfang !== anfang;
  // Jetzt, denn im Effekt steht schon die neue Ansicht da, und ist sie kürzer, ist die alte Stelle weg
  const y = gewechselt() ? window.scrollY : null;

  useLayoutEffect(() => {
    if (!gewechselt()) return;
    const vorher = gezeigt.current;
    gezeigt.current = { ort, anfang };
    const vonVorn = vorher.anfang !== anfang;
    if (vonVorn) darunter.current = [];
    const tiefe = darunter.current.findIndex((ansicht) => ansicht.ort === ort);
    const zurueck = darunter.current[tiefe]?.y;
    if (tiefe >= 0) darunter.current.length = tiefe;
    else if (!vonVorn) darunter.current.push({ ort: vorher.ort, y });
    haltAn.current?.();
    window.scrollTo(0, 0); // eslint-disable-line no-restricted-syntax -- hier ist die eine Stelle dafür
    haltAn.current = restoreScrollPosition(zurueck); // versucht es eine Weile, bis die Seite hoch genug ist
  });
  useEffect(() => () => haltAn.current?.(), []);
}

/**
 * Dasselbe als Zeile vor den Ansichten. So läuft es vor deren Effekten, und ein Formular, das Eingaben von vorhin zeigt, geht danach an die
 * Stelle, die zu ihnen gehört (useEingabenVonVorhin.js).
 */
export function Seitenstelle({ ort, anfang }) {
  useSeitenstelle(ort, anfang);
  return null;
}
