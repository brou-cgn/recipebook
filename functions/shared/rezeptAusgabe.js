/**
 * Was von einem Rezept-Dokument die Functions verlassen darf.
 *
 * Freigabe-Links, Menü-Freigaben und anonyme Gäste bekommen Rezepte nicht aus
 * Firestore, sondern über Functions (handlers/sharing.js). Diese geben das
 * Dokument sonst unverändert weiter – auch Felder, die nur für die eigene App
 * gedacht sind. rezeptFuerAusgabe ist die eine Stelle, die solche Felder
 * entfernt; jede Function, die Rezepte an Nicht-Mitglieder liefert, nutzt sie.
 *
 * importSource: Schnappschuss der Importquelle (Seiten-URL, bei Foto-Importen
 * die Original-Fotos samt EXIF/GPS). Er wird nur zum Neustart eines
 * unfertigen Imports gebraucht und beim Bestätigen entfernt; ältere Rezepte
 * tragen ihn noch (Tech-Check S33).
 */

const NICHT_AUSGELIEFERTE_FELDER = Object.freeze(['importSource']);

/**
 * Kopie des Rezepts ohne die Felder, die nicht ausgeliefert werden.
 * Das übergebene Objekt bleibt unverändert.
 * @param {object} rezept - Rezept inklusive id
 * @return {object}
 */
function rezeptFuerAusgabe(rezept) {
  const ausgabe = {...rezept};
  NICHT_AUSGELIEFERTE_FELDER.forEach((feld) => {
    delete ausgabe[feld];
  });
  return ausgabe;
}

module.exports = {NICHT_AUSGELIEFERTE_FELDER, rezeptFuerAusgabe};
