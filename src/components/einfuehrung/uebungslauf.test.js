import { act, renderHook } from '@testing-library/react';
import { beendeUebungslauf, beginneUebungslauf, useUebungslauf } from './uebungslauf';

afterEach(() => {
  act(() => beendeUebungslauf('kochen'));
});

test('ohne Einführung läuft keine Übung', () => {
  const { result } = renderHook(() => useUebungslauf('kochen'));
  expect(result.current).toBe(false);
});

test('die Übung läuft, bis sie endet, und die Seite erfährt beides sofort', () => {
  const { result } = renderHook(() => useUebungslauf('kochen'));
  act(() => beginneUebungslauf('kochen'));
  expect(result.current).toBe(true);
  act(() => beendeUebungslauf('kochen'));
  expect(result.current).toBe(false);
});

test('jede Übung läuft unter ihrem Namen: Eine andere Seite übt nicht mit', () => {
  const { result } = renderHook(() => useUebungslauf('atelier'));
  act(() => beginneUebungslauf('kochen'));
  expect(result.current).toBe(false);
});
