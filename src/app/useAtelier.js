import { useEffect, useMemo, useState } from 'react';
import { kategorienAus } from '../utils/atelierKategorien';
import { liegtInListe } from '../utils/listenRezepte';
import { getOnboardingTestmodeActive, shouldShowOnboardingOverlay } from '../utils/onboardingSettings';

/** Speisekategorien der Rezepte in den interaktiven Listen */
const vorhandeneKategorien = (interactiveLists, recipes) => kategorienAus(
  recipes.filter((recipe) => interactiveLists.some((liste) => liegtInListe(recipe, liste)))
);

/**
 * Das Atelier: gewählte Speisekategorien, der Weg hinein und die Einführung davor (AtelierEinfuehrung). Die Einführung sieht nur, wer die
 * Berechtigung onboardingTestmode hat, und nur, solange der Testmodus eingeschaltet ist.
 *
 * @param {object} currentUser
 * @param {object} daten - aus useAppDaten
 * @param {object} nav - aus useNavigation
 */
export default function useAtelier(currentUser, { interactiveLists, recipes }, { wechsle, setAtelierStand }) {
  const [testmodus, setTestmodus] = useState(false);
  const [einfuehrung, setEinfuehrung] = useState(null); // 'willkommen', 'wischen', 'geschmack' oder null
  const [auswahl, setAuswahl] = useState([]);

  useEffect(() => {
    getOnboardingTestmodeActive().then(setTestmodus);
  }, []);

  const oeffneVonOben = (view) => {
    wechsle(view);
    window.scrollTo(0, 0);
  };

  const kategorien = useMemo(() => vorhandeneKategorien(interactiveLists, recipes), [interactiveLists, recipes]);
  const gewaehlt = useMemo(() => auswahl.filter((kategorie) => kategorien.includes(kategorie)), [auswahl, kategorien]);

  return {
    kategorien,
    gewaehlt,
    setAuswahl,
    einfuehrung,
    /** Öffnet eine Liste des Ateliers, ohne Angabe die zuletzt offene */
    oeffneListe: (listId) => {
      setAtelierStand(listId ? { listId } : null);
      oeffneVonOben('tagesmenu');
    },
    /** @returns {boolean} ob sie jetzt offen ist */
    beginneEinfuehrung: () => {
      const zeigen = shouldShowOnboardingOverlay(currentUser, testmodus);
      if (zeigen) setEinfuehrung('willkommen');
      return zeigen;
    },
    nachWillkommen: () => {
      setEinfuehrung(null);
      oeffneVonOben('atelierCategorySelection');
    },
    nachKategorien: () => setEinfuehrung('wischen'),
    nachWischen: (richtung) => {
      oeffneVonOben('tagesmenu');
      setEinfuehrung(richtung === 'u' ? 'geschmack' : null);
    },
    nachGeschmack: () => setEinfuehrung(null),
  };
}
