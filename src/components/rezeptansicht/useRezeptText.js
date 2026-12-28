import { useEffect, useState } from 'react';
import { useRezeptTitel } from '../../contexts/SpracheContext';
import useRezeptInhalt from '../../hooks/useRezeptInhalt';

/**
 * Titel, Zutaten und Schritte, wie sie zu lesen sind: übersetzt, wenn es eine Übersetzung gibt, auf Wunsch im Original (Mehrsprachigkeit
 * PR 3 und 4). Nur zur Anzeige: Portionen, Timer, Nährwerte, Einkaufsliste und das Formular arbeiten mit dem Original am Rezept.
 *
 * @param {object} recipe
 */
export default function useRezeptText(recipe) {
  const zeigeTitel = useRezeptTitel();
  const uebersetzung = useRezeptInhalt(recipe);
  const [original, setOriginal] = useState(false);
  useEffect(() => {
    setOriginal(false);
  }, [recipe.id]);

  const originalTitel = recipe.title || '';
  const uebersetzterTitel = zeigeTitel(recipe);
  const titel = original ? originalTitel : uebersetzterTitel;
  const inhalt = original ? null : uebersetzung;
  return {
    titel,
    titelUebersetzt: titel !== originalTitel,
    zutaten: inhalt ? inhalt.zutaten : recipe.ingredients,
    schritte: inhalt ? inhalt.schritte : recipe.steps,
    uebersetzbar: Boolean(uebersetzung) || uebersetzterTitel !== originalTitel,
    original,
    schalteOriginal: () => setOriginal((wert) => !wert),
  };
}
