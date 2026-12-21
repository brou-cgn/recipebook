import { act, renderHook, waitFor } from '@testing-library/react';
import useSitzungsWert, { sitzungVergessen, useNachUebergang } from './useSitzungsWert';
import { uebergangMelden } from '../components/bottomNavMorph';

// Merken je Sitzung und Auffrischen nach dem Übergang der Bottom Bar (Tech-Check P33)
describe('useSitzungsWert', () => {
  beforeEach(() => {
    sitzungVergessen();
  });

  test('lädt erst, wenn bereit; bis dahin nicht geladen', async () => {
    const laden = jest.fn().mockResolvedValue(['a']);
    const { result, rerender } = renderHook(({ bereit }) => useSitzungsWert('u1:x', laden, { bereit }), {
      initialProps: { bereit: false },
    });
    expect(result.current).toEqual({ wert: undefined, geladen: false });
    await act(async () => {});
    expect(laden).not.toHaveBeenCalled();

    rerender({ bereit: true });
    await waitFor(() => expect(result.current).toEqual({ wert: ['a'], geladen: true }));
    expect(laden).toHaveBeenCalledTimes(1);
  });

  test('beim nächsten Besuch steht der gemerkte Wert sofort da und wird danach aufgefrischt', async () => {
    const erster = renderHook(() => useSitzungsWert('u1:x', () => Promise.resolve('alt'), { bereit: true }));
    await waitFor(() => expect(erster.result.current.wert).toBe('alt'));
    erster.unmount();

    const laden = jest.fn(() => new Promise(() => {}));
    const { result } = renderHook(({ bereit }) => useSitzungsWert('u1:x', laden, { bereit }), {
      initialProps: { bereit: false },
    });
    // Sofort, ohne Laden
    expect(result.current).toEqual({ wert: 'alt', geladen: true });
    expect(laden).not.toHaveBeenCalled();
  });

  test('frischt nach dem Übergang auf und merkt sich den neuen Wert', async () => {
    const erster = renderHook(() => useSitzungsWert('u1:x', () => Promise.resolve('alt'), { bereit: true }));
    await waitFor(() => expect(erster.result.current.wert).toBe('alt'));
    erster.unmount();

    const zweiter = renderHook(() => useSitzungsWert('u1:x', () => Promise.resolve('neu'), { bereit: true }));
    expect(zweiter.result.current.wert).toBe('alt');
    await waitFor(() => expect(zweiter.result.current.wert).toBe('neu'));
    zweiter.unmount();

    const dritter = renderHook(() => useSitzungsWert('u1:x', () => new Promise(() => {}), { bereit: true }));
    expect(dritter.result.current).toEqual({ wert: 'neu', geladen: true });
  });

  test('ein geladener Wert undefined gilt als geladen', async () => {
    const { result } = renderHook(() => useSitzungsWert('u1:x', () => Promise.resolve(undefined), { bereit: true }));
    await waitFor(() => expect(result.current.geladen).toBe(true));
    expect(result.current.wert).toBeUndefined();
  });

  test('nach einem Fehler gilt der Fehlerwert, gemerkt wird er nicht', async () => {
    const { result, unmount } = renderHook(() => useSitzungsWert('u1:x', () => Promise.reject(new Error('offline')), {
      bereit: true, fehlerWert: [],
    }));
    await waitFor(() => expect(result.current).toEqual({ wert: [], geladen: true }));
    unmount();

    const neu = renderHook(() => useSitzungsWert('u1:x', () => new Promise(() => {}), { bereit: false }));
    expect(neu.result.current.geladen).toBe(false);
  });

  test('ein Fehler beim Auffrischen lässt den gemerkten Wert stehen', async () => {
    const erster = renderHook(() => useSitzungsWert('u1:x', () => Promise.resolve('gut'), { bereit: true }));
    await waitFor(() => expect(erster.result.current.wert).toBe('gut'));
    erster.unmount();

    const laden = jest.fn(() => Promise.reject(new Error('offline')));
    const { result } = renderHook(() => useSitzungsWert('u1:x', laden, { bereit: true, fehlerWert: 'fehler' }));
    await waitFor(() => expect(laden).toHaveBeenCalled());
    await act(async () => {});
    expect(result.current).toEqual({ wert: 'gut', geladen: true });
  });

  test('ohne Schlüssel wird nichts geladen', async () => {
    const laden = jest.fn();
    const { result } = renderHook(() => useSitzungsWert(null, laden, { bereit: true }));
    await act(async () => {});
    expect(laden).not.toHaveBeenCalled();
    expect(result.current).toEqual({ wert: undefined, geladen: false });
  });

  test('ein anderer Schlüssel lädt neu; sein gemerkter Wert gilt bis dahin', async () => {
    const erster = renderHook(() => useSitzungsWert('u1:liste-b', () => Promise.resolve('b'), { bereit: true }));
    await waitFor(() => expect(erster.result.current.wert).toBe('b'));
    erster.unmount();

    const { result, rerender } = renderHook(({ schluessel }) => useSitzungsWert(schluessel, () => Promise.resolve(schluessel), {
      bereit: true,
    }), { initialProps: { schluessel: 'u1:liste-a' } });
    await waitFor(() => expect(result.current.wert).toBe('u1:liste-a'));
    rerender({ schluessel: 'u1:liste-b' });
    expect(result.current).toEqual({ wert: 'b', geladen: true });
    await waitFor(() => expect(result.current.wert).toBe('u1:liste-b'));
  });

  test('sitzungVergessen leert alles', async () => {
    const erster = renderHook(() => useSitzungsWert('u1:x', () => Promise.resolve('alt'), { bereit: true }));
    await waitFor(() => expect(erster.result.current.wert).toBe('alt'));
    erster.unmount();
    sitzungVergessen();
    const { result } = renderHook(() => useSitzungsWert('u1:x', () => new Promise(() => {}), { bereit: true }));
    expect(result.current.geladen).toBe(false);
  });

  test('wird erst nach dem Verlassen fertig: der Wert gilt beim nächsten Besuch', async () => {
    let fertig;
    const erster = renderHook(() => useSitzungsWert('u1:x', () => new Promise((resolve) => { fertig = resolve; }), { bereit: true }));
    await waitFor(() => expect(fertig).toBeDefined());
    erster.unmount();
    await act(async () => { fertig('spaet'); });

    const { result } = renderHook(() => useSitzungsWert('u1:x', () => new Promise(() => {}), { bereit: false }));
    expect(result.current).toEqual({ wert: 'spaet', geladen: true });
  });

  test('nach sitzungVergessen schreibt ein vorher begonnenes Laden nichts mehr', async () => {
    let fertig;
    const erster = renderHook(() => useSitzungsWert('u1:x', () => new Promise((resolve) => { fertig = resolve; }), { bereit: true }));
    await waitFor(() => expect(fertig).toBeDefined());
    erster.unmount();
    sitzungVergessen();
    await act(async () => { fertig('vom-vorigen-konto'); });

    const { result } = renderHook(() => useSitzungsWert('u1:x', () => new Promise(() => {}), { bereit: false }));
    expect(result.current.geladen).toBe(false);
  });
});

describe('useNachUebergang', () => {
  test('ohne laufenden Übergang gleich bereit', async () => {
    const { result } = renderHook(() => useNachUebergang());
    expect(result.current).toBe(false);
    await waitFor(() => expect(result.current).toBe(true));
  });

  test('wartet auf das Ende eines laufenden Übergangs', async () => {
    let fertig;
    const finished = new Promise((resolve) => { fertig = resolve; });
    uebergangMelden([{ finished }]);
    const { result } = renderHook(() => useNachUebergang());
    await act(async () => { await new Promise((resolve) => { setTimeout(resolve, 60); }); });
    expect(result.current).toBe(false);
    await act(async () => { fertig(); });
    await waitFor(() => expect(result.current).toBe(true));
  });
});
