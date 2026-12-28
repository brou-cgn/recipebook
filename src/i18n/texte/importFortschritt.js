/**
 * Fortschritt der Hintergrund-Importe im Header (src/components/ImportProgressIndicator.js) und Meldungen der
 * Warteschlange (src/contexts/RecipeImportQueueContext.js). Beides lädt der Start der App, deshalb steht es nicht in
 * rezeptimport.js, dem großen Wörterbuch der Import-Dialoge (Tech-Check P24). Aufbau und Regeln: src/i18n/texte.js.
 */
// Geschütztes Leerzeichen: im Französischen vor % und innerhalb von « ».
const NBSP = '\u00a0';

export default {
  de: {
    importLaeuft: 'Rezept-Import läuft ({prozent}%)',
    fehlgeschlagenDetails: 'Import fehlgeschlagen – Details anzeigen',
    fortschrittAnzeigen: 'Import-Fortschritt anzeigen',
    verworfen: '„{name}“ verworfen',
    abgebrochen: '„{name}“ abgebrochen',
    nichtGestartet: '„{name}“ konnte nicht gestartet werden. Bitte versuche es noch einmal.',
    import: 'Import',
  },
  en: {
    importLaeuft: 'Recipe import running ({prozent}%)',
    fehlgeschlagenDetails: 'Import failed – show details',
    fortschrittAnzeigen: 'Show import progress',
    verworfen: '“{name}” discarded',
    abgebrochen: '“{name}” cancelled',
    nichtGestartet: '“{name}” couldn’t be started. Please try again.',
    import: 'Import',
  },
  fr: {
    importLaeuft: `Import de recette en cours ({prozent}${NBSP}%)`,
    fehlgeschlagenDetails: 'Échec de l’import – afficher les détails',
    fortschrittAnzeigen: 'Afficher la progression de l’import',
    verworfen: `«${NBSP}{name}${NBSP}» supprimé`,
    abgebrochen: `«${NBSP}{name}${NBSP}» annulé`,
    nichtGestartet: `«${NBSP}{name}${NBSP}» n’a pas pu démarrer. Réessaie.`,
    import: 'Import',
  },
};
