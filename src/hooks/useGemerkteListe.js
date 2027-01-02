import { useCallback, useEffect, useRef, useState } from 'react';
import { fingerabdruckVon } from '../utils/einkaufsliste';
import { deleteEinkaufsliste, saveEinkaufsliste, subscribeEinkaufsliste } from '../utils/einkaufslistenFirestore';

const LEER = { haken: [], geholt: [] };

const vereint = (a, b) => [...new Set([...a, ...b])];

/**
 * Haken und zurückgeholte Zeilen einer Einkaufsliste, gemerkt je Person auf allen Geräten (Vorhaben
 * docs/vorhaben/vorrat.md, PR 3). Sie gelten nur, solange die Liste dieselben Zeilen hat.
 *
 * Bis zur ersten eigenen Änderung folgt der Stand dem Server (auch einem zweiten Gerät), danach führt dieses Gerät.
 *
 * In der Übung der Einführung (components/einfuehrung/einkaufsliste.js) ist eine Änderung nur zu sehen: Gemerkt wird sie nicht,
 * und mit dem Ende der Übung steht wieder da, was vorher dastand.
 *
 * @param {Object} optionen
 * @param {string|null} optionen.uid - ohne uid oder listeId gilt der Stand nur, solange die Liste offen ist
 * @param {string|null} optionen.listeId - z. B. „menue_<ID>“
 * @param {string[]} optionen.schluessel - Schlüssel aller Zeilen (schluesselJeZeile), beim Öffnen festgehalten
 * @param {{ portionen: Object, vorgabe: string }|null} [optionen.portionen] - mitzumerken (portionenZumMerken)
 * @param {boolean} [optionen.uebung] - die Übung der Einführung läuft
 * @param {(stand: { haken: string[], geholt: string[] }) => boolean} optionen.istErledigt
 * @returns {{ haken: string[], geholt: string[], gemerktAm: number|null, aendere: (fn: Function) => void }}
 *   `gemerktAm`: Zeitpunkt der letzten Änderung, solange der gemerkte Stand unverändert zu sehen ist
 */
export default function useGemerkteListe({ uid, listeId, schluessel, portionen = null, uebung = false, istErledigt }) {
  const [fingerabdruck] = useState(() => fingerabdruckVon(schluessel));
  const [portionenBeimOeffnen] = useState(portionen);
  const [stand, setStand] = useState(LEER);
  const [gemerktAm, setGemerktAm] = useState(null);
  // Was in der Übung geändert wurde; null, solange dort nichts geändert ist
  const [geuebt, setGeuebt] = useState(null);
  const standRef = useRef(LEER);
  const geaendertRef = useRef(false);
  const geladenRef = useRef(false);
  const istErledigtRef = useRef(istErledigt);
  useEffect(() => { istErledigtRef.current = istErledigt; });

  const zeige = useCallback((neu) => {
    standRef.current = neu;
    setStand(neu);
  }, []);

  const speichere = useCallback(() => {
    if (!uid || !listeId) return;
    const { haken, geholt } = standRef.current;
    const vergessen = (haken.length === 0 && geholt.length === 0) || istErledigtRef.current(standRef.current);
    (vergessen
      ? deleteEinkaufsliste(uid, listeId)
      : saveEinkaufsliste(uid, listeId, { fingerabdruck, haken, geholt, ...portionenBeimOeffnen })
    ).catch((error) => console.error('Haken der Einkaufsliste merken:', error));
  }, [uid, listeId, fingerabdruck, portionenBeimOeffnen]);

  useEffect(() => {
    if (!uid || !listeId) return undefined;
    let abmelden = () => {};
    let beendet = false;
    const beende = () => { beendet = true; abmelden(); };
    abmelden = subscribeEinkaufsliste(uid, listeId, (gemerkt) => {
      if (beendet) return;
      const ersterStand = !geladenRef.current;
      geladenRef.current = true;
      const gilt = gemerkt?.fingerabdruck === fingerabdruck;
      const { haken, geholt } = gilt ? gemerkt : LEER;
      if (!geaendertRef.current) {
        zeige({ haken, geholt });
        setGemerktAm(gilt ? gemerkt.geaendertAmMs : null);
        return;
      }
      // Schon getippt, bevor der gemerkte Stand da war: beides zusammenlegen, dann führt dieses Gerät
      if (ersterStand) {
        zeige({ haken: vereint(haken, standRef.current.haken), geholt: vereint(geholt, standRef.current.geholt) });
        speichere();
      }
      beende();
    }, (error) => {
      console.error('Haken der Einkaufsliste laden:', error);
      geladenRef.current = true;
    });
    if (beendet) abmelden();
    return beende;
  }, [uid, listeId, fingerabdruck, zeige, speichere]);

  useEffect(() => {
    if (!uebung) setGeuebt(null);
  }, [uebung]);

  const aendere = useCallback((fn) => {
    if (uebung) {
      setGeuebt((bisher) => fn(bisher || standRef.current));
      return;
    }
    geaendertRef.current = true;
    setGemerktAm(null);
    zeige(fn(standRef.current));
    // Ohne den gemerkten Stand zu kennen nichts überschreiben; das Abo speichert, sobald er da ist
    if (geladenRef.current) speichere();
  }, [uebung, zeige, speichere]);

  return { ...(uebung && geuebt ? geuebt : stand), gemerktAm, aendere };
}
