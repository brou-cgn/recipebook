/**
 * Dialoge (Tech-Check A9, AGENTS.md, UI-Regeln): Fokus, Tab, Escape und Scroll-Sperre stehen einmal in
 * `hooks/useDialog.js`. Bis Dezember 2026 brachte jeder Dialog seine eigene Auswahl davon mit: Mal schloss
 * Escape zwei Fenster auf einmal, mal gar keins, und mit der Tastatur kam man hinter fast jedes.
 *
 * Geprüft wird am Syntaxbaum:
 * - Wer ein Element mit role="dialog" bzw. "alertdialog" oder aria-modal baut, ruft useDialog auf. Mit Hintergrund und
 *   Karte geht es einfacher mit `components/DialogHuelle.js`, dort steht beides nicht im eigenen Code.
 * - Wer eine Fläche über die ganze Seite legt (Klasse auf …-overlay, …-backdrop oder …-scrim), hat einen Dialog gebaut.
 *   Ausnahmen mit Grund stehen in KEIN_DIALOG.
 * - Wie der Grund hinter einem Dialog aussieht, steht nur in `components/DialogGrund.css` (Klasse `dialog-grund`, DialogHuelle
 *   setzt sie selbst). Bis Dezember 2026 war er mal weichgezeichnet, mal in drei Stufen abgedunkelt. Ausnahmen mit Grund
 *   stehen in EIGENER_GRUND.
 * - useModalScrollLock ruft nur useDialog auf. Zwei Sperren in einem Fenster fallen sonst erst auf, wenn die Seite
 *   danach gesperrt bleibt.
 */
const fs = require('fs');
const path = require('path');
const { parse } = require('@babel/parser');

const SRC = __dirname;
const FLAECHE = /(^|[-_])(overlay|backdrop|scrim)$/;
const KEIN_DIALOG = {
  // Unsichtbare Fläche hinter dem Kontextmenü einer Zutat: Ein Klick daneben schließt das Menü, es ist kein Dialog
  'components/rezeptformular/Zeile.js': ['context-menu-backdrop'],
};
const EIGENER_GRUND = {
  // Zeigt auf eine Stelle der Seite: Dort hat der Grund ein Loch, weichgezeichnet wäre sie nicht zu erkennen
  'components/AtelierOnboardingOverlay.js': ['atelier-onboarding-overlay'],
  // Füllt den ganzen Bildschirm, dahinter ist nichts zu sehen
  'components/AtelierSwipeTrainerOverlay.js': ['atelier-swipe-trainer-overlay'],
  // Nach langem Druck auf ein Rezept, gestaltet wie das Kontextmenü in iOS
  'components/RezeptVorschau.js': ['rezept-vorschau-overlay'],
  // Wartezeichen ohne Karte: Die Seite bleibt darunter zu erkennen
  'components/SavingOverlay.js': ['saving-overlay'],
};

function quelldateien(ordner, endung) {
  return fs.readdirSync(ordner, { withFileTypes: true }).flatMap((eintrag) => {
    const voll = path.join(ordner, eintrag.name);
    if (eintrag.isDirectory()) return quelldateien(voll, endung);
    return eintrag.name.endsWith(endung) && !eintrag.name.includes('.test.') ? [voll] : [];
  });
}

const kurz = (voll) => path.relative(SRC, voll).split(path.sep).join('/');

function besuche(knoten, tue) {
  if (!knoten || typeof knoten !== 'object') return;
  if (Array.isArray(knoten)) { knoten.forEach((k) => besuche(k, tue)); return; }
  if (typeof knoten.type === 'string') tue(knoten);
  Object.entries(knoten).forEach(([name, wert]) => {
    if (name !== 'loc' && name !== 'leadingComments' && name !== 'trailingComments' && name !== 'innerComments') besuche(wert, tue);
  });
}

/** Alle festen Texte in einem Attribut, auch aus Vorlagen wie `a${b ? ' c' : ''}` */
function texte(wert) {
  const gefunden = [];
  besuche(wert, (k) => {
    if (k.type === 'StringLiteral') gefunden.push(k.value);
    if (k.type === 'TemplateElement') gefunden.push(k.value.raw);
  });
  return gefunden;
}

function pruefe(quelle) {
  const baum = parse(quelle, { sourceType: 'module', plugins: ['jsx'] });
  const ergebnis = { rollen: [], flaechen: [], ohneGrund: [], grundKlassen: [], ruftHook: false, sperrt: false };
  besuche(baum.program, (k) => {
    if (k.type === 'CallExpression' && k.callee.type === 'Identifier') {
      if (k.callee.name === 'useDialog') ergebnis.ruftHook = true;
      if (k.callee.name === 'useModalScrollLock') ergebnis.sperrt = true;
    }
    if (k.type === 'JSXAttribute' && k.name.name === 'grundKlasse') {
      ergebnis.grundKlassen.push(...texte(k.value).flatMap((t) => t.split(/\s+/)).filter(Boolean));
    }
    if (k.type !== 'JSXOpeningElement' || k.name.type !== 'JSXIdentifier' || !/^[a-z]/.test(k.name.name)) return;
    k.attributes.filter((a) => a.type === 'JSXAttribute').forEach((a) => {
      const name = a.name.name;
      if (name === 'aria-modal') ergebnis.rollen.push(a.loc.start.line);
      if (name === 'role' && texte(a.value).some((t) => /^(alert)?dialog$/.test(t))) ergebnis.rollen.push(a.loc.start.line);
      if (name === 'className') {
        const klassen = texte(a.value).flatMap((t) => t.split(/\s+/));
        const flaechen = klassen.filter((klasse) => FLAECHE.test(klasse)).map((klasse) => ({ klasse, zeile: a.loc.start.line }));
        ergebnis.flaechen.push(...flaechen);
        if (!klassen.includes('dialog-grund')) ergebnis.ohneGrund.push(...flaechen);
      }
    });
  });
  return ergebnis;
}

