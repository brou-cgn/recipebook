import React, { useState } from 'react';
import { render, screen, fireEvent, within, act } from '@testing-library/react';
import TemplateFormatEditor from './TemplateFormatEditor';
import { createFlowFormat } from '../../utils/print/printFormats';
import { PRINT_TEMPLATES, getTemplateStyle } from '../../utils/print/printTemplates';

let latest;
function Harness({ initial, ...props }) {
  const [format, setFormat] = useState(initial);
  latest = format;
  return <TemplateFormatEditor format={format} onChange={setFormat} {...props} />;
}
const setup = (initial = createFlowFormat('classic'), props = {}) => render(<Harness initial={initial} {...props} />);
const block = (container, id) => container.querySelector(`.tfe-desk [data-flow-el="${id}"]`);
const select = (container, id) => fireEvent.click(block(container, id));
const tab = (name) => fireEvent.click(screen.getByRole('tab', { name }));
const tabs = () => screen.getAllByRole('tab').map((t) => t.textContent);
const activeTab = () => screen.getByRole('tab', { selected: true }).textContent;
const radio = (group, name) => within(screen.getByRole('radiogroup', { name: group })).getByRole('radio', { name });
const aside = () => screen.getByRole('complementary', { name: 'Elemente' });
const card = (name) => within(aside()).getByRole('button', { name: new RegExp(`^${name}`) });

afterEach(() => jest.restoreAllMocks());

describe('ribbon', () => {
  test('four tabs, "Schrift" first; the photo tab exists only while the photo is selected', () => {
    const { container } = setup();
    expect(tabs()).toEqual(['Schrift', 'Seite', 'Inhalt', 'Vorlage']);
    expect(activeTab()).toBe('Schrift');
    select(container, 'photos');
    expect(tabs()).toEqual(['Schrift', 'Seite', 'Inhalt', 'Vorlage', 'Foto']);
    expect(activeTab()).toBe('Foto');
    fireEvent.click(container.querySelector('.tfe-desk .ppf-sheet'));
    expect(tabs()).toEqual(['Schrift', 'Seite', 'Inhalt', 'Vorlage']);
    expect(activeTab()).toBe('Schrift');
  });

  test('clicking a tab shows its tools; arrow keys move between tabs', () => {
    setup();
    tab('Seite');
    expect(screen.getByLabelText('Papierformat')).toBeInTheDocument();
    expect(screen.queryByLabelText('Schriftart')).toBeNull();
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Seite' }), { key: 'ArrowRight' });
    expect(activeTab()).toBe('Inhalt');
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Inhalt' }), { key: 'End' });
    expect(activeTab()).toBe('Vorlage');
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Vorlage' }), { key: 'ArrowRight' });
    expect(activeTab()).toBe('Schrift');
  });

  test('selecting a text element opens "Schrift", unless "Inhalt" is open (it acts on the selection too)', () => {
    const { container } = setup();
    tab('Seite');
    select(container, 'title');
    expect(activeTab()).toBe('Schrift');
    tab('Inhalt');
    select(container, 'steps');
    expect(activeTab()).toBe('Inhalt');
    expect(screen.getByRole('button', { name: 'Zubereitung ausblenden' })).toBeEnabled();
  });
});

describe('selection', () => {
  test('nothing is selected at first; a click selects, Escape, a click on the sheet or beside it clears', () => {
    const { container } = setup();
    expect(container.querySelector('.ppf-block--selected')).toBeNull();
    select(container, 'title');
    expect(block(container, 'title')).toHaveClass('ppf-block--selected');
    fireEvent.keyDown(block(container, 'title'), { key: 'Escape' });
    expect(container.querySelector('.ppf-block--selected')).toBeNull();
    select(container, 'steps');
    fireEvent.click(screen.getByTestId('sheet-desk'));
    expect(container.querySelector('.ppf-block--selected')).toBeNull();
    select(container, 'steps');
    fireEvent.click(container.querySelector('.tfe-desk .ppf-sheet'));
    expect(container.querySelector('.ppf-block--selected')).toBeNull();
  });

  test('Escape leaves the selection alone while a confirmation dialog is open', () => {
    const { container } = setup();
    select(container, 'title');
    fireEvent.click(screen.getByLabelText('Fett'));
    tab('Vorlage');
    fireEvent.click(radio('Vorlage', /Schlicht/));
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    fireEvent.keyDown(document.activeElement || document.body, { key: 'Escape' });
    expect(block(container, 'title')).toHaveClass('ppf-block--selected');
  });

  test('the element cards in the aside select too and mark the selection', () => {
    const { container } = setup();
    fireEvent.click(card('Zutaten'));
    expect(block(container, 'ingredients')).toHaveClass('ppf-block--selected');
    expect(card('Zutaten')).toHaveAttribute('aria-pressed', 'true');
    expect(card('Titel')).toHaveAttribute('aria-pressed', 'false');
    expect(activeTab()).toBe('Schrift');
  });
});

