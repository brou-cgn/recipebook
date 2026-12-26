import { minutenFuerPortionen, minutenFuersRezept, istUnsicher } from './schema';

describe('minutenFuerPortionen', () => {
  const haende = { minuten: 20, haende: true, geraet: 'keins' };
  const ofen = { minuten: 45, haende: false, geraet: 'ofen' };

  it('Abschnitte mit Händen wachsen langsamer als die Menge', () => {
    expect(minutenFuerPortionen(haende, 8, 4)).toBe(32); // 20 × 1,62
    expect(minutenFuerPortionen(haende, 2, 4)).toBe(12); // 20 × 0,62
    expect(minutenFuerPortionen(haende, 4, 4)).toBe(20);
    expect(minutenFuerPortionen({ ...haende, minuten: 1 }, 1, 8)).toBe(1);
  });

  it('Ofen, Herd und Kühlschrank brauchen gleich lang', () => {
    expect(minutenFuerPortionen(ofen, 8, 4)).toBe(45);
    expect(minutenFuerPortionen({ ...ofen, geraet: 'kuehlschrank' }, 2, 4)).toBe(45);
  });

  it('Wer nur ein Gerät einrichtet, braucht für jede Menge gleich lang', () => {
    expect(minutenFuerPortionen({ ...haende, nurGeraet: true }, 16, 4)).toBe(20);
    expect(minutenFuerPortionen({ ...haende, nurGeraet: true }, 2, 4)).toBe(20);
  });

  it('ohne gültige Portionen bleiben die Minuten', () => {
    expect(minutenFuerPortionen(haende, 0, 4)).toBe(20);
    expect(minutenFuerPortionen(haende, 'viele', 4)).toBe(20);
    expect(minutenFuerPortionen(haende, 8, undefined)).toBe(20);
  });
});

describe('minutenFuersRezept', () => {
  const haende = { minuten: 20, haende: true, geraet: 'keins' };

  it('rechnet auf die Grundportionen zurück, was mit der Menge wächst', () => {
    expect(minutenFuersRezept(haende, 32, 8, 4)).toBe(20);
    expect(minutenFuersRezept({ ...haende, haende: false, geraet: 'ofen' }, 50, 8, 4)).toBe(50);
    expect(minutenFuersRezept({ ...haende, nurGeraet: true }, 15, 8, 4)).toBe(15);
  });

  it('trifft die gewünschte Dauer so genau wie möglich und nie unter einer Minute', () => {
    for (const portionen of [1, 2, 6, 7, 12]) {
      for (let minuten = 1; minuten <= 60; minuten++) {
        const abstand = (wert) => Math.abs(minutenFuerPortionen({ ...haende, minuten: wert }, portionen, 4) - minuten);
        const wert = minutenFuersRezept(haende, minuten, portionen, 4);
        expect(wert).toBeGreaterThanOrEqual(1);
        for (let andere = 1; andere <= 120; andere++) expect(abstand(wert)).toBeLessThanOrEqual(abstand(andere));
      }
    }
  });
});

describe('istUnsicher', () => {
  const abschnitte = [
    { minuten: 15, haende: true, geraet: 'keins' },
    { minuten: 45, haende: false, geraet: 'ofen' },
    { minuten: 240, haende: false, geraet: 'kuehlschrank' },
    { minuten: 30, haende: false, geraet: 'keins' },
  ];

  it('vergleicht Hände, Ofen und Herd mit der kochdauer, Kühl- und Wartezeit zählen nicht', () => {
    expect(istUnsicher(abschnitte, 60)).toBe(false);
    expect(istUnsicher(abschnitte, 30)).toBe(false);
    expect(istUnsicher(abschnitte, 120)).toBe(false);
  });

  it('markiert ab dem Doppelten in beide Richtungen', () => {
    expect(istUnsicher(abschnitte, 29)).toBe(true);
    expect(istUnsicher(abschnitte, 121)).toBe(true);
    expect(istUnsicher([{ minuten: 240, haende: false, geraet: 'kuehlschrank' }], 20)).toBe(true);
  });

  it('Ruhen im ausgeschalteten Ofen zählt wie Ruhezeit nicht mit', () => {
    const mitRuhen = [...abschnitte, { minuten: 60, haende: false, geraet: 'ofen', grad: null }];
    expect(istUnsicher(mitRuhen, 30)).toBe(false);
    expect(istUnsicher([...abschnitte, { minuten: 60, haende: false, geraet: 'ofen', grad: 180 }], 30)).toBe(true);
  });

  it('Grill und Pizzaofen zählen mit wie Ofen und Herd', () => {
    for (const geraet of ['grill', 'pizzaofen']) {
      expect(istUnsicher([...abschnitte, { minuten: 60, haende: false, geraet, grad: null }], 30)).toBe(true);
    }
  });

  it('ohne kochdauer nichts zu vergleichen', () => {
    for (const kochdauer of [undefined, null, 0, -5, 'abc']) expect(istUnsicher(abschnitte, kochdauer)).toBe(false);
    expect(istUnsicher(undefined, 60)).toBe(false);
  });
});
