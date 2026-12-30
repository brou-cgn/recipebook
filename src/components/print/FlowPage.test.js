import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import PrintPage from './PrintPage';
import { createFlowFormat } from '../../utils/print/printFormats';

const recipe = {
  id: 'r1', title: 'Spaghetti', portionen: 2, kochdauer: 25, schwierigkeit: 3, kulinarik: ['Italienisch'],
  createdAt: new Date(2025, 0, 2),
  images: [{ url: 'one.jpg', isDefault: true }, { url: 'two.jpg' }, { url: 'three.jpg' }],
  ingredients: [{ type: 'heading', text: 'Sauce' }, '200 g Tomaten', '1 Zwiebel'],
  steps: ['Kochen', { type: 'heading', text: 'Anrichten' }, 'Servieren'],
};

const flow = (style = {}, extra = {}) => {
  const f = createFlowFormat('classic');
  return { ...f, style: { ...f.style, ...style }, ...extra };
};
const ids = (container) => Array.from(container.querySelectorAll('[data-flow-el]')).map((n) => n.dataset.flowEl);
const el = (container, id) => container.querySelector(`[data-flow-el="${id}"]`);

describe('entry point', () => {
  test('PrintPage always renders the flow layout, also for a format without template data', () => {
    const { container, rerender } = render(<PrintPage recipe={recipe} format={flow()} mode="print" />);
    expect(container.querySelector('.ppf-sheet')).not.toBeNull();
    expect(container.querySelector('.ppv-element')).toBeNull();
    rerender(<PrintPage recipe={recipe} format={{ id: 'x', orientation: 'portrait' }} mode="print" />);
    expect(container.querySelector('.ppf-sheet')).not.toBeNull();
    expect(container.querySelector('.ppv-element')).toBeNull();
  });

  test('renders nothing without recipe or format', () => {
    expect(render(<PrintPage recipe={null} format={flow()} />).container).toBeEmptyDOMElement();
    expect(render(<PrintPage recipe={recipe} format={null} />).container).toBeEmptyDOMElement();
  });
});

describe('content and order', () => {
  test('classic: title, photo, author/date, metadata, then ingredients and steps', () => {
    const { container } = render(<PrintPage recipe={recipe} format={flow()} authorName="Anna" mode="print" />);
    expect(ids(container)).toEqual(['title', 'photos', 'authorDate', 'metadata', 'ingredients', 'steps']);
    expect(el(container, 'authorDate')).toHaveTextContent('Von Anna erstellt am 2.1.2025');
    expect(el(container, 'metadata')).toHaveTextContent('Italienisch');
    expect(el(container, 'metadata')).toHaveTextContent('2 Portionen');
  });

  test('scaled ingredients, inline headings and all list items (no truncation)', () => {
    const long = { ...recipe, ingredients: Array.from({ length: 40 }, (_, i) => `${i + 1} Zutat`), steps: Array.from({ length: 25 }, (_, i) => `Schritt ${i}`) };
    const { container } = render(<PrintPage recipe={long} format={flow()} servings={4} mode="print" />);
    expect(within(el(container, 'ingredients')).getByText('Zutaten für 4 Portionen')).toBeInTheDocument();
    expect(within(el(container, 'steps')).getByText('Zubereitung')).toBeInTheDocument();
    expect(el(container, 'ingredients').querySelectorAll('li')).toHaveLength(40);
    expect(el(container, 'steps').querySelectorAll('li')).toHaveLength(25);
  });

  test('steps are numbered as in the recipe view: 1.1, 2.1 with more than one heading, else 1, 2', () => {
    const marks = (steps) => {
      const { container } = render(<PrintPage recipe={{ ...recipe, steps }} format={flow()} mode="print" />);
      const list = el(container, 'steps').querySelector('ol');
      return [list.classList.contains('ppv-el-steps-list--gegliedert'), ...Array.from(list.children, (li) => li.getAttribute('value') || li.style.listStyleType)];
    };
    expect(marks(recipe.steps)).toEqual([false, '1', '', '2']);
    expect(marks([{ type: 'heading', text: 'Sauce' }, 'Kochen', 'Würzen', { type: 'heading', text: 'Anrichten' }, 'Servieren']))
      .toEqual([true, '', '"1.1. "', '"1.2. "', '', '"2.1. "']);
  });

  test('elements can be hidden individually; hiding both columns removes the body', () => {
    const { container } = render(<PrintPage recipe={recipe} format={flow({ show: { title: false, metadata: false, photos: false, steps: false, ingredients: true, authorDate: true } })} mode="print" />);
    expect(ids(container)).toEqual(['authorDate', 'ingredients']);
    expect(container.querySelector('.ppf-body--one')).not.toBeNull();
    const none = render(<PrintPage recipe={recipe} format={flow({ show: { ingredients: false, steps: false } })} mode="print" />);
    expect(none.container.querySelector('.ppf-body')).toBeNull();
  });
});

