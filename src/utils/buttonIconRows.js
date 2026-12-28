// Canonical list of every Button-Icon row (used by the grouped Button-Icons
// admin tab), plus the logic to merge "normal" / "aktiv" pairs into one row
// and to bucket them into default groups for the grouped view.
//
// Icon values themselves always live in the `buttonIcons` Firestore
// collection (see src/utils/customLists.js) as flat `key` -> value docs.
// Nothing here mutates that data - this module only describes structure
// (labels, which keys pair up, default grouping).

export const DARK_MODE_ICON_ROWS = [
  { key: 'cookingMode', label: 'Kochmodus-Button' },
  { key: 'cookingModeDefaultImg', label: 'Kochmodus-Button (Standard-Kategoriebild)' },
  { key: 'cookingModeExit', label: 'Kochmodus beenden (Seitenlasche)' },
  { key: 'cookingAddRecipe', label: 'Kochmodus: Rezept dazunehmen' },
  { key: 'importRecipe', label: 'Import-Button' },
  { key: 'scanImage', label: 'Bild-scannen-Button' },
  { key: 'webImport', label: 'Web-Import-Button' },
  { key: 'closeButton', label: 'Schließen-Button' },
  { key: 'closeButtonDefaultImg', label: 'Schließen-Button (Allgemein)' },
  { key: 'filterButton', label: 'Filter-Button' },
  { key: 'filterButtonActive', label: 'Filter-Button (aktiv)' },
  { key: 'copyLink', label: 'Link kopieren' },
  { key: 'nutritionEmpty', label: 'Kalkulieren' },
  { key: 'nutritionFilled', label: 'Nährwerte vorhanden' },
  { key: 'nutritionRecalc', label: 'Nährwerte nachkalkulieren' },
  { key: 'ratingHeartEmpty', label: 'Bewertung (leer)' },
  { key: 'ratingHeartEmptyModal', label: 'Bewertung Modal (leer)' },
  { key: 'ratingHeartFilled', label: 'Bewertung (gefüllt)' },
  { key: 'shoppingList', label: 'Einkaufslisten-Button' },
  { key: 'listSettings', label: 'Einstellungen-Button (private Liste)' },
  { key: 'listSettingsActive', label: 'Einstellungen-Button (private Liste geöffnet)' },
  { key: 'bringButton', label: 'Bring!-Button' },
  { key: 'timerStart', label: 'Timer starten' },
  { key: 'timerStop', label: 'Timer stoppen' },
  { key: 'cookDate', label: 'Kochdatum' },
  { key: 'followButton', label: 'Folgen-Button (Rezeptdetail, Kochtagebuch)' },
  { key: 'weinRot', label: 'Wein dazu: Rotwein (leer = Glas)' },
  { key: 'weinWeiss', label: 'Wein dazu: Weißwein (leer = Glas)' },
  { key: 'weinRose', label: 'Wein dazu: Rosé (leer = Glas)' },
  { key: 'weinSuess', label: 'Wein dazu: Süßwein (leer = Glas)' },
  { key: 'weinKeinStil', label: 'Wein dazu: Bier oder Wasser (leer = Glas)' },
  { key: 'addRecipe', label: 'Hinzufügen (Allgemein)' },
  { key: 'editRecipe', label: 'Rezept bearbeiten' },
  { key: 'addPrivateRecipe', label: 'Privates Rezept hinzufügen' },
  { key: 'addGroupMember', label: 'Mitglied hinzufügen' },
  { key: 'saveRecipe', label: 'Speichern (Allgemein)' },
  { key: 'swipeRight', label: 'Swipe rechts (Ja)' },
  { key: 'swipeLeft', label: 'Swipe links (Nein)' },
  { key: 'swipeUp', label: 'Swipe hoch (Favorit)' },
  { key: 'swipeDelete', label: 'Swipe löschen (Rezeptformular)' },
  { key: 'menuFavoritesButton', label: 'Menü-Favoriten' },
  { key: 'menuFavoritesButtonActive', label: 'Menü-Favoriten (aktiv)' },
  { key: 'menueAblauf', label: 'Menü: Ablauf planen/ansehen' },
  { key: 'menueUhrzeiten', label: 'Menü: Uhrzeiten festlegen' },
  { key: 'privateBadge', label: 'Privat-Badge (Menü-Kacheln)' },
  { key: 'privateButton', label: 'Privat-Button (Rezept-/Menü-Ansicht)' },
  { key: 'tagesmenuZumTagesMenu', label: 'Zum Tagesmenü' },
  { key: 'tagesmenuMeineAuswahl', label: 'Meine Auswahl' },
  { key: 'tagesmenuZurueckZumStapel', label: 'Zurück zum Swipestapel' },
  { key: 'tagesmenuKachelMenu', label: 'Tagesmenü-Kachelmenü' },
  { key: 'tagesmenuKachelMenuAlt', label: 'Tagesmenü-Kachelmenü (dunkles Bild)' },
  { key: 'timelineMenuDefaultImg', label: 'Zeitleiste: Standardbild für Menüs' },
  { key: 'timelineBubbleIcon', label: 'Zeitleisten-Icon (Rezepte)' },
  { key: 'timelineMenuBubbleIcon', label: 'Zeitleisten-Icon (Menüs)' },
  { key: 'timelineCookEventBubbleIcon', label: 'Zeitleisten-Icon (Kochereignisse)' },
  { key: 'newVersion', label: 'Neue Version' },
  { key: 'newVersionDescribing', label: 'Neue Version (Beschreibung offen)' },
  { key: 'newVersionWithText', label: 'Neue Version (nach Texteingabe)' },
  { key: 'deleteRecipe', label: 'Rezept löschen' },
  { key: 'printRecipe', label: 'Rezept drucken' },
  { key: 'addSection', label: 'Abschnitt hinzufügen (Menü bearbeiten)' },
  { key: 'resetThumbnail', label: 'Thumbnail-Löschen-Button (FAB)' },
  { key: 'recipeSourceLink', label: 'Rezeptquelle öffnen (Webimport)' },
  { key: 'recipeCardSwipeRight', label: 'Rezeptkarte: Rechts-Swipe-Button' },
  { key: 'addImage', label: 'Bild hinzufügen (neben Titel)' },
  { key: 'trendingDifficultyIcon', label: 'Trend-Kachel: Icon vor Schwierigkeitsgrad' },
  { key: 'trendingTimeIcon', label: 'Trend-Kachel: Icon vor Zubereitungszeit' },
  { key: 'kuecheFab', label: 'Küche-FAB-Button' },
  { key: 'eventsDrinksFab', label: 'Events: Getränke-FAB (Mobile)' },
  { key: 'eventsGuestsFab', label: 'Events: Gästeübersicht-FAB (Mobile)' },
  { key: 'eventsWichtelFab', label: 'Events: Wichteln-FAB (Mobile)' },
  { key: 'wichtelTeilnehmerBearbeiten', label: 'Wichteln: Teilnehmer bearbeiten' },
  { key: 'bottomNavHome', label: 'Bottom Navigation: Küche' },
  { key: 'bottomNavRecipes', label: 'Bottom Navigation: Kochbuch' },
  { key: 'bottomNavMenus', label: 'Bottom Navigation: Festtafel' },
  { key: 'bottomNavAtelier', label: 'Bottom Navigation: Atelier' },
  { key: 'bottomNavChef', label: 'Bottom Navigation: Chefkoch' },
  { key: 'bottomNavHomeActive', label: 'Bottom Navigation: Küche (aktiv)' },
  { key: 'bottomNavRecipesActive', label: 'Bottom Navigation: Kochbuch (aktiv)' },
  { key: 'bottomNavMenusActive', label: 'Bottom Navigation: Festtafel (aktiv)' },
  { key: 'bottomNavAtelierActive', label: 'Bottom Navigation: Atelier (aktiv)' },
  { key: 'bottomNavChefActive', label: 'Bottom Navigation: Chefkoch (aktiv)' },
];

