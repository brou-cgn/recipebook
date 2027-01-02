import { useEffect, useState, useSyncExternalStore } from 'react';

/**
 * Seiten, die selbst melden, wann sie so dastehen, dass ihre Einführung beginnen kann: die Einkaufsliste, ein Fenster über einem
 * Rezept oder Menü (ShoppingListModal.js), das Tagesmenü im Kochatelier (Tagesmenu.js) und das Formular für ein neues Rezept
 * (RecipeForm.js). app/Hauptapp.js fragt danach wie nach jeder anderen Seite.
 */
const gemeldet = new Set();
const hoerer = new Set();

const setze = (seite, stehtDa) => {
  if (stehtDa) gemeldet.add(seite);
  else gemeldet.delete(seite);
  hoerer.forEach((rufe) => rufe());
};

const abonniere = (rufe) => {
  hoerer.add(rufe);
  return () => hoerer.delete(rufe);
};

/**
 * @param {string} seite - Schlüssel aus seiten.js
 * @returns {boolean} ob die Seite gerade so dasteht, dass ihre Einführung beginnen kann
 */
export const useGemeldet = (seite) => useSyncExternalStore(abonniere, () => gemeldet.has(seite));

/**
 * Meldet eine Seite, solange sie so dasteht, dass ihre Einführung beginnen kann.
 *
 * @param {string} seite - Schlüssel aus seiten.js
 * @param {boolean} stehtDa
 */
export function useMelde(seite, stehtDa) {
  useEffect(() => {
    if (!stehtDa) return undefined;
    setze(seite, true);
    return () => setze(seite, false);
  }, [seite, stehtDa]);
}

/**
 * Meldet die Einkaufsliste, solange sie so dasteht, dass ihre Einführung beginnen kann.
 *
 * Öffnet eine andere Einführung das Fenster in einem ihrer Schritte (die der Rezeptansicht), gehört es zu ihr und meldet sich
 * nicht: Sonst löste die Einführung der Einkaufsliste die laufende mittendrin ab.
 *
 * @param {boolean} stehtDa
 */
export function useMeldeEinkaufsliste(stehtDa) {
  const [fremd] = useState(() => Boolean(document.querySelector('.seiten-einfuehrung')));
  useMelde('einkaufsliste', stehtDa && !fremd);
}
