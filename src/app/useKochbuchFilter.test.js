import { act, renderHook } from '@testing-library/react';
import useKochbuchFilter from './useKochbuchFilter';

jest.mock('../utils/customLists', () => ({
  ...jest.requireActual('../utils/customLists'),
  getCustomLists: async () => ({ cuisineGroups: [], cuisineTypes: ['Italienische Küche'], mealCategories: [] }),
}));

const daten = {
  recipes: [
    { id: 'pizza', title: 'Pizza', kulinarik: ['Italienische Küche'], authorId: 'anna' },
    { id: 'sushi', title: 'Sushi', kulinarik: ['Japanische Küche'], authorId: 'anna' },
  ],
  groups: [], privateLists: [], allUsers: [], seasonMatrixEntries: [], nutritionReferenceRows: [],
};
const nav = { currentView: 'recipes', selectedGroup: null };

test('„alle Filter lösen“ nimmt jeden Filter weg, auch abgeschaltete Rezepte und Tutorials', async () => {
  const { result } = renderHook(() => useKochbuchFilter(daten, nav));
  await act(async () => {});
  act(() => {
    const { filterProps, setSearchTerm } = result.current;
    filterProps.onCuisineFilterChange(['Italienische Küche']);
    filterProps.onFavoritesToggle(true);
    filterProps.onSeasonalToggle(true);
    filterProps.onRecipesToggle(false);
    filterProps.onTutorialsToggle(false);
    setSearchTerm('Pizza');
  });
  expect(result.current).toMatchObject({ showFavoritesOnly: true, showSeasonalOnly: true, showRecipes: false, showTutorials: false, searchTerm: 'Pizza' });

  act(() => result.current.setzeZurueck());
  expect(result.current).toMatchObject({ showFavoritesOnly: false, showSeasonalOnly: false, showRecipes: true, showTutorials: true, searchTerm: '' });
  expect(result.current.recipeFilters.selectedCuisines).toEqual([]);
  expect(result.current.kochbuchRezepte.map(({ id }) => id)).toEqual(['pizza', 'sushi']);
});