/**
 * Merges "<key>" / "<key>Active" pairs from DARK_MODE_ICON_ROWS into single
 * rows carrying all four variant keys (light normal/active, dark normal/active).
 * Rows without a matching "Active" counterpart keep `activeKey`/`darkActiveKey`
 * as null - there simply is no separate "aktiv" state for that button.
 * @returns {Array<{key:string,label:string,activeKey:string|null,darkKey:string,darkActiveKey:string|null}>}
 */
export function mergeButtonIconRowDefs() {
  const keys = new Set(DARK_MODE_ICON_ROWS.map((r) => r.key));
  const rows = [];
  for (const { key, label } of DARK_MODE_ICON_ROWS) {
    if (key.endsWith('Active') && keys.has(key.slice(0, -'Active'.length))) {
      continue; // merged into its base row below
    }
    const activeKey = keys.has(key + 'Active') ? key + 'Active' : null;
    rows.push({
      key,
      label: label.replace(/\s*\(aktiv\)\s*$/, ''),
      activeKey,
      darkKey: key + 'Dark',
      darkActiveKey: activeKey ? activeKey + 'Dark' : null,
    });
  }
  return rows;
}

// Default bucketing of the merged rows into named groups for the grouped
// Button-Icons admin tab. Purely organisational - editable/reorderable by
// admins afterwards via `buttonIconGroups` (see customLists.js).
const BUTTON_ICON_GROUP_DEFS = [
  { id: 'g-kochmodus', name: 'Kochmodus', keys: ['cookingMode', 'cookingModeDefaultImg', 'cookingModeExit', 'cookingAddRecipe'] },
  { id: 'g-trend-kacheln', name: 'Trend-Kacheln', keys: ['trendingDifficultyIcon', 'trendingTimeIcon'] },
  { id: 'g-import', name: 'Import & Erfassung', keys: ['importRecipe', 'scanImage', 'webImport'] },
  { id: 'g-allgemein', name: 'Allgemeine Aktionen', keys: ['closeButton', 'closeButtonDefaultImg', 'filterButton', 'addRecipe', 'editRecipe', 'saveRecipe', 'copyLink'] },
  { id: 'g-rezept-details', name: 'Rezept-Details', keys: ['nutritionEmpty', 'nutritionFilled', 'nutritionRecalc', 'ratingHeartEmpty', 'ratingHeartEmptyModal', 'ratingHeartFilled', 'cookDate', 'followButton', 'weinRot', 'weinWeiss', 'weinRose', 'weinSuess', 'weinKeinStil', 'printRecipe', 'deleteRecipe', 'newVersion', 'newVersionDescribing', 'newVersionWithText', 'recipeSourceLink', 'addImage', 'resetThumbnail'] },
  { id: 'g-rezeptformular', name: 'Rezeptformular', keys: ['swipeRight', 'swipeLeft', 'swipeUp', 'swipeDelete', 'addSection', 'recipeCardSwipeRight', 'addPrivateRecipe'] },
  { id: 'g-einkaufsliste', name: 'Einkaufsliste', keys: ['shoppingList', 'listSettings', 'bringButton'] },
  { id: 'g-timer', name: 'Timer', keys: ['timerStart', 'timerStop'] },
  { id: 'g-tagesmenu', name: 'Menü & Tagesmenü', keys: ['menuFavoritesButton', 'menueAblauf', 'menueUhrzeiten', 'privateBadge', 'privateButton', 'tagesmenuZumTagesMenu', 'tagesmenuMeineAuswahl', 'tagesmenuZurueckZumStapel', 'tagesmenuKachelMenu', 'tagesmenuKachelMenuAlt', 'timelineMenuDefaultImg'] },
  { id: 'g-zeitleiste', name: 'Zeitleiste', keys: ['timelineBubbleIcon', 'timelineMenuBubbleIcon', 'timelineCookEventBubbleIcon'] },
  { id: 'g-kueche-events', name: 'Küche & Events', keys: ['kuecheFab', 'eventsDrinksFab', 'eventsGuestsFab', 'eventsWichtelFab', 'wichtelTeilnehmerBearbeiten'] },
  { id: 'g-gruppen', name: 'Gruppen', keys: ['addGroupMember'] },
  { id: 'g-bottom-nav', name: 'Bottom Navigation', keys: ['bottomNavHome', 'bottomNavRecipes', 'bottomNavMenus', 'bottomNavAtelier', 'bottomNavChef'] },
];

