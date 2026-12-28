import { useEffect, useRef, useState } from 'react';
import { nachUebergang } from '../components/bottomNavMorph';

/**
 * Werte, die eine Seite bei jedem Besuch neu lädt, für die Dauer der Sitzung (bis zum Neuladen der App) merken und
 * erst nach dem Übergang der Bottom Bar auffrischen (Tech-Check P33). Ab dem zweiten Besuch steht so der letzte
 * Stand sofort da statt „Laden…“, und die Abfragen laufen nicht mehr, während die Pille zur Leiste wird.
 *
 * Schlüssel enthalten die uid, wo der Wert vom Nutzer abhängt. Beim Abmelden lädt die App neu, damit ist alles vergessen.
 */
// Schlüssel -> { wert } (die Hülle unterscheidet „geladen, Wert undefined“ von „nicht geladen“)
const speicher = new Map();
// Zählt sitzungVergessen mit: ein Laden, das davor begonnen hat, schreibt danach nichts mehr in den Speicher
let generation = 0;

/** @internal Nur für Tests: Leert den Speicher. */
export function sitzungVergessen() {
  speicher.clear();
  generation += 1;
}

/**
 * true, sobald kein Übergang der Bottom Bar mehr läuft (beim Einhängen gemessen). Ohne Übergang (erster Aufruf der
 * App, Desktop) sofort im nächsten Durchlauf.
 */
export function useNachUebergang() {
  const [bereit, setBereit] = useState(false);
  useEffect(() => {
    let aktiv = true;
    nachUebergang().then(() => {
      if (aktiv) setBereit(true);
    });
    return () => {
      aktiv = false;
    };
  }, []);
  return bereit;
}

/**
 * @param {string|null} schluessel - null: nichts laden (Wert bleibt `leer`)
 * @param {() => Promise<*>} laden - lädt den frischen Wert
 * @param {{ bereit: boolean, fehlerWert?: * }} optionen - `bereit` aus useNachUebergang; `fehlerWert` gilt nach
 *   einem Fehler (nicht gemerkt; ein gemerkter Wert bleibt stehen)
 * @returns {{ wert: *, geladen: boolean }} `geladen` ist false, solange weder ein gemerkter noch ein frischer Wert da ist
 */
export default function useSitzungsWert(schluessel, laden, { bereit, fehlerWert = null }) {
  const ladenRef = useRef(laden);
  ladenRef.current = laden;
  const fehlerWertRef = useRef(fehlerWert);
  fehlerWertRef.current = fehlerWert;
  const [stand, setStand] = useState(() => ({ schluessel, eintrag: schluessel ? speicher.get(schluessel) : undefined }));

  useEffect(() => {
    if (!schluessel || !bereit) return undefined;
    let aktiv = true;
    const begonnenIn = generation;
    Promise.resolve()
      .then(() => ladenRef.current())
      .then((wert) => {
        const eintrag = { wert };
        // Auch merken, wenn die Seite schon verlassen ist: der nächste Besuch zeigt dann diesen Stand
        if (begonnenIn === generation) speicher.set(schluessel, eintrag);
        if (aktiv) setStand({ schluessel, eintrag });
      })
      .catch(() => {
        if (!aktiv) return;
        setStand((alt) => {
          if (alt.schluessel === schluessel && alt.eintrag) return alt;
          return { schluessel, eintrag: speicher.get(schluessel) || { wert: fehlerWertRef.current } };
        });
      });
    return () => {
      aktiv = false;
    };
  }, [schluessel, bereit]);

  if (!schluessel) return { wert: undefined, geladen: false };
  // Neuer Schlüssel (etwa eine andere Liste): bis zum frischen Wert gilt, was die Sitzung dazu schon kennt
  const eintrag = stand.schluessel === schluessel ? stand.eintrag : speicher.get(schluessel);
  return { wert: eintrag ? eintrag.wert : undefined, geladen: Boolean(eintrag) };
}
