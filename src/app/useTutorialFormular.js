import { addTutorial, updateTutorial } from '../utils/tutorialsFirestore';

/**
 * Das Formular für Tutorials: Langer Druck auf „Rezept hinzufügen“ legt eins an, langer Druck auf eine Tutorialkarte ändert es.
 *
 * @param {object} currentUser
 * @param {object} nav - aus useNavigation
 */
export default function useTutorialFormular(currentUser, { tutorialFormular, oeffne }) {
  const schliesse = () => oeffne({ tutorialFormular: null });
  return {
    neu: () => oeffne({ tutorialFormular: { tutorial: null } }),
    bearbeite: (tutorial) => oeffne({ tutorialFormular: { tutorial } }),
    /** Wirft bei Fehlern, die Meldung zeigt das Formular */
    speichere: async (felder) => {
      const { tutorial } = tutorialFormular;
      if (tutorial) await updateTutorial(tutorial.id, felder);
      else await addTutorial({ ...felder, createdBy: currentUser.id });
      schliesse();
    },
    schliesse,
  };
}
