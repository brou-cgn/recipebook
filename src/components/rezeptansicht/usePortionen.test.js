import { act, renderHook } from '@testing-library/react';
import usePortionen from './usePortionen';

const einheiten = [
  { id: 'portion', singular: 'Portion', plural: 'Portionen' },
  { id: 'ml', singular: 'ml', plural: 'ml' },
];
const waehlePortionen = jest.fn();
const onPortionCountChange = jest.fn();

const starte = ({ recipe, faktor = 1, menu = null } = {}) => renderHook(() => usePortionen({
  stand: { recipe: { id: 'suppe', portionen: 4, ...recipe }, faktor, waehlePortionen }, menu, onPortionCountChange, einheiten,
})).result.current;

test.each([
  [{}, 1, 4, '4 Portionen'],
  [{ portionen: undefined }, 1, 4, '4 Portionen'],
  [{ portionen: 3 }, 1 / 3, 1, '1 Portion'],
  [{ portionen: 10 }, 1 / 3, 3.333333, '3 1/3 Portionen'],
  [{ portionen: 1 }, 2 / 3, 0.666667, '2/3 Portion'],
  [{ portionen: 500, portionUnitId: 'ml' }, 0.3375, 168.75, '169 ml'],
])('%j mal %d: %d, da steht „%s“', (recipe, faktor, anzahl, text) => {
  expect(starte({ recipe, faktor })).toMatchObject({ anzahl, text });
});

test('rechnet Zutaten um und zeigt sie als Bruch', () => {
  expect(starte({ faktor: 0.5 }).rechneUm('1 Zwiebel')).toBe('1/2 Zwiebel');
});

const tippe = (richtung, props) => {
  const { aendere } = starte(props);
  act(() => aendere(richtung, 1));
};

test('Plus und Minus führen auf ganze Portionen, unter eine geht es nicht', () => {
  tippe(1, { faktor: 5 / 6 }); // 3 1/3
  expect(waehlePortionen).toHaveBeenLastCalledWith(4);
  tippe(-1, { faktor: 0.25 });
  expect(waehlePortionen).toHaveBeenLastCalledWith(1);
});

test('ins offene Menü schreiben nur seine Rezepte', () => {
  const menu = { sections: [{ recipeIds: ['suppe'] }] };
  tippe(1, { menu });
  expect(onPortionCountChange).toHaveBeenCalledWith('suppe', 5);
  tippe(1, { menu, recipe: { id: 'dazu' } });
  expect(onPortionCountChange).toHaveBeenCalledTimes(1);
});
