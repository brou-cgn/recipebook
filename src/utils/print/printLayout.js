/**
 * Page and type basics of the print formats: default page size, fonts, the page size of a
 * format and the CSS of the Formatvorlagen (text styles). Pure, no React.
 */

/** Default page width in cm for portrait orientation (DIN A4) */
export const DEFAULT_PRINT_PAGE_WIDTH_CM = 21.0;
/** Default page height in cm for portrait orientation (DIN A4) */
export const DEFAULT_PRINT_PAGE_HEIGHT_CM = 29.7;

export const DEFAULT_PRINT_FONT_FAMILY = "Georgia, 'Times New Roman', serif";

/** Available font options for print formats */
export const PRINT_FONT_OPTIONS = [
  { label: 'Georgia (Serif)', value: "Georgia, 'Times New Roman', serif" },
  { label: 'Times New Roman (Serif)', value: "'Times New Roman', Times, serif" },
  { label: 'Arial (Sans-Serif)', value: "Arial, Helvetica, sans-serif" },
  { label: 'Helvetica (Sans-Serif)', value: "Helvetica, Arial, sans-serif" },
  { label: 'Verdana (Sans-Serif)', value: "Verdana, Geneva, sans-serif" },
  { label: 'Courier New (Monospace)', value: "'Courier New', Courier, monospace" },
];

/** Short name of a font: the option's label without its kind („Georgia (Serif)“ → „Georgia“), else the first family. */
export function fontShortName(value) {
  const option = PRINT_FONT_OPTIONS.find((o) => o.value === value);
  if (option) return option.label.replace(/\s*\(.*\)$/, '');
  return String(value || '').split(',')[0].replace(/['"]/g, '').trim();
}

/** Page size in cm; defaults to DIN A4 for the format's orientation. */
export function getPageSize(format) {
  const landscape = format?.orientation === 'landscape';
  return {
    widthCm: format?.pageWidthCm ?? (landscape ? DEFAULT_PRINT_PAGE_HEIGHT_CM : DEFAULT_PRINT_PAGE_WIDTH_CM),
    heightCm: format?.pageHeightCm ?? (landscape ? DEFAULT_PRINT_PAGE_WIDTH_CM : DEFAULT_PRINT_PAGE_HEIGHT_CM),
  };
}

/**
 * Inline CSS of one Formatvorlage (Stufe 5): weight, style, decoration and alignment are always explicit (they may
 * switch a default off), font, size and colour only when the style has its own.
 */
export function textStyleCss(s) {
  const css = {
    fontWeight: s.fontBold ? 'bold' : 'normal',
    fontStyle: s.fontItalic ? 'italic' : 'normal',
    textDecoration: s.fontUnderline ? 'underline' : 'none',
    textAlign: s.align,
  };
  if (s.fontFamily) css.fontFamily = s.fontFamily;
  if (s.fontSizeScale !== 1) css.fontSize = `${s.fontSizeScale}em`;
  if (s.fontColor) css.color = s.fontColor;
  return css;
}

/**
 * The four Formatvorlagen as CSS custom properties of the sheet: --ppf-<key>-font, -scale, -weight, -style, -deco,
 * -color, -align. FlowPage.css applies them; -font and -color are set only when the style has its own, so the CSS
 * falls back to the sheet's font and the colour the element had so far.
 */
export function textStyleVars(styles) {
  const vars = {};
  Object.entries(styles).forEach(([key, s]) => {
    const p = `--ppf-${key}`;
    if (s.fontFamily) vars[`${p}-font`] = s.fontFamily;
    vars[`${p}-scale`] = String(s.fontSizeScale);
    vars[`${p}-weight`] = s.fontBold ? 'bold' : 'normal';
    vars[`${p}-style`] = s.fontItalic ? 'italic' : 'normal';
    vars[`${p}-deco`] = s.fontUnderline ? 'underline' : 'none';
    if (s.fontColor) vars[`${p}-color`] = s.fontColor;
    vars[`${p}-align`] = s.align;
  });
  return vars;
}
