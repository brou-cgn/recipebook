/**
 * Standard-Icons der Knöpfe und ihre Auflösung. Gepflegte Icons liegen in der Sammlung `buttonIcons`
 * (buttonIconsFirestore.js), ein Dokument je Schlüssel; „<Schlüssel>Dark“ ist die Fassung für den
 * Dunkelmodus. Icons der Küchentypen stehen dort unter cuisineTypeIconKey(Name).
 */
import { defaultIcon, DEFAULT_ICON_NAMES } from './defaultButtonIcons';
import { DEFAULT_ADD_NUTRITION_ICON } from './nutritionIconUtils';

// Default button icons (SVG-Symbole als data:-URI; Text nur noch bei ×, ✓ und ⋯, siehe defaultButtonIcons.js)
export const DEFAULT_BUTTON_ICONS = {
  cookingMode: defaultIcon('steam'),
  // Icon shown when the recipe uses the default category image, or when the
  // displayed image has a bright corner (light mode)
  cookingModeDefaultImg: defaultIcon('steam'),
  // Beenden-Button der Kochmodus-Seitenlasche (leer = Standard-Symbol "Tür mit Pfeil")
  cookingModeExit: '',
  // Kochmodus-Titelzeile: weiteres Rezept dazunehmen (Kochsitzung, Rollen-Flag parallelKochen)
  cookingAddRecipe: defaultIcon('potPlus'),
  importRecipe: defaultIcon('download'),
  scanImage: defaultIcon('scan'),
  webImport: defaultIcon('globe'),
  closeButton: '×',
  // Icon shown when the recipe uses the default category image (light mode)
  closeButtonDefaultImg: '×',
  filterButton: defaultIcon('gear'),
  filterButtonActive: defaultIcon('filter'),
  copyLink: defaultIcon('link'),
  // Blaues Plus im Kreis wie in der Rezeptansicht; dient auch für „Verknüpftes Event öffnen“ im Menü
  nutritionEmpty: DEFAULT_ADD_NUTRITION_ICON,
  nutritionFilled: defaultIcon('apple'),
  nutritionRecalc: defaultIcon('refresh'),
  ratingHeartEmpty: defaultIcon('heart'),
  ratingHeartEmptyModal: defaultIcon('heart'),
  ratingHeartFilled: defaultIcon('heartFilled'),
  shoppingList: defaultIcon('cart'),
  listSettings: defaultIcon('gear'),
  listSettingsActive: defaultIcon('pencil'),
  bringButton: defaultIcon('bag'),
  timerStart: defaultIcon('play'),
  timerStop: defaultIcon('stop'),
  cookDate: defaultIcon('calendar'),
  // Folgen-Button (Rezeptdetail, Kochtagebuch)
  followButton: defaultIcon('follow'),
  // Weinbegleitung (Rezept und Menü): eigene Icons für Rot-, Weiß-, Rosé- und Süßwein und für
  // „Hier lieber Bier oder Wasser“; leer = eingebautes Glas (in der Weinfarbe bzw. leer)
  weinRot: '',
  weinWeiss: '',
  weinRose: '',
  weinSuess: '',
  weinKeinStil: '',
  addRecipe: defaultIcon('plus'),
  editRecipe: defaultIcon('pencil'),
  addPrivateRecipe: defaultIcon('lockPlus'),
  addGroupMember: defaultIcon('userPlus'),
  addRecipeToList: defaultIcon('plus'),
  saveRecipe: defaultIcon('save'),
  swipeRight: '✓',
  swipeLeft: '×',
  swipeUp: '',
  swipeDelete: '',
  menuFavoritesButton: defaultIcon('star'),
  menuFavoritesButtonActive: '',
  // Menüansicht, Kopfleiste: Ablauf des Abends planen bzw. ansehen
  menueAblauf: defaultIcon('ablauf'),
  // Daneben, solange das Menü keine Uhrzeit hat: Uhrzeiten der Gänge festlegen
  menueUhrzeiten: defaultIcon('clock'),
  privateBadge: defaultIcon('lock'),
  // Privat-Knopf in Rezept- und Menü-Detailansicht: ohne Fläche (wie Teilen), daher eigenes
  // Icon neben dem Badge auf den Menü-Kacheln, das auf dunkler Fläche liegt
  privateButton: defaultIcon('lock'),
  tagesmenuZumTagesMenu: defaultIcon('utensils'),
  tagesmenuMeineAuswahl: defaultIcon('list'),
  tagesmenuZurueckZumStapel: defaultIcon('layers'),
  tagesmenuKachelMenu: '⋯',
  // Alt icon shown when the tile image is dark (low luminance)
  tagesmenuKachelMenuAlt: '⋯',
  // Fallback image for menu cards in the Küche timeline that have no own image
  timelineMenuDefaultImg: '',
  // Sprechblasen-Icons in der Küche-Zeitleiste (Rezepte, Menüs, Kochereignisse)
  timelineBubbleIcon: '',
  timelineMenuBubbleIcon: '',
  timelineCookEventBubbleIcon: '',
  newVersion: defaultIcon('copy'),
  newVersionDescribing: defaultIcon('pencil'),
  newVersionWithText: defaultIcon('check'),
  deleteRecipe: '',
  printRecipe: defaultIcon('printer'),
  addSection: defaultIcon('plus'),
  addIngredient: defaultIcon('carrot'),
  addStep: defaultIcon('note'),
  resetThumbnail: defaultIcon('camera'),
  recipeSourceLink: defaultIcon('link'),
  recipeCardSwipeRight: defaultIcon('clipboard'),
  addImage: defaultIcon('image'),
  trendingDifficultyIcon: '',
  trendingTimeIcon: defaultIcon('timer'),
  kuecheFab: defaultIcon('plus'),
  eventsDrinksFab: defaultIcon('cup'),
  eventsGuestsFab: defaultIcon('people'),
  eventsWichtelFab: defaultIcon('gift'),
  // Wichteln: Stift am Teilnehmer (öffnet die Gästekarte bzw. benennt um)
  wichtelTeilnehmerBearbeiten: defaultIcon('pencil'),
  bottomNavHome: '',
  bottomNavRecipes: '',
  bottomNavMenus: '',
  bottomNavAtelier: '',
  bottomNavChef: '',
  bottomNavHomeActive: '',
  bottomNavRecipesActive: '',
  bottomNavMenusActive: '',
  bottomNavAtelierActive: '',
  bottomNavChefActive: '',
  // Dark mode alternative icons (empty string = use normal icon in dark mode)
  trendingDifficultyIconDark: '',
  trendingTimeIconDark: '',
  cookingModeDark: '',
  // Dark mode variant for the default category image icon
  cookingModeDefaultImgDark: '',
  cookingModeExitDark: '',
  cookingAddRecipeDark: '',
  importRecipeDark: '',
  scanImageDark: '',
  webImportDark: '',
  closeButtonDark: '',
  // Dark mode variant for the default category image icon
  closeButtonDefaultImgDark: '',
  filterButtonDark: '',
  filterButtonActiveDark: '',
  copyLinkDark: '',
  nutritionEmptyDark: '',
  nutritionFilledDark: '',
  nutritionRecalcDark: '',
  ratingHeartEmptyDark: '',
  ratingHeartEmptyModalDark: '',
  ratingHeartFilledDark: '',
  shoppingListDark: '',
  listSettingsDark: '',
  listSettingsActiveDark: '',
  bringButtonDark: '',
  timerStartDark: '',
  timerStopDark: '',
  cookDateDark: '',
  followButtonDark: '',
  weinRotDark: '',
  weinWeissDark: '',
  weinRoseDark: '',
  weinSuessDark: '',
  weinKeinStilDark: '',
  addRecipeDark: '',
  editRecipeDark: '',
  addPrivateRecipeDark: '',
  addGroupMemberDark: '',
  saveRecipeDark: '',
  swipeRightDark: '',
  swipeLeftDark: '',
  swipeUpDark: '',
  swipeDeleteDark: '',
  menuFavoritesButtonDark: '',
  menuFavoritesButtonActiveDark: '',
  menueAblaufDark: '',
  menueUhrzeitenDark: '',
  privateBadgeDark: '',
  privateButtonDark: '',
  tagesmenuZumTagesMenuDark: '',
  tagesmenuMeineAuswahlDark: '',
  tagesmenuZurueckZumStapelDark: '',
  tagesmenuKachelMenuDark: '',
  tagesmenuKachelMenuAltDark: '',
  timelineMenuDefaultImgDark: '',
  timelineBubbleIconDark: '',
  timelineMenuBubbleIconDark: '',
  timelineCookEventBubbleIconDark: '',
  newVersionDark: '',
  newVersionDescribingDark: '',
  newVersionWithTextDark: '',
  deleteRecipeDark: '',
  printRecipeDark: '',
  addSectionDark: '',
  addIngredientDark: '',
  addStepDark: '',
  resetThumbnailDark: '',
  recipeSourceLinkDark: '',
  recipeCardSwipeRightDark: '',
  addImageDark: '',
  kuecheFabDark: '',
  eventsDrinksFabDark: '',
  eventsGuestsFabDark: '',
  eventsWichtelFabDark: '',
  wichtelTeilnehmerBearbeitenDark: '',
  bottomNavHomeDark: '',
  bottomNavRecipesDark: '',
  bottomNavMenusDark: '',
  bottomNavAtelierDark: '',
  bottomNavChefDark: '',
  bottomNavHomeActiveDark: '',
  bottomNavRecipesActiveDark: '',
  bottomNavMenusActiveDark: '',
  bottomNavAtelierActiveDark: '',
  bottomNavChefActiveDark: '',
};

