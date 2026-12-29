import React from 'react';
import { useRecipeImportQueue } from '../../contexts/RecipeImportQueueContext';
import { useRezeptTitel, useTexte } from '../../contexts/SpracheContext';
import rezeptformularTexte from '../../i18n/texte/rezeptformular';

/**
 * Über dem Formular: woraus die neue Version entsteht, was die KI geändert hat und welche Importe auf Prüfung warten.
 *
 * @param {object} props
 * @param {object} [props.recipe]
 * @param {boolean} props.neueVersion
 * @param {string} props.eingearbeitet - Zusammenfassung der KI, '' für keine
 * @param {function(object): void} [props.onSelectTempRecipe] - öffnet einen wartenden Import
 */
export default function Hinweise({ recipe, neueVersion, eingearbeitet, onSelectTempRecipe }) {
  const t = useTexte(rezeptformularTexte);
  const zeigeTitel = useRezeptTitel();
  const { reviewRecipes } = useRecipeImportQueue();

  return (
    <>
      {(neueVersion || eingearbeitet) && (
        <div className="version-info-banner">
          <div className="version-info-text">
            {neueVersion && <p>{t('neueVersionVon', { titel: zeigeTitel(recipe) })}</p>}
            {eingearbeitet && <p className="version-change-summary">{t('eingearbeitet', { zusammenfassung: eingearbeitet })}</p>}
          </div>
        </div>
      )}
      {recipe?.isTemp && (
        <div className="version-info-banner temp-import-banner">
          <div className="version-info-text">
            <p>{t('automatischImportiert')}</p>
            {reviewRecipes.length > 1 && <p>{t('weitereImporte', { anzahl: reviewRecipes.length - 1 })}</p>}
          </div>
        </div>
      )}
      {!recipe && reviewRecipes.length > 0 && (
        <div className="pending-imports-section">
          <p className="pending-imports-title">{t('wartendeImporte', { anzahl: reviewRecipes.length })}</p>
          <ul className="pending-imports-list">
            {reviewRecipes.map((rezept) => (
              <li key={rezept.id}>
                <button type="button" className="pending-import-item" onClick={() => onSelectTempRecipe?.(rezept)}>
                  <span className="pending-import-item-title">{rezept.title || t('unbenanntesRezept')}</span>
                  <span className="pending-import-item-arrow">›</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
