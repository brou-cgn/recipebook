import fs from 'fs';
import path from 'path';

const lies = (...teile) => fs.readFileSync(path.join(__dirname, ...teile), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const css = lies('SeitenEinfuehrung.css');
const tokens = lies('..', '..', 'tokens.css');
const regel = (selektor) => css.split(`${selektor} {`)[1]?.split('}')[0];

describe('der Streifen unter der Statusleiste des iPhones ist mit abgedunkelt (regeln.md R4)', () => {
  const LAEUFT = 'body:has(> .seiten-einfuehrung:not([hidden]))';

  test('body trägt den abgedunkelten Ton nur, solange die Einführung zu sehen ist; die Seite behält ihren Grund', () => {
    expect(regel(`\n${LAEUFT}`)).toContain('background: var(--color-einfuehrung-streifen);');
    const grund = regel(`${LAEUFT}::before`);
    expect(grund).toContain('background: var(--color-bg);');
    expect(grund).toMatch(/position: fixed;\s+inset: 0;\s+z-index: -\d+;/);
  });

  test('der Ton ist genau der, den das Abdunkeln aus dem Grund der Seite macht, hell und dunkel', () => {
    const werte = (name) => [...tokens.matchAll(new RegExp(`--${name}: ([^;]+);`, 'g'))].map((treffer) => treffer[1]);
    const hex = (farbe) => [1, 3, 5].map((ab) => parseInt(farbe.slice(ab, ab + 2), 16));
    const grund = werte('color-bg').map(hex);
    const streifen = werte('color-einfuehrung-streifen').map(hex);
    const schleier = werte('color-einfuehrung-grund').map((farbe) => farbe.match(/[\d.]+/g).map(Number));
    expect([grund, streifen, schleier].map((liste) => liste.length)).toEqual([2, 2, 2]);
    streifen.forEach((ton, modus) => {
      const alpha = schleier[modus][3];
      ton.forEach((kanal, i) => {
        const gemischt = schleier[modus][i] * alpha + grund[modus][i] * (1 - alpha);
        expect(Math.abs(kanal - gemischt)).toBeLessThanOrEqual(1);
      });
    });
  });
});

describe('Rahmen und Karte gehen mit dem Handgriff (regeln.md R10)', () => {
  const GETAN = ".seiten-einfuehrung:is([data-blende='getan'], [data-blende='zu'])";
  const RAHMEN = ':is(.seiten-einfuehrung__rahmen, .seiten-einfuehrung__ring, .seiten-einfuehrung__karte)';

  test('sie sind weg, ehe ein Fenster der App ganz dasteht, und die Stelle schließt sich erst mit „zu“', () => {
    const weg = regel(`${GETAN} ${RAHMEN}`);
    expect(weg).toContain('opacity: 0;');
    expect(Number(weg.match(/transition: opacity (\d+)ms/)[1])).toBeLessThanOrEqual(150);
    expect(regel(".seiten-einfuehrung[data-blende='zu'] .seiten-einfuehrung__blende")).toContain('opacity: 1;');
    expect(css).not.toMatch(/data-blende='getan'\][^{]*__blende/);
  });

  test('an einer anderen Stelle taucht der Rahmen gar nicht erst auf, und die unsichtbare Karte nimmt keinen Tipp an', () => {
    expect(css).toMatch(/\[data-versetzt\][^{]*__rahmen[^{]*\{\s*transition: none;/);
    expect(regel(`${GETAN} .seiten-einfuehrung__karte`)).toContain('pointer-events: none;');
  });
});
