import { act, renderHook, waitFor } from '@testing-library/react';
import useKategorieBilder from './useKategorieBilder';
import { merkeKategorieBilder, _kategorieBilderFuerTests } from '../utils/rezeptBilder';

const mockAuth = { currentUser: { uid: 'u1' } };
jest.mock('../firebase', () => ({ auth: mockAuth }));
jest.mock('firebase/auth', () => ({ onAuthStateChanged: () => () => {} }));
jest.mock('../utils/categoryImages', () => ({ getCategoryImages: jest.fn() }));
const { getCategoryImages } = require('../utils/categoryImages');

const KUCHEN = { id: 'kat-kuchen', image: 'data:image/png;base64,S1VDSEVO', categories: ['Kuchen'], order: 0 };

describe('useKategorieBilder', () => {
  beforeEach(() => {
    _kategorieBilderFuerTests();
    getCategoryImages.mockResolvedValue([KUCHEN]);
  });

  test('lädt nicht, solange jedes Rezept ein eigenes Bild hat (Stand heute: nichts ändert sich)', async () => {
    const { result } = renderHook(() => useKategorieBilder([
      { id: 'a', image: 'a.jpg', speisekategorie: ['Kuchen'] },
      { id: 'b', images: [{ url: 'b.jpg', isDefault: true }], speisekategorie: ['Kuchen'] },
    ]));
    await act(async () => {});
    expect(getCategoryImages).not.toHaveBeenCalled();
    expect(result.current).toEqual([]);
  });

  test('lädt für ein Rezept ohne image und images einmal und zeichnet neu', async () => {
    const rezept = { id: 'c', speisekategorie: ['Kuchen'] };
    const erster = renderHook(() => useKategorieBilder(rezept));
    const zweiter = renderHook(() => useKategorieBilder([rezept]));

    await waitFor(() => expect(erster.result.current).toEqual([KUCHEN]));
    expect(zweiter.result.current).toEqual([KUCHEN]);
    expect(getCategoryImages).toHaveBeenCalledTimes(1);
  });

  test('übernimmt Bilder aus Function-Antworten sofort', () => {
    const { result } = renderHook(() => useKategorieBilder());
    act(() => merkeKategorieBilder([KUCHEN]));
    expect(result.current).toEqual([KUCHEN]);
  });
});
