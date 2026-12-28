import { act, renderHook } from '@testing-library/react';
import { useRezeptTitel } from '../../contexts/SpracheContext';
import useRezeptInhalt from '../../hooks/useRezeptInhalt';
import useRezeptText from './useRezeptText';

jest.mock('../../contexts/SpracheContext', () => ({ useRezeptTitel: jest.fn() }));
jest.mock('../../hooks/useRezeptInhalt', () => jest.fn());

const suppe = { id: 'suppe', title: 'Suppe', ingredients: ['1 l Wasser'], steps: ['Kochen'] };
const starte = (recipe = suppe) => renderHook((r) => useRezeptText(r), { initialProps: recipe });

test('ohne Übersetzung steht das Original da, ohne Umschalter', () => {
  useRezeptTitel.mockReturnValue((recipe) => recipe.title);
  expect(starte().result.current).toMatchObject({
    titel: 'Suppe', titelUebersetzt: false, zutaten: suppe.ingredients, schritte: suppe.steps, uebersetzbar: false,
  });
});

test('mit Übersetzung diese, auf Wunsch das Original, beim nächsten Rezept wieder die Übersetzung', () => {
  useRezeptTitel.mockReturnValue(() => 'Soup');
  useRezeptInhalt.mockReturnValue({ zutaten: ['1 l water'], schritte: ['Boil'] });
  const { result, rerender } = starte();
  expect(result.current).toMatchObject({ titel: 'Soup', titelUebersetzt: true, zutaten: ['1 l water'], schritte: ['Boil'], uebersetzbar: true });
  act(() => result.current.schalteOriginal());
  expect(result.current).toMatchObject({
    titel: 'Suppe', titelUebersetzt: false, zutaten: suppe.ingredients, schritte: suppe.steps, uebersetzbar: true, original: true,
  });
  rerender({ ...suppe, id: 'fond' });
  expect(result.current).toMatchObject({ titel: 'Soup', original: false });
});
