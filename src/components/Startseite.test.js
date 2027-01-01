import React from 'react';
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react';
import Startseite from './Startseite';
import { SpracheProvider } from '../contexts/SpracheContext';

const mockNutritionReferenceState = {
  rows: [{ ingredientID: 'ing-spargel', seasonRelevant: true, seasonalFamily: 'Spargel' }],
  loading: false,
};

jest.mock('../contexts/NutritionReferenceContext', () => ({
  useNutritionReference: () => mockNutritionReferenceState,
}));

jest.mock('../utils/recipeCallsFirestore', () => ({
  getRecentRecipeViewCounts: jest.fn(),
}));

jest.mock('../utils/recipeCookDates', () => ({
  getCookDatesForRecipes: jest.fn(() => Promise.resolve([])),
  getAllCookDatesForUser: jest.fn(() => Promise.resolve(new Map())),
}));

jest.mock('../utils/userFavorites', () => ({
  getUserFavorites: jest.fn(() => Promise.resolve([])),
  getCachedUserFavorites: jest.fn(() => null),
}));

jest.mock('../utils/customLists', () => ({
  getDarkModePreference: jest.fn(() => false),
  DEFAULT_BUTTON_ICONS: { kuecheFab: '+', kuecheFabDark: '' },
  DEFAULT_STARTSEITEN_KANDIDATEN_LEERTEXT: 'Keine gemeinsamen Kandidaten vorhanden.',
  DEFAULT_ALLTAGSKLASSIKER_LEERTEXT: 'Keine Alltagsklassiker vorhanden.',
  DEFAULT_MAX_KANDIDATEN_SCHWELLE: 5,
  getButtonIcons: jest.fn(() => Promise.resolve({ kuecheFab: '+', kuecheFabDark: '' })),
  getEffectiveIcon: jest.fn((icons, key) => icons[key] ?? ''),
  getGroupStatusThresholds: jest.fn(() => Promise.resolve({})),
  getMaxKandidatenSchwelle: jest.fn(() => Promise.resolve(5)),
  getStartseitenKandidatenLeertext: jest.fn(() => Promise.resolve('Keine gemeinsamen Kandidaten vorhanden.')),
  getAlltagsklassikerLeertext: jest.fn(() => Promise.resolve('Keine Alltagsklassiker vorhanden.')),
}));

jest.mock('../utils/recipeSwipeFlags', () => ({
  getAllMembersSwipeFlagDocsForList: jest.fn(() => Promise.resolve({})),
}));

jest.mock('../utils/imageUtils', () => ({
  ...jest.requireActual('../utils/imageUtils'),
  isBase64Image: jest.fn(() => false),
}));

jest.mock('../utils/seasonMatrix', () => ({
  subscribeToSeasonMatrix: jest.fn((callback) => {
    callback([]);
    return jest.fn();
  }),
}));

jest.mock('../utils/cuisineProposalsFirestore', () => ({
  getCuisineProposals: jest.fn(() => Promise.resolve([])),
}));

jest.mock('./TrendingCard', () => ({ recipe, onSelectRecipe, difficultyIcon, timeIcon }) => (
  <div data-testid="trending-card" onClick={() => onSelectRecipe?.(recipe)}>{recipe.title}</div>
));

// Saisonmatrix und eigene Kochdaten lädt die App einmal je Anmeldung und reicht sie durch (Tech-Check P32)
const SPARGEL_MAI_BIS_JUNI = [{
  id: 'spargel',
  name: 'Spargel',
  mainSeasonMonths: [4, 5, 6],
  secondarySeasonMonths: [],
  seasonScore: 100,
  isActive: true,
}];
const R1_VOR_DREI_TAGEN = new Map([['r1', new Date('2026-05-12T12:00:00.000Z').getTime()]]);

const mockRecipes = [
  { id: 'r1', title: 'Rezept 1' },
  { id: 'r2', title: 'Rezept 2' },
  { id: 'r3', title: 'Rezept 3' },
];

beforeEach(() => {
  // Jeder Test beginnt wie nach dem Laden der App: nichts aus einem früheren Besuch gemerkt (Tech-Check P33)
  require('../hooks/useSitzungsWert').sitzungVergessen();
  const { getRecentRecipeViewCounts } = require('../utils/recipeCallsFirestore');
  getRecentRecipeViewCounts.mockResolvedValue(new Map());
  const { getUserFavorites } = require('../utils/userFavorites');
  getUserFavorites.mockResolvedValue([]);
  const { getAllMembersSwipeFlagDocsForList } = require('../utils/recipeSwipeFlags');
  getAllMembersSwipeFlagDocsForList.mockResolvedValue({});
  const { getGroupStatusThresholds, getMaxKandidatenSchwelle, getStartseitenKandidatenLeertext, getAlltagsklassikerLeertext } = require('../utils/customLists');
  getGroupStatusThresholds.mockResolvedValue({});
  getMaxKandidatenSchwelle.mockResolvedValue(5);
  getStartseitenKandidatenLeertext.mockResolvedValue('Keine gemeinsamen Kandidaten vorhanden.');
  getAlltagsklassikerLeertext.mockResolvedValue('Keine Alltagsklassiker vorhanden.');
  const { subscribeToSeasonMatrix } = require('../utils/seasonMatrix');
  subscribeToSeasonMatrix.mockImplementation((callback) => {
    callback([]);
    return jest.fn();
  });
  const { getCuisineProposals } = require('../utils/cuisineProposalsFirestore');
  getCuisineProposals.mockResolvedValue([]);
  mockNutritionReferenceState.rows = [{ ingredientID: 'ing-spargel', seasonRelevant: true, seasonalFamily: 'Spargel' }];
});

