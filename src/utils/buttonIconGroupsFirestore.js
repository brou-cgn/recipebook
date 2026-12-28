/**
 * Gruppen und Reihenfolge der Icons unter „Bilder & Icons“: Feld `buttonIconGroups` in settings/app.
 * Nur Ordnung (welche Zeile in welcher Gruppe, welche ausgeblendet), nie die Icons selbst.
 */
import {
  getDefaultButtonIconGroups,
  reconcileButtonIconGroups,
  reconcileCuisineTypeGroup,
  reconcileMealCategoriesGroup,
} from './buttonIconRows';
import { getSettings, saveSettings } from './settingsFirestore';

/**
 * Die gespeicherten Gruppen, abgeglichen mit den heutigen Icons und Küchentypen, sonst die Vorgabe.
 * @returns {Promise<{groups: Array<{id: string, name: string, rowKeys: Array<{key: string, label: string}>}>, hiddenRowKeys: string[]}>}
 */
export async function getButtonIconGroups() {
  const { buttonIconGroups: gespeichert, cuisineTypes } = await getSettings();
  const vorgabe = getDefaultButtonIconGroups();
  const hatGruppen = Array.isArray(gespeichert?.groups);
  const hiddenRowKeys = hatGruppen
    ? (Array.isArray(gespeichert.hiddenRowKeys) ? gespeichert.hiddenRowKeys : [])
    : vorgabe.hiddenRowKeys;
  const groups = hatGruppen ? reconcileButtonIconGroups(gespeichert.groups, hiddenRowKeys) : vorgabe.groups;
  return { groups: reconcileMealCategoriesGroup(reconcileCuisineTypeGroup(groups, cuisineTypes)), hiddenRowKeys };
}

/**
 * @param {{groups: Array, hiddenRowKeys: string[]}} buttonIconGroups
 * @returns {Promise<void>}
 */
export const saveButtonIconGroups = (buttonIconGroups) => saveSettings({ buttonIconGroups });