describe('stored order (Stufe 6)', () => {
  test('the elements follow the order of the format; ingredients and steps stay one body', () => {
    const { container } = render(<PrintPage recipe={recipe} format={flow({}, { order: ['metadata', 'steps', 'ingredients', 'photos', 'title', 'authorDate'] })} mode="print" />);
    expect(ids(container)).toEqual(['metadata', 'steps', 'ingredients', 'photos', 'title', 'authorDate']);
    const body = container.querySelector('.ppf-body');
    expect(body.children[0]).toHaveAttribute('data-flow-el', 'steps');
    expect(body.children[1]).toHaveAttribute('data-flow-el', 'ingredients');
    expect(body.previousElementSibling).toHaveAttribute('data-flow-el', 'metadata');
  });

  test('every top-level unit carries its index and first element for the drag', () => {
    const { container } = render(<PrintPage recipe={recipe} format={flow()} mode="print" />);
    const units = Array.from(container.querySelectorAll('[data-flow-unit]'));
    expect(units.map((u) => u.dataset.flowUnit)).toEqual(['0', '1', '2', '3', '4']);
    expect(units.map((u) => u.dataset.flowFirst)).toEqual(['title', 'photos', 'authorDate', 'metadata', 'ingredients']);
    expect(container.querySelector('[data-flow-el="steps"][data-flow-unit]')).toBeNull();
  });

  test('with the photo beside the title, the run of header elements shares the grid; other elements keep their place', () => {
    const { container } = render(<PrintPage recipe={recipe} format={flow({ photoPosition: 'left' }, { order: ['ingredients', 'steps', 'title', 'metadata', 'photos', 'authorDate'] })} mode="print" />);
    const header = container.querySelector('.ppf-header--left');
    expect(header).not.toBeNull();
    expect(header.previousElementSibling).toHaveClass('ppf-body');
    expect(Array.from(header.querySelectorAll('[data-flow-el]')).map((n) => n.dataset.flowEl)).toEqual(['photos', 'title', 'metadata', 'authorDate']);
    expect(header.dataset.flowFirst).toBe('title');
    expect(container.querySelector('[data-flow-unit="1"]')).toBe(header);
  });

  test('a header unit split by the body stays in two parts: only the first run joins the photo', () => {
    const { container } = render(<PrintPage recipe={recipe} format={flow({ photoPosition: 'right' }, { order: ['title', 'ingredients', 'steps', 'authorDate', 'metadata', 'photos'] })} mode="print" />);
    const header = container.querySelector('.ppf-header--right');
    expect(Array.from(header.querySelectorAll('[data-flow-el]')).map((n) => n.dataset.flowEl)).toEqual(['photos', 'title']);
    expect(ids(container)).toEqual(['photos', 'title', 'ingredients', 'steps', 'authorDate', 'metadata']);
  });

  test('no header element shown: the photo at the side stands in the flow where its order says', () => {
    const { container } = render(<PrintPage recipe={recipe} format={flow({ photoPosition: 'left', show: { title: false, authorDate: false, metadata: false } })} mode="print" />);
    expect(container.querySelector('.ppf-header')).toBeNull();
    expect(ids(container)).toEqual(['photos', 'ingredients', 'steps']);
  });
});

