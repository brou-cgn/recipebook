import { act, renderHook } from '@testing-library/react';
import { LONGPRESS_DURATION_MS, useLongPress } from './useLongPress';

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

const halte = (tue) => {
  const ergebnis = renderHook(() => useLongPress());
  act(() => ergebnis.result.current.start('knopf', tue));
  return ergebnis;
};

test('tut etwas, wenn lange genug gehalten wird', () => {
  const tue = jest.fn();
  const { result } = halte(tue);
  expect(result.current.activeId).toBe('knopf');
  act(() => jest.advanceTimersByTime(LONGPRESS_DURATION_MS));
  expect(tue).toHaveBeenCalledTimes(1);
  expect(result.current.triggeredRef.current).toBe(true);
});

test('wer vorher loslässt, löst nichts aus', () => {
  const tue = jest.fn();
  const { result } = halte(tue);
  act(() => result.current.end());
  act(() => jest.advanceTimersByTime(LONGPRESS_DURATION_MS));
  expect(tue).not.toHaveBeenCalled();
});

test('ist die Ansicht beim Halten zugegangen, löst sie auch nichts mehr aus', () => {
  const tue = jest.fn();
  const { unmount } = halte(tue);
  unmount();
  act(() => jest.advanceTimersByTime(LONGPRESS_DURATION_MS));
  expect(tue).not.toHaveBeenCalled();
});
