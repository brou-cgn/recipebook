import { useEffect, useMemo, useRef, useState } from 'react';
import { useTexte } from '../contexts/SpracheContext';
import useStabilerCallback from '../hooks/useStabilerCallback';
import useUndoableDelete from '../hooks/useUndoableDelete';
import appMeldungenTexte from '../i18n/texte/appMeldungen';
import { findeEingaben, merkeEingaben, uebernimmEingaben, vergissEingaben } from '../utils/eingabenSpeicher';
import { zeigeHinweis } from '../utils/hinweis';
import { formularSchluessel } from './useNavigation';

/** Was Ansicht.js einem Formular mitgibt: Es beginnt mit dem, was `lies` hat, und meldet, was mit ihm verloren ginge */
function useAnschluss(feld, schluessel, { eingaben, melde, verlasse }) {
  useEffect(() => (schluessel ? () => verlasse(feld, schluessel) : undefined), [feld, schluessel, verlasse]);
  return useMemo(() => ({
    lies: () => eingaben.current.get(schluessel)?.eingaben,
    melde: (stand) => melde(feld, schluessel, stand),
  }), [feld, schluessel, eingaben, melde]);
}

/**
 * Eingaben im Rezept- und im Menüformular, die noch nicht gespeichert sind (Tech-Check P73). Ein Formular schließt ohne Rückfrage, durch
 * „Abbrechen“ wie durch jeden Weg in einen anderen Bereich, und was darin stand, lässt sich 6 Sekunden lang zurückholen. Liegt nur etwas
 * davor (Einstellungen, ein Rezept), steht danach alles wieder da. Startet die App mitten in der Eingabe neu, geht es im Formular weiter.
 *
 * @param {object} currentUser
 * @param {object} daten - aus useAppDaten
 * @param {Array<object>} reviewRecipes - fertige Importe (useRecipeImportQueue)
 * @param {object} nav - aus useNavigation
 * @param {object} links - aus useStartlinks
 * @returns {{rezeptFormular: object, menueFormular: object, vergiss: function(): void, banners: Array, undoDelete: function(number): void}}
 *   die Anschlüsse für beide Formulare und was UndoLeisten.js braucht
 */
export default function useUngespeicherteEingaben(currentUser, { recipes, menus }, reviewRecipes, nav, links) {
  const t = useTexte(appMeldungenTexte);
  const { id: userId } = currentUser;
  const { ort, stand, zeigeFormular } = nav;

  // Name des Formulars -> Eintrag für eingabenSpeicher.js, der zuletzt geänderte hinten. Kein Zustand, sonst zeichnete jeder Buchstabe die
  // ganze App neu
  const eingaben = useRef(new Map());
  const merke = (feld, { recipe, menu, ...formular }, stehtDa, schluessel) => {
    eingaben.current.delete(schluessel);
    eingaben.current.set(schluessel, { userId, feld, id: (recipe || menu)?.id, formular, eingaben: stehtDa });
  };
  // Liegt ein Formular über einem anderen und hat selbst nichts (mehr), sind die Eingaben darunter dran
  const halteFest = () => {
    const letzte = [...eingaben.current.values()].at(-1);
    if (letzte) merkeEingaben(letzte);
    else vergissEingaben();
  };
  // Wo jemand war, als das Formular noch da war. Schließt es sich, läuft erst `verlasse`, dann dieser Effekt
  const zuvor = useRef(stand);
  useEffect(() => { zuvor.current = stand; });

  const melde = useStabilerCallback((feld, schluessel, neu) => {
    if (neu) merke(feld, nav[feld], { ...neu, y: window.scrollY }, schluessel);
    else eingaben.current.delete(schluessel);
    halteFest();
  });

  const nimm = (schluessel) => {
    const stehtNoch = eingaben.current.get(schluessel)?.eingaben;
    eingaben.current.delete(schluessel);
    halteFest();
    return stehtNoch;
  };

  const fassung = useRef(0);
  const zeigeWieder = (feld, formular, stehtNoch, frueher) => {
    fassung.current += 1;
    const neues = { ...formular, fassung: fassung.current };
    merke(feld, neues, stehtNoch, formularSchluessel[feld](neues));
    zeigeFormular(frueher, feld, neues);
  };

  const verlasse = useStabilerCallback((feld, schluessel) => {
    const stehtNoch = nimm(schluessel);
    if (!stehtNoch) return;
    const frueher = zuvor.current;
    scheduleDelete({
      key: schluessel,
      message: t('eingabenVerworfen'),
      onConfirm: () => stehtNoch.raeumeAuf?.(),
      onUndo: () => zeigeWieder(feld, frueher.offen[feld], stehtNoch, frueher),
    });
  });

  const anschluesse = { eingaben, melde, verlasse };
  const rezeptSchluessel = formularSchluessel.rezeptFormular(nav.rezeptFormular);
  const rezeptFormular = useAnschluss('rezeptFormular', rezeptSchluessel, anschluesse);
  const menueFormular = useAnschluss('menueFormular', formularSchluessel.menueFormular(nav.menueFormular), anschluesse);
  // Erst nach den Anschlüssen: Meldet sich jemand ab, endet damit auch das „Rückgängig“, das ein offenes Formular dabei noch hinterlässt
  const { banners, scheduleDelete, undoDelete } = useUndoableDelete();

  // Nach einem Neustart. Wer mit einem Link kommt, will etwas anderes; dann warten die Eingaben auf den nächsten Start
  const [start] = useState(() => ({ ort, mitLink: Object.values(links).some(Boolean) }));
  const [gefunden, setGefunden] = useState(null);
  useEffect(() => {
    if (start.mitLink) return undefined;
    let aktuell = true;
    findeEingaben(userId).then((eintrag) => {
      if (aktuell && eintrag) setGefunden(eintrag);
    });
    return () => { aktuell = false; };
  }, [start, userId]);

  const setzeFort = useStabilerCallback(() => {
    const { feld, id, formular, eingaben: stehtNoch } = gefunden;
    const vorlage = id && [...(feld === 'menueFormular' ? menus : [...recipes, ...reviewRecipes])].find((eintrag) => eintrag.id === id);
    const woanders = ort !== start.ort;
    if (id && !vorlage && !woanders) return; // noch nicht geladen
    setGefunden(null);
    if (woanders) return;
    uebernimmEingaben(gefunden);
    zeigeWieder(feld, { ...formular, [feld === 'menueFormular' ? 'menu' : 'recipe']: vorlage || null }, stehtNoch, stand);
    zeigeHinweis(t('eingabenWiederDa'), { art: 'fertig' });
  });
  useEffect(() => {
    if (gefunden) setzeFort();
  }, [gefunden, recipes, reviewRecipes, menus, ort, setzeFort]);

  return {
    rezeptFormular,
    menueFormular,
    banners,
    undoDelete,
    /** Ein verworfener Import ist gelöscht: Was jemand in seinem Formular geändert hat, holt niemand mehr zurück */
    vergiss: () => nimm(rezeptSchluessel)?.raeumeAuf?.(),
  };
}
