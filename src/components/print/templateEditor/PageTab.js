import React from 'react';
import Segmented from './Segmented';
import { RibbonGroup } from './Ribbon';
import { PRINT_FONT_OPTIONS } from '../../../utils/print/printLayout';
import {
  FLOW_BASE_SIZES, FLOW_SPACINGS, FLOW_COLUMNS, PAPER_PRESETS, MIN_MARGIN_CM, MAX_MARGIN_CM, findPaperPreset,
} from '../../../utils/print/printTemplates';

const CUSTOM = 'custom';
const ORIENTATIONS = [{ value: 'portrait', label: 'Hoch' }, { value: 'landscape', label: 'Quer' }];

/**
 * Reiter „Seite“: Papier, Ausrichtung, Rand, Schriftart, Schriftgröße und Abstände des ganzen Blatts, Spalten.
 * Die Schriftart des Blatts erben alle Formatvorlagen ohne eigene (Reiter Schrift, Stufe 5).
 */
export default function PageTab({ page, style, onStyle, onPage }) {
  const paperId = findPaperPreset(page)?.id || CUSTOM;
  const landscape = page.widthCm >= page.heightCm;
  const setPaper = (id) => {
    const p = PAPER_PRESETS.find((x) => x.id === id);
    if (!p) return;
    onPage(landscape ? { widthCm: p.heightCm, heightCm: p.widthCm } : { widthCm: p.widthCm, heightCm: p.heightCm });
  };
  const setOrientation = (value) => {
    const long = Math.max(page.widthCm, page.heightCm);
    const short = Math.min(page.widthCm, page.heightCm);
    onPage(value === 'landscape' ? { widthCm: long, heightCm: short } : { widthCm: short, heightCm: long });
  };
  const setMargin = (text) => {
    const v = parseFloat(text);
    onStyle({ marginCm: Number.isFinite(v) ? Math.min(MAX_MARGIN_CM, Math.max(MIN_MARGIN_CM, v)) : style.marginCm });
  };

  return (
    <>
      <RibbonGroup label="Papierformat">
        <select className="pfe-select tfe-select" aria-label="Papierformat" value={paperId} onChange={(e) => setPaper(e.target.value)}>
          {PAPER_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          <option value={CUSTOM}>Eigene Größe</option>
        </select>
        {paperId === CUSTOM && (
          <>
            <input type="number" className="pfe-props-number" min="5" max="200" step="0.1" value={page.widthCm}
              aria-label="Seitenbreite in cm" onChange={(e) => onPage({ widthCm: parseFloat(e.target.value) || page.widthCm })} />
            <span className="tfe-unit">×</span>
            <input type="number" className="pfe-props-number" min="5" max="200" step="0.1" value={page.heightCm}
              aria-label="Seitenhöhe in cm" onChange={(e) => onPage({ heightCm: parseFloat(e.target.value) || page.heightCm })} />
            <span className="tfe-unit">cm</span>
          </>
        )}
      </RibbonGroup>
      <RibbonGroup label="Ausrichtung">
        <Segmented label="Ausrichtung" options={ORIENTATIONS} value={landscape ? 'landscape' : 'portrait'} onChange={setOrientation} />
      </RibbonGroup>
      <RibbonGroup label="Seitenrand">
        <input type="number" className="pfe-props-number" min={MIN_MARGIN_CM} max={MAX_MARGIN_CM} step="0.1" aria-label="Seitenrand"
          value={style.marginCm} onChange={(e) => setMargin(e.target.value)} />
        <span className="tfe-unit">cm</span>
      </RibbonGroup>
      <RibbonGroup label="Schriftart gesamt">
        <select className="pfe-select tfe-select" aria-label="Schriftart gesamt" value={style.fontFamily} onChange={(e) => onStyle({ fontFamily: e.target.value })}>
          {PRINT_FONT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </RibbonGroup>
      <RibbonGroup label="Schriftgröße gesamt">
        <Segmented label="Schriftgröße" options={FLOW_BASE_SIZES} value={style.baseSize} onChange={(v) => onStyle({ baseSize: v })} />
      </RibbonGroup>
      <RibbonGroup label="Abstände">
        <Segmented label="Abstände" options={FLOW_SPACINGS} value={style.spacing} onChange={(v) => onStyle({ spacing: v })} />
      </RibbonGroup>
      <RibbonGroup label="Zutaten und Zubereitung">
        <Segmented label="Zutaten und Zubereitung" options={FLOW_COLUMNS} value={style.columns} onChange={(v) => onStyle({ columns: v })} />
      </RibbonGroup>
    </>
  );
}
