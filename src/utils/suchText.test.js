import { suchText, enthaeltSuche } from './suchText';

describe('suchText', () => {
  test('macht klein und entfernt Akzente', () => {
    expect(suchText('Crème Brûlée')).toBe('creme brulee');
    expect(suchText('Käse-Spätzle')).toBe('kase-spatzle');
    expect(suchText('Jalapeño Ćevapčići')).toBe('jalapeno cevapcici');
  });

  test('löst ß, æ, œ und ø auf', () => {
    expect(suchText('Grießbrei')).toBe('griessbrei');
    expect(suchText('GRIEẞBREI')).toBe('griessbrei');
    expect(suchText('Bœuf bourguignon')).toBe('boeuf bourguignon');
    expect(suchText('Smørrebrød')).toBe('smorrebrod');
    expect(suchText('Ætna')).toBe('aetna');
  });

  test('verträgt leere Werte und ändert sich bei erneutem Anwenden nicht', () => {
    expect(suchText(undefined)).toBe('');
    expect(suchText(null)).toBe('');
    expect(suchText('')).toBe('');
    const einmal = suchText('Crème Brûlée');
    expect(suchText(einmal)).toBe(einmal);
  });
});

describe('enthaeltSuche', () => {
  test('findet mit und ohne Akzent in beide Richtungen', () => {
    expect(enthaeltSuche('Crème Brûlée', 'creme')).toBe(true);
    expect(enthaeltSuche('Crème Brûlée', 'Crème')).toBe(true);
    expect(enthaeltSuche('Creme fraiche', 'crème')).toBe(true);
    expect(enthaeltSuche('Apple Crumble auf Zimtcrème', 'zimtcreme')).toBe(true);
    expect(enthaeltSuche('Käsespätzle', 'kase')).toBe(true);
    expect(enthaeltSuche('Grießbrei', 'griess')).toBe(true);
  });

  test('findet nichts, was nicht drinsteht', () => {
    expect(enthaeltSuche('Crème Brûlée', 'cream')).toBe(false);
  });
});
