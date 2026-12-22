import { useCallback, useEffect, useRef } from 'react';
import { gemerktePortionen } from '../utils/einkaufPortionen';
import { ladeEinkaufsliste } from '../utils/einkaufslistenFirestore';

/**
 * Holt beim Tipp auf die Einkaufsliste die Portionen der angefangenen Liste (Vorhaben docs/vorhaben/vorrat.md, PR 4).
 *
 * @param {Object} optionen
 * @param {string|null} optionen.uid - ohne uid (Gast, geteilte Ansicht) geht die Liste sofort mit der Vorgabe auf
 * @param {string} optionen.listeId - z. B. „menue_<ID>“
 * @returns {(vorgabe: Object, gewaehlt: Object|null, oeffne: (portionen: Object|null) => void) => void}
 *   ruft `oeffne` genau einmal auf (Parameter und Ergebnis: gemerktePortionen in einkaufPortionen.js), außer die
 *   Ansicht zeigt inzwischen etwas anderes; ein zweiter Tipp während des Ladens zählt nicht
 */
export default function useGemerktePortionen({ uid, listeId }) {
  const offeneListeRef = useRef(null);
  const laedtRef = useRef(null);
  useEffect(() => {
    offeneListeRef.current = listeId;
    return () => { offeneListeRef.current = null; };
  }, [listeId]);

  return useCallback((vorgabe, gewaehlt, oeffne) => {
    if (!uid) {
      oeffne(null);
      return;
    }
    if (laedtRef.current === listeId) return;
    laedtRef.current = listeId;
    ladeEinkaufsliste(uid, listeId, (gemerkt) => {
      laedtRef.current = null;
      if (offeneListeRef.current === listeId) oeffne(gemerktePortionen(gemerkt, vorgabe, gewaehlt));
    });
  }, [uid, listeId]);
}
