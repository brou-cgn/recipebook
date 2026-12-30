import React from 'react';
import Segmented from './Segmented';
import { RibbonGroup, ToolButton } from './Ribbon';
import ArrangeGroup from './ArrangeGroup';
import UndoIcon from '../../icons/UndoIcon';
import { PRINT_FONT_OPTIONS, fontShortName, textStyleCss } from '../../../utils/print/printLayout';
import { FLOW_ALIGNMENTS, FLOW_TEXT_STYLES, MIN_FONT_SCALE, MAX_FONT_SCALE } from '../../../utils/print/printTemplates';

const round1 = (n) => Math.round(n * 10) / 10;
/** Das „Aa“ im Schalter: Schrift und Auszeichnung der Vorlage, Größe und Ausrichtung kommen aus dem CSS */
const sampleCss = (s, sheetFont) => {
  const { fontSize: _size, textAlign: _align, ...css } = textStyleCss(s);
  return { fontFamily: s.fontFamily || sheetFont, ...css };
};

/**
 * Reiter „Schrift“ (Stufe 5 des Vorhabens Drucklayout): formatiert eine der vier Formatvorlagen (Titel, Überschrift,
 * Text, Infos), nie ein einzelnes Element. Die Schalter vorn zeigen, welche gewählt ist; ein Element im Blatt
 * anzuklicken wählt seine Vorlage. Schriftart je Vorlage, „Wie das Blatt“ erbt die des Blatts (Reiter Seite); „Auto“
 * neben der Farbe gibt der Vorlage ihre Standardfarbe zurück. Zurücksetzen holt alle Werte der Druckvorlage zurück,
 * solange die Formatvorlage davon abweicht.
 */
export default function FontTab({ styleKey, styles, templateStyles, sheetFont, onSelectStyle, onTextStyle, onReset, arrange }) {
  const current = styles[styleKey];
  const name = FLOW_TEXT_STYLES.find((s) => s.id === styleKey)?.label;
  const scale = current.fontSizeScale;
  const changed = JSON.stringify(current) !== JSON.stringify(templateStyles[styleKey]);
  const toggle = (key) => onTextStyle({ [key]: !current[key] });

  return (
    <>
      <RibbonGroup label="Formatvorlagen">
        <div className="tfe-styles" role="radiogroup" aria-label="Formatvorlage">
          {FLOW_TEXT_STYLES.map((s) => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={styleKey === s.id}
              data-style={s.id}
              className={`tfe-tb-btn tfe-tb-btn--style${styleKey === s.id ? ' tfe-tb-btn--active' : ''}`}
              onClick={() => onSelectStyle(s.id)}
            >
              <span className="tfe-style-sample" aria-hidden="true" style={sampleCss(styles[s.id], sheetFont)}>Aa</span>
              <span className="tfe-style-name">{s.label}</span>
            </button>
          ))}
        </div>
      </RibbonGroup>
      <RibbonGroup label="Schriftart und Größe">
        <select className="pfe-select tfe-select" aria-label="Schriftart" value={current.fontFamily} onChange={(e) => onTextStyle({ fontFamily: e.target.value })}>
          <option value="">Wie das Blatt ({fontShortName(sheetFont)})</option>
          {PRINT_FONT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <ToolButton label="Schrift kleiner" disabled={scale <= MIN_FONT_SCALE}
          onClick={() => onTextStyle({ fontSizeScale: round1(Math.max(MIN_FONT_SCALE, scale - 0.1)) })}>A−</ToolButton>
        <span className="tfe-tb-value" aria-label="Schriftgröße">{Math.round(scale * 100)} %</span>
        <ToolButton label="Schrift größer" disabled={scale >= MAX_FONT_SCALE}
          onClick={() => onTextStyle({ fontSizeScale: round1(Math.min(MAX_FONT_SCALE, scale + 0.1)) })}>A+</ToolButton>
      </RibbonGroup>
      <RibbonGroup label="Auszeichnung, Farbe">
        <ToolButton label="Fett" className="tfe-tb-bold" pressed={current.fontBold} onClick={() => toggle('fontBold')}>F</ToolButton>
        <ToolButton label="Kursiv" className="tfe-tb-italic" pressed={current.fontItalic} onClick={() => toggle('fontItalic')}>K</ToolButton>
        <ToolButton label="Unterstrichen" className="tfe-tb-underline" pressed={current.fontUnderline} onClick={() => toggle('fontUnderline')}>U</ToolButton>
        <input type="color" className="tfe-tb-color" aria-label="Schriftfarbe" title="Schriftfarbe"
          value={current.fontColor || '#000000'} onChange={(e) => onTextStyle({ fontColor: e.target.value })} />
        {current.fontColor && (
          <ToolButton className="tfe-tb-btn--text" label="Standardfarbe" onClick={() => onTextStyle({ fontColor: '' })}>Auto</ToolButton>
        )}
        {changed && (
          <ToolButton label={`Formatvorlage ${name} zurücksetzen`} onClick={onReset}><UndoIcon size={16} /></ToolButton>
        )}
      </RibbonGroup>
      <RibbonGroup label="Ausrichtung">
        <Segmented label="Textausrichtung" options={FLOW_ALIGNMENTS} value={current.align} onChange={(v) => onTextStyle({ align: v })} />
      </RibbonGroup>
      <ArrangeGroup {...arrange} />
    </>
  );
}
