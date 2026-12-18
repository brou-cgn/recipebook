import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import RecipeList from './RecipeList';
import { renderWithProviders } from '../test-utils';

// Langer Druck auf eine Kachel der Rezeptübersicht zeigt eine Vorschau des Rezepts,
// wie die Rezeptauswahl in der Menü-Form (RezeptVorschau, useLangerDruck)

jest.mock('../utils/userManagement', () => ({
  canEditRecipes: jest.fn(() => true),
  getUsers: () => Promise.resolve([
    { id: 'user-anna', vorname: 'Anna' },
    { id: 'user-ben', vorname: 'Ben' },
  ]),
}));

jest.mock('../utils/customLists', () => ({
  getCustomLists: () => Promise.resolve({ mealCategories: [] }),
  getButtonIcons: () => Promise.resolve({}),
  getSortSettings: () => Promise.resolve({
    trendingDays: 30,
    trendingMinViews: 5,
    newRecipeDays: 30,
    ratingMinVotes: 5,
  }),
  DEFAULT_BUTTON_ICONS: {},
  getEffectiveIcon: (icons, key) => icons[key] ?? '',
  getDarkModePreference: () => false,
  DEFAULT_TRENDING_DAYS: 30,
  DEFAULT_TRENDING_MIN_VIEWS: 5,
  DEFAULT_NEW_RECIPE_DAYS: 30,
  DEFAULT_RATING_MIN_VOTES: 5,
}));

jest.mock('../utils/userFavorites', () => ({
  getUserFavorites: () => Promise.resolve([]),
}));

jest.mock('../utils/recipeCallsFirestore', () => ({
  getRecentRecipeCalls: () => Promise.resolve([]),
  getRecentRecipeViewCounts: () => Promise.resolve(new Map()),
}));

const feldsalat = {
  id: 'feldsalat',
  title: 'Winterlicher Feldsalat',
  authorId: 'user-anna',
  portionen: 4,
  kochdauer: 20,
  image: 'https://example.com/feldsalat.jpg',
  ingredients: ['200 g Feldsalat', '1 Birne'],
  steps: ['Waschen'],
};
const feldsalatV1 = {
  id: 'feldsalat-v1',
  title: 'Winterlicher Feldsalat',
  authorId: 'user-anna',
  parentRecipeId: 'feldsalat',
  createdAt: '2026-11-01T10:00:00Z',
  ingredients: ['150 g Feldsalat'],
  steps: ['Waschen'],
};
const feldsalatV2 = {
  id: 'feldsalat-v2',
  title: 'Winterlicher Feldsalat',
  authorId: 'user-ben',
  parentRecipeId: 'feldsalat',
  createdAt: '2026-12-01T10:00:00Z',
  portionen: 2,
  ingredients: ['150 g Feldsalat', '50 g Walnüsse'],
  steps: ['Waschen'],
};
const gulasch = {
  id: 'gulasch',
  title: 'Gulasch',
  authorId: 'user-anna',
  ingredients: ['1 kg Rindfleisch'],
  steps: ['Schmoren'],
};

function liste({ recipes = [feldsalat, gulasch], alleRezepte, currentUser = { id: 'user-anna' } } = {}) {
  const onSelectRecipe = jest.fn();
  renderWithProviders(
    <RecipeList
      recipes={recipes}
      alleRezepte={alleRezepte}
      onSelectRecipe={onSelectRecipe}
      onAddRecipe={() => {}}
      categoryFilter=""
      currentUser={currentUser}
      searchTerm=""
    />,
  );
  return { onSelectRecipe };
}

const karte = (titel) => screen.getByRole('heading', { name: titel, level: 3 }).closest('.recipe-card');

function langerDruck(element) {
  fireEvent.touchStart(element, { touches: [{ clientX: 40, clientY: 40 }] });
  act(() => { jest.advanceTimersByTime(500); });
  fireEvent.touchEnd(element);
  // Der Klick, den der Browser nach dem Loslassen noch schicken kann
  fireEvent.click(element);
}

describe('RecipeList – Vorschau per langem Druck auf eine Kachel', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  test('ein normaler Tipp öffnet das Rezept weiter direkt', () => {
    const { onSelectRecipe } = liste();

    fireEvent.click(karte('Gulasch'));

    expect(onSelectRecipe).toHaveBeenCalledWith(gulasch);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('langer Druck auf den Titel zeigt die Vorschau, ohne das Rezept zu öffnen; daraus lässt es sich öffnen', async () => {
    const { onSelectRecipe } = liste();
    // Vornamen der Autoren sind geladen
    await waitFor(() => expect(screen.getAllByText('Anna', { selector: '.recipe-author' }).length).toBeGreaterThan(0));
    jest.useFakeTimers();

    langerDruck(screen.getByRole('heading', { name: 'Winterlicher Feldsalat', level: 3 }));

    const dialog = screen.getByRole('dialog', { name: 'Vorschau: Winterlicher Feldsalat' });
    expect(dialog).toHaveTextContent('4 Portionen');
    expect(dialog).toHaveTextContent('20 Min.');
    expect(dialog).toHaveTextContent('200 g Feldsalat');
    expect(dialog).toHaveTextContent('von Anna');
    expect(onSelectRecipe).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('menuitem', { name: 'Rezept öffnen' }));
    act(() => { jest.advanceTimersByTime(300); });

    expect(onSelectRecipe).toHaveBeenCalledTimes(1);
    expect(onSelectRecipe).toHaveBeenCalledWith(feldsalat);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('langer Druck auf das Bild der Kachel zeigt die Vorschau ebenso', () => {
    jest.useFakeTimers();
    const { onSelectRecipe } = liste();
    const bild = karte('Winterlicher Feldsalat').querySelector('.ric-slide');
    expect(bild).not.toBeNull();

    langerDruck(bild);

    expect(screen.getByRole('dialog', { name: 'Vorschau: Winterlicher Feldsalat' })).toBeInTheDocument();
    expect(onSelectRecipe).not.toHaveBeenCalled();
  });

  test('Scrollen der Übersicht bricht den langen Druck ab', () => {
    jest.useFakeTimers();
    liste();
    const element = karte('Gulasch');

    fireEvent.touchStart(element, { touches: [{ clientX: 40, clientY: 40 }] });
    fireEvent.touchMove(element, { touches: [{ clientX: 40, clientY: 90 }] });
    act(() => { jest.advanceTimersByTime(600); });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('Rechtsklick öffnet die Vorschau am Desktop', () => {
    liste();

    fireEvent.contextMenu(karte('Gulasch'));

    expect(screen.getByRole('dialog', { name: 'Vorschau: Gulasch' })).toHaveTextContent('1 kg Rindfleisch');
  });

  test('zeigt die Version der Kachel mit der Nummer aus allen Rezepten, auch wenn ein Filter Versionen ausblendet', async () => {
    // Version 1 ist herausgefiltert; die eigene Version 2 steht oben im Stapel
    liste({
      recipes: [feldsalat, feldsalatV2],
      alleRezepte: [feldsalat, feldsalatV1, feldsalatV2],
      currentUser: { id: 'user-ben' },
    });
    await waitFor(() => expect(screen.getByText('Ben', { selector: '.recipe-author' })).toBeInTheDocument());

    fireEvent.contextMenu(karte('Winterlicher Feldsalat'));

    const dialog = screen.getByRole('dialog', { name: 'Vorschau: Winterlicher Feldsalat' });
    expect(dialog).toHaveTextContent('Version 2 · von Ben');
    expect(dialog).toHaveTextContent('50 g Walnüsse');
  });
});
