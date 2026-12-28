import { act, renderHook } from '@testing-library/react';
import useAbo from './useAbo';

const quelle = () => {
  const beende = jest.fn();
  const abonniere = jest.fn((melde) => {
    abonniere.melde = melde;
    return beende;
  });
  return { abonniere, beende };
};

describe('useAbo', () => {
  test('beginnt das Abo einmal und reicht jeden Stand weiter', () => {
    const { abonniere, beende } = quelle();
    const { result, rerender, unmount } = renderHook(() => useAbo(abonniere));
    expect(result.current).toMatchObject({ daten: [], geladen: false });

    act(() => abonniere.melde([{ id: 'a' }]));
    expect(result.current).toMatchObject({ daten: [{ id: 'a' }], geladen: true });
    act(() => abonniere.melde([]));
    expect(result.current).toMatchObject({ daten: [], geladen: true });

    rerender();
    expect(abonniere).toHaveBeenCalledTimes(1);
    expect(beende).not.toHaveBeenCalled();
    unmount();
    expect(beende).toHaveBeenCalledTimes(1);
  });

  test('ohne Berechtigung kein Abo; bekommt jemand sie später, beginnt es', () => {
    const { abonniere, beende } = quelle();
    const { rerender } = renderHook(({ darf }) => useAbo(abonniere, darf), { initialProps: { darf: false } });
    expect(abonniere).not.toHaveBeenCalled();

    rerender({ darf: true });
    expect(abonniere).toHaveBeenCalledTimes(1);
    rerender({ darf: false });
    expect(beende).toHaveBeenCalledTimes(1);
  });
});