describe('"Schrift" tab', () => {
  test('without a selection the element tools are disabled and a hint says what to do', () => {
    setup();
    expect(screen.getByText('Klicke ein Element im Blatt an, um es zu formatieren.')).toBeInTheDocument();
    expect(screen.getByLabelText('Fett')).toBeDisabled();
    expect(screen.getByLabelText('Schrift größer')).toBeDisabled();
    expect(radio('Textausrichtung', 'Mitte')).toBeDisabled();
    expect(screen.getByLabelText('Schriftart')).toBeEnabled();
  });

  test('the font applies to the whole sheet', () => {
    setup();
    fireEvent.change(screen.getByLabelText('Schriftart'), { target: { value: 'Arial, Helvetica, sans-serif' } });
    expect(latest.style.fontFamily).toBe('Arial, Helvetica, sans-serif');
    expect(latest.fontFamily).toBe('Arial, Helvetica, sans-serif');
  });

  test('size buttons change the element scale in 10 % steps within limits', () => {
    const { container } = setup();
    select(container, 'ingredients');
    expect(screen.getByText('Zutaten', { selector: '.tfe-selected-name' })).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Schrift größer'));
    fireEvent.click(screen.getByLabelText('Schrift größer'));
    expect(latest.overrides.ingredients.fontSizeScale).toBe(1.2);
    expect(screen.getByLabelText('Schriftgröße')).toHaveTextContent('120 %');
    expect(block(container, 'ingredients').style.fontSize).toBe('1.2em');
    for (let i = 0; i < 20; i += 1) fireEvent.click(screen.getByLabelText('Schrift kleiner'));
    expect(latest.overrides.ingredients.fontSizeScale).toBe(0.6);
    expect(screen.getByLabelText('Schrift kleiner')).toBeDisabled();
  });

  test('bold, italic, underline toggle on and off', () => {
    const { container } = setup();
    select(container, 'title');
    fireEvent.click(screen.getByLabelText('Fett'));
    fireEvent.click(screen.getByLabelText('Kursiv'));
    fireEvent.click(screen.getByLabelText('Unterstrichen'));
    expect(latest.overrides.title).toEqual({ fontBold: true, fontItalic: true, fontUnderline: true });
    expect(screen.getByLabelText('Fett')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByLabelText('Fett'));
    expect(latest.overrides.title.fontBold).toBeUndefined();
  });

  test('colour and alignment of an element', () => {
    const { container } = setup();
    select(container, 'metadata');
    fireEvent.click(radio('Textausrichtung', 'Rechts'));
    fireEvent.change(screen.getByLabelText('Schriftfarbe'), { target: { value: '#ff0000' } });
    expect(latest.overrides.metadata).toEqual({ textAlignH: 'right', fontColor: '#ff0000' });
    expect(block(container, 'metadata').style.textAlign).toBe('right');
  });

  test('the alignment of the title is the title alignment of the format, author/date and infos follow it', () => {
    const { container } = setup({ ...createFlowFormat('classic'), overrides: { title: { textAlignH: 'right', fontBold: true } } });
    select(container, 'title');
    expect(radio('Textausrichtung', 'Rechts')).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(radio('Textausrichtung', 'Links'));
    expect(latest.style.titleAlign).toBe('left');
    expect(latest.overrides.title).toEqual({ fontBold: true });
    expect(container.querySelector('.tfe-desk .ppf-sheet').style.getPropertyValue('--ppf-title-align')).toBe('left');
    select(container, 'authorDate');
    expect(radio('Textausrichtung', 'Links')).toHaveAttribute('aria-checked', 'true');
  });

  test('reset removes the formatting of that element only and is offered only when there is something', () => {
    const { container } = setup();
    select(container, 'title');
    expect(screen.queryByLabelText(/zurücksetzen/)).toBeNull();
    fireEvent.click(screen.getByLabelText('Fett'));
    select(container, 'steps');
    fireEvent.click(screen.getByLabelText('Kursiv'));
    fireEvent.click(screen.getByLabelText('Formatierung von Zubereitung zurücksetzen'));
    expect(latest.overrides).toEqual({ title: { fontBold: true } });
  });
});

