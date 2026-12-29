/**
 * Vorgaben der Einstellungen und das Schema dazu (Tech-Check A2).
 *
 * APP_VORGABEN nennt jedes Feld von settings/app genau einmal, mit seiner Vorgabe; BILD_FELDER die
 * Felder von settings/images. Eine neue Einstellung braucht nur ihre Zeile hier: gelesen wird sie mit
 * getSetting('feld'), geschrieben mit saveSettings({ feld: wert }) (settingsFirestore.js).
 */
export const DEFAULT_CUISINE_TYPES = [
  'Deutsche Küche',
  'Französische Küche',
  'Italienische Küche',
  'Österreichische Küche',
  'Schweizer Küche',
  'Türkische Küche',
  'Chinesische Küche',
  'Indische Küche',
  'Japanische Küche',
  'Orientalische Küche',
  'Thailändische Küche',
  'Mexikanische Küche',
  'US-Amerikanische Küche',
  'Vegetarisch',
  'Vegan',
  'Weihnachtliche Küche'
];

export const DEFAULT_MEAL_CATEGORIES = [
  'Appetizer',
  'Dips & Saucen',
  'Vorspeisen',
  'Salate',
  'Suppen & Eintöpfe',
  'Hauptspeisen',
  'Desserts',
  'Drinks',
  'Beilagen & Grundrezepte',
  'Gebäcke & Teige',
  'Kuchen & Torten',
  'Grillrezepte'
];

export const DEFAULT_UNITS = [
  'g', 'kg', 'ml', 'l',
  'Esslöffel', 'Teelöffel',
  'Prise', 'Prisen',
  'Tasse', 'Tassen',
  'Becher',
  'Stück', 'Bund',
  'Dose', 'Dosen',
  'cl'
];

export const DEFAULT_PORTION_UNITS = [
  { id: 'portion', singular: 'Portion', plural: 'Portionen' },
  { id: 'pizza', singular: 'Pizza', plural: 'Pizzen' },
  { id: 'drink', singular: 'Drink', plural: 'Drinks' },
  { id: 'person', singular: 'Person', plural: 'Personen' }
];

export const DEFAULT_PACKAGE_UNITS = [
  { id: 'flasche', singular: 'Flasche', plural: 'Flaschen' },
  { id: 'dose', singular: 'Dose', plural: 'Dosen' },
  { id: 'kasten', singular: 'Kasten', plural: 'Kästen' },
  { id: 'kiste', singular: 'Kiste', plural: 'Kisten' },
  { id: 'fass', singular: 'Fass', plural: 'Fässer' },
  { id: 'pittermännchen', singular: 'Pittermännchen', plural: 'Pittermännchen' },
  { id: 'fässchen', singular: 'Fässchen', plural: 'Fässchen' },
];

export const DEFAULT_DRINK_UNITS = [
  { id: 'glas', singular: 'Glas', plural: 'Gläser' },
  { id: 'flasche', singular: 'Flasche', plural: 'Flaschen' },
  { id: 'dose', singular: 'Dose', plural: 'Dosen' },
  { id: 'becher', singular: 'Becher', plural: 'Becher' },
];

/**
 * Normalizes packageUnits array – converts legacy plain strings to the
 * new `{ id, singular, plural }` object shape for backward compatibility.
 * @param {Array} units
 * @returns {Array<{id: string, singular: string, plural: string}>}
 */
export function normalizePackageUnits(units) {
  if (!Array.isArray(units)) return DEFAULT_PACKAGE_UNITS;
  return units.map((unit) => {
    if (unit && typeof unit === 'object' && unit.id && unit.singular) return unit;
    const str = String(unit || '').trim();
    if (!str) return null;
    return { id: str.toLowerCase().replace(/\s+/g, '-'), singular: str, plural: str };
  }).filter(Boolean);
}

export const DEFAULT_CONVERSION_TABLE = [
  { id: 'butter-el', ingredient: 'Butter', unit: 'EL', grams: '15', milliliters: '' },
  { id: 'mehl-el', ingredient: 'Mehl', unit: 'EL', grams: '10', milliliters: '' },
  { id: 'milch-el', ingredient: 'Milch', unit: 'EL', grams: '', milliliters: '15' },
  { id: 'oel-el', ingredient: 'Öl', unit: 'EL', grams: '', milliliters: '13' },
  { id: 'salz-tl', ingredient: 'Salz', unit: 'TL', grams: '6', milliliters: '' },
  { id: 'zucker-el', ingredient: 'Zucker', unit: 'EL', grams: '12', milliliters: '' },
];