/**
 * Builds the default `buttonIconGroups` structure (used the first time an
 * admin opens the grouped Button-Icons tab, before anything has been saved).
 * @returns {{groups: Array<{id:string,name:string,rowKeys:Array<{key:string,label:string}>}>, hiddenRowKeys: string[]}}
 */
export function getDefaultButtonIconGroups() {
  const rowsByKey = new Map(mergeButtonIconRowDefs().map((r) => [r.key, r]));
  const bucketed = new Set();
  const groups = BUTTON_ICON_GROUP_DEFS.map(({ id, name, keys }) => ({
    id,
    name,
    rowKeys: keys
      .filter((key) => rowsByKey.has(key))
      .map((key) => {
        bucketed.add(key);
        return { key, label: rowsByKey.get(key).label };
      }),
  }));

  // Safety net: any merged row not covered by BUTTON_ICON_GROUP_DEFS (e.g. a
  // future icon added to DARK_MODE_ICON_ROWS but not yet bucketed) lands in a
  // catch-all group instead of silently disappearing from the grouped view.
  const leftover = [...rowsByKey.values()].filter((r) => !bucketed.has(r.key));
  if (leftover.length > 0) {
    groups.push({
      id: 'g-sonstiges',
      name: 'Sonstiges',
      rowKeys: leftover.map((r) => ({ key: r.key, label: r.label })),
    });
  }

  return { groups, hiddenRowKeys: [] };
}