describe('"Seite" tab', () => {
  test('paper preset keeps the orientation; orientation keeps the paper', () => {
    setup();
    tab('Seite');
    fireEvent.change(screen.getByLabelText('Papierformat'), { target: { value: 'a5' } });
    expect([latest.pageWidthCm, latest.pageHeightCm, latest.orientation]).toEqual([14.8, 21, 'portrait']);
    fireEvent.click(radio('Ausrichtung', 'Quer'));
    expect([latest.pageWidthCm, latest.pageHeightCm, latest.orientation]).toEqual([21, 14.8, 'landscape']);
    fireEvent.change(screen.getByLabelText('Papierformat'), { target: { value: 'a4' } });
    expect([latest.pageWidthCm, latest.pageHeightCm]).toEqual([29.7, 21]);
  });

  test('custom paper size shows the size fields', () => {
    setup({ ...createFlowFormat('classic'), pageWidthCm: 12, pageHeightCm: 18 });
    tab('Seite');
    expect(screen.getByLabelText('Papierformat')).toHaveValue('custom');
    fireEvent.change(screen.getByLabelText('Seitenbreite in cm'), { target: { value: '13' } });
    expect(latest.pageWidthCm).toBe(13);
  });

  test('page margin is clamped to 0..5 cm', () => {
    setup();
    tab('Seite');
    fireEvent.change(screen.getByLabelText('Seitenrand'), { target: { value: '9' } });
    expect(latest.style.marginCm).toBe(5);
    fireEvent.change(screen.getByLabelText('Seitenrand'), { target: { value: '-1' } });
    expect(latest.style.marginCm).toBe(0);
  });

  test('base size, spacing and columns; the preview follows', () => {
    const { container } = setup();
    tab('Seite');
    fireEvent.click(radio('Schriftgröße', 'Groß'));
    fireEvent.click(radio('Abstände', 'Luftig'));
    fireEvent.click(radio('Zutaten und Zubereitung', 'Untereinander'));
    expect(latest.style).toMatchObject({ baseSize: 'l', spacing: 'airy', columns: 'one' });
    expect(container.querySelector('.tfe-desk .ppf-sheet').style.fontSize).toBe('17px');
    expect(container.querySelector('.tfe-desk .ppf-body--one')).not.toBeNull();
  });
});

describe('"Inhalt" tab', () => {
  test('element checkboxes, infos line and tinted ingredients', () => {
    const { container } = setup();
    tab('Inhalt');
    fireEvent.click(screen.getByLabelText('Autor & Datum'));
    fireEvent.click(radio('Infos-Zeile', 'Schlicht'));
    fireEvent.click(screen.getByLabelText('farbig hinterlegen'));
    expect(latest.style).toMatchObject({ tintIngredients: true, metadataStyle: 'plain' });
    expect(latest.style.show.authorDate).toBe(false);
    expect(block(container, 'authorDate')).toBeNull();
  });

  test('"Fotos" counts a photo at position "none" as hidden and brings it back on top', () => {
    const { container } = setup({ ...createFlowFormat('classic'), style: { ...getTemplateStyle('classic'), photoPosition: 'none' } });
    tab('Inhalt');
    expect(screen.getByLabelText('Fotos')).not.toBeChecked();
    expect(block(container, 'photos')).toBeNull();
    fireEvent.click(screen.getByLabelText('Fotos'));
    expect(latest.style.photoPosition).toBe('top');
    expect(latest.style.show.photos).toBe(true);
    expect(block(container, 'photos')).not.toBeNull();
  });

  test('"Ausblenden" hides the selected element, clears the selection and keeps it restorable', () => {
    const { container } = setup();
    tab('Inhalt');
    expect(screen.getByRole('button', { name: 'Ausblenden' })).toBeDisabled();
    select(container, 'authorDate');
    fireEvent.click(screen.getByRole('button', { name: 'Autor & Datum ausblenden' }));
    expect(latest.style.show.authorDate).toBe(false);
    expect(block(container, 'authorDate')).toBeNull();
    expect(container.querySelector('.ppf-block--selected')).toBeNull();
    fireEvent.click(screen.getByLabelText('Autor & Datum'));
    expect(block(container, 'authorDate')).not.toBeNull();
  });

  test('a hidden element can not stay selected', () => {
    const { container } = setup();
    select(container, 'steps');
    tab('Inhalt');
    fireEvent.click(screen.getByLabelText('Zubereitung', { selector: 'input' }));
    expect(container.querySelector('.ppf-block--selected')).toBeNull();
    expect(block(container, 'steps')).toBeNull();
  });
});

