import fs from 'fs';
import path from 'path';

/**
 * Der Streifen unter der Statusleiste des iPhones ist mit abgedunkelt (index.css, regeln.md R4): body trägt den Ton, den das
 * Abdunkeln aus dem Grund der Seite macht. Der Ton steht als fester Wert in tokens.css: Ändert sich das Abdunkeln oder der Grund
 * der Seite, muss er mit.
 */
const lies = (...teile) => fs.readFileSync(path.join(__dirname, ...teile), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const css = lies('index.css');
const tokens = lies('tokens.css');
const regel = (selektor) => css.split(`${selektor} {`)[1]?.split('}')[0];

// Hell zuerst, dann dunkel
const werte = (name) => [...tokens.matchAll(new RegExp(`--${name}: ([^;]+);`, 'g'))].map((treffer) => treffer[1]);
const hex = (farbe) => [1, 3, 5].map((ab) => parseInt(farbe.slice(ab, ab + 2), 16));
const rgba = (farbe) => (farbe === 'transparent' ? [0, 0, 0, 0] : farbe.match(/[\d.]+/g).map(Number));

const EINFUEHRUNG = '> .seiten-einfuehrung:not([hidden])';

test.each([
  ['ein Fenster der App', 'dialog', 'color-dialog-scrim', '.dialog-grund'],
  ['die Rezept-Vorschau', 'vorschau', 'color-vorschau-scrim', '.rezept-vorschau-overlay:not(.rezept-vorschau-overlay--schliesst)'],
  ['die Einführung einer Seite', 'einfuehrung', 'color-einfuehrung-grund', EINFUEHRUNG],
])('%s: body trägt den Ton, den das Abdunkeln aus dem Grund der Seite macht, hell und dunkel', (_, name, schleier, selektor) => {
  expect(regel(`body:has(${selektor})`)).toContain(`background: var(--color-${name}-streifen);`);
  const grund = werte('color-bg').map(hex);
  const streifen = werte(`color-${name}-streifen`).map(hex);
  const dunkelt = werte(schleier).map(rgba);
  expect([grund, streifen, dunkelt].map((liste) => liste.length)).toEqual([2, 2, 2]);
  streifen.forEach((ton, modus) => {
    const alpha = dunkelt[modus][3];
    ton.forEach((kanal, i) => {
      expect(Math.abs(kanal - (dunkelt[modus][i] * alpha + grund[modus][i] * (1 - alpha)))).toBeLessThanOrEqual(1);
    });
  });
});

test('die Seite behält dabei ihren Grund: Er liegt als Fläche über dem von body und unter allem anderen', () => {
  const grund = regel(`body:has(.dialog-grund, .rezept-vorschau-overlay, ${EINFUEHRUNG})::before`);
  expect(grund).toContain('background: var(--color-bg);');
  expect(grund).toMatch(/position: fixed;\s+inset: 0;\s+z-index: -\d+;/);
});

test('gedruckt wird der Streifen nicht: Seine Regeln gelten nur am Bildschirm', () => {
  expect(css.split('@media screen {')[1]).toContain('body:has(.dialog-grund)');
  expect(css.split('@media screen {')[0]).not.toContain('-streifen');
});
