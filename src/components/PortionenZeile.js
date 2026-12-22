import React from 'react';
import './PortionSelector.css';
import { useLongPress } from '../utils/useLongPress';
import { useSprache, useTexte } from '../contexts/SpracheContext';
import { formatiereZahl } from '../i18n/format';
import rezeptansichtTexte from '../i18n/texte/rezeptansicht';

/**
 * Eine Zeile der Portionsauswahl für die Einkaufsliste: Rezept, Minus, Anzahl, Plus. Minus gedrückt halten setzt auf 0.
 *
 * @param {Object} props
 * @param {string} props.name
 * @param {number} props.anzahl - bei verlinkten Rezepten auch mit Nachkommastellen („1,5 Teile“)
 * @param {(anzahl: number) => void} props.onAendern
 */
export default function PortionenZeile({ name, anzahl, onAendern }) {
  const { sprache } = useSprache();
  const t = useTexte(rezeptansichtTexte);
  const { activeId, triggeredRef, start, end } = useLongPress();
  const druecke = () => start('minus', () => onAendern(0));

  return (
    <div className="portion-selector-item">
      <span className="portion-selector-recipe-name">{name}</span>
      <div className="portion-selector-controls">
        <button
          type="button"
          className={`portion-selector-btn${activeId ? ' longpress-active' : ''}`}
          onClick={() => {
            if (triggeredRef.current) {
              triggeredRef.current = false;
              return;
            }
            onAendern(Math.max(0, anzahl - 1));
          }}
          onMouseDown={druecke}
          onMouseUp={end}
          onMouseLeave={end}
          onTouchStart={druecke}
          onTouchEnd={end}
          onTouchCancel={end}
          aria-label={t('portionenVerringern')}
          disabled={anzahl === 0}
        >
          −
        </button>
        <span className="portion-selector-count">
          {formatiereZahl(anzahl, sprache, { maximumFractionDigits: 2, useGrouping: false })}
        </span>
        <button
          type="button"
          className="portion-selector-btn"
          onClick={() => onAendern(anzahl + 1)}
          aria-label={t('portionenErhoehen')}
        >
          +
        </button>
      </div>
    </div>
  );
}