describe('"Vorlage" tab', () => {
  test('offers every template with the active one marked', () => {
    setup(createFlowFormat('card'));
    tab('Vorlage');
    const gallery = screen.getByRole('radiogroup', { name: 'Vorlage' });
    expect(within(gallery).getAllByRole('radio')).toHaveLength(PRINT_TEMPLATES.length);
    expect(within(gallery).getByRole('radio', { name: /Karte/ })).toHaveAttribute('aria-checked', 'true');
    expect(within(gallery).getByRole('radio', { name: /Klassisch/ })).toHaveAttribute('aria-checked', 'false');
  });

  test('choosing a template without own changes applies it directly', () => {
    const confirm = jest.spyOn(window, 'confirm');
    setup();
    tab('Vorlage');
    fireEvent.click(radio('Vorlage', /Kompakt/));
    expect(confirm).not.toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(latest.template).toBe('compact');
    expect(latest.style).toEqual(getTemplateStyle('compact'));
  });

  test('own changes are only replaced after confirmation in the in-app dialog', () => {
    setup();
    tab('Seite');
    fireEvent.click(radio('Schriftgröße', 'Groß'));
    tab('Vorlage');
    fireEvent.click(radio('Vorlage', /Schlicht/));
    const dialog = screen.getByRole('alertdialog', { name: 'Vorlage „Schlicht“ anwenden?' });
    expect(dialog).toHaveTextContent('Die Vorlage ersetzt deine bisherigen Einstellungen für dieses Format.');
    expect(latest.template).toBe('classic');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Abbrechen' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(latest.style.baseSize).toBe('l');

    fireEvent.click(radio('Vorlage', /Schlicht/));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Vorlage anwenden' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(latest.template).toBe('minimal');
    expect(latest.style.baseSize).toBe('m');
  });

  test('the dialog also asks when the active template is chosen again to drop own changes', () => {
    setup();
    tab('Seite');
    fireEvent.click(radio('Schriftgröße', 'Groß'));
    tab('Vorlage');
    fireEvent.click(radio('Vorlage', /Klassisch/));
    fireEvent.click(within(screen.getByRole('alertdialog', { name: 'Vorlage „Klassisch“ anwenden?' })).getByRole('button', { name: 'Vorlage anwenden' }));
    expect(latest.style).toEqual(getTemplateStyle('classic'));
  });

  test('applying a template keeps name, photo limit and page size', () => {
    setup({ ...createFlowFormat('classic'), name: 'Mein Format', maxPhotos: 2, pageWidthCm: 14.8, pageHeightCm: 21 });
    tab('Vorlage');
    fireEvent.click(radio('Vorlage', /Foto groß/));
    expect(latest).toMatchObject({ name: 'Mein Format', maxPhotos: 2, pageWidthCm: 14.8, pageHeightCm: 21, template: 'photo' });
  });

  test('accent colour and heading style', () => {
    const { container } = setup();
    tab('Vorlage');
    fireEvent.change(screen.getByLabelText('Akzentfarbe'), { target: { value: '#112233' } });
    fireEvent.click(radio('Überschriften', 'Farbbalken'));
    expect(latest.style).toMatchObject({ accent: '#112233', headingStyle: 'bar' });
    expect(container.querySelector('.tfe-desk .ppf-content')).toHaveAttribute('data-heading', 'bar');
  });
});

