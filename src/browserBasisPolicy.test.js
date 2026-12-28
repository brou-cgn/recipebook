/**
 * Erzwingt die unterstützten Browser (Tech-Check B6, README „Browser Support“): iOS/Safari 16.4,
 * Chrome und Edge 111, Firefox 121.
 *
 * Das Build-Ziel (vite.config.mjs) übersetzt nur die Schreibweise von JavaScript und CSS. Was der Browser
 * selbst mitbringen muss, fehlt auf älteren Geräten: Eine CSS-Angabe fällt still weg, ein Funktionsaufruf
 * bricht ab. Beides fällt am eigenen Rechner nicht auf.
 *
 * Die Listen nennen, was neuer ist als die Basis, in Klammern einen Browser und ab wann er es kann. Wer etwas
 * davon braucht, baut einen Rückfall und trägt die Datei unter `erlaubt` ein. Nicht gelistet sind Angaben, ohne
 * die es nur schlichter aussieht: text-wrap und scrollbar-width.
 */
const fs = require('fs');
const path = require('path');

const SRC = __dirname;
const lies = (...teile) => fs.readFileSync(path.join(SRC, ...teile), 'utf8');

const NEU_IN_CSS = [
  { name: '@starting-style (Safari 17.5)', muster: /@starting-style/ },
  { name: '@scope (Safari 17.4)', muster: /@scope/ },
  { name: '@property (Firefox 128)', muster: /@property/ },
  { name: '@container style() (Safari 18)', muster: /@container[^{]*\bstyle\(/ },
  { name: 'light-dark() (Safari 17.5)', muster: /\blight-dark\(/ },
  { name: 'relative Farben wie rgb(from …) (Safari 18)', muster: /\b(rgba?|hsla?|hwb|oklch|oklab|lch|lab|color)\(from\b/ },
  { name: 'round(), mod(), rem() (Chrome 125)', muster: /[^\w-](round|mod|rem)\(/ },
  { name: 'linear() als Kurve (Safari 17.2)', muster: /[^\w-]linear\(/ },
  { name: 'calc-size(), interpolate-size (nur Chrome)', muster: /\b(calc-size\(|interpolate-size)/ },
  { name: 'transition-behavior (Safari 18)', muster: /transition-behavior|allow-discrete/ },
  { name: 'Ankerpositionen (Safari 26)', muster: /\b(anchor-name|position-anchor|position-area|anchor\()/ },
  { name: 'Popover (Safari 17)', muster: /:popover-open/ },
  { name: 'field-sizing (Safari 26)', muster: /field-sizing/ },
  { name: 'content-visibility (Safari 18)', muster: /content-visibility/ },
  { name: 'subgrid (Chrome 117)', muster: /\bsubgrid\b/ },
  { name: 'scrollgesteuerte Animation (Safari 26)', muster: /\b(animation|scroll|view)-timeline/ },
  { name: ':user-valid, :user-invalid (Safari 16.5)', muster: /:user-(in)?valid/ },
];

const NEU_IN_JS = [
  { name: 'Object.groupBy, Map.groupBy (Safari 17.4)', muster: /\b(Object|Map)\.groupBy\(/ },
  { name: 'Promise.withResolvers, Promise.try (Safari 17.4)', muster: /\bPromise\.(withResolvers|try)\(/ },
  { name: 'Array.fromAsync (Chrome 121)', muster: /\bArray\.fromAsync\(/ },
  { name: 'URL.canParse, URL.parse (Safari 17)', muster: /\bURL\.(canParse|parse)\(/ },
  { name: 'AbortSignal.any (Safari 17.4)', muster: /\bAbortSignal\.any\(/ },
  { name: 'Mengenrechnung auf Set (Safari 17)', muster: /\.(union|intersection|difference|symmetricDifference|isSubsetOf|isSupersetOf|isDisjointFrom)\(/ },
  { name: 'Iterator-Helfer wie .values().map() (Safari 18.4)', muster: /\.(values|keys|entries)\(\)\s*\.(map|filter|take|drop|flatMap|reduce|toArray|forEach|some|every|find)\(/ },
  { name: 'Intl.DurationFormat, Intl.Segmenter (Firefox 125)', muster: /\bIntl\.(DurationFormat|Segmenter)\b/ },
  { name: 'RegExp.escape (Safari 18.2)', muster: /\bRegExp\.escape\(/ },
  { name: 'requestIdleCallback (fehlt in Safari)', muster: /\brequestIdleCallback\(/ },
  { name: 'Popover-Funktionen (Safari 17)', muster: /\.(showPopover|hidePopover|togglePopover)\(/ },
  { name: 'Element.checkVisibility (Safari 17.4)', muster: /\.checkVisibility\(/ },
  {
    name: 'document.startViewTransition (Safari 18)',
    muster: /\.startViewTransition\(/,
    erlaubt: ['utils/farbwechsel.js', 'utils/recipeViewTransition.js'], // ohne sie wechselt die Ansicht sofort
  },
];

function dateien(dir, endung) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((eintrag) => {
    const voll = path.join(dir, eintrag.name);
    if (eintrag.isDirectory()) return dateien(voll, endung);
    return endung.test(eintrag.name) && !/\.test\.js$/.test(eintrag.name) ? [voll] : [];
  });
}

const ohneKommentare = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

function funde(endung, liste) {
  return dateien(SRC, endung).flatMap((datei) => {
    const text = ohneKommentare(fs.readFileSync(datei, 'utf8'));
    const name = path.relative(SRC, datei).split(path.sep).join('/');
    return liste
      .filter(({ muster, erlaubt = [] }) => muster.test(text) && !erlaubt.includes(name))
      .map((neu) => `${name}: ${neu.name}`);
  });
}

describe('Unterstützte Browser', () => {
  test('CSS nutzt nichts, was iOS 16.4, Chrome 111 oder Firefox 121 nicht kennen', () => {
    expect(funde(/\.css$/, NEU_IN_CSS)).toEqual([]);
  });

  test('JavaScript auch nicht, außer mit Rückfall', () => {
    expect(funde(/\.js$/, NEU_IN_JS)).toEqual([]);
  });

  test('Build-Ziel und README nennen dieselben Versionen', () => {
    const ziel = lies('..', 'vite.config.mjs').match(/target: \[(.*)\]/)[1];
    expect(ziel).toBe("'ios16.4', 'safari16.4', 'chrome111', 'edge111', 'firefox121'");
    const readme = lies('..', 'README.md');
    ['iOS/iPadOS 16.4', 'Chrome and Edge 111', 'Firefox 121'].forEach((text) => expect(readme).toContain(text));
  });
});
