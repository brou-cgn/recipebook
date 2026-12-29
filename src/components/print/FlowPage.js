import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import './FlowPage.css';
import { PRINT_ELEMENT_RENDERERS } from './printElementRenderers';
import usePreviewScale, { CM_TO_PX } from './usePreviewScale';
import { getPageSize, textStyleVars } from '../../utils/print/printLayout';
import { getRecipeImages, druckTexte } from '../../utils/print/printRecipe';
import {
  FLOW_BASE_SIZES, FLOW_ELEMENTS, FLOW_PHOTO_SIZES, FLOW_SPACINGS, isElementShown, resolveFlowStyle, resolveFlowStyles,
} from '../../utils/print/printTemplates';
import { BODY_IDS, isBodyId, orderUnits, resolveFlowOrder } from '../../utils/print/printOrder';

const lookup = (options, value) => options.find((o) => o.value === value) || options[0];
const labelOf = (id) => FLOW_ELEMENTS.find((e) => e.id === id)?.label;
/** Die Kopfelemente: Sie stehen neben dem Foto, wenn es links oder rechts liegt */
const HEADER_IDS = ['title', 'authorDate', 'metadata'];

/**
 * FlowPage – a recipe on a template-based page. The content flows top to bottom
 * and continues on the next page when it is long (the browser paginates the print;
 * the preview marks the approximate page breaks).
 *
 * The fixed texts come from i18n/texte/druck.js in the language `sprache`; without it the
 * page is German (today always, see printRecipe.js).
 *
 * The elements stand in the order of the format (`order`, printOrder.js): every element on its own, ingredients and
 * steps as one pair (`.ppf-body`). With the photo left or right of the title, the run of header elements that starts
 * at the first of them shares a grid with the photo (`.ppf-header`); everything else keeps its place.
 *
 * Props are those of PrintPage plus:
 *   selectedElement   {string|null} id of the highlighted element (preview)
 *   onSelectElement   {(id: string|null) => void} enables click-to-select in the preview
 *   thumbnail         {boolean} preview without interaction or page-break marks
 *   onPageCount       {(count: number) => void} preview: called with the approximate number of printed pages
 * and, for moving elements in the editor (Stufe 6):
 *   onGrip            {(id, pointerEvent) => void} shows a grip at the selected element; pointerdown on it starts a drag
 *   onMoveElement     {(id, direction) => void} Alt+ArrowUp/ArrowDown on a focused element
 *   dragging          {string|null} id of the element being dragged (dims it; dragging the photos shows the drop
 *                     zones beside the title)
 *   dropTarget        {{kind:'gap', index}|{kind:'side', side}|{kind:'swap'}|null} where it would land: a drop line
 *                     before the unit at `index` (after the last one at units.length), a zone beside the title, or
 *                     the partner of the pair (highlighted)
 * Every top-level unit carries data-flow-unit (its index) and data-flow-first (the id of its first element), which
 * the editor's drag reads.
 */
