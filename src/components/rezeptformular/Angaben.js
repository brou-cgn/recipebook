import React from 'react';
import { useListenwerte, useTexte } from '../../contexts/SpracheContext';
import rezeptformularTexte from '../../i18n/texte/rezeptformular';
import { isCurrentUserAdmin } from '../../utils/userManagement';
import StarIcon from '../icons/StarIcon';

/** Wem das Rezept gehört, nur für Admins */
export function Autor({ werte, setze, allUsers }) {
  const t = useTexte(rezeptformularTexte);
  const waehlbar = allUsers.filter((user) => !user.versteckt);
  const { authorId } = werte;
  return (
    <div className="form-group">
      <label htmlFor="author">{t('autor')}</label>
      <select id="author" value={authorId} onChange={(e) => setze('authorId', e.target.value)}>
        {/* Sonst stünde hier jemand anderes, als das Rezept gehört */}
        {authorId && !waehlbar.some(({ id }) => id === authorId) && <option value={authorId}>{t('autorFremd')}</option>}
        {waehlbar.map(({ id, vorname, nachname, email }) => <option key={id} value={id}>{`${vorname} ${nachname} (${email})`}</option>)}
      </select>
    </div>
  );
}

export function PortionenUndDauer({ werte, setze, portionUnits }) {
  const t = useTexte(rezeptformularTexte);
  const { einheit } = useListenwerte();
  const zahl = (feld) => ({ type: 'number', id: feld, value: werte[feld], onChange: (e) => setze(feld, e.target.value), min: 1, max: 1000 });
  return (
    <div className="form-row">
      <div className="form-group">
        <label htmlFor="portionen">{t('portionen')}</label>
        <div className="portionen-inline">
          <input {...zahl('portionen')} placeholder="4" />
          <select id="portionUnit" value={werte.portionUnitId} onChange={(e) => setze('portionUnitId', e.target.value)}>
            {portionUnits.map((unit) => (
              <option key={unit.id} value={unit.id}>{`${einheit('portionUnits', unit, 1)} / ${einheit('portionUnits', unit, 2)}`}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="form-group">
        <label htmlFor="kochdauer">{t('kochdauer')}</label>
        <input {...zahl('kochdauer')} aria-describedby="kochdauer-hinweis" />
        <p id="kochdauer-hinweis" className="recipe-form-field-hint">{t('kochdauerHinweis')}</p>
      </div>
    </div>
  );
}

export function Schwierigkeit({ werte, setze }) {
  const t = useTexte(rezeptformularTexte);
  return (
    <div className="form-group">
      <label id="schwierigkeit-name">{t('schwierigkeitsgrad')}</label>
      <div className="difficulty-slider" role="group" aria-labelledby="schwierigkeit-name">
        {[1, 2, 3, 4, 5].map((stufe) => {
          const gefuellt = werte.schwierigkeit >= stufe;
          return (
            <button
              key={stufe}
              type="button"
              className={`star ${gefuellt ? 'filled' : 'empty'}`}
              aria-label={t('schwierigkeitStufe', { stufe })}
              aria-pressed={werte.schwierigkeit === stufe}
              onClick={() => setze('schwierigkeit', stufe)}
            >
              <StarIcon filled={gefuellt} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Arbeitsnotiz für Autor und Admins (Tech-Check P39). Steht nur hier, nicht in Rezeptansicht, Kochmodus oder Druck, und wird nicht übersetzt
 * (Entscheidung des Eigentümers, 21.12.2026).
 */
export function Notizen({ werte, setze }) {
  const t = useTexte(rezeptformularTexte);
  return (
    <div className="form-group">
      <label htmlFor="notizen">{t('notizen')}</label>
      <textarea
        id="notizen"
        className="recipe-form-notizen"
        value={werte.notizen}
        onChange={(e) => setze('notizen', e.target.value)}
        placeholder={t('notizenPlatzhalter')}
        rows={4}
        aria-describedby="notizen-hinweis"
      />
      <p id="notizen-hinweis" className="recipe-form-field-hint">{t('notizenHinweis')}</p>
    </div>
  );
}

/** Entwurf, nur für Admins */
export function Entwurf({ werte, setze }) {
  const t = useTexte(rezeptformularTexte);
  if (!isCurrentUserAdmin()) return null;
  return (
    <div className="form-group draft-checkbox-container">
      <span className="draft-label">{t('entwurf')}</span>
      <label className="draft-checkbox-wrapper">
        <input
          type="checkbox"
          checked={werte.isPrivate}
          onChange={(e) => setze('isPrivate', e.target.checked)}
          className="draft-checkbox"
          aria-label={t('alsEntwurf')}
        />
      </label>
    </div>
  );
}
