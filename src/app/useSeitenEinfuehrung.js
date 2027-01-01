import { useCallback, useState } from 'react';
import { shouldShowOnboardingOverlay } from '../utils/onboardingSettings';
import { merkeEinfuehrungGesehen } from '../utils/userManagement';

/** Nur mit dem Finger auf dem Handy: Die Einführungen führen durch Gesten und Knöpfe, die es am Rechner so nicht gibt */
const istHandy = () => window.innerWidth <= 768 && Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);

/**
 * Ob jemand jetzt die Einführung einer Seite bekommt (components/einfuehrung/, docs/vorhaben/onboarding-videos.md): beim ersten Öffnen
 * der Seite, solange er sie noch nie beendet oder übersprungen hat. Wie jede Einführung der App sieht sie nur, wessen Rolle die
 * Berechtigung „Onboarding-Testmodus“ hat, und nur, solange der Testmodus eingeschaltet ist (Einstellungen › Allgemein).
 *
 * „Gesehen“ steht am Profil (`einfuehrungenGesehen`), gilt also auf jedem Gerät. Gäste haben kein Profil und bekommen keine Einführung.
 *
 * @param {object} args
 * @param {object} args.currentUser
 * @param {function(object): void} args.aendereNutzer - aus useAnmeldung
 * @param {boolean} args.testmodus - der Onboarding-Testmodus der App (useOnboardingTestmodus)
 * @param {?string} args.seite - die Seite, die gerade offen dasteht und eine Einführung hat ('kochbuch'), sonst null
 * @returns {{seite: ?string, beende: function(string): void}} `seite`, solange ihre Einführung dran ist
 */
export default function useSeitenEinfuehrung({ currentUser, aendereNutzer, testmodus, seite }) {
  const { id, isGuest, einfuehrungenGesehen } = currentUser;
  // Seite, deren Einführung diesmal keine ihrer Stellen fand
  const [ausgesetzt, setAusgesetzt] = useState(null);
  const dran = Boolean(seite)
    && !isGuest
    && shouldShowOnboardingOverlay(currentUser, testmodus)
    && !(einfuehrungenGesehen || []).includes(seite)
    && ausgesetzt !== seite
    && istHandy();

  const beende = useCallback((grund) => {
    // Nichts gezeigt heißt nicht gesehen: Beim nächsten Start der App versucht sie es wieder
    if (grund === 'leer') {
      setAusgesetzt(seite);
      return;
    }
    // Erst die App, dann das Profil: Scheitert das Speichern, bleibt die Einführung wenigstens bis zum nächsten Start weg
    aendereNutzer({ einfuehrungenGesehen: [...(einfuehrungenGesehen || []), seite] });
    merkeEinfuehrungGesehen(id, seite)
      .catch((error) => console.error('Einführung nicht als gesehen gespeichert:', error));
  }, [aendereNutzer, einfuehrungenGesehen, id, seite]);

  return { seite: dran ? seite : null, beende };
}
