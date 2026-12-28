/**
 * Was zu einer Liste gehört: ihre Mitglieder, ihre Rezepte und die gemeinsamen Kandidaten daraus. Dieselben Regeln gelten im
 * Kochbuch, im Kochatelier und auf der Startseite.
 */

/** Besitzer und Mitglieder, jede Person einmal */
export function listenMitglieder(liste) {
  const mitglieder = Array.isArray(liste?.memberIds) ? liste.memberIds : [];
  return liste?.ownerId ? [...new Set([liste.ownerId, ...mitglieder])] : mitglieder;
}

/** Ein Rezept liegt in einer Liste, wenn es fest zu ihr gehört (`groupId`) oder zusätzlich hineingelegt ist (`recipeIds`) */
export const liegtInListe = (recipe, liste) => (
  recipe.groupId === liste.id || (Array.isArray(liste.recipeIds) && liste.recipeIds.includes(recipe.id))
);

export const rezepteDerListe = (liste, recipes) => (liste ? recipes.filter((recipe) => liegtInListe(recipe, liste)) : []);

/** Aus den Stimmen einer Liste ergibt sich „Kandidat“, und das gilt noch */
const istKandidat = (eintrag) => (
  eintrag && eintrag.explicitFlag !== null && eintrag.flag === 'kandidat' && !eintrag.isExpired && eintrag.expiresAtMillis !== null
);

/**
 * Gemeinsame Kandidaten einer Liste: Man hat selbst abgestimmt, und die Stimmen zusammen ergeben „Kandidat“.
 *
 * @param {Array<object>} recipes - Rezepte der Liste
 * @param {string[]} mitglieder - aus listenMitglieder; wer allein ist, hat keine gemeinsamen Kandidaten
 * @param {object} eintraege - Mitglied → Rezept → Eintrag (getAllMembersSwipeFlagDocsForList): `flag` ist berechnet, `explicitFlag` die Stimme
 * @param {string} userId
 */
export function gemeinsameKandidaten(recipes, mitglieder, eintraege, userId) {
  if (mitglieder.length <= 1) return [];
  const eigene = eintraege[userId] || {};
  return recipes.filter(({ id }) => (
    eigene[id] && eigene[id].explicitFlag !== null && mitglieder.some((uid) => istKandidat(eintraege[uid]?.[id]))
  ));
}
