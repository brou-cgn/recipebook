/**
 * Tech-Check P21: Druckvorschau und Ausdruck sind Papier, weiß mit dunkler Schrift, auch im Dunkelmodus, denn printRunner
 * druckt im selben Dokument. Farben auf dem Blatt stehen deshalb fest in FlowPage.css und PrintPage.css: Ein Token, das im
 * Dunkelmodus umschlägt, stünde dort hell auf Weiß. Erlaubt sind nur Tokens mit demselben Wert in beiden Modi. Was keine
 * eigene Farbe hat, erbt sie vom Blatt (.ppf-sheet), seit darkMode.css Text nicht mehr pauschal färbt (Tech-Check A7,
 * src/darkTextPolicy.test.js).
 */
const fs = require('fs');
const path = require('path');

const read = (file) => fs.readFileSync(path.join(__dirname, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
/** Stylesheets, die Elemente auf dem Blatt gestalten */
const PAPER_CSS = ['components/print/FlowPage.css', 'components/print/PrintPage.css'];
/** Klassen auf dem Blatt. .ppf-scaler ist der Rahmen um die Vorschau, .ppv-root die Seite darum herum. */
const PAPER_CLASS = /\.(?:ppf-(?!scaler)|ppv-el-)[\w-]*/;

/** Regeln einer CSS-Datei, Inhalt von @media-Blöcken eingeschlossen */
function cssRules(css) {
  return [...css.matchAll(/([^{}@;]+)\{([^{}]*)\}/g)]
    .map(([, head, body]) => ({ selectors: head.split(',').map((s) => s.trim()), body }));
}

/** Tokens, deren Wert im Dunkelmodus ein anderer ist */
function flippingTokens(css) {
  const values = { light: {}, dark: {} };
  cssRules(css).forEach(({ selectors, body }) => {
    const mode = selectors.some((s) => s.includes('data-theme="dark"')) ? 'dark' : 'light';
    [...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].forEach(([, name, value]) => { values[mode][name] = value.trim(); });
  });
  const dark = { ...values.light, ...values.dark };
  const resolve = (value, tokens, depth = 0) => (depth > 9 ? value
    : value.replace(/var\((--[\w-]+)\)/g, (all, name) => (tokens[name] ? resolve(tokens[name], tokens, depth + 1) : all)));
  return new Set(Object.keys(dark).filter((name) => resolve(dark[name], dark) !== resolve(values.light[name] || '', values.light)));
}

function flippingColors(css, flips) {
  return cssRules(css).flatMap(({ selectors, body }) => {
    const paper = selectors.filter((s) => PAPER_CLASS.test(s));
    if (!paper.length) return [];
    return [...body.matchAll(/var\((--[\w-]+)/g)].filter(([, name]) => flips.has(name))
      .map(([, name]) => `${paper.join(', ')}: ${name}`);
  });
}

describe('Papier der Druckvorschau und des Ausdrucks (Tech-Check P21)', () => {
  const flips = flippingTokens(read('tokens.css'));

  it('ist weiß mit schwarzer Schrift, fest angegeben', () => {
    const sheet = cssRules(read('components/print/FlowPage.css')).find(({ selectors }) => selectors.includes('.ppf-sheet'));
    expect(sheet.body).toMatch(/background:\s*#fff;/);
    expect(sheet.body).toMatch(/(?:^|\s)color:\s*#000;/);
  });

  it.each(PAPER_CSS)('nimmt auf dem Blatt kein Token, das im Dunkelmodus umschlägt (%s)', (file) => {
    expect(flippingColors(read(file), flips)).toEqual([]);
  });

  it('hat keine Dunkel-Regeln', () => {
    expect(cssRules(read('darkMode.css')).flatMap(({ selectors }) => selectors).filter((s) => PAPER_CLASS.test(s))).toEqual([]);
  });

  it('erkennt Tokens, die umschlagen, auch über andere Tokens hinweg', () => {
    const tokens = flippingTokens(':root { --a: #fff; --b: var(--a); --c: #000; } [data-theme="dark"] { --a: #111; }');
    expect([...tokens].sort()).toEqual(['--a', '--b']);
    const css = '.ppf-sheet h1, .ppf-block { color: var(--b); } .ppv-root p { color: var(--a); } .ppv-el-title { color: var(--c); }';
    expect(flippingColors(css, tokens)).toEqual(['.ppf-sheet h1, .ppf-block: --b']);
  });
});
