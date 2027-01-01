import { useEffect, useState } from 'react';
import { getOnboardingTestmodeActive } from '../utils/onboardingSettings';

/**
 * Der Onboarding-Testmodus der App (Einstellungen › Allgemein), einmal je Start geladen. Nur solange er an ist, gibt es die Einführungen
 * der Seiten (useSeitenEinfuehrung).
 *
 * @returns {boolean}
 */
export default function useOnboardingTestmodus() {
  const [testmodus, setTestmodus] = useState(false);

  useEffect(() => {
    getOnboardingTestmodeActive().then(setTestmodus);
  }, []);

  return testmodus;
}