describe('moving in the editor (Stufe 6)', () => {
  const interactive = (props) => render(<PrintPage recipe={recipe} format={flow()} onSelectElement={() => {}} {...props} />);

  test('the grip stands only at the selected element and starts the drag on pointerdown without selecting', () => {
    const onGrip = jest.fn();
    const onSelect = jest.fn();
    const { container } = interactive({ selectedElement: 'metadata', onGrip, onSelectElement: onSelect });
    const grips = container.querySelectorAll('.ppf-grip');
    expect(grips).toHaveLength(1);
    expect(grips[0]).toHaveAccessibleName('Infos verschieben');
    expect(el(container, 'metadata')).toContainElement(grips[0]);
    fireEvent.pointerDown(grips[0], { button: 0 });
    expect(onGrip).toHaveBeenCalledWith('metadata', expect.anything());
    fireEvent.click(grips[0]);
    expect(onSelect).not.toHaveBeenCalled();
  });

  test('no grip without onGrip, in print, in thumbnails or without a selection', () => {
    expect(interactive({ selectedElement: 'title' }).container.querySelector('.ppf-grip')).toBeNull();
    expect(interactive({ selectedElement: 'title', onGrip: () => {}, thumbnail: true }).container.querySelector('.ppf-grip')).toBeNull();
    expect(interactive({ onGrip: () => {} }).container.querySelector('.ppf-grip')).toBeNull();
    expect(render(<PrintPage recipe={recipe} format={flow()} mode="print" selectedElement="title" onGrip={() => {}} />).container.querySelector('.ppf-grip')).toBeNull();
  });

  test('Alt+ArrowUp/ArrowDown on a focused element moves it; plain arrows do nothing', () => {
    const onMove = jest.fn();
    const { container } = interactive({ onMoveElement: onMove });
    fireEvent.keyDown(el(container, 'metadata'), { key: 'ArrowUp', altKey: true });
    expect(onMove).toHaveBeenLastCalledWith('metadata', -1);
    fireEvent.keyDown(el(container, 'steps'), { key: 'ArrowDown', altKey: true });
    expect(onMove).toHaveBeenLastCalledWith('steps', 1);
    fireEvent.keyDown(el(container, 'title'), { key: 'ArrowDown' });
    expect(onMove).toHaveBeenCalledTimes(2);
  });

  test('while dragging, the element is dimmed and the drop line marks the gap', () => {
    const { container } = interactive({ dragging: 'metadata', dropTarget: { kind: 'gap', index: 1 } });
    expect(el(container, 'metadata')).toHaveClass('ppf-block--dragging');
    const line = container.querySelector('.ppf-drop-line');
    expect(line).toHaveTextContent('Hier ablegen');
    expect(line.nextElementSibling).toHaveAttribute('data-flow-unit', '1');
    expect(container.querySelector('.ppf-drop-zone')).toBeNull();
  });

  test('the drop line after the last unit', () => {
    const { container } = interactive({ dragging: 'title', dropTarget: { kind: 'gap', index: 5 } });
    const line = container.querySelector('.ppf-drop-line');
    expect(line.previousElementSibling).toHaveClass('ppf-body');
    expect(line.nextElementSibling).toBeNull();
  });

  test('dragging the photo shows the two zones beside the title, the aimed one highlighted', () => {
    const { container } = interactive({ dragging: 'photos', dropTarget: { kind: 'side', side: 'right' } });
    const zones = container.querySelectorAll('.ppf-drop-zone');
    expect(Array.from(zones).map((z) => z.dataset.dropSide)).toEqual(['left', 'right']);
    expect(zones[0]).toHaveTextContent('Foto links neben den Titel');
    expect(zones[1]).toHaveTextContent('Foto rechts neben den Titel');
    expect(zones[1]).toHaveClass('ppf-drop-zone--active');
    expect(zones[0]).not.toHaveClass('ppf-drop-zone--active');
    expect(container.querySelector('.ppf-title-row')).toHaveAttribute('data-flow-first', 'title');
    expect(container.querySelector('.ppf-drop-line')).toBeNull();
  });

  test('dragging one half of the pair onto the other marks the partner with "Seiten tauschen"', () => {
    const { container } = interactive({ dragging: 'ingredients', dropTarget: { kind: 'swap' } });
    expect(el(container, 'steps')).toHaveClass('ppf-block--swap-target');
    expect(el(container, 'steps')).toHaveAttribute('data-swap-label', 'Seiten tauschen');
    expect(el(container, 'ingredients')).not.toHaveClass('ppf-block--swap-target');
  });
});

