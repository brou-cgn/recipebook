/**
 * Button-System (Tech-Check A8, AGENTS.md, UI-Regeln): Knöpfe nutzen components/Button.js mit
 * den Rollen primary, secondary, danger, danger-quiet und ghost, statt eigener Knopf-Klassen je
 * Bildschirm (das Interface Inventory vom 21.11.2026 fand 21 Varianten allein für „Speichern“).
 *
 * Gezählt werden je CSS-Datei die Regeln, die eine eigene Knopf-Klasse mit Fläche gestalten:
 * die letzte Stufe des Selektors trägt eine Klasse mit „btn“ oder „button“ im Namen, und die
 * Regel setzt background oder background-color auf eine Farbe. Ausgenommen sind Bausteine
 * außerhalb des Systems: schwebende runde Knöpfe (fab), DeleteRowButton und sein neutrales Gegenstück
 * RowIconButton, Chips, Tabs, Schalter, Pillen, Bilder in Knöpfen (…-image, …-img), die Werkzeug-Schalter
 * im Menüband des Vorlagen-Editors der Druckformate
 * (Fett/Kursiv, Ausrichtung, Segmente, Zoom, Ausblenden: Werkzeuge in der Höhe des Bands wie in Word, keine
 * Aktion mit Rolle), Symbol-Knöpfe ohne Text (konfigurierbare Icons, Suche und Menü in der Kopfzeile,
 * Suchfeld leeren), die Bedienelemente der Rezeptansicht mit eigener Gestalt (Plus/Minus der Portionen,
 * Timer, Alarm), Zeilen als Knopf (Fragen der Hilfe, Namen in Verwaltungslisten) und die Teilnehmerseite
 * des Wichtelns, die ihre Gestaltung behält (Entscheidung vom 21.11.2026). Ebenso gezählt
 * werden Knöpfe, die ihr Container gestaltet (letzte Stufe ist das Element button, etwa
 * „.list-input button“, so fielen acht Hinzufügen-Knöpfe durch); ausgenommen sind dort Einträge in
 * Auswahllisten und Kontextmenüs.
 * Der Altbestand ist seit dem 28.12.2026 umgestellt: Jede neue Regel für einen eigenen Knopf ist ein Fehler.
 */
const fs = require('fs');
const path = require('path');
const { parse } = require('@babel/parser');

const SRC = __dirname;
const EXEMPT_FILES = ['tokens.css', 'Button.css'];
const BUTTON_CLASS = /(^|[-_])(btn|button)([-_]|$)/;
const OUTSIDE_SYSTEM = /fab|delete-row|row-icon|chip|tab|toggle|switch|pill|ui-button|-(image|img)$/;
const NO_SURFACE = /^(transparent|none|inherit|initial|unset|revert)(\s*!important)?$/i;
// Werkzeug-Schalter des Vorlagen-Editors (print/templateEditor/Segmented.js und Ribbon.js, ToolButton):
// aria-pressed bzw. role="radio", gehören nicht ins Rollen-System; dazu der Griff zum Verschieben am gewählten
// Element auf dem Blatt (print/FlowPage.js, feste Farben wie die Auswahl, Stufe 6 des Vorhabens Drucklayout)
const EDITOR_TOOLS = /^(tfe-seg-btn|tfe-tb-btn|ppf-grip)/;
// Symbol-Knöpfe ohne Text: Ihre Gestalt ist das Symbol, keine Rolle, daher nicht über components/Button.js.
// Die Symbole, die unter „Bilder & Icons“ konfigurierbar sind (Rezeptansicht: Favorit, Privat, Kochdatum;
// Rezeptformular: Zutat/Schritt hinzufügen, Webimport, Foto-Scan, Import; Rezept- und Menüliste: Filter, Favoriten,
// Rezept hinzufügen, am Handy schwebend; Startseite: Rezept zur Sammlung hinzufügen; Nährwert-Dialog: automatisch
// berechnen; Rezept-, Menü- und Gruppenansicht: Einkaufsliste; Gruppenansicht: Einstellungen der Liste; Rezeptansicht und
// Kochtagebuch: Folgen), dazu Suche und Menü in der Kopfzeile und das Leeren eines Suchfelds
const ICON_BUTTONS = /^(favorite-button|shopping-list-trigger-button|list-settings-trigger-button|follow-button|private-badge-button|cook-date-button|add-item-button|import-button-header|ocr-scan-button-header|webimport-button-header|filter-button|menu-favorites-filter-button|add-icon-button|startseite-add-recipe-btn|nutrition-autocalc-header-btn|search-btn|search-clear-btn|mobile-search-clear-btn|hamburger-btn)/;
// Bedienelemente der Rezeptansicht und des Kochmodus mit eigener Gestalt: Plus/Minus der Portionen, Timer im
// Schritt, Kacheln der Kochsitzung, Bring! (Marke) und der Alarm-Knopf des Timers (eigene Alarmfarbe --color-alarm)
const RECIPE_CONTROLS = /^(serving-btn|portion-selector-btn|step-timer-start-btn|cooking-rail-button|shopping-list-bring-btn|alarm-modal-stop-btn)/;
// Zeilen als Knopf sind Listenzeilen, keine Knöpfe des Systems: Aufklapp-Zeilen (aria-expanded) wie die Fragen der
// Hilfe und Namen in Verwaltungslisten, die ihre Bearbeitung öffnen (Icon-Verwaltung, Speisekategorien)
const ROW_BUTTONS = /^(faq-question-btn|bia-row-name-btn)/;
// Teilnehmerseite des Wichtelns: eigene Gestaltung für Gäste ohne Konto (WichtelTeilnahmePage.css)
const GUEST_PAGE = /^wt-btn/;
const OWN_SHAPES = [EDITOR_TOOLS, ICON_BUTTONS, RECIPE_CONTROLS, ROW_BUTTONS, GUEST_PAGE];
const BARE_BUTTON = /^button(?![\w-])/;
// Einträge in Auswahllisten und Kontextmenüs sind Listenzeilen, keine Knöpfe des Systems
const LIST_CONTAINER = /dropdown|context-menu|typeahead|matches|suggest|autocomplete/;

function cssFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return cssFiles(full);
    return /\.css$/.test(entry.name) && !EXEMPT_FILES.includes(entry.name) ? [full] : [];
  });
}

const TEXT_CROSS = />\s*[×✕✖]\s*<\/(?:button|Button|RowIconButton)>/g;

function jsFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return jsFiles(full);
    return /\.js$/.test(entry.name) && !/\.test\.js$/.test(entry.name) ? [full] : [];
  });
}

/** Alle Knoten eines Syntaxbaums, mit den Elementen darüber. */
function besuche(knoten, tuWas, darueber = []) {
  if (!knoten || typeof knoten.type !== 'string') return;
  tuWas(knoten, darueber);
  const weiter = knoten.type === 'JSXElement' ? [...darueber, knoten] : darueber;
  Object.values(knoten).flat().forEach((kind) => besuche(kind, tuWas, weiter));
}

const elementName = (element) => element.openingElement.name.name;
/** Quelltext eines Attributs, '' wenn es fehlt. */
function attribut(element, name, source) {
  const fund = element.openingElement.attributes.find((a) => a.type === 'JSXAttribute' && a.name.name === name);
  return fund ? source.slice(fund.value.start, fund.value.end) : '';
}

/** <label>, die ein verstecktes Datei-Feld umschließen oder über htmlFor bedienen. */
function labelsAlsDateiKnopf(source) {
  if (!source.includes('type="file"')) return [];
  const labels = [];
  const felder = [];
  besuche(parse(source, { sourceType: 'module', plugins: ['jsx'] }).program, (knoten, darueber) => {
    if (knoten.type !== 'JSXElement') return;
    if (elementName(knoten) === 'label') labels.push(attribut(knoten, 'htmlFor', source));
    if (elementName(knoten) === 'input' && attribut(knoten, 'type', source) === '"file"' && /display: 'none'/.test(attribut(knoten, 'style', source))) {
      felder.push({ id: attribut(knoten, 'id', source).replace(/"/g, ''), imLabel: darueber.some((element) => elementName(element) === 'label') });
    }
  });
  return felder.flatMap(({ id, imLabel }) => {
    if (imLabel) return ['<label> um ein Datei-Feld'];
    return id && labels.some((ziel) => ziel.includes(id)) ? [`<label htmlFor="${id}">`] : [];
  });
}

/** Regeln (auch in @media) als {selector, body}, ohne Kommentare. */
function cssRules(css) {
  const rules = [];
  const pattern = /([^{}@;]+)\{([^{}]*)\}/g;
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let match;
  while ((match = pattern.exec(text))) rules.push({ selector: match[1].trim(), body: match[2] });
  return rules;
}

function ownButtonRules(css) {
  return cssRules(css).filter(({ selector, body }) => {
    const surface = /(?:^|;|\s)background(?:-color)?\s*:\s*([^;]+)/.exec(body);
    if (!surface || NO_SURFACE.test(surface[1].trim())) return false;
    return selector.split(',').some((single) => {
      const parts = single.trim().split(/\s+|>|\+|~/).filter(Boolean);
      const last = parts[parts.length - 1] || '';
      const classes = (last.match(/\.[A-Za-z_-][\w-]*/g) || []).map((c) => c.slice(1));
      if (BARE_BUTTON.test(last)) {
        const containers = (single.match(/\.[A-Za-z_-][\w-]*/g) || []).map((c) => c.slice(1));
        return !classes.some((c) => OUTSIDE_SYSTEM.test(c)) && !containers.some((c) => LIST_CONTAINER.test(c));
      }
      return classes.some((c) => BUTTON_CLASS.test(c) && !OUTSIDE_SYSTEM.test(c) && !OWN_SHAPES.some((shape) => shape.test(c)));
    });
  });
}

describe('Button-System (Tech-Check A8)', () => {
  it('gestaltet keine eigenen Knöpfe mit Fläche; dafür components/Button.js nutzen', () => {
    const verstoesse = cssFiles(SRC).flatMap((file) => ownButtonRules(fs.readFileSync(file, 'utf8'))
      .map(({ selector }) => `${path.relative(SRC, file).split(path.sep).join('/')}: ${selector.replace(/\s+/g, ' ')}; <Button variant="…"> aus components/Button.js nutzen`));
    expect(verstoesse).toEqual([]);
  });

  // Schließen: RowIconButton mit CloseThinIcon. Entfernen: DeleteRowButton. Beide bringen Größe, Trefferfläche und Namen mit.
  it('schreibt kein Kreuz als Text in einen Knopf', () => {
    const verstoesse = jsFiles(SRC).flatMap((file) => (fs.readFileSync(file, 'utf8').match(TEXT_CROSS) || [])
      .map(() => path.relative(SRC, file).split(path.sep).join('/')));
    expect(verstoesse).toEqual([]);
    expect('<button onClick={zu}>\n  ×\n</button>').toMatch(new RegExp(TEXT_CROSS.source));
  });

  // Ein <label> um oder für ein verstecktes Datei-Feld sieht aus wie ein Knopf, ist aber nicht mit Tab erreichbar (Tech-Check M26)
  it('nimmt für ein verstecktes Datei-Feld einen echten Knopf, kein <label>', () => {
    const verstoesse = jsFiles(SRC).flatMap((file) => labelsAlsDateiKnopf(fs.readFileSync(file, 'utf8'))
      .map((fund) => `${path.relative(SRC, file).split(path.sep).join('/')}: ${fund}; components/DateiKnopf.js oder Button.js nutzen`));
    expect(verstoesse).toEqual([]);
    const versteckt = 'type="file" style={{ display: \'none\' }}';
    expect(labelsAlsDateiKnopf(`<label className="x">+<input ${versteckt} /></label>`)).toEqual(['<label> um ein Datei-Feld']);
    expect(labelsAlsDateiKnopf(`<p><label htmlFor="bild">+</label><input id="bild" ${versteckt} /></p>`)).toEqual(['<label htmlFor="bild">']);
    expect(labelsAlsDateiKnopf(`<p><label htmlFor="name">Name</label><input id="name" type="text" /><input ${versteckt} /></p>`)).toEqual([]);
  });

  it('erkennt eigene Knöpfe und lässt Bausteine außerhalb des Systems aus', () => {
    const css = `
      .save-btn { background: #402c1c; }
      .save-btn:hover { background-color: var(--color-brand); }
      .card .share-button { background: #fff; }
      .ghost-btn { background: transparent; }
      .edit-fab-button { background: white; }
      .filter-chip-btn { background: #eee; }
      .settings-tab-button { background: #eee; }
      .button-icon-image { background: #fff; }
      .menu-image-change-btn { background: #402c1c; }
      .row > .icon-wrap { background: #fff; }
      .list-input button { background: #402c1c; }
      .list-input > button:hover { background: #1a1a1a; }
      .toolbar button.ui-button { background: #fff; }
      .unit-typeahead-dropdown button:hover { background: #eee; }
      .ingredient-context-menu button:hover { background: #eee; }
      .tfe-tb-btn--active { background: #5a3e2b; }
      .tfe-seg-btn { background: #fff; }
      .favorite-button--active { background: #fde8e8; }
      .serving-btn:hover { background: #402c1c; }
      .search-btn:hover { background: rgba(0, 0, 0, 0.06); }
      .menu-favorites-filter-button.active { background: #df7a00; }
      .faq-question-btn:hover { background: #f5f5f5; }
      .bia-row-name-btn:hover { background: #f5f5f5; }
      .row-icon-button:hover { background: var(--color-hover-overlay); }
    `;
    expect(ownButtonRules(css).map((r) => r.selector)).toEqual([
      '.save-btn',
      '.save-btn:hover',
      '.card .share-button',
      '.menu-image-change-btn',
      '.list-input button',
      '.list-input > button:hover',
    ]);
  });
});
