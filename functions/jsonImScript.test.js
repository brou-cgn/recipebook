/**
 * JSON in HTML-Seiten (Tech-Check F6, S55): der Helfer selbst und die Regel dazu. In einer HTML-Vorlage steht
 * JSON.stringify nie ungeschützt, und in einem script-Block steht nur, was durch jsonImScript gegangen ist.
 *
 * Geprüft werden Vorlagen und mit + verkettete Texte im Syntaxbaum, auch über Variablen derselben Datei
 * (`const jsonLd = …`). Was als Parameter aus einer anderen Funktion kommt, sieht der Test nur im script-Block: Dort
 * muss der Helfer in derselben Datei stehen.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const espree = require('espree');
const {jsonImScript} = require('./shared/jsonImScript');

test('jsonImScript: kein <, kein U+2028/U+2029, beim Lesen derselbe Wert', () => {
  const wert = {titel: '</script><script>x</script>', zeilen: ['<!--', 'a\u2028b\u2029c', '1 < 2 "&" \\'], leer: null};
  const json = jsonImScript(wert);
  assert.ok(!/[<\u2028\u2029]/.test(json), json);
  assert.deepEqual(JSON.parse(json), wert);
  assert.equal(jsonImScript('https://example.com/#share/1'), '"https://example.com/#share/1"');
});

function sourceFiles(dir) {
  return fs.readdirSync(dir, {withFileTypes: true}).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : sourceFiles(full);
    return entry.name.endsWith('.js') && !entry.name.endsWith('.test.js') ? [full] : [];
  });
}

const kinder = (knoten) => Object.entries(knoten)
    .filter(([feld]) => feld !== 'loc')
    .flatMap(([, wert]) => wert)
    .filter((wert) => wert && typeof wert.type === 'string');

function besuche(knoten, fn) {
  fn(knoten);
  kinder(knoten).forEach((kind) => besuche(kind, fn));
}

const istHelfer = (knoten) => knoten.type === 'CallExpression' && knoten.callee.name === 'jsonImScript';
const istStringify = (knoten) => knoten.type === 'CallExpression' && knoten.callee.type === 'MemberExpression' &&
  knoten.callee.object.name === 'JSON' && knoten.callee.property.name === 'stringify';

/** Text und eingesetzte Ausdrücke einer Vorlage bzw. einer Verkettung, in ihrer Reihenfolge. */
function stuecke(knoten) {
  if (knoten.type === 'TemplateLiteral') {
    return knoten.quasis.flatMap((text, i) => [text.value.cooked, ...knoten.expressions.slice(i, i + 1)]);
  }
  if (knoten.type === 'BinaryExpression' && knoten.operator === '+') {
    return [...stuecke(knoten.left), ...stuecke(knoten.right)];
  }
  return [typeof knoten.value === 'string' ? knoten.value : knoten];
}

// Nur echte HTML-Elemente: Ein Prompt schreibt Platzhalter wie <number or null>.
const HTML = new RegExp('<!doctype|</?(html|head|body|title|meta|link|script|style|div|section|main|header|footer|article|' +
  'p|pre|span|strong|em|h[1-6]|ul|ol|li|dl|dt|dd|table|thead|tbody|tr|td|th|a\\s+href|br|hr|img|svg|button|form|input|iframe)[\\s/>=]', 'i');

/**
 * @param {string} src - Quelltext
 * @return {string[]} „Zeile n: was“ je Verstoß
 */
function verstoesse(src) {
  const baum = espree.parse(src, {ecmaVersion: 2022, sourceType: 'commonjs', loc: true});
  // Alles, was einem Namen in dieser Datei zugewiesen wird
  const werte = new Map();
  const merke = (name, wert) => name && wert && werte.set(name, [...(werte.get(name) || []), wert]);
  besuche(baum, (k) => {
    if (k.type === 'VariableDeclarator') merke(k.id.name, k.init);
    if (k.type === 'AssignmentExpression') merke(k.left.name, k.right);
  });

  const enthaeltStringify = (knoten, gesehen = new Set()) => {
    if (istHelfer(knoten)) return false;
    if (istStringify(knoten)) return true;
    if (knoten.type === 'Identifier' && !gesehen.has(knoten.name)) {
      gesehen.add(knoten.name);
      return (werte.get(knoten.name) || []).some((wert) => enthaeltStringify(wert, gesehen));
    }
    return kinder(knoten).some((kind) => enthaeltStringify(kind, gesehen));
  };
  const nurHelfer = (knoten) => istHelfer(knoten) ||
    (knoten.type === 'Identifier' && werte.has(knoten.name) && werte.get(knoten.name).every(istHelfer));

  const funde = new Set();
  besuche(baum, (knoten) => {
    if (knoten.type !== 'TemplateLiteral' && !(knoten.type === 'BinaryExpression' && knoten.operator === '+')) return;
    const teile = stuecke(knoten);
    const texte = teile.filter((teil) => typeof teil === 'string').join('');
    if (!HTML.test(texte)) return;
    let davor = '';
    for (const teil of teile) {
      if (typeof teil === 'string') {
        davor += teil;
        continue;
      }
      const imScript = davor.toLowerCase().lastIndexOf('<script') > davor.toLowerCase().lastIndexOf('</script');
      const zeile = `Zeile ${teil.loc.start.line}`;
      if (imScript && !nurHelfer(teil)) funde.add(`${zeile}: im script-Block ohne jsonImScript`);
      else if (enthaeltStringify(teil)) funde.add(`${zeile}: JSON.stringify in einer HTML-Vorlage`);
    }
  });
  return [...funde];
}

test('die Prüfung findet JSON.stringify direkt, über eine Variable, selbst entschärft und verkettet', () => {
  const falsch = {
    direkt: 'const h = `<script>x = ${JSON.stringify(a)};</script>`;',
    variable: 'const j = JSON.stringify(a);\nconst h = `<p>${t}</p><script>${j}</script>`;',
    selbstEntschaerft: 'const j = JSON.stringify(a).replace(/</g, "");\nconst h = `<script>${j}</script>`;',
    verkettet: 'const h = "<script>" + JSON.stringify(a) + "</script>";',
    rohImScript: 'const h = `<script>x = "${a}";</script>`;',
    imAttribut: 'const h = `<div data-a="${JSON.stringify(a)}"></div>`;',
  };
  for (const [fall, src] of Object.entries(falsch)) assert.equal(verstoesse(src).length, 1, fall);

  const richtig = {
    helfer: 'const j = jsonImScript(a);\nconst h = `<script>${j}</script><script>x = ${jsonImScript(b)}</script><p>${t}</p>`;',
    keinHtml: 'const p = `Input: ${JSON.stringify(a)} {"amount": <number or null>}`; console.log("n", JSON.stringify(a));',
  };
  for (const [fall, src] of Object.entries(richtig)) assert.deepEqual(verstoesse(src), [], fall);
});

test('keine Function setzt JSON ungeschützt in HTML', () => {
  const funde = sourceFiles(__dirname).flatMap((datei) => (
    verstoesse(fs.readFileSync(datei, 'utf8')).map((fund) => `${path.relative(__dirname, datei)}, ${fund}`)
  ));
  assert.deepEqual(funde, [], 'JSON für einen script-Block kommt aus jsonImScript (shared/jsonImScript.js)');
});
