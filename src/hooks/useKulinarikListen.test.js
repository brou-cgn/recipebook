import { act, renderHook } from '@testing-library/react';
import useKulinarikListen from './useKulinarikListen';
import { getCustomLists, saveCustomLists } from '../utils/customLists';
import { uebernimmListenAenderungen } from '../utils/listenAenderungen';

jest.mock('../utils/customLists');
jest.mock('../utils/listenAenderungen');

const mitTyp = (typ) => (stand) => ({ ...stand, types: [...stand.types, typ] });
const ohneTyp = (typ) => (stand) => ({ ...stand, types: stand.types.filter((name) => name !== typ) });
/** Ein Versprechen, das der Test selbst einlöst */
const offen = () => {
  let loese;
  let lehneAb;
  const versprechen = new Promise((resolve, reject) => { loese = resolve; lehneAb = reject; });
  return { versprechen, loese, lehneAb };
};
const gespeicherteTypen = () => saveCustomLists.mock.calls.map(([{ cuisineTypes }]) => cuisineTypes);

const starte = async () => {
  const { result } = renderHook(() => useKulinarikListen());
  await act(async () => {});
  return result;
};

beforeEach(() => {
  getCustomLists.mockResolvedValue({ cuisineTypes: ['Italienisch'], cuisineGroups: [{ name: 'Europa', children: ['Italienisch'] }] });
});

test('lädt die Listen einmal, und zwar frisch (A23); eine Änderung wartet darauf', async () => {
  const laden = offen();
  getCustomLists.mockReturnValue(laden.versprechen);
  const { result } = renderHook(() => useKulinarikListen());
  expect(result.current.stand).toBeNull();

  let aenderung;
  act(() => { aenderung = result.current.aendere(mitTyp('Thai')); });
  expect(result.current.stand).toBeNull();
  await act(async () => {
    laden.loese({ cuisineTypes: ['Italienisch'], cuisineGroups: [] });
    await aenderung;
  });
  expect(result.current.stand).toEqual({ types: ['Italienisch', 'Thai'], groups: [] });
  expect(saveCustomLists.mock.calls).toEqual([[{ cuisineTypes: ['Italienisch', 'Thai'], cuisineGroups: [] }]]);
  expect(getCustomLists.mock.calls).toEqual([[{ frisch: true }]]);
});

test('umbenannte Typen gehen erst an den Server, dann in die Liste', async () => {
  const result = await starte();
  const server = offen();
  uebernimmListenAenderungen.mockReturnValueOnce(server.versprechen);
  const ueberall = [{ von: 'Italienisch', nach: 'Italienische Küche' }];

  await act(async () => { result.current.aendere((stand) => mitTyp('Italienische Küche')(ohneTyp('Italienisch')(stand)), ueberall); });
  expect(result.current.stand.types).toEqual(['Italienische Küche']);
  expect(uebernimmListenAenderungen.mock.calls).toEqual([['cuisineTypes', ueberall]]);
  expect(saveCustomLists).not.toHaveBeenCalled();

  await act(async () => server.loese());
  expect(gespeicherteTypen()).toEqual([['Italienische Küche']]);
});

test('Änderungen kurz nacheinander: beide gleich zu sehen, gespeichert in ihrer Reihenfolge', async () => {
  const result = await starte();
  const ersteSpeicherung = offen();
  saveCustomLists.mockReturnValueOnce(ersteSpeicherung.versprechen);

  await act(async () => {
    result.current.aendere(mitTyp('Thai'));
    result.current.aendere(mitTyp('Vegan'));
  });
  expect(result.current.stand.types).toEqual(['Italienisch', 'Thai', 'Vegan']);
  expect(gespeicherteTypen()).toEqual([['Italienisch', 'Thai']]);

  await act(async () => ersteSpeicherung.loese());
  expect(gespeicherteTypen()).toEqual([['Italienisch', 'Thai'], ['Italienisch', 'Thai', 'Vegan']]);
});

test('scheitert eine Änderung, verschwindet nur sie; die nächste wird ohne sie gespeichert', async () => {
  const result = await starte();
  const ersteSpeicherung = offen();
  saveCustomLists.mockReturnValueOnce(ersteSpeicherung.versprechen);

  await act(async () => {
    const erste = expect(result.current.aendere(mitTyp('Thai'))).rejects.toThrow('offline');
    const zweite = result.current.aendere(mitTyp('Vegan'));
    ersteSpeicherung.lehneAb(new Error('offline'));
    await Promise.all([erste, zweite]);
  });
  expect(result.current.stand.types).toEqual(['Italienisch', 'Vegan']);
  expect(gespeicherteTypen()).toEqual([['Italienisch', 'Thai'], ['Italienisch', 'Vegan']]);
});

test('was nichts ändert, speichert nichts', async () => {
  const result = await starte();
  await act(() => result.current.aendere(() => null, [{ von: 'Thai', nach: null }]));
  expect(uebernimmListenAenderungen).not.toHaveBeenCalled();
  expect(saveCustomLists).not.toHaveBeenCalled();
  expect(result.current.stand.types).toEqual(['Italienisch']);
});