export const DEFAULT_SLOGAN = 'Unsere besten Momente';
export const DEFAULT_FAVICON_TEXT = 'brouBook';

// Sort settings defaults
export const DEFAULT_TRENDING_DAYS = 30;
export const DEFAULT_TRENDING_MIN_VIEWS = 5;
export const DEFAULT_NEW_RECIPE_DAYS = 30;
export const DEFAULT_RATING_MIN_VOTES = 5;

// Maximum candidate score threshold for ending the swipe stack early (null = disabled)
// S = Σ 1/(1+nᵢ) where nᵢ = number of open votings for recipe i
export const DEFAULT_MAX_KANDIDATEN_SCHWELLE = 5;

// Default empty-state text for the Meine Kochideen carousel on the Startseite
export const DEFAULT_STARTSEITEN_KANDIDATEN_LEERTEXT = 'Keine gemeinsamen Kandidaten vorhanden.';

// Default empty-state text for the Alltagsklassiker carousel on the Startseite
export const DEFAULT_ALLTAGSKLASSIKER_LEERTEXT = 'Keine Alltagsklassiker vorhanden.';

// Default names and descriptions for the lists created by "Inspirationssammlung anlegen"
export const DEFAULT_INSPIRATION_LIST_NAME = 'Inspirationen';
export const DEFAULT_INSPIRATION_LIST_DESCRIPTION = '';
export const DEFAULT_INSPIRATION_TARGET_LIST_NAME = 'Für jeden Tag';
export const DEFAULT_INSPIRATION_TARGET_LIST_DESCRIPTION = '';

/**
 * Expand a list of selected cuisine names by replacing any parent group names with their
 * child types. Handles nested (multi-level) group structures recursively.
 * When a group name is selected, the group name itself and all its descendant types are
 * included, so that recipes tagged directly with the group or any of its sub-types match.
 *
 * @param {string[]} selectedCuisines - Selected cuisine/group names from the filter UI
 * @param {Array<{name: string, children: string[]}>} cuisineGroups - Configured cuisine groups
 * @returns {string[]} Expanded list of cuisine names including the selected items and all their descendants
 */
export function expandCuisineSelection(selectedCuisines, cuisineGroups) {
  if (!selectedCuisines || selectedCuisines.length === 0) return [];
  if (!cuisineGroups || cuisineGroups.length === 0) return selectedCuisines;

  const groupMap = new Map(cuisineGroups.map(g => [g.name, g.children || []]));
  const expanded = new Set();
  const visited = new Set();

  function expandName(name) {
    if (visited.has(name)) return;
    visited.add(name);
    expanded.add(name);
    if (groupMap.has(name)) {
      for (const child of groupMap.get(name)) {
        expandName(child);
      }
    }
  }

  for (const selected of selectedCuisines) {
    expandName(selected);
  }
  return [...expanded];
}

/**
 * Alle Felder von settings/app mit ihrer Vorgabe. Sie gilt, solange nichts gespeichert ist. null steht
 * für „nicht gepflegt“; was dann gilt, weiß das Modul, dem das Feld gehört (z. B. printFormatsFirestore.js).
 */
