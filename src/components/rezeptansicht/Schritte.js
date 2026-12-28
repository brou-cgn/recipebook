import React from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import rezeptansichtTexte from '../../i18n/texte/rezeptansicht';
import { istGegliedert, schrittNummern, schrittZeichen } from '../../utils/schrittNummern';
import { isSignatureStep } from '../../utils/signatureStep';

/**
 * Zubereitung mit Nummern. Überschriften und der Signature-Satz (src/utils/signatureStep.js) zählen nicht mit.
 *
 * @param {object} props
 * @param {object} props.recipe
 * @param {Array<string|object>} props.schritte - wie sie zu lesen sind (useRezeptText)
 * @param {object} [props.currentUser]
 */
export default function Schritte({ recipe, schritte, currentUser }) {
  const tAnsicht = useTexte(rezeptansichtTexte);
  // Erkannt wird der Signature-Satz am Original: Die Übersetzung tauscht nur den Text an derselben Stelle, und ein unmarkierter Satz aus der
  // Zeit vor isAuthorSignature ist nur am Originaltext zu erkennen, und nur bei eigenen Rezepten, denn nur deren Satz ist hier bekannt
  const eigenerSatz = currentUser?.id && currentUser.id === recipe.authorId ? currentUser.signatureSatz : '';
  const istSignatur = (index) => isSignatureStep(recipe.steps?.[index], eigenerSatz);
  const nummern = schrittNummern(schritte, (_, index) => istSignatur(index));

  return (
    <section className="recipe-section recipe-section--steps">
      <h2>{tAnsicht('zubereitungsschritte')}</h2>
      <ol className={`steps-list${istGegliedert(nummern) ? ' steps-list--gegliedert' : ''}`}>
        {schritte?.map((schritt, index) => {
          const item = typeof schritt === 'string' ? { type: 'step', text: schritt } : schritt;
          if (item.type === 'heading') return <li key={index} className="step-heading">{item.text}</li>;
          if (istSignatur(index)) return <li key={index} className="step-signature">{item.text}</li>;
          return <li key={index} {...schrittZeichen(nummern[index])}>{item.text}</li>;
        }) || <li>{tAnsicht('keineSchritte')}</li>}
      </ol>
    </section>
  );
}
