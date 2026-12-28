import { useMemo } from 'react';
import { useOptionalNutritionReference } from '../../contexts/NutritionReferenceContext';
import useSortIndex from '../../hooks/useSortIndex';
import { kategorienAus, kategorienVon } from '../../utils/atelierKategorien';
import { isRecipeAvailableForStack } from '../../utils/recipeSwipeFlags';
import { kandidatenWert, sortiereStapel } from './stapelReihenfolge';

const KEINE_ZEILEN = [];

/**
 * Was im Stapel liegt und wann er zu Ende ist.
 *
 * Zu Ende ist er ohne Karten und, sobald der Kandidaten-Wert der Liste den Grenzwert aus den Einstellungen erreicht. Erreicht ihn erst
 * ein eigener Swipe, liegt die nächste Karte schon da: Über die stimmt man noch ab.
 *
 * @param {object} optionen
 * @param {Array<object>} optionen.rezepte - alle Rezepte der Liste
 * @param {string[]} optionen.kategorien - gewählte Speisekategorien, leer: alle
 * @param {object} optionen.swipes - aus useSwipes
 * @param {object|null} optionen.vorgaben - aus useAtelierVorgaben
 * @returns {{ karten: Array<object>, waehlbareKategorien: string[], amZiel: boolean, zuEnde: boolean, nurNochEine: boolean }}
 */
export default function useStapel({ rezepte, kategorien, swipes, vorgaben, userId, cookDatesMap, seasonMatrixEntries }) {
  const { mitglieder, eigene, stimmen, eintraege, wischAmZiel } = swipes;
  const nutritionReferenceRows = useOptionalNutritionReference()?.rows ?? KEINE_ZEILEN;
  const { sortIndex } = useSortIndex(userId, { cookDatesMap, seasonMatrixEntries, nutritionReferenceRows });
  const liste = useMemo(
    () => ({ mitglieder, stimmen, eintraege, schwellen: vorgaben?.schwellen }),
    [mitglieder, stimmen, eintraege, vorgaben]
  );

  const offene = useMemo(() => rezepte.filter(({ id }) => isRecipeAvailableForStack(eigene[id])), [rezepte, eigene]);
  const karten = useMemo(() => {
    const passende = kategorien.length === 0
      ? offene
      : offene.filter((recipe) => kategorienVon(recipe).some((kategorie) => kategorien.includes(kategorie)));
    return sortiereStapel(passende, liste, sortIndex);
  }, [offene, kategorien, liste, sortIndex]);
  // Nur Kategorien, zu denen noch Karten da sind
  const waehlbareKategorien = useMemo(() => kategorienAus(offene), [offene]);
  const amZiel = useMemo(
    () => vorgaben !== null && kandidatenWert(rezepte, liste, userId) >= vorgaben.grenze,
    [vorgaben, rezepte, liste, userId]
  );

  const letzteLiegtNochDa = amZiel && wischAmZiel === false;
  return {
    karten,
    waehlbareKategorien,
    amZiel,
    zuEnde: karten.length === 0 || (amZiel && !letzteLiegtNochDa),
    nurNochEine: letzteLiegtNochDa,
  };
}
