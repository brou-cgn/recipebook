/**
 * „Rückgängig“ nach dem Löschen aus einer Liste: setzt den Eintrag wieder an seine alte Stelle. Gibt es ihn inzwischen
 * wieder (Liste auf Standard zurückgesetzt, Name neu angelegt), bleibt die Liste, wie sie ist.
 *
 * @param {Array<string|{id: string}>} liste - die Liste, wie sie jetzt ist
 * @param {string|{id: string}} eintrag
 * @param {number} index - Stelle vor dem Löschen
 */
export default function holeEintragZurueck(liste, eintrag, index) {
  const istWiederDa = liste.some((vorhanden) => vorhanden === eintrag || (eintrag.id && vorhanden.id === eintrag.id));
  return istWiederDa ? liste : liste.toSpliced(index, 0, eintrag);
}
