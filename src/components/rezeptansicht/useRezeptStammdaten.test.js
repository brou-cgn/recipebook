import { act, renderHook } from '@testing-library/react';
import { getCustomLists } from '../../utils/customLists';
import { DEFAULT_PRINT_FORMATS } from '../../utils/print/printFormats';
import { getPrintFormats } from '../../utils/printFormatsFirestore';
import useRezeptStammdaten from './useRezeptStammdaten';

jest.mock('../../utils/customLists', () => ({ getCustomLists: jest.fn() }));
jest.mock('../../utils/printFormatsFirestore', () => ({ getPrintFormats: jest.fn() }));

const starte = async () => {
  const { result } = renderHook(() => useRezeptStammdaten());
  await act(async () => {});
  return result.current;
};

test('kommen aus den Einstellungen; ohne eigene Druckformate gelten die eingebauten', async () => {
  const einheiten = [{ id: 'ml' }];
  getCustomLists.mockResolvedValue({ portionUnits: einheiten, conversionTable: [{ unit: 'Tasse' }] });
  getPrintFormats.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: 'eigenes' }]);
  expect(await starte()).toEqual({
    einheiten, kulinarikSymbole: {}, umrechnung: [{ unit: 'Tasse' }], druckformate: DEFAULT_PRINT_FORMATS,
  });
  expect((await starte()).druckformate).toEqual([{ id: 'eigenes' }]);
});

test('ohne Einstellungen (offline) bleibt es bei den Vorgaben', async () => {
  getCustomLists.mockRejectedValue(new Error('offline'));
  expect(await starte()).toMatchObject({ einheiten: [], druckformate: DEFAULT_PRINT_FORMATS });
});
