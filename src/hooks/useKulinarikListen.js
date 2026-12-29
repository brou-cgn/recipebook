import { useCallback, useEffect, useRef, useState } from 'react';
import { getCustomLists, saveCustomLists } from '../utils/customLists';
import { uebernimmListenAenderungen } from '../utils/listenAenderungen';

/**
 * Kulinarik-Typen und ihre Gruppen im Küchenbetrieb. Jede Änderung ist sofort gespeichert, in den Einstellungen erst mit
 * „Einstellungen speichern“. Die Regeln der Listen stehen in utils/cuisineListOps.
 *
 * Eine Änderung ist gleich zu sehen und wird gespeichert, sobald die vorigen gespeichert sind. Scheitert sie, verschwindet
 * nur sie wieder.
 *
 * @returns {{
 *   stand: {types: string[], groups: Object[]}|null,
 *   aendere: (aenderung: (stand: Object) => Object|null, ueberall?: Array<{von: string, nach: string|null}>) => Promise<void>,
 * }} `stand` ist null, bis die Listen geladen sind; `aendere` wartet darauf. `aenderung` macht aus dem Stand den neuen
 *   (null: es bleibt, wie es ist), `ueberall` nennt die umbenannten und gelöschten Typen darin (utils/listenAenderungen).
 *   Ein Fehler geht an den Aufrufer.
 */
export default function useKulinarikListen() {
  const [stand, setStand] = useState(null);
  const gespeichert = useRef(null);
  const offen = useRef([]);
  const letzterSchritt = useRef(null);

  const zeige = useCallback(() => {
    if (!gespeichert.current) return;
    setStand(offen.current.reduce((bisher, aenderung) => aenderung(bisher) ?? bisher, gespeichert.current));
  }, []);

  /** Lädt die Listen beim ersten Aufruf und wartet danach auf den letzten Schritt. */
  const bereit = useCallback(() => {
    letzterSchritt.current ??= getCustomLists({ frisch: true }).then((listen) => {
      gespeichert.current = { types: listen.cuisineTypes || [], groups: listen.cuisineGroups || [] };
      zeige();
    });
    return letzterSchritt.current;
  }, [zeige]);

  useEffect(() => {
    bereit();
  }, [bereit]);

  const speichere = async (aenderung, ueberall) => {
    const neu = aenderung(gespeichert.current);
    if (!neu) return;
    await uebernimmListenAenderungen('cuisineTypes', ueberall);
    await saveCustomLists({ cuisineTypes: neu.types, cuisineGroups: neu.groups });
    gespeichert.current = neu;
  };

  const aendere = (aenderung, ueberall = []) => {
    offen.current = [...offen.current, aenderung];
    zeige();
    const schritt = bereit().then(() => speichere(aenderung, ueberall)).finally(() => {
      offen.current = offen.current.filter((andere) => andere !== aenderung);
      zeige();
    });
    letzterSchritt.current = schritt.catch(() => {});
    return schritt;
  };

  return { stand, aendere };
}
