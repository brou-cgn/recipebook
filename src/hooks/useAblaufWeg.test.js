import { act, renderHook } from '@testing-library/react';
import useAblaufWeg from './useAblaufWeg';

const ziel = { rezeptId: 'suppe', stepIndex: 4, portionen: 15, stand: { umgeschaltet: { b2: true }, scrollTop: 300 } };

describe('useAblaufWeg', () => {
  const starte = () => {
    const ergebnis = renderHook(({ menuId }) => useAblaufWeg(menuId), { initialProps: { menuId: 'm1' } });
    act(() => ergebnis.result.current.gehe(ziel));
    return ergebnis;
  };

  it('merkt sich, was geöffnet wurde und wie der Ablauf davor stand', () => {
    const { result } = starte();
    expect(result.current.weg).toMatchObject(ziel);
  });

  it('der Schritt gilt nur für das eine Öffnen, Portionen und Rückweg bleiben', () => {
    const { result } = starte();
    act(() => result.current.angekommen());
    expect(result.current.weg).toMatchObject({ ...ziel, stepIndex: null });
    act(() => result.current.gehe({ ...ziel, rezeptId: 'reh', stepIndex: 0 }));
    expect(result.current.weg).toMatchObject({ rezeptId: 'reh', stepIndex: 0 });
  });

  it('endet, wenn der Ablauf zugeht; eine späte Meldung „angekommen“ öffnet ihn nicht wieder', () => {
    const { result } = starte();
    act(() => result.current.beende());
    act(() => result.current.angekommen());
    expect(result.current.weg).toBeNull();
  });

  it.each([['ein anderes Menü', 'm2'], ['kein Menü', undefined]])('endet, sobald %s offen ist, auch wenn dasselbe später wieder aufgeht', (_name, menuId) => {
    const gesehen = [];
    const { result, rerender } = renderHook((props) => {
      const weg = useAblaufWeg(props.menuId);
      gesehen.push([props.menuId, weg.weg]);
      return weg;
    }, { initialProps: { menuId: 'm1' } });
    act(() => result.current.gehe(ziel));
    rerender({ menuId });
    expect(result.current.weg).toBeNull();
    // Nichts davon wird mit dem alten Weg gezeichnet: Beim Wechsel verwirft React den ersten Durchgang
    expect(gesehen[gesehen.length - 1]).toEqual([menuId, null]);
    rerender({ menuId: 'm1' });
    expect(result.current.weg).toBeNull();
  });
});
