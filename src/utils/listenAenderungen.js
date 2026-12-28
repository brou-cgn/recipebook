/**
 * Umbenannte und gelöschte Küchentypen und Speisekategorien überall nachziehen (Tech-Check P61): in Rezepten, Kochschule,
 * Themen, Symbolen und Kategoriebildern. Das macht der Server in einem Zug (functions/listenAenderungen.js), denn fremde
 * Rezepte, Symbole und Bilder darf außer Admins niemand selbst schreiben.
 *
 * Immer erst hier, dann die Liste speichern: Scheitert etwas, steht der Eintrag noch in der Liste, und dieselbe Änderung
 * lässt sich wiederholen. Ein zweiter Aufruf schadet nicht.
 */
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase';
import { verlegeKuechentypIcons } from './buttonIconsFirestore';
import { vergissKategorieBilder } from './rezeptBilder';

/**
 * @param {'cuisineTypes'|'mealCategories'} liste - Feld in settings/app
 * @param {Array<{von: string, nach: string|null}>} aenderungen - bisheriger und neuer Name, null für Gelöschte
 * @returns {Promise<void>}
 */
export async function uebernimmListenAenderungen(liste, aenderungen) {
  if (aenderungen.length === 0) return;
  await httpsCallable(functions, 'uebernimmListenAenderungen')({ liste, aenderungen });
  if (liste === 'cuisineTypes') verlegeKuechentypIcons(aenderungen);
  else vergissKategorieBilder();
}
