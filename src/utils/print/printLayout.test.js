import {
  getPageSize, textStyleCss, textStyleVars, fontShortName,
  DEFAULT_PRINT_PAGE_WIDTH_CM, DEFAULT_PRINT_PAGE_HEIGHT_CM, DEFAULT_PRINT_FONT_FAMILY, PRINT_FONT_OPTIONS,
} from './printLayout';

const A4 = { widthCm: 21, heightCm: 29.7 };
const A4_LANDSCAPE = { widthCm: 29.7, heightCm: 21 };

describe('getPageSize', () => {
  test('defaults to A4 portrait', () => {
    expect(getPageSize({})).toEqual(A4);
    expect(getPageSize(undefined)).toEqual(A4);
  });
  test('defaults to A4 landscape', () => {
    expect(getPageSize({ orientation: 'landscape' })).toEqual(A4_LANDSCAPE);
  });
  test('explicit size wins', () => {
    expect(getPageSize({ orientation: 'portrait', pageWidthCm: 10, pageHeightCm: 15 }))
      .toEqual({ widthCm: 10, heightCm: 15 });
  });
});

const plain = { fontFamily: '', fontSizeScale: 1, fontBold: false, fontItalic: false, fontUnderline: false, fontColor: '', align: 'left' };

describe('textStyleCss', () => {
  test('a plain style still names weight, style, decoration and alignment (they may switch a default off)', () => {
    expect(textStyleCss(plain)).toEqual({ fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left' });
  });
  test('own font, size factor, bold, italic, underline and colour', () => {
    expect(textStyleCss({
      fontFamily: 'Arial, sans-serif', fontSizeScale: 1.5, fontBold: true, fontItalic: true, fontUnderline: true, fontColor: '#123456', align: 'center',
    })).toEqual({
      fontFamily: 'Arial, sans-serif', fontSize: '1.5em', fontWeight: 'bold', fontStyle: 'italic', textDecoration: 'underline',
      color: '#123456', textAlign: 'center',
    });
  });
});

describe('textStyleVars', () => {
  test('one set of sheet variables per style; font and colour only when the style has its own', () => {
    const vars = textStyleVars({ title: { ...plain, fontBold: true, align: 'center' }, text: { ...plain, fontFamily: 'Arial', fontColor: '#ff0000', fontSizeScale: 0.9 } });
    expect(vars).toEqual({
      '--ppf-title-scale': '1', '--ppf-title-weight': 'bold', '--ppf-title-style': 'normal', '--ppf-title-deco': 'none', '--ppf-title-align': 'center',
      '--ppf-text-font': 'Arial', '--ppf-text-scale': '0.9', '--ppf-text-weight': 'normal', '--ppf-text-style': 'normal', '--ppf-text-deco': 'none',
      '--ppf-text-color': '#ff0000', '--ppf-text-align': 'left',
    });
  });
});

describe('fontShortName', () => {
  test('the label of a known font without its kind, else the first family', () => {
    expect(fontShortName("Georgia, 'Times New Roman', serif")).toBe('Georgia');
    expect(fontShortName("'Courier New', Courier, monospace")).toBe('Courier New');
    expect(fontShortName("'Comic Sans MS', cursive")).toBe('Comic Sans MS');
    expect(fontShortName('')).toBe('');
  });
});

describe('print constants', () => {
  test('default page is DIN A4 portrait', () => {
    expect([DEFAULT_PRINT_PAGE_WIDTH_CM, DEFAULT_PRINT_PAGE_HEIGHT_CM]).toEqual([21, 29.7]);
  });

  test('font options are unique, labelled and contain the default font', () => {
    const values = PRINT_FONT_OPTIONS.map((o) => o.value);
    expect(new Set(values).size).toBe(values.length);
    PRINT_FONT_OPTIONS.forEach((o) => expect(o.label).toBeTruthy());
    expect(values).toContain(DEFAULT_PRINT_FONT_FAMILY);
  });
});
