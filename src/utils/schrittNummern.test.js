import { istGegliedert, schrittNummern, schrittZeichen } from './schrittNummern';

const h = (text) => ({ type: 'heading', text });
const s = (text) => ({ type: 'step', text });

describe('schrittNummern', () => {
  it('beginnt je Zwischenüberschrift neu und erhöht die erste Zahl', () => {
    const steps = [h('Teig'), s('a'), s('b'), h('Füllung'), s('c'), s('d'), s('e'), h('Backen'), s('f')];
    expect(schrittNummern(steps)).toEqual([null, '1.1', '1.2', null, '2.1', '2.2', '2.3', null, '3.1']);
  });

  it('nimmt Schritte vor der ersten Zwischenüberschrift als Abschnitt 1', () => {
    expect(schrittNummern(['a', 'b', h('Füllung'), 'c', h('Backen'), 'd'])).toEqual(['1.1', '1.2', null, '2.1', null, '3.1']);
  });

  it('zählt ohne oder mit nur einer Zwischenüberschrift durch', () => {
    expect(schrittNummern(['a', s('b')])).toEqual(['1', '2']);
    expect(schrittNummern([h('Teig'), s('a'), s('b')])).toEqual([null, '1', '2']);
    expect(schrittNummern([s('a'), h('Soße'), s('b')])).toEqual(['1', null, '2']);
  });

  it('erhöht auch bei einer Zwischenüberschrift ohne Schritte', () => {
    expect(schrittNummern([h('Teig'), s('a'), h('Tag 2'), h('Backen'), s('b')])).toEqual([null, '1.1', null, null, '3.1']);
  });

  it('übergeht leere Zwischenüberschriften', () => {
    expect(schrittNummern([h('Teig'), s('a'), h(' '), s('b')])).toEqual([null, '1', null, '2']);
    expect(schrittNummern([h('Teig'), s('a'), h(''), s('b'), h('Backen'), s('c')])).toEqual([null, '1.1', null, '1.2', null, '2.1']);
  });

  it('lässt Schritte ohne Nummer aus, sie zählen nicht mit', () => {
    const steps = [h('Teig'), s('a'), s('Guten Appetit!'), s('b'), h('Backen'), s('c')];
    expect(schrittNummern(steps, (_, index) => index === 2)).toEqual([null, '1.1', null, '1.2', null, '2.1']);
  });

  it('kommt mit fehlenden Schritten zurecht', () => {
    expect(schrittNummern(undefined)).toEqual([]);
    expect(schrittNummern(null)).toEqual([]);
  });
});

describe('Anzeige in der Liste', () => {
  it('erkennt gegliederte Nummern', () => {
    expect(istGegliedert([null, '1.1'])).toBe(true);
    expect(istGegliedert([null, '1', '2'])).toBe(false);
    expect(istGegliedert([])).toBe(false);
  });

  it('setzt durchlaufende Nummern als value, gegliederte als Listenzeichen', () => {
    expect(schrittZeichen('12')).toEqual({ value: 12 });
    expect(schrittZeichen('2.10')).toEqual({ style: { listStyleType: '"2.10. "' } });
    expect(schrittZeichen(null)).toEqual({});
  });
});
