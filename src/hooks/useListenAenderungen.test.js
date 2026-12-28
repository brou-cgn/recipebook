import { act, renderHook } from '@testing-library/react';
import useListenAenderungen from './useListenAenderungen';
import { uebernimmListenAenderungen } from '../utils/listenAenderungen';

jest.mock('../utils/listenAenderungen');

const starte = () => {
  const { result } = renderHook(() => useListenAenderungen());
  return {
    /** Führt Schritte an einer Liste aus, etwa ['benenneUm', 'Thai', 'Thailand'] */
    aendere: (liste, ...schritte) => schritte.forEach(([tue, ...namen]) => act(() => result.current[liste][tue](...namen))),
    uebertrage: () => act(() => result.current.uebertrageAlle()),
    uebertrageMitFehler: (text) => act(() => expect(result.current.uebertrageAlle()).rejects.toThrow(text)),
    vergiss: () => act(() => result.current.vergissAlle()),
  };
};

test.each([
  ['umbenannt', [['benenneUm', 'A', 'B']], { A: 'B' }],
  ['zweimal umbenannt: In den Rezepten steht noch der erste Name', [['benenneUm', 'A', 'B'], ['benenneUm', 'B', 'C']], { A: 'C' }],
  ['zurück zum alten Namen', [['benenneUm', 'A', 'B'], ['benenneUm', 'B', 'A']], {}],
  ['gelöscht', [['loesche', 'A']], { A: null }],
  ['gelöscht und zurückgeholt', [['loesche', 'A'], ['behalte', 'A']], {}],
  // Bis dahin blieb der neue Name in den Rezepten stehen, obwohl es ihn in der Liste nicht mehr gab
  ['umbenannt, dann gelöscht', [['benenneUm', 'A', 'B'], ['loesche', 'B']], { A: null }],
  ['umbenannt, gelöscht und zurückgeholt', [['benenneUm', 'A', 'B'], ['loesche', 'B'], ['behalte', 'B']], { A: 'B' }],
  ['ein Name übernimmt den Platz eines gelöschten', [['loesche', 'B'], ['benenneUm', 'A', 'B']], { B: null, A: 'B' }],
  ['… und wird selbst gelöscht und zurückgeholt', [['loesche', 'B'], ['benenneUm', 'A', 'B'], ['loesche', 'B'], ['behalte', 'B']], { B: null, A: 'B' }],
  ['zwei Namen getauscht', [['benenneUm', 'A', 'X'], ['benenneUm', 'B', 'A'], ['benenneUm', 'X', 'B']], { A: 'B', B: 'A' }],
  ['unter dem frei gewordenen Namen neu angelegt und wieder gelöscht', [['benenneUm', 'A', 'B'], ['behalte', 'A'], ['loesche', 'A']], { A: 'B' }],
  ['unter dem frei gewordenen Namen neu angelegt und umbenannt', [['benenneUm', 'A', 'B'], ['behalte', 'A'], ['benenneUm', 'A', 'C']], { A: 'B' }],
])('%s', async (_fall, schritte, erwartet) => {
  const { aendere, uebertrage } = starte();
  aendere('kuechentypen', ...schritte);
  await uebertrage();
  const [[, aenderungen]] = uebernimmListenAenderungen.mock.calls;
  expect(Object.fromEntries(aenderungen.map(({ von, nach }) => [von, nach]))).toEqual(erwartet);
});

test('überträgt jede Liste einmal; danach zählen die neuen Namen als gespeichert', async () => {
  const { aendere, uebertrage } = starte();
  aendere('kuechentypen', ['benenneUm', 'Thai', 'Thailändisch'], ['loesche', 'Spanisch']);
  aendere('kategorien', ['benenneUm', 'Dessert', 'Desserts']);
  expect(uebernimmListenAenderungen).not.toHaveBeenCalled();
  await uebertrage();
  expect(uebernimmListenAenderungen.mock.calls).toEqual([
    ['cuisineTypes', [{ von: 'Thai', nach: 'Thailändisch' }, { von: 'Spanisch', nach: null }]],
    ['mealCategories', [{ von: 'Dessert', nach: 'Desserts' }]],
  ]);

  uebernimmListenAenderungen.mockClear();
  aendere('kuechentypen', ['benenneUm', 'Thailändisch', 'Thailändische Küche']);
  await uebertrage();
  expect(uebernimmListenAenderungen.mock.calls).toEqual([
    ['cuisineTypes', [{ von: 'Thailändisch', nach: 'Thailändische Küche' }]],
    ['mealCategories', []],
  ]);
});

test('scheitert eine Liste, bleibt sie vorgemerkt; was übertragen ist, geht nicht noch einmal', async () => {
  const { aendere, uebertrage, uebertrageMitFehler } = starte();
  aendere('kuechentypen', ['loesche', 'Spanisch']);
  aendere('kategorien', ['benenneUm', 'Dessert', 'Desserts']);
  uebernimmListenAenderungen.mockResolvedValueOnce().mockRejectedValueOnce(new Error('offline'));
  await uebertrageMitFehler('offline');

  uebernimmListenAenderungen.mockClear();
  await uebertrage();
  expect(uebernimmListenAenderungen.mock.calls).toEqual([
    ['cuisineTypes', []],
    ['mealCategories', [{ von: 'Dessert', nach: 'Desserts' }]],
  ]);
});

test('nach dem Vergessen ist nichts mehr zu übertragen', async () => {
  const { aendere, uebertrage, vergiss } = starte();
  aendere('kuechentypen', ['loesche', 'Spanisch']);
  aendere('kategorien', ['loesche', 'Dessert']);
  vergiss();
  await uebertrage();
  expect(uebernimmListenAenderungen.mock.calls).toEqual([['cuisineTypes', []], ['mealCategories', []]]);
});
