import React from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import useButtonIcons from '../../hooks/useButtonIcons';
import rezeptansichtTexte from '../../i18n/texte/rezeptansicht';
import { normalizeNutritionEmptyIcon } from '../../utils/nutritionIconUtils';
import { isCurrentUserAdmin } from '../../utils/userManagement';
import KnopfSymbol from '../icons/KnopfSymbol';
import StarIcon from '../icons/StarIcon';

const STUFEN = [1, 2, 3, 4, 5];

/** Nährwerte je Portion. Ein Tipp öffnet sie, ohne Werte berechnet er sie. */
function NaehrwertKnopf({ recipe: { naehrwerte, portionen }, vorhanden, veraltet, onClick }) {
  const tAnsicht = useTexte(rezeptansichtTexte);
  const { icon, geladen } = useButtonIcons();
  const rechnet = Boolean(naehrwerte?.calcPending);
  const symbol = () => {
    if (veraltet) return { icon: icon('nutritionRecalc'), alt: tAnsicht('naehrwerteNachkalkulieren') };
    if (vorhanden) return { icon: icon('nutritionFilled'), alt: tAnsicht('naehrwerte') };
    return { icon: normalizeNutritionEmptyIcon(icon('nutritionEmpty')), alt: tAnsicht('naehrwerteHinzufuegen') };
  };
  const vorhandeneAnzeigen = veraltet ? tAnsicht('naehrwerteNachkalkulieren') : tAnsicht('naehrwerteAnzeigen');
  const beschriftung = vorhanden ? vorhandeneAnzeigen : tAnsicht('naehrwerteBerechnen');

  return (
    <button
      type="button"
      className="nutrition-metadata-btn"
      style={{ visibility: geladen ? 'visible' : 'hidden' }}
      onClick={onClick}
      disabled={rechnet}
      title={beschriftung}
      aria-label={beschriftung}
    >
      <span className="nutrition-icon">
        <KnopfSymbol {...symbol()} />
      </span>
      {naehrwerte?.kalorien != null && (
        <span className="nutrition-kcal-badge">
          {tAnsicht('kcal', { anzahl: Math.round(naehrwerte.kalorien / (portionen || 4)) })}
        </span>
      )}
      <span className="nutrition-label">
        {rechnet && tAnsicht('naehrwerteBerechnenLaeuft')}
        {!rechnet && !vorhanden && tAnsicht('naehrwerteBerechnen')}
      </span>
    </button>
  );
}

/**
 * Zeile mit Zeit, Schwierigkeit, Index, Entwurf, Nährwerten und Quelle.
 *
 * @param {object} props
 * @param {object} props.recipe
 * @param {object|null} props.index - aus calculateRecipeSortIndexBreakdown, null für alle, die ihn nicht sehen dürfen
 * @param {object|null} props.naehrwerte - aus useNaehrwerte; in der geteilten Ansicht ohne
 * @param {function(): void} props.onIndex
 * @param {function(): void} props.onEntwurf
 */
export default function Angaben({ recipe, index, naehrwerte, onIndex, onEntwurf }) {
  const tAnsicht = useTexte(rezeptansichtTexte);
  const { icon, geladen } = useButtonIcons();
  // Nach einem fertigen Import steht die Adresse in sourceUrl. Läuft er noch oder ist er gescheitert, hat sie nur der Schnappschuss, mit
  // dem er neu starten kann
  const quelle = recipe.sourceUrl || recipe.importSource?.url;

  return (
    <div className="recipe-metadata">
      {Boolean(recipe.kochdauer) && (
        <div className="metadata-item">
          <span className="metadata-label metadata-label--hidden">{tAnsicht('zeit')}</span>
          <span className="metadata-value">{tAnsicht('minuten', { anzahl: recipe.kochdauer })}</span>
        </div>
      )}
      {Boolean(recipe.schwierigkeit) && (
        <div className="metadata-item">
          <span className="metadata-label metadata-label--hidden">{tAnsicht('schwierigkeit')}</span>
          <span className="metadata-value difficulty-stars">
            {STUFEN.map((stufe) => (
              <span key={stufe} className={`star ${recipe.schwierigkeit >= stufe ? 'filled' : 'empty'}`}>
                <StarIcon filled={recipe.schwierigkeit >= stufe} />
              </span>
            ))}
          </span>
        </div>
      )}
      {index && (
        <div className="metadata-item">
          <span className="metadata-label">{tAnsicht('index')}</span>
          <button
            type="button"
            className="metadata-value metadata-index-button"
            onClick={onIndex}
            aria-label={tAnsicht('indexDetails')}
          >
            {Math.round(index.totalIndex)}
          </button>
        </div>
      )}
      {recipe.isPrivate && isCurrentUserAdmin() && (
        <div className="metadata-item draft-checkbox-container">
          <span className="metadata-label">{tAnsicht('entwurf')}</span>
          <label className="draft-checkbox-wrapper">
            <input
              type="checkbox"
              checked={recipe.isPrivate}
              onChange={onEntwurf}
              className="draft-checkbox"
              aria-label={tAnsicht('alsEntwurf')}
            />
          </label>
        </div>
      )}
      {naehrwerte && (
        <div className="metadata-item">
          <NaehrwertKnopf recipe={recipe} vorhanden={naehrwerte.vorhanden} veraltet={naehrwerte.veraltet} onClick={naehrwerte.tippe} />
        </div>
      )}
      {quelle && (
        <div className="metadata-item">
          <a
            className="source-url-metadata-btn"
            style={{ visibility: geladen ? 'visible' : 'hidden' }}
            href={quelle}
            target="_blank"
            rel="noopener noreferrer"
            title={tAnsicht('quelleOeffnen')}
            aria-label={tAnsicht('quelleOeffnen')}
          >
            <span className="source-url-icon">
              <KnopfSymbol icon={icon('recipeSourceLink')} />
            </span>
            <span className="source-url-text">{tAnsicht('quelle')}</span>
          </a>
        </div>
      )}
    </div>
  );
}
