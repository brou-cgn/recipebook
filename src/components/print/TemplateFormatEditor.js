import React, { useCallback, useEffect, useState } from 'react';
import './TemplateFormatEditor.css';
import Ribbon, { ToolButton } from './templateEditor/Ribbon';
import FontTab from './templateEditor/FontTab';
import PageTab from './templateEditor/PageTab';
import ContentTab from './templateEditor/ContentTab';
import TemplateTab from './templateEditor/TemplateTab';
import PhotoTab from './templateEditor/PhotoTab';
import SheetDesk, { ZOOM_STEPS } from './templateEditor/SheetDesk';
import StyleAside from './templateEditor/StyleAside';
import ConfirmDialog from '../ConfirmDialog';
import MinusIcon from '../icons/MinusIcon';
import PlusIcon from '../icons/PlusIcon';
import { getPageSize } from '../../utils/print/printLayout';
import { SAMPLE_RECIPE } from '../../utils/print/printSampleRecipe';
import {
  STYLE_OF_ELEMENT, applyTemplate, getTemplate, getTemplateStyles, hasFlowCustomisations, isElementShown, normalizeFlowStyles,
  resolveFlowStyle, resolveFlowStyles,
} from '../../utils/print/printTemplates';
import { BODY_IDS, moveBefore, moveElement, resolveFlowOrder, swapBody } from '../../utils/print/printOrder';

const REPLACE_MESSAGE = 'Die Vorlage ersetzt deine bisherigen Einstellungen für dieses Format.';

/**
 * Vorlagen-Editor eines Druckformats mit Word-Gefühl (Vorhaben Drucklayout, Stufe 4, Entwurf C): oben das Menüband
 * mit den Reitern Schrift, Seite, Inhalt und Vorlage („Foto“ dazu, solange das Foto gewählt ist), in der Mitte das
 * Blatt auf dem Tisch mit Zoom, rechts die Seitenleiste der Formatvorlagen, unten Seitenzahl, „Vorschau mit“
 * (footerStart) und Zoom. Anklicken im Blatt wählt ein Element; Inhalt und Foto wirken darauf, Escape oder ein Klick
 * neben das Blatt heben die Auswahl auf.
 *
 * Formatvorlagen (Stufe 5): Schrift, Größe, Auszeichnung, Farbe und Ausrichtung stehen an vier Formatvorlagen (Titel,
 * Überschrift, Text, Infos; `styles`, printTemplates.js), nie an einem Element. Der Reiter Schrift formatiert die
 * gewählte (`styleKey`); ein Element im Blatt anzuklicken wählt seine Vorlage, eine Vorlage zu wählen (Schalter im
 * Band, Karte in der Seitenleiste) zeigt im Blatt ein Element, das sie trägt. Jede Änderung schreibt `styles` mit;
 * ein Format von vor Stufe 5 verliert dabei `overrides` und `style.titleAlign` (beim Lesen schon überführt).
 *
 * Verschieben (Stufe 6): Der Griff am gewählten Element zieht es an eine Ablagelinie (SheetDesk, useSheetDrag), das
 * Foto auch neben den Titel; Zutaten und Zubereitung tauschen die Seiten, wenn eines auf das andere fällt. Ohne Maus:
 * „Nach oben“ und „Nach unten“ im Menüband (ArrangeGroup) oder Alt+Pfeil im Blatt. Die Reihenfolge steht am Format
 * (`order`, printOrder.js).
 *
 * Props:
 *   format        {object}   Fließ-Format
 *   onChange      {function} bekommt das geänderte Format
 *   previewRecipe {object}   optional; sonst das eingebaute Beispielrezept
 *   authorName    {string}   optional, Autor für die Vorschau
 *   footerStart   {node}     optional, steht in der Fußzeile neben der Seitenzahl („Vorschau mit“)
 */
