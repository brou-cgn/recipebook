import { useEffect, useState, useSyncExternalStore } from 'react';

/**
 * Ob gerade eine Einkaufsliste offen dasteht, an der ihre Einführung beginnen kann (einkaufsliste.js). Das Fenster liegt über einem
 * Rezept oder Menü und meldet es selbst (ShoppingListModal.js); app/Hauptapp.js fragt danach wie nach jeder anderen Seite.
 */
let offen = false;
const hoerer = new Set();

const setze = (wert) => {
  offen = wert;
  hoerer.forEach((rufe) => rufe());
};

const abonniere = (rufe) => {
  hoerer.add(rufe);
  return () => hoerer.delete(rufe);
};

/** @returns {boolean} ob eine Einkaufsliste offen dasteht, an der ihre Einführung beginnen kann */
export const useEinkaufslisteOffen = () => useSyncExternalStore(abonniere, () => offen);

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
  useEffect(() => {
    if (!stehtDa || fremd) return undefined;
    setze(true);
    return () => setze(false);
  }, [stehtDa, fremd]);
}
