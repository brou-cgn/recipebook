/**
 * Farben stehen nur in src/tokens.css (Tech-Check A5, AGENTS.md). Jedes Token hat dort einen hellen und einen dunklen Wert,
 * Komponenten nennen nur das Token. Bis Dezember 2026 stand jede Farbe zweimal da, hell in der Komponente und dunkel in
 * darkMode.css (4.452 Zeilen, eine Liste je Klassenname): Fehlte dort ein Eintrag, blieb die Stelle im Dunkelmodus hell,
 * und Regeln wie `[data-theme="dark"] p` überstimmten jede Farbe einer Komponente (A7).
 *
 * Geprüft wird:
 * - Keine feste Farbe in Komponenten, weder in CSS noch als Stil oder Attribut im Code. Schatten und Masken dürfen Schwarz und
 *   Weiß mischen. Ausgenommen ist das Druckpapier: Es ist in beiden Modi weiß (printPaperPolicy.test.js).
 * - Dunkel-Regeln stehen nur dort, wo ein Token nicht reicht (DUNKEL_REGELN).
 * - Jedes benutzte Token gibt es hell und dunkel.
 */
const fs = require('fs');
const path = require('path');

const SRC = __dirname;
const FEST = /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl)a?\(|(?<![\w-])(?:white|black|red|green|blue|orange|yellow|gr[ae]y|silver|brown)(?![\w-])/i;
const HEX = /#[0-9a-f]{3,8}\b/i;
/** Hier ist ein durchscheinendes Schwarz oder Weiß keine Farbe der Oberfläche */
const MISCHUNG = /shadow|mask|filter|tap-highlight/;

/** Druckpapier: Farben auf dem Blatt stehen fest */
const PAPIER = ['components/print/FlowPage.css', 'components/print/PrintPage.css'];

/** Dunkel-Regeln, die kein Token ersetzen kann. Neue nur mit Begründung. */
const DUNKEL_REGELN = {
  // Grundfarben, für die der Browser sonst eigene nimmt; :where() hält ihr Gewicht bei null
  'darkMode.css': [
    '[data-theme="dark"]',
    '[data-theme="dark"] body',
    ':where([data-theme="dark"]) :where(input:not([type="checkbox"], [type="radio"], [type="range"]), textarea, select)',
    ':where([data-theme="dark"]) :where(input, textarea)::placeholder',
  ],
  // Tauscht das Bild der Menükarte, keine Farbe
  'components/MenuList.css': [
    '[data-theme="dark"] .menu-card-image-img--hell',
    '[data-theme="dark"] .menu-card-image-img--dunkel',
  ],
};

/** Im Code: Formen in einer Maske, Farben für gezeichnete und eingebettete Bilder, Vorgabe eines Farbfelds */
const CODE_AUSNAHMEN = {
  'components/WeinbegleitungTeile.js': 4,
  'components/menueformular/rasterbild.js': 1,
  // Bilder als data-URI und auf einem Canvas kennen keine Tokens
  'utils/defaultButtonIcons.js': 2,
  'utils/imageUtils.js': 2,
  'utils/print/printSampleRecipe.js': 1,
};

const ohneKommentare = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const name = (datei) => path.relative(SRC, datei).split(path.sep).join('/');

function dateien(ordner, muster) {
  return fs.readdirSync(ordner, { withFileTypes: true }).flatMap((eintrag) => {
    const voll = path.join(ordner, eintrag.name);
    if (eintrag.isDirectory()) return dateien(voll, muster);
    return muster.test(eintrag.name) ? [voll] : [];
  });
}

/** Regeln einer CSS-Datei, auch in @media und @keyframes: [{ selektoren, angaben: [[eigenschaft, wert]] }] */
function regeln(css) {
  return [...ohneKommentare(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, kopf, rumpf]) => ({
    selektoren: kopf.split(/,(?![^()]*\))/).map((s) => s.trim().replace(/\s+/g, ' ')).filter(Boolean),
    angaben: rumpf.split(/;(?![^()]*\))/).map((a) => a.split(/:(.*)/s).slice(0, 2).map((t) => (t || '').trim())).filter(([p, w]) => p && w),
  }));
}

/** Feste Farben: Hex nirgends, durchscheinendes Schwarz und Weiß nur in Schatten und Masken */
function festeFarben(css) {
  return regeln(css).flatMap(({ selektoren, angaben }) => angaben
    .filter(([eigenschaft, wert]) => (MISCHUNG.test(eigenschaft) ? HEX : FEST).test(wert.replace(/var\(--[\w-]+/g, 'var(').replace(/url\([^)]*\)/g, '')))
    .map(([eigenschaft, wert]) => `${selektoren.join(', ')} { ${eigenschaft}: ${wert} }`));
}

