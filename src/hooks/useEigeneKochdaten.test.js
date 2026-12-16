import { act, renderHook, waitFor } from '@testing-library/react';
import useEigeneKochdaten from './useEigeneKochdaten';
import { getAllCookDatesForUser } from '../utils/recipeCookDates';
import { meldeKochdatenGeaendert } from '../utils/kochdatenEreignis';

jest.mock('../utils/recipeCookDates', () => ({ getAllCookDatesForUser: jest.fn() }));

describe('useEigeneKochdaten (Tech-Check P32)', () => {
  test('lädt einmal je Nutzer und meldet erst danach „geladen“', async () => {
    getAllCookDatesForUser.mockResolvedValue(new Map([['r1', 1000]]));
    const { result } = renderHook(() => useEigeneKochdaten('u1'));
    expect(result.current.geladen).toBe(false);
    await waitFor(() => expect(result.current.geladen).toBe(true));
    expect(result.current.kochdaten.get('r1')).toBe(1000);
    expect(getAllCookDatesForUser).toHaveBeenCalledTimes(1);
    expect(getAllCookDatesForUser).toHaveBeenCalledWith('u1');
  });

  test('lädt neu, wenn ein Kochdatum angelegt oder gelöscht wurde', async () => {
    getAllCookDatesForUser.mockResolvedValueOnce(new Map()).mockResolvedValueOnce(new Map([['r2', 2000]]));
    const { result } = renderHook(() => useEigeneKochdaten('u1'));
    await waitFor(() => expect(result.current.geladen).toBe(true));
    await act(async () => { meldeKochdatenGeaendert(); });
    await waitFor(() => expect(result.current.kochdaten.get('r2')).toBe(2000));
    expect(getAllCookDatesForUser).toHaveBeenCalledTimes(2);
  });

  test('eine ältere, später eintreffende Antwort überschreibt die neuere nicht', async () => {
    let ersteLiefern;
    getAllCookDatesForUser
      .mockReturnValueOnce(new Promise((resolve) => { ersteLiefern = resolve; }))
      .mockResolvedValueOnce(new Map([['neu', 2]]));
    const { result } = renderHook(() => useEigeneKochdaten('u1'));
    await act(async () => { meldeKochdatenGeaendert(); });
    await waitFor(() => expect(result.current.kochdaten.get('neu')).toBe(2));
    await act(async () => { ersteLiefern(new Map([['alt', 1]])); });
    expect(result.current.kochdaten.has('alt')).toBe(false);
  });

  test('ohne Nutzer nichts laden', () => {
    const { result } = renderHook(() => useEigeneKochdaten(undefined));
    expect(result.current).toEqual({ kochdaten: new Map(), geladen: false });
    expect(getAllCookDatesForUser).not.toHaveBeenCalled();
  });
});
