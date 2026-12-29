import React from 'react';
import Segmented from './Segmented';
import { RibbonGroup, ToolButton } from './Ribbon';
import ArrangeGroup from './ArrangeGroup';
import UndoIcon from '../../icons/UndoIcon';
import { PRINT_FONT_OPTIONS } from '../../../utils/print/printLayout';
import { FLOW_ALIGNMENTS, FLOW_ELEMENTS, MIN_FONT_SCALE, MAX_FONT_SCALE } from '../../../utils/print/printTemplates';

const round1 = (n) => Math.round(n * 10) / 10;
/** Titel, Autor & Datum und Infos folgen ohne eigene Ausrichtung der des Titels (FlowPage.css, --ppf-title-align) */
const HEADER_ELEMENTS = ['title', 'authorDate', 'metadata'];

/**
 * Reiter „Schrift“: Schriftart des ganzen Blatts, dann Größe, Auszeichnung, Farbe und Ausrichtung des gewählten
 * Elements. Bis Stufe 5 des Vorhabens (Formatvorlagen) formatiert das jedes Element für sich (`overrides`).
 * Die Ausrichtung des Titels ist die Titelausrichtung des Formats (`style.titleAlign`), der auch Autor & Datum und
 * Infos folgen, solange sie keine eigene haben.
 */
export default function FontTab({ selected, style, override = {}, onStyle, onOverride, onTitleAlign, onResetOverride, arrange }) {
  const element = FLOW_ELEMENTS.find((e) => e.id === selected);
  const textSelected = !!element && selected !== 'photos';
  const name = element?.label;
  const scale = override.fontSizeScale ?? 1;
  const align = override.textAlignH ?? (HEADER_ELEMENTS.includes(selected) ? style.titleAlign : 'left');
  const hasOverride = Object.keys(override).length > 0;
  const toggle = (key) => onOverride({ [key]: !override[key] });

  return (
    <>
      <RibbonGroup label="Schriftart (ganzes Blatt)">
        <select className="pfe-select tfe-select" aria-label="Schriftart" value={style.fontFamily} onChange={(e) => onStyle({ fontFamily: e.target.value })}>
          {PRINT_FONT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </RibbonGroup>
      <RibbonGroup label="Gewähltes Element">
        {textSelected
          ? <span className="tfe-selected-name">{name}</span>
          : <span className="tfe-ribbon-hint">Klicke ein Element im Blatt an, um es zu formatieren.</span>}
      </RibbonGroup>
      <RibbonGroup label="Größe">
        <ToolButton label="Schrift kleiner" disabled={!textSelected || scale <= MIN_FONT_SCALE}
          onClick={() => onOverride({ fontSizeScale: round1(Math.max(MIN_FONT_SCALE, scale - 0.1)) })}>A−</ToolButton>
        <span className="tfe-tb-value" aria-label="Schriftgröße">{textSelected ? `${Math.round(scale * 100)} %` : '–'}</span>
        <ToolButton label="Schrift größer" disabled={!textSelected || scale >= MAX_FONT_SCALE}
          onClick={() => onOverride({ fontSizeScale: round1(Math.min(MAX_FONT_SCALE, scale + 0.1)) })}>A+</ToolButton>
      </RibbonGroup>
      <RibbonGroup label="Auszeichnung, Farbe">
        <ToolButton label="Fett" className="tfe-tb-bold" pressed={!!override.fontBold} disabled={!textSelected} onClick={() => toggle('fontBold')}>F</ToolButton>
        <ToolButton label="Kursiv" className="tfe-tb-italic" pressed={!!override.fontItalic} disabled={!textSelected} onClick={() => toggle('fontItalic')}>K</ToolButton>
        <ToolButton label="Unterstrichen" className="tfe-tb-underline" pressed={!!override.fontUnderline} disabled={!textSelected} onClick={() => toggle('fontUnderline')}>U</ToolButton>
        <input type="color" className="tfe-tb-color" aria-label="Schriftfarbe" title="Schriftfarbe" disabled={!textSelected}
          value={override.fontColor || '#000000'} onChange={(e) => onOverride({ fontColor: e.target.value })} />
        {hasOverride && textSelected && (
          <ToolButton label={`Formatierung von ${name} zurücksetzen`} onClick={onResetOverride}><UndoIcon size={16} /></ToolButton>
        )}
      </RibbonGroup>
      <RibbonGroup label="Ausrichtung">
        <Segmented label="Textausrichtung" options={FLOW_ALIGNMENTS} value={align} disabled={!textSelected}
          onChange={(v) => (selected === 'title' ? onTitleAlign(v) : onOverride({ textAlignH: v }))} />
      </RibbonGroup>
      <ArrangeGroup {...arrange} />
    </>
  );
}
