/**
 * Meldungen je Ursache eines gescheiterten Imports (Fahrplan zum Abendplaner, Paket 4, PR 3): Anmeldung nötig,
 * Video zu groß, kein Rezept gefunden. Der Text geht als Fehlermeldung an die App bzw. als importError ins
 * wartende Rezept und wird dort übersetzt (DIENST_MELDUNGEN in src/i18n/texte/rezeptimport.js, Schlüssel
 * importAnmeldung, importVideoZuGross, importKeinRezept, importKeinRezeptVideo, importFotosFehlen). Das Deutsch muss dort
 * genau so stehen; der Test in src/utils/importAnzeige.test.js lädt diese Datei. Deshalb ohne Abhängigkeiten.
 */

const MELDUNGEN = Object.freeze({
  anmeldung: 'Instagram gibt diesen Beitrag nur nach einer Anmeldung heraus. Speichere das Video und lade es ' +
    'über den Video-Upload-Kurzbefehl hoch, oder kopiere die Bildunterschrift in den Import.',
  videoZuGross: 'Das Video ist zu groß für den Import (höchstens {max} MB). Kürze es, oder kopiere den ' +
    'Rezepttext in den Import.',
  keinRezept: 'Unter diesem Link wurde kein Rezept gefunden, oder die Seite hat den Abruf blockiert. Kopiere ' +
    'den Rezepttext in den Import oder lade ein Foto davon hoch.',
  // Hochgeladenes Video: gleiche Ursache, aber ohne Link (fehlerMitUrsache mit eigenem Text)
  keinRezeptVideo: 'In diesem Video wurde kein Rezept gefunden, weder gesprochen noch eingeblendet. Kopiere den ' +
    'Rezepttext in den Import oder lade ein Foto davon hoch.',
  // Neustart nach Ablauf der 30 Tage (importFotos.js); die App nutzt denselben Text
  fotosFehlen: 'Die Fotos zu diesem Import sind nicht mehr gespeichert. Lade sie bitte noch einmal hoch.',
});

/**
 * Meldung einer Ursache mit eingesetzten Werten ({max}).
 * @param {'anmeldung'|'videoZuGross'|'keinRezept'|'keinRezeptVideo'|'fotosFehlen'} ursache
 * @param {Object} [werte]
 * @returns {string}
 */
function meldung(ursache, werte = {}) {
  return MELDUNGEN[ursache].replace(/\{(\w+)\}/g, (_, name) => String(werte[name] ?? ''));
}

module.exports = {MELDUNGEN, meldung};
