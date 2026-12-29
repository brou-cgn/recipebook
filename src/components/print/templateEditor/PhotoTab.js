import React from 'react';
import Segmented from './Segmented';
import { RibbonGroup, ToolButton } from './Ribbon';
import ArrangeGroup from './ArrangeGroup';
import { FLOW_PHOTO_POSITIONS, FLOW_PHOTO_SIZES, FLOW_PHOTO_ASPECTS } from '../../../utils/print/printTemplates';

/** Reiter „Foto“, nur solange das Foto gewählt ist: Position, Größe, Seitenverhältnis, Anzahl, Anordnung, Ausblenden. */
export default function PhotoTab({ style, onStyle, onHide, arrange }) {
  return (
    <>
      <RibbonGroup label="Position">
        <Segmented label="Position" options={FLOW_PHOTO_POSITIONS} value={style.photoPosition} onChange={(v) => onStyle({ photoPosition: v })} />
      </RibbonGroup>
      <RibbonGroup label="Größe">
        <Segmented label="Größe" options={FLOW_PHOTO_SIZES} value={style.photoSize} onChange={(v) => onStyle({ photoSize: v })} />
      </RibbonGroup>
      <RibbonGroup label="Seitenverhältnis">
        <select className="pfe-select tfe-select tfe-select--short" aria-label="Seitenverhältnis" value={style.photoAspect} onChange={(e) => onStyle({ photoAspect: e.target.value })}>
          {FLOW_PHOTO_ASPECTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </RibbonGroup>
      <RibbonGroup label="Anzahl Fotos">
        <select className="pfe-select tfe-select tfe-select--short" aria-label="Anzahl Fotos" value={style.photoCount} onChange={(e) => onStyle({ photoCount: parseInt(e.target.value, 10) })}>
          {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </RibbonGroup>
      <ArrangeGroup {...arrange} />
      <RibbonGroup label="Element">
        <ToolButton className="tfe-tb-btn--text" label="Fotos ausblenden" onClick={onHide}>Ausblenden</ToolButton>
      </RibbonGroup>
    </>
  );
}