// Dunkelmodus-Defaults der SVG-Symbole (Stricheinfärbung für dunklen Hintergrund)
Object.entries(DEFAULT_ICON_NAMES).forEach(([key, name]) => {
  if (key in DEFAULT_BUTTON_ICONS) DEFAULT_BUTTON_ICONS[`${key}Dark`] = defaultIcon(name, true);
});

/**
 * Returns the effective icon for a given key, respecting dark mode.
 * If dark mode is active and a dark variant is set, returns the dark variant.
 * Otherwise returns the normal icon.
 * @param {Object} icons - The button icons object
 * @param {string} key - The icon key (e.g. 'cookingMode')
 * @param {boolean} isDarkMode - Whether dark mode is currently active
 * @returns {string} The effective icon value
 */
export function getEffectiveIcon(icons, key, isDarkMode) {
  if (isDarkMode) {
    const darkKey = key + 'Dark';
    const darkIcon = icons[darkKey];
    // Ein Standard-Dunkelsymbol gilt nur, solange auch das helle Icon der Standard ist:
    // Wer nur ein helles Icon gepflegt hat, sieht es auch im Dunkelmodus (wie bei leerem <key>Dark).
    const lightIsCustom = icons[key] != null && icons[key] !== DEFAULT_BUTTON_ICONS[key];
    const darkIsStandard = darkIcon === DEFAULT_BUTTON_ICONS[darkKey];
    if (darkIcon && !(lightIsCustom && darkIsStandard)) return darkIcon;
  }
  return icons[key] ?? DEFAULT_BUTTON_ICONS[key] ?? '';
}

