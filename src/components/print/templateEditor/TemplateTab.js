import React, { useMemo } from 'react';
import Segmented from './Segmented';
import { RibbonGroup } from './Ribbon';
import PrintPage from '../PrintPage';
import { PRINT_TEMPLATES, FLOW_HEADING_STYLES, buildFlowFormat } from '../../../utils/print/printTemplates';
import { SAMPLE_RECIPE } from '../../../utils/print/printSampleRecipe';

/** Reiter „Vorlage“: die fünf Vorlagen mit Miniaturbild, Akzentfarbe und Stil der Überschriften. */
export default function TemplateTab({ activeTemplate, style, onTemplate, onStyle }) {
  const thumbs = useMemo(
    () => PRINT_TEMPLATES.map((t) => ({ template: t, format: buildFlowFormat({ id: `thumb-${t.id}`, name: t.label, templateId: t.id }) })),
    [],
  );
  return (
    <>
      <RibbonGroup label="Vorlage">
        <div className="tfe-templates" role="radiogroup" aria-label="Vorlage">
          {thumbs.map(({ template, format }) => (
            <button
              key={template.id}
              type="button"
              role="radio"
              aria-checked={activeTemplate === template.id}
              className={`tfe-template${activeTemplate === template.id ? ' tfe-template--active' : ''}`}
              title={template.description}
              onClick={() => onTemplate(template.id)}
            >
              <span className="tfe-template-thumb" aria-hidden="true">
                <PrintPage recipe={SAMPLE_RECIPE} format={format} mode="preview" embedded thumbnail />
              </span>
              <span className="tfe-template-name">{template.label}</span>
            </button>
          ))}
        </div>
      </RibbonGroup>
      <RibbonGroup label="Akzentfarbe">
        <input type="color" className="tfe-tb-color" aria-label="Akzentfarbe" title="Akzentfarbe" value={style.accent} onChange={(e) => onStyle({ accent: e.target.value })} />
      </RibbonGroup>
      <RibbonGroup label="Überschriften">
        <Segmented label="Überschriften" options={FLOW_HEADING_STYLES} value={style.headingStyle} onChange={(v) => onStyle({ headingStyle: v })} />
      </RibbonGroup>
    </>
  );
}
