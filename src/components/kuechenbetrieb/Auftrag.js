import { useState } from 'react';

/**
 * Knöpfe, die etwas Längeres anstoßen, meist eine Cloud Function; daneben steht, was daraus wurde (AuftragsMeldung).
 * @returns {{laeuft: string|null, meldung: Object|null, starte: Function}} `laeuft` ist der Name des laufenden Auftrags
 */
export function useAuftrag() {
  const [laeuft, setLaeuft] = useState(null);
  const [meldung, setMeldung] = useState(null);

  /**
   * @param {string} name
   * @param {() => Promise<string>} auftrag - liefert die Erfolgsmeldung
   * @param {string} fehler - Anfang der Fehlermeldung, ohne Punkt
   */
  const starte = async (name, auftrag, fehler) => {
    setMeldung(null);
    setLaeuft(name);
    try {
      setMeldung({ text: await auftrag() });
    } catch (error) {
      setMeldung({ text: error?.message ? `${fehler}: ${error.message}` : `${fehler}.`, istFehler: true });
    } finally {
      setLaeuft(null);
    }
  };

  return { laeuft, meldung, starte };
}

export function AuftragsMeldung({ meldung }) {
  if (!meldung) return null;
  return (
    <span className={`app-calls-feedback${meldung.istFehler ? ' is-error' : ''}`} role={meldung.istFehler ? 'alert' : 'status'}>
      {meldung.text}
    </span>
  );
}
