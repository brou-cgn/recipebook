import React, { useId } from 'react';

/** Die festen Reiter des Menübands; „Foto“ kommt dazu, solange das Foto gewählt ist. */
export const RIBBON_TABS = [
  { id: 'font', label: 'Schrift' },
  { id: 'page', label: 'Seite' },
  { id: 'content', label: 'Inhalt' },
  { id: 'template', label: 'Vorlage' },
];
export const PHOTO_TAB = { id: 'photo', label: 'Foto' };

/**
 * Menüband des Vorlagen-Editors (Vorhaben Drucklayout, Stufe 4, Entwurf C): eine Reiterzeile wie in Word, darunter
 * die Werkzeuge des gewählten Reiters (children). Pfeiltasten wechseln den Reiter.
 */
export default function Ribbon({ tab, onTab, photoSelected, children }) {
  const id = useId();
  const tabs = photoSelected ? [...RIBBON_TABS, PHOTO_TAB] : RIBBON_TABS;
  const onKeyDown = (e) => {
    const index = tabs.findIndex((t) => t.id === tab);
    let next = null;
    if (e.key === 'ArrowRight') next = tabs[(index + 1) % tabs.length];
    if (e.key === 'ArrowLeft') next = tabs[(index - 1 + tabs.length) % tabs.length];
    if (e.key === 'Home') next = tabs[0];
    if (e.key === 'End') next = tabs[tabs.length - 1];
    if (!next) return;
    e.preventDefault();
    onTab(next.id);
    document.getElementById(`${id}-tab-${next.id}`)?.focus();
  };
  return (
    <div className="tfe-ribbon">
      <div className="tfe-tabs" role="tablist" aria-label="Menüband" onKeyDown={onKeyDown}>
        {tabs.map((t) => (
          <button
            key={t.id}
            id={`${id}-tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={`${id}-panel`}
            tabIndex={tab === t.id ? 0 : -1}
            className={`tfe-tab${t.id === 'photo' ? ' tfe-tab--context' : ''}`}
            onClick={() => onTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div id={`${id}-panel`} className="tfe-panel" role="tabpanel" aria-labelledby={`${id}-tab-${tab}`}>
        {children}
      </div>
    </div>
  );
}

/** Eine Gruppe von Werkzeugen im Menüband mit ihrer Beschriftung darunter, wie in Word. */
export function RibbonGroup({ label, className = '', children }) {
  return (
    <div className={`tfe-group${className ? ` ${className}` : ''}`}>
      <div className="tfe-group-body">{children}</div>
      <span className="tfe-group-label" aria-hidden="true">{label}</span>
    </div>
  );
}

/**
 * Werkzeug-Schalter des Menübands (Fett, A+, Zoom, Ausblenden): Knöpfe in der Höhe des Bands, außerhalb des
 * Button-Systems (buttonPolicy.test.js, Ausnahme für den Vorlagen-Editor). `pressed` macht ihn zum Umschalter.
 */
export function ToolButton({ label, pressed, className = '', children, ...rest }) {
  return (
    <button
      type="button"
      className={`tfe-tb-btn${pressed ? ' tfe-tb-btn--active' : ''}${className ? ` ${className}` : ''}`}
      aria-pressed={pressed === undefined ? undefined : pressed}
      aria-label={label}
      title={label}
      {...rest}
    >
      {children}
    </button>
  );
}
