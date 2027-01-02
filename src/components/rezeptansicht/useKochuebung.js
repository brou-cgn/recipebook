import { useEffect, useRef } from 'react';
import { useUebungslauf } from '../einfuehrung/uebungslauf';

/**
 * Die Übung der Einführung im Kochmodus (einfuehrung/kochmodus.js, Folge `kochmodus-mehrere`): Das Mitglied nimmt ein zweites Rezept
 * dazu und wechselt zurück. Solange sie läuft, speichert die Kochsitzung nichts (contexts/CookingSessionContext.js). Endet sie, auch
 * durch „Überspringen“, schließt das Fenster „Was kochst du dazu?“, und es kocht wieder nur das Rezept von vorher, an seinem Schritt.
 *
 * @param {object} props
 * @param {object} props.sitzung - aus useCookingSession
 * @param {boolean} props.parallel - kocht diese Ansicht in der Sitzung mit?
 * @param {string} props.recipeId - das Rezept vorn
 * @param {function(): void} props.onEnde - schließt das Fenster „Was kochst du dazu?“, falls es offen ist
 * @returns {boolean} ob die Übung läuft
 */
export default function useKochuebung({ sitzung, parallel, recipeId, onEnde }) {
  const laeuft = useUebungslauf('kochmodus-mehrere') && parallel;
  // Beginn und Ende hängen nur an der Übung selbst: Das Rezept vorn wechselt in ihr zweimal
  const jetzt = useRef(null);
  jetzt.current = { sitzung, recipeId, onEnde };
  useEffect(() => {
    if (!laeuft) return undefined;
    jetzt.current.sitzung.beginneUebung(jetzt.current.recipeId);
    return () => {
      jetzt.current.onEnde();
      jetzt.current.sitzung.beendeUebung();
    };
  }, [laeuft]);
  return laeuft;
}
