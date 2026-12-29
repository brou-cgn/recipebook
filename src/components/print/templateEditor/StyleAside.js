import React from 'react';
import Button from '../../Button';
import { fontShortName, textStyleCss } from '../../../utils/print/printLayout';
import { FLOW_ELEMENTS, FLOW_TEXT_STYLES, isElementShown } from '../../../utils/print/printTemplates';
import { normalizeFlowOrder } from '../../../utils/print/printOrder';

/** Beispielzeile je Formatvorlage */
const SAMPLE = { title: 'Apfelkuchen', heading: 'Zutaten', text: '300 g Mehl', info: '60 Min. · 12 Portionen' };
const ALIGN_WORDS = { left: 'linksbündig', center: 'zentriert', right: 'rechtsbündig' };
const label = (id) => FLOW_ELEMENTS.find((e) => e.id === id)?.label;

/** Eine Formatvorlage in Worten: „fett · 120 % · Arial · zentriert“ */
export function describeTextStyle(s) {
  const parts = [s.fontBold ? 'fett' : 'normal'];
  if (s.fontItalic) parts.push('kursiv');
  if (s.fontUnderline) parts.push('unterstrichen');
  if (s.fontSizeScale !== 1) parts.push(`${Math.round(s.fontSizeScale * 100)} %`);
  if (s.fontColor) parts.push('farbig');
  if (s.fontFamily) parts.push(fontShortName(s.fontFamily));
  parts.push(ALIGN_WORDS[s.align]);
  return parts.join(' · ');
}

/** Die Beispielzeile der Überschrift trägt den Stil der Überschriften des Formats (Linie, Farbbalken, schlicht) */
const headingLook = (style, s) => {
  if (style.headingStyle === 'bar') return { borderLeft: `4px solid ${style.accent}`, paddingLeft: 6 };
  if (style.headingStyle === 'plain') return s.fontColor ? {} : { color: style.accent };
  return { borderBottom: `1px solid ${style.accent}` };
};

/**
 * Seitenleiste des Vorlagen-Editors (Stufe 5): eine Karte je Formatvorlage (Titel, Überschrift, Text, Infos) mit der
 * Beispielzeile in ihrer Formatierung und der Formatierung in Worten; antippen wählt die Vorlage, das Menüband
 * formatiert sie. Darunter die ausgeblendeten Elemente mit „Einblenden“.
 */
export default function StyleAside({ style, styles, order, activeStyle, onSelectStyle, onShow }) {
  const hidden = normalizeFlowOrder(order).filter((id) => !isElementShown(style, id));
  return (
    <aside className="tfe-aside" aria-label="Formatvorlagen">
      <div className="tfe-aside-head">
        <h3 className="tfe-aside-title">Formatvorlagen</h3>
        <p className="tfe-aside-sub">Einmal einstellen, wirkt an allen Stellen</p>
      </div>
      <ul className="tfe-cards">
        {FLOW_TEXT_STYLES.map(({ id, label: name }) => {
          const s = styles[id];
          const { fontSize: _size, ...css } = textStyleCss(s);
          const sample = { fontFamily: s.fontFamily || style.fontFamily, '--tfe-sample-scale': String(s.fontSizeScale), ...css, ...(id === 'heading' ? headingLook(style, s) : {}) };
          return (
            <li key={id}>
              <button
                type="button"
                className={`tfe-card tfe-card--${id}${activeStyle === id ? ' tfe-card--active' : ''}`}
                aria-pressed={activeStyle === id}
                onClick={() => onSelectStyle(id)}
              >
                <span className="tfe-card-sample" aria-hidden="true" style={sample}>{SAMPLE[id]}</span>
                <span className="tfe-card-row">
                  <span className="tfe-card-name">{name}</span>
                  <span className="tfe-card-desc">{describeTextStyle(s)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {hidden.length > 0 && (
        <div className="tfe-hidden">
          <h4 className="tfe-hidden-title">Ausgeblendet</h4>
          {hidden.map((id) => (
            <div key={id} className="tfe-hidden-row">
              <span className="tfe-hidden-name">{label(id)}</span>
              <Button className="tfe-hidden-show" aria-label={`${label(id)} einblenden`} onClick={() => onShow(id)}>Einblenden</Button>
            </div>
          ))}
        </div>
      )}
    </aside>
  );
}