// Prefix identifying rows that represent a cuisine type (Kulinarik-Typ) rather
// than a static app button. These rows are not declared in DARK_MODE_ICON_ROWS -
// admins add them one at a time (via the "+ Bild/Icon" control in the Kulinarik-
// Typen group, see ButtonIconsAdminTab.js), picking the name from the live list
// of cuisine types (see buildCuisineTypeRowDefs / reconcileCuisineTypeGroup below).
const CUISINE_TYPE_ROW_PREFIX = 'cuisineType__';
export const CUISINE_TYPES_GROUP_ID = 'g-kulinarik-typen';
export const CUISINE_TYPES_GROUP_NAME = 'Kulinarik-Typen';

/**
 * The buttonIcons collection key holding the light-mode icon for a given cuisine
 * type. The dark-mode variant is the same key with a "Dark" suffix, matching the
 * convention used by every other row in this file.
 * @param {string} cuisineName
 * @returns {string}
 */
export function cuisineTypeIconKey(cuisineName) {
  // Firestore document IDs may not contain "/" - defensively strip it, since
  // cuisine type names are free text entered by admins.
  return `${CUISINE_TYPE_ROW_PREFIX}${String(cuisineName).replace(/\//g, '_')}`;
}

/**
 * Builds one merged row def per cuisine type (Kulinarik-Typ), in the same shape
 * as mergeButtonIconRowDefs() rows, so they can be rendered by the same grid.
 * Cuisine types only ever have a light/dark icon - no separate "aktiv" state -
 * so activeKey/darkActiveKey are always null. The `cuisineType` field is the
 * column that ties the row back to the actual cuisine type it represents,
 * independent of the row's (here: non-editable) display label.
 * @param {string[]} cuisineTypes
 * @returns {Array<{key:string,label:string,activeKey:null,darkKey:string,darkActiveKey:null,cuisineType:string}>}
 */
export function buildCuisineTypeRowDefs(cuisineTypes) {
  return (cuisineTypes || []).map((name) => ({
    key: cuisineTypeIconKey(name),
    label: name,
    activeKey: null,
    darkKey: `${cuisineTypeIconKey(name)}Dark`,
    darkActiveKey: null,
    cuisineType: name,
  }));
}

