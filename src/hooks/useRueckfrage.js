import { useCallback, useEffect, useRef, useState } from 'react';
import ConfirmDialog from '../components/ConfirmDialog';

/**
 * Rückfrage im Dialog der App statt window.confirm (Tech-Check M15), mit der Antwort als Promise:
 *
 *   const { frageNach, rueckfrage } = useRueckfrage();
 *   if (!await frageNach({ title, message, confirmLabel, confirmVariant: 'primary' })) return;
 *   …
 *   {rueckfrage} // im JSX der Ansicht
 *
 * Schließt sich die Ansicht vorher, gilt das als Nein. Eine neue Frage ersetzt die alte.
 *
 * @returns {{frageNach: function({title: string, message: string, confirmLabel?: string, confirmVariant?: string}): Promise<boolean>,
 *   rueckfrage: JSX.Element|null}}
 */
export default function useRueckfrage() {
  const [frage, setFrage] = useState(null);
  const antwortRef = useRef(null);

  const antworte = useCallback((ja) => {
    const antwort = antwortRef.current;
    antwortRef.current = null;
    setFrage(null);
    antwort?.(ja);
  }, []);

  useEffect(() => () => {
    antwortRef.current?.(false);
    antwortRef.current = null;
  }, []);

  const frageNach = useCallback((neue) => new Promise((fertig) => {
    antwortRef.current?.(false);
    antwortRef.current = fertig;
    setFrage(neue);
  }), []);

  return {
    frageNach,
    rueckfrage: frage && <ConfirmDialog {...frage} onConfirm={() => antworte(true)} onCancel={() => antworte(false)} />,
  };
}