/** Feste Farben im Code: `color: '#fff'`, `background: 'white'`, `fill="#a33a26"` */
function festeFarbenImCode(code) {
  return code.split('\n').filter((zeile) => !/^\s*(\/\/|\*|\/\*)/.test(zeile))
    .filter((zeile) => /(?:\b(?:fill|stroke|stopColor|bg)|[cC]olor|background|border(?:Top|Right|Bottom|Left)?)\s*[:=]\s*\{?\s*(['"`])[^'"`]*(?:#[0-9a-f]{3,8}\b|rgba?\()/i.test(zeile))
    .map((zeile) => zeile.trim());
}

const cssDateien = dateien(SRC, /\.css$/).filter((datei) => name(datei) !== 'tokens.css');
const lies = (datei) => fs.readFileSync(datei, 'utf8');

describe('Farb-Token-Richtlinie', () => {
  it('nennt in Komponenten-CSS nur Tokens, keine festen Farben', () => {
    const verstoesse = cssDateien.filter((datei) => !PAPIER.includes(name(datei)))
      .flatMap((datei) => festeFarben(lies(datei)).map((f) => `${name(datei)}: ${f}`));
    expect(verstoesse).toEqual([]);
  });

  it('nennt auch im Code nur Tokens', () => {
    const funde = Object.fromEntries(dateien(SRC, /\.js$/)
      .filter((datei) => !/\.test\.js$/.test(datei)).map((datei) => [name(datei), festeFarbenImCode(lies(datei))]).filter(([, f]) => f.length));
    const verstoesse = Object.entries(funde).filter(([datei, f]) => f.length !== (CODE_AUSNAHMEN[datei] || 0));
    expect(verstoesse).toEqual([]);
    expect(Object.keys(CODE_AUSNAHMEN).filter((datei) => !funde[datei])).toEqual([]);
  });

  it('hat Dunkel-Regeln nur, wo ein Token nicht reicht', () => {
    const gefunden = Object.fromEntries(cssDateien
      .map((datei) => [name(datei), regeln(lies(datei)).flatMap(({ selektoren }) => selektoren).filter((s) => /data-theme/.test(s))])
      .filter(([, selektoren]) => selektoren.length));
    expect(gefunden).toEqual(DUNKEL_REGELN);
  });

  it('richtet sich nach dem Schalter der App, nicht nach dem Gerät', () => {
    expect(cssDateien.filter((datei) => /prefers-color-scheme/.test(ohneKommentare(lies(datei)))).map(name)).toEqual([]);
  });

  it('definiert jedes genutzte --color-Token für Light und Dark', () => {
    const [light, dark] = lies(path.join(SRC, 'tokens.css')).split(/\n\[data-theme="dark"\] \{/);
    const definiert = (block) => new Set(block.match(/--color-[\w-]+(?=\s*:)/g) || []);
    const hell = definiert(light);
    const dunkel = definiert(dark);
    const genutzt = new Set([...cssDateien, ...dateien(SRC, /\.js$/).filter((datei) => !/\.test\.js$/.test(datei))]
      .flatMap((datei) => [...lies(datei).matchAll(/var\((--color-[\w-]*\w)(?![\w-]|\$)/g)].map(([, token]) => token)));
    expect([...genutzt].filter((token) => !hell.has(token) || !dunkel.has(token))).toEqual([]);
    expect([...hell].filter((token) => !dunkel.has(token)).concat([...dunkel].filter((token) => !hell.has(token)))).toEqual([]);
  });

  it('erkennt feste Farben', () => {
    const offen = (css) => festeFarben(css).length;
    expect(offen('.a { color: #333; background: white; border: 1px solid rgba(0, 0, 0, 0.1); }')).toBe(3);
    expect(offen('@media (max-width: 600px) { .a:hover { fill: #fff; } }')).toBe(1);
    expect(offen('.a { box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1); mask-image: linear-gradient(black, transparent); }')).toBe(0);
    expect(offen('.a { box-shadow: 0 2px 8px #402c1c; }')).toBe(1);
    expect(offen('.a { color: var(--color-wein-weiss); background: color-mix(in srgb, var(--color-bad) 25%, transparent); white-space: nowrap; }')).toBe(0);
    expect(offen('/* #fff */ .a { color: inherit; }')).toBe(0);
    expect(festeFarbenImCode('<path fill="#DF7A00" />\nconst A = { color: \'#999\' };\n// color: \'#fff\'\n<Icon color="var(--color-bad)" />')).toHaveLength(2);
  });
});

// Orange auf Hell erreicht als Schrift nur 3 : 1 (Tech-Check A13). Text nimmt --color-accent-text; --color-accent als
// Vordergrund bleibt den Symbolen: Sterne, Herzen, Pfeile der Fassungen, „+“ der Startseite. Die Marke beim Wischen im
// Tagesmenü ist groß und fett und liegt auf dem Foto, dort zählt der Kontrast zum Bild.
const SYMBOLE = /^\.(star|trending-card-stars|rating-heart-(btn|icon)|rating-review-heart|version-arrow|favorite-indicator|startseite-add-recipe-btn|tagesmenu-swipe-badge--right)$/;

describe('Akzentfarbe', () => {
  it('ist keine Schriftfarbe', () => {
    const verstoesse = cssDateien.flatMap((datei) => regeln(lies(datei))
      .filter(({ angaben }) => angaben.some(([eigenschaft, wert]) => eigenschaft === 'color' && wert.startsWith('var(--color-accent)')))
      .flatMap(({ selektoren }) => selektoren)
      .filter((selektor) => !(selektor.split(/[\s>+~]+/).pop().match(/\.[\w-]+/g) || []).some((k) => SYMBOLE.test(k)))
      .map((selektor) => `${name(datei)}: ${selektor}; für Schrift --color-accent-text nutzen`));
    expect(verstoesse).toEqual([]);
  });
});