export default function TemplateFormatEditor({ format, onChange, previewRecipe, authorName, footerStart }) {
  const [selected, setSelected] = useState(null);
  const [styleKey, setStyleKey] = useState('title');
  const [tab, setTab] = useState('font');
  const [zoom, setZoom] = useState('page'); // Zahl oder 'page'
  const [zoomFactor, setZoomFactor] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  // Vorlage, die erst nach Rückfrage angewendet wird (das Format hat eigene Anpassungen)
  const [pendingTemplate, setPendingTemplate] = useState(null);

  const page = getPageSize(format);
  const style = resolveFlowStyle(format);
  const styles = resolveFlowStyles(format);
  const templateStyles = getTemplateStyles(format.template);
  const order = resolveFlowOrder(format);
  // Ein ausgeblendetes Element bleibt nicht gewählt
  const active = selected && isElementShown(style, selected) ? selected : null;
  // Der Reiter „Foto“ gibt es nur, solange das Foto gewählt ist
  const shownTab = tab === 'photo' && active !== 'photos' ? 'font' : tab;

  const update = (patch) => {
    const { overrides: _legacy, ...rest } = format;
    onChange({ ...rest, style, styles, ...patch });
  };
  const withStyle = (patch) => ({
    style: { ...style, ...patch },
    ...(patch.fontFamily ? { fontFamily: patch.fontFamily } : {}),
  });
  const updateStyle = (patch) => update(withStyle(patch));
  const updatePage = ({ widthCm, heightCm }) => {
    const w = widthCm ?? page.widthCm;
    const h = heightCm ?? page.heightCm;
    update({ pageWidthCm: w, pageHeightCm: h, orientation: w >= h ? 'landscape' : 'portrait' });
  };
  const updateTextStyle = (patch) => {
    update({ styles: normalizeFlowStyles({ ...styles, [styleKey]: { ...styles[styleKey], ...patch } }, format.template) });
  };
  const resetTextStyle = () => update({ styles: { ...styles, [styleKey]: templateStyles[styleKey] } });
  const setShown = (id, shown) => {
    if (id === 'photos') {
      updateStyle({ show: { ...style.show, photos: shown }, ...(shown && style.photoPosition === 'none' ? { photoPosition: 'top' } : {}) });
    } else {
      updateStyle({ show: { ...style.show, [id]: shown } });
    }
  };

  const select = (id) => {
    setSelected(id);
    if (STYLE_OF_ELEMENT[id]) setStyleKey(STYLE_OF_ELEMENT[id]);
    if (id === 'photos') setTab('photo');
    else if (id && shownTab !== 'content') setTab('font');
  };
  // Eine Formatvorlage wählen: Das Blatt zeigt dazu ein sichtbares Element, das sie trägt (Überschrift: Zutaten/Zubereitung)
  const selectStyle = (key) => {
    setStyleKey(key);
    const carriers = key === 'heading' ? BODY_IDS : Object.keys(STYLE_OF_ELEMENT).filter((id) => STYLE_OF_ELEMENT[id] === key);
    if (!carriers.includes(active)) setSelected(order.find((id) => carriers.includes(id) && isElementShown(style, id)) ?? null);
    setTab('font');
  };
  const hide = (id) => {
    setShown(id, false);
    setSelected(null);
  };

  // Verschieben: Das Foto hat neben dem Titel keinen Platz im Fluss; sichtbar ist es dort nur mit Position oben
  const isShown = (id) => (id === 'photos' ? isElementShown(style, 'photos') && style.photoPosition === 'top' : isElementShown(style, id));
  const move = (id, direction) => {
    const next = moveElement(order, id, direction, isShown);
    if (next.join() !== order.join()) update({ order: next });
  };
  const swap = () => update({ order: swapBody(order) });
  const drop = (id, target) => {
    if (target.kind === 'side') {
      if (id === 'photos') updateStyle({ photoPosition: target.side });
    } else if (target.kind === 'swap') {
      swap();
    } else if (target.kind === 'gap') {
      const next = moveBefore(order, id, target.beforeId);
      const leavesHeader = id === 'photos' && style.photoPosition !== 'top';
      if (leavesHeader) update({ ...withStyle({ photoPosition: 'top' }), order: next });
      else if (next.join() !== order.join()) update({ order: next });
    }
  };
  const arrange = { selected: active, order, style, isShown, onMove: move, onSwap: swap };

  const applyChosenTemplate = (id) => {
    setPendingTemplate(null);
    setSelected(null);
    onChange(applyTemplate(format, id));
  };
  const chooseTemplate = (id) => {
    const customised = hasFlowCustomisations(format);
    if (id === format.template && !customised) return;
    if (customised) setPendingTemplate(id);
    else applyChosenTemplate(id);
  };

  // Escape hebt die Auswahl auf, außer eine Rückfrage liegt darüber (die schließt sich damit selbst)
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('[role="alertdialog"]')) return;
      setSelected(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [active]);

  const zoomIn = () => setZoom(ZOOM_STEPS.find((s) => s > zoomFactor + 0.001) ?? ZOOM_STEPS[ZOOM_STEPS.length - 1]);
  const zoomOut = () => setZoom([...ZOOM_STEPS].reverse().find((s) => s < zoomFactor - 0.001) ?? ZOOM_STEPS[0]);
  const onZoomFactor = useCallback((f) => setZoomFactor(f), []);
  const onPageCount = useCallback((n) => setPageCount(n), []);
  const onCurrentPage = useCallback((n) => setCurrentPage(n), []);

  let panel;
  if (shownTab === 'page') panel = <PageTab page={page} style={style} onStyle={updateStyle} onPage={updatePage} />;
  else if (shownTab === 'content') panel = <ContentTab selected={active} style={style} onStyle={updateStyle} onShown={setShown} onHide={() => hide(active)} arrange={arrange} />;
  else if (shownTab === 'template') panel = <TemplateTab activeTemplate={format.template} style={style} onTemplate={chooseTemplate} onStyle={updateStyle} />;
  else if (shownTab === 'photo') panel = <PhotoTab style={style} onStyle={updateStyle} onHide={() => hide('photos')} arrange={arrange} />;
  else {
    panel = (
      <FontTab
        styleKey={styleKey}
        styles={styles}
        templateStyles={templateStyles}
        sheetFont={style.fontFamily}
        onSelectStyle={selectStyle}
        onTextStyle={updateTextStyle}
        onReset={resetTextStyle}
        arrange={arrange}
      />
    );
  }

  return (
    <div className="tfe-root">
      <Ribbon tab={shownTab} onTab={setTab} photoSelected={active === 'photos'}>
        {panel}
      </Ribbon>
      <div className="tfe-work">
        <SheetDesk
          format={format}
          recipe={previewRecipe || SAMPLE_RECIPE}
          authorName={previewRecipe ? authorName : 'Anna'}
          selected={active}
          onSelect={select}
          zoom={zoom}
          onZoomFactor={onZoomFactor}
          pageCount={pageCount}
          onPageCount={onPageCount}
          onCurrentPage={onCurrentPage}
          onDrop={drop}
          onMoveElement={move}
        />
        <StyleAside style={style} styles={styles} order={order} activeStyle={styleKey} onSelectStyle={selectStyle} onShow={(id) => setShown(id, true)} />
      </div>
      <footer className="tfe-footer">
        <span className="tfe-pages">Seite {Math.min(currentPage, pageCount)} von {pageCount}</span>
        {footerStart}
        <span className="tfe-footer-spacer" />
        <div className="tfe-zoom" role="group" aria-label="Zoom">
          <ToolButton label="Verkleinern" disabled={zoomFactor <= ZOOM_STEPS[0] + 0.001} onClick={zoomOut}><MinusIcon size={14} /></ToolButton>
          <span className="tfe-zoom-value" aria-label="Zoomstufe">{Math.round(zoomFactor * 100)} %</span>
          <ToolButton label="Vergrößern" disabled={zoomFactor >= ZOOM_STEPS[ZOOM_STEPS.length - 1] - 0.001} onClick={zoomIn}><PlusIcon size={14} /></ToolButton>
          <ToolButton className="tfe-tb-btn--text" label="Ganze Seite" pressed={zoom === 'page'} onClick={() => setZoom('page')}>Ganze Seite</ToolButton>
        </div>
      </footer>
      {pendingTemplate && (
        <ConfirmDialog
          title={`Vorlage „${getTemplate(pendingTemplate).label}“ anwenden?`}
          message={REPLACE_MESSAGE}
          confirmLabel="Vorlage anwenden"
          confirmVariant="primary"
          onConfirm={() => applyChosenTemplate(pendingTemplate)}
          onCancel={() => setPendingTemplate(null)}
        />
      )}
    </div>
  );
}
