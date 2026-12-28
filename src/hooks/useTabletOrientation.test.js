import { renderHook, act } from '@testing-library/react';
import useTabletOrientation, {
  getTabletOrientation, isTabletLandscape, isTabletPortrait, useAblaufFormat, useHasCookingMode, useRezeptFormat,
} from './useTabletOrientation';

function setViewport(width, height) {
  Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: height });
}

function mockPointer(coarse) {
  window.matchMedia = jest.fn((query) => ({ matches: query === '(pointer: coarse)' ? coarse : false }));
}

describe('useTabletOrientation', () => {
  const originalMatchMedia = window.matchMedia;
  const originalMaxTouchPoints = navigator.maxTouchPoints;

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: originalMaxTouchPoints });
    setViewport(1024, 768);
    jest.useRealTimers();
  });

  describe('quer (Entwurf I4)', () => {
    test('iPad quer (Finger als Zeiger) zählt als Tablet im Querformat', () => {
      mockPointer(true);
      setViewport(1194, 834);
      expect(isTabletLandscape()).toBe(true);
      expect(getTabletOrientation()).toBe('landscape');
      // iPad mini quer
      setViewport(1133, 744);
      expect(isTabletLandscape()).toBe(true);
    });

    test('iPad hochkant, Handy quer und ein schmales Fenster zählen nicht als quer', () => {
      mockPointer(true);
      setViewport(834, 1194);
      expect(isTabletLandscape()).toBe(false);
      setViewport(852, 393);
      expect(isTabletLandscape()).toBe(false);
      expect(getTabletOrientation()).toBeNull();
      setViewport(880, 600);
      expect(isTabletLandscape()).toBe(false);
    });
  });

  describe('hochkant (Entwurf T1)', () => {
    test('iPad hochkant zählt, auch das iPad mini (744 px) und das große iPad', () => {
      mockPointer(true);
      setViewport(834, 1194);
      expect(isTabletPortrait()).toBe(true);
      expect(getTabletOrientation()).toBe('portrait');
      setViewport(744, 1133);
      expect(getTabletOrientation()).toBe('portrait');
      setViewport(1024, 1366);
      expect(getTabletOrientation()).toBe('portrait');
    });

    test('Handys hochkant und iPad-Fenster in Split View bleiben beim Handy-Layout', () => {
      mockPointer(true);
      // iPhone 16 Pro Max
      setViewport(440, 956);
      expect(isTabletPortrait()).toBe(false);
      // iPad Pro 11" quer, App in der halben Breite
      setViewport(597, 834);
      expect(isTabletPortrait()).toBe(false);
      setViewport(743, 1133);
      expect(getTabletOrientation()).toBeNull();
    });
  });

  test('ein Desktop-Browser mit Maus zählt nicht, auch nicht in einem breiten oder hohen Fenster', () => {
    mockPointer(false);
    setViewport(1440, 900);
    expect(getTabletOrientation()).toBeNull();
    setViewport(900, 1200);
    expect(getTabletOrientation()).toBeNull();
  });

  test.each([
    ['iPad quer', 1194, 834, true, 'quer'],
    ['iPad mini hochkant', 744, 1133, true, 'hoch'],
    ['iPad Pro hochkant', 1024, 1366, true, 'hoch'],
    ['iPhone', 390, 664, true, 'handy'],
    ['iPad-Fenster in Split View', 597, 834, true, 'handy'],
    ['iPhone quer', 844, 390, true, 'handy-quer'],
    ['kleines iPhone quer', 667, 375, true, 'handy-quer'],
    ['schmales Fenster am Rechner', 500, 900, false, 'handy'],
    ['flaches Fenster am Rechner', 1200, 450, false, null],
    ['Rechner', 1440, 900, false, null],
  ])('Kalender im Ablauf: %s', (_geraet, breite, hoehe, finger, format) => {
    mockPointer(finger);
    setViewport(breite, hoehe);
    expect(renderHook(() => useAblaufFormat()).result.current).toBe(format);
  });

  test('ohne matchMedia entscheiden die Touch-Punkte', () => {
    window.matchMedia = undefined;
    setViewport(1194, 834);
    Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: 5 });
    expect(getTabletOrientation()).toBe('landscape');
    setViewport(834, 1194);
    expect(getTabletOrientation()).toBe('portrait');
    Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: 0 });
    expect(getTabletOrientation()).toBeNull();
  });

  test('folgt dem Drehen, entprellt', () => {
    jest.useFakeTimers();
    mockPointer(true);
    setViewport(834, 1194);
    const { result } = renderHook(() => useTabletOrientation());
    expect(result.current).toBe('portrait');

    setViewport(1194, 834);
    act(() => { window.dispatchEvent(new Event('resize')); });
    expect(result.current).toBe('portrait');
    act(() => { jest.advanceTimersByTime(150); });
    expect(result.current).toBe('landscape');

    setViewport(834, 1194);
    act(() => {
      window.dispatchEvent(new Event('orientationchange'));
      jest.advanceTimersByTime(150);
    });
    expect(result.current).toBe('portrait');
  });

  test.each([
    ['iPhone hochkant', true, 402, 874, true],
    ['iPhone quer', true, 874, 402, true],
    ['iPad hochkant', true, 834, 1194, true],
    ['iPad quer', true, 1194, 834, true],
    ['schmales Fenster am Rechner', false, 600, 900, true],
    ['Rechner mit Maus', false, 1440, 900, false],
  ])('Kochmodus: %s', (_name, touch, breite, hoehe, erwartet) => {
    mockPointer(touch);
    setViewport(breite, hoehe);
    expect(renderHook(() => useHasCookingMode()).result.current).toBe(erwartet);
  });

  test.each([
    ['iPhone hochkant', 402, 874, 'schmal'],
    ['iPhone quer', 874, 402, 'quer'],
    ['kleines Fenster, flach, aber nicht breiter als ein Handy', 480, 400, 'schmal'],
    ['iPad mini hochkant', 744, 1133, 'schmal'],
    ['iPad hochkant', 834, 1194, 'breit'],
    ['Rechner', 1440, 900, 'breit'],
    ['Rechner, Fenster so flach wie ein Handy quer', 1440, 480, 'quer'],
  ])('Rezeptansicht: %s', (_name, breite, hoehe, erwartet) => {
    setViewport(breite, hoehe);
    expect(renderHook(() => useRezeptFormat()).result.current).toBe(erwartet);
  });

  test('der Einstieg in den Kochmodus folgt dem Fenster am Rechner', () => {
    jest.useFakeTimers();
    mockPointer(false);
    setViewport(1440, 900);
    const { result } = renderHook(() => useHasCookingMode());
    setViewport(700, 900);
    act(() => {
      window.dispatchEvent(new Event('resize'));
      jest.advanceTimersByTime(150);
    });
    expect(result.current).toBe(true);
  });
});
