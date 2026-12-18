import { act, fireEvent, screen } from '@testing-library/react';
import RecipeList, { BUCHSTABENLEISTE_AB } from './RecipeList';
import { AUSBLENDEN_NACH_MS } from './Buchstabenleiste';
import { renderWithProviders } from '../test-utils';

// Buchstabenleiste in der alphabetischen Rezeptübersicht (Rückmeldung 18.12.2026)

jest.mock('../utils/userManagement', () => ({
  canEditRecipes: jest.fn(() => true),
  getUsers: () => Promise.resolve([]),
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

const TITEL = [
  'Zwiebelkuchen', 'Apfelkuchen', 'Aglio e Olio', 'Brot', 'Couscous', 'Dal', 'Eintopf',
  'Flammkuchen', 'Gulasch', 'Hummus', 'Kaiserschmarrn', 'Linsensuppe', '7-Kräuter-Soße',
];

const rezepte = (titel) => titel.map((title, i) => ({
  id: `r${i}`,
  title,
  ingredients: ['Zutat'],
  steps: ['Schritt'],
  authorId: 'user-1',
}));

function touchGeraet(passt) {
  window.matchMedia = jest.fn((query) => ({
    matches: passt,
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  }));
}

function liste(recipes = rezepte(TITEL)) {
  return renderWithProviders(
    <RecipeList
      recipes={recipes}
      onSelectRecipe={() => {}}
      onAddRecipe={() => {}}
      categoryFilter=""
      currentUser={{ id: 'user-1' }}
      searchTerm=""
    />,
  );
}

const leiste = () => screen.queryByRole('navigation', { name: 'Rezepte nach Anfangsbuchstabe' });
const karteMitAnker = (buchstabe) => document.querySelector(`[data-buchstabenanker="${buchstabe}"]`);
const eingeblendet = () => leiste().classList.contains('buchstabenleiste--sichtbar');

// Wisch auf der Seite: Finger auf, mehr als 10 px bewegt, die Seite scrollt
function mitFingerScrollen() {
  fireEvent.touchStart(window, { touches: [{ clientX: 200, clientY: 500 }] });
  fireEvent.touchMove(window, { touches: [{ clientX: 200, clientY: 440 }] });
  fireEvent.scroll(window);
}

describe('RecipeList – Buchstabenleiste', () => {
  const originalMatchMedia = window.matchMedia;
  let scrollTo;

  beforeEach(() => {
    sessionStorage.clear();
    touchGeraet(true);
    scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

  afterEach(() => {
    scrollTo.mockRestore();
    window.matchMedia = originalMatchMedia;
  });

  test('zeigt A bis Z, „#“ oben, wenn ein Titel mit Zahl beginnt', async () => {
    liste();
    await screen.findByText('Aglio e Olio');
    const knoepfe = Array.from(leiste().querySelectorAll('button')).map((knopf) => knopf.textContent);
    expect(knoepfe[0]).toBe('#');
    expect(knoepfe.slice(1).join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
    expect(screen.getByRole('button', { name: 'Zu Titeln mit Zahl oder Zeichen springen' })).toBeInTheDocument();
  });

  test('die erste Karte je Buchstabe ist Sprungziel, nach der Sortierung', async () => {
    liste();
    await screen.findByText('Aglio e Olio');
    expect(karteMitAnker('A')).toHaveTextContent('Aglio e Olio');
    expect(karteMitAnker('#')).toHaveTextContent('7-Kräuter-Soße');
    expect(karteMitAnker('Z')).toHaveTextContent('Zwiebelkuchen');
    expect(document.querySelectorAll('[data-buchstabenanker]')).toHaveLength(12);
  });

  test('ein Buchstabe ohne Rezepte springt zum nächsten mit Rezepten, unter die Kopfzeile', async () => {
    liste();
    await screen.findByText('Aglio e Olio');
    karteMitAnker('Z').getBoundingClientRect = () => ({ top: 900, bottom: 1200, height: 300 });
    fireEvent.click(screen.getByRole('button', { name: 'Zu M springen' }));
    // 900 abzüglich 8 px Abstand; ohne Kopfzeile im Test liegt die Kante bei 0
    expect(scrollTo).toHaveBeenCalledWith(0, 892);
  });

  test('mit dem Finger über die Leiste: springt und zeigt den Buchstaben in der Blase', async () => {
    liste();
    await screen.findByText('Aglio e Olio');
    const nav = leiste();
    // 27 Zeilen zu 14 px ab y = 100: die Mitte der Zeile „B“ (Index 2) liegt bei 100 + 2 * 14 + 7
    nav.getBoundingClientRect = () => ({ top: 100, bottom: 100 + 27 * 14, height: 27 * 14 });
    karteMitAnker('B').getBoundingClientRect = () => ({ top: 500 });
    karteMitAnker('C').getBoundingClientRect = () => ({ top: 700 });
    mitFingerScrollen();
    fireEvent.touchEnd(window, { touches: [] });

    fireEvent.touchStart(nav, { touches: [{ clientX: 380, clientY: 135 }] });
    expect(scrollTo).toHaveBeenLastCalledWith(0, 492);
    expect(document.querySelector('.buchstabenleiste__blase')).toHaveTextContent('B');

    fireEvent.touchMove(nav, { touches: [{ clientX: 380, clientY: 149 }] });
    expect(scrollTo).toHaveBeenLastCalledWith(0, 692);
    expect(document.querySelector('.buchstabenleiste__blase')).toHaveTextContent('C');

    // Beim Loslassen noch einmal zum Ziel: Schwung eines vorigen Wischs hätte die Seite sonst verschoben
    karteMitAnker('C').getBoundingClientRect = () => ({ top: 20 });
    fireEvent.touchEnd(nav, { touches: [] });
    expect(scrollTo).toHaveBeenLastCalledWith(0, 12);
    expect(document.querySelector('.buchstabenleiste__blase')).toBeNull();
  });

  describe('erscheint nur beim Scrollen mit dem Finger, wie ein Scrollbalken', () => {
    afterEach(() => {
      jest.useRealTimers();
    });

    test('in Ruhe ausgeblendet, beim Wischen eingeblendet', async () => {
      liste();
      await screen.findByText('Aglio e Olio');
      expect(eingeblendet()).toBe(false);
      mitFingerScrollen();
      expect(eingeblendet()).toBe(true);
    });

    test('scrollt die App selbst (Zurück aus einem Rezept), bleibt sie aus', async () => {
      liste();
      await screen.findByText('Aglio e Olio');
      fireEvent.scroll(window);
      expect(eingeblendet()).toBe(false);
      // Ein Tipp ohne Bewegung ist kein Scrollen
      fireEvent.touchStart(window, { touches: [{ clientX: 200, clientY: 500 }] });
      fireEvent.touchEnd(window, { touches: [] });
      fireEvent.scroll(window);
      expect(eingeblendet()).toBe(false);
    });

    test('blendet nach dem letzten Scrollen wieder aus, der Schwung zählt mit', async () => {
      liste();
      await screen.findByText('Aglio e Olio');
      jest.useFakeTimers();
      mitFingerScrollen();
      fireEvent.touchEnd(window, { touches: [] });
      // Schwung nach dem Loslassen: weitere Scroll-Ereignisse halten sie
      act(() => { jest.advanceTimersByTime(100); });
      fireEvent.scroll(window);
      act(() => { jest.advanceTimersByTime(AUSBLENDEN_NACH_MS - 1); });
      expect(eingeblendet()).toBe(true);
      act(() => { jest.advanceTimersByTime(1); });
      expect(eingeblendet()).toBe(false);
    });

    test('bleibt, solange der Finger auf der Leiste liegt, und blendet danach aus', async () => {
      liste();
      await screen.findByText('Aglio e Olio');
      jest.useFakeTimers();
      const nav = leiste();
      nav.getBoundingClientRect = () => ({ top: 100, bottom: 100 + 27 * 14, height: 27 * 14 });
      mitFingerScrollen();
      fireEvent.touchEnd(window, { touches: [] });
      fireEvent.touchStart(nav, { touches: [{ clientX: 380, clientY: 135 }] });
      act(() => { jest.advanceTimersByTime(AUSBLENDEN_NACH_MS * 3); });
      expect(eingeblendet()).toBe(true);
      fireEvent.touchEnd(nav, { touches: [] });
      act(() => { jest.advanceTimersByTime(AUSBLENDEN_NACH_MS); });
      expect(eingeblendet()).toBe(false);
    });
  });

  test('der Scrollbalken tritt zurück, solange die Leiste da ist', async () => {
    const { unmount } = liste();
    await screen.findByText('Aglio e Olio');
    expect(document.documentElement).toHaveAttribute('data-buchstabenleiste');
    unmount();
    expect(document.documentElement).not.toHaveAttribute('data-buchstabenleiste');
  });

  test('nicht bei anderer Sortierung', async () => {
    sessionStorage.setItem('recipebook_active_sort', 'rating');
    liste();
    await act(async () => {});
    expect(leiste()).toBeNull();
    expect(document.querySelector('[data-buchstabenanker]')).toBeNull();
  });

  test(`nicht bei weniger als ${BUCHSTABENLEISTE_AB} Rezepten`, async () => {
    liste(rezepte(TITEL.slice(0, BUCHSTABENLEISTE_AB - 1)));
    await screen.findByText('Aglio e Olio');
    expect(leiste()).toBeNull();
  });

  test('nicht auf Geräten mit Maus', async () => {
    touchGeraet(false);
    liste();
    await screen.findByText('Aglio e Olio');
    expect(leiste()).toBeNull();
  });
});
