import { useState } from 'react';
import { uebernimmListenAenderungen } from '../utils/listenAenderungen';

/** Setzt einen Eintrag ans Ende. Heißt er wieder wie in den gespeicherten Einstellungen, ist nichts mehr zu tun. */
function mitEintrag(eintraege, eintrag) {
  const uebrige = eintraege.filter(({ von }) => von !== eintrag.von);
  return eintrag.geloescht || eintrag.name !== eintrag.von ? [...uebrige, eintrag] : uebrige;
}

/** Unter welchem Namen gespeichert ist, was jetzt `name` heißt; undefined, wenn es erst seitdem dazukam. */
function gespeicherterName(eintraege, name) {
  const umbenannt = eintraege.find((eintrag) => !eintrag.geloescht && eintrag.name === name);
  if (umbenannt) return umbenannt.von;
  return eintraege.some(({ von }) => von === name) ? undefined : name;
}

/**
 * Was aus den gespeicherten Einträgen einer Liste geworden ist, bis die Einstellungen gespeichert werden. In Rezepten,
 * Symbolen und Bildern steht bis dahin noch der gespeicherte Name (`von`), auch nach mehreren Umbenennungen.
 * @param {'cuisineTypes'|'mealCategories'} liste
 */
function useVorgemerkt(liste) {
  const [eintraege, setEintraege] = useState([]);
  const aendere = (name, neu) => setEintraege((bisher) => {
    const von = gespeicherterName(bisher, name);
    return von === undefined ? bisher : mitEintrag(bisher, { von, ...neu });
  });
  const vergiss = () => setEintraege([]);
  return {
    benenneUm: (alt, neu) => aendere(alt, { name: neu, geloescht: false }),
    loesche: (name) => aendere(name, { name, geloescht: true }),
    /** Der Name ist wieder in der Liste, über „Rückgängig“ oder neu eingetippt */
    behalte: (name) => setEintraege((bisher) => {
      const geloescht = bisher.findLast((eintrag) => eintrag.geloescht && eintrag.name === name);
      return geloescht ? mitEintrag(bisher, { ...geloescht, geloescht: false }) : bisher;
    }),
    uebertrage: async () => {
      await uebernimmListenAenderungen(liste, eintraege.map(({ von, name, geloescht }) => ({ von, nach: geloescht ? null : name })));
      vergiss();
    },
    vergiss,
  };
}

/**
 * Umbenannte und gelöschte Küchentypen und Speisekategorien (Einstellungen › Listen & Kategorien). Sie gelten erst mit
 * „Einstellungen speichern“ überall, wie jede andere Änderung an den Listen.
 *
 * @returns {{
 *   kuechentypen: Object,
 *   kategorien: Object,
 *   uebertrageAlle: () => Promise<void>,
 *   vergissAlle: () => void,
 * }} `uebertrageAlle` vor dem Speichern der Listen aufrufen (utils/listenAenderungen.js)
 */
export default function useListenAenderungen() {
  const kuechentypen = useVorgemerkt('cuisineTypes');
  const kategorien = useVorgemerkt('mealCategories');
  return {
    kuechentypen,
    kategorien,
    uebertrageAlle: async () => {
      await kuechentypen.uebertrage();
      await kategorien.uebertrage();
    },
    vergissAlle: () => {
      kuechentypen.vergiss();
      kategorien.vergiss();
    },
  };
}