/**
 * Reconciles the "Kulinarik-Typen" group inside a saved `buttonIconGroups.groups`
 * structure against the live list of cuisine types. Rows are added manually by
 * admins (one per cuisine type, via the "+ Bild/Icon" control) rather than being
 * auto-populated for every cuisine type, so this only: drops rows for cuisine
 * types that no longer exist (renamed or removed elsewhere in "Listen &
 * Kategorien" - renaming changes the row's key, so the old one is simply
 * dropped, nothing is auto-added for the new name), and makes sure the group
 * itself always exists (even empty) so the add control has somewhere to live.
 * @param {Array<{id:string,name:string,rowKeys:Array<{key:string,label:string}>}>} groups
 * @param {string[]} cuisineTypes
 * @returns {Array<{id:string,name:string,rowKeys:Array<{key:string,label:string}>}>} the same
 *   array reference if nothing changed, otherwise a new reconciled array.
 */
export function reconcileCuisineTypeGroup(groups, cuisineTypes) {
  const rowDefs = buildCuisineTypeRowDefs(cuisineTypes);
  const validKeys = new Set(rowDefs.map((r) => r.key));
  let changed = false;

  let nextGroups = groups.map((g) => {
    const filtered = g.rowKeys.filter((r) => !r.key.startsWith(CUISINE_TYPE_ROW_PREFIX) || validKeys.has(r.key));
    if (filtered.length !== g.rowKeys.length) {
      changed = true;
      return { ...g, rowKeys: filtered };
    }
    return g;
  });

  if (!nextGroups.some((g) => g.id === CUISINE_TYPES_GROUP_ID)) {
    changed = true;
    nextGroups = [...nextGroups, { id: CUISINE_TYPES_GROUP_ID, name: CUISINE_TYPES_GROUP_NAME, rowKeys: [] }];
  }

  return changed ? nextGroups : groups;
}

// Id/name of the group that hosts the Speisekategorien section (category
// placeholder images - see categoryImages.js / ButtonIconsAdminTab.js). Unlike
// every other group, its rowKeys stay permanently empty: the section's actual
// content (one row per category image) lives in the separate `categoryImages`
// Firestore collection, not in buttonIcons/buttonIconGroups. The group entry
// exists purely so the section participates in the same drag & drop group
// list as Kulinarik-Typen (order, collapse state, "X Gruppen" count) - see
// reconcileMealCategoriesGroup below.
export const MEAL_CATEGORIES_GROUP_ID = 'g-speisekategorien';
export const MEAL_CATEGORIES_GROUP_NAME = 'Speisekategorien';

/**
 * Makes sure the Speisekategorien group always exists inside a saved
 * `buttonIconGroups.groups` structure, appending an empty one if missing
 * (e.g. the first time an admin opens the grouped Button-Icons tab after this
 * feature shipped, or after the group was dissolved via its group-level
 * delete button - same recovery behavior as reconcileCuisineTypeGroup).
 * @param {Array<{id:string,name:string,rowKeys:Array}>} groups
 * @returns {Array<{id:string,name:string,rowKeys:Array}>} the same array
 *   reference if nothing changed, otherwise a new array with the group appended.
 */
export function reconcileMealCategoriesGroup(groups) {
  if (groups.some((g) => g.id === MEAL_CATEGORIES_GROUP_ID)) return groups;
  return [...groups, { id: MEAL_CATEGORIES_GROUP_ID, name: MEAL_CATEGORIES_GROUP_NAME, rowKeys: [] }];
}

// Prefix identifying rows that started life as a Speisekategorie image (see
// categoryImages.js) and were converted into a normal icon row by dragging
// them out of the Speisekategorien group into another group. Converting
// copies the image into the buttonIcons collection as a single (light-mode)
// icon value and removes the categoryImages doc, so the row behaves exactly
// like any admin-created row afterwards - renamable and deletable, with no
// external list (like cuisineTypes) to reconcile it against.
const CATEGORY_IMAGE_ROW_PREFIX = 'categoryImageRow__';

/**
 * @param {string} imageId - The categoryImages doc id being converted.
 * @returns {string} the buttonIcons key to store the converted row's icon under.
 */
export function categoryImageRowKey(imageId) {
  return `${CATEGORY_IMAGE_ROW_PREFIX}${imageId}`;
}

/**
 * @param {string} key
 * @returns {boolean} true if `key` was created by categoryImageRowKey().
 */