/** Regeln eines Stylesheets, auch die in @media, die Aussehen und Weichzeichner einer dieser Klassen festlegen */
function regelnFuerGrund(css, klassen) {
  return [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, , angaben]) => /(^|[;\s])(background(-color)?|(-webkit-)?backdrop-filter)\s*:/.test(angaben))
    .flatMap(([, selektor]) => selektor.split(',').map((teil) => teil.trim()))
    .filter((teil) => [...teil.split(/[\s>+~]+/).at(-1).matchAll(/\.([\w-]+)/g)].some(([, klasse]) => klassen.has(klasse)));
}

const dateien = quelldateien(SRC, '.js').map((voll) => ({ datei: kurz(voll), ...pruefe(fs.readFileSync(voll, 'utf8')) }));
const ausgenommen = (datei, klasse) => [KEIN_DIALOG, EIGENER_GRUND].some((liste) => (liste[datei] || []).includes(klasse));

describe('Dialoge nutzen useDialog (Tech-Check A9)', () => {
  it('ein Element mit role="dialog" oder aria-modal steht nur, wo useDialog Fokus, Tab, Escape und Scroll-Sperre regelt', () => {
    const verstoesse = dateien
      .filter(({ rollen, ruftHook }) => rollen.length && !ruftHook)
      .map(({ datei, rollen }) => `${datei}:${rollen[0]}`);
    expect(verstoesse).toEqual([]);
  });

  it('eine Fläche über der ganzen Seite gehört zu einem Dialog (DialogHuelle oder useDialog)', () => {
    const verstoesse = dateien
      .filter(({ ruftHook }) => !ruftHook)
      .flatMap(({ datei, flaechen }) => flaechen
        .filter(({ klasse }) => !(KEIN_DIALOG[datei] || []).includes(klasse))
        .map(({ klasse, zeile }) => `${datei}:${zeile} .${klasse}`));
    expect(verstoesse).toEqual([]);
  });

  it('nur useDialog sperrt das Scrollen der Seite', () => {
    const verstoesse = dateien.filter(({ datei, sperrt }) => sperrt && datei !== 'hooks/useDialog.js').map(({ datei }) => datei);
    expect(verstoesse).toEqual([]);
  });

  it('hinter jedem Dialog liegt der gemeinsame Grund (dialog-grund)', () => {
    const verstoesse = dateien.flatMap(({ datei, ohneGrund }) => ohneGrund
      .filter(({ klasse }) => !ausgenommen(datei, klasse))
      .map(({ klasse, zeile }) => `${datei}:${zeile} .${klasse}`));
    expect(verstoesse).toEqual([]);
  });

  it('wie der Grund aussieht, steht nur in DialogGrund.css', () => {
    const klassen = new Set(dateien.flatMap(({ datei, flaechen, grundKlassen }) => [
      ...flaechen.map(({ klasse }) => klasse).filter((klasse) => !ausgenommen(datei, klasse)), ...grundKlassen,
    ]));
    const verstoesse = quelldateien(SRC, '.css')
      .flatMap((voll) => regelnFuerGrund(fs.readFileSync(voll, 'utf8'), klassen).map((selektor) => `${kurz(voll)} ${selektor}`));
    expect(verstoesse).toEqual([]);
  });

  it('führt nur Ausnahmen, die es noch gibt', () => {
    const veraltet = [...Object.entries(KEIN_DIALOG), ...Object.entries(EIGENER_GRUND)].flatMap(([datei, klassen]) => {
      const vorhanden = (dateien.find((d) => d.datei === datei)?.flaechen || []).map(({ klasse }) => klasse);
      return klassen.filter((klasse) => !vorhanden.includes(klasse)).map((klasse) => `${datei} .${klasse}`);
    });
    expect(veraltet).toEqual([]);
  });

  it('erkennt einen Dialog ohne Hook, auch in einer Vorlage', () => {
    const quelle = `
      function Alt({ zu }) {
        return <div className={\`mein-overlay\${zu ? ' mein-overlay--zu' : ''}\`}><div role="dialog" aria-modal="true" /></div>;
      }`;
    const flaechen = [{ klasse: 'mein-overlay', zeile: 3 }];
    expect(pruefe(quelle)).toEqual({ rollen: [3, 3], flaechen, ohneGrund: flaechen, grundKlassen: [], ruftHook: false, sperrt: false });
  });

  it('erkennt einen eigenen Grund, im Code und im Stylesheet', () => {
    const { ohneGrund, grundKlassen } = pruefe(`
      const a = <button className="dialog-grund mein-sheet-scrim" />;
      const b = <DialogHuelle grundKlasse={\`mein-overlay\${zu ? ' mein-overlay--zu' : ''}\`} />;`);
    expect(ohneGrund).toEqual([]);
    expect(grundKlassen.sort()).toEqual(['mein-overlay', 'mein-overlay--zu']);

    const css = `
      /* .mein-overlay { background: red; } */
      .mein-overlay { position: fixed; }
      .mein-overlay .karte { background: white; }
      @media (max-width: 480px) { .liste, .form .mein-overlay { backdrop-filter: blur(2px); } }`;
    expect(regelnFuerGrund(css, new Set(grundKlassen))).toEqual(['.form .mein-overlay']);
  });
});
