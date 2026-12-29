import { useRef, useState } from 'react';
import { useSprache } from '../../contexts/SpracheContext';
import { applyRecipeVersionChanges } from '../../utils/aiOcrService';
import { buildVersionRequest, mergeVersionChanges } from '../../utils/versionChanges';
import { alsZeilen, ganzeZahl } from './formularWerte';

/**
 * Bearbeiten mit KI (nur auf dem Handy): Solange am Rezept nichts geändert ist, öffnet der runde Speichern-Knopf „Änderungen beschreiben“
 * (RecipeVersionDescribe.js). Was die KI daraus macht, steht danach zur Kontrolle im Formular.
 *
 * @param {object} props
 * @param {boolean} props.moeglich - erlaubt, und noch ist nichts geändert
 * @param {object} props.werte
 * @param {function(string, *): void} props.setze
 */
export default function useKiBearbeitung({ moeglich, werte, setze }) {
  const { sprache } = useSprache();
  const [offen, setOffen] = useState(false);
  const [beschrieben, setBeschrieben] = useState(false);
  const [zusammenfassung, setZusammenfassung] = useState('');
  const weiter = useRef(null);

  let zustand = moeglich ? 'edit' : 'save';
  if (offen) zustand = beschrieben ? 'text' : 'describing';

  return {
    offen,
    /** Was der runde Knopf gerade tut: 'save' | 'edit' | 'describing' (offen, noch ohne Text) | 'text' */
    zustand,
    /** Was die KI geändert hat, zum Prüfen vor dem Speichern */
    zusammenfassung,
    /** „Weiter“ im offenen Dialog */
    weiter,
    oeffne: () => setOffen(true),
    schliesse: () => setOffen(false),
    setBeschrieben,

    /** Wirft bei einem Fehler, der Dialog zeigt ihn */
    arbeiteEin: async (beschreibung) => {
      const bisher = {
        title: werte.title,
        portionen: ganzeZahl(werte.portionen) ?? null,
        kochdauer: ganzeZahl(werte.kochdauer) ?? null,
        ingredients: werte.ingredients,
        steps: werte.steps,
      };
      // Die Zusammenfassung kommt in der geltenden Sprache, das Rezept bleibt deutsch
      const antwort = await applyRecipeVersionChanges(buildVersionRequest(bisher), beschreibung, sprache);
      const neu = mergeVersionChanges(bisher, antwort);
      setze('title', neu.title);
      ['portionen', 'kochdauer'].filter((feld) => neu[feld] !== bisher[feld]).forEach((feld) => setze(feld, neu[feld]));
      setze('ingredients', alsZeilen(neu.ingredients, 'ingredient'));
      setze('steps', alsZeilen(neu.steps, 'step'));
      setZusammenfassung(antwort.summary || '');
      setOffen(false);
      // eslint-disable-next-line no-restricted-syntax -- dieselbe Ansicht: Oben steht, was sich geändert hat
      window.scrollTo(0, 0);
    },
  };
}
