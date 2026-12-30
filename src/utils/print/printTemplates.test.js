import {
  PRINT_TEMPLATES, FLOW_ELEMENTS, FLOW_STYLE_DEFAULTS, getTemplate, getTemplateStyle, normalizeFlowStyle,
  resolveFlowStyle, getFormatMarginCm, hasFlowCustomisations, applyTemplate,
  FLOW_TEXT_STYLES, FLOW_TEXT_STYLE_DEFAULTS, STYLE_OF_ELEMENT, getTemplateStyles, normalizeTextStyle, normalizeFlowStyles,
  stylesFromLegacy, resolveFlowStyles,
  buildFlowFormat, isFlowFormat, isElementShown, PAPER_PRESETS, findPaperPreset, describePaper,
} from './printTemplates';
import { FLOW_ORDER_DEFAULT } from './printOrder';

describe('isElementShown', () => {
  test('an element is on the sheet unless hidden; the photos also need a position', () => {
    const style = normalizeFlowStyle({ show: { authorDate: false } });
    expect(isElementShown(style, 'title')).toBe(true);
    expect(isElementShown(style, 'authorDate')).toBe(false);
    expect(isElementShown(style, 'photos')).toBe(true);
    expect(isElementShown(normalizeFlowStyle({ photoPosition: 'none' }), 'photos')).toBe(false);
    expect(isElementShown(normalizeFlowStyle({ show: { photos: false } }), 'photos')).toBe(false);
  });
});

describe('templates', () => {
  test('ids are unique and every template resolves to a valid complete style', () => {
    const ids = PRINT_TEMPLATES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    PRINT_TEMPLATES.forEach((t) => {
      const style = getTemplateStyle(t.id);
      expect(normalizeFlowStyle(style)).toEqual(style); // nothing is silently corrected
      expect(Object.keys(style.show).sort()).toEqual(FLOW_ELEMENTS.map((e) => e.id).sort());
      expect(t.label).toBeTruthy();
      expect(t.description).toBeTruthy();
    });
  });

  test('templates differ from each other', () => {
    const styles = PRINT_TEMPLATES.map((t) => JSON.stringify(getTemplateStyle(t.id)));
    expect(new Set(styles).size).toBe(styles.length);
  });

  test('classic is the plain defaults; unknown ids fall back to the first template', () => {
    expect(getTemplateStyle('classic')).toEqual(FLOW_STYLE_DEFAULTS);
    expect(getTemplate('does-not-exist').id).toBe(PRINT_TEMPLATES[0].id);
  });

  test('paper presets are portrait and ordered large to small', () => {
    PAPER_PRESETS.forEach((p) => expect(p.heightCm).toBeGreaterThan(p.widthCm));
  });

  test('a page finds its paper preset in either orientation, a size of its own finds none', () => {
    expect(findPaperPreset({ widthCm: 21, heightCm: 29.7 }).id).toBe('a4');
    expect(findPaperPreset({ widthCm: 29.7, heightCm: 21 }).id).toBe('a4');
    expect(findPaperPreset({ widthCm: 14.8, heightCm: 21 }).id).toBe('a5');
    expect(findPaperPreset({ widthCm: 21.59, heightCm: 27.94 }).id).toBe('letter');
    expect(findPaperPreset({ widthCm: 21.02, heightCm: 29.68 }).id).toBe('a4'); // rounding of stored values
    expect(findPaperPreset({ widthCm: 20, heightCm: 20 })).toBeUndefined();
  });

  test('describes the page in words: paper name and orientation, or the size in cm', () => {
    expect(describePaper({ widthCm: 21, heightCm: 29.7 })).toBe('A4 hoch');
    expect(describePaper({ widthCm: 29.7, heightCm: 21 })).toBe('A4 quer');
    expect(describePaper({ widthCm: 14.8, heightCm: 21 })).toBe('A5 hoch');
    expect(describePaper({ widthCm: 14.8, heightCm: 10.5 })).toBe('A6 quer');
    expect(describePaper({ widthCm: 27.94, heightCm: 21.59 })).toBe('Letter quer');
    expect(describePaper({ widthCm: 12.5, heightCm: 20 })).toBe('12,5 × 20 cm');
    expect(describePaper({ widthCm: 18.333, heightCm: 9 })).toBe('18,3 × 9 cm');
  });
});

