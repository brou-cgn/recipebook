import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import PrintPage from '../PrintPage';
import useSheetDrag from './useSheetDrag';
import { CM_TO_PX } from '../usePreviewScale';
import { getPageSize } from '../../../utils/print/printLayout';

/** Abstand des Blatts zum Rand des Tischs in px */
const PAD = 24;
/** Zoomstufen für „−“ und „+“ */
export const ZOOM_STEPS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.25, 1.5, 2];

/**
 * Der Tisch: das Blatt (PrintPage) auf grauem Grund, gezoomt und scrollbar. `zoom` ist eine Zahl oder 'page' (ganze
 * Seite sichtbar); den Faktor, der daraus wird, meldet `onZoomFactor`, die Seite in der Mitte des Ausschnitts
 * `onCurrentPage`, die Seitenzahl des Blatts `onPageCount`. Ein Klick neben dem Blatt hebt die Auswahl auf.
 * Am Handy passt sich das Blatt der Breite an (TemplateFormatEditor.css); der Faktor spielt dort keine Rolle.
 * Verschieben (Stufe 6): der Griff am gewählten Element startet das Ziehen (useSheetDrag), `onDrop(id, ziel)`
 * bekommt das Ergebnis, `onMoveElement(id, richtung)` die Tastatur (Alt+Pfeil) im Blatt.
 */
export default function SheetDesk({
  format, recipe, authorName, selected, onSelect, zoom, onZoomFactor, pageCount, onPageCount, onCurrentPage,
  onDrop, onMoveElement,
}) {
  const deskRef = useRef(null);
  const { dragging, dropTarget, onGrip, justDropped } = useSheetDrag({ deskRef, onDrop });
  const [size, setSize] = useState({ w: 0, h: 0 });
  const page = getPageSize(format);
  const pageWpx = page.widthCm * CM_TO_PX;
  const pageHpx = page.heightCm * CM_TO_PX;

  useLayoutEffect(() => {
    const desk = deskRef.current;
    if (!desk) return undefined;
    const measure = () => setSize({ w: desk.clientWidth, h: desk.clientHeight });
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(desk);
    return () => ro.disconnect();
  }, []);

  // Ohne gemessene Größe (erstes Zeichnen, Tests) gilt 100 %
  const fitWidth = size.w > 0 ? (size.w - 2 * PAD) / pageWpx : 1;
  const fitPage = size.w > 0 && size.h > 0 ? Math.min(fitWidth, (size.h - 2 * PAD) / pageHpx) : 1;
  const factor = Math.max(0.1, Math.min(4, zoom === 'page' ? fitPage : zoom));

  useEffect(() => {
    if (onZoomFactor) onZoomFactor(factor);
  }, [factor, onZoomFactor]);

  const trackPage = useCallback(() => {
    const desk = deskRef.current;
    if (!desk || !onCurrentPage) return;
    const perPage = pageHpx * factor;
    const middle = desk.scrollTop + desk.clientHeight / 2 - PAD;
    onCurrentPage(Math.min(pageCount, Math.max(1, Math.floor(middle / perPage) + 1)));
  }, [factor, pageHpx, pageCount, onCurrentPage]);

  useEffect(() => { trackPage(); }, [trackPage]);

  const onClick = (e) => {
    if (justDropped()) return;
    if (e.target === e.currentTarget || e.target.classList.contains('tfe-sheet-wrap')) onSelect(null);
  };

  return (
    <div className="tfe-desk" ref={deskRef} onScroll={trackPage} onClick={onClick} data-testid="sheet-desk">
      <div className="tfe-sheet-wrap" style={{ '--tfe-sheet-w': `${Math.round(pageWpx * factor)}px` }}>
        <PrintPage
          recipe={recipe}
          format={format}
          authorName={authorName}
          mode="preview"
          embedded
          selectedElement={selected}
          onSelectElement={onSelect}
          onPageCount={onPageCount}
          onGrip={onGrip}
          onMoveElement={onMoveElement}
          dragging={dragging}
          dropTarget={dropTarget}
        />
      </div>
    </div>
  );
}