describe('"Foto" tab', () => {
  test('position, size, aspect ratio and count of the selected photo', () => {
    const { container } = setup();
    select(container, 'photos');
    fireEvent.click(radio('Position', 'Links'));
    fireEvent.click(radio('Größe', 'Mittel'));
    fireEvent.change(screen.getByLabelText('Seitenverhältnis'), { target: { value: '3/2' } });
    fireEvent.change(screen.getByLabelText('Anzahl Fotos'), { target: { value: '2' } });
    expect(latest.style).toMatchObject({ photoPosition: 'left', photoSize: 'm', photoAspect: '3/2', photoCount: 2 });
    expect(container.querySelector('.tfe-desk .ppf-header--left')).not.toBeNull();
  });

  test('"Ohne Foto" and "Ausblenden" remove the photo, the tab closes, the aside offers it back', () => {
    const { container } = setup();
    select(container, 'photos');
    fireEvent.click(radio('Position', 'Ohne Foto'));
    expect(latest.style.photoPosition).toBe('none');
    expect(block(container, 'photos')).toBeNull();
    expect(tabs()).not.toContain('Foto');
    expect(activeTab()).toBe('Schrift');
    fireEvent.click(within(aside()).getByRole('button', { name: 'Fotos einblenden' }));
    expect(latest.style.photoPosition).toBe('top');
    select(container, 'photos');
    fireEvent.click(screen.getByRole('button', { name: 'Fotos ausblenden' }));
    expect(latest.style.show.photos).toBe(false);
    expect(block(container, 'photos')).toBeNull();
  });
});

describe('aside', () => {
  test('lists the shown elements in sheet order and the hidden ones with "Einblenden"', () => {
    setup({ ...createFlowFormat('classic'), style: { ...getTemplateStyle('classic'), show: { ...getTemplateStyle('classic').show, authorDate: false, steps: false } } });
    const shown = within(aside()).getAllByRole('button').filter((b) => b.classList.contains('tfe-card')).map((b) => b.querySelector('.tfe-card-name').textContent);
    expect(shown).toEqual(['Titel', 'Fotos', 'Infos', 'Zutaten']);
    expect(within(aside()).getByText('Ausgeblendet')).toBeInTheDocument();
    fireEvent.click(within(aside()).getByRole('button', { name: 'Zubereitung einblenden' }));
    expect(latest.style.show.steps).toBe(true);
    expect(within(aside()).queryByRole('button', { name: 'Zubereitung einblenden' })).toBeNull();
    expect(within(aside()).getByRole('button', { name: 'Autor & Datum einblenden' })).toBeInTheDocument();
  });

  test('describes the formatting of each element in words', () => {
    const { container } = setup({ ...createFlowFormat('card'), overrides: { title: { fontBold: true, fontSizeScale: 1.2 } } });
    expect(card('Titel')).toHaveTextContent('fett · 120 % · links');
    expect(card('Fotos')).toHaveTextContent('links · mittel · 1 Foto');
    expect(card('Zutaten')).toHaveTextContent('links · farbig hinterlegt');
    expect(card('Infos')).toHaveTextContent('links · mit linien');
    select(container, 'steps');
    fireEvent.click(screen.getByLabelText('Kursiv'));
    expect(card('Zubereitung')).toHaveTextContent('kursiv · links');
  });
});

