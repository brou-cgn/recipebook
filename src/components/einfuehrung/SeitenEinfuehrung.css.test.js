import fs from 'fs';
import path from 'path';

const lies = (...teile) => fs.readFileSync(path.join(__dirname, ...teile), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const css = lies('SeitenEinfuehrung.css');
const regel = (selektor) => css.split(`${selektor} {`)[1]?.split('}')[0];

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

  test('an einer anderen Stelle tauchen sie gar nicht erst auf, und die unsichtbare Karte nimmt keinen Tipp an', () => {
    expect(css).toMatch(/\[data-versetzt\][^{]*__rahmen[^{]*__karte[^{]*\{\s*transition: none;/);
    expect(regel(`${GETAN} .seiten-einfuehrung__karte`)).toContain('pointer-events: none;');
  });
});
