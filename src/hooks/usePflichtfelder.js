import { useEffect, useState } from 'react';
import FeldFehler from '../components/FeldFehler';
import usePrefersReducedMotion from './usePrefersReducedMotion';

const fehlerId = (feld) => `${feld}-fehler`;

/**
 * Pflichtfelder eines Formulars (Tech-Check M15): Fehlt beim Speichern etwas, steht die Meldung am ersten fehlenden
 * Feld statt in einem alert(), und die Seite rückt es in den Blick. Ist das Feld ausgefüllt, verschwindet sie.
 *
 *   const { pruefe, feldProps, feldFehler } = usePflichtfelder({
 *     title: !title.trim(), // Feld: ob es fehlt, in der Reihenfolge des Formulars
 *   });
 *   if (!pruefe()) return; // beim Speichern
 *   <input {...feldProps('title')} />
 *   {feldFehler('title', t('titelFehlt'))}
 *
 * @param {Object<string, boolean>} fehlend
 * @returns {{pruefe: function(): boolean, feldProps: function(string): Object, feldFehler: function(string, string): JSX.Element|null}}
 *   `pruefe` sagt, ob alles da ist
 */
export default function usePflichtfelder(fehlend) {
  const [gemeldet, setGemeldet] = useState({ feld: null, versuch: 0 });
  const wenigerBewegung = usePrefersReducedMotion();

  // Bei jedem Versuch, auch wenn dasselbe Feld noch fehlt: Wer speichert, steht oft weiter unten
  useEffect(() => {
    if (!gemeldet.feld) return;
    document.getElementById(fehlerId(gemeldet.feld))
      ?.scrollIntoView?.({ behavior: wenigerBewegung ? 'auto' : 'smooth', block: 'center' });
  }, [gemeldet, wenigerBewegung]);

  const pruefe = () => {
    const feld = Object.keys(fehlend).find((id) => fehlend[id]) ?? null;
    setGemeldet(({ versuch }) => ({ feld, versuch: versuch + 1 }));
    return feld === null;
  };

  const fehlt = (feld) => feld === gemeldet.feld && fehlend[feld];

  return {
    pruefe,
    feldProps: (feld) => (fehlt(feld) ? { 'aria-invalid': true, 'aria-describedby': fehlerId(feld) } : {}),
    // Neuer Schlüssel je Versuch: So liest eine Sprachausgabe die Meldung noch einmal vor
    feldFehler: (feld, text) => (fehlt(feld) ? <FeldFehler key={gemeldet.versuch} id={fehlerId(feld)}>{text}</FeldFehler> : null),
  };
}
