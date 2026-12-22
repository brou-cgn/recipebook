import { roheGruppen, rohIstDrin } from './sicherheit';

const ab = (id, geraet, nach = [], empfindlich = []) => ({ id, geraet, nach, empfindlich });

describe('rohIstDrin', () => {
  it.each([
    ['Rotkohl', [ab('a', 'keins'), ab('b', 'herd', ['a'])], { a: false, b: false }],
    ['Mousse mit rohem Ei', [ab('a', 'herd'), ab('b', 'keins', ['a'], ['ei']), ab('c', 'kuehlschrank', ['b'], ['sahne'])], { a: false, b: true, c: true }],
    ['Kuchen: Ei im Teig, dann gebacken', [ab('a', 'keins', [], ['ei']), ab('b', 'ofen', ['a']), ab('c', 'kuehlschrank', ['b'])], { a: true, b: false, c: false }],
    ['nur gestocktes Ei aus dem Ofen', [ab('a', 'ofen', [], ['ei']), ab('b', 'kuehlschrank', ['a'])], { a: true, b: true }],
    ['Bolognese, danach gekühlt', [ab('a', 'herd', [], ['hackfleisch']), ab('b', 'kuehlschrank', ['a'], ['hackfleisch'])], { a: false, b: false }],
    ['Tatar auf gekochter Bete', [ab('a', 'herd'), ab('b', 'keins', ['a'], ['hackfleisch'])], { a: false, b: true }],
    ['mariniertes Huhn', [ab('a', 'keins', [], ['gefluegel']), ab('b', 'kuehlschrank', ['a']), ab('c', 'grill', ['b'])], { a: true, b: true, c: false }],
    ['Sahnecreme', [ab('a', 'keins', [], ['sahne']), ab('b', 'kuehlschrank', ['a'], ['sahne'])], { a: false, b: false }],
  ])('%s', (_name, abschnitte, erwartet) => expect(rohIstDrin(abschnitte)).toEqual(erwartet));
});

describe('roheGruppen', () => {
  it('nennt, was roh darin steckt; Garen beendet es, und rohes Ei kommt danach nur mit eigener Angabe wieder dazu', () => {
    const abschnitte = [ab('a', 'keins', [], ['fleisch', 'ei']), ab('b', 'keins', ['a'], ['fisch']), ab('c', 'grill', ['b']), ab('d', 'keins', ['c'], ['fleisch', 'ei'])];
    expect(roheGruppen(abschnitte)).toEqual({ a: ['fleisch', 'ei'], b: ['fleisch', 'ei', 'fisch'], c: [], d: ['ei'] });
  });
});