describe('Startseite', () => {
  test('renders without crashing', () => {
    const { container } = render(<Startseite currentUser={{ id: 'u1' }} />);
    expect(container.querySelector('.startseite-container')).toBeInTheDocument();
  });

  test('renders without a currentUser', () => {
    const { container } = render(<Startseite />);
    expect(container.querySelector('.startseite-container')).toBeInTheDocument();
  });

  test('shows "Im Trend" section title', () => {
    render(<Startseite currentUser={{ id: 'u1' }} recipes={mockRecipes} />);
    expect(screen.getByText('Im Trend')).toBeInTheDocument();
  });

  test('shows "Meine Alltagsklassiker" section title', () => {
    render(<Startseite currentUser={{ id: 'u1' }} recipes={mockRecipes} />);
    expect(screen.getByText('Meine Alltagsklassiker')).toBeInTheDocument();
  });

  test('shows loading state initially', () => {
    const { getRecentRecipeViewCounts } = require('../utils/recipeCallsFirestore');
    getRecentRecipeViewCounts.mockReturnValue(new Promise(() => {}));
    render(<Startseite currentUser={{ id: 'u1' }} recipes={mockRecipes} />);
    expect(screen.getAllByText('Laden…').length).toBeGreaterThan(0);
  });

  test('shows empty state when no trending recipes', async () => {
    const { getRecentRecipeViewCounts } = require('../utils/recipeCallsFirestore');
    getRecentRecipeViewCounts.mockResolvedValue(new Map());
    render(<Startseite currentUser={{ id: 'u1' }} recipes={mockRecipes} />);
    expect(await screen.findByText('Keine Trendrezepte vorhanden.')).toBeInTheDocument();
  });

  test('shows top recipes in carousel sorted by call count', async () => {
    const { getRecentRecipeViewCounts } = require('../utils/recipeCallsFirestore');
    getRecentRecipeViewCounts.mockResolvedValue(new Map([['r1', 1], ['r2', 2]]));
    const { container } = render(<Startseite currentUser={{ id: 'u1' }} recipes={mockRecipes} />);
    const karten = () => within(within(container).getByText('Im Trend').closest('.startseite-trending-section')).queryAllByTestId('trending-card');
    await waitFor(() => expect(karten()).toHaveLength(2));
    expect(karten()[0]).toHaveTextContent('Rezept 2');
    expect(karten()[1]).toHaveTextContent('Rezept 1');
  });

  test('limits trending carousel to top 10 recipes', async () => {
    const { getRecentRecipeViewCounts } = require('../utils/recipeCallsFirestore');
    const manyRecipes = Array.from({ length: 11 }, (_, i) => ({ id: `r${i}`, title: `Rezept ${i}` }));
    getRecentRecipeViewCounts.mockResolvedValue(new Map(manyRecipes.map(({ id }) => [id, 1])));
    const { container } = render(<Startseite currentUser={{ id: 'u1' }} recipes={manyRecipes} />);
    // Im Trend, Neue Rezepte and Relevante Rezepte cap at 10 each → 30 items total
    // (Im Trend lädt nach den übrigen; Neue Rezepte steht sofort da)
    await waitFor(() => expect(container.querySelectorAll('.startseite-carousel-item')).toHaveLength(30));
  });

  test('renders "mehr" buttons for all six carousels', async () => {
    const { getRecentRecipeViewCounts } = require('../utils/recipeCallsFirestore');
    getRecentRecipeViewCounts.mockResolvedValue(new Map());
    render(<Startseite currentUser={{ id: 'u1' }} recipes={mockRecipes} />);
    await screen.findByText('Keine Trendrezepte vorhanden.');
    await screen.findByText('Keine gemeinsamen Kandidaten vorhanden.');
    const mehrButtons = screen.getAllByRole('button', { name: /mehr/i });
    expect(mehrButtons.length).toBe(6);
  });

  test('shows "Meine Alltagsklassiker" directly below "Meine Kochideen"', async () => {
    const { getRecentRecipeViewCounts } = require('../utils/recipeCallsFirestore');
    getRecentRecipeViewCounts.mockResolvedValue(new Map());
    const { container } = render(<Startseite currentUser={{ id: 'u1' }} recipes={mockRecipes} />);
    await screen.findByText('Keine gemeinsamen Kandidaten vorhanden.');
    const sectionTitles = Array.from(container.querySelectorAll('.startseite-section-title')).map((title) => title.textContent);
    expect(sectionTitles.indexOf('Meine Alltagsklassiker')).toBe(sectionTitles.indexOf('Meine Kochideen') + 1);
  });

  test('"mehr" button of "Im Trend" calls onViewChange with trendingRecipes', async () => {
    const { getRecentRecipeViewCounts } = require('../utils/recipeCallsFirestore');
    getRecentRecipeViewCounts.mockResolvedValue(new Map());
    const onViewChange = jest.fn();
    const { container } = render(<Startseite currentUser={{ id: 'u1' }} recipes={mockRecipes} onViewChange={onViewChange} />);
    await screen.findByText('Keine Trendrezepte vorhanden.');
    const trendSection = Array.from(container.querySelectorAll('.startseite-trending-section')).find(
      (section) => section.querySelector('.startseite-section-title')?.textContent === 'Im Trend'
    );
    fireEvent.click(trendSection.querySelector('.startseite-mehr-btn'));
    expect(onViewChange).toHaveBeenCalledWith('trendingRecipes');
  });

  test('"mehr" button of "Im Trend" sets sessionStorage sort to trending', async () => {
    const { getRecentRecipeViewCounts } = require('../utils/recipeCallsFirestore');
    getRecentRecipeViewCounts.mockResolvedValue(new Map());
    const onViewChange = jest.fn();
    const { container } = render(<Startseite currentUser={{ id: 'u1' }} recipes={mockRecipes} onViewChange={onViewChange} />);
    await screen.findByText('Keine Trendrezepte vorhanden.');
    const trendSection = Array.from(container.querySelectorAll('.startseite-trending-section')).find(
      (section) => section.querySelector('.startseite-section-title')?.textContent === 'Im Trend'
    );
    fireEvent.click(trendSection.querySelector('.startseite-mehr-btn'));
    expect(sessionStorage.getItem('recipebook_active_sort')).toBe('trending');
  });

  test('clicking a trending card calls onSelectRecipe with the recipe', async () => {
    const { getRecentRecipeViewCounts } = require('../utils/recipeCallsFirestore');
    getRecentRecipeViewCounts.mockResolvedValue(new Map([['r1', 1]]));
    const onSelectRecipe = jest.fn();
    const { container } = render(
      <Startseite
        currentUser={{ id: 'u1' }}
        recipes={mockRecipes}
        onSelectRecipe={onSelectRecipe}
      />
    );
    const trendSection = () => Array.from(container.querySelectorAll('.startseite-trending-section')).find(
      (section) => section.querySelector('.startseite-section-title')?.textContent === 'Im Trend'
    );
    // „Rezept 1“ steht auch in Neue Rezepte; auf die Karte in Im Trend warten
    await waitFor(() => expect(trendSection().querySelector('[data-testid="trending-card"]')).toBeTruthy());
    fireEvent.click(trendSection().querySelector('[data-testid="trending-card"]'));
    expect(onSelectRecipe).toHaveBeenCalledWith(mockRecipes[0]);
  });

  // ─── Neue Rezepte carousel ─────────────────────────────────────────────────

  test('shows "Neue Rezepte" section title', () => {
    render(<Startseite currentUser={{ id: 'u1' }} recipes={mockRecipes} />);
    expect(screen.getByText('Neue Rezepte')).toBeInTheDocument();
  });

  test('shows "Saisonale Rezepte" directly below "Im Trend"', async () => {
    const { container } = render(<Startseite currentUser={{ id: 'u1' }} recipes={mockRecipes} />);
    await screen.findByText('Keine Trendrezepte vorhanden.');
    const sectionTitles = Array.from(container.querySelectorAll('.startseite-section-title')).map((title) => title.textContent);
    expect(sectionTitles.indexOf('Saisonale Rezepte')).toBe(sectionTitles.indexOf('Im Trend') + 1);
  });

  test('shows up to 10 recipes with Hauptsaison ingredients in seasonal carousel', async () => {
    const { getRecentRecipeViewCounts } = require('../utils/recipeCallsFirestore');
    getRecentRecipeViewCounts.mockResolvedValue(new Map());
    const currentMonth = new Date().getMonth() + 1;
    const seasonMatrixEntries = [{
      id: 'spargel',
      name: 'Spargel',
      mainSeasonMonths: [currentMonth],
      secondarySeasonMonths: [],
      seasonScore: 100,
      isActive: true,
    }];
    const recipes = [
      ...Array.from({ length: 11 }, (_, i) => ({
        id: `seasonal-${i}`,
        title: `Saisonal ${i}`,
        ingredients: [{ type: 'ingredient', text: '500g Spargel', ingredientID: 'ing-spargel' }],
      })),
      { id: 'regular', title: 'Nicht saisonal', ingredients: [{ type: 'ingredient', text: '500g Nudeln' }] },
    ];

    const { container } = render(<Startseite currentUser={{ id: 'u1' }} recipes={recipes} seasonMatrixEntries={seasonMatrixEntries} />);
    await screen.findByText('Keine Trendrezepte vorhanden.');

    const seasonalSection = Array.from(container.querySelectorAll('.startseite-trending-section')).find(
      (section) => section.querySelector('.startseite-section-title')?.textContent === 'Saisonale Rezepte'
    );
    const seasonalCards = Array.from(seasonalSection.querySelectorAll('[data-testid="trending-card"]')).map((card) => card.textContent);

    expect(seasonalCards).toHaveLength(10);
    expect(seasonalCards).toEqual(Array.from({ length: 10 }, (_, i) => `Saisonal ${i}`));
  });

  test('"mehr" button of "Saisonale Rezepte" opens the seasonal recipe overview', async () => {
    const { getRecentRecipeViewCounts } = require('../utils/recipeCallsFirestore');
    getRecentRecipeViewCounts.mockResolvedValue(new Map());
    const onOpenSeasonalRecipes = jest.fn();
    const { container } = render(
      <Startseite
        currentUser={{ id: 'u1' }}
        recipes={mockRecipes}
        onOpenSeasonalRecipes={onOpenSeasonalRecipes}
      />
    );
    await screen.findByText('Keine Trendrezepte vorhanden.');

    const seasonalSection = Array.from(container.querySelectorAll('.startseite-trending-section')).find(
      (section) => section.querySelector('.startseite-section-title')?.textContent === 'Saisonale Rezepte'
    );
    fireEvent.click(seasonalSection.querySelector('.startseite-mehr-btn'));

    expect(onOpenSeasonalRecipes).toHaveBeenCalledTimes(1);
  });

  test('shows empty state for Neue Rezepte when no recipes provided', async () => {
    const { getRecentRecipeViewCounts } = require('../utils/recipeCallsFirestore');
    getRecentRecipeViewCounts.mockResolvedValue(new Map());
    render(<Startseite currentUser={{ id: 'u1' }} recipes={[]} />);
    // Both "Neue Rezepte" and "Relevante Rezepte" show the same empty text
    expect(await screen.findAllByText('Keine Rezepte vorhanden.')).toHaveLength(2);
  });

  test('shows up to 10 recipes in Neue Rezepte carousel', async () => {
    const { getRecentRecipeViewCounts } = require('../utils/recipeCallsFirestore');
    getRecentRecipeViewCounts.mockResolvedValue(new Map());
    const now = Date.now();
    const manyRecipes = Array.from({ length: 11 }, (_, i) => ({
      id: `r${i}`,
      title: `Rezept ${i}`,
      createdAt: new Date(now - i * 1000).toISOString(),
    }));
    const { container } = render(<Startseite currentUser={{ id: 'u1' }} recipes={manyRecipes} />);
    await screen.findByText('Keine Trendrezepte vorhanden.');
    // "Neue Rezepte" and "Relevante Rezepte" both cap at 10 → 20 items total
    const items = container.querySelectorAll('.startseite-carousel-item');
    expect(items.length).toBe(20);
  });

  test('Neue Rezepte carousel sorts recipes by createdAt descending', async () => {
    const { getRecentRecipeViewCounts } = require('../utils/recipeCallsFirestore');
    getRecentRecipeViewCounts.mockResolvedValue(new Map());
    const recipes = [
      { id: 'r1', title: 'Frisch gekocht', createdAt: '2026-05-10T12:00:00.000Z' },
      { id: 'r2', title: 'Liebling', createdAt: '2026-05-14T12:00:00.000Z' },
      { id: 'r3', title: 'Saisonhit', createdAt: '2026-05-12T12:00:00.000Z' },
    ];

    const { container } = render(<Startseite currentUser={{ id: 'u1' }} recipes={recipes} />);
    await screen.findByText('Keine Trendrezepte vorhanden.');
    const neueRezepteSection = Array.from(container.querySelectorAll('.startseite-trending-section')).find(
      (section) => section.querySelector('.startseite-section-title')?.textContent === 'Neue Rezepte'
    );
    expect(neueRezepteSection).toBeTruthy();
    await waitFor(() => {
      const titles = Array.from(neueRezepteSection.querySelectorAll('[data-testid="trending-card"]')).map((card) => card.textContent);
      expect(titles).toEqual(['Liebling', 'Saisonhit', 'Frisch gekocht']);
    });
  });

  test('Neue Rezepte carousel shows only the 10 most recently created recipes when more exist', async () => {
    const { getRecentRecipeViewCounts } = require('../utils/recipeCallsFirestore');
    getRecentRecipeViewCounts.mockResolvedValue(new Map());
    const now = Date.now();
    const manyRecipes = Array.from({ length: 15 }, (_, i) => ({
      id: `r${i}`,
      title: `Rezept ${i}`,
      createdAt: new Date(now - i * 1000).toISOString(),
    }));
    const { container } = render(<Startseite currentUser={{ id: 'u1' }} recipes={manyRecipes} />);
    await screen.findByText('Keine Trendrezepte vorhanden.');
    const neueRezepteSection = Array.from(container.querySelectorAll('.startseite-trending-section')).find(
      (section) => section.querySelector('.startseite-section-title')?.textContent === 'Neue Rezepte'
    );
    expect(neueRezepteSection).toBeTruthy();
    await waitFor(() => {
      const titles = Array.from(neueRezepteSection.querySelectorAll('[data-testid="trending-card"]')).map((card) => card.textContent);
      // Newest 10 (r0 = most recent .. r9), descending by createdAt
      expect(titles).toEqual(Array.from({ length: 10 }, (_, i) => `Rezept ${i}`));
    });
  });

  test('Neue Rezepte carousel uses deterministic tie-breaker by title', async () => {
    const { getRecentRecipeViewCounts } = require('../utils/recipeCallsFirestore');
    getRecentRecipeViewCounts.mockResolvedValue(new Map());
    const recipes = [
      { id: 'b', title: 'Alpha' },
      { id: 'a', title: 'Alpha' },
      { id: 'c', title: 'Beta' },
    ];

    const { container } = render(<Startseite currentUser={{ id: 'u1' }} recipes={recipes} />);
    await screen.findByText('Keine Trendrezepte vorhanden.');
    const neueRezepteSection = Array.from(container.querySelectorAll('.startseite-trending-section')).find(
      (section) => section.querySelector('.startseite-section-title')?.textContent === 'Neue Rezepte'
    );
    expect(neueRezepteSection).toBeTruthy();
    const titles = Array.from(neueRezepteSection.querySelectorAll('[data-testid="trending-card"]')).map((card) => card.textContent);
    expect(titles).toEqual(['Alpha', 'Alpha', 'Beta']);
  });

  test('"mehr" button of "Neue Rezepte" calls onViewChange with neueRezepte', async () => {
    const { getRecentRecipeViewCounts } = require('../utils/recipeCallsFirestore');
    getRecentRecipeViewCounts.mockResolvedValue(new Map());
    const onViewChange = jest.fn();
    const { container } = render(<Startseite currentUser={{ id: 'u1' }} recipes={mockRecipes} onViewChange={onViewChange} />);
    await screen.findByText('Keine Trendrezepte vorhanden.');
    const neueRezepteSection = Array.from(container.querySelectorAll('.startseite-trending-section')).find(
      (section) => section.querySelector('.startseite-section-title')?.textContent === 'Neue Rezepte'
    );
    fireEvent.click(neueRezepteSection.querySelector('.startseite-mehr-btn'));
    expect(onViewChange).toHaveBeenCalledWith('neueRezepte');
  });

  test('"mehr" button of "Neue Rezepte" sets sessionStorage sort to newest', async () => {
    const { getRecentRecipeViewCounts } = require('../utils/recipeCallsFirestore');
    getRecentRecipeViewCounts.mockResolvedValue(new Map());
    const onViewChange = jest.fn();
    const { container } = render(<Startseite currentUser={{ id: 'u1' }} recipes={mockRecipes} onViewChange={onViewChange} />);
    await screen.findByText('Keine Trendrezepte vorhanden.');
    const neueRezepteSection = Array.from(container.querySelectorAll('.startseite-trending-section')).find(
      (section) => section.querySelector('.startseite-section-title')?.textContent === 'Neue Rezepte'
    );
    fireEvent.click(neueRezepteSection.querySelector('.startseite-mehr-btn'));
    expect(sessionStorage.getItem('recipebook_active_sort')).toBe('newest');
  });

  // ─── Relevante Rezepte carousel ────────────────────────────────────

  test('sorts Relevante Rezepte by calculateRecipeSortIndex score, not createdAt', async () => {
    const { getRecentRecipeViewCounts } = require('../utils/recipeCallsFirestore');
    const { getUserFavorites } = require('../utils/userFavorites');
    try {
      jest.useFakeTimers().setSystemTime(new Date('2026-05-15T12:00:00.000Z'));
      getRecentRecipeViewCounts.mockResolvedValue(new Map());
      const recipes = [
        { id: 'r1', title: 'Frisch gekocht', createdAt: '2026-05-14T12:00:00.000Z', ingredients: [{ type: 'ingredient', text: '500g Spargel', ingredientID: 'ing-spargel' }] },
        { id: 'r2', title: 'Liebling', createdAt: '2026-05-10T12:00:00.000Z', ingredients: [{ type: 'ingredient', text: '200g Nudeln' }] },
        { id: 'r3', title: 'Saisonhit', createdAt: '2026-05-12T12:00:00.000Z', ingredients: [{ type: 'ingredient', text: '500g Spargel', ingredientID: 'ing-spargel' }] },
      ];
      getUserFavorites.mockResolvedValue(['r2']);

      const { container } = render(
        <Startseite currentUser={{ id: 'u1' }} recipes={recipes} seasonMatrixEntries={SPARGEL_MAI_BIS_JUNI} cookDatesMap={R1_VOR_DREI_TAGEN} />
      );
      await screen.findByText('Keine Trendrezepte vorhanden.');
      const relevanteSection = Array.from(container.querySelectorAll('.startseite-trending-section')).find(
        (section) => section.querySelector('.startseite-section-title')?.textContent === 'Relevante Rezepte'
      );
      expect(relevanteSection).toBeTruthy();
      await waitFor(() => {
        const titles = Array.from(relevanteSection.querySelectorAll('[data-testid="trending-card"]')).map((card) => card.textContent);
        // r1 cooked 3 days ago (-50 penalty) drops to the bottom despite being newest;
        // r3 has the Hauptsaison bonus with no cook penalty; r2 has the favorite bonus but no season bonus
        expect(titles).toEqual(['Saisonhit', 'Liebling', 'Frisch gekocht']);
      });
    } finally {
      jest.useRealTimers();
    }
  });

  test('"mehr" button of "Relevante Rezepte" sets sessionStorage sort to index', async () => {
    const { getRecentRecipeViewCounts } = require('../utils/recipeCallsFirestore');
    getRecentRecipeViewCounts.mockResolvedValue(new Map());
    const onViewChange = jest.fn();
    const { container } = render(<Startseite currentUser={{ id: 'u1' }} recipes={mockRecipes} onViewChange={onViewChange} />);
    await screen.findByText('Keine Trendrezepte vorhanden.');
    const relevanteSection = Array.from(container.querySelectorAll('.startseite-trending-section')).find(
      (section) => section.querySelector('.startseite-section-title')?.textContent === 'Relevante Rezepte'
    );
    fireEvent.click(relevanteSection.querySelector('.startseite-mehr-btn'));
    expect(onViewChange).toHaveBeenCalledWith('neueRezepte');
    expect(sessionStorage.getItem('recipebook_active_sort')).toBe('index');
  });

  // ─── Meine Kochideen carousel ──────────────────────────────────────

  test('shows "Meine Kochideen" section title', () => {
    render(<Startseite currentUser={{ id: 'u1' }} recipes={mockRecipes} />);
    expect(screen.getByText('Meine Kochideen')).toBeInTheDocument();
  });

  test('shows configurable empty text when no candidates available', async () => {
    render(<Startseite currentUser={{ id: 'u1' }} recipes={mockRecipes} />);
    expect(await screen.findByText('Keine gemeinsamen Kandidaten vorhanden.')).toBeInTheDocument();
  });

  test('uses custom empty text from settings', async () => {
    const { getStartseitenKandidatenLeertext } = require('../utils/customLists');
    getStartseitenKandidatenLeertext.mockResolvedValue('Noch keine Kandidaten da.');
    render(<Startseite currentUser={{ id: 'u1' }} recipes={mockRecipes} />);
    expect(await screen.findByText('Noch keine Kandidaten da.')).toBeInTheDocument();
  });

  test('"mehr" button of "Meine Kochideen" calls onViewChange with tagesmenu', async () => {
    const { getRecentRecipeViewCounts } = require('../utils/recipeCallsFirestore');
    getRecentRecipeViewCounts.mockResolvedValue(new Map());
    const onViewChange = jest.fn();
    render(<Startseite currentUser={{ id: 'u1' }} recipes={mockRecipes} onViewChange={onViewChange} />);
    await screen.findByText('Keine gemeinsamen Kandidaten vorhanden.');
    const mehrButtons = screen.getAllByRole('button', { name: /mehr/i });
    fireEvent.click(mehrButtons[0]);
    expect(onViewChange).toHaveBeenCalledWith('tagesmenu');
  });

  test('shows empty state when no defaultWebImportList is set', async () => {
    render(<Startseite currentUser={{ id: 'u1' }} recipes={mockRecipes} groups={[]} />);
    expect(await screen.findByText('Keine gemeinsamen Kandidaten vorhanden.')).toBeInTheDocument();
  });

  test('shows candidates from default web import list sorted alphabetically', async () => {
    const { getMaxKandidatenSchwelle, getGroupStatusThresholds } = require('../utils/customLists');
    const { getAllMembersSwipeFlagDocsForList } = require('../utils/recipeSwipeFlags');
    const futureMs = Date.now() + 7 * 24 * 60 * 60 * 1000;
    getMaxKandidatenSchwelle.mockResolvedValue(5);
    getGroupStatusThresholds.mockResolvedValue({});
    // allMembersFlagDocs: .flag stores calculatedFlag, .explicitFlag stores explicit swipe flag
    getAllMembersSwipeFlagDocsForList.mockResolvedValue({
      'u1': {
        'r1': { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
        'r2': { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
        'r3': { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
      },
      'u2': {
        'r1': { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
        'r2': { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
        'r3': { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
      },
    });

    const group = { id: 'g1', type: 'private', ownerId: 'u1', memberIds: ['u2'], recipeIds: ['r1', 'r2', 'r3'] };
    const user = { id: 'u1', defaultWebImportListId: 'g1' };
    const recipes = [
      { id: 'r1', title: 'Zitronenhuhn', groupId: 'g1' },
      { id: 'r2', title: 'Apfelkuchen', groupId: 'g1' },
      { id: 'r3', title: 'Möhrensuppe', groupId: 'g1' },
    ];

    const { container } = render(<Startseite currentUser={user} recipes={recipes} groups={[group]} />);

    // Find the "Meine Kochideen" section and wait for its carousel to finish loading
    // („Apfelkuchen“ steht auch in Neue Rezepte, das sofort da ist)
    const kandidatenSection = () => Array.from(container.querySelectorAll('.startseite-trending-section')).find(
      (s) => s.querySelector('.startseite-section-title')?.textContent === 'Meine Kochideen'
    );
    await waitFor(() => expect(kandidatenSection().querySelectorAll('[data-testid="trending-card"]').length).toBeGreaterThan(0));
    const kandidatenCards = kandidatenSection().querySelectorAll('[data-testid="trending-card"]');
    const titles = Array.from(kandidatenCards).map((c) => c.textContent);
    expect(titles).toEqual(['Apfelkuchen', 'Möhrensuppe', 'Zitronenhuhn']);
  });

  // Leeres Feld in den Einstellungen: keine Grenze (Tech-Check P62). Das Karussell zeigt höchstens sechs, der Rest steht
  // im Kochatelier.
  test.each([[2, 2], [Infinity, 6]])('mit der Grenze %s erscheinen %i von 7 gemeinsamen Kandidaten', async (grenze, erwartet) => {
    const { getMaxKandidatenSchwelle } = require('../utils/customLists');
    const { getAllMembersSwipeFlagDocsForList } = require('../utils/recipeSwipeFlags');
    getMaxKandidatenSchwelle.mockResolvedValue(grenze);
    const recipes = Array.from({ length: 7 }, (_, i) => ({ id: `r${i}`, title: `Rezept ${i}`, groupId: 'g1' }));
    const kandidat = { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: Date.now() + 7 * 24 * 60 * 60 * 1000, isExpired: false };
    getAllMembersSwipeFlagDocsForList.mockResolvedValue({ u1: Object.fromEntries(recipes.map(({ id }) => [id, kandidat])) });
    const group = { id: 'g1', type: 'private', ownerId: 'u1', memberIds: ['u2'], recipeIds: [] };

    const { container } = render(<Startseite currentUser={{ id: 'u1', defaultWebImportListId: 'g1' }} recipes={recipes} groups={[group]} />);

    const karten = () => [...container.querySelectorAll('.startseite-trending-section')]
      .find((abschnitt) => abschnitt.querySelector('.startseite-section-title')?.textContent === 'Meine Kochideen')
      .querySelectorAll('[data-testid="trending-card"]');
    await waitFor(() => expect(karten()).toHaveLength(erwartet));
  });

  test('excludes reset swipes with explicitFlag=null from candidates', async () => {
    const { getMaxKandidatenSchwelle } = require('../utils/customLists');
    const { getAllMembersSwipeFlagDocsForList } = require('../utils/recipeSwipeFlags');
    const futureMs = Date.now() + 7 * 24 * 60 * 60 * 1000;
    getMaxKandidatenSchwelle.mockResolvedValue(5);
    getAllMembersSwipeFlagDocsForList.mockResolvedValue({
      u1: {
        r1: { flag: 'kandidat', explicitFlag: null, expiresAtMillis: futureMs, isExpired: false },
      },
      u2: {
        r1: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
      },
    });

    const group = { id: 'g1', type: 'private', ownerId: 'u1', memberIds: ['u2'], recipeIds: ['r1'] };
    const user = { id: 'u1', defaultWebImportListId: 'g1' };
    const recipes = [{ id: 'r1', title: 'Rezept A', groupId: 'g1' }];
    const { container } = render(<Startseite currentUser={user} recipes={recipes} groups={[group]} />);

    expect(await screen.findByText('Keine gemeinsamen Kandidaten vorhanden.')).toBeInTheDocument();
    const sections = container.querySelectorAll('.startseite-trending-section');
    const kandidatenSection = Array.from(sections).find(
      (s) => s.querySelector('.startseite-section-title')?.textContent === 'Meine Kochideen'
    );
    expect(kandidatenSection).toBeTruthy();
    expect(kandidatenSection.querySelectorAll('[data-testid="trending-card"]')).toHaveLength(0);
  });

  // ─── Inspirationssammlung setup button ─────────────────────────────────────

  test('shows setup button when no defaultWebImportList and onCreateInspirationList is provided', async () => {
    const onCreateInspirationList = jest.fn();
    render(
      <Startseite
        currentUser={{ id: 'u1' }}
        groups={[]}
        onCreateInspirationList={onCreateInspirationList}
      />
    );
    expect(await screen.findByRole('button', { name: /Inspirationssammlung anlegen/i })).toBeInTheDocument();
    expect(screen.queryByText('Keine gemeinsamen Kandidaten vorhanden.')).not.toBeInTheDocument();
  });

  test('shows setup button when default list is a classic collection', async () => {
    const onCreateInspirationList = jest.fn();
    const classicGroup = { id: 'g1', type: 'private', ownerId: 'u1', memberIds: ['u1'], listKind: 'classic' };
    render(
      <Startseite
        currentUser={{ id: 'u1', defaultWebImportListId: 'g1' }}
        groups={[classicGroup]}
        onCreateInspirationList={onCreateInspirationList}
      />
    );
    expect(await screen.findByRole('button', { name: /Inspirationssammlung anlegen/i })).toBeInTheDocument();
    expect(screen.queryByText('Keine gemeinsamen Kandidaten vorhanden.')).not.toBeInTheDocument();
  });

  test('does not show setup button when default list is interactive', async () => {
    const onCreateInspirationList = jest.fn();
    const interactiveGroup = { id: 'g1', type: 'private', ownerId: 'u1', memberIds: ['u1'], listKind: 'interactive' };
    render(
      <Startseite
        currentUser={{ id: 'u1', defaultWebImportListId: 'g1' }}
        groups={[interactiveGroup]}
        onCreateInspirationList={onCreateInspirationList}
      />
    );
    await screen.findByText('Keine gemeinsamen Kandidaten vorhanden.');
    expect(screen.queryByRole('button', { name: /Inspirationssammlung anlegen/i })).not.toBeInTheDocument();
  });

  test('does not show setup button when onCreateInspirationList is not provided', async () => {
    render(
      <Startseite
        currentUser={{ id: 'u1' }}
        groups={[]}
      />
    );
    await screen.findByText('Keine gemeinsamen Kandidaten vorhanden.');
    expect(screen.queryByRole('button', { name: /Inspirationssammlung anlegen/i })).not.toBeInTheDocument();
  });

  test('calls onCreateInspirationList when setup button is clicked and no interactive lists exist', async () => {
    const onCreateInspirationList = jest.fn(() => Promise.resolve());
    render(
      <Startseite
        currentUser={{ id: 'u1' }}
        groups={[]}
        onCreateInspirationList={onCreateInspirationList}
      />
    );
    const btn = await screen.findByRole('button', { name: /Inspirationssammlung anlegen/i });
    await act(async () => { fireEvent.click(btn); });
    expect(onCreateInspirationList).toHaveBeenCalledTimes(1);
  });

  test('shows inspiration picker when interactive lists exist and setup button is clicked', async () => {
    const onCreateInspirationList = jest.fn(() => Promise.resolve());
    const onSelectExistingInspirationList = jest.fn(() => Promise.resolve());
    const interactiveGroup = { id: 'g1', name: 'Meine Inspirationen', type: 'private', ownerId: 'u1', memberIds: ['u1'], listKind: 'interactive' };
    render(
      <Startseite
        currentUser={{ id: 'u1' }}
        groups={[interactiveGroup]}
        onCreateInspirationList={onCreateInspirationList}
        onSelectExistingInspirationList={onSelectExistingInspirationList}
      />
    );
    const btn = await screen.findByRole('button', { name: /Inspirationssammlung anlegen/i });
    fireEvent.click(btn);
    expect(await screen.findByRole('heading', { name: /Inspirationssammlung auswählen/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Meine Inspirationen' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Neue Liste erstellen/i })).toBeInTheDocument();
    expect(onCreateInspirationList).not.toHaveBeenCalled();
  });

  test('selecting existing list from picker calls onSelectExistingInspirationList', async () => {
    const onCreateInspirationList = jest.fn(() => Promise.resolve());
    const onSelectExistingInspirationList = jest.fn(() => Promise.resolve());
    const interactiveGroup = { id: 'g1', name: 'Meine Inspirationen', type: 'private', ownerId: 'u1', memberIds: ['u1'], listKind: 'interactive' };
    render(
      <Startseite
        currentUser={{ id: 'u1' }}
        groups={[interactiveGroup]}
        onCreateInspirationList={onCreateInspirationList}
        onSelectExistingInspirationList={onSelectExistingInspirationList}
      />
    );
    const btn = await screen.findByRole('button', { name: /Inspirationssammlung anlegen/i });
    fireEvent.click(btn);
    fireEvent.click(await screen.findByRole('button', { name: 'Meine Inspirationen' }));
    await waitFor(() => {
      expect(onSelectExistingInspirationList).toHaveBeenCalledWith('g1');
    });
    expect(onCreateInspirationList).not.toHaveBeenCalled();
  });

  test('"Neue Liste erstellen" in picker calls onCreateInspirationList', async () => {
    const onCreateInspirationList = jest.fn(() => Promise.resolve());
    const onSelectExistingInspirationList = jest.fn(() => Promise.resolve());
    const interactiveGroup = { id: 'g1', name: 'Meine Inspirationen', type: 'private', ownerId: 'u1', memberIds: ['u1'], listKind: 'interactive' };
    render(
      <Startseite
        currentUser={{ id: 'u1' }}
        groups={[interactiveGroup]}
        onCreateInspirationList={onCreateInspirationList}
        onSelectExistingInspirationList={onSelectExistingInspirationList}
      />
    );
    const btn = await screen.findByRole('button', { name: /Inspirationssammlung anlegen/i });
    fireEvent.click(btn);
    fireEvent.click(await screen.findByRole('button', { name: /Neue Liste erstellen/i }));
    await waitFor(() => {
      expect(onCreateInspirationList).toHaveBeenCalledTimes(1);
    });
    expect(onSelectExistingInspirationList).not.toHaveBeenCalled();
  });

  test('closes inspiration picker when close button is clicked', async () => {
    const onCreateInspirationList = jest.fn(() => Promise.resolve());
    const onSelectExistingInspirationList = jest.fn(() => Promise.resolve());
    const interactiveGroup = { id: 'g1', name: 'Meine Inspirationen', type: 'private', ownerId: 'u1', memberIds: ['u1'], listKind: 'interactive' };
    render(
      <Startseite
        currentUser={{ id: 'u1' }}
        groups={[interactiveGroup]}
        onCreateInspirationList={onCreateInspirationList}
        onSelectExistingInspirationList={onSelectExistingInspirationList}
      />
    );
    const btn = await screen.findByRole('button', { name: /Inspirationssammlung anlegen/i });
    fireEvent.click(btn);
    expect(await screen.findByRole('heading', { name: /Inspirationssammlung auswählen/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Schließen' }));
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Inspirationssammlung auswählen/i })).not.toBeInTheDocument();
    });
  });

  test('shows "Alltagsklassiker zuordnen" button when no list is configured', async () => {
    render(<Startseite currentUser={{ id: 'u1' }} groups={[]} />);
    expect(await screen.findByRole('button', { name: /Alltagsklassiker zuordnen/i })).toBeInTheDocument();
  });

  // ─── groupsLoading prop ────────────────────────────────────────────────────

  test('hides "Inspirationssammlung anlegen" button while groupsLoading is true', async () => {
    const onCreateInspirationList = jest.fn();
    render(
      <Startseite
        currentUser={{ id: 'u1' }}
        groups={[]}
        groupsLoading={true}
        onCreateInspirationList={onCreateInspirationList}
      />
    );
    await screen.findByText('Keine gemeinsamen Kandidaten vorhanden.');
    expect(screen.queryByRole('button', { name: /Inspirationssammlung anlegen/i })).not.toBeInTheDocument();
  });

  test('hides "Alltagsklassiker zuordnen" button while groupsLoading is true', async () => {
    render(
      <Startseite
        currentUser={{ id: 'u1' }}
        groups={[]}
        groupsLoading={true}
      />
    );
    await screen.findByText('Keine gemeinsamen Kandidaten vorhanden.');
    expect(screen.queryByRole('button', { name: /Alltagsklassiker zuordnen/i })).not.toBeInTheDocument();
  });

  test('opens picker and assigns alltagsklassiker list', async () => {
    const onAssignEverydayClassicsList = jest.fn(() => Promise.resolve(true));
    const privateGroup = { id: 'g1', name: 'Liste A', type: 'private', ownerId: 'u1', memberIds: ['u1'], recipeIds: [] };
    render(
      <Startseite
        currentUser={{ id: 'u1' }}
        groups={[privateGroup]}
        onAssignEverydayClassicsList={onAssignEverydayClassicsList}
      />
    );

    fireEvent.click(await screen.findByRole('button', { name: /Alltagsklassiker zuordnen/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Liste A' }));

    await waitFor(() => {
      expect(onAssignEverydayClassicsList).toHaveBeenCalledWith('g1');
    });
  });

  test('sorts alltagsklassiker by calculateRecipeSortIndex score', async () => {
    const { getUserFavorites } = require('../utils/userFavorites');
    try {
      jest.useFakeTimers().setSystemTime(new Date('2026-05-15T12:00:00.000Z'));
      const alltagsRecipes = [
        { id: 'r1', title: 'Frisch gekocht', groupId: 'g-classics', ingredients: [{ type: 'ingredient', text: '500g Spargel', ingredientID: 'ing-spargel' }] },
        { id: 'r2', title: 'Liebling', groupId: 'g-classics', ingredients: [{ type: 'ingredient', text: '200g Nudeln' }] },
        { id: 'r3', title: 'Saisonhit', groupId: 'g-classics', ingredients: [{ type: 'ingredient', text: '500g Spargel', ingredientID: 'ing-spargel' }] },
      ];
      getUserFavorites.mockResolvedValue(['r2']);

      const { container } = render(
        <Startseite
          currentUser={{ id: 'u1', defaultEverydayClassicsListId: 'g-classics' }}
          groups={[{ id: 'g-classics', type: 'private', ownerId: 'u1', memberIds: ['u1'], recipeIds: ['r3', 'r2', 'r1'] }]}
          recipes={alltagsRecipes}
          seasonMatrixEntries={SPARGEL_MAI_BIS_JUNI}
          cookDatesMap={R1_VOR_DREI_TAGEN}
        />
      );

      const sections = container.querySelectorAll('.startseite-trending-section');
      const alltagsSection = Array.from(sections).find(
        (s) => s.querySelector('.startseite-section-title')?.textContent === 'Meine Alltagsklassiker'
      );
      expect(alltagsSection).toBeTruthy();
      await waitFor(() => {
        const titles = Array.from(alltagsSection.querySelectorAll('[data-testid="trending-card"]')).map((card) => card.textContent);
        expect(titles).toEqual([
          'Saisonhit',
          'Liebling',
          'Frisch gekocht',
        ]);
      });
      const cards = alltagsSection.querySelectorAll('[data-testid="trending-card"]');
      expect(cards).toHaveLength(3);
    } finally {
      jest.useRealTimers();
    }
  });

  test('sorts alltagsklassiker by calculateRecipeSortIndex when recipeIds are missing', async () => {
    const { getUserFavorites } = require('../utils/userFavorites');
    try {
      jest.useFakeTimers().setSystemTime(new Date('2026-05-15T12:00:00.000Z'));
      const alltagsRecipes = [
        { id: 'r3', title: 'Saisonhit', groupId: 'g-classics', ingredients: [{ type: 'ingredient', text: '500g Spargel', ingredientID: 'ing-spargel' }] },
        { id: 'r2', title: 'Liebling', groupId: 'g-classics', ingredients: [{ type: 'ingredient', text: '200g Nudeln' }] },
        { id: 'r1', title: 'Frisch gekocht', groupId: 'g-classics', ingredients: [{ type: 'ingredient', text: '500g Spargel', ingredientID: 'ing-spargel' }] },
      ];
      getUserFavorites.mockResolvedValue(['r2']);

      const { container } = render(
        <Startseite
          currentUser={{ id: 'u1', defaultEverydayClassicsListId: 'g-classics' }}
          groups={[{ id: 'g-classics', type: 'private', ownerId: 'u1', memberIds: ['u1'], recipeIds: [] }]}
          recipes={alltagsRecipes}
          seasonMatrixEntries={SPARGEL_MAI_BIS_JUNI}
          cookDatesMap={R1_VOR_DREI_TAGEN}
        />
      );

      const sections = container.querySelectorAll('.startseite-trending-section');
      const alltagsSection = Array.from(sections).find(
        (s) => s.querySelector('.startseite-section-title')?.textContent === 'Meine Alltagsklassiker'
      );
      expect(alltagsSection).toBeTruthy();
      await waitFor(() => {
        const titles = Array.from(alltagsSection.querySelectorAll('[data-testid="trending-card"]')).map((card) => card.textContent);
        expect(titles).toEqual([
          'Saisonhit',
          'Liebling',
          'Frisch gekocht',
        ]);
      });
      const cards = alltagsSection.querySelectorAll('[data-testid="trending-card"]');
      expect(cards).toHaveLength(3);
    } finally {
      jest.useRealTimers();
    }
  });

  test('"mehr" button of "Meine Alltagsklassiker" opens filtered recipe overview', async () => {
    const onOpenPrivateListRecipes = jest.fn();
    const alltagsGroup = { id: 'g-classics', type: 'private', ownerId: 'u1', memberIds: ['u1'], recipeIds: [] };
    render(
      <Startseite
        currentUser={{ id: 'u1', defaultEverydayClassicsListId: 'g-classics' }}
        groups={[alltagsGroup]}
        onOpenPrivateListRecipes={onOpenPrivateListRecipes}
      />
    );

    await screen.findByText('Meine Alltagsklassiker');
    const mehrButtons = screen.getAllByRole('button', { name: /mehr/i });
    fireEvent.click(mehrButtons[1]);
    expect(onOpenPrivateListRecipes).toHaveBeenCalledWith('g-classics');
  });

  // ─── Add-recipe buttons next to carousel headings ──────────────────────────

  test('shows add-recipe button next to "Meine Kochideen" when interactive list is configured', async () => {
    const onAddRecipe = jest.fn();
    const interactiveGroup = { id: 'g1', type: 'private', ownerId: 'u1', memberIds: ['u2'], listKind: 'interactive', recipeIds: [] };
    render(
      <Startseite
        currentUser={{ id: 'u1', defaultWebImportListId: 'g1' }}
        groups={[interactiveGroup]}
        onAddRecipe={onAddRecipe}
      />
    );
    await screen.findByText('Keine gemeinsamen Kandidaten vorhanden.');
    const addButtons = screen.getAllByRole('button', { name: /Neues Rezept hinzufügen/i });
    expect(addButtons.length).toBeGreaterThanOrEqual(1);
    expect(addButtons[0]).toHaveClass('startseite-add-recipe-btn');
    expect(addButtons[0]).not.toHaveClass('add-icon-button');
  });

  test('die Einführung der Küche findet das Plus an „Meine Kochideen“, nicht das an den Alltagsklassikern', async () => {
    const eigen = { type: 'private', ownerId: 'u1', memberIds: ['u2'], recipeIds: [] };
    render(
      <Startseite
        currentUser={{ id: 'u1', defaultWebImportListId: 'g1', defaultEverydayClassicsListId: 'g-classics' }}
        groups={[{ ...eigen, id: 'g1', listKind: 'interactive' }, { ...eigen, id: 'g-classics' }]}
        onAddRecipe={jest.fn()}
      />
    );
    await screen.findByText('Keine gemeinsamen Kandidaten vorhanden.');
    const [kochideen, klassiker] = screen.getAllByRole('button', { name: /Neues Rezept hinzufügen/i });
    expect(kochideen).toHaveAttribute('data-einfuehrung', 'kochideen-neu');
    expect(klassiker).not.toHaveAttribute('data-einfuehrung');
  });

  test('does not show add-recipe button next to "Meine Kochideen" when list is not configured', async () => {
    const onAddRecipe = jest.fn();
    render(
      <Startseite
        currentUser={{ id: 'u1' }}
        groups={[]}
        onAddRecipe={onAddRecipe}
      />
    );
    await screen.findByText('Keine gemeinsamen Kandidaten vorhanden.');
    const addButtons = screen.queryAllByRole('button', { name: /Neues Rezept hinzufügen/i });
    expect(addButtons).toHaveLength(0);
  });

  test('does not show add-recipe button next to "Meine Kochideen" when onAddRecipe is not provided', async () => {
    const interactiveGroup = { id: 'g1', type: 'private', ownerId: 'u1', memberIds: ['u2'], listKind: 'interactive', recipeIds: [] };
    render(
      <Startseite
        currentUser={{ id: 'u1', defaultWebImportListId: 'g1' }}
        groups={[interactiveGroup]}
      />
    );
    await screen.findByText('Keine gemeinsamen Kandidaten vorhanden.');
    expect(screen.queryAllByRole('button', { name: /Neues Rezept hinzufügen/i })).toHaveLength(0);
  });

  test('clicking add-recipe button next to "Meine Kochideen" calls onAddRecipe with the list id', async () => {
    const onAddRecipe = jest.fn();
    const interactiveGroup = { id: 'g1', type: 'private', ownerId: 'u1', memberIds: ['u2'], listKind: 'interactive', recipeIds: [] };
    render(
      <Startseite
        currentUser={{ id: 'u1', defaultWebImportListId: 'g1' }}
        groups={[interactiveGroup]}
        onAddRecipe={onAddRecipe}
      />
    );
    await screen.findByText('Keine gemeinsamen Kandidaten vorhanden.');
    const addButtons = screen.getAllByRole('button', { name: /Neues Rezept hinzufügen/i });
    fireEvent.click(addButtons[0]);
    expect(onAddRecipe).toHaveBeenCalledWith('g1');
  });

  test('shows add-recipe button next to "Meine Alltagsklassiker" when list is configured', async () => {
    const onAddRecipe = jest.fn();
    const alltagsGroup = { id: 'g-classics', type: 'private', ownerId: 'u1', memberIds: ['u1'], recipeIds: [] };
    render(
      <Startseite
        currentUser={{ id: 'u1', defaultEverydayClassicsListId: 'g-classics' }}
        groups={[alltagsGroup]}
        onAddRecipe={onAddRecipe}
      />
    );
    await screen.findByText('Meine Alltagsklassiker');
    const addButtons = screen.getAllByRole('button', { name: /Neues Rezept hinzufügen/i });
    expect(addButtons.length).toBeGreaterThanOrEqual(1);
    expect(addButtons[0]).toHaveClass('startseite-add-recipe-btn');
    expect(addButtons[0]).not.toHaveClass('add-icon-button');
  });

  test('does not show add-recipe button next to "Meine Alltagsklassiker" when list is not configured', async () => {
    const onAddRecipe = jest.fn();
    render(
      <Startseite
        currentUser={{ id: 'u1' }}
        groups={[]}
        onAddRecipe={onAddRecipe}
      />
    );
    await screen.findByText('Meine Alltagsklassiker');
    expect(screen.queryAllByRole('button', { name: /Neues Rezept hinzufügen/i })).toHaveLength(0);
  });

  test('clicking add-recipe button next to "Meine Alltagsklassiker" calls onAddRecipe with the list id', async () => {
    const onAddRecipe = jest.fn();
    const alltagsGroup = { id: 'g-classics', type: 'private', ownerId: 'u1', memberIds: ['u1'], recipeIds: [] };
    render(
      <Startseite
        currentUser={{ id: 'u1', defaultEverydayClassicsListId: 'g-classics' }}
        groups={[alltagsGroup]}
        onAddRecipe={onAddRecipe}
      />
    );
    await screen.findByText('Meine Alltagsklassiker');
    const addButtons = screen.getAllByRole('button', { name: /Neues Rezept hinzufügen/i });
    fireEvent.click(addButtons[0]);
    expect(onAddRecipe).toHaveBeenCalledWith('g-classics');
  });

  // ─── Meine Rezeptsammlungen button ────────────────────────────────────────

  test('shows "Meine Rezeptsammlungen" button', () => {
    render(<Startseite currentUser={{ id: 'u1' }} />);
    expect(screen.getByRole('button', { name: /Meine Rezeptsammlungen/i })).toBeInTheDocument();
  });

  test('"Meine Rezeptsammlungen" button calls onViewChange with "groups"', () => {
    const onViewChange = jest.fn();
    render(<Startseite currentUser={{ id: 'u1' }} onViewChange={onViewChange} />);
    fireEvent.click(screen.getByRole('button', { name: /Meine Rezeptsammlungen/i }));
    expect(onViewChange).toHaveBeenCalledWith('groups');
  });

  test('"Meine Rezeptsammlungen" button appears between Alltagsklassiker and Im Trend carousels', () => {
    const { container } = render(<Startseite currentUser={{ id: 'u1' }} />);
    const alltagsSection = Array.from(container.querySelectorAll('.startseite-trending-section'))
      .find((s) => s.querySelector('.startseite-section-title')?.textContent === 'Meine Alltagsklassiker');
    const trendSection = Array.from(container.querySelectorAll('.startseite-trending-section'))
      .find((s) => s.querySelector('.startseite-section-title')?.textContent === 'Im Trend');
    const btn = screen.getByRole('button', { name: /Meine Rezeptsammlungen/i });
    expect(alltagsSection.compareDocumentPosition(btn)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(btn.compareDocumentPosition(trendSection)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  test('FAB button is hidden on Startseite when no actionable Küchenbetrieb work exists', async () => {
    mockNutritionReferenceState.rows = [{ ingredientID: 'ing-valid' }];
    const { getCuisineProposals } = require('../utils/cuisineProposalsFirestore');
    getCuisineProposals.mockResolvedValueOnce([]);
    await act(async () => {
      render(
        <Startseite
          currentUser={{ id: 'user-1', kuecheFab: true }}
          recipes={[
            {
              id: 'recipe-1',
              title: 'Valid recipe',
              ingredients: [{ type: 'ingredient', text: '1 Zutat', ingredientID: 'ing-valid' }],
              naehrwerte: { calcPending: false, calcCompletedAt: 1000, calcNotIncluded: [], calcIngredientDetails: [] },
            },
          ]}
        />
      );
    });

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /Küche-Aktion/i })).not.toBeInTheDocument();
    });
  });

  test('FAB button is not rendered on Startseite when kuecheFab permission is false', async () => {
    await act(async () => {
      render(
        <Startseite
          currentUser={{ id: 'user-1', kuecheFab: false }}
          recipes={[]}
        />
      );
    });

    expect(screen.queryByRole('button', { name: /Küche-Aktion/i })).not.toBeInTheDocument();
  });

  test('FAB button is not rendered on Startseite when currentUser is not provided', async () => {
    await act(async () => {
      render(<Startseite recipes={[]} />);
    });

    expect(screen.queryByRole('button', { name: /Küche-Aktion/i })).not.toBeInTheDocument();
  });

  test('FAB button opens restricted appCalls tab for open cuisine proposals', async () => {
    const onViewChange = jest.fn();
    const { getCuisineProposals } = require('../utils/cuisineProposalsFirestore');
    getCuisineProposals.mockResolvedValueOnce([{ id: 'proposal-1', name: 'Fusion', released: false }]);

    await act(async () => {
      render(
        <Startseite
          currentUser={{ id: 'user-1', kuecheFab: true }}
          recipes={[]}
          onViewChange={onViewChange}
        />
      );
    });

    fireEvent.click(await screen.findByRole('button', { name: /Küche-Aktion/i }));
    expect(onViewChange).toHaveBeenCalledWith('appCalls', {
      visibleTabs: ['kulinariktypen'],
      activeTab: 'kulinariktypen',
    });
  });

  test('FAB button opens missing ingredient IDs tab when reference data is loaded and IDs are invalid', async () => {
    const onViewChange = jest.fn();
    mockNutritionReferenceState.rows = [{ ingredientID: 'ing-valid' }];

    await act(async () => {
      render(
        <Startseite
          currentUser={{ id: 'user-1', kuecheFab: true }}
          recipes={[
            {
              id: 'recipe-1',
              title: 'Recipe with invalid ID',
              ingredients: [{ type: 'ingredient', text: '1 Zutat', ingredientID: 'ing-missing' }],
            },
          ]}
          onViewChange={onViewChange}
        />
      );
    });

    fireEvent.click(await screen.findByRole('button', { name: /Küche-Aktion/i }));
    expect(onViewChange).toHaveBeenCalledWith('appCalls', {
      visibleTabs: ['missingIngredientIDs'],
      activeTab: 'missingIngredientIDs',
    });
  });

  test('FAB button opens nutrition tab for problematic completed nutrition calculations', async () => {
    const onViewChange = jest.fn();
    mockNutritionReferenceState.rows = [{ ingredientID: 'ing-recalc', recalc: true, recalcDate: { toMillis: () => 2000 } }];

    await act(async () => {
      render(
        <Startseite
          currentUser={{ id: 'user-1', kuecheFab: true }}
          recipes={[
            {
              id: 'recipe-1',
              title: 'Recipe with recalculation issue',
              ingredients: [{ type: 'ingredient', text: '1 Zutat', ingredientID: 'ing-recalc' }],
              naehrwerte: { calcPending: false, calcCompletedAt: 1000 },
            },
          ]}
          onViewChange={onViewChange}
        />
      );
    });

    fireEvent.click(await screen.findByRole('button', { name: /Küche-Aktion/i }));
    expect(onViewChange).toHaveBeenCalledWith('appCalls', {
      visibleTabs: ['naehrwert'],
      activeTab: 'naehrwert',
    });
  });

  test('FAB keeps active-tab priority (missingIngredientIDs first) while preserving visible tab order', async () => {
    const onViewChange = jest.fn();
    const { getCuisineProposals } = require('../utils/cuisineProposalsFirestore');
    getCuisineProposals.mockResolvedValueOnce([{ id: 'proposal-1', name: 'Fusion', released: false }]);
    mockNutritionReferenceState.rows = [{ ingredientID: 'ing-recalc', recalc: true, recalcDate: { toMillis: () => 2000 } }];

    await act(async () => {
      render(
        <Startseite
          currentUser={{ id: 'user-1', kuecheFab: true }}
          recipes={[
            {
              id: 'recipe-1',
              title: 'Recipe with all issues',
              ingredients: [
                { type: 'ingredient', text: '1 Zutat ohne ID' },
                { type: 'ingredient', text: '1 Zutat mit recalc ID', ingredientID: 'ing-recalc' },
              ],
              naehrwerte: { calcPending: false, calcCompletedAt: 1000 },
            },
          ]}
          onViewChange={onViewChange}
        />
      );
    });

    fireEvent.click(await screen.findByRole('button', { name: /Küche-Aktion/i }));
    expect(onViewChange).toHaveBeenCalledWith('appCalls', {
      visibleTabs: ['naehrwert', 'missingIngredientIDs', 'kulinariktypen'],
      activeTab: 'missingIngredientIDs',
    });
  });
});

describe('Startseite – Kachel "Für dich entdeckt"', () => {
  const fuerDichList = {
    id: 'fuerDichEntdeckt_u1',
    type: 'private',
    listKind: 'interactive',
    systemKey: 'fuerDichEntdeckt',
    ownerId: 'u1',
    memberIds: ['u1'],
    name: 'Für dich entdeckt',
    recipeIds: ['r1'],
  };

  test('steht mit Berechtigung direkt über "Meine Kochideen" und öffnet den Swipestapel', async () => {
    const onOpenInteractiveList = jest.fn();
    const { container } = render(
      <Startseite
        currentUser={{ id: 'u1', fuerDichEntdeckt: true }}
        recipes={mockRecipes}
        groups={[fuerDichList]}
        onOpenInteractiveList={onOpenInteractiveList}
      />
    );
    await screen.findByText('Keine gemeinsamen Kandidaten vorhanden.');
    const sectionTitles = Array.from(container.querySelectorAll('.startseite-section-title')).map((title) => title.textContent);
    expect(sectionTitles.indexOf('Für dich entdeckt')).toBe(sectionTitles.indexOf('Meine Kochideen') - 1);

    fireEvent.click(screen.getByRole('button', { name: /Swipestapel öffnen/ }));
    expect(onOpenInteractiveList).toHaveBeenCalledWith('fuerDichEntdeckt_u1');
  });

  test('ist ohne Berechtigung ausgeblendet', async () => {
    render(
      <Startseite currentUser={{ id: 'u1', fuerDichEntdeckt: false }} recipes={mockRecipes} groups={[fuerDichList]} />
    );
    await screen.findByText('Keine gemeinsamen Kandidaten vorhanden.');
    expect(screen.queryByRole('heading', { name: 'Für dich entdeckt' })).not.toBeInTheDocument();
  });

  test('bietet die Systemliste nicht als Alltagsklassiker-Liste an', async () => {
    const regular = { id: 'g1', type: 'private', ownerId: 'u1', memberIds: ['u1'], name: 'Familienrezepte' };
    render(
      <Startseite
        currentUser={{ id: 'u1', fuerDichEntdeckt: true }}
        recipes={mockRecipes}
        groups={[fuerDichList, regular]}
        onAssignEverydayClassicsList={jest.fn()}
      />
    );
    await screen.findByText('Keine gemeinsamen Kandidaten vorhanden.');
    const assignButton = screen.queryByRole('button', { name: /Alltagsklassiker/ });
    if (!assignButton) return;
    fireEvent.click(assignButton);
    expect(await screen.findByRole('button', { name: 'Familienrezepte' })).toBeInTheDocument();
    expect(screen.queryAllByRole('button', { name: 'Für dich entdeckt' })).toHaveLength(0);
  });
});

describe('Startseite in anderer Sprache (Mehrsprachigkeit PR 6e)', () => {
  test('Englisch: Überschriften und der unveränderte Standard-Leertext übersetzt', async () => {
    await act(async () => {
      render(
        <SpracheProvider profilSprache="en" speicher={null}>
          <Startseite currentUser={{ id: 'u1' }} recipes={mockRecipes} onViewChange={() => {}} />
        </SpracheProvider>
      );
    });
    expect(screen.getByText('My cooking ideas')).toBeInTheDocument();
    expect(screen.getByText('No shared candidates yet.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'My recipe collections' })).toBeInTheDocument();
    expect(screen.getByText('No trending recipes yet.')).toBeInTheDocument();
  });

  test('ein selbst gepflegter Leertext bleibt, wie er ist', async () => {
    const { getStartseitenKandidatenLeertext } = require('../utils/customLists');
    getStartseitenKandidatenLeertext.mockResolvedValue('Noch nichts gemeinsam gemerkt.');
    await act(async () => {
      render(
        <SpracheProvider profilSprache="en" speicher={null}>
          <Startseite currentUser={{ id: 'u1' }} recipes={mockRecipes} />
        </SpracheProvider>
      );
    });
    expect(await screen.findByText('Noch nichts gemeinsam gemerkt.')).toBeInTheDocument();
  });
});

describe('Sortierte Karusselle ohne Umsortieren (Tech-Check P32)', () => {
  const ALLTAGS_REZEPTE = [
    { id: 'r1', title: 'Frisch gekocht', groupId: 'g-classics', ingredients: [{ type: 'ingredient', text: '500g Spargel', ingredientID: 'ing-spargel' }] },
    { id: 'r2', title: 'Liebling', groupId: 'g-classics', ingredients: [{ type: 'ingredient', text: '200g Nudeln' }] },
    { id: 'r3', title: 'Saisonhit', groupId: 'g-classics', ingredients: [{ type: 'ingredient', text: '500g Spargel', ingredientID: 'ing-spargel' }] },
  ];
  const ENDGUELTIG = ['Saisonhit', 'Liebling', 'Frisch gekocht'];
  const PROPS = {
    currentUser: { id: 'u1', defaultEverydayClassicsListId: 'g-classics' },
    groups: [{ id: 'g-classics', type: 'private', ownerId: 'u1', memberIds: ['u1'], recipeIds: ['r1', 'r2', 'r3'] }],
    recipes: ALLTAGS_REZEPTE,
  };

  const abschnitt = (container, titel) => Array.from(container.querySelectorAll('.startseite-trending-section'))
    .find((section) => section.querySelector('.startseite-section-title')?.textContent === titel);
  const kacheln = (container, titel) => Array.from(abschnitt(container, titel).querySelectorAll('[data-testid="trending-card"]'))
    .map((card) => card.textContent);
  const laedt = (container, titel) => Boolean(abschnitt(container, titel).querySelector('.startseite-loading'));

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-05-15T12:00:00.000Z'));
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  test('fragt keine Kochdaten je Rezept ab und abonniert die Saisonmatrix nicht selbst', async () => {
    const { getCookDatesForRecipes } = require('../utils/recipeCookDates');
    const { subscribeToSeasonMatrix } = require('../utils/seasonMatrix');
    const viele = Array.from({ length: 40 }, (_, i) => ({ id: `x${i}`, title: `Rezept ${i}` }));
    render(<Startseite {...PROPS} recipes={[...ALLTAGS_REZEPTE, ...viele]} seasonMatrixEntries={SPARGEL_MAI_BIS_JUNI} cookDatesMap={R1_VOR_DREI_TAGEN} />);
    await screen.findByText('Keine Trendrezepte vorhanden.');
    expect(getCookDatesForRecipes).not.toHaveBeenCalled();
    expect(subscribeToSeasonMatrix).not.toHaveBeenCalled();
  });

  test('zeigen „Laden…“, bis alle Sortierdaten da sind, und dann gleich die endgültige Reihenfolge', async () => {
    const { getUserFavorites } = require('../utils/userFavorites');
    let favoritenLiefern;
    getUserFavorites.mockReturnValue(new Promise((resolve) => { favoritenLiefern = resolve; }));
    const gesehen = [];
    const merken = (container) => {
      gesehen.push(kacheln(container, 'Meine Alltagsklassiker'), kacheln(container, 'Relevante Rezepte'));
    };

    const { container, rerender } = render(
      <Startseite {...PROPS} seasonMatrixLoaded={false} cookDatesLoaded={false} />
    );
    merken(container);
    expect(laedt(container, 'Meine Alltagsklassiker')).toBe(true);
    expect(laedt(container, 'Relevante Rezepte')).toBe(true);
    expect(laedt(container, 'Saisonale Rezepte')).toBe(true);

    // Saisonmatrix da: Saisonal kann schon stehen, die Sortierung wartet noch auf Favoriten und Kochdaten
    rerender(<Startseite {...PROPS} seasonMatrixEntries={SPARGEL_MAI_BIS_JUNI} cookDatesLoaded={false} />);
    merken(container);
    expect(laedt(container, 'Saisonale Rezepte')).toBe(false);
    expect(laedt(container, 'Meine Alltagsklassiker')).toBe(true);

    await act(async () => { favoritenLiefern(['r2']); });
    merken(container);
    expect(laedt(container, 'Meine Alltagsklassiker')).toBe(true);

    rerender(<Startseite {...PROPS} seasonMatrixEntries={SPARGEL_MAI_BIS_JUNI} cookDatesMap={R1_VOR_DREI_TAGEN} />);
    expect(kacheln(container, 'Meine Alltagsklassiker')).toEqual(ENDGUELTIG);
    expect(kacheln(container, 'Relevante Rezepte')).toEqual(ENDGUELTIG);

    // Vorher war nie eine (vorläufige) Reihenfolge zu sehen
    gesehen.forEach((titel) => expect(titel).toEqual([]));
  });

  test('sortiert mit den in dieser Sitzung gemerkten Favoriten sofort richtig', () => {
    const { getUserFavorites, getCachedUserFavorites } = require('../utils/userFavorites');
    getCachedUserFavorites.mockReturnValue(['r2']);
    getUserFavorites.mockReturnValue(new Promise(() => {}));
    const { container } = render(
      <Startseite {...PROPS} seasonMatrixEntries={SPARGEL_MAI_BIS_JUNI} cookDatesMap={R1_VOR_DREI_TAGEN} />
    );
    expect(kacheln(container, 'Meine Alltagsklassiker')).toEqual(ENDGUELTIG);
  });

  test('meldet die Startseite erst als geladen, wenn die Sortierdaten da sind', async () => {
    const onCarouselsLoadedChange = jest.fn();
    const { rerender } = render(
      <Startseite {...PROPS} cookDatesLoaded={false} onCarouselsLoadedChange={onCarouselsLoadedChange} />
    );
    await screen.findByText('Keine Trendrezepte vorhanden.');
    await act(async () => {});
    expect(onCarouselsLoadedChange).not.toHaveBeenCalledWith(true);

    rerender(<Startseite {...PROPS} cookDatesMap={R1_VOR_DREI_TAGEN} onCarouselsLoadedChange={onCarouselsLoadedChange} />);
    await waitFor(() => expect(onCarouselsLoadedChange).toHaveBeenLastCalledWith(true));
  });
});

// Tech-Check P33: Beim Wechsel zur Küche lief alles Laden, während die Pille zur Leiste wurde
describe('Startseite – Laden nach dem Übergang und je Sitzung gemerkt (Tech-Check P33)', () => {
  const imTrend = (container) => Array.from(container.querySelectorAll('.startseite-trending-section')).find(
    (section) => section.querySelector('.startseite-section-title')?.textContent === 'Im Trend'
  );
  const ersteImTrend = (container) => imTrend(container).querySelector('[data-testid="trending-card"]');
  // Warten auf das Ende des Übergangs (ein Bild, dann setTimeout) und die Antworten der Abfragen, alles in act
  const warten = (ms = 100) => act(async () => { await new Promise((resolve) => { setTimeout(resolve, ms); }); });

  test('lädt erst, wenn der Übergang der Bottom Bar beendet ist', async () => {
    const { getRecentRecipeViewCounts } = require('../utils/recipeCallsFirestore');
    const { getAllMembersSwipeFlagDocsForList } = require('../utils/recipeSwipeFlags');
    const { getCuisineProposals } = require('../utils/cuisineProposalsFirestore');
    const { uebergangMelden } = require('./bottomNavMorph');
    let fertig;
    uebergangMelden([{ finished: new Promise((resolve) => { fertig = resolve; }) }]);
    const group = { id: 'liste', type: 'private', ownerId: 'u1', memberIds: ['u2'] };
    render(
      <Startseite
        currentUser={{ id: 'u1', kuecheFab: true, defaultWebImportListId: 'liste' }}
        recipes={mockRecipes}
        groups={[group]}
      />
    );
    await warten();
    expect(getRecentRecipeViewCounts).not.toHaveBeenCalled();
    expect(getAllMembersSwipeFlagDocsForList).not.toHaveBeenCalled();
    expect(getCuisineProposals).not.toHaveBeenCalled();

    await act(async () => { fertig(); });
    await warten();
    expect(getRecentRecipeViewCounts).toHaveBeenCalledTimes(1);
    expect(getAllMembersSwipeFlagDocsForList).toHaveBeenCalledWith('liste', ['u1', 'u2']);
    expect(getCuisineProposals).toHaveBeenCalledTimes(1);
  });

  test('beim nächsten Besuch steht Im Trend sofort da, ohne „Laden…“, und wird danach aufgefrischt', async () => {
    const { getRecentRecipeViewCounts } = require('../utils/recipeCallsFirestore');
    getRecentRecipeViewCounts.mockResolvedValue(new Map([['r2', 1]]));
    const erster = render(<Startseite currentUser={{ id: 'u1' }} recipes={mockRecipes} />);
    await waitFor(() => expect(ersteImTrend(erster.container)).toHaveTextContent('Rezept 2'));
    erster.unmount();

    getRecentRecipeViewCounts.mockClear();
    let liefern;
    getRecentRecipeViewCounts.mockReturnValue(new Promise((resolve) => { liefern = resolve; }));
    const { container } = render(<Startseite currentUser={{ id: 'u1' }} recipes={mockRecipes} />);
    // Gleich beim ersten Bild: der gemerkte Stand, kein Ladehinweis
    expect(imTrend(container).querySelector('.startseite-loading')).toBeNull();
    expect(ersteImTrend(container)).toHaveTextContent('Rezept 2');

    // Aufgefrischt wird trotzdem, das Ergebnis ersetzt den gemerkten Stand
    await warten();
    expect(getRecentRecipeViewCounts).toHaveBeenCalledTimes(1);
    await act(async () => { liefern(new Map([['r3', 1]])); });
    await waitFor(() => expect(ersteImTrend(container)).toHaveTextContent('Rezept 3'));
  });

  test('merkt sich je Nutzer: ein anderes Konto sieht den Stand des ersten nicht', async () => {
    const { getRecentRecipeViewCounts } = require('../utils/recipeCallsFirestore');
    getRecentRecipeViewCounts.mockResolvedValue(new Map([['r2', 1]]));
    const erster = render(<Startseite currentUser={{ id: 'u1' }} recipes={mockRecipes} />);
    await waitFor(() => expect(ersteImTrend(erster.container)).toHaveTextContent('Rezept 2'));
    erster.unmount();

    getRecentRecipeViewCounts.mockReturnValue(new Promise(() => {}));
    const { container } = render(<Startseite currentUser={{ id: 'u2' }} recipes={mockRecipes} />);
    expect(imTrend(container).querySelector('.startseite-loading')).not.toBeNull();
    await act(async () => {});
  });
});
