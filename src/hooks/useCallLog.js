import { useEffect, useRef, useState } from 'react';

const EMPTY = { calls: [], days: [], aggregates: [] };
const asList = (value) => (Array.isArray(value) ? value : []);

/**
 * Lädt ein Aufruf-Protokoll der Seite Küchenbetrieb (Einzelaufrufe, Tagesdokumente und zusammengefasste Monate/Jahre)
 * einmal, wenn sein Reiter zum ersten Mal offen ist (Tech-Check K2). Der Reiter bleibt danach erhalten
 * (BleibenderReiter), mit dem Protokoll darin: Wer zurückkommt, sieht es ohne neues Laden, auch wenn es erst nach dem
 * Verlassen ankam.
 *
 * @param {Function} load - () => Promise<{calls, days, aggregates}>, stabile Referenz
 * @returns {{loading: boolean, calls: Array, days: Array, aggregates: Array}}
 */
export default function useCallLog(load) {
  const [state, setState] = useState({ loading: true, ...EMPTY });
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    Promise.resolve()
      .then(load)
      .then((result) => setState({
        loading: false,
        calls: asList(result?.calls),
        days: asList(result?.days),
        aggregates: asList(result?.aggregates),
      }))
      .catch((error) => {
        console.error('Error loading call log:', error);
        setState({ loading: false, ...EMPTY });
      });
  }, [load]);

  return state;
}