describe('photos', () => {
  test('position none shows no photo area', () => {
    const { container } = render(<PrintPage recipe={recipe} format={flow({ photoPosition: 'none' })} mode="print" />);
    expect(el(container, 'photos')).toBeNull();
  });

  test.each(['left', 'right'])('position %s puts photo and title info side by side', (position) => {
    const { container } = render(<PrintPage recipe={recipe} format={flow({ photoPosition: position, photoSize: 'm' })} mode="print" />);
    const header = container.querySelector('.ppf-header');
    expect(header).toHaveClass(`ppf-header--${position}`);
    expect(within(header).getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(header.querySelector('[data-flow-el="photos"]')).not.toBeNull();
    expect(container.querySelector('.ppf-sheet').style.getPropertyValue('--ppf-side')).toBe('40%');
  });

  test('photo count controls the grid and uses the images in order', () => {
    const { container } = render(<PrintPage recipe={recipe} format={flow({ photoCount: 3, photoAspect: '1/1' })} mode="print" />);
    const imgs = el(container, 'photos').querySelectorAll('img');
    expect(Array.from(imgs).map((i) => i.getAttribute('src'))).toEqual(['one.jpg', 'two.jpg', 'three.jpg']);
    expect(imgs[0].style.aspectRatio).toBe('1/1');
    expect(el(container, 'photos').querySelector('.ppf-photo-grid').style.gridTemplateColumns).toContain('repeat(3');
  });

  test('count is capped by the available images', () => {
    const { container } = render(<PrintPage recipe={{ ...recipe, images: [{ url: 'only.jpg' }] }} format={flow({ photoCount: 4 })} mode="print" />);
    expect(el(container, 'photos').querySelectorAll('img')).toHaveLength(1);
  });

  test('without a photo: placeholder in the preview, no area at all in print', () => {
    const none = { ...recipe, images: [], image: undefined };
    expect(render(<PrintPage recipe={none} format={flow()} />).container).toHaveTextContent('Kein Foto');
    const p = render(<PrintPage recipe={none} format={flow()} mode="print" />);
    expect(el(p.container, 'photos')).toBeNull();
  });
});

describe('style options', () => {
  test('applies font, size, spacing and accent as page variables', () => {
    const { container } = render(<PrintPage recipe={recipe} format={flow({ fontFamily: 'Arial, sans-serif', baseSize: 'l', spacing: 'airy', accent: '#a33a26' })} mode="print" />);
    const sheet = container.querySelector('.ppf-sheet');
    expect(sheet.style.fontFamily).toContain('Arial');
    expect(sheet.style.fontSize).toBe('17px');
    expect(sheet.style.getPropertyValue('--ppf-gap')).toBe('1.6em');
    expect(sheet.style.getPropertyValue('--ppf-accent')).toBe('#a33a26');
  });

  test('heading and metadata style are exposed for the CSS', () => {
    const { container } = render(<PrintPage recipe={recipe} format={flow({ headingStyle: 'bar', metadataStyle: 'plain' })} mode="print" />);
    const content = container.querySelector('.ppf-content');
    expect(content).toHaveAttribute('data-heading', 'bar');
    expect(content).toHaveAttribute('data-meta', 'plain');
  });

  test('columns: two side by side, one stacked; tinted ingredients', () => {
    const two = render(<PrintPage recipe={recipe} format={flow({ columns: 'two', tintIngredients: true })} mode="print" />);
    expect(two.container.querySelector('.ppf-body--two')).not.toBeNull();
    expect(el(two.container, 'ingredients')).toHaveClass('ppf-block--tint');
    const one = render(<PrintPage recipe={recipe} format={flow({ columns: 'one' })} mode="print" />);
    expect(one.container.querySelector('.ppf-body--one')).not.toBeNull();
  });

  test('the Formatvorlagen (Stufe 5) become variables of the sheet, nothing is inline on the blocks', () => {
    const f = createFlowFormat('classic');
    const styles = {
      ...f.styles,
      title: { ...f.styles.title, fontBold: false, fontSizeScale: 1.5, fontColor: '#ff0000', align: 'right' },
      text: { ...f.styles.text, fontFamily: 'Arial, sans-serif', fontItalic: true },
    };
    const { container } = render(<PrintPage recipe={recipe} format={flow({}, { styles })} mode="print" />);
    const s = container.querySelector('.ppf-sheet').style;
    expect(s.getPropertyValue('--ppf-title-weight')).toBe('normal');
    expect(s.getPropertyValue('--ppf-title-scale')).toBe('1.5');
    expect(s.getPropertyValue('--ppf-title-color')).toBe('#ff0000');
    expect(s.getPropertyValue('--ppf-title-align')).toBe('right');
    expect(s.getPropertyValue('--ppf-text-font')).toBe('Arial, sans-serif');
    expect(s.getPropertyValue('--ppf-text-style')).toBe('italic');
    expect(s.getPropertyValue('--ppf-heading-weight')).toBe('bold');
    expect(s.getPropertyValue('--ppf-heading-color')).toBe('');
    expect(s.getPropertyValue('--ppf-info-align')).toBe('center');
    expect(el(container, 'title').getAttribute('style')).toBeNull();
    expect(el(container, 'steps').getAttribute('style')).toBeNull();
  });

  test('a format from before Stufe 5 draws its overrides and title alignment through the styles', () => {
    const { container } = render(<PrintPage recipe={recipe} format={flow({ titleAlign: 'left' }, { styles: undefined, overrides: { steps: { fontItalic: true, fontSizeScale: 1.2 } } })} mode="print" />);
    const s = container.querySelector('.ppf-sheet').style;
    expect(s.getPropertyValue('--ppf-title-align')).toBe('left');
    expect(s.getPropertyValue('--ppf-info-align')).toBe('left');
    expect(s.getPropertyValue('--ppf-text-style')).toBe('italic');
    expect(s.getPropertyValue('--ppf-text-scale')).toBe('1.2');
  });
});

describe('print mode', () => {
  test('content width is page width minus both margins, no transform, no interaction', () => {
    const { container } = render(<PrintPage recipe={recipe} format={flow({ marginCm: 2 })} mode="print" selectedElement="title" onSelectElement={() => {}} />);
    const sheet = screen.getByTestId('print-page');
    expect(sheet.style.width).toBe('17cm');
    expect(sheet.style.transform).toBe('');
    expect(container.querySelector('[role="button"]')).toBeNull();
    expect(container.querySelector('.ppf-page-break')).toBeNull();
  });

  test('uses the page size of the format', () => {
    render(<PrintPage recipe={recipe} format={{ ...flow({ marginCm: 1 }), pageWidthCm: 14.8, pageHeightCm: 21 }} mode="print" />);
    expect(screen.getByTestId('print-page').style.width).toBe('12.8cm');
  });
});

describe('preview', () => {
  test('page has real size and margin, scaled by transform', () => {
    render(<PrintPage recipe={recipe} format={flow({ marginCm: 1.5 })} />);
    const sheet = screen.getByTestId('print-page');
    expect(sheet.style.width).toBe('21cm');
    expect(sheet.style.minHeight).toBe('29.7cm');
    expect(sheet.style.padding).toBe('1.5cm');
    expect(sheet.style.transform).toMatch(/^scale\(/);
  });

  test('without onSelectElement nothing is interactive', () => {
    const { container } = render(<PrintPage recipe={recipe} format={flow()} />);
    expect(container.querySelector('[role="button"]')).toBeNull();
    expect(container.querySelector('.ppf-sheet--interactive')).toBeNull();
  });

  test('clicking an element selects it, clicking elsewhere clears the selection', () => {
    const onSelect = jest.fn();
    const { container } = render(<PrintPage recipe={recipe} format={flow()} onSelectElement={onSelect} />);
    fireEvent.click(within(el(container, 'ingredients')).getByText('200 g Tomaten'));
    expect(onSelect).toHaveBeenLastCalledWith('ingredients');
    fireEvent.click(screen.getByTestId('print-page'));
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });

  test('elements are keyboard accessible and the selection is highlighted', () => {
    const onSelect = jest.fn();
    const { container } = render(<PrintPage recipe={recipe} format={flow()} onSelectElement={onSelect} selectedElement="steps" />);
    const title = el(container, 'title');
    expect(title).toHaveAttribute('role', 'button');
    expect(title).toHaveAttribute('tabindex', '0');
    fireEvent.keyDown(title, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledWith('title');
    expect(el(container, 'steps')).toHaveClass('ppf-block--selected');
  });

  test('thumbnails are not interactive even with a handler', () => {
    const { container } = render(<PrintPage recipe={recipe} format={flow()} onSelectElement={() => {}} thumbnail embedded />);
    expect(container.querySelector('[role="button"]')).toBeNull();
  });

  describe('page breaks', () => {
    let spy;
    afterEach(() => spy?.mockRestore());

    test('long content shows the approximate page breaks and the page count', () => {
      spy = jest.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(3000);
      render(<PrintPage recipe={recipe} format={flow({ marginCm: 1.5 })} />);
      expect(screen.getAllByTestId('page-break')).toHaveLength(2);
      expect(screen.getByRole('status')).toHaveTextContent('3 Seiten');
      expect(screen.getAllByTestId('page-break')[0]).toHaveTextContent('Seite 2');
    });

    test('short content has no page break and no page count', () => {
      spy = jest.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(500);
      render(<PrintPage recipe={recipe} format={flow()} />);
      expect(screen.queryByTestId('page-break')).toBeNull();
      expect(screen.queryByRole('status')).toBeNull();
    });

    test('reports the page count to the editor, which shows it in its own footer (embedded: no summary line)', () => {
      spy = jest.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(3000);
      const onPageCount = jest.fn();
      const { rerender } = render(<PrintPage recipe={recipe} format={flow({ marginCm: 1.5 })} embedded onPageCount={onPageCount} />);
      expect(onPageCount).toHaveBeenLastCalledWith(3);
      expect(screen.queryByRole('status')).toBeNull();
      spy.mockReturnValue(500);
      rerender(<PrintPage recipe={recipe} format={flow({ marginCm: 1.4 })} embedded onPageCount={onPageCount} />);
      expect(onPageCount).toHaveBeenLastCalledWith(1);
    });
  });
});

describe('language of the fixed texts', () => {
  const texts = (container) => ({
    headings: Array.from(container.querySelectorAll('.ppv-el-section-heading')).map((n) => n.textContent),
    author: container.querySelector('.ppv-el-author-date')?.textContent,
    meta: Array.from(container.querySelectorAll('.ppv-el-metadata-item')).map((n) => n.textContent),
  });

  test('German without a language (preview and print)', () => {
    ['preview', 'print'].forEach((mode) => {
      const { container, unmount } = render(<PrintPage recipe={recipe} format={flow()} authorName="Anna" mode={mode} />);
      expect(texts(container)).toEqual({
        headings: ['Zutaten für 2 Portionen', 'Zubereitung'],
        author: 'Von Anna erstellt am 2.1.2025',
        meta: ['Italienisch', '25 Min.', '2 Portionen', 'Schwierigkeit 3/5'],
      });
      unmount();
    });
  });

  test('`sprache` switches headings, author line, metadata and the placeholders', () => {
    const { container } = render(<PrintPage recipe={recipe} format={flow()} authorName="Anna" sprache="en" mode="print" />);
    expect(texts(container)).toEqual({
      headings: ['Ingredients for 2 servings', 'Method'],
      author: 'By Anna, created on 02/01/2025',
      meta: ['Italienisch', '25 min', '2 servings', 'Difficulty 3/5'],
    });
    const noPhoto = render(<PrintPage recipe={{ ...recipe, images: [], title: '' }} format={flow()} sprache="fr" mode="preview" />);
    expect(noPhoto.container.querySelector('.ppf-photos')).toHaveTextContent('Pas de photo');
    expect(noPhoto.container.querySelector('.ppv-el-title')).toHaveTextContent('(sans titre)');
  });
});

// Tech-Check P34, PR 2a: Druck eines Rezepts ohne image und images
describe('recipe without its own photo', () => {
  const { _kategorieBilderFuerTests } = require('../../utils/rezeptBilder');
  const ohneBild = { ...recipe, images: undefined, image: undefined, speisekategorie: ['Pasta'] };

  test('prints the category image of the recipe', () => {
    _kategorieBilderFuerTests([{ id: 'kat-pasta', image: 'data:image/png;base64,UEFTVEE=', categories: ['Pasta'] }]);
    const { container } = render(<PrintPage recipe={ohneBild} format={flow()} mode="print" />);
    const imgs = el(container, 'photos').querySelectorAll('img');
    expect(Array.from(imgs).map((i) => i.getAttribute('src'))).toEqual(['data:image/png;base64,UEFTVEE=']);
  });

  test('without a matching category image it stays as before (no photo area)', () => {
    _kategorieBilderFuerTests([{ id: 'kat-suppe', image: 'data:image/png;base64,U1VQUEU=', categories: ['Suppe'] }]);
    const { container } = render(<PrintPage recipe={ohneBild} format={flow()} mode="print" />);
    expect(el(container, 'photos')).toBeNull();
  });
});
