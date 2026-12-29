import React from 'react';
import Segmented from './Segmented';
import { RibbonGroup, ToolButton } from './Ribbon';
import ArrangeGroup from './ArrangeGroup';
import { FLOW_ELEMENTS, FLOW_METADATA_STYLES, isElementShown } from '../../../utils/print/printTemplates';

/** Reiter „Inhalt“: was auf dem Blatt steht, die Infos-Zeile, getönte Zutaten, das gewählte Element verschieben oder ausblenden. */
export default function ContentTab({ selected, style, onStyle, onShown, onHide, arrange }) {
  const name = FLOW_ELEMENTS.find((e) => e.id === selected)?.label;
  return (
    <>
      <RibbonGroup label="Auf dem Blatt anzeigen">
        <div className="tfe-checks">
          {FLOW_ELEMENTS.map((el) => (
            <label key={el.id} className="tfe-check">
              <input type="checkbox" checked={isElementShown(style, el.id)} onChange={(e) => onShown(el.id, e.target.checked)} />
              {el.label}
            </label>
          ))}
        </div>
      </RibbonGroup>
      <RibbonGroup label="Infos-Zeile">
        <Segmented label="Infos-Zeile" options={FLOW_METADATA_STYLES} value={style.metadataStyle} onChange={(v) => onStyle({ metadataStyle: v })} />
      </RibbonGroup>
      <RibbonGroup label="Zutaten">
        <label className="tfe-check">
          <input type="checkbox" checked={style.tintIngredients} onChange={(e) => onStyle({ tintIngredients: e.target.checked })} />
          farbig hinterlegen
        </label>
      </RibbonGroup>
      <ArrangeGroup {...arrange} />
      <RibbonGroup label="Gewähltes Element">
        <ToolButton className="tfe-tb-btn--text" label={name ? `${name} ausblenden` : 'Ausblenden'} disabled={!name} onClick={onHide}>Ausblenden</ToolButton>
      </RibbonGroup>
    </>
  );
}
