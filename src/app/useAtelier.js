import { useMemo, useState } from 'react';
import { kategorienAus } from '../utils/atelierKategorien';
import { liegtInListe } from '../utils/listenRezepte';

/** Speisekategorien der Rezepte in den interaktiven Listen */
const vorhandeneKategorien = (interactiveLists, recipes) => kategorienAus(
  recipes.filter((recipe) => interactiveLists.some((liste) => liegtInListe(recipe, liste)))
);

/**
 * Das Atelier: die gewählten Speisekategorien und der Weg hinein.
 *
 * @param {object} daten - aus useAppDaten
 * @param {object} nav - aus useNavigation
 */
export default function useAtelier({ interactiveLists, recipes }, { wechsle, setAtelierStand }) {
  const [auswahl, setAuswahl] = useState([]);

  const kategorien = useMemo(() => vorhandeneKategorien(interactiveLists, recipes), [interactiveLists, recipes]);
  const gewaehlt = useMemo(() => auswahl.filter((kategorie) => kategorien.includes(kategorie)), [auswahl, kategorien]);

  return {
    gewaehlt,
    setAuswahl,
    /** Öffnet eine Liste des Ateliers, ohne Angabe die zuletzt offene */
    oeffneListe: (listId) => {
      setAtelierStand(listId ? { listId } : null);
      wechsle('tagesmenu');
    },
  };
}
