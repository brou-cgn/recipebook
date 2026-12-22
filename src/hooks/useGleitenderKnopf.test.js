import { knopfWeg, FORM_ZURUECK, STRECKUNG } from './useGleitenderKnopf';

const zahlen = (weg) => weg.map(({ offset, left, width }) => {
  const links = parseFloat(left);
  return { offset, links, breite: parseFloat(width), rechts: links + parseFloat(width) };
});

describe('knopfWeg', () => {
  // Drei Segmente zu 100 px in einer Spur mit 2 px Rand und Abstand
  const lage = (index) => ({ left: 2 + index * 102, width: 100 });
  const wege = [[0, 1], [1, 2], [0, 2], [2, 0], [1, 0]];

  test.each(wege)('von %i nach %i: beginnt und endet genau auf den Segmenten', (a, b) => {
    const weg = zahlen(knopfWeg(lage(a), lage(b)));
    expect(weg[0]).toMatchObject({ offset: 0, links: lage(a).left, breite: 100 });
    expect(weg[weg.length - 1]).toMatchObject({ offset: 1, links: lage(b).left, breite: 100 });
  });

  test.each(wege)('von %i nach %i: beide Kanten laufen nur vorwärts', (a, b) => {
    const richtung = Math.sign(b - a);
    const weg = zahlen(knopfWeg(lage(a), lage(b)));
    weg.slice(1).forEach((punkt, i) => {
      expect((punkt.links - weg[i].links) * richtung).toBeGreaterThanOrEqual(0);
      expect((punkt.rechts - weg[i].rechts) * richtung).toBeGreaterThanOrEqual(-0.011); // Rundung auf 0,01 px
    });
  });

  test.each(wege)('von %i nach %i: streckt sich unterwegs, höchstens um den Anteil eines Segments', (a, b) => {
    const breiteste = Math.max(...zahlen(knopfWeg(lage(a), lage(b))).map(({ breite }) => breite));
    expect(breiteste).toBeGreaterThan(130);
    expect(breiteste).toBeLessThanOrEqual(100 * (1 + STRECKUNG));
  });

  test('hat kurz vor dem Ende wieder seine Form und ist dann noch unterwegs', () => {
    const letztes = zahlen(knopfWeg(lage(0), lage(1))).filter(({ offset }) => offset >= FORM_ZURUECK);
    letztes.forEach(({ breite }) => expect(breite).toBe(100));
    expect(lage(1).left - letztes[0].links).toBeGreaterThan(3);
  });

  test('verändert nur Lage und Breite, nicht die Höhe', () => {
    knopfWeg(lage(0), lage(1)).forEach((punkt) => {
      expect(Object.keys(punkt).sort()).toEqual(['left', 'offset', 'width']);
    });
  });

  test('bleibt auch nach einer Unterbrechung, schon gestreckt, in der Spur', () => {
    [[{ left: 60, width: 138 }, lage(0)], [{ left: 160, width: 142 }, lage(2)], [{ left: 80, width: 140 }, lage(1)]]
      .forEach(([von, nach]) => zahlen(knopfWeg(von, nach)).forEach(({ links, rechts }) => {
        expect(links).toBeGreaterThanOrEqual(Math.min(von.left, nach.left) - 0.011);
        expect(rechts).toBeLessThanOrEqual(Math.max(von.left + von.width, nach.left + nach.width) + 0.011);
      }));
  });
});
