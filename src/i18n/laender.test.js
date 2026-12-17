import { LAENDER_CODES, landName, laenderAuswahl } from './laender';

describe('Länder (Herkunftsland eines Getränks)', () => {
  test('Codes nach ISO 3166-1 alpha-2, eindeutig', () => {
    expect(new Set(LAENDER_CODES).size).toBe(LAENDER_CODES.length);
    LAENDER_CODES.forEach((code) => expect(code).toMatch(/^[A-Z]{2}$/));
    expect(LAENDER_CODES).toEqual(expect.arrayContaining(['DE', 'FR', 'IT', 'ES', 'AT', 'PT', 'ZA', 'AR', 'CL', 'NZ']));
    // Keine Gruppen oder veralteten Codes
    ['EU', 'UN', 'ZZ', 'UK', 'SU'].forEach((code) => expect(LAENDER_CODES).not.toContain(code));
  });

  test('Name in der Sprache der App', () => {
    expect(landName('DE', 'de')).toBe('Deutschland');
    expect(landName('DE', 'en')).toBe('Germany');
    expect(landName('DE', 'fr')).toBe('Allemagne');
    expect(landName('it', 'de')).toBe('Italien');
  });

  test('ohne Code leer', () => {
    expect(landName('', 'de')).toBe('');
    expect(landName(null, 'de')).toBe('');
    expect(landName(undefined, 'en')).toBe('');
  });

  test('Auswahl nach dem Namen in der Sprache sortiert', () => {
    const auswahl = laenderAuswahl('de');
    expect(auswahl).toHaveLength(LAENDER_CODES.length);
    const namen = auswahl.map((land) => land.name);
    expect(namen).toEqual([...namen].sort((a, b) => a.localeCompare(b, 'de-DE', { sensitivity: 'base' })));
    expect(auswahl.find((land) => land.code === 'AT').name).toBe('Österreich');
  });
});
