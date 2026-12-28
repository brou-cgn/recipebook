import React, { useState } from 'react';
import './AtelierTasteIntroOverlay.css';
import useDialog from '../hooks/useDialog';
import { useTexte } from '../contexts/SpracheContext';
import Button from './Button';
import atelierTexte from '../i18n/texte/atelier';

function AtelierTasteIntroOverlay({ onContinue }) {
  const dialogRef = useDialog();
  const [phase, setPhase] = useState('taste'); // 'taste' | 'bite'
  // Texte des Ateliers (Mehrsprachigkeit PR 6n)
  const t = useTexte(atelierTexte);

  return (
    <div ref={dialogRef} className="atelier-taste-intro-overlay" role="dialog" aria-modal="true" aria-label={t('nachDemKochenName')} tabIndex={-1}>
      <div className="atelier-taste-intro-overlay__scrim" data-testid="atelier-taste-intro-scrim" />

      {phase === 'taste' ? (
        <div className="atelier-taste-intro-card" data-testid="atelier-taste-intro-card-taste">
          <p className="atelier-taste-intro-card__tag">{t('letsTaste')}</p>
          <h2 className="atelier-taste-intro-card__title">{t('tageRezepte')}</h2>
          <p
            className="atelier-taste-intro-card__body atelier-taste-intro-card__body--tappable"
            onClick={() => setPhase('bite')}
          >
            {t('wenigerIstMehr')}
          </p>
        </div>
      ) : (
        <div className="atelier-taste-intro-card" data-testid="atelier-taste-intro-card-bite">
          <p className="atelier-taste-intro-card__tag">{t('finalBite')}</p>
          <h2 className="atelier-taste-intro-card__title">{t('deinUrteil')}</h2>
          <p className="atelier-taste-intro-card__body">
            {t('bewertungText')}
          </p>
        </div>
      )}

      <Button variant="primary" fullWidth className="atelier-taste-intro-overlay__btn" onClick={onContinue}>
        {t('weiterNachDemKochen')}
      </Button>
    </div>
  );
}

export default AtelierTasteIntroOverlay;
