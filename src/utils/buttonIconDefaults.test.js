import { buildCuisineIconsMap, DEFAULT_BUTTON_ICONS, getEffectiveCuisineIcon, getEffectiveIcon } from './buttonIconDefaults';
import { defaultIcon } from './defaultButtonIcons';

describe('DEFAULT_BUTTON_ICONS', () => {
  test('jedes Icon hat eine Fassung für den Dunkelmodus', () => {
    const helle = Object.keys(DEFAULT_BUTTON_ICONS).filter((key) => !key.endsWith('Dark'));
    expect(helle.length).toBeGreaterThan(80);
    expect(helle.filter((key) => !(`${key}Dark` in DEFAULT_BUTTON_ICONS))).toEqual([]);
  });

  test('das Speichern-Icon bringt beide Fassungen mit, die untere Navigation keine eigene', () => {
    expect(DEFAULT_BUTTON_ICONS.saveRecipe).toBe(defaultIcon('save'));
    expect(DEFAULT_BUTTON_ICONS.saveRecipeDark).toBe(defaultIcon('save', true));
    ['Home', 'Recipes', 'Menus', 'Atelier', 'Chef'].forEach((bereich) => {
      expect(DEFAULT_BUTTON_ICONS[`bottomNav${bereich}`]).toBe('');
      expect(DEFAULT_BUTTON_ICONS[`bottomNav${bereich}Active`]).toBe('');
    });
  });
});

test('getEffectiveIcon: im Dunkelmodus dessen Fassung, ohne sie das helle Icon', () => {
  expect(getEffectiveIcon({ saveRecipe: 'hell', saveRecipeDark: 'dunkel' }, 'saveRecipe', true)).toBe('dunkel');
  expect(getEffectiveIcon({ saveRecipe: 'hell', saveRecipeDark: '' }, 'saveRecipe', true)).toBe('hell');
  expect(getEffectiveIcon({ saveRecipe: 'hell', saveRecipeDark: 'dunkel' }, 'saveRecipe', false)).toBe('hell');
});

test('Icons der Küchentypen: nur für Typen der Liste, dunkel mit Rückfall auf hell', () => {
  const icons = buildCuisineIconsMap(['Vegan', 'Süd/West', 'Thai'], {
    'cuisineType__Vegan': 'v', 'cuisineType__VeganDark': 'vd', 'cuisineType__Süd_West': 'sw', 'cuisineType__Alt': 'x', cookingMode: 'k',
  });
  expect(icons).toEqual({ Vegan: 'v', VeganDark: 'vd', 'Süd/West': 'sw' });
  expect(getEffectiveCuisineIcon(icons, 'Vegan', true)).toBe('vd');
  expect(getEffectiveCuisineIcon(icons, 'Süd/West', true)).toBe('sw');
  expect(getEffectiveCuisineIcon(icons, 'Thai', false)).toBe('');
});
