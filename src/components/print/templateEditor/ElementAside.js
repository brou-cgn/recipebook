import React from 'react';
import Button from '../../Button';
import { elementTextStyle } from '../../../utils/print/printLayout';
import {
  FLOW_ELEMENTS, FLOW_PHOTO_POSITIONS, FLOW_PHOTO_SIZES, FLOW_METADATA_STYLES, FLOW_ALIGNMENTS, isElementShown,
} from '../../../utils/print/printTemplates';
import { normalizeFlowOrder } from '../../../utils/print/printOrder';

/** Reihenfolge wie auf dem Blatt (bis Stufe 6 fest) */
/** Beispielzeile je Element, in dessen Formatierung */
const SAMPLE = {
  title: 'Apfelkuchen',
  authorDate: 'Von Anna, 2.1.2025',
  metadata: '60 Min. · 4 Portionen',
  ingredients: '300 g Mehl',
  steps: '1. Teig rühren',
};
const label = (id) => FLOW_ELEMENTS.find((e) => e.id === id)?.label;
const wordOf = (options, value) => options.find((o) => o.value === value)?.label.toLowerCase();

/** Die Formatierung eines Elements in Worten: „fett · 120 % · zentriert“ */
export function describeElement(id, style, override = {}) {
  if (id === 'photos') {
    const n = style.photoCount;
    return [wordOf(FLOW_PHOTO_POSITIONS, style.photoPosition), wordOf(FLOW_PHOTO_SIZES, style.photoSize), n === 1 ? '1 Foto' : `${n} Fotos`].join(' · ');
  }
  const parts = [];
  if (override.fontBold) parts.push('fett');
  if (override.fontItalic) parts.push('kursiv');
  if (override.fontUnderline) parts.push('unterstrichen');
  if (override.fontSizeScale && override.fontSizeScale !== 1) parts.push(`${Math.round(override.fontSizeScale * 100)} %`);
  if (override.fontColor) parts.push('farbig');
  const align = override.textAlignH ?? (['title', 'authorDate', 'metadata'].includes(id) ? style.titleAlign : 'left');
  parts.push(wordOf(FLOW_ALIGNMENTS, align));
  if (id === 'metadata') parts.push(wordOf(FLOW_METADATA_STYLES, style.metadataStyle));
  if (id === 'ingredients' && style.tintIngredients) parts.push('farbig hinterlegt');
  return parts.join(' · ');
}

/**
 * Seitenleiste des Vorlagen-Editors (Entwurf C): eine Karte je Element auf dem Blatt, antippen wählt es aus, darunter
 * die ausgeblendeten mit „Einblenden“. Die Karten stehen in der Reihenfolge des Formats (Stufe 6). Mit Stufe 5 des Vorhabens werden daraus die Formatvorlagen (Titel, Überschrift,
 * Text, Infos), die Karten zeigen schon jetzt die Beispielzeile in der Formatierung des Elements.
 */
export default function ElementAside({ style, overrides, order, selected, onSelect, onShow }) {
  const ids = normalizeFlowOrder(order);
  const shown = ids.filter((id) => isElementShown(style, id));
  const hidden = ids.filter((id) => !isElementShown(style, id));
  return (
    <aside className="tfe-aside" aria-label="Elemente">
      <div className="tfe-aside-head">
        <h3 className="tfe-aside-title">Elemente</h3>
        <p className="tfe-aside-sub">Antippen wählt aus, das Menüband formatiert</p>
      </div>
      <ul className="tfe-cards">
        {shown.map((id) => {
          const override = overrides[id] || {};
          const sampleStyle = id === 'title'
            ? { fontWeight: 'bold', textAlign: style.titleAlign, ...elementTextStyle(override) }
            : { textAlign: ['authorDate', 'metadata'].includes(id) ? style.titleAlign : 'left', ...elementTextStyle(override) };
          return (
            <li key={id}>
              <button
                type="button"
                className={`tfe-card tfe-card--${id}${selected === id ? ' tfe-card--active' : ''}`}
                aria-pressed={selected === id}
                onClick={() => onSelect(id)}
              >
                {SAMPLE[id] && (
                  <span className="tfe-card-sample" aria-hidden="true" style={{ fontFamily: style.fontFamily, ...sampleStyle }}>{SAMPLE[id]}</span>
                )}
                <span className="tfe-card-row">
                  <span className="tfe-card-name">{label(id)}</span>
                  <span className="tfe-card-desc">{describeElement(id, style, override)}</span>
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
