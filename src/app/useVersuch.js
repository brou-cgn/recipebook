import { useTexte } from '../contexts/SpracheContext';
import appMeldungenTexte from '../i18n/texte/appMeldungen';
import { zeigeHinweis } from '../utils/hinweis';

/**
 * Für alles, was speichert oder löscht: Scheitert es, sagt ein Hinweis, was nicht geklappt hat, und der Fehler steht in der Konsole.
 * @returns {function(string, function(): Promise): Promise<boolean>} Schlüssel aus appMeldungen.js und die Arbeit; true, wenn sie gelang
 */
export default function useVersuch() {
  const t = useTexte(appMeldungenTexte);
  return async (fehlerText, arbeite) => {
    try {
      await arbeite();
      return true;
    } catch (error) {
      console.error(`${fehlerText}:`, error);
      zeigeHinweis(t(fehlerText), { art: 'fehler' });
      return false;
    }
  };
}