export default function FlowPage({
  recipe,
  format,
  servings,
  authorName,
  portionLabel,
  sprache,
  mode = 'preview',
  embedded = false,
  selectedElement = null,
  onSelectElement,
  thumbnail = false,
  onPageCount,
  onGrip,
  onMoveElement,
  dragging = null,
  dropTarget = null,
}) {
  const contentRef = useRef(null);
  const [contentPx, setContentPx] = useState(0);
  const page = getPageSize(format);
  const style = resolveFlowStyle(format);
  const styles = resolveFlowStyles(format);
  const order = resolveFlowOrder(format);
  const preview = mode === 'preview';
  const { wrapperRef, scale } = usePreviewScale(page.widthCm, preview);

  useLayoutEffect(() => {
    if (!preview) return undefined;
    const node = contentRef.current;
    if (!node) return undefined;
    const measure = () => setContentPx(node.scrollHeight);
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(node);
    return () => ro.disconnect();
  }, [preview, recipe, format]);

  const margin = style.marginCm;
  const pageContentPx = (page.heightCm - 2 * margin) * CM_TO_PX;
  const pageCount = preview && !thumbnail && pageContentPx > 0 ? Math.max(1, Math.ceil(contentPx / pageContentPx)) : 1;

  useEffect(() => {
    if (onPageCount) onPageCount(pageCount);
  }, [onPageCount, pageCount]);

  if (!recipe || !format) return null;

  const interactive = preview && !thumbnail && typeof onSelectElement === 'function';
  const effectiveServings = servings ?? recipe.portionen;
  const t = druckTexte(sprache);
  const ctx = {
    servings: effectiveServings,
    authorName,
    portionLabel,
    mode,
    sprache,
    t,
  };
  const images = getRecipeImages(recipe).slice(0, style.photoCount);
  const photoSize = lookup(FLOW_PHOTO_SIZES, style.photoSize);
  const hasPhotoArea = isElementShown(style, 'photos') && (images.length > 0 || preview);
  const swapTarget = dropTarget?.kind === 'swap' && isBodyId(dragging) ? BODY_IDS.find((id) => id !== dragging) : null;

  const grip = (id) => (interactive && onGrip && !thumbnail && selectedElement === id ? (
    <button
      type="button"
      className="ppf-grip"
      aria-label={t('verschieben', { element: labelOf(id) })}
      onPointerDown={(e) => onGrip(id, e)}
      onClick={(e) => e.stopPropagation()}
    >
      <svg width="12" height="16" viewBox="0 0 12 16" fill="currentColor" aria-hidden="true" focusable="false">
        <circle cx="3" cy="3" r="1.5" /><circle cx="9" cy="3" r="1.5" />
        <circle cx="3" cy="8" r="1.5" /><circle cx="9" cy="8" r="1.5" />
        <circle cx="3" cy="13" r="1.5" /><circle cx="9" cy="13" r="1.5" />
      </svg>
    </button>
  ) : null);

  const block = (id, className, children, unit) => (
    <div
      key={id}
      className={`ppf-block ppf-block--${id}${className ? ` ${className}` : ''}${selectedElement === id ? ' ppf-block--selected' : ''}${dragging === id ? ' ppf-block--dragging' : ''}${swapTarget === id ? ' ppf-block--swap-target' : ''}`}
      data-flow-el={id}
      data-swap-label={swapTarget === id ? t('seitenTauschen') : undefined}
      {...(unit !== undefined ? { 'data-flow-unit': unit, 'data-flow-first': id } : {})}
      {...(interactive ? {
        role: 'button',
        tabIndex: 0,
        'aria-label': `${labelOf(id)} bearbeiten`,
        onKeyDown: (e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectElement(id);
          } else if (onMoveElement && e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
            e.preventDefault();
            onMoveElement(id, e.key === 'ArrowUp' ? -1 : 1);
          }
        },
      } : {})}
    >
      {children}
      {grip(id)}
    </div>
  );

  const renderer = (id, props = {}) => {
    const Renderer = PRINT_ELEMENT_RENDERERS[id];
    return <Renderer recipe={recipe} ctx={ctx} {...props} />;
  };

  const photos = (unit) => {
    if (!hasPhotoArea) return null;
    if (images.length === 0) {
      return block('photos', 'ppf-photos', <div className="ppv-el-placeholder">{t('keinFoto')}</div>, unit);
    }
    const element = { aspectRatio: style.photoAspect };
    return block(
      'photos',
      `ppf-photos ppf-photos--${style.photoPosition}`,
      <div className="ppf-photo-grid" style={{ gridTemplateColumns: `repeat(${style.photoPosition === 'top' ? images.length : 1}, minmax(0, 1fr))` }}>
        {images.map((img, i) => (
          <div className="ppf-photo" key={i}>
            {renderer(`photo${i + 1}`, { element })}
          </div>
        ))}
      </div>,
      unit,
    );
  };

  // Beim Ziehen des Fotos: die Ablageflächen links und rechts neben dem Titel
  const zone = (side) => (
    <div
      key={side}
      className={`ppf-drop-zone${dropTarget?.kind === 'side' && dropTarget.side === side ? ' ppf-drop-zone--active' : ''}`}
      data-drop-side={side}
      aria-hidden="true"
    >
      {t(side === 'left' ? 'fotoLinksNebenTitel' : 'fotoRechtsNebenTitel')}
    </div>
  );
  const element = (id, unit) => {
    if (id === 'photos') return photos(unit);
    if (id === 'ingredients') return block('ingredients', style.tintIngredients ? 'ppf-block--tint' : '', renderer('ingredients'), unit);
    if (id === 'title' && dragging === 'photos') {
      return (
        <div key="title-row" className="ppf-title-row" {...(unit !== undefined ? { 'data-flow-unit': unit, 'data-flow-first': 'title' } : {})}>
          {zone('left')}
          {block('title', '', renderer('title'))}
          {zone('right')}
        </div>
      );
    }
    return block(id, '', renderer(id), unit);
  };
  const body = (ids, unit) => (
    <div key="body" className={`ppf-body ppf-body--${ids.length === 2 ? style.columns : 'one'}`} data-flow-unit={unit} data-flow-first={ids[0]}>
      {ids.map((id) => element(id))}
    </div>
  );

  // Die Einheiten des Blatts in der Reihenfolge des Formats, ohne die ausgeblendeten
  const shown = (id) => (id === 'photos' ? hasPhotoArea : isElementShown(style, id));
  let units = orderUnits(order).map((u) => u.filter(shown)).filter((u) => u.length > 0);
  const sideLayout = hasPhotoArea && (style.photoPosition === 'left' || style.photoPosition === 'right')
    && units.some((u) => HEADER_IDS.includes(u[0]));
  const items = [];
  if (sideLayout) {
    units = units.filter((u) => u[0] !== 'photos');
    const h = units.findIndex((u) => HEADER_IDS.includes(u[0]));
    let end = h;
    while (end < units.length && HEADER_IDS.includes(units[end][0])) end += 1;
    const run = units.slice(h, end);
    units.slice(0, h).forEach((u) => items.push(u));
    items.push({ header: run });
    units.slice(end).forEach((u) => items.push(u));
  } else {
    units.forEach((u) => items.push(u));
  }
  const unitNode = (u, i) => {
    if (u.header) {
      return (
        <div key="header" className={`ppf-header ppf-header--${style.photoPosition}`} data-flow-unit={i} data-flow-first={u.header[0][0]}>
          {photos()}
          <div className="ppf-header-info">{u.header.map((run) => element(run[0]))}</div>
        </div>
      );
    }
    return isBodyId(u[0]) ? body(u, i) : element(u[0], i);
  };
  const dropLine = (i) => (dropTarget?.kind === 'gap' && dropTarget.index === i ? (
    <div key={`drop-${i}`} className="ppf-drop-line" aria-hidden="true"><span>{t('hierAblegen')}</span></div>
  ) : null);

  const contentWidthCm = page.widthCm - 2 * margin;
  const sheetPx = Math.max(page.heightCm * CM_TO_PX, contentPx + 2 * margin * CM_TO_PX);

  const sheetVars = {
    fontFamily: style.fontFamily,
    fontSize: `${lookup(FLOW_BASE_SIZES, style.baseSize).px}px`,
    '--ppf-accent': style.accent,
    '--ppf-gap': `${lookup(FLOW_SPACINGS, style.spacing).em}em`,
    // Formatvorlagen (Stufe 5): Schrift, Größe, Auszeichnung, Farbe und Ausrichtung je Vorlage (FlowPage.css)
    ...textStyleVars(styles),
    '--ppf-side': `${photoSize.side}%`,
    '--ppf-top': `${photoSize.top}%`,
    // für den Griff (Stufe 6): feste Größe auf dem Bildschirm, nie weiter links als der Seitenrand
    '--ppf-scale': scale,
    '--ppf-margin': `${margin}cm`,
  };

  const content = (
    <div
      ref={contentRef}
      className="ppf-content"
      data-heading={style.headingStyle}
      data-meta={style.metadataStyle}
    >
      {items.map((u, i) => [dropLine(i), unitNode(u, i)])}
      {dropLine(items.length)}
    </div>
  );

  if (!preview) {
    return (
      <div className="ppf-sheet ppf-sheet--print" style={{ ...sheetVars, width: `${contentWidthCm}cm` }} data-testid="print-page">
        {content}
      </div>
    );
  }

  const handleClick = (e) => {
    if (!interactive) return;
    const hit = e.target.closest('[data-flow-el]');
    onSelectElement(hit ? hit.dataset.flowEl : null);
  };

  return (
    <div className={`ppv-root${embedded ? ' ppv-root--embedded' : ''}`}>
      <div className="ppf-scaler" ref={wrapperRef} style={{ height: `${sheetPx * scale}px` }}>
        <div
          className={`ppf-sheet ppf-sheet--preview${interactive ? ' ppf-sheet--interactive' : ''}`}
          style={{
            ...sheetVars,
            width: `${page.widthCm}cm`,
            minHeight: `${page.heightCm}cm`,
            padding: `${margin}cm`,
            transform: `scale(${scale})`,
          }}
          data-testid="print-page"
          onClick={handleClick}
        >
          {content}
          {pageCount > 1 && Array.from({ length: pageCount - 1 }, (_, i) => (
            <div
              key={i}
              className="ppf-page-break"
              data-testid="page-break"
              style={{ top: `${(margin + (i + 1) * (page.heightCm - 2 * margin))}cm` }}
            >
              <span>{t('seitenumbruch', { seite: i + 2 })}</span>
            </div>
          ))}
        </div>
      </div>
      {!embedded && !thumbnail && pageCount > 1 && (
        <p className="ppv-overflow-warning" role="status">{t('seitenzahl', { anzahl: pageCount })}</p>
      )}
    </div>
  );
}
