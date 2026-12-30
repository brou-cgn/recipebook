import { useState } from 'react';
import { useSprache, useTexte } from '../../contexts/SpracheContext';
import { STANDARD_SPRACHE } from '../../i18n/sprachen';
import { erkannterText } from '../../i18n/texte';
import rezeptformularTexte, { KI_MELDUNGEN } from '../../i18n/texte/rezeptformular';
import { rephraseRecipeSteps } from '../../utils/aiOcrService';
import { zeigeHinweis } from '../../utils/hinweis';
import { hatText } from './formularWerte';

/** Zwischenüberschriften bleiben, wie sie sind, und der Signature-Satz auch: Das sind die eigenen Worte des Autors (utils/signatureStep.js) */
const umformulierbar = (schritt) => schritt.type === 'step' && hatText(schritt) && !schritt.isAuthorSignature;

/**
 * Schritte von der KI umformulieren lassen. Die Antwort braucht einige Sekunden; was in der Zeit geändert, gelöscht oder ergänzt wird, bleibt.
 * @param {Array<object>} schritte
 * @param {function(function(Array): Array): void} aendere
 */
export default function useUmformulieren(schritte, aendere) {
  const t = useTexte(rezeptformularTexte);
  const { sprache } = useSprache();
  const [laeuft, setLaeuft] = useState(false);
  const gemeint = schritte.filter(umformulierbar);

  const meldungZu = ({ code, message }) => {
    const grund = code?.replace(/^functions\//, '');
    if (grund === 'unauthenticated') return t('anmeldenUmformulieren');
    // Die Meldung des Servers nennt das Limit, aber nur auf Deutsch
    if (grund === 'resource-exhausted') return sprache === STANDARD_SPRACHE && message ? message : t('limitUmformulieren');
    return t('fehlerUmformulieren', { fehler: erkannterText(rezeptformularTexte, message, KI_MELDUNGEN, t) });
  };

  return {
    moeglich: gemeint.length > 0,
    laeuft,
    formuliereUm: async () => {
      setLaeuft(true);
      try {
        const texte = await rephraseRecipeSteps(gemeint.map((schritt) => schritt.text));
        if (texte?.length !== gemeint.length) throw new Error(t('kiAnzahlFalsch'));
        const neu = new Map(gemeint.map((schritt, i) => [schritt, { ...schritt, text: texte[i] }]));
        aendere((jetzt) => jetzt.map((schritt) => neu.get(schritt) ?? schritt));
      } catch (error) {
        zeigeHinweis(meldungZu(error), { art: 'fehler' });
      } finally {
        setLaeuft(false);
      }
    },
  };
}
