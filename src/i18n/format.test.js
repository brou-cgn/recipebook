import { formatiereAbstandInTagen, formatiereDatum, formatiereDauer, formatiereUhrzeit, formatiereZahl } from './format';

// Französisch trennt Tausender mit einem schmalen geschützten Leerzeichen.
const normal = (text) => text.replace(/\s/g, ' ');

describe('formatiereZahl', () => {
  it('schreibt Dezimal- und Tausendertrenner je Sprache', () => {
    expect(formatiereZahl(1234.5, 'de')).toBe('1.234,5');
    expect(formatiereZahl(1234.5, 'en')).toBe('1,234.5');
    expect(normal(formatiereZahl(1234.5, 'fr'))).toBe('1 234,5');
  });

  it('reicht Optionen an Intl weiter', () => {
    expect(normal(formatiereZahl(0.5, 'de', { style: 'percent' }))).toBe('50 %');
    expect(formatiereZahl(2, 'en', { minimumFractionDigits: 1 })).toBe('2.0');
  });

  it('ohne Zahl leer', () => {
    expect(formatiereZahl(NaN, 'de')).toBe('');
    expect(formatiereZahl('3', 'de')).toBe('');
    expect(formatiereZahl(undefined, 'de')).toBe('');
  });

  it('eine unbekannte Sprache schreibt deutsch', () => {
    expect(formatiereZahl(1.5, 'es')).toBe('1,5');
  });
});

describe('formatiereDatum', () => {
  const tag = new Date(2026, 10, 22, 12, 0, 0);

  it('schreibt das Datum je Sprache aus', () => {
    expect(formatiereDatum(tag, 'de')).toBe('22. November 2026');
    expect(formatiereDatum(tag, 'en')).toBe('22 November 2026');
    expect(formatiereDatum(tag, 'fr')).toBe('22 novembre 2026');
  });

  it('nimmt Zeitstempel, Text und Firestore-Timestamps', () => {
    expect(formatiereDatum(tag.getTime(), 'en')).toBe('22 November 2026');
    expect(formatiereDatum({ toDate: () => tag }, 'fr')).toBe('22 novembre 2026');
    expect(formatiereDatum(tag, 'en', { day: '2-digit', month: '2-digit', year: 'numeric' })).toBe('22/11/2026');
  });

  it('ohne gültiges Datum leer', () => {
    expect(formatiereDatum(null, 'de')).toBe('');
    expect(formatiereDatum(undefined, 'de')).toBe('');
    expect(formatiereDatum('', 'de')).toBe('');
    expect(formatiereDatum('kein Datum', 'de')).toBe('');
  });
});

describe('formatiereAbstandInTagen', () => {
  it('nennt nahe Tage beim Namen und sonst die Zahl der Tage', () => {
    expect(formatiereAbstandInTagen(1, 'de')).toBe('morgen');
    expect(formatiereAbstandInTagen(2, 'de')).toBe('übermorgen');
    expect(formatiereAbstandInTagen(30, 'de')).toBe('in 30 Tagen');
    expect(formatiereAbstandInTagen(1, 'en')).toBe('tomorrow');
    expect(formatiereAbstandInTagen(30, 'en')).toBe('in 30 days');
    expect(formatiereAbstandInTagen(1, 'fr')).toBe('demain');
    expect(normal(formatiereAbstandInTagen(30, 'fr'))).toBe('dans 30 jours');
  });

  it('rechnet ab 60 Tagen in Monaten', () => {
    expect(formatiereAbstandInTagen(59, 'de')).toBe('in 59 Tagen');
    expect(formatiereAbstandInTagen(61, 'de')).toBe('in 2 Monaten');
    expect(formatiereAbstandInTagen(61, 'en')).toBe('in 2 months');
  });

  it('ohne Zahl leer', () => {
    expect(formatiereAbstandInTagen(NaN, 'de')).toBe('');
    expect(formatiereAbstandInTagen(undefined, 'de')).toBe('');
  });
});

describe('formatiereUhrzeit', () => {
  it('schreibt in jeder Sprache 24 Stunden, auch nach Mitternacht', () => {
    ['de', 'en', 'fr'].forEach((sprache) => {
      expect(formatiereUhrzeit(1170, sprache)).toBe('19:30');
      expect(formatiereUhrzeit(1455, sprache)).toBe('00:15');
      expect(formatiereUhrzeit(545, sprache)).toBe('09:05');
    });
  });

  it('ohne Minuten leer', () => {
    expect(formatiereUhrzeit(null, 'de')).toBe('');
    expect(formatiereUhrzeit(NaN, 'de')).toBe('');
  });
});

describe('formatiereDauer', () => {
  it('schreibt Stunden und Minuten kurz, in jeder Sprache', () => {
    expect(['de', 'en', 'fr'].map((sprache) => normal(formatiereDauer(82, sprache)))).toEqual(['1 Std. 22 Min.', '1 hr 22 mins', '1 h 22 min']);
    expect(normal(formatiereDauer(720, 'de'))).toBe('12 Std.');
    expect(normal(formatiereDauer(8, 'de'))).toBe('8 Min.');
    expect(normal(formatiereDauer(0, 'de'))).toBe('0 Min.');
    expect(normal(formatiereDauer(59.6, 'de'))).toBe('1 Std.');
  });

  it('ohne Zahl leer', () => {
    expect(formatiereDauer(undefined, 'de')).toBe('');
    expect(formatiereDauer(NaN, 'de')).toBe('');
  });
});
