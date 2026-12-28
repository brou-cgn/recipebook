import { useCallback, useEffect, useRef, useState } from 'react';
import { getCustomLists, saveCustomLists } from '../utils/customLists';

/**
 * Kulinarik-Typen und ihre Gruppen im Küchenbetrieb. Jede Änderung ist sofort gespeichert, in den Einstellungen erst mit
 * „Einstellungen speichern“. Die Regeln der Listen stehen in utils/cuisineListOps.
 *
 * @returns {{
 *   stand: {types: string[], groups: Object[]}|null,
 *   holeStand: () => Promise<{types: string[], groups: Object[]}>,
 *   speichere: (neu: Object) => Promise<void>,
 * }} `stand` ist null, bis die Listen geladen sind. `holeStand` wartet darauf und liefert den Stand von jetzt, auch in
 *   einem „Rückgängig“ Sekunden später. Scheitert `speichere`, gilt wieder der alte Stand, und der Fehler geht an den
 *   Aufrufer.
 */
export default function useKulinarikListen() {
  const [stand, setStand] = useState(null);
  const standRef = useRef(null);
  const laedtRef = useRef(null);

  const setze = useCallback((neu) => {
    standRef.current = neu;
    setStand(neu);
  }, []);

  const holeStand = useCallback(async () => {
    laedtRef.current ??= getCustomLists().then((listen) => (
      setze({ types: listen.cuisineTypes || [], groups: listen.cuisineGroups || [] })
    ));
    await laedtRef.current;
    return standRef.current;
  }, [setze]);

  useEffect(() => {
    holeStand();
  }, [holeStand]);

  const speichere = async (neu) => {
    const alt = standRef.current;
    setze(neu);
    try {
      await saveCustomLists({ cuisineTypes: neu.types, cuisineGroups: neu.groups });
    } catch (error) {
      if (standRef.current === neu) setze(alt);
      throw error;
    }
  };

  return { stand, holeStand, speichere };
}
