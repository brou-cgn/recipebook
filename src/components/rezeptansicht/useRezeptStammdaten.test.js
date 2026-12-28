import { act, renderHook } from '@testing-library/react';
import { getCustomLists } from '../../utils/customLists';
import { DEFAULT_PRINT_FORMATS } from '../../utils/print/printFormats';
import { getPrintFormats } from '../../utils/printFormatsFirestore';
import { ladeKategorieBilder } from '../../utils/rezeptBilder';
import useRezeptStammdaten from './useRezeptStammdaten';

jest.mock('../../utils/customLists', () => ({ getCustomLists: jest.fn() }));
jest.mock('../../utils/printFormatsFirestore', () => ({ getPrintFormats: jest.fn() }));
jest.mock('../../utils/rezeptBilder', () => ({ ...jest.requireActual('../../utils/rezeptBilder'), ladeKategorieBilder: jest.fn() }));

const starte = async (isSharedView) => {
  const { result } = renderHook(() => useRezeptStammdaten(isSharedView));
  await act(async () => {});
  return result.current;
};

test('kommen aus den Einstellungen; ohne eigene Druckformate gelten die eingebauten', async () => {
  const einheiten = [{ id: 'ml' }];
  getCustomLists.mockResolvedValue({ portionUnits: einheiten, conversionTable: [{ unit: 'Tasse' }] });
  getPrintFormats.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: 'eigenes' }]);
  expect(await starte()).toEqual({
    einheiten, kulinarikSymbole: {}, umrechnung: [{ unit: 'Tasse' }], druckformate: DEFAULT_PRINT_FORMATS, bilderGeprueft: true,
  });
  expect((await starte()).druckformate).toEqual([{ id: 'eigenes' }]);
});

test('ohne Einstellungen (offline) bleibt es bei den Vorgaben', async () => {
  getCustomLists.mockRejectedValue(new Error('offline'));
  expect(await starte()).toMatchObject({ einheiten: [], druckformate: DEFAULT_PRINT_FORMATS, bilderGeprueft: true });
});

test('die Knöpfe auf dem Bild warten auf die Kategoriebilder; die geteilte Ansicht hat sie schon', async () => {
  getCustomLists.mockResolvedValue({});
  ladeKategorieBilder.mockReturnValue(new Promise(() => {}));
  expect((await starte()).bilderGeprueft).toBe(false);
  expect((await starte(true)).bilderGeprueft).toBe(true);
});