// Icons der Küchentypen: ein Schlüssel je Name, angelegt unter „Bilder & Icons“
export const CUISINE_TYPE_ICON_PREFIX = 'cuisineType__';

/**
 * Schlüssel des hellen Icons eines Küchentyps in der Sammlung `buttonIcons`; die Fassung für den
 * Dunkelmodus heißt wie bei jedem Icon genauso mit „Dark“ am Ende. Der Server verlegt die Icons umbenannter
 * Typen und bildet dafür denselben Schlüssel (functions/listenAenderungen.js).
 * @param {string} cuisineName
 * @returns {string}
 */
export function cuisineTypeIconKey(cuisineName) {
  // Der Name ist freier Text, eine Dokument-ID darf aber kein „/“ enthalten
  return `${CUISINE_TYPE_ICON_PREFIX}${String(cuisineName).replace(/\//g, '_')}`;
}

/**
 * Icons der Küchentypen, nach Namen („Vegan“, „VeganDark“), aus allen geladenen Icons.
 * @param {string[]} cuisineTypes
 * @param {Object<string, string>} buttonIcons
 * @returns {Object<string, string>}
 */
export function buildCuisineIconsMap(cuisineTypes, buttonIcons) {
  const map = {};
  for (const name of cuisineTypes || []) {
    const hell = buttonIcons?.[cuisineTypeIconKey(name)];
    const dunkel = buttonIcons?.[`${cuisineTypeIconKey(name)}Dark`];
    if (hell) map[name] = hell;
    if (dunkel) map[`${name}Dark`] = dunkel;
  }
  return map;
}

/**
 * Icon eines Küchentyps: im Dunkelmodus dessen eigene Fassung, sonst das helle; ohne Icon leer.
 * @param {Object<string, string>} cuisineIcons - aus buildCuisineIconsMap
 * @param {string} cuisineName
 * @param {boolean} isDarkMode
 * @returns {string}
 */
export function getEffectiveCuisineIcon(cuisineIcons, cuisineName, isDarkMode) {
  return (isDarkMode && cuisineIcons?.[`${cuisineName}Dark`]) || cuisineIcons?.[cuisineName] || '';
}