export const APP_VORGABEN = {
  // Listen & Kategorien (LISTEN_FELDER)
  cuisineTypes: DEFAULT_CUISINE_TYPES,
  cuisineGroups: [], // Obertypen: [{ name, children: [Küchentyp] }], nur zum Filtern
  mealCategories: DEFAULT_MEAL_CATEGORIES,
  units: DEFAULT_UNITS,
  portionUnits: DEFAULT_PORTION_UNITS,
  packageUnits: DEFAULT_PACKAGE_UNITS,
  drinkUnits: DEFAULT_DRINK_UNITS,
  conversionTable: DEFAULT_CONVERSION_TABLE,
  listenUebersetzungen: null, // src/i18n/listenwerte.js
  // Name und Slogan
  faviconText: DEFAULT_FAVICON_TEXT,
  headerSlogan: DEFAULT_SLOGAN,
  sloganUebersetzungen: null, // { quelle, en, fr }, src/i18n/slogan.js
  // Sortierung und Kennzeichnung der Rezepte
  trendingDays: DEFAULT_TRENDING_DAYS,
  trendingMinViews: DEFAULT_TRENDING_MIN_VIEWS,
  newRecipeDays: DEFAULT_NEW_RECIPE_DAYS,
  ratingMinVotes: DEFAULT_RATING_MIN_VOTES,
  // Kochatelier: Gültigkeit der Entscheidungen in Tagen (null: dauerhaft)
  statusValidityDaysKandidat: null,
  statusValidityDaysGeparkt: null,
  statusValidityDaysArchiv: null,
  // Kochatelier: gemeinsamer Status einer Liste, Anteile in Prozent
  groupThresholdKandidatMinKandidat: 50,
  groupThresholdKandidatMaxArchiv: 50,
  groupThresholdArchivMinArchiv: 50,
  groupThresholdArchivMaxKandidat: 50,
  maxKandidatenSchwelle: DEFAULT_MAX_KANDIDATEN_SCHWELLE, // null: keine Grenze
  // Texte und Namen
  startseitenKandidatenLeertext: DEFAULT_STARTSEITEN_KANDIDATEN_LEERTEXT,
  alltagsklassikerLeertext: DEFAULT_ALLTAGSKLASSIKER_LEERTEXT,
  inspirationListName: DEFAULT_INSPIRATION_LIST_NAME,
  inspirationListDescription: DEFAULT_INSPIRATION_LIST_DESCRIPTION,
  inspirationTargetListName: DEFAULT_INSPIRATION_TARGET_LIST_NAME,
  inspirationTargetListDescription: DEFAULT_INSPIRATION_TARGET_LIST_DESCRIPTION,
  // Mit eigener Vorgabe in ihrem Modul
  aiRecipePrompt: null, // aiRecipePromptFirestore.js
  printFormats: null, // printFormatsFirestore.js, dazu die beiden einmaligen Sicherungen
  printFormatsBackup: null,
  printFormatsBackupFreiesLayout: null,
  buttonIconGroups: null, // buttonIconGroupsFirestore.js
  // Stand des Icon-Pakets settings/icons; schreibt nur der Server (functions/shared/iconPaket.js)
  iconsStand: null,
  // Wann settings/images zuletzt geändert wurde; schreibt saveSettings
  bilderStand: null,
};

/** Felder, die zusammen „Listen & Kategorien“ ausmachen (getCustomLists, saveCustomLists). */
export const LISTEN_FELDER = [
  'cuisineTypes', 'cuisineGroups', 'mealCategories', 'units', 'portionUnits', 'packageUnits', 'drinkUnits', 'conversionTable',
];

/** Felder von settings/images. */
export const BILD_FELDER = ['faviconImage', 'appLogoImage', 'appLogoImageUrl'];

// Ein leerer Text gilt hier wie „nicht gepflegt“ (anderswo ist leer erlaubt, z. B. bei den Leertexten)
const LEER_HEISST_VORGABE = new Set(['faviconText', 'headerSlogan']);

// Hier ist null eine Angabe: Das Feld wurde geleert, es gilt keine Grenze (Tech-Check P62)
const NULL_IST_ANGABE = new Set(['maxKandidatenSchwelle']);

/**
 * Ergänzt fehlende Felder um ihre Vorgabe. Felder, die das Schema nicht kennt, bleiben stehen: So
 * fällt ein neues Feld auch dann auf, wenn eine ältere Fassung der App es liest (Tech-Check A12).
 * @param {Object} gespeichert - Daten aus settings/app oder dem localStorage
 * @returns {Object}
 */
export function mitVorgaben(gespeichert) {
  const einstellungen = { ...gespeichert };
  for (const [feld, vorgabe] of Object.entries(APP_VORGABEN)) {
    const wert = einstellungen[feld];
    if (wert === undefined || (wert === null && !NULL_IST_ANGABE.has(feld)) || (wert === '' && LEER_HEISST_VORGABE.has(feld))) {
      einstellungen[feld] = vorgabe;
    }
  }
  return einstellungen;
}
