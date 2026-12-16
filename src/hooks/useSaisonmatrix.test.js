import { renderHook, waitFor } from '@testing-library/react';
import useSaisonmatrix from './useSaisonmatrix';
import { getSeasonMatrixOnce } from '../utils/seasonMatrix';

jest.mock('../utils/seasonMatrix', () => ({ getSeasonMatrixOnce: jest.fn() }));

describe('useSaisonmatrix (Tech-Check P32)', () => {
  test('lädt einmal je Nutzer und meldet erst danach „geladen“', async () => {
    getSeasonMatrixOnce.mockResolvedValue([{ id: 'spargel', name: 'Spargel' }]);
    const { result, rerender } = renderHook(() => useSaisonmatrix('u1'));
    expect(result.current.geladen).toBe(false);
    await waitFor(() => expect(result.current.geladen).toBe(true));
    expect(result.current.eintraege).toEqual([{ id: 'spargel', name: 'Spargel' }]);
    rerender();
    expect(getSeasonMatrixOnce).toHaveBeenCalledTimes(1);
  });

  test('ohne Nutzer nichts laden', () => {
    const { result } = renderHook(() => useSaisonmatrix(null));
    expect(result.current).toEqual({ eintraege: [], geladen: false });
    expect(getSeasonMatrixOnce).not.toHaveBeenCalled();
  });
});
