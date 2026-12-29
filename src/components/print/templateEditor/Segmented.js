import React from 'react';

/**
 * Reihe sich ausschließender Schalter (Radiogruppe) im Menüband des Vorlagen-Editors: Hoch/Quer, Klein/Mittel/Groß …
 * Die sichtbare Beschriftung steht unter der Gruppe (RibbonGroup); `label` ist der Name für Screenreader.
 */
export default function Segmented({ label, options, value, onChange, disabled = false }) {
  return (
    <div className="tfe-segmented" role="radiogroup" aria-label={label}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          role="radio"
          aria-checked={value === opt.value}
          className={`tfe-seg-btn${value === opt.value ? ' tfe-seg-btn--active' : ''}`}
          disabled={disabled}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