describe('moving elements (Stufe 6)', () => {
  const sheetIds = (container) => Array.from(container.querySelectorAll('.tfe-desk [data-flow-el]')).map((n) => n.dataset.flowEl);
  const asideNames = () => within(aside()).getAllByRole('button').filter((b) => b.classList.contains('tfe-card')).map((b) => b.querySelector('.tfe-card-name').textContent);
  const button = (name) => screen.getByRole('button', { name });
  const rect = (left, top, right, bottom) => ({ left, top, right, bottom, width: right - left, height: bottom - top, x: left, y: top });
  // Das Blatt in jsdom vermessen: Einheiten 100 hoch untereinander, das Paar links und rechts, die Zonen am Rand der Titelzeile
  const layout = (container) => {
    const units = Array.from(container.querySelectorAll('.tfe-desk [data-flow-unit]'));
    units.forEach((u, i) => { u.getBoundingClientRect = () => rect(0, i * 100, 500, i * 100 + 100); });
    const body = container.querySelector('.tfe-desk .ppf-body');
    if (body) {
      const i = units.indexOf(body);
      Array.from(body.children).forEach((c, k) => { c.getBoundingClientRect = () => rect(k * 250, i * 100, k * 250 + 250, i * 100 + 100); });
    }
    container.querySelectorAll('.tfe-desk [data-drop-side]').forEach((z) => {
      const i = units.indexOf(z.closest('[data-flow-unit]'));
      z.getBoundingClientRect = () => (z.dataset.dropSide === 'left' ? rect(0, i * 100, 100, i * 100 + 100) : rect(400, i * 100, 500, i * 100 + 100));
    });
  };
  // jsdom kennt keine PointerEvents: ein Event mit den Koordinaten reicht dem Hook (am Dokument, darum act)
  const pointer = (type, x, y) => {
    const e = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(e, { clientX: x, clientY: y });
    act(() => { document.dispatchEvent(e); });
  };
  const grab = (container, id) => {
    select(container, id);
    fireEvent.pointerDown(container.querySelector('.tfe-desk .ppf-grip'), { button: 0 });
    layout(container);
  };

  test('"Nach oben" and "Nach unten" move the selected element; the ends are disabled; the sheet and the aside follow', () => {
    const { container } = setup();
    select(container, 'metadata');
    expect(activeTab()).toBe('Schrift');
    fireEvent.click(button('Infos nach oben'));
    expect(latest.order).toEqual(['title', 'photos', 'metadata', 'authorDate', 'ingredients', 'steps']);
    expect(sheetIds(container)).toEqual(['title', 'photos', 'metadata', 'authorDate', 'ingredients', 'steps']);
    expect(asideNames()).toEqual(['Titel', 'Fotos', 'Infos', 'Autor & Datum', 'Zutaten', 'Zubereitung']);
    fireEvent.click(button('Infos nach oben'));
    fireEvent.click(button('Infos nach oben'));
    expect(latest.order[0]).toBe('metadata');
    expect(button('Infos nach oben')).toBeDisabled();
    expect(button('Infos nach unten')).toBeEnabled();
    tab('Inhalt');
    fireEvent.click(button('Infos nach unten'));
    expect(latest.order).toEqual(['title', 'metadata', 'photos', 'authorDate', 'ingredients', 'steps']);
    expect(block(container, 'metadata')).toHaveClass('ppf-block--selected');
  });

  test('hidden elements are skipped when moving', () => {
    const { container } = setup();
    tab('Inhalt');
    fireEvent.click(screen.getByLabelText('Fotos'));
    select(container, 'title');
    fireEvent.click(button('Titel nach unten'));
    expect(latest.order).toEqual(['photos', 'authorDate', 'title', 'metadata', 'ingredients', 'steps']);
  });

  test('ingredients and steps: the first step swaps the sides, then the pair moves; "Seiten tauschen" needs two columns', () => {
    const { container } = setup();
    select(container, 'steps');
    expect(button('Zubereitung nach unten')).toBeDisabled();
    fireEvent.click(button('Zubereitung nach oben'));
    expect(latest.order).toEqual(['title', 'photos', 'authorDate', 'metadata', 'steps', 'ingredients']);
    expect(container.querySelector('.tfe-desk .ppf-body').children[0]).toHaveAttribute('data-flow-el', 'steps');
    fireEvent.click(button('Zubereitung nach oben'));
    expect(latest.order).toEqual(['title', 'photos', 'authorDate', 'steps', 'ingredients', 'metadata']);
    fireEvent.click(button('Seiten tauschen'));
    expect(latest.order).toEqual(['title', 'photos', 'authorDate', 'ingredients', 'steps', 'metadata']);
    tab('Seite');
    fireEvent.click(radio('Zutaten und Zubereitung', 'Untereinander'));
    select(container, 'steps');
    expect(screen.queryByRole('button', { name: 'Seiten tauschen' })).toBeNull();
    expect(button('Zubereitung nach oben')).toBeEnabled();
  });

  test('the photo beside the title has no place in the flow: up and down are disabled, the position decides', () => {
    const { container } = setup(createFlowFormat('card'));
    select(container, 'photos');
    expect(activeTab()).toBe('Foto');
    expect(button('Fotos nach oben')).toBeDisabled();
    expect(button('Fotos nach unten')).toBeDisabled();
    fireEvent.click(radio('Position', 'Oben'));
    expect(button('Fotos nach unten')).toBeEnabled();
    fireEvent.click(button('Fotos nach unten'));
    expect(latest.order).toEqual(['title', 'authorDate', 'photos', 'metadata', 'ingredients', 'steps']);
  });

  test('Alt+Arrow in the sheet moves the focused element', () => {
    const { container } = setup();
    fireEvent.keyDown(block(container, 'authorDate'), { key: 'ArrowUp', altKey: true });
    expect(latest.order).toEqual(['title', 'authorDate', 'photos', 'metadata', 'ingredients', 'steps']);
    fireEvent.keyDown(block(container, 'title'), { key: 'ArrowUp', altKey: true });
    expect(latest.order).toEqual(['title', 'authorDate', 'photos', 'metadata', 'ingredients', 'steps']);
  });

  test('dragging the grip shows the drop line at the aimed gap and drops the element there; the selection stays', () => {
    const { container } = setup();
    grab(container, 'metadata');
    expect(block(container, 'metadata')).toHaveClass('ppf-block--dragging');
    expect(container.querySelector('.tfe-desk .ppf-drop-line')).toBeNull();
    pointer('pointermove', 250, 120);
    const line = container.querySelector('.tfe-desk .ppf-drop-line');
    expect(line).toHaveTextContent('Hier ablegen');
    expect(line.nextElementSibling).toHaveAttribute('data-flow-first', 'photos');
    // Die Lücken direkt um das Element selbst sind kein Ziel
    pointer('pointermove', 250, 320);
    expect(container.querySelector('.tfe-desk .ppf-drop-line')).toBeNull();
    pointer('pointermove', 250, 120);
    pointer('pointerup', 250, 120);
    expect(latest.order).toEqual(['title', 'metadata', 'photos', 'authorDate', 'ingredients', 'steps']);
    expect(container.querySelector('.tfe-desk .ppf-drop-line')).toBeNull();
    expect(block(container, 'metadata')).toHaveClass('ppf-block--selected');
    // Der Klick, der auf das Loslassen folgt, hebt die Auswahl nicht auf
    fireEvent.click(screen.getByTestId('sheet-desk'));
    expect(block(container, 'metadata')).toHaveClass('ppf-block--selected');
  });

  test('dropping below the last unit puts the element at the end', () => {
    const { container } = setup();
    grab(container, 'title');
    pointer('pointermove', 250, 480);
    expect(container.querySelector('.tfe-desk .ppf-drop-line').previousElementSibling).toHaveClass('ppf-body');
    pointer('pointerup', 250, 480);
    expect(latest.order).toEqual(['photos', 'authorDate', 'metadata', 'ingredients', 'steps', 'title']);
  });

  test('the photo can be dropped beside the title and dragged back into the flow', () => {
    const { container } = setup();
    grab(container, 'photos');
    expect(container.querySelectorAll('.tfe-desk .ppf-drop-zone')).toHaveLength(2);
    pointer('pointermove', 450, 50);
    expect(container.querySelector('.tfe-desk [data-drop-side="right"]')).toHaveClass('ppf-drop-zone--active');
    expect(container.querySelector('.tfe-desk .ppf-drop-line')).toBeNull();
    pointer('pointerup', 450, 50);
    expect(latest.style.photoPosition).toBe('right');
    expect(container.querySelector('.tfe-desk .ppf-header--right')).not.toBeNull();
    expect(container.querySelector('.tfe-desk .ppf-drop-zone')).toBeNull();
    // zurück in den Fluss, vor Zutaten und Zubereitung: Position oben, Platz laut Ablage
    grab(container, 'photos');
    pointer('pointermove', 250, 120);
    pointer('pointerup', 250, 120);
    expect(latest.style.photoPosition).toBe('top');
    expect(latest.order).toEqual(['title', 'authorDate', 'metadata', 'photos', 'ingredients', 'steps']);
    expect(sheetIds(container)).toEqual(['title', 'authorDate', 'metadata', 'photos', 'ingredients', 'steps']);
  });

  test('dropping ingredients on the steps swaps the sides', () => {
    const { container } = setup();
    grab(container, 'ingredients');
    pointer('pointermove', 400, 450);
    expect(block(container, 'steps')).toHaveClass('ppf-block--swap-target');
    pointer('pointerup', 400, 450);
    expect(latest.order).toEqual(['title', 'photos', 'authorDate', 'metadata', 'steps', 'ingredients']);
    expect(block(container, 'steps')).not.toHaveClass('ppf-block--swap-target');
  });

  test('Escape cancels the drag and keeps the selection; releasing without a target changes nothing', () => {
    const { container } = setup();
    grab(container, 'title');
    pointer('pointermove', 250, 250);
    expect(container.querySelector('.tfe-desk .ppf-drop-line')).not.toBeNull();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(container.querySelector('.tfe-desk .ppf-drop-line')).toBeNull();
    expect(block(container, 'title')).toHaveClass('ppf-block--selected');
    pointer('pointerup', 250, 250);
    expect(latest.order).toEqual(['title', 'photos', 'authorDate', 'metadata', 'ingredients', 'steps']);
    grab(container, 'title');
    pointer('pointermove', 250, 50);
    pointer('pointerup', 250, 50);
    expect(latest.order).toEqual(['title', 'photos', 'authorDate', 'metadata', 'ingredients', 'steps']);
  });

  test('a changed order counts as an own change: a template asks before it resets the order', () => {
    const { container } = setup();
    select(container, 'metadata');
    fireEvent.click(button('Infos nach oben'));
    tab('Vorlage');
    fireEvent.click(radio('Vorlage', /Schlicht/));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Vorlage anwenden' }));
    expect(latest.template).toBe('minimal');
    expect(latest.order).toEqual(['title', 'photos', 'authorDate', 'metadata', 'ingredients', 'steps']);
  });
});

