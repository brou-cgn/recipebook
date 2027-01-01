import React, { useState, useEffect } from 'react';
import './RecipeRating.css';
import { getUserRating } from '../utils/recipeRatings';
import useButtonIcons from '../hooks/useButtonIcons';
import { isBase64Image } from '../utils/bildArt';
import { useSprache, useTexte } from '../contexts/SpracheContext';
import { formatiereZahl } from '../i18n/format';
import bewertungTexte from '../i18n/texte/bewertung';

/**
 * Durchschnitt mit einer Nachkommastelle in der geltenden Sprache (4,8 / 4.8).
 */
const formatRatingAvg = (avg, sprache) =>
  formatiereZahl(avg, sprache, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/**
 * Bewertung eines Rezepts: Herz, Durchschnitt und Anzahl. Das Herz ist gefüllt, wenn man selbst bewertet hat. Auf den
 * Karten nur Anzeige, in der Rezeptansicht mit `onOpenModal` der Knopf zum Bewerten (RatingModal).
 *
 * @param {Object}   props
 * @param {string}   props.recipeId
 * @param {number}   [props.ratingAvg]   - vom Rezept, dort gerechnet von functions/recipeRatingAggregation.js
 * @param {number}   [props.ratingCount]
 * @param {Object}   [props.currentUser] - fehlt bei Gästen ohne Anmeldung
 * @param {Function} [props.onOpenModal]
 */
function RecipeRating({ recipeId, ratingAvg, ratingCount, currentUser, onOpenModal }) {
  const t = useTexte(bewertungTexte);
  const { sprache } = useSprache();
  const avg = ratingAvg || 0;
  const count = ratingCount || 0;
  const [userRating, setUserRating] = useState(null);
  const { icon } = useButtonIcons();
  const heartEmptyIcon = icon('ratingHeartEmpty');
  const heartFilledIcon = icon('ratingHeartFilled');

  useEffect(() => {
    let aktuell = true;
    getUserRating(recipeId, currentUser, { avg, count }).then((wert) => {
      if (aktuell) setUserRating(wert);
    });
    return () => { aktuell = false; };
  }, [recipeId, currentUser, avg, count]);

  const renderHeartIcon = (filled) => {
    const icon = filled ? heartFilledIcon : heartEmptyIcon;
    if (isBase64Image(icon)) {
      return <img src={icon} alt={filled ? t('herzGefuellt') : t('herzLeer')} className="rating-heart-img" />;
    }
    return icon;
  };

  if (onOpenModal) {
    return (
      <button
        className="recipe-rating-detail-summary"
        onClick={onOpenModal}
        title={t('bewerten')}
        data-einfuehrung="rezept-bewerten"
        aria-label={count > 0 ? t('zusammenfassung', { schnitt: formatRatingAvg(avg, sprache), anzahl: count }) : t('jetztBewerten')}
      >
        <span className={`rating-heart-icon ${userRating !== null ? 'filled' : 'empty'}`}>{renderHeartIcon(userRating !== null)}</span>
        {count > 0 && (
          <span className="rating-detail-summary-text">{formatRatingAvg(avg, sprache)} ({count})</span>
        )}
      </button>
    );
  }
  const cardTitle = userRating !== null
    ? t('deineBewertung', { anzahl: userRating })
    : count > 0
      ? t('durchschnitt', { schnitt: formatRatingAvg(avg, sprache), anzahl: count })
      : t('nochKeine');
  return (
    <div className="recipe-rating-compact" title={cardTitle} aria-label={cardTitle}>
      <span className={`rating-heart-icon ${userRating !== null ? 'filled' : 'empty'}`} aria-hidden="true">
        {renderHeartIcon(userRating !== null)}
      </span>
      {count > 0 && <span className="rating-text">{formatRatingAvg(avg, sprache)} ({count})</span>}
    </div>
  );
}

export default RecipeRating;
