import { computeCalculatedRecipeSwipeFlag, computeGroupRecipeStatus, computeNegativeProjection } from '../../utils/recipeSwipeFlags';
import { alsMs } from '../../utils/zeitstempel';

/**
 * Reihenfolge der Karten: zuerst, worüber die Liste mit den abgegebenen Stimmen fast entschieden hat, dann, worüber noch niemand
 * abgestimmt hat, dann der Rest. Innerhalb davon der höhere Sortierindex, bei gleichem das neuere Rezept.
 *
 * @param {Array<object>} recipes - Rezepte, über die man selbst noch nicht abgestimmt hat
 * @param {object} liste
 * @param {string[]} liste.mitglieder
 * @param {object} liste.stimmen - Mitglied → Rezept → Stimme, nur abgegebene
 * @param {object} liste.eintraege - Mitglied → Rezept → Eintrag
 * @param {object} [liste.schwellen] - aus den Einstellungen
 * @param {function(object): number} sortIndex
 */
export function sortiereStapel(recipes, { mitglieder, stimmen, eintraege, schwellen }, sortIndex) {
  // Fehlen noch Stimmen, zählen sie einmal als „Kandidat“ und einmal als „Archiv“: Kommt in einem der Fälle ein Ergebnis heraus, geht es vor
  const fastEntschieden = (id) => (
    mitglieder.some((uid) => stimmen[uid]?.[id] !== undefined) && (
      computeCalculatedRecipeSwipeFlag(mitglieder, stimmen, id, schwellen) === 'kandidat'
      || computeNegativeProjection(mitglieder, stimmen, id, schwellen) === 'archiv'
    )
  );
  const ohneEintrag = (id) => mitglieder.every((uid) => eintraege[uid]?.[id] === undefined);

  // Einmal je Rezept, nicht bei jedem Vergleich. Größer geht vor
  const rang = new Map(recipes.map((recipe) => [recipe, [
    Number(fastEntschieden(recipe.id)),
    Number(ohneEintrag(recipe.id)),
    sortIndex(recipe),
    alsMs(recipe.createdAt) ?? -Infinity,
  ]]));
  return [...recipes].sort((a, b) => {
    const [rangA, rangB] = [rang.get(a), rang.get(b)];
    const stelle = rangA.findIndex((wert, i) => wert !== rangB[i]);
    return stelle === -1 ? 0 : (rangB[stelle] > rangA[stelle] ? 1 : -1);
  });
}

/** Rezepte, bei denen die Liste sich auf „Kandidat“ bzw. „Archiv“ geeinigt hat; wer allein ist, einigt sich mit niemandem */
function geeinigtAuf(status, recipes, { mitglieder, stimmen, schwellen }, userId) {
  if (mitglieder.length <= 1) return [];
  return recipes.filter(({ id }) => computeGroupRecipeStatus(mitglieder, stimmen, id, schwellen, userId) === status);
}

/**
 * Kandidaten-Wert der Liste. Erreicht er den Grenzwert aus den Einstellungen, ist der Stapel zu Ende.
 * Jeder Kandidat zählt 1 / (1 + n), n sind die anderen Mitglieder, die über ihn noch nicht abgestimmt haben.
 */
export function kandidatenWert(recipes, liste, userId) {
  const andere = liste.mitglieder.filter((uid) => uid !== userId);
  return geeinigtAuf('kandidat', recipes, liste, userId).reduce((summe, { id }) => (
    summe + 1 / (1 + andere.filter((uid) => liste.stimmen[uid]?.[id] === undefined).length)
  ), 0);
}

/** IDs der Rezepte, die dauerhaft im Archiv liegen: Alle haben abgestimmt, das Ergebnis ist „Archiv“ */
export function dauerhaftArchiviert(recipes, liste, userId) {
  return new Set(geeinigtAuf('archiv', recipes, liste, userId)
    .filter(({ id }) => liste.mitglieder.every((uid) => liste.stimmen[uid]?.[id] !== undefined))
    .map(({ id }) => id));
}
