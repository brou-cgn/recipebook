/**
 * Fehlerarten und Ansichten einer Meldung vom Gerät (Tech-Check M29, fehlerProtokoll.js). Feste Listen, damit keine ID in die Zähler gerät:
 * Was hier fehlt, zählt als „sonstige“. Ohne andere Module, denn auch ein Test der App liest sie.
 */

const SONSTIGE = 'sonstige';

/** Fehlerarten mit ihrem Namen in der Mail */
const ARTEN = Object.freeze({
  absturz: 'Ansicht abgestürzt',
  ladefehler: 'Teil der App nicht geladen',
  zugriff: 'Daten nicht lesbar',
  skript: 'Fehler im Programm',
  versprechen: 'Fehler im Hintergrund',
  richtlinie: 'Verstoß gegen Sicherheitsregel',
  [SONSTIGE]: 'Sonstiger Fehler',
});

/**
 * Ansichten, wie sie die App nennt (src/app/useNavigation.js, src/App.js), mit ihrem Namen in der Mail. Eine neue Ansicht gehört
 * hierher, das prüft src/app/useNavigation.test.js.
 */
const ANSICHTEN = Object.freeze({
  'start': 'Start der App',
  'anmeldung': 'Anmeldung',
  'link-rezept': 'Geteiltes Rezept',
  'link-menue': 'Geteiltes Menü',
  'link-wichteln': 'Wichteln über Link',
  'startseite': 'Küche',
  'recipes': 'Kochbuch',
  'seasonalRecipes': 'Kochbuch, Saison',
  'rezept': 'Rezept',
  'rezeptformular': 'Rezeptformular',
  'menus': 'Festtafel',
  'menue': 'Menü',
  'menueformular': 'Menüformular',
  'groups': 'Listen',
  'liste': 'Liste',
  'tagesmenu': 'Kochatelier',
  'atelierCategorySelection': 'Kochatelier, Auswahl',
  'kueche': 'Chefkoch',
  'meineKuechenstars': 'Küchenstars',
  'appCalls': 'Küchenbetrieb',
  'events': 'Events',
  'eventplanung': 'Eventplanung',
  'tutorialformular': 'Kochschule, Formular',
  'profil': 'Profil',
  'einstellungen': 'Einstellungen',
  [SONSTIGE]: 'Sonstige',
});

module.exports = {SONSTIGE, ARTEN, ANSICHTEN};