describe('normalizeFlowStyle', () => {
  test('undefined and garbage give the defaults', () => {
    expect(normalizeFlowStyle(undefined)).toEqual(FLOW_STYLE_DEFAULTS);
    expect(normalizeFlowStyle('x')).toEqual(FLOW_STYLE_DEFAULTS);
  });
  test('clamps numbers and rejects unknown enum values and bad colours', () => {
    const s = normalizeFlowStyle({ marginCm: -3, photoCount: 0, photoPosition: 'diagonal', accent: '#12', spacing: 'huge' });
    expect(s.marginCm).toBe(0);
    expect(s.photoCount).toBe(1);
    expect(s.photoPosition).toBe(FLOW_STYLE_DEFAULTS.photoPosition);
    expect(s.accent).toBe(FLOW_STYLE_DEFAULTS.accent);
    expect(s.spacing).toBe(FLOW_STYLE_DEFAULTS.spacing);
  });
  test('only an explicit false hides an element', () => {
    expect(normalizeFlowStyle({ show: { steps: false } }).show).toMatchObject({ steps: false, title: true });
  });
  test('is idempotent', () => {
    const once = normalizeFlowStyle({ baseSize: 'l', marginCm: 2.5, show: { photos: false } });
    expect(normalizeFlowStyle(once)).toEqual(once);
  });
});

describe('Formatvorlagen (Stufe 5)', () => {
  const classic = getTemplateStyles('classic');

  test('every template has the four complete styles, the defaults where it says nothing', () => {
    PRINT_TEMPLATES.forEach((t) => {
      const styles = getTemplateStyles(t.id);
      expect(Object.keys(styles).sort()).toEqual(FLOW_TEXT_STYLES.map((x) => x.id).sort());
      expect(normalizeFlowStyles(styles, t.id)).toEqual(styles); // nothing is silently corrected
    });
    expect(classic.title).toEqual({ ...FLOW_TEXT_STYLE_DEFAULTS.title, align: 'center' });
    expect(getTemplateStyles('photo').title.align).toBe('left');
    expect(getTemplateStyles('photo').info.align).toBe('left');
    expect(getTemplateStyles('photo').heading).toEqual(FLOW_TEXT_STYLE_DEFAULTS.heading);
  });

  test('normalizeTextStyle keeps valid values, takes the rest from the base and clamps the scale', () => {
    const base = classic.text;
    expect(normalizeTextStyle({ fontBold: true, fontColor: '#ff0000', align: 'right', fontSizeScale: 1.2, fontFamily: 'Arial, Helvetica, sans-serif' }, base))
      .toEqual({ ...base, fontBold: true, fontColor: '#ff0000', align: 'right', fontSizeScale: 1.2, fontFamily: 'Arial, Helvetica, sans-serif' });
    expect(normalizeTextStyle({ fontColor: 'red', align: 'justify', fontBold: 'yes', fontSizeScale: 'big' }, base)).toEqual(base);
    expect(normalizeTextStyle({ fontColor: '' }, { ...base, fontColor: '#123456' }).fontColor).toBe('');
    expect(normalizeTextStyle({ fontSizeScale: 0.1 }, base).fontSizeScale).toBe(0.6);
    expect(normalizeTextStyle({ fontSizeScale: 7 }, base).fontSizeScale).toBe(2);
    expect(normalizeTextStyle({ fontSizeScale: 1.23456 }, base).fontSizeScale).toBe(1.23);
  });

  test.each([[undefined], [null], ['x'], [[]]])('normalizeFlowStyles tolerates %p and completes missing styles', (v) => {
    expect(normalizeFlowStyles(v, 'classic')).toEqual(classic);
    expect(normalizeFlowStyles({ title: { fontItalic: true }, ghost: { fontBold: true } }, 'classic'))
      .toEqual({ ...classic, title: { ...classic.title, fontItalic: true } });
  });

  test('stylesFromLegacy: element formatting goes to its style, the first element wins, headings keep the template', () => {
    const format = {
      template: 'classic',
      style: { titleAlign: 'left' },
      overrides: {
        title: { fontItalic: true, fontSizeScale: 1.5, fontColor: '#ff0000' },
        authorDate: { fontBold: true, textAlignH: 'right' },
        metadata: { fontUnderline: true },
        ingredients: { fontSizeScale: 0.9 },
        steps: { fontItalic: true },
      },
    };
    expect(stylesFromLegacy(format)).toEqual({
      title: { ...classic.title, fontItalic: true, fontSizeScale: 1.5, fontColor: '#ff0000', align: 'left' },
      heading: classic.heading,
      text: { ...classic.text, fontSizeScale: 0.9 },
      info: { ...classic.info, fontBold: true, align: 'right' },
    });
    expect(STYLE_OF_ELEMENT).toEqual({ title: 'title', authorDate: 'info', metadata: 'info', ingredients: 'text', steps: 'text' });
  });

  test('stylesFromLegacy: the title alignment of the format applies to title and infos; without old fields the template', () => {
    expect(stylesFromLegacy({ template: 'classic', style: { titleAlign: 'right' } }))
      .toEqual({ ...classic, title: { ...classic.title, align: 'right' }, info: { ...classic.info, align: 'right' } });
    expect(stylesFromLegacy({ template: 'card' })).toEqual(getTemplateStyles('card'));
    expect(stylesFromLegacy(undefined)).toEqual(classic);
  });

  test('resolveFlowStyles uses the stored styles and converts a format from before Stufe 5', () => {
    const stored = { ...classic, text: { ...classic.text, fontItalic: true } };
    expect(resolveFlowStyles({ template: 'classic', styles: stored, overrides: { title: { fontItalic: true } } })).toEqual(stored);
    expect(resolveFlowStyles({ template: 'classic', overrides: { title: { fontItalic: true } } }).title.fontItalic).toBe(true);
  });
});

