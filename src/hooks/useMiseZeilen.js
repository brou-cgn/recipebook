import { useCallback, useMemo, useState } from 'react';
import useAblaufHaken from './useAblaufHaken';
import useUndoableDelete from './useUndoableDelete';
import { entfernt, gleicherEintrag, umbenannt, zurueckgeholt } from '../utils/ablauf/miseZeilen';
import { saveRecipeMiseZeile } from '../utils/recipeFirestore';

const nummer = (recipeId, schluessel) => `${recipeId}|${schluessel}`;
const ausNummer = (key) => [key.slice(0, key.indexOf('|')), key.slice(key.indexOf('|') + 1)];

/**
 * Abhaken, Umbenennen und Entfernen in der Liste der Mise en Place. Haken stehen am Menü (haken.js), alles andere am Rezept
 * (miseZeilen.js). Beides gilt sofort, auch ohne Netz: Bis der gespeicherte Stand dasselbe sagt, zählt der hier.
 *
 * @param {object} parameter
 * @param {string} parameter.menuId
 * @param {string} parameter.menuDate
 * @param {object|undefined} parameter.ablaufHaken - `menus/{id}.ablaufHaken`, laufender Stand
 * @param {Array<object>} parameter.recipes
 * @returns {{rezepte: Array<object>, erledigt: Set<string>, setze: function(string, boolean): void, benenneUm: function, entferne: function,
 *   holeZurueck: function, meldung: {fehler: true, nochEinmal: function}|{id: number, text: string, zurueck: function}|null}}
 *   `rezepte`: `recipes` samt allem, was noch unterwegs ist
 */
export default function useMiseZeilen({ menuId, menuDate, ablaufHaken, recipes }) {
  // Eigener Stand der Haken, damit ein Fehler hier nicht als Fehler an einem Schritt gemeldet wird
  const { erledigt, setze, fehler: hakenFehler } = useAblaufHaken({ menuId, menuDate, gespeichert: ablaufHaken });
  const { banners, scheduleDelete, undoDelete } = useUndoableDelete();
  const [unterwegs, setUnterwegs] = useState(() => new Map()); // nummer → Eintrag, noch nicht am Rezept angekommen
  const [fehler, setFehler] = useState(null);
  const [gesehen, setGesehen] = useState(recipes);
  if (gesehen !== recipes) {
    setGesehen(recipes);
    const stand = new Map((recipes ?? []).filter(Boolean).map(({ id, miseZeilen }) => [id, miseZeilen]));
    setUnterwegs((bisher) => (bisher.size === 0 ? bisher
      : new Map([...bisher].filter(([key, eintrag]) => {
        const [recipeId, schluessel] = ausNummer(key);
        return !gleicherEintrag(stand.get(recipeId)?.[schluessel], eintrag);
      }))));
  }

  const rezepte = useMemo(() => {
    if (unterwegs.size + banners.length === 0) return recipes;
    const neue = new Map(); // recipeId → miseZeilen
    const aendere = (key, wie) => {
      const [recipeId, schluessel] = ausNummer(key);
      const bisher = neue.get(recipeId) ?? recipes.find((rezept) => rezept?.id === recipeId)?.miseZeilen;
      neue.set(recipeId, { ...bisher, [schluessel]: wie(bisher?.[schluessel]) });
    };
    unterwegs.forEach((eintrag, key) => aendere(key, () => eintrag));
    banners.forEach(({ key }) => aendere(key, entfernt));
    return recipes.map((rezept) => (neue.has(rezept?.id) ? { ...rezept, miseZeilen: neue.get(rezept.id) } : rezept));
  }, [recipes, unterwegs, banners]);

  // Wartet nicht auf den Server: Ohne Netz kommt die Antwort erst, wenn es wieder da ist
  const speichere = useCallback((recipeId, schluessel, eintrag) => {
    setFehler(null);
    setUnterwegs((bisher) => new Map(bisher).set(nummer(recipeId, schluessel), eintrag));
    saveRecipeMiseZeile(recipeId, schluessel, eintrag).catch((error) => {
      console.error('Error saving mise en place row:', error);
      setUnterwegs((bisher) => {
        const rest = new Map(bisher);
        rest.delete(nummer(recipeId, schluessel));
        return rest;
      });
      setFehler({ nochEinmal: () => speichere(recipeId, schluessel, eintrag) });
    });
  }, []);

  const eintragVon = useCallback((recipeId, schluessel) => rezepte.find((rezept) => rezept?.id === recipeId)?.miseZeilen?.[schluessel], [rezepte]);
  const benenneUm = useCallback((recipeId, zeile, getippt, vonSelbst) => {
    const bisher = eintragVon(recipeId, zeile.schluessel);
    const neu = umbenannt(bisher, zeile, getippt, vonSelbst);
    if (!gleicherEintrag(bisher, neu)) speichere(recipeId, zeile.schluessel, neu);
  }, [eintragVon, speichere]);
  const entferne = useCallback((recipeId, { schluessel }, text) => {
    const eintrag = entfernt(eintragVon(recipeId, schluessel));
    scheduleDelete({ key: nummer(recipeId, schluessel), message: text, onConfirm: () => speichere(recipeId, schluessel, eintrag), onUndo: () => {} });
  }, [eintragVon, scheduleDelete, speichere]);
  const holeZurueck = useCallback((recipeId, alle) => alle.forEach((schluessel) => {
    const wartet = banners.find(({ key }) => key === nummer(recipeId, schluessel));
    if (wartet) undoDelete(wartet.id);
    else speichere(recipeId, schluessel, zurueckgeholt(eintragVon(recipeId, schluessel) ?? {}));
  }), [banners, eintragVon, speichere, undoDelete]);

  const letzte = banners[banners.length - 1];
  const nochEinmal = fehler?.nochEinmal ?? (hakenFehler && (() => setze(hakenFehler.kennung, hakenFehler.an)));
  return {
    rezepte,
    erledigt,
    setze,
    benenneUm,
    entferne,
    holeZurueck,
    meldung: nochEinmal ? { fehler: true, nochEinmal } : letzte ? { id: letzte.id, text: letzte.message, zurueck: () => undoDelete(letzte.id) } : null,
  };
}