describe('desk, zoom and pages', () => {
  test('starts with the whole page; − and + step through the zoom levels, "Ganze Seite" goes back', () => {
    setup();
    const value = () => screen.getByLabelText('Zoomstufe').textContent;
    expect(screen.getByRole('button', { name: 'Ganze Seite' })).toHaveAttribute('aria-pressed', 'true');
    expect(value()).toBe('100 %'); // ohne gemessenen Tisch (jsdom) gilt 100 %
    fireEvent.click(screen.getByLabelText('Vergrößern'));
    expect(value()).toBe('125 %');
    expect(screen.getByRole('button', { name: 'Ganze Seite' })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(screen.getByLabelText('Verkleinern'));
    fireEvent.click(screen.getByLabelText('Verkleinern'));
    expect(value()).toBe('90 %');
    expect(screen.getByTestId('sheet-desk').querySelector('.tfe-sheet-wrap').style.getPropertyValue('--tfe-sheet-w')).toBe(`${Math.round(21 * (96 / 2.54) * 0.9)}px`);
    for (let i = 0; i < 12; i += 1) fireEvent.click(screen.getByLabelText('Verkleinern'));
    expect(value()).toBe('25 %');
    expect(screen.getByLabelText('Verkleinern')).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Ganze Seite' }));
    expect(value()).toBe('100 %');
  });

  test('the footer shows the page and the page count of the sheet', () => {
    const spy = jest.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(3000);
    setup();
    expect(screen.getByText('Seite 1 von 3')).toBeInTheDocument();
    expect(screen.queryByRole('status')).toBeNull(); // die Zeile „3 Seiten“ der Vorschau entfällt hier
    spy.mockReturnValue(500);
    tab('Seite');
    fireEvent.click(radio('Abstände', 'Eng'));
    expect(screen.getByText('Seite 1 von 1')).toBeInTheDocument();
  });

  test('footerStart is placed in the footer next to the page number', () => {
    setup(createFlowFormat('classic'), { footerStart: <span>Vorschau mit X</span> });
    expect(screen.getByText('Vorschau mit X').closest('.tfe-footer')).not.toBeNull();
  });
});

describe('preview recipe', () => {
  test('uses the built-in sample recipe by default', () => {
    const { container } = setup();
    expect(block(container, 'title')).toHaveTextContent('Spaghetti Bolognese');
    expect(block(container, 'authorDate')).toHaveTextContent('Von Anna');
  });

  test('uses the chosen recipe when given', () => {
    const { container } = setup(createFlowFormat('classic'), { previewRecipe: { id: 'x', title: 'Mein Rezept' }, authorName: 'Ben' });
    expect(block(container, 'title')).toHaveTextContent('Mein Rezept');
    expect(block(container, 'authorDate')).toHaveTextContent('Von Ben');
  });
});
