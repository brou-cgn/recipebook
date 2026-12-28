import { useEffect, useMemo, useState } from 'react';
import useGemerktePortionen from '../../hooks/useGemerktePortionen';
import { verlinktSchluessel } from '../../utils/einkaufPortionen';
import { rezeptPortionen, verlinkteRezepte } from '../../utils/einkaufVerweise';

/**
 * Einkaufsliste eines Rezepts (Vorhaben docs/vorhaben/vorrat.md): Verlinkt es andere, fragt sie zuerst nach deren Portionen. Die Dialoge
 * zeichnet EinkaufsDialoge.js.
 *
 * @param {object} props
 * @param {object} props.stand - aus useRezeptStand
 * @param {object} props.portionen - aus usePortionen
 * @param {object[]} props.allRecipes
 * @param {string|null|undefined} props.person - wer sich Haken und Portionen merkt; ohne (Gast, geteilte Ansicht) niemand
 */
export default function useEinkauf({ stand: { recipe, setFaktor, portionenGewaehlt }, portionen, allRecipes, person }) {
  const listeId = `rezept_${recipe.id}`;
  const holeGemerktePortionen = useGemerktePortionen({ uid: person, listeId });
  const verlinkte = useMemo(() => verlinkteRezepte([recipe], allRecipes), [recipe, allRecipes]);
  const [fenster, setFenster] = useState(null);
  // Portionen der verlinkten Rezepte: Rezept-ID → Anzahl
  const [ausgewaehlt, setAusgewaehlt] = useState({});
  const [wieZuletzt, setWieZuletzt] = useState(false);

  // Holt die Kochsitzung ein anderes Rezept nach vorn, gehört das offene Fenster nicht mehr dazu
  useEffect(() => setFenster(null), [recipe.id]);

  const portionenVon = (verlinktes) => ausgewaehlt[verlinktes.id] ?? rezeptPortionen(verlinktes);
  const alle = (anzahl, anzahlVon) => ({
    [recipe.id]: anzahl,
    ...Object.fromEntries(verlinkte.map((verlinktes) => [verlinktSchluessel(verlinktes.id), anzahlVon(verlinktes)])),
  });

  return {
    listeId,
    verlinkte,
    /** 'portionen' (der verlinkten Rezepte), 'liste' oder null */
    fenster,
    portionenVon,
    waehlePortionen: (recipeId, anzahl) => setAusgewaehlt((bisher) => ({ ...bisher, [recipeId]: anzahl })),
    /** Für ShoppingListModal: Portionen ohne und mit eigener Auswahl */
    gemerkt: { vorgabe: alle(portionen.grundmenge, rezeptPortionen), gewaehlt: alle(portionen.anzahl, portionenVon) },
    /** Sind die Portionen der angefangenen Liste übernommen und stehen jetzt auch im Rezept? */
    wieZuletzt,
    zeigeListe: () => setFenster('liste'),
    schliesse: () => setFenster(null),

    oeffne: () => {
      const eigene = portionenGewaehlt.current || portionen.anzahl !== portionen.grundmenge ? { [recipe.id]: portionen.anzahl } : null;
      holeGemerktePortionen(alle(portionen.grundmenge, rezeptPortionen), eigene, (gemerkt) => {
        setWieZuletzt(Boolean(gemerkt) && gemerkt[recipe.id] !== portionen.anzahl);
        if (gemerkt) setFaktor(gemerkt[recipe.id] / portionen.grundmenge);
        setAusgewaehlt(gemerkt ? Object.fromEntries(verlinkte.map(({ id }) => [id, gemerkt[verlinktSchluessel(id)]])) : {});
        setFenster(verlinkte.length > 0 ? 'portionen' : 'liste');
      });
    },
  };
}
