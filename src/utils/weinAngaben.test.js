import {
  GESCHMACKSPROFIL,
  REBSORTEN_VORSCHLAEGE,
  istWeinArt,
  bereinigeRebsorten,
  bereinigeGeschmacksprofil,
  rebsortenVorschlaege,
} from './weinAngaben';
import getraenkeTexte from '../i18n/texte/getraenke';

describe('istWeinArt', () => {
  test('Wein, seine Unterkategorien und Sekt', () => {
    ['wein', 'wein_weisswein', 'wein_rose', 'wein_rotwein', 'sekt'].forEach((kategorie) => {
      expect(istWeinArt(kategorie)).toBe(true);
    });
  });

  test('andere Getränke und keine Kategorie', () => {
    ['', null, undefined, 'bier', 'bier_pils', 'wasser', 'spirituosen', 'longdrinks', 'weinschorle'].forEach((kategorie) => {
      expect(istWeinArt(kategorie)).toBe(false);
    });
  });
});

describe('bereinigeRebsorten', () => {
  test('trimmt, lässt Leeres weg und doppelte Einträge ohne Rücksicht auf Groß-/Kleinschreibung', () => {
    expect(bereinigeRebsorten([' Riesling ', '', '  ', 'riesling', 'Silvaner', null, 42])).toEqual(['Riesling', 'Silvaner']);
  });

  test('ohne Liste leer', () => {
    expect(bereinigeRebsorten(undefined)).toEqual([]);
    expect(bereinigeRebsorten('Riesling')).toEqual([]);
  });
});

describe('bereinigeGeschmacksprofil', () => {
  test('nur bekannte ids, in fester Reihenfolge', () => {
    expect(bereinigeGeschmacksprofil(['fruchtbetont', 'unbekannt', 'aromatisch', 'trocken'])).toEqual([
      'trocken',
      'fruchtbetont',
      'aromatisch',
    ]);
    expect(bereinigeGeschmacksprofil(null)).toEqual([]);
  });

  test('jeder Begriff hat einen Text in allen Sprachen', () => {
    GESCHMACKSPROFIL.forEach((id) => {
      ['de', 'en', 'fr'].forEach((sprache) => {
        expect(getraenkeTexte[sprache][`geschmack_${id}`]).toEqual(expect.any(String));
      });
    });
  });
});

describe('rebsortenVorschlaege', () => {
  test('feste Vorschläge plus Rebsorten vorhandener Getränke, ohne Doppelte, alphabetisch', () => {
    const vorschlaege = rebsortenVorschlaege([
      { id: 'd1', rebsorten: ['Cuvée Hausmarke', 'riesling'] },
      { id: 'd2' },
    ]);
    expect(vorschlaege).toContain('Cuvée Hausmarke');
    expect(vorschlaege.filter((name) => name.toLowerCase() === 'riesling')).toEqual(['Riesling']);
    expect(vorschlaege).toHaveLength(REBSORTEN_VORSCHLAEGE.length + 1);
    const sortiert = [...vorschlaege].sort((a, b) => a.localeCompare(b, 'de', { sensitivity: 'base' }));
    expect(vorschlaege).toEqual(sortiert);
  });
});
