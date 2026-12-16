/**
 * Deutsche Namen der Hauptzutat und Zubereitung im Gericht-Profil (`weinprofil`,
 * Werte in profilSchema.js). Eigene Datei, damit sie auch Teile der App nutzen
 * können, die die Engine der Weinbegleitung nicht laden: der Weinprofil-Einblick
 * (einblick.js) und die Rezepte-Regel der Themen von „Für dich entdeckt“
 * (utils/discoverTopics.js, DiscoverTopicsTab.js).
 */

export const HAUPTKOMPONENTE_TEXT = {
  fisch_mager: 'Fisch, mager',
  fisch_fett: 'Fisch, fett',
  meeresfruechte: 'Meeresfrüchte',
  gefluegel: 'Geflügel',
  schwein_kalb: 'Schwein oder Kalb',
  rind_lamm: 'Rind oder Lamm',
  wild: 'Wild',
  wurst_schinken: 'Wurst oder Schinken',
  spargel: 'Spargel',
  gemuese: 'Gemüse',
  pilze: 'Pilze',
  huelsenfruechte_getreide: 'Hülsenfrüchte oder Getreide',
  kaese_frisch: 'Frischkäse',
  kaese_hart: 'Hartkäse',
  kaese_blau: 'Blauschimmelkäse',
  ei: 'Ei',
  dessert_frucht: 'Dessert mit Frucht',
  dessert_schoko: 'Dessert mit Schokolade',
  dessert_creme: 'Dessert mit Creme',
};

export const ZUBEREITUNG_TEXT = {
  roh: 'roh',
  gedaempft_pochiert: 'gedämpft oder pochiert',
  gebraten: 'gebraten',
  gegrillt_geroestet: 'gegrillt oder geröstet',
  geschmort: 'geschmort',
  frittiert: 'frittiert',
  gebacken: 'gebacken',
  kalt: 'kalt angerichtet',
};
