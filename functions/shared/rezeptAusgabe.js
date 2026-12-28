/**
 * Was von einem Rezept-Dokument die Functions verlassen darf.
 *
 * Freigabe-Links, Menü-Freigaben und anonyme Gäste bekommen Rezepte nicht aus
 * Firestore, sondern über Functions (handlers/sharing.js). Diese geben das
 * Dokument sonst unverändert weiter – auch Felder, die nur für die eigene App
 * gedacht sind. rezeptFuerAusgabe ist die eine Stelle, die solche Felder
 * entfernt; jede Function, die Rezepte an Nicht-Mitglieder liefert, nutzt sie.
 *
 * importSource: Schnappschuss der Importquelle (Seiten-URL oder Text; Fotos
 * liegen seit Tech-Check S44 daneben in importFotos). Er wird nur zum Neustart
 * eines unfertigen Imports gebraucht und beim Bestätigen entfernt. Ältere
 * Fassungen trugen die Original-Fotos samt EXIF/GPS (Tech-Check S33).
 *
 * authorName: Vor- und Nachname des Autors als Text, geschrieben vom alten
 * CSV-Import. Die App liest das Feld nicht (sie löst authorId auf), Gäste und
 * Freigabe-Links brauchen es nicht (Tech-Check S39).
 *
 * miseZeilen: Was jemand an der Liste der Mise en Place umbenannt oder entfernt hat
 * (src/utils/ablauf/miseZeilen.js). Den Ablauf eines Menüs sehen nur Mitglieder.
 */

const NICHT_AUSGELIEFERTE_FELDER = Object.freeze(['importSource', 'authorName', 'miseZeilen']);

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
