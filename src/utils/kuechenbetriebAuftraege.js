/**
 * Aufträge, die der Küchenbetrieb an Cloud Functions gibt. Rolle und Umfang prüft jede Function selbst.
 */
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase';

/** @returns {Promise<string>} Meldung der Function oder, wenn sie keine schickt, `sonst` */
async function beauftrage(name, sonst) {
  const ergebnis = await httpsCallable(functions, name)({});
  return ergebnis?.data?.message || sonst;
}

/** Den nächtlichen Nährwert-Lauf jetzt starten (Moderatoren und Admins). */
export const starteNaehrwertLauf = () => beauftrage(
  'runNutritionRecalcForFlaggedRecipes', 'Recalc-Job wurde gestartet. Das Ergebnis wird per E-Mail gesendet.',
);

/** Alle Rezepte auf „Low Carb“ prüfen (Moderatoren und Admins). */
export const pruefeLowCarb = () => beauftrage('runLowCarbFullTagging', 'Low-Carb-Vollversorgung abgeschlossen.');

/** E-Mail-Adressen aus alten Aufruf-Protokollen entfernen (nur Admins). */
export const entferneEmailsAusProtokollen = () => beauftrage('stripCallLogEmails', 'Bereinigung abgeschlossen.');
