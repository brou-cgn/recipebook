import { renderHook } from '@testing-library/react';
import useStabilerCallback from './useStabilerCallback';

test('bleibt über alle Zeichnungen dieselbe Funktion und ruft die neueste Fassung', () => {
  const erste = jest.fn(() => 'alt');
  const zweite = jest.fn(() => 'neu');
  const { result, rerender } = renderHook(({ fn }) => useStabilerCallback(fn), { initialProps: { fn: erste } });
  const gemerkt = result.current;
  expect(gemerkt('a', 1)).toBe('alt');
  expect(erste).toHaveBeenCalledWith('a', 1);

  rerender({ fn: zweite });
  expect(result.current).toBe(gemerkt);
  expect(gemerkt('b')).toBe('neu');
  expect(erste).toHaveBeenCalledTimes(1);
});
