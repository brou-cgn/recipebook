import { useCallback, useEffect, useRef, useState } from 'react';
import useUndoableDelete from './useUndoableDelete';
import {
  COMMON_ADJECTIVE_GROUPS, COMMON_UNIT_GROUPS, DEFAULT_STANDARD_INGREDIENT_ADJECTIVES, DEFAULT_STANDARD_INGREDIENT_UNITS,
  getCommonAdjectives, getCommonUnits, getIgnoredTerms, getStandardIngredientTerms, saveCommonAdjectives, saveCommonUnits, saveIgnoredTerms,
} from '../utils/customLists';
import holeEintragZurueck from '../utils/holeEintragZurueck';
import {
  initializeCommonAdjectivesFromFirebase, initializeCommonUnitsFromFirebase, initializeIgnoredMarkersFromFirebase, setCustomIngredientMatchingTerms,
} from '../utils/ingredientIdMatching';

const mitGruppen = (gruppen, werte) => Object.fromEntries(gruppen.map((gruppe) => [gruppe, Array.isArray(werte?.[gruppe]) ? werte[gruppe] : []]));

// Jede Art besteht aus Gruppen; die ignorierten Begriffe haben nur eine. `erneuere` lädt sie in die Zutatenerkennung.
const ARTEN = {
  adjektive: {
    lade: async () => mitGruppen(COMMON_ADJECTIVE_GROUPS, await getCommonAdjectives()),
    speichere: saveCommonAdjectives,
    erneuere: initializeCommonAdjectivesFromFirebase,
    gespeichert: 'Standard-Adjektivgruppen gespeichert.',
    fehler: 'Fehler beim Speichern der Standard-Adjektivgruppen.',
  },
  ignoriert: {
    lade: async () => mitGruppen(['alle'], { alle: await getIgnoredTerms() }),
    speichere: ({ alle }, userId) => saveIgnoredTerms(alle, userId),
    erneuere: initializeIgnoredMarkersFromFirebase,
    gespeichert: 'Ignorierte Begriffe gespeichert.',
    fehler: 'Fehler beim Speichern der ignorierten Begriffe.',
  },
  einheiten: {
    lade: async () => mitGruppen(COMMON_UNIT_GROUPS, await getCommonUnits()),
    speichere: saveCommonUnits,
    erneuere: initializeCommonUnitsFromFirebase,
    gespeichert: 'Einheitengruppen gespeichert.',
    fehler: 'Fehler beim Speichern der Einheiten.',
  },
};

async function ladeErkennung() {
  try {
    const { standardUnits, standardAdjectives } = (await getStandardIngredientTerms()) || {};
    setCustomIngredientMatchingTerms({
      units: standardUnits || DEFAULT_STANDARD_INGREDIENT_UNITS,
      adjectives: standardAdjectives || DEFAULT_STANDARD_INGREDIENT_ADJECTIVES,
    });
  } catch (error) {
    console.error('Error loading standard ingredient terms:', error);
    setCustomIngredientMatchingTerms({ units: DEFAULT_STANDARD_INGREDIENT_UNITS, adjectives: DEFAULT_STANDARD_INGREDIENT_ADJECTIVES });
  }
}

/**
 * Adjektive, Einheiten und ignorierte Begriffe für die Zuordnung der Zutaten (commonTerms). Zwei Reiter des
 * Küchenbetriebs ändern sie, „Standardeinheiten/-adjektive“ und „Fehlende Zutaten-IDs“: Deshalb gibt es sie einmal auf
 * der Seite. Jede Änderung ist sofort gespeichert.
 *
 * @param {string} [userId] - wer sie ändert
 * @param {boolean} gebraucht - lädt, sobald es zum ersten Mal true ist
 * @returns {Object} `begriffe` je Art und Gruppe (undefined, bis die Art geladen ist), `fuegeHinzu`, `entferne`, `meldung`
 *   und `geloescht` (useUndoableDelete)
 */
export default function useStandardbegriffe(userId, gebraucht) {
  const [begriffe, setBegriffe] = useState({});
  const [meldung, setMeldung] = useState('');
  const geloescht = useUndoableDelete();
  const geladenRef = useRef(false);
  // Hinzufügen und „Rückgängig“ rechnen mit dem Stand von jetzt, nicht mit dem des letzten Zeichnens
  const standRef = useRef(begriffe);

  const setze = useCallback((art, gruppen) => {
    standRef.current = { ...standRef.current, [art]: gruppen };
    setBegriffe(standRef.current);
  }, []);

  useEffect(() => {
    if (!gebraucht || geladenRef.current) return;
    geladenRef.current = true;
    ladeErkennung();
    Object.entries(ARTEN).forEach(async ([art, { lade, erneuere }]) => {
      try {
        setze(art, await lade());
        await erneuere({ forceReload: true });
      } catch (error) {
        console.error(`Error loading ingredient terms (${art}):`, error);
      }
    });
  }, [gebraucht, setze]);

  const speichere = async (art, gruppe, liste) => {
    const gruppen = { ...standRef.current[art], [gruppe]: liste };
    setze(art, gruppen);
    setMeldung('');
    try {
      await ARTEN[art].speichere(gruppen, userId);
      await ARTEN[art].erneuere({ forceReload: true });
      setMeldung(ARTEN[art].gespeichert);
    } catch (error) {
      console.error(`Error saving ingredient terms (${art}):`, error);
      setMeldung(ARTEN[art].fehler);
    }
  };

  /**
   * @returns {boolean} false, wenn nichts geschah: Begriff leer oder schon da, oder die Art ist noch nicht geladen. Sonst
   *   überschriebe „leere Startliste + neuer Eintrag“ den gespeicherten Stand (commonUnits enthielt danach nur noch „kg“).
   */
  const fuegeHinzu = (art, gruppe, eingabe) => {
    const liste = standRef.current[art]?.[gruppe];
    const begriff = String(eingabe || '').trim();
    if (!liste || !begriff || liste.some((vorhanden) => vorhanden.toLowerCase() === begriff.toLowerCase())) return false;
    speichere(art, gruppe, [...liste, begriff]);
    return true;
  };

  const entferne = (art, gruppe, begriff) => {
    const liste = standRef.current[art]?.[gruppe] || [];
    const index = liste.indexOf(begriff);
    if (index < 0) return;
    geloescht.notifyDeleted({
      id: `${art}:${gruppe}:${begriff}`,
      name: begriff,
      undo: () => {
        const aktuell = standRef.current[art][gruppe];
        const mitBegriff = holeEintragZurueck(aktuell, begriff, index);
        if (mitBegriff !== aktuell) speichere(art, gruppe, mitBegriff);
      },
    });
    speichere(art, gruppe, liste.toSpliced(index, 1));
  };

  return { begriffe, meldung, geloescht, fuegeHinzu, entferne };
}