export function isCategoryImageRowKey(key) {
  return key.startsWith(CATEGORY_IMAGE_ROW_PREFIX);
}

/**
 * Builds the merged-row def for a converted category-image row, in the same
 * shape as mergeButtonIconRowDefs()/buildCuisineTypeRowDefs() rows. Only a
 * light-mode icon exists (no "aktiv" state), matching cuisine-type rows, but
 * `custom: true` (rather than `cuisineType`) marks it as freely renamable and
 * deletable like a regular admin-created row.
 * @param {{key: string, label: string}} entry - the row's saved rowKeys entry.
 */
export function buildCategoryImageRowDef(entry) {
  return {
    key: entry.key,
    label: entry.label,
    activeKey: null,
    darkKey: `${entry.key}Dark`,
    darkActiveKey: null,
    custom: true,
  };
}

/**
 * Wo eine neue Zeile hingehört: in ihre Standardgruppe, dort direkt hinter ihre nächste Vorgängerin
 * (BUTTON_ICON_GROUP_DEFS). Hat der Admin die Gruppe aufgelöst, in die Gruppe, in der ihre Nachbarzeilen
 * jetzt stehen.
 * @returns {{index: number, at: number}|null} Gruppe und Stelle darin, null ohne Anhaltspunkt
 */
function findRowPosition(groups, key) {
  const def = BUTTON_ICON_GROUP_DEFS.find((d) => d.keys.includes(key));
  if (!def) return null;
  const pos = def.keys.indexOf(key);
  const before = def.keys.slice(0, pos).reverse();
  const after = def.keys.slice(pos + 1);
  const place = (index) => {
    const keys = groups[index].rowKeys.map((r) => r.key);
    const prev = before.find((k) => keys.includes(k));
    if (prev) return { index, at: keys.indexOf(prev) + 1 };
    const next = after.find((k) => keys.includes(k));
    return { index, at: next ? keys.indexOf(next) : keys.length };
  };

  const home = groups.findIndex((g) => g.id === def.id);
  if (home > -1) return place(home);
  for (const sibling of [...before, ...after]) {
    const index = groups.findIndex((g) => g.rowKeys.some((r) => r.key === sibling));
    if (index > -1) return place(index);
  }
  return null;
}

/**
 * Reconciles a saved `buttonIconGroups.groups` structure against the current
 * set of merged rows. A saved structure only ever contains the rows that
 * existed when it was last written, so a row added to DARK_MODE_ICON_ROWS
 * afterwards (e.g. a newly migrated setting) would otherwise silently
 * disappear from the grouped Button-Icons admin view for anyone who already
 * customised their groups. Any such missing row (not hidden, not already
 * placed in a group) is inserted next to its siblings (see findRowPosition);
 * only a row without any is appended to a "Sonstiges" catch-all group -
 * reusing one that already exists, or creating it.
 * @param {Array<{id:string,name:string,rowKeys:Array<{key:string,label:string}>}>} groups
 * @param {string[]} hiddenRowKeys
 * @returns {Array<{id:string,name:string,rowKeys:Array<{key:string,label:string}>}>}
 */
export function reconcileButtonIconGroups(groups, hiddenRowKeys) {
  const placed = new Set(hiddenRowKeys);
  groups.forEach((g) => g.rowKeys.forEach((r) => placed.add(r.key)));

  return mergeButtonIconRowDefs().filter((r) => !placed.has(r.key)).reduce((current, { key, label }) => {
    const entry = { key, label };
    const position = findRowPosition(current, key);
    if (position) {
      return current.map((g, i) => (i === position.index ? { ...g, rowKeys: [...g.rowKeys.slice(0, position.at), entry, ...g.rowKeys.slice(position.at)] } : g));
    }
    if (current.some((g) => g.id === 'g-sonstiges')) {
      return current.map((g) => (g.id === 'g-sonstiges' ? { ...g, rowKeys: [...g.rowKeys, entry] } : g));
    }
    return [...current, { id: 'g-sonstiges', name: 'Sonstiges', rowKeys: [entry] }];
  }, groups);
}
