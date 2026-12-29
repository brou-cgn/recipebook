import {
  canCreateNewVersion, canDeleteRecipe, canDeleteRecipes, canDirectlyEditRecipe, canEditRecipes, canViewRecipeIndex,
} from '../../utils/userManagement';

/**
 * Was man mit diesem Rezept in dieser Ansicht tun darf. Dazu gehört, dass die Ansicht es auch kann: Über einen Freigabe-Link geöffnet,
 * bekommt sie weder Bearbeiten noch Löschen, auch nicht für den Autor.
 *
 * @param {object} recipe
 * @param {object} ansicht - currentUser, publicGroupId, isSharedView und die Funktionen, die RecipeDetail bekommen hat
 */
export default function rechteAm(recipe, {
  currentUser, publicGroupId, isSharedView = false, onEdit, onCreateVersion, onDelete, onPublish,
}) {
  const oeffentlich = !recipe.groupId || recipe.groupId === publicGroupId || Boolean(recipe.publishedToPublic);
  const direkt = canDirectlyEditRecipe(currentUser, recipe);
  const version = canCreateNewVersion(currentUser) && Boolean(onCreateVersion);
  return {
    oeffentlich,
    // Einen Freigabe-Link anlegen, für „Teilen“ und Bring!, auch an einem fremden Rezept (firestore.rules)
    freigeben: canEditRecipes(currentUser),
    bearbeiten: direkt && Boolean(onEdit),
    // Am eigenen Rezept legt langes Drücken auf „Bearbeiten“ eine Version an, an einem fremden gibt es dafür einen eigenen Knopf
    versionDurchHalten: direkt && version,
    eigeneVersion: !direkt && version,
    loeschen: canDeleteRecipe(currentUser, recipe, oeffentlich) && Boolean(onDelete),
    veroeffentlichen: !oeffentlich && direkt && Boolean(onPublish),
    vorschaubild: canDeleteRecipes(currentUser),
    // Ohne die App fehlen Kochdaten und Saisonmatrix, die Zahl wäre falsch
    index: canViewRecipeIndex(currentUser) && !isSharedView,
  };
}
