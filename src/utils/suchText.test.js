import { suchText } from './suchText';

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
