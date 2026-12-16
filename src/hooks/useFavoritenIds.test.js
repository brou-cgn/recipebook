import { renderHook, waitFor } from '@testing-library/react';
import useFavoritenIds from './useFavoritenIds';
import { getCachedUserFavorites, getUserFavorites } from '../utils/userFavorites';

jest.mock('../utils/userFavorites', () => ({ getCachedUserFavorites: jest.fn(), getUserFavorites: jest.fn() }));

describe('useFavoritenIds (Tech-Check P32)', () => {
  test('ohne gemerkte Favoriten erst nach dem Lesen „geladen“', async () => {
    getCachedUserFavorites.mockReturnValue(null);
    getUserFavorites.mockResolvedValue(['r1']);
    const { result } = renderHook(() => useFavoritenIds('u1'));
    expect(result.current.geladen).toBe(false);
    await waitFor(() => expect(result.current).toEqual({ userId: 'u1', ids: ['r1'], geladen: true }));
  });

  test('mit gemerkten Favoriten schon beim ersten Render da, gleiche Antwort ändert nichts', async () => {
    const gemerkt = ['r1'];
    getCachedUserFavorites.mockReturnValue(gemerkt);
    getUserFavorites.mockResolvedValue(['r1']);
    const { result } = renderHook(() => useFavoritenIds('u1'));
    expect(result.current.ids).toBe(gemerkt);
    expect(result.current.geladen).toBe(true);
    await waitFor(() => expect(getUserFavorites).toHaveBeenCalledWith('u1'));
    expect(result.current.ids).toBe(gemerkt);
  });

  test('übernimmt eine geänderte Antwort', async () => {
    getCachedUserFavorites.mockReturnValue(['r1']);
    getUserFavorites.mockResolvedValue(['r1', 'r2']);
    const { result } = renderHook(() => useFavoritenIds('u1'));
    await waitFor(() => expect(result.current.ids).toEqual(['r1', 'r2']));
  });

  test('ohne Nutzer nichts zu laden', () => {
    const { result } = renderHook(() => useFavoritenIds(undefined));
    expect(result.current).toEqual({ ids: [], geladen: true });
    expect(getUserFavorites).not.toHaveBeenCalled();
  });
});