describe('format helpers', () => {
  const flow = () => buildFlowFormat({ id: 'a', name: 'A', templateId: 'photo' });

  test('isFlowFormat marks stored template formats; the margin always follows the resolved style', () => {
    expect(isFlowFormat(flow())).toBe(true);
    expect(isFlowFormat({})).toBe(false);
    expect(getFormatMarginCm({})).toBe(FLOW_STYLE_DEFAULTS.marginCm);
    expect(getFormatMarginCm(flow())).toBe(FLOW_STYLE_DEFAULTS.marginCm);
    expect(getFormatMarginCm({ ...flow(), style: { marginCm: 3 } })).toBe(3);
  });

  test('resolveFlowStyle tolerates formats without style', () => {
    expect(resolveFlowStyle(undefined)).toEqual(FLOW_STYLE_DEFAULTS);
  });

  test('hasFlowCustomisations detects style changes, changed text styles (also old overrides) and a changed order', () => {
    expect(hasFlowCustomisations(flow())).toBe(false);
    expect(hasFlowCustomisations({ ...flow(), style: { ...flow().style, baseSize: 'l' } })).toBe(true);
    expect(hasFlowCustomisations({ ...flow(), styles: { ...flow().styles, text: { ...flow().styles.text, fontItalic: true } } })).toBe(true);
    const { styles: _stored, ...legacy } = flow();
    expect(hasFlowCustomisations({ ...legacy, overrides: { title: { fontItalic: true } } })).toBe(true);
    expect(hasFlowCustomisations({ ...legacy, overrides: { title: {} } })).toBe(false);
    expect(hasFlowCustomisations({ ...flow(), order: ['photos', 'title'] })).toBe(true);
    const { order: _none, ...withoutOrder } = flow();
    expect(hasFlowCustomisations(withoutOrder)).toBe(false);
  });

  test('a new format starts with the default order and the text styles of its template', () => {
    expect(flow().order).toEqual(FLOW_ORDER_DEFAULT);
    expect(flow().styles).toEqual(getTemplateStyles('photo'));
    expect(flow()).not.toHaveProperty('overrides');
  });

  test('applyTemplate resets style, text styles and order but keeps identity and page; old overrides go', () => {
    const custom = { ...flow(), name: 'Mein', maxPhotos: 2, pageWidthCm: 14.8, pageHeightCm: 21, overrides: { title: { fontBold: true } }, order: ['photos', 'title'] };
    const out = applyTemplate(custom, 'minimal');
    expect(out).toMatchObject({ id: 'a', name: 'Mein', maxPhotos: 2, pageWidthCm: 14.8, template: 'minimal', order: FLOW_ORDER_DEFAULT });
    expect(out).not.toHaveProperty('overrides');
    expect(out.styles).toEqual(getTemplateStyles('minimal'));
    expect(out.style).toEqual(getTemplateStyle('minimal'));
    expect(out.fontFamily).toBe(getTemplateStyle('minimal').fontFamily);
  });
});
