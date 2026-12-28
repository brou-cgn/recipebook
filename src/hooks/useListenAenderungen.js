import { useState } from 'react';
import { deleteCuisineTypeIcon, renameCuisineTypeIcon } from '../utils/buttonIconsFirestore';
import { removeMealCategoryFromImages, renameMealCategoryInImages } from '../utils/categoryImages';

const alsListe = (wert) => (Array.isArray(wert) ? wert : [wert].filter(Boolean));

/** Umbenannte und gelöschte Einträge einer Liste, bis die Einstellungen gespeichert werden */
function useVorgemerkt() {
  const [umbenannt, setUmbenannt] = useState([]);
  const [geloescht, setGeloescht] = useState([]);
  return {
    umbenannt,
    geloescht,
    /** Zweimal umbenannt zählt als einmal: In den Rezepten steht noch der erste Name */
    benenneUm: (alt, neu) => setUmbenannt((bisher) => {
      const von = bisher.find((eintrag) => eintrag.nach === alt)?.von ?? alt;
      const rest = bisher.filter((eintrag) => eintrag.nach !== alt);
      return von === neu ? rest : [...rest, { von, nach: neu }];
    }),
    loesche: (name) => setGeloescht((bisher) => (bisher.includes(name) ? bisher : [...bisher, name])),
    behalte: (name) => setGeloescht((bisher) => bisher.filter((eintrag) => eintrag !== name)),
    vergiss: () => {
      setUmbenannt([]);
      setGeloescht([]);
    },
  };
}

/**
 * Werte eines Rezeptfelds nach dem Umbenennen und Löschen von Listeneinträgen.
 * @returns {string[]|null} null, wenn sich nichts ändert
 */
export function mitListenAenderungen(wert, { umbenannt, geloescht }) {
  const werte = alsListe(wert);
  const neu = werte
    .map((name) => umbenannt.find((eintrag) => eintrag.von === name)?.nach ?? name)
    .filter((name) => !geloescht.includes(name));
  return neu.length === werte.length && neu.every((name, i) => name === werte[i]) ? null : neu;
}

/**
 * Umbenannte und gelöschte Küchentypen und Speisekategorien (Einstellungen › Listen & Kategorien). Sie werden erst mit
 * „Einstellungen speichern“ in Symbole, Kategoriebilder und Rezepte übernommen, wie jede andere Änderung an den Listen.
 *
 * @param {Object[]} allRecipes
 * @param {(id: string, updates: Object) => Promise<void>} onUpdateRecipe
 */
export default function useListenAenderungen(allRecipes, onUpdateRecipe) {
  const kuechentypen = useVorgemerkt();
  const kategorien = useVorgemerkt();

  const uebertrage = async (vorgemerkt, feld, { benenneBildUm, loescheBild }) => {
    await Promise.all(vorgemerkt.umbenannt.map(({ von, nach }) => benenneBildUm(von, nach)));
    await Promise.all(vorgemerkt.geloescht.map((name) => loescheBild(name)));
    for (const rezept of allRecipes) {
      const neu = mitListenAenderungen(rezept[feld], vorgemerkt);
      if (neu) await onUpdateRecipe(rezept.id, { [feld]: neu });
    }
    vorgemerkt.vergiss();
  };

  return {
    kuechentypen,
    kategorien,
    uebertrageAlle: async () => {
      await uebertrage(kuechentypen, 'kulinarik', { benenneBildUm: renameCuisineTypeIcon, loescheBild: deleteCuisineTypeIcon });
      await uebertrage(kategorien, 'speisekategorie', { benenneBildUm: renameMealCategoryInImages, loescheBild: removeMealCategoryFromImages });
    },
    vergissAlle: () => {
      kuechentypen.vergiss();
      kategorien.vergiss();
    },
  };
}
