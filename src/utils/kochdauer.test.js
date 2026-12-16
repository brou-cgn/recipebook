/**
 * Kochdauer bei Importen (Client-Seite): Gleichlauf mit functions/shared/kochdauer.js und die Helfer für die
 * Text-Parser (Zeitangaben in Zeilen erkennen, Ruhezeit ignorieren, Gesamtzeit nur als Rückfall).
 */
import {
  minutenAus,
  kochdauerAus,
  kochdauerAufrunden,
  zeitArt,
  zeitAusZeile,
  zeitAusAngabe,
  sammleZeit,
  kochdauerAusAngaben,
} from './kochdauer';

const functionsSeite = require('../../functions/shared/kochdauer');

const WERTE = [
  30, 12.4, -5, 0, null, undefined, true, '', '0', '30', '30 min', '30 Min.', '37 Minuten', '1 Std. 30 Min.',
  '1 h 30 min', '1h30', 'PT1H30M', 'PT20M', 'P1DT2H', 'PT0M', 'pt', '30-40 Minuten', '30 – 40 Min.',
  '10 bis 12 Minuten', '1-2 Std.', '1,5 Std.', '1.5 hours', '½ Std.', '1½ Stunden', 'ca. 1:30 h', '45 mins',
  '2 hrs', '90 Sekunden', '1 Tag', 'keine Angabe',
];

describe('Konsistenz mit functions/shared/kochdauer.js', () => {
  test.each(WERTE.map((w) => [w]))('minutenAus(%j) liefert dasselbe', (wert) => {
    expect(minutenAus(wert)).toBe(functionsSeite.minutenAus(wert));
  });

  test('kochdauerAus und kochdauerAufrunden liefern dasselbe', () => {
    for (const a of WERTE) {
      for (const b of [null, 15, '25 min', 'PT1H']) {
        expect(kochdauerAus(a, b)).toBe(functionsSeite.kochdauerAus(a, b));
      }
    }
    for (let minuten = 1; minuten <= 600; minuten += 1) {
      expect(kochdauerAufrunden(minuten)).toBe(functionsSeite.kochdauerAufrunden(minuten));
    }
  });
});

describe('minutenAus', () => {
  test.each([
    [30, 30], ['30 min', 30], ['1 Std. 30 Min.', 90], ['PT1H30M', 90], ['30-40 Minuten', 30], ['1,5 Std.', 90],
    ['37 Minuten', 37],
  ])('%j → %i (ohne Aufrunden)', (wert, minuten) => {
    expect(minutenAus(wert)).toBe(minuten);
  });

  test.each([[null], [''], ['keine Angabe'], [0], ['PT0M']])('%j → null', (wert) => {
    expect(minutenAus(wert)).toBeNull();
  });
});

describe('kochdauerAus', () => {
  test('beide Zeiten: addieren; nur eine: diese; keine: null', () => {
    expect(kochdauerAus('15 min', '25 min')).toBe(40);
    expect(kochdauerAus(15, null)).toBe(15);
    expect(kochdauerAus(null, 'PT30M')).toBe(30);
    expect(kochdauerAus(null, null)).toBeNull();
    expect(kochdauerAus('', '')).toBeNull();
  });

  test.each([[41, 45], [45, 45], [46, 60], [80, 90], [120, 120], [121, 150], [220, 240], [300, 300], [301, 360],
    [390, 420]])('rundet %i auf %i auf', (minuten, erwartet) => {
    expect(kochdauerAus(minuten, null)).toBe(erwartet);
  });
});

describe('Zeitangaben in Texten', () => {
  test.each([
    ['Zubereitungszeit: 15 Min.', 'vorbereitung', 15],
    ['Vorbereitung: 10 Minuten', 'vorbereitung', 10],
    ['Arbeitszeit: ca. 20 Minuten', 'vorbereitung', 20],
    ['Prep time: 10 mins', 'vorbereitung', 10],
    ['Kochzeit: 30 Min.', 'garen', 30],
    ['Koch-/Backzeit: 1 Std. 10 Min.', 'garen', 70],
    ['Cook Time: PT25M', 'garen', 25],
    ['Ruhezeit: 2 Std.', 'ruhe', 120],
    ['Kühlzeit: 4 Stunden', 'ruhe', 240],
    ['Gehzeit: 1 Std.', 'ruhe', 60],
    ['Marinierzeit: 12 Std.', 'ruhe', 720],
    ['Gesamtzeit: 2 Std. 45 Min.', 'gesamt', 165],
    ['Total time: 50 minutes', 'gesamt', 50],
    ['Zeit: 45', 'gesamt', 45],
    ['**Kochdauer:** 45 Minuten', 'kochdauer', 45],
  ])('%s → %s %i', (zeile, art, minuten) => {
    expect(zeitAusZeile(zeile)).toEqual({ art, minuten });
  });

  test.each([['Zubereitung:'], ['Zubereitung: 1. Ofen vorheizen'], ['Portionen: 4'], ['Schwierigkeit: 3'],
    ['Kochzeit: keine Angabe'], ['200 g Mehl']])('%s ist keine Zeitangabe', (zeile) => {
    expect(zeitAusZeile(zeile)).toBeNull();
  });

  test('zeitArt und zeitAusAngabe für Name und Wert getrennt (Tabellen, CSV)', () => {
    expect(zeitArt('Zubereitungszeit')).toBe('vorbereitung');
    expect(zeitArt('Portionen')).toBeNull();
    expect(zeitAusAngabe('Backzeit', '40 Min.')).toEqual({ art: 'garen', minuten: 40 });
  });

  test('kochdauerAusAngaben: ausdrückliche Kochdauer unverändert, sonst Vorbereitung + Garen aufgerundet', () => {
    expect(kochdauerAusAngaben({ kochdauer: 37, vorbereitung: 15, garen: 30 })).toBe(37);
    expect(kochdauerAusAngaben({ vorbereitung: 15, garen: 32 })).toBe(60);
    expect(kochdauerAusAngaben({ garen: 32 })).toBe(35);
  });

  test('kochdauerAusAngaben: Ruhezeit zählt nie, Gesamtzeit nur ohne Vorbereitung und Garen, ohne die Ruhezeit', () => {
    expect(kochdauerAusAngaben({ vorbereitung: 20, garen: 25, ruhe: 120, gesamt: 165 })).toBe(45);
    expect(kochdauerAusAngaben({ gesamt: 165, ruhe: 120 })).toBe(45);
    expect(kochdauerAusAngaben({ gesamt: 50 })).toBe(60);
    expect(kochdauerAusAngaben({ gesamt: 60, ruhe: 60 })).toBeNull();
    expect(kochdauerAusAngaben({ ruhe: 60 })).toBeNull();
    expect(kochdauerAusAngaben({})).toBeNull();
  });

  test('sammleZeit addiert gleiche Arten, bei Gesamtzeit und Kochdauer gilt die erste', () => {
    const zeiten = {};
    sammleZeit(zeiten, { art: 'garen', minuten: 10 });
    sammleZeit(zeiten, { art: 'garen', minuten: 20 });
    sammleZeit(zeiten, { art: 'gesamt', minuten: 60 });
    sammleZeit(zeiten, { art: 'gesamt', minuten: 90 });
    sammleZeit(zeiten, null);
    expect(zeiten).toEqual({ garen: 30, gesamt: 60 });
  });
});
