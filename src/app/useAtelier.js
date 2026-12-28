import { useEffect, useMemo, useState } from 'react';
import { getOnboardingTestmodeActive, shouldShowOnboardingOverlay } from '../utils/onboardingSettings';

/** Speisekategorien der Rezepte in den interaktiven Listen */
function vorhandeneKategorien(interactiveLists, recipes) {
  const listen = new Set(interactiveLists.map(({ id }) => id));
  const inListen = new Set(interactiveLists.flatMap(({ recipeIds }) => (Array.isArray(recipeIds) ? recipeIds : [])));
  const kategorien = recipes
    .filter(({ id, groupId }) => listen.has(groupId) || inListen.has(id))
    .flatMap(({ speisekategorie }) => speisekategorie)
    .map((kategorie) => (typeof kategorie === 'string' ? kategorie.trim() : ''));
  return [...new Set(kategorien)].filter(Boolean).sort((a, b) => a.localeCompare(b, 'de'));
}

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
