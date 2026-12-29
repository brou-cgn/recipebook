import { arrayMove } from '@dnd-kit/sortable';
import { istGetraenkeAbschnitt } from '../../utils/menuSections';
import { mitGetraenk, mitRezept, neuerAbschnitt, verschiebeEintrag } from './menueWerte';

/**
 * Was sich mit den Abschnitten eines Menüs und ihren Rezepten und Getränken tun lässt. Alles ändert den Stand, wie er dann ist, nicht den von
 * vorhin: Während „Rückgängig“ noch offen steht, sortiert jemand weiter um.
 *
 * @param {object} props
 * @param {Array<object>} props.sections
 * @param {function(string, *): void} props.setze
 * @param {Array<{id: string, recipeId?: string}>} props.imEvent - Getränke des Events in ihrer Reihenfolge
 * @param {function(string, function(): void): void} props.meldeEntfernt - Name und was „Rückgängig“ tut
 */
export default function abschnittsAktionen({ sections, setze, imEvent, meldeEntfernt }) {
  const aendere = (fn) => setze('sections', fn);
  const ersetze = (id, fn) => aendere((jetzt) => jetzt.map((abschnitt) => (abschnitt.id === id ? fn(abschnitt) : abschnitt)));
  const amEvent = (fn) => setze('verknuepft', (jetzt) => jetzt && { ...jetzt, ...fn(jetzt) });

  return {
    ergaenze: (name, index) => aendere((jetzt) => jetzt.toSpliced(index, 0, neuerAbschnitt(name))),
    verschiebe: (von, nach) => aendere((jetzt) => {
      const platz = (gesucht) => jetzt.findIndex(({ id }) => id === gesucht);
      return arrayMove(jetzt, platz(von), platz(nach));
    }),
    entferne: (abschnitt, name) => {
      const index = sections.indexOf(abschnitt);
      aendere((jetzt) => jetzt.filter(({ id }) => id !== abschnitt.id));
      meldeEntfernt(name, () => aendere((jetzt) => {
        // Rezepte, die inzwischen in einem anderen Abschnitt stehen, bleiben dort
        const recipeIds = abschnitt.recipeIds.filter((id) => !jetzt.some((anderer) => anderer.recipeIds.includes(id)));
        return jetzt.toSpliced(index, 0, { ...abschnitt, recipeIds });
      }));
    },

    fuegeHinzu: ({ id: abschnittId }, { art, id }) => aendere((jetzt) => (
      art === 'recipe' ? mitRezept(jetzt, abschnittId, id) : mitGetraenk(jetzt, abschnittId, id)
    )),
    verschiebeEintrag: (abschnitt, eintraege, von, nach) => {
      const neu = verschiebeEintrag(abschnitt, eintraege, von, nach, imEvent);
      ersetze(abschnitt.id, () => neu.abschnitt);
      if (istGetraenkeAbschnitt(abschnitt)) amEvent(() => ({ reihenfolge: neu.reihenfolge }));
    },
    entferneEintrag: (abschnitt, { art, id }, name) => {
      const feld = art === 'recipe' ? 'recipeIds' : 'drinkIds';
      const index = abschnitt[feld]?.indexOf(id) ?? -1;
      // Auch im Event, sonst stünde das Getränk gleich noch einmal da: dasselbe oder das zu diesem Rezept
      const ausEvent = istGetraenkeAbschnitt(abschnitt)
        ? imEvent.filter((getraenk) => (art === 'recipe' ? getraenk.recipeId : getraenk.id) === id).map((getraenk) => getraenk.id)
        : [];
      if (index >= 0) ersetze(abschnitt.id, (jetzt) => ({ ...jetzt, [feld]: jetzt[feld].filter((andere) => andere !== id) }));
      amEvent(({ entfernt }) => ({ entfernt: [...entfernt, ...ausEvent] }));
      meldeEntfernt(name, () => {
        if (index >= 0) aendere((jetzt) => (art === 'recipe' ? mitRezept : mitGetraenk)(jetzt, abschnitt.id, id, index));
        amEvent(({ entfernt }) => ({ entfernt: entfernt.filter((anderes) => !ausEvent.includes(anderes)) }));
      });
    },
  };
}
