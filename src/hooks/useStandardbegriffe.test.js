import { act, renderHook, waitFor } from '@testing-library/react';
import useStandardbegriffe from './useStandardbegriffe';

const mockListen = {
  getCommonAdjectives: jest.fn(),
  getCommonUnits: jest.fn(),
  getIgnoredTerms: jest.fn(),
  getStandardIngredientTerms: jest.fn(),
  saveCommonAdjectives: jest.fn(),
  saveCommonUnits: jest.fn(),
  saveIgnoredTerms: jest.fn(),
};
jest.mock('../utils/customLists', () => ({
  COMMON_ADJECTIVE_GROUPS: ['state', 'sizing'],
  COMMON_UNIT_GROUPS: ['weight'],
  DEFAULT_STANDARD_INGREDIENT_UNITS: ['g'],
  DEFAULT_STANDARD_INGREDIENT_ADJECTIVES: ['frisch'],
  ...Object.fromEntries([
    'getCommonAdjectives', 'getCommonUnits', 'getIgnoredTerms', 'getStandardIngredientTerms',
    'saveCommonAdjectives', 'saveCommonUnits', 'saveIgnoredTerms',
  ].map((name) => [name, (...args) => mockListen[name](...args)])),
}));

const mockErneuereEinheiten = jest.fn();
jest.mock('../utils/ingredientIdMatching', () => ({
  initializeCommonAdjectivesFromFirebase: () => Promise.resolve(),
  initializeCommonUnitsFromFirebase: (...args) => mockErneuereEinheiten(...args),
  initializeIgnoredMarkersFromFirebase: () => Promise.resolve(),
  setCustomIngredientMatchingTerms: () => {},
}));

const oeffne = async (gebraucht = true) => {
  const ansicht = renderHook(({ an }) => useStandardbegriffe('u1', an), { initialProps: { an: gebraucht } });
  if (gebraucht) await waitFor(() => expect(Object.keys(ansicht.result.current.begriffe)).toHaveLength(3));
  return ansicht;
};

describe('useStandardbegriffe', () => {
  beforeEach(() => {
    mockListen.getCommonAdjectives.mockResolvedValue({ state: ['frisch', 'getrocknet', 'gehackt'] });
    mockListen.getCommonUnits.mockResolvedValue({ weight: ['g', 'kg'] });
    mockListen.getIgnoredTerms.mockResolvedValue(['nach Belieben']);
    mockListen.getStandardIngredientTerms.mockResolvedValue({});
    mockErneuereEinheiten.mockResolvedValue();
  });

  test('lädt erst, wenn ein Reiter die Begriffe braucht, und dann nur einmal', async () => {
    const { result, rerender } = await oeffne(false);
    expect(mockListen.getCommonUnits).not.toHaveBeenCalled();

    rerender({ an: true });
    await waitFor(() => expect(result.current.begriffe.einheiten).toEqual({ weight: ['g', 'kg'] }));
    expect(result.current.begriffe.adjektive).toEqual({ state: ['frisch', 'getrocknet', 'gehackt'], sizing: [] });

    rerender({ an: false });
    rerender({ an: true });
    expect(mockListen.getCommonUnits).toHaveBeenCalledTimes(1);
  });

  test('speichert einen neuen Begriff sofort und erneuert damit die Zutatenerkennung', async () => {
    const { result } = await oeffne();
    mockErneuereEinheiten.mockClear();
    let angenommen;
    await act(async () => { angenommen = result.current.fuegeHinzu('einheiten', 'weight', ' Pfund '); });
    expect(angenommen).toBe(true);
    expect(mockListen.saveCommonUnits).toHaveBeenCalledWith({ weight: ['g', 'kg', 'Pfund'] }, 'u1');
    expect(mockErneuereEinheiten).toHaveBeenCalledWith({ forceReload: true });
    expect(result.current.meldung).toBe('Einheitengruppen gespeichert.');
  });

  test('nimmt nichts an, was leer oder schon da ist oder den Stand noch nicht kennt', async () => {
    const { result } = await oeffne();
    expect(result.current.fuegeHinzu('einheiten', 'weight', '  ')).toBe(false);
    expect(result.current.fuegeHinzu('einheiten', 'weight', 'KG')).toBe(false);

    const nichtGeladen = await oeffne(false);
    expect(nichtGeladen.result.current.fuegeHinzu('einheiten', 'weight', 'Pfund')).toBe(false);
    expect(mockListen.saveCommonUnits).not.toHaveBeenCalled();
  });

  test('„Rückgängig“ setzt den Begriff an die alte Stelle und behält, was inzwischen dazukam', async () => {
    const { result } = await oeffne();
    await act(async () => result.current.entferne('adjektive', 'state', 'getrocknet'));
    expect(result.current.begriffe.adjektive.state).toEqual(['frisch', 'gehackt']);
    await act(async () => { result.current.fuegeHinzu('adjektive', 'state', 'reif'); });

    await act(async () => result.current.geloescht.undoDelete(result.current.geloescht.banners[0].id));
    expect(result.current.begriffe.adjektive.state).toEqual(['frisch', 'getrocknet', 'gehackt', 'reif']);
    expect(mockListen.saveCommonAdjectives).toHaveBeenLastCalledWith(
      { state: ['frisch', 'getrocknet', 'gehackt', 'reif'], sizing: [] }, 'u1',
    );
  });

  test('meldet, wenn das Speichern scheitert', async () => {
    const fehler = jest.spyOn(console, 'error').mockImplementation(() => {});
    const { result } = await oeffne();
    mockListen.saveIgnoredTerms.mockRejectedValue(new Error('offline'));
    await act(async () => { result.current.fuegeHinzu('ignoriert', 'alle', 'etwas'); });
    expect(mockListen.saveIgnoredTerms).toHaveBeenCalledWith(['nach Belieben', 'etwas'], 'u1');
    expect(result.current.meldung).toBe('Fehler beim Speichern der ignorierten Begriffe.');
    fehler.mockRestore();
  });
});
