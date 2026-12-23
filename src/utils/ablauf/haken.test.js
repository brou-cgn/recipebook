import { liesHaken, neuerHaken } from './haken';

describe('Haken am Menü', () => {
  const haken = { 'r1|a1|arbeit|Schneiden': { am: 1, fuer: '2026-12-24' }, 'e|tisch': { am: 2, fuer: '2026-12-24' } };

  it('gelten für das Datum, für das abgehakt wurde', () => {
    expect([...liesHaken(haken, '2026-12-24')]).toEqual(['r1|a1|arbeit|Schneiden', 'e|tisch']);
    expect([...liesHaken(haken, '2026-12-24T18:00')]).toHaveLength(2);
    expect(liesHaken(haken, '2027-12-24').size).toBe(0);
    expect(liesHaken(haken, '').size).toBe(0);
  });

  it('ohne Haken und mit beschädigten Einträgen gilt nichts als erledigt', () => {
    expect(liesHaken(undefined, '2026-12-24').size).toBe(0);
    expect(liesHaken({ x: null, y: true, z: {} }, '2026-12-24').size).toBe(0);
  });

  it.each([['2026-12-24', '2026-12-24'], ['2026-12-24T18:00', '2026-12-24'], ['', ''], [undefined, '']])('ein neuer Haken merkt sich Zeitpunkt und Datum (%p)', (menuDate, fuer) => {
    const neu = neuerHaken(menuDate, new Date(1798300000000));
    expect(neu).toEqual({ am: 1798300000000, fuer });
    expect(liesHaken({ k: neu }, menuDate).has('k')).toBe(true);
  });
});
