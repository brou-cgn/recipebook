import { useEffect, useMemo, useState } from 'react';
import { getAllMembersSwipeFlagDocsForList } from '../../utils/recipeSwipeFlags';
import { gemeinsameKandidaten, listenMitglieder, rezepteDerListe } from '../../utils/listenRezepte';
import { ersetzeRezept } from './useSwipes';

/**
 * Gemeinsame Kandidaten aller Listen auf einmal, je Liste höchstens `grenze`. Geladen wird erst, wenn die Ansicht offen ist.
 *
 * @param {object} optionen
 * @param {boolean} optionen.aktiv
 * @param {Array<object>} optionen.listen
 * @param {Array<object>} optionen.recipes
 * @param {string} optionen.userId
 * @param {number} optionen.grenze
 * @returns {{ geladen: boolean, kandidaten: Array<{recipe: object, liste: object}>, liesNach: Function }} ein Rezept aus mehreren
 *   Listen steht einmal da, mit der ersten davon
 */
export default function useAlleListen({ aktiv, listen, recipes, userId, grenze }) {
  const [eintraege, setEintraege] = useState(null); // Liste → Mitglied → Rezept → Eintrag
  // Als Text, damit nicht jede Änderung an einer Liste alles neu lädt, sondern nur andere Listen oder Mitglieder
  const abfragen = JSON.stringify(listen.map((liste) => [liste.id, listenMitglieder(liste)]).filter(([, mitglieder]) => mitglieder.length > 1));

  useEffect(() => {
    if (!aktiv) return undefined;
    let aktuell = true;
    setEintraege(null);
    Promise.all(JSON.parse(abfragen).map(async ([listId, mitglieder]) => [listId, await getAllMembersSwipeFlagDocsForList(listId, mitglieder)]))
      .then((jeListe) => { if (aktuell) setEintraege(Object.fromEntries(jeListe)); });
    return () => { aktuell = false; };
  }, [aktiv, abfragen]);

  const kandidaten = useMemo(() => {
    const jeRezept = new Map();
    if (eintraege) {
      listen.forEach((liste) => {
        gemeinsameKandidaten(rezepteDerListe(liste, recipes), listenMitglieder(liste), eintraege[liste.id] || {}, userId)
          .slice(0, grenze)
          .filter(({ id }) => !jeRezept.has(id))
          .forEach((recipe) => jeRezept.set(recipe.id, { recipe, liste }));
      });
    }
    return [...jeRezept.values()];
  }, [eintraege, listen, recipes, userId, grenze]);

  return {
    geladen: eintraege !== null,
    kandidaten,
    /** Was gerade im Kachelmenü gespeichert wurde, mit dem Stand auf dem Server abgleichen */
    liesNach: async (liste, recipeId) => {
      const frisch = await getAllMembersSwipeFlagDocsForList(liste.id, listenMitglieder(liste), recipeId);
      setEintraege((alt) => alt && { ...alt, [liste.id]: ersetzeRezept(alt[liste.id] || {}, frisch, recipeId) });
    },
  };
}
