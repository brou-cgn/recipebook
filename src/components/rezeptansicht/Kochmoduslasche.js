import React from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import useButtonIcons from '../../hooks/useButtonIcons';
import useCookingModeTabPosition from '../../hooks/useCookingModeTabPosition';
import kochmodusTexte from '../../i18n/texte/kochmodus';
import { isBase64Image } from '../../utils/imageUtils';

/**
 * Lasche am Rand mit „Kochmodus beenden“. Sie lässt sich hoch und runter ziehen; wo sie steht, merkt sich das Gerät je Person.
 *
 * @param {object} props
 * @param {string} [props.userId]
 * @param {function(): void} props.onBeenden
 */
export default function Kochmoduslasche({ userId, onBeenden }) {
  const tKoch = useTexte(kochmodusTexte);
  const { icon } = useButtonIcons();
  const { top, tabRef, handleProps } = useCookingModeTabPosition(userId);
  const symbol = icon('cookingModeExit');

  return (
    <div
      className="cooking-mode-indicator"
      ref={tabRef}
      style={{ top: `${top * 100}%` }}
      role="group"
      aria-label={tKoch('kochmodusVerschieben')}
      tabIndex={0}
      {...handleProps}
    >
      <div className="cooking-mode-content">
        <button
          type="button"
          className="cooking-mode-exit"
          onClick={onBeenden}
          title={tKoch('kochmodusBeenden')}
          aria-label={tKoch('kochmodusBeenden')}
        >
          {isBase64Image(symbol) && <img src={symbol} alt="" className="cooking-mode-exit-img" />}
          {symbol && !isBase64Image(symbol) && <span className="cooking-mode-exit-text">{symbol}</span>}
          {!symbol && (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3" />
              <path d="M16 8l4 4-4 4" />
              <path d="M20 12H9" />
            </svg>
          )}
        </button>
        <span className="cooking-mode-text">{tKoch('kochmodus')}</span>
      </div>
    </div>
  );
}
