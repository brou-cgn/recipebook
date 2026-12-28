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
 * - useModalScrollLock ruft nur useDialog auf. Zwei Sperren in einem Fenster fallen sonst erst auf, wenn die Seite
 *   danach gesperrt bleibt.
 */
const fs = require('fs');
const path = require('path');
const { parse } = require('@babel/parser');

const SRC = __dirname;
const FLAECHE = /(^|-)(overlay|backdrop|scrim)$/;
const KEIN_DIALOG = {
  // Unsichtbare Fläche hinter dem Kontextmenü einer Zutat: Ein Klick daneben schließt das Menü, es ist kein Dialog
  'components/RecipeForm.js': ['context-menu-backdrop'],
};

function quelldateien(ordner) {
  return fs.readdirSync(ordner, { withFileTypes: true }).flatMap((eintrag) => {
    const voll = path.join(ordner, eintrag.name);
    if (eintrag.isDirectory()) return quelldateien(voll);
    return eintrag.name.endsWith('.js') && !eintrag.name.includes('.test.') ? [voll] : [];
  });
}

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
  const ergebnis = { rollen: [], flaechen: [], ruftHook: false, sperrt: false };
  besuche(baum.program, (k) => {
    if (k.type === 'CallExpression' && k.callee.type === 'Identifier') {
      if (k.callee.name === 'useDialog') ergebnis.ruftHook = true;
      if (k.callee.name === 'useModalScrollLock') ergebnis.sperrt = true;
    }
    if (k.type !== 'JSXOpeningElement' || k.name.type !== 'JSXIdentifier' || !/^[a-z]/.test(k.name.name)) return;
    k.attributes.filter((a) => a.type === 'JSXAttribute').forEach((a) => {
      const name = a.name.name;
      if (name === 'aria-modal') ergebnis.rollen.push(a.loc.start.line);
      if (name === 'role' && texte(a.value).some((t) => /^(alert)?dialog$/.test(t))) ergebnis.rollen.push(a.loc.start.line);
      if (name === 'className') {
        texte(a.value).flatMap((t) => t.split(/\s+/)).filter((klasse) => FLAECHE.test(klasse))
          .forEach((klasse) => ergebnis.flaechen.push({ klasse, zeile: a.loc.start.line }));
      }
    });
  });
  return ergebnis;
}

const dateien = quelldateien(SRC).map((voll) => ({
  datei: path.relative(SRC, voll).split(path.sep).join('/'),
  ...pruefe(fs.readFileSync(voll, 'utf8')),
}));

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

  it('führt nur Ausnahmen, die es noch gibt', () => {
    const veraltet = Object.entries(KEIN_DIALOG).flatMap(([datei, klassen]) => {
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
    expect(pruefe(quelle)).toEqual({
      rollen: [3, 3], flaechen: [{ klasse: 'mein-overlay', zeile: 3 }], ruftHook: false, sperrt: false,
    });
  });
});
