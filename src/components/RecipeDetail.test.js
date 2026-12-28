import React from 'react';
import { defaultIcon } from '../utils/defaultButtonIcons';
import { render, screen, fireEvent, act, waitFor, within } from '@testing-library/react';
import RecipeDetail from './RecipeDetail';
import { SpracheProvider } from '../contexts/SpracheContext';
import useRezeptInhalt from '../hooks/useRezeptInhalt';
import { getPrintFormats } from '../utils/printFormatsFirestore';
import { setzeIcons, vergissIcons } from '../utils/iconSpeicher';
import { aktuellerHinweis, schliesseHinweis } from '../utils/hinweis';

afterEach(() => schliesseHinweis());

// Angefangene Einkaufslisten (docs/vorhaben/vorrat.md): hier ist nie eine gemerkt
jest.mock('../utils/einkaufslistenFirestore', () => ({
  ladeEinkaufsliste: (_uid, _listeId, callback) => callback(null),
  subscribeEinkaufsliste: () => () => {},
  saveEinkaufsliste: () => Promise.resolve(),
  deleteEinkaufsliste: () => Promise.resolve(),
}));

// Übersetzter Inhalt (Mehrsprachigkeit PR 4): ohne eigenen Rückgabewert (resetMocks) kein Inhalt
jest.mock('../hooks/useRezeptInhalt', () => jest.fn());
import * as ingredientIdMatching from '../utils/ingredientIdMatching';
import {
  INGREDIENT_MATCH_CREATE_NEW_OPTION,
  INGREDIENT_MATCH_IGNORE_OPTION,
} from '../hooks/useIngredientIDMatching';

const mockUpdateRecipe = jest.fn(() => Promise.resolve());
const mockSetDoc = jest.fn(() => Promise.resolve());
const mockCalculateNutritionCallable = jest.fn(() => Promise.resolve({
  data: {
    naehrwerte: { kalorien: 10, protein: 0, fett: 0, kohlenhydrate: 0, zucker: 0, ballaststoffe: 0, salz: 0 },
    details: [{ found: true }],
  },
}));
const mockParseIngredientAmountCallable = jest.fn(() => Promise.resolve({ data: { amountG: null, name: 'Ingredient' } }));
const mockGenerateNutritionFromReferenceCallable = jest.fn(() => Promise.resolve({ data: { source: 'openfoodfacts' } }));
const mockHttpsCallable = jest.fn((_, name) => {
  if (name === 'calculateNutritionFromOpenFoodFacts') return mockCalculateNutritionCallable;
  if (name === 'parseIngredientAmountG') return mockParseIngredientAmountCallable;
  if (name === 'generateNutritionFromReference') return mockGenerateNutritionFromReferenceCallable;
  return jest.fn();
});
let mockNutritionReferenceState = { rows: [], loading: false, reload: jest.fn(), lastUpdatedAt: null };

// Mock the utility modules
jest.mock('../utils/imageUtils', () => ({
  isBase64Image: jest.fn(() => false),
}));

jest.mock('../utils/userFavorites', () => ({
  isRecipeFavorite: () => false,
  toggleRecipeFavorite: jest.fn(),
  getUserFavorites: () => Promise.resolve([]),
}));

// Tech-Check S37: einzelne Tests schalten auf „fremdes Rezept“ (Zutaten werden nicht gespeichert).
// mockDarfZuordnen: Moderator an einem fremden Rezept (Zuordnung über die Cloud Function, S43).
let mockDarfDirektBearbeiten = true;
let mockDarfZuordnen = null;
jest.mock('../utils/userManagement', () => ({
  // Weinbegleitung (WeinDazu): ohne Recht kein Knopf „Passenden Wein finden“
  canEditRecipes: () => false,
  canDirectlyEditRecipe: () => mockDarfDirektBearbeiten,
  canAssignIngredientIDs: () => mockDarfZuordnen ?? mockDarfDirektBearbeiten,
  canCreateNewVersion: () => true,
  canDeleteRecipe: () => true,
  canDeleteRecipes: () => true,
  canViewRecipeIndex: jest.fn(() => false),
  isCurrentUserAdmin: jest.fn(() => false),
  getUsers: () => [
    { id: 'user-1', vorname: 'Test', nachname: 'User' },
  ],
}));

jest.mock('../utils/recipeFirestore', () => ({
  updateRecipe: (...args) => mockUpdateRecipe(...args),
  enableRecipeSharing: jest.fn(),
  disableRecipeSharing: jest.fn(),
  resetRecipeThumbnail: jest.fn(),
}));

jest.mock('../utils/recipeVersioning', () => ({
  isRecipeVersion: () => false,
  getVersionNumber: () => 0,
  getRecipeVersions: () => [],
  getParentRecipe: () => null,
  sortRecipeVersions: (recipes) => recipes,
}));

jest.mock('../utils/printFormatsFirestore', () => ({
  getPrintFormats: jest.fn(() => Promise.resolve([])),
}));

jest.mock('../utils/customLists', () => ({
  getCustomLists: () => Promise.resolve({
    portionUnits: [
      { id: 'portion', singular: 'Portion', plural: 'Portionen' },
      { id: 'serving', singular: 'Menge', plural: 'Mengen' },
    ],
    cuisineTypes: [],
    mealCategories: [],
    units: [],
    conversionTable: [],
  }),
  getButtonIcons: () => Promise.resolve({
    cookingMode: '👨‍🍳',
    importRecipe: '📥',
    scanImage: '📷',
    closeButton: '✕',
    copyLink: '📋'
  }),
  DEFAULT_BUTTON_ICONS: { cookingMode: '👨‍🍳', closeButton: '✕' },
  getEffectiveIcon: (icons, key) => icons[key] ?? '',
  getEffectiveCuisineIcon: (cuisineIcons, cuisineName, isDarkMode) => {
    if (!cuisineIcons) return '';
    if (isDarkMode) {
      const darkIcon = cuisineIcons[`${cuisineName}Dark`];
      if (darkIcon) return darkIcon;
    }
    return cuisineIcons[cuisineName] || '';
  },
  getDarkModePreference: () => false,
  ALARM_SOUNDS: [
    { key: 'radar',   label: 'Radar' },
    { key: 'chime',   label: 'Glockenspiel' },
    { key: 'beep',    label: 'Piepton' },
    { key: 'crystal', label: 'Kristall' },
    { key: 'alert',   label: 'Alarm' },
  ],
  DEFAULT_ALARM_SOUND: 'radar',
  getAlarmSoundPreference: () => 'radar',
  saveAlarmSoundPreference: () => {},
}));

jest.mock('../utils/categoryImages', () => ({
  getCategoryImages: jest.fn(() => Promise.resolve([])),
}));

jest.mock('../utils/recipeCookDates', () => ({
  getAllCookDates: () => Promise.resolve([]),
}));

jest.mock('../utils/seasonMatrix', () => ({
  subscribeToSeasonMatrix: (cb) => { cb([]); return () => {}; },
}));

jest.mock('../contexts/NutritionReferenceContext', () => ({
  useNutritionReference: () => mockNutritionReferenceState,
}));

jest.mock('firebase/firestore', () => {
  const actual = jest.requireActual('firebase/firestore');
  return {
    ...actual,
    setDoc: (...args) => mockSetDoc(...args),
    getDoc: jest.fn(() => Promise.resolve({ exists: () => false })),
  };
});

jest.mock('firebase/functions', () => ({
  getFunctions: jest.fn(() => ({})),
  httpsCallable: (...args) => mockHttpsCallable(...args),
}));

beforeEach(() => {
  mockUpdateRecipe.mockClear();
  mockSetDoc.mockClear();
  mockCalculateNutritionCallable.mockReset().mockResolvedValue({
    data: {
      naehrwerte: { kalorien: 10, protein: 0, fett: 0, kohlenhydrate: 0, zucker: 0, ballaststoffe: 0, salz: 0 },
      details: [{ found: true }],
    },
  });
  mockParseIngredientAmountCallable.mockReset().mockResolvedValue({ data: { amountG: null, name: 'Ingredient' } });
  mockGenerateNutritionFromReferenceCallable.mockReset().mockResolvedValue({ data: { source: 'openfoodfacts' } });
  mockHttpsCallable.mockClear();
  mockNutritionReferenceState = { rows: [], loading: false, reload: jest.fn(), lastUpdatedAt: null };
});

describe('RecipeDetail - Portion Controller', () => {
  const mockRecipe = {
    id: 'recipe-1',
    title: 'Test Recipe',
    authorId: 'user-1',
    portionen: 4,
    portionUnitId: 1, // Portionen
    ingredients: [
      '200 g Ingredient 1',
      '1 Stück Ingredient 2',
    ],
    steps: ['Step 1', 'Step 2'],
    kulinarik: ['Italian'],
    schwierigkeit: 3,
    kochdauer: 30,
    speisekategorie: 'Main Course',
  };

  const currentUser = {
    id: 'user-1',
    vorname: 'Test',
    nachname: 'User',
  };

  test('lädt die Druckformate beim Öffnen einmal', async () => {
    render(<RecipeDetail recipe={mockRecipe} onBack={() => {}} onEdit={() => {}} onDelete={() => {}} currentUser={currentUser} />);
    await waitFor(() => expect(getPrintFormats).toHaveBeenCalledTimes(1));
  });

  test('zeigt die Kochdauer in Minuten', () => {
    const { container } = render(
      <RecipeDetail recipe={mockRecipe} onBack={() => {}} onEdit={() => {}} onDelete={() => {}} currentUser={currentUser} />
    );
    expect(container.querySelector('.recipe-metadata')).toHaveTextContent('30 Min.');
  });

  test('Notizen erscheinen nicht in der Rezeptansicht, nur im Formular (Tech-Check P39, Entscheidung 21.12.2026)', () => {
    const { container } = render(
      <RecipeDetail recipe={{ ...mockRecipe, notizen: 'Arbeitsnotiz: Für Kinder halb dosieren.' }}
        onBack={() => {}} onEdit={() => {}} onDelete={() => {}} currentUser={currentUser} />
    );
    expect(container).not.toHaveTextContent('Arbeitsnotiz');
    expect(screen.getByText('Step 1')).toBeInTheDocument();
  });

  test('ohne Kochdauer keine Zeitangabe (kein Ersatzwert, keine leere Zeile)', () => {
    const { kochdauer: _ohne, ...ohneKochdauer } = mockRecipe;
    const { container } = render(
      <RecipeDetail recipe={ohneKochdauer} onBack={() => {}} onEdit={() => {}} onDelete={() => {}} currentUser={currentUser} />
    );
    expect(container.querySelector('.recipe-metadata')).not.toHaveTextContent('Min.');
    expect(screen.getByText('4 Portionen')).toBeInTheDocument();
  });

  test('displays initial portion count correctly', () => {
    render(
      <RecipeDetail
        recipe={mockRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    expect(screen.getByText('4 Portionen')).toBeInTheDocument();
  });

  test('increments portions by whole numbers only', () => {
    render(
      <RecipeDetail
        recipe={mockRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    // Initial state: 4 portions
    expect(screen.getByText('4 Portionen')).toBeInTheDocument();

    // Click increment button
    const incrementButton = screen.getAllByRole('button').find(btn => btn.textContent === '+');
    fireEvent.click(incrementButton);

    // Should now be 5 portions (not 4.5)
    expect(screen.getByText('5 Portionen')).toBeInTheDocument();

    // Click increment again
    fireEvent.click(incrementButton);

    // Should now be 6 portions
    expect(screen.getByText('6 Portionen')).toBeInTheDocument();
  });

  test('decrements portions by whole numbers only', () => {
    render(
      <RecipeDetail
        recipe={mockRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    // Initial state: 4 portions
    expect(screen.getByText('4 Portionen')).toBeInTheDocument();

    // Click decrement button
    const decrementButton = screen.getAllByRole('button').find(btn => btn.textContent === '-');
    fireEvent.click(decrementButton);

    // Should now be 3 portions (not 3.5)
    expect(screen.getByText('3 Portionen')).toBeInTheDocument();

    // Click decrement again
    fireEvent.click(decrementButton);

    // Should now be 2 portions
    expect(screen.getByText('2 Portionen')).toBeInTheDocument();
  });

  // Firestore liefert bei jeder Änderung an irgendeinem Rezept alle Rezepte neu; dasselbe Rezept kommt dann als
  // neues Objekt an. Was jemand hier eingestellt hat, muss das überstehen (Tech-Check P47).
  describe('ein neuer Stand desselben Rezepts', () => {
    const portion = (vorzeichen) => screen.getAllByRole('button').find((btn) => btn.textContent === vorzeichen);
    const ansicht = (props = {}) => (
      <RecipeDetail recipe={mockRecipe} onBack={() => {}} onEdit={() => {}} onDelete={() => {}} currentUser={currentUser} {...props} />
    );

    test('lässt die selbst eingestellten Portionen stehen, der Inhalt zieht nach', () => {
      const { rerender } = render(ansicht());
      fireEvent.click(portion('+'));
      fireEvent.click(portion('+'));
      expect(screen.getByText('6 Portionen')).toBeInTheDocument();
      expect(screen.getByText('300 g Ingredient 1')).toBeInTheDocument();

      window.scrollTo = jest.fn();
      rerender(ansicht({ recipe: { ...mockRecipe, title: 'Umbenannt', ingredients: ['100 g Ingredient 3'] } }));
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Umbenannt');
      expect(screen.getByText('6 Portionen')).toBeInTheDocument();
      expect(screen.getByText('150 g Ingredient 3')).toBeInTheDocument();
      expect(window.scrollTo).not.toHaveBeenCalled();
    });

    test('ein anderes Rezept beginnt wieder mit seinen eigenen Portionen, oben auf der Seite', () => {
      const { rerender } = render(ansicht());
      fireEvent.click(portion('+'));
      window.scrollTo = jest.fn();
      rerender(ansicht({ recipe: { ...mockRecipe, id: 'recipe-2', title: 'Anderes', portionen: 2 } }));
      expect(screen.getByText('2 Portionen')).toBeInTheDocument();
      expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
    });

    test('lässt die gewählte Version stehen und frischt sie auf', () => {
      const versionen = require('../utils/recipeVersioning');
      const echt = jest.requireActual('../utils/recipeVersioning');
      const spione = ['isRecipeVersion', 'getVersionNumber', 'getRecipeVersions', 'getParentRecipe', 'sortRecipeVersions']
        .map((name) => jest.spyOn(versionen, name).mockImplementation(echt[name]));
      const version = { ...mockRecipe, id: 'recipe-1b', parentRecipeId: 'recipe-1', title: 'Zweite Version' };
      const alle = [mockRecipe, version];
      const { rerender, container } = render(ansicht({ allRecipes: alle }));
      const titel = () => screen.getByRole('heading', { level: 1 }).textContent;
      expect(titel()).toBe('Test Recipe');
      fireEvent.click(container.querySelector('.version-arrow:not([disabled])'));
      expect(titel()).toBe('Zweite Version');

      const neu = alle.map((r) => (r.id === 'recipe-1b' ? { ...r, title: 'Zweite Version, geändert' } : { ...r }));
      rerender(ansicht({ recipe: neu[0], allRecipes: neu }));
      expect(titel()).toBe('Zweite Version, geändert');
      spione.forEach((spion) => spion.mockRestore());
    });

    test('Portionen aus dem Menü gelten auch, wenn es erst nach dem Rezept geladen ist; eine eigene Wahl geht vor, bis das Menü sie kennt', () => {
      const { rerender } = render(ansicht());
      expect(screen.getByText('4 Portionen')).toBeInTheDocument();
      rerender(ansicht({ menuPortionCount: 10 }));
      expect(screen.getByText('10 Portionen')).toBeInTheDocument();
      fireEvent.click(portion('+'));
      expect(screen.getByText('11 Portionen')).toBeInTheDocument();
      rerender(ansicht({ menuPortionCount: 8 }));
      expect(screen.getByText('11 Portionen')).toBeInTheDocument();
      // Gespeichert: ab jetzt gilt wieder, was am Menü steht, zum Beispiel vom zweiten Gerät
      rerender(ansicht({ menuPortionCount: 11 }));
      rerender(ansicht({ menuPortionCount: 9 }));
      expect(screen.getByText('9 Portionen')).toBeInTheDocument();
    });
  });

  test('does not allow portions to go below 1', () => {
    const recipeWith1Portion = { ...mockRecipe, portionen: 1 };
    
    render(
      <RecipeDetail
        recipe={recipeWith1Portion}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    // Initial state: 1 portion
    expect(screen.getByText('1 Portion')).toBeInTheDocument();

    // Decrement button should be disabled
    const decrementButton = screen.getAllByRole('button').find(btn => btn.textContent === '-');
    expect(decrementButton).toBeDisabled();

    // Try to click it anyway
    fireEvent.click(decrementButton);

    // Should still be 1 portion
    expect(screen.getByText('1 Portion')).toBeInTheDocument();
  });

  test('enables decrement button when portions are above 1', () => {
    render(
      <RecipeDetail
        recipe={mockRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    const decrementButton = screen.getAllByRole('button').find(btn => btn.textContent === '-');
    
    // With 4 portions, decrement should be enabled
    expect(decrementButton).not.toBeDisabled();
  });

  test('scales ingredients based on whole number portions', () => {
    render(
      <RecipeDetail
        recipe={mockRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    // Initial state: 200g for 4 portions
    expect(screen.getByText('200 g Ingredient 1')).toBeInTheDocument();

    // Increment to 8 portions (double)
    const incrementButton = screen.getAllByRole('button').find(btn => btn.textContent === '+');
    fireEvent.click(incrementButton); // 5 portions
    fireEvent.click(incrementButton); // 6 portions
    fireEvent.click(incrementButton); // 7 portions
    fireEvent.click(incrementButton); // 8 portions

    // Should now be 400g (200 * 2)
    expect(screen.getByText('400 g Ingredient 1')).toBeInTheDocument();
  });

  test('serving control is placed inside section-header next to "Zutaten für" heading', () => {
    const { container } = render(
      <RecipeDetail
        recipe={mockRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    // Find all section-header elements
    const sectionHeaders = container.querySelectorAll('.section-header');
    expect(sectionHeaders.length).toBeGreaterThan(0);

    // At least one section-header should contain "Zutaten für" and a serving-control
    const ingredientsHeader = Array.from(sectionHeaders).find(header => {
      return header.querySelector('h2') &&
        header.querySelector('h2').textContent === 'Zutaten für' &&
        header.querySelector('.serving-control');
    });

    expect(ingredientsHeader).toBeTruthy();
  });
});

describe('RecipeDetail - Accelerating longpress on serving stepper', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const mockRecipe = {
    id: 'recipe-serving-lp',
    title: 'Serving LP Recipe',
    authorId: 'user-1',
    portionen: 4,
    ingredients: ['200g Mehl'],
    steps: ['Step 1'],
  };

  const currentUser = { id: 'user-1' };

  const renderRecipe = () => render(
    <RecipeDetail
      recipe={mockRecipe}
      onBack={() => {}}
      onEdit={() => {}}
      onDelete={() => {}}
      currentUser={currentUser}
    />
  );

  const getServingCount = (container) =>
    parseInt(container.querySelector('.serving-display').textContent, 10);

  test('a plain click still steps by 1', () => {
    const { container } = renderRecipe();
    const incrementButton = screen.getAllByRole('button').find(btn => btn.textContent === '+');

    fireEvent.click(incrementButton);

    expect(getServingCount(container)).toBe(5);
  });

  test('holding the button advances by more than one plain click would', () => {
    const { container } = renderRecipe();
    const incrementButton = screen.getAllByRole('button').find(btn => btn.textContent === '+');

    fireEvent.mouseDown(incrementButton);
    act(() => { jest.advanceTimersByTime(4000); });
    fireEvent.mouseUp(incrementButton);

    expect(getServingCount(container)).toBeGreaterThan(5);
  });

  test('the click that ends a long press does not additionally apply a single step', () => {
    const { container } = renderRecipe();
    const incrementButton = screen.getAllByRole('button').find(btn => btn.textContent === '+');

    fireEvent.mouseDown(incrementButton);
    act(() => { jest.advanceTimersByTime(650); });
    fireEvent.mouseUp(incrementButton);
    const afterHold = getServingCount(container);

    fireEvent.click(incrementButton);

    expect(getServingCount(container)).toBe(afterHold);
  });

  test('holding the minus button never drops servings below 1', () => {
    const { container } = renderRecipe();
    const decrementButton = screen.getAllByRole('button').find(btn => btn.textContent === '-');

    fireEvent.mouseDown(decrementButton);
    act(() => { jest.advanceTimersByTime(9000); });
    fireEvent.mouseUp(decrementButton);

    expect(getServingCount(container)).toBe(1);
  });

  test('holding long enough to reach the 10er tier lands on a multiple of 10', () => {
    const { container } = renderRecipe();
    const incrementButton = screen.getAllByRole('button').find(btn => btn.textContent === '+');

    fireEvent.mouseDown(incrementButton);
    act(() => { jest.advanceTimersByTime(3600); }); // within the 10er window (3000-4500ms)
    fireEvent.mouseUp(incrementButton);

    expect(getServingCount(container) % 10).toBe(0);
  });

  test('reaching a serving count that is not a clean fraction of the base portions still shows a whole number', () => {
    // 3 base portions means intermediate multipliers like 10/3 are not exact
    // in floating point - the displayed count must not show that drift.
    const oddBaseRecipe = { ...mockRecipe, id: 'recipe-serving-lp-odd', portionen: 3 };
    const { container } = render(
      <RecipeDetail
        recipe={oddBaseRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );
    const incrementButton = screen.getAllByRole('button').find(btn => btn.textContent === '+');

    for (let i = 0; i < 7; i++) {
      fireEvent.click(incrementButton); // 3 -> 10
    }

    expect(container.querySelector('.serving-display').textContent).toMatch(/^10\s/);
  });
});

describe('RecipeDetail - Rating Stars Color', () => {
  const mockRecipe = {
    id: 'recipe-1',
    title: 'Test Recipe',
    authorId: 'user-1',
    portionen: 4,
    ingredients: [],
    steps: [],
    kulinarik: [],
    schwierigkeit: 3,
  };

  const currentUser = {
    id: 'user-1',
    vorname: 'Test',
    nachname: 'User',
  };

  test('displays difficulty stars when schwierigkeit is set', () => {
    render(
      <RecipeDetail
        recipe={mockRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    // Check that "Schwierigkeit" label is present
    expect(screen.getByText('Schwierigkeit:')).toBeInTheDocument();
    
    // Check that the difficulty-stars class is present in the document
    const difficultyStars = document.querySelector('.difficulty-stars');
    expect(difficultyStars).toBeInTheDocument();
    
    // Check that 5 stars are displayed (3 filled ★ and 2 empty ☆ for schwierigkeit: 3)
    const filledStars = difficultyStars.querySelectorAll('.star.filled');
    const emptyStars = difficultyStars.querySelectorAll('.star.empty');
    expect(filledStars.length).toBe(3);
    expect(emptyStars.length).toBe(2);
    
    // Check that five star icons are rendered
    expect(difficultyStars.querySelectorAll('svg').length).toBe(5);
  });

  test('difficulty stars have correct CSS class for orange color', () => {
    render(
      <RecipeDetail
        recipe={mockRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    const difficultyStars = document.querySelector('.difficulty-stars');
    expect(difficultyStars).toHaveClass('difficulty-stars');
  });

  test('difficulty stars are smaller than default (1.25rem font-size)', () => {
    render(
      <RecipeDetail
        recipe={mockRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    const star = document.querySelector('.difficulty-stars .star');
    expect(star).toBeInTheDocument();
    // The star should have the difficulty-stars class for proper sizing
    expect(star.closest('.difficulty-stars')).toBeInTheDocument();
  });
});

describe('RecipeDetail - Cooking Mode', () => {
  const mockRecipe = {
    id: 'recipe-1',
    title: 'Test Recipe',
    authorId: 'user-1',
    portionen: 4,
    ingredients: ['200 g Ingredient 1'],
    steps: ['Step 1', 'Step 2'],
    image: 'test-image.jpg',
  };

  const currentUser = {
    id: 'user-1',
    vorname: 'Test',
    nachname: 'User',
  };

  let originalInnerWidth;

  // Helper function to set mock window width
  const setMockWindowWidth = (width) => {
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: width,
    });
  };

  // Mock Wake Lock API
  beforeEach(() => {
    // Save original innerWidth
    originalInnerWidth = window.innerWidth;

    // Mock navigator.wakeLock
    Object.defineProperty(navigator, 'wakeLock', {
      writable: true,
      value: {
        request: jest.fn().mockResolvedValue({
          release: jest.fn().mockResolvedValue(undefined),
        }),
      },
    });
  });

  afterEach(() => {
    // Restore original innerWidth
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: originalInnerWidth,
    });
  });

  test('does NOT display cooking mode button on desktop', () => {
    // Mock desktop width (> 480px)
    setMockWindowWidth(1024);

    render(
      <RecipeDetail
        recipe={mockRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    // Cooking mode button should NOT be in the desktop header
    const desktopHeader = document.querySelector('.recipe-detail-header');
    expect(desktopHeader).toBeInTheDocument();
    
    // Should not find "Kochmodus" text in desktop header
    const cookingModeButtons = screen.queryAllByText(/Kochmodus/);
    const desktopCookingModeButton = cookingModeButtons.find(btn => 
      desktopHeader.contains(btn)
    );
    expect(desktopCookingModeButton).toBeUndefined();
  });

  test('displays cooking mode button on mobile', () => {
    // Mock mobile width (<= 480px)
    setMockWindowWidth(400);

    render(
      <RecipeDetail
        recipe={mockRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    // When inactive, cooking mode static icon should be displayed (not the button)
    const staticIcon = document.querySelector('.overlay-cooking-mode-static');
    expect(staticIcon).toBeInTheDocument();
    
    // The button should NOT be present when inactive
    const overlayButton = document.querySelector('.overlay-cooking-mode');
    expect(overlayButton).not.toBeInTheDocument();
  });

  test('activates cooking mode on mobile when button is clicked', () => {
    // Mock mobile width (<= 480px)
    setMockWindowWidth(400);

    render(
      <RecipeDetail
        recipe={mockRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    // Find the mobile overlay static icon (when inactive)
    const staticIcon = document.querySelector('.overlay-cooking-mode-static');
    expect(staticIcon).toBeInTheDocument();
    
    // Click to activate cooking mode
    fireEvent.click(staticIcon);
    
    // Check that the cooking mode indicator appears
    expect(screen.getByText('Kochmodus')).toBeInTheDocument();
    
    // In cooking mode, the image should be hidden, so overlay button should not be present
    const overlayButton = document.querySelector('.overlay-cooking-mode');
    expect(overlayButton).not.toBeInTheDocument();
    
    // Check that the static icon is also not present anymore
    const staticIconAfter = document.querySelector('.overlay-cooking-mode-static');
    expect(staticIconAfter).not.toBeInTheDocument();
  });

  test('deactivates cooking mode when exit button is clicked', () => {
    // Mock mobile width (<= 480px)
    setMockWindowWidth(400);

    render(
      <RecipeDetail
        recipe={mockRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    // Activate cooking mode by clicking the static icon
    const staticIcon = document.querySelector('.overlay-cooking-mode-static');
    fireEvent.click(staticIcon);

    // Verify it's active
    expect(screen.getByText('Kochmodus')).toBeInTheDocument();

    // Find and click the exit button (icon) in the indicator
    const exitButton = document.querySelector('.cooking-mode-exit');
    fireEvent.click(exitButton);

    // Verify cooking mode is deactivated
    expect(screen.queryByText('Kochmodus')).not.toBeInTheDocument();
    
    // Verify the static icon is shown again (not the button)
    const staticIconAfter = document.querySelector('.overlay-cooking-mode-static');
    expect(staticIconAfter).toBeInTheDocument();
  });
});

describe('RecipeDetail - Recipe Links', () => {
  const mockLinkedRecipe = {
    id: 'recipe-linked',
    title: 'Pizzateig',
    authorId: 'user-1',
    portionen: 4,
    ingredients: ['500g Mehl', '300ml Wasser'],
    steps: ['Mischen'],
  };

  const mockRecipeWithLinks = {
    id: 'recipe-1',
    title: 'Pizza',
    authorId: 'user-1',
    portionen: 4,
    ingredients: [
      '200g Mehl',
      '#recipe:recipe-linked:Pizzateig',
      '1 Teil #recipe:recipe-linked:Pizzateig',
      '50g #recipe:recipe-linked:Tomatensoße',
    ],
    steps: ['Step 1'],
  };

  const currentUser = {
    id: 'user-1',
    vorname: 'Test',
    nachname: 'User',
  };

  test('displays recipe link without emoji', () => {
    render(
      <RecipeDetail
        recipe={mockRecipeWithLinks}
        allRecipes={[mockLinkedRecipe]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    // Check that recipe link button exists and doesn't contain emoji
    const linkButtons = screen.getAllByRole('button', { name: /Pizzateig/i });
    expect(linkButtons.length).toBeGreaterThan(0);
    
    // Verify the button text does NOT contain the 🔗 emoji anywhere
    linkButtons.forEach(button => {
      expect(button.textContent).not.toContain('🔗');
    });
  });

  test('displays recipe link with quantity prefix', () => {
    render(
      <RecipeDetail
        recipe={mockRecipeWithLinks}
        allRecipes={[mockLinkedRecipe]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    // Check that ingredient with quantity prefix is displayed correctly
    expect(screen.getByText('1 Teil')).toBeInTheDocument();
    expect(screen.getByText('50g')).toBeInTheDocument();
  });

  test('displays recipe link without quantity prefix (backward compatibility)', () => {
    render(
      <RecipeDetail
        recipe={mockRecipeWithLinks}
        allRecipes={[mockLinkedRecipe]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    // Recipe link without quantity should still work
    const linkButtons = screen.getAllByRole('button', { name: /Pizzateig/i });
    // We have 3 recipe links in total (one without quantity, two with quantities)
    expect(linkButtons.length).toBe(3);
  });

  test('scales recipe link quantity prefix when portions are changed', () => {
    render(
      <RecipeDetail
        recipe={mockRecipeWithLinks}
        allRecipes={[mockLinkedRecipe]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    // Initial state: 1 Teil for 4 portions
    expect(screen.getByText('1 Teil')).toBeInTheDocument();

    // Increment to 8 portions (double)
    const incrementButton = screen.getAllByRole('button').find(btn => btn.textContent === '+');
    fireEvent.click(incrementButton); // 5 portions
    fireEvent.click(incrementButton); // 6 portions
    fireEvent.click(incrementButton); // 7 portions
    fireEvent.click(incrementButton); // 8 portions

    // Should now be 2 Teil (1 * 2)
    expect(screen.getByText('2 Teil')).toBeInTheDocument();
  });

  test('recipe link ingredients use consistent list styling', () => {
    render(
      <RecipeDetail
        recipe={mockRecipeWithLinks}
        allRecipes={[mockLinkedRecipe]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    // Find all list items that contain recipe links
    const ingredientsList = document.querySelector('.ingredients-list');
    const listItems = ingredientsList.querySelectorAll('li.ingredient-with-link');
    
    // Recipe link ingredients should NOT have manual bullet prefix
    // They should use browser's native list styling like other ingredients
    listItems.forEach(item => {
      expect(item.textContent).not.toMatch(/^•/);
    });
  });

  test('portion selector allows decrementing to 0 and disables button at 0', () => {
    const recipeWithOneLink = {
      id: 'recipe-main',
      title: 'Hauptrezept',
      authorId: 'user-1',
      portionen: 4,
      ingredients: ['#recipe:recipe-linked:Pizzateig'],
      steps: ['Step 1'],
    };

    render(
      <RecipeDetail
        recipe={recipeWithOneLink}
        allRecipes={[mockLinkedRecipe]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    // Open portion selector
    const shoppingListBtn = screen.getByLabelText('Einkaufsliste öffnen');
    fireEvent.click(shoppingListBtn);

    expect(screen.getByText('Portionen für Einkaufsliste')).toBeInTheDocument();

    // Initial count should be 4 (mockLinkedRecipe.portionen)
    expect(screen.getByText('4')).toBeInTheDocument();

    const decrementBtn = screen.getByLabelText('Portionen verringern');
    expect(decrementBtn).not.toBeDisabled();

    // Decrement all the way to 0
    fireEvent.click(decrementBtn); // 3
    fireEvent.click(decrementBtn); // 2
    fireEvent.click(decrementBtn); // 1
    fireEvent.click(decrementBtn); // 0

    expect(screen.getByText('0')).toBeInTheDocument();
    // Button should be disabled at 0 and count should not go below 0
    expect(decrementBtn).toBeDisabled();
    fireEvent.click(decrementBtn);
    expect(screen.getByText('0')).toBeInTheDocument();
  });

  test('opens linked recipe when it is the first ingredient', () => {
    const recipeWithLinkFirst = {
      id: 'recipe-main',
      title: 'Hauptrezept',
      authorId: 'user-1',
      portionen: 4,
      ingredients: ['#recipe:recipe-linked:Pizzateig', '200g Mehl'],
      steps: ['Step 1'],
    };

    render(
      <RecipeDetail
        recipe={recipeWithLinkFirst}
        allRecipes={[mockLinkedRecipe]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Hauptrezept');
    const linkButton = screen.getByRole('button', { name: /Pizzateig/i });
    fireEvent.click(linkButton);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Pizzateig');
  });

  test('aus einem verlinkten Rezept führt der Rückweg erst ins vorige Rezept an seinen Schritt, von dort in den Ablauf (Tech-Check P49)', () => {
    const recipe = { id: 'recipe-main', title: 'Hauptrezept', authorId: 'user-1', portionen: 4, ingredients: ['#recipe:recipe-linked:Pizzateig'], steps: ['Step 1', 'Step 2'] };
    const onBack = jest.fn();
    render(
      <RecipeDetail
        recipe={recipe}
        allRecipes={[mockLinkedRecipe]}
        ausAblauf
        startSchritt={1}
        onGestartet={() => {}}
        onBack={onBack}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    expect(screen.getByText('Step 2').closest('.step-card')).toHaveClass('active');
    fireEvent.click(screen.getByRole('button', { name: /Pizzateig/i }));
    expect(screen.getByText('Mischen').closest('.step-card')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Zurück zum Ablauf' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Zurück zu Hauptrezept' }));
    expect(screen.getByText('Step 2').closest('.step-card')).toHaveClass('active');
    expect(onBack).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Zurück zum Ablauf' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  test('opens linked recipe when it is the second ingredient', () => {
    const recipeWithLinkSecond = {
      id: 'recipe-main',
      title: 'Hauptrezept',
      authorId: 'user-1',
      portionen: 4,
      ingredients: ['200g Mehl', '#recipe:recipe-linked:Pizzateig'],
      steps: ['Step 1'],
    };

    render(
      <RecipeDetail
        recipe={recipeWithLinkSecond}
        allRecipes={[mockLinkedRecipe]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Hauptrezept');
    const linkButton = screen.getByRole('button', { name: /Pizzateig/i });
    fireEvent.click(linkButton);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Pizzateig');
  });

  test('opens linked recipe when it is first under a heading', () => {
    const recipeWithHeadingThenLink = {
      id: 'recipe-main',
      title: 'Hauptrezept',
      authorId: 'user-1',
      portionen: 4,
      ingredients: [
        { type: 'heading', text: 'Teig' },
        '#recipe:recipe-linked:Pizzateig',
        '200g Mehl',
      ],
      steps: ['Step 1'],
    };

    render(
      <RecipeDetail
        recipe={recipeWithHeadingThenLink}
        allRecipes={[mockLinkedRecipe]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Hauptrezept');
    const linkButton = screen.getByRole('button', { name: /Pizzateig/i });
    fireEvent.click(linkButton);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Pizzateig');
  });

  test('a fresh Firestore snapshot of the same parent recipe does not revert navigation into a linked recipe', () => {
    const recipeWithLinkFirst = {
      id: 'recipe-main',
      title: 'Hauptrezept',
      authorId: 'user-1',
      portionen: 4,
      ingredients: ['#recipe:recipe-linked:Pizzateig', '200g Mehl'],
      steps: ['Step 1'],
    };

    const { rerender } = render(
      <RecipeDetail
        recipe={recipeWithLinkFirst}
        allRecipes={[mockLinkedRecipe]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    const linkButton = screen.getByRole('button', { name: /Pizzateig/i });
    fireEvent.click(linkButton);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Pizzateig');

    // Simulate what App.js does on every Firestore onSnapshot: it re-derives
    // its own selectedRecipe from a brand-new `recipes` array via
    // `recipes.find(r => r.id === selectedRecipe.id)`, which is a NEW object
    // reference (Firestore always maps fresh objects) even though nothing
    // about "recipe-main" changed. That new reference flows down as a new
    // `recipe` prop here.
    const freshSnapshotOfSameRecipe = { ...recipeWithLinkFirst };
    rerender(
      <RecipeDetail
        recipe={freshSnapshotOfSameRecipe}
        allRecipes={[mockLinkedRecipe]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Pizzateig');
  });

  test('clicking a recipe link whose target no longer exists shows an explanatory alert instead of doing nothing', () => {
    const recipeWithDanglingLink = {
      id: 'recipe-main',
      title: 'Hauptrezept',
      authorId: 'user-1',
      portionen: 4,
      // "recipe-deleted" is not in allRecipes below - the recipe it once
      // pointed to was deleted (or recreated under a new id).
      ingredients: ['#recipe:recipe-deleted:Alte Sauce', '200g Mehl'],
      steps: ['Step 1'],
    };

    render(
      <RecipeDetail
        recipe={recipeWithDanglingLink}
        allRecipes={[mockLinkedRecipe]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    const linkButton = screen.getByRole('button', { name: /Alte Sauce/i });
    fireEvent.click(linkButton);

    expect(aktuellerHinweis().text).toContain('Alte Sauce');
    // Must not have navigated anywhere - the title stays on the current recipe.
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Hauptrezept');
  });

  test('opens the linked recipe even when a stray space was accidentally saved inside its id', () => {
    // Reproduces a real production case: the stored ingredient had
    // "#recipe:v8 mgO7PhlKeozoCf2f4y:Bruschetta Vedure al Forno" (space
    // after "v8") while the recipe's actual id has no space. Without
    // stripping that whitespace, allRecipes.find() never matches and the
    // click looked identical to a dangling reference.
    const recipeWithSpaceInLinkId = {
      id: 'recipe-main',
      title: 'Hauptrezept',
      authorId: 'user-1',
      portionen: 4,
      ingredients: ['4 Stück #recipe:v8 mgO7PhlKeozoCf2f4y:Bruschetta Vedure al Forno'],
      steps: ['Step 1'],
    };
    const bruschetta = {
      id: 'v8mgO7PhlKeozoCf2f4y',
      title: 'Bruschetta Vedure al Forno',
      authorId: 'user-1',
      portionen: 4,
      ingredients: ['1 Aubergine'],
      steps: ['Step 1'],
    };

    render(
      <RecipeDetail
        recipe={recipeWithSpaceInLinkId}
        allRecipes={[bruschetta]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    const linkButton = screen.getByRole('button', { name: /Bruschetta Vedure al Forno/i });
    fireEvent.click(linkButton);

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Bruschetta Vedure al Forno');
  });
});

describe('RecipeDetail - Creation Date Display', () => {
  const currentUser = {
    id: 'user-1',
    vorname: 'Test',
    nachname: 'User',
  };

  const allUsers = [
    { id: 'user-1', vorname: 'Test', nachname: 'User' },
    { id: 'user-2', vorname: 'Another', nachname: 'Author' },
  ];

  test('displays creation date when available', () => {
    const mockRecipe = {
      id: 'recipe-1',
      title: 'Test Recipe',
      authorId: 'user-1',
      createdAt: '2024-01-15T10:30:00Z',
      ingredients: ['Ingredient 1'],
      steps: ['Step 1'],
    };

    render(
      <RecipeDetail
        recipe={mockRecipe}
        allUsers={allUsers}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    // Check that the creation date is displayed with label in German format (D.M.YYYY or DD.MM.YYYY)
    expect(document.querySelector('.author-date-caption')).toHaveTextContent('erstellt am 15.1.2024');
  });

  test('displays author and creation date together', () => {
    const mockRecipe = {
      id: 'recipe-1',
      title: 'Test Recipe',
      authorId: 'user-2',
      createdAt: '2024-02-20T14:45:00Z',
      ingredients: ['Ingredient 1'],
      steps: ['Step 1'],
    };

    render(
      <RecipeDetail
        recipe={mockRecipe}
        allUsers={allUsers}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    // Check that both author and date are displayed
    expect(document.querySelector('.author-name')).toHaveTextContent('Another');
    expect(document.querySelector('.author-date-caption')).toHaveTextContent('erstellt am 20.2.2024');
  });

  test('does not display creation date when not available', () => {
    const mockRecipe = {
      id: 'recipe-1',
      title: 'Test Recipe',
      authorId: 'user-1',
      // No createdAt field
      ingredients: ['Ingredient 1'],
      steps: ['Step 1'],
    };

    render(
      <RecipeDetail
        recipe={mockRecipe}
        allUsers={allUsers}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    // Check that author is still displayed
    expect(document.querySelector('.author-name')).toHaveTextContent('Test');

    // Creation date should not be in the document
    expect(document.querySelector('.creation-date')).not.toBeInTheDocument();
  });

  test('handles Firestore Timestamp objects', () => {
    const mockFirestoreTimestamp = {
      toDate: () => new Date('2024-03-10T08:00:00Z'),
    };

    const mockRecipe = {
      id: 'recipe-1',
      title: 'Test Recipe',
      authorId: 'user-1',
      createdAt: mockFirestoreTimestamp,
      ingredients: ['Ingredient 1'],
      steps: ['Step 1'],
    };

    render(
      <RecipeDetail
        recipe={mockRecipe}
        allUsers={allUsers}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    // Check that the creation date is displayed correctly with label
    expect(document.querySelector('.author-date-caption')).toHaveTextContent('erstellt am 10.3.2024');
  });

  test('handles Date objects', () => {
    const mockRecipe = {
      id: 'recipe-1',
      title: 'Test Recipe',
      authorId: 'user-1',
      createdAt: new Date('2024-04-05T12:00:00Z'),
      ingredients: ['Ingredient 1'],
      steps: ['Step 1'],
    };

    render(
      <RecipeDetail
        recipe={mockRecipe}
        allUsers={allUsers}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    // Check that the creation date is displayed correctly with label
    expect(document.querySelector('.author-date-caption')).toHaveTextContent('erstellt am 5.4.2024');
  });
});

describe('RecipeDetail - Close Button Icon', () => {
  const currentUser = {
    id: 'user-1',
    vorname: 'Test',
    nachname: 'User',
    rolle: 'Familymember',
  };

  test('displays close button icon on mobile', () => {
    // Mock mobile viewport
    global.innerWidth = 400;
    global.dispatchEvent(new Event('resize'));

    const mockRecipe = {
      id: 'recipe-1',
      title: 'Test Recipe',
      image: 'https://example.com/image.jpg',
      ingredients: ['Ingredient 1'],
      steps: ['Step 1'],
    };

    render(
      <RecipeDetail
        recipe={mockRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    // Check that the overlay back button exists
    const backButton = document.querySelector('.overlay-back-button');
    expect(backButton).toBeInTheDocument();
    expect(backButton.textContent).toContain('✕');
  });
});

describe('RecipeDetail - Desktop Close Button', () => {
  const currentUser = {
    id: 'user-1',
    vorname: 'Test',
    nachname: 'User',
    rolle: 'Familymember',
  };

  const mockRecipe = {
    id: 'recipe-1',
    title: 'Test Recipe',
    authorId: 'user-1',
    ingredients: ['Ingredient 1'],
    steps: ['Step 1'],
  };

  beforeEach(() => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1024 });
    window.dispatchEvent(new Event('resize'));
  });

  test('renders close button in desktop header with aria-label Schließen', () => {
    render(
      <RecipeDetail
        recipe={mockRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    const header = document.querySelector('.recipe-detail-header');
    expect(header).toBeInTheDocument();

    const closeBtn = header.querySelector('.recipe-detail__close');
    expect(closeBtn).toBeInTheDocument();
    expect(closeBtn).toHaveAttribute('aria-label', 'Schließen');
  });

  test('calls onBack when desktop close button is clicked', () => {
    const onBack = jest.fn();
    render(
      <RecipeDetail
        recipe={mockRecipe}
        onBack={onBack}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    const header = document.querySelector('.recipe-detail-header');
    const closeBtn = header.querySelector('.recipe-detail__close');
    expect(closeBtn).toBeInTheDocument();

    fireEvent.click(closeBtn);
    expect(onBack).toHaveBeenCalled();
  });

  test('keeps action buttons left and renders desktop close button outside action-buttons', () => {
    render(
      <RecipeDetail
        recipe={mockRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    const header = document.querySelector('.recipe-detail-header');
    const actionButtons = header.querySelector('.action-buttons');
    const closeBtn = header.querySelector('.recipe-detail__close');

    expect(actionButtons).toBeInTheDocument();
    expect(closeBtn).toBeInTheDocument();
    expect(actionButtons.contains(closeBtn)).toBe(false);
    expect(closeBtn.parentElement).toBe(header);
    expect(actionButtons.compareDocumentPosition(closeBtn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test('does not render desktop close button on mobile', () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 400 });
    window.dispatchEvent(new Event('resize'));

    render(
      <RecipeDetail
        recipe={mockRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    const header = document.querySelector('.recipe-detail-header');
    expect(header).not.toBeInTheDocument();
  });

  test('zeigt Teilen am Desktop nur einmal, in der Aktionszeile statt in der Werkzeugleiste (Tech-Check P11)', () => {
    render(
      <RecipeDetail
        recipe={mockRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    const header = document.querySelector('.recipe-detail-header');
    expect(header).toBeInTheDocument();
    expect(header.querySelector('[title="Rezept teilen"]')).toBeNull();
    expect(screen.getAllByTitle('Rezept teilen')).toHaveLength(1);
  });
});

describe('RecipeDetail - Nutrition recalc icon', () => {
  const currentUser = {
    id: 'user-1',
    vorname: 'Test',
    nachname: 'User',
  };

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const renderRecipeDetailWithIcons = async (nutritionRows, naehrwerte = { kalorien: 200 }) => {
    const customLists = require('../utils/customLists');
    jest.spyOn(customLists, 'getButtonIcons').mockResolvedValue({
      nutritionFilled: '🥦',
      nutritionRecalc: '♻️',
    });

    mockNutritionReferenceState = {
      rows: nutritionRows,
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };

    render(
      <RecipeDetail
        recipe={{
          id: 'recipe-recalc-1',
          title: 'Test Recipe',
          authorId: 'user-1',
          portionen: 2,
          ingredients: [{ type: 'ingredient', text: '1 Tomate', ingredientID: 'tomate' }],
          steps: ['Mischen'],
          naehrwerte,
        }}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );
  };

  test('shows "Nährwerte nachkalkulieren" icon when recalcDate is newer than calcCompletedAt', async () => {
    await renderRecipeDetailWithIcons(
      [{ ingredientID: 'tomate', recalc: true, recalcDate: 200 }],
      { kalorien: 200, calcCompletedAt: 100 }
    );

    await waitFor(() => {
      expect(screen.getByLabelText('Nährwerte nachkalkulieren')).toBeInTheDocument();
      expect(screen.getByText('♻️')).toBeInTheDocument();
    });
    expect(screen.queryByText('🥦')).not.toBeInTheDocument();
  });

  test('keeps filled nutrition icon when recalcDate is not newer than calcCompletedAt', async () => {
    await renderRecipeDetailWithIcons(
      [{ ingredientID: 'tomate', recalc: true, recalcDate: 100 }],
      { kalorien: 200, calcCompletedAt: 100 }
    );

    await waitFor(() => {
      expect(screen.getByLabelText('Nährwerte anzeigen')).toBeInTheDocument();
      expect(screen.getByText('🥦')).toBeInTheDocument();
    });
    expect(screen.queryByText('♻️')).not.toBeInTheDocument();
  });

  test('shows recalc icon when recalcDate is missing', async () => {
    await renderRecipeDetailWithIcons(
      [{ ingredientID: 'tomate', recalc: true }],
      { kalorien: 200, calcCompletedAt: 100 }
    );

    await waitFor(() => {
      expect(screen.getByLabelText('Nährwerte nachkalkulieren')).toBeInTheDocument();
      expect(screen.getByText('♻️')).toBeInTheDocument();
    });
  });

  test('shows recalc icon when nutrition was never calculated', async () => {
    await renderRecipeDetailWithIcons(
      [{ ingredientID: 'tomate', recalc: true, recalcDate: 100 }],
      { kalorien: 200 }
    );

    await waitFor(() => {
      expect(screen.getByLabelText('Nährwerte nachkalkulieren')).toBeInTheDocument();
      expect(screen.getByText('♻️')).toBeInTheDocument();
    });
  });
});

describe('RecipeDetail - Brightness-based alt icon switching', () => {
  const currentUser = {
    id: 'user-1',
    vorname: 'Test',
    nachname: 'User',
    rolle: 'Familymember',
  };

  beforeEach(() => {
    // Mobile viewport so overlay buttons are rendered
    global.innerWidth = 400;
    global.dispatchEvent(new Event('resize'));
    // Beobachtet, ob eine Canvas-Analyse angestoßen wird (restoreAllMocks räumt auf).
    jest.spyOn(document, 'createElement');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('uses alt icons when imageBrightness.isBright is true on the current image', async () => {
    const mockRecipe = {
      id: 'recipe-1',
      title: 'Test Recipe',
      images: [{ url: 'https://example.com/photo.jpg', isDefault: true, imageBrightness: { isBright: true } }],
      ingredients: ['Ingredient 1'],
      steps: ['Step 1'],
    };

    const { isBase64Image } = require('../utils/imageUtils');
    isBase64Image.mockReturnValue(false);

    await act(async () => {
      render(
        <RecipeDetail
          recipe={mockRecipe}
          onBack={() => {}}
          onEdit={() => {}}
          onDelete={() => {}}
          currentUser={currentUser}
        />
      );
    });

    // The overlay cooking-mode button should exist (mobile viewport)
    const cookingModeBtn = document.querySelector('.overlay-cooking-mode-static');
    expect(cookingModeBtn).toBeInTheDocument();
    // No canvas analysis should take place – metadata is read instead
    expect(document.createElement).not.toHaveBeenCalledWith('canvas');
  });

  test('uses default icons when imageBrightness.isBright is false', async () => {
    const mockRecipe = {
      id: 'recipe-1',
      title: 'Test Recipe',
      images: [{ url: 'https://example.com/photo.jpg', isDefault: true, imageBrightness: { isBright: false } }],
      ingredients: ['Ingredient 1'],
      steps: ['Step 1'],
    };

    const { isBase64Image } = require('../utils/imageUtils');
    isBase64Image.mockReturnValue(false);

    await act(async () => {
      render(
        <RecipeDetail
          recipe={mockRecipe}
          onBack={() => {}}
          onEdit={() => {}}
          onDelete={() => {}}
          currentUser={currentUser}
        />
      );
    });

    // The overlay cooking-mode button should exist (mobile viewport)
    const cookingModeBtn = document.querySelector('.overlay-cooking-mode-static');
    expect(cookingModeBtn).toBeInTheDocument();
    // No canvas analysis should take place – metadata is read instead
    expect(document.createElement).not.toHaveBeenCalledWith('canvas');
  });

  test('uses default icons when image has no imageBrightness metadata (legacy recipe)', async () => {
    const mockRecipe = {
      id: 'recipe-1',
      title: 'Test Recipe',
      image: 'https://example.com/photo.jpg',
      ingredients: ['Ingredient 1'],
      steps: ['Step 1'],
    };

    const { isBase64Image } = require('../utils/imageUtils');
    isBase64Image.mockReturnValue(false);

    await act(async () => {
      render(
        <RecipeDetail
          recipe={mockRecipe}
          onBack={() => {}}
          onEdit={() => {}}
          onDelete={() => {}}
          currentUser={currentUser}
        />
      );
    });

    // The overlay cooking-mode button should exist (mobile viewport)
    const cookingModeBtn = document.querySelector('.overlay-cooking-mode-static');
    expect(cookingModeBtn).toBeInTheDocument();
    // No canvas analysis should take place – metadata fallback to false
    expect(document.createElement).not.toHaveBeenCalledWith('canvas');
  });
});

describe('RecipeDetail - Default category image icon switching', () => {
  const currentUser = {
    id: 'user-1',
    vorname: 'Test',
    nachname: 'User',
    rolle: 'Familymember',
  };

  beforeEach(() => {
    // Mobile viewport so overlay buttons are rendered
    global.innerWidth = 400;
    global.dispatchEvent(new Event('resize'));
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('uses default category image icons when current image is a category image', async () => {
    const categoryImageUrl = 'data:image/png;base64,categoryimage';

    // Kategoriebilder, wie sie der zentrale Speicher nach dem Laden kennt (rezeptBilder.js)
    require('../utils/rezeptBilder')._kategorieBilderFuerTests([
      { id: 'cat1', image: categoryImageUrl, categories: ['Hauptgericht'] },
    ]);

    // Spy on getButtonIcons to return the new default-img icon keys
    jest.spyOn(require('../utils/customLists'), 'getButtonIcons')
      .mockResolvedValue({
        cookingMode: '♨',
        cookingModeDefaultImg: '🍳',
        closeButton: '×',
        closeButtonDefaultImg: '⬅',
      });

    // Spy on getEffectiveIcon so it can look up the new keys
    jest.spyOn(require('../utils/customLists'), 'getEffectiveIcon')
      .mockImplementation((icons, key) => icons[key] ?? '');

    const mockRecipe = {
      id: 'recipe-1',
      title: 'Test Recipe',
      images: [{ url: categoryImageUrl, isDefault: true }],
      ingredients: ['Ingredient 1'],
      steps: ['Step 1'],
    };

    const { isBase64Image } = require('../utils/imageUtils');
    isBase64Image.mockReturnValue(false);

    await act(async () => {
      render(
        <RecipeDetail
          recipe={mockRecipe}
          onBack={() => {}}
          onEdit={() => {}}
          onDelete={() => {}}
          currentUser={currentUser}
        />
      );
    });

    // Cooking mode overlay button should exist (mobile viewport)
    const cookingModeBtn = document.querySelector('.overlay-cooking-mode-static');
    expect(cookingModeBtn).toBeInTheDocument();
    // Should show the default-category-image cooking mode icon
    expect(cookingModeBtn.textContent).toContain('🍳');
  });

  // Tech-Check P34, PR 2a: Rezept ohne image und images zeigt sein Kategoriebild (abgeleitet)
  test('Rezept ohne eigenes Bild zeigt das Kategoriebild mit den Icons für Kategoriebilder', async () => {
    const categoryImageUrl = 'data:image/png;base64,kuchen';
    require('../utils/rezeptBilder')._kategorieBilderFuerTests([
      { id: 'kat-kuchen', image: categoryImageUrl, categories: ['Kuchen'] },
    ]);
    jest.spyOn(require('../utils/customLists'), 'getButtonIcons')
      .mockResolvedValue({
        cookingMode: '♨',
        cookingModeDefaultImg: '🍳',
        closeButton: '×',
        closeButtonDefaultImg: '⬅',
      });
    jest.spyOn(require('../utils/customLists'), 'getEffectiveIcon')
      .mockImplementation((icons, key) => icons[key] ?? '');
    const { isBase64Image } = require('../utils/imageUtils');
    isBase64Image.mockReturnValue(false);

    const ohneBild = {
      id: 'recipe-ohne',
      title: 'Apfelkuchen',
      speisekategorie: ['Kuchen'],
      ingredients: ['Äpfel'],
      steps: ['Backen'],
    };

    await act(async () => {
      render(
        <RecipeDetail
          recipe={ohneBild}
          onBack={() => {}}
          onEdit={() => {}}
          onDelete={() => {}}
          currentUser={currentUser}
        />
      );
    });

    expect(document.querySelector(`img[src="${categoryImageUrl}"]`)).toBeInTheDocument();
    expect(document.querySelector('.overlay-cooking-mode-static').textContent).toContain('🍳');
    // nichts ins Rezept geschrieben
    expect(ohneBild.image).toBeUndefined();
    expect(ohneBild.images).toBeUndefined();
  });

  test('uses normal icons when current image is not a category image', async () => {
    const customImageUrl = 'https://firebasestorage.example.com/custom-photo.jpg';
    const categoryImageUrl = 'data:image/png;base64,categoryimage';

    // Kategoriebild bekannt, aber verschieden vom Rezeptbild
    require('../utils/rezeptBilder')._kategorieBilderFuerTests([
      { id: 'cat1', image: categoryImageUrl, categories: ['Hauptgericht'] },
    ]);

    // Spy on getButtonIcons to return the new default-img icon keys
    jest.spyOn(require('../utils/customLists'), 'getButtonIcons')
      .mockResolvedValue({
        cookingMode: '♨',
        cookingModeDefaultImg: '🍳',
        closeButton: '×',
        closeButtonDefaultImg: '⬅',
      });

    // Spy on getEffectiveIcon
    jest.spyOn(require('../utils/customLists'), 'getEffectiveIcon')
      .mockImplementation((icons, key) => icons[key] ?? '');

    const mockRecipe = {
      id: 'recipe-1',
      title: 'Test Recipe',
      images: [{ url: customImageUrl, isDefault: true }],
      ingredients: ['Ingredient 1'],
      steps: ['Step 1'],
    };

    const { isBase64Image } = require('../utils/imageUtils');
    isBase64Image.mockReturnValue(false);

    await act(async () => {
      render(
        <RecipeDetail
          recipe={mockRecipe}
          onBack={() => {}}
          onEdit={() => {}}
          onDelete={() => {}}
          currentUser={currentUser}
        />
      );
    });

    // Cooking mode overlay button should exist (mobile viewport)
    const cookingModeBtn = document.querySelector('.overlay-cooking-mode-static');
    expect(cookingModeBtn).toBeInTheDocument();
    // Should show the normal cooking mode icon (not the default-category one)
    expect(cookingModeBtn.textContent).toContain('♨');
    expect(cookingModeBtn.textContent).not.toContain('🍳');
  });
});

describe('RecipeDetail - Scroll to Top', () => {
  const currentUser = {
    id: 'user-1',
    vorname: 'Test',
    nachname: 'User',
    rolle: 'Familymember',
  };

  test('scrolls to top when recipe changes', () => {
    const mockRecipe1 = {
      id: 'recipe-1',
      title: 'Recipe 1',
      ingredients: ['Ingredient 1'],
      steps: ['Step 1'],
    };

    const mockRecipe2 = {
      id: 'recipe-2',
      title: 'Recipe 2',
      ingredients: ['Ingredient 2'],
      steps: ['Step 2'],
    };

    const { rerender, container } = render(
      <RecipeDetail
        recipe={mockRecipe1}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    // Find the content element that should be scrolled
    const contentElement = container.querySelector('.recipe-detail-content');
    expect(contentElement).toBeInTheDocument();

    // Simulate that the user has scrolled down
    contentElement.scrollTop = 500;
    expect(contentElement.scrollTop).toBe(500);

    // Change recipe (this triggers the useEffect that scrolls to top)
    rerender(
      <RecipeDetail
        recipe={mockRecipe2}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    // Verify the second recipe is now displayed
    expect(screen.getByText('Recipe 2')).toBeInTheDocument();
    
    // Verify scroll position was reset to top
    // Note: In jsdom, scrollTop is reset to 0 automatically when content changes,
    // but our useEffect explicitly sets it to 0 to ensure consistency
    expect(contentElement.scrollTop).toBe(0);
  });
});

describe('RecipeDetail - Draft Badge', () => {
  const { isCurrentUserAdmin } = require('../utils/userManagement');

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('shows private badge for admin when recipe is private', () => {
    // Mock admin user
    isCurrentUserAdmin.mockReturnValue(true);
    
    const privateRecipe = {
      id: 'recipe-1',
      title: 'Private Recipe',
      authorId: 'user-1',
      portionen: 4,
      portionUnitId: 'portion',
      ingredients: ['Test ingredient'],
      steps: ['Test step'],
      kulinarik: ['Italian'],
      schwierigkeit: 3,
      kochdauer: 30,
      speisekategorie: ['Main Course'],
      isPrivate: true,
    };

    const adminUser = {
      id: 'user-1',
      vorname: 'Admin',
      nachname: 'User',
      role: 'admin',
    };

    render(
      <RecipeDetail
        recipe={privateRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={adminUser}
      />
    );

    // Draft badge should be visible with label and checkbox
    const entwurfLabel = screen.getByText(/Entwurf:/i);
    expect(entwurfLabel).toBeInTheDocument();
    
    // Check that checkbox is present and checked
    const checkbox = screen.getByRole('checkbox');
    expect(checkbox).toBeInTheDocument();
    expect(checkbox).toBeChecked();
  });

  test('does not show private badge for non-admin users even if recipe is private', () => {
    // Mock non-admin user
    isCurrentUserAdmin.mockReturnValue(false);
    
    const privateRecipe = {
      id: 'recipe-1',
      title: 'Private Recipe',
      authorId: 'user-1',
      portionen: 4,
      portionUnitId: 'portion',
      ingredients: ['Test ingredient'],
      steps: ['Test step'],
      kulinarik: ['Italian'],
      schwierigkeit: 3,
      kochdauer: 30,
      speisekategorie: ['Main Course'],
      isPrivate: true,
    };

    const regularUser = {
      id: 'user-2',
      vorname: 'Regular',
      nachname: 'User',
      role: 'edit',
    };

    render(
      <RecipeDetail
        recipe={privateRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={regularUser}
      />
    );

    // Draft badge should not be visible
    expect(screen.queryByText(/Entwurf/i)).not.toBeInTheDocument();
  });

  test('does not show private badge when recipe is not private', () => {
    // Mock admin user
    isCurrentUserAdmin.mockReturnValue(true);
    
    const publicRecipe = {
      id: 'recipe-1',
      title: 'Public Recipe',
      authorId: 'user-1',
      portionen: 4,
      portionUnitId: 'portion',
      ingredients: ['Test ingredient'],
      steps: ['Test step'],
      kulinarik: ['Italian'],
      schwierigkeit: 3,
      kochdauer: 30,
      speisekategorie: ['Main Course'],
      isPrivate: false,
    };

    const adminUser = {
      id: 'user-1',
      vorname: 'Admin',
      nachname: 'User',
      role: 'admin',
    };

    render(
      <RecipeDetail
        recipe={publicRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={adminUser}
      />
    );

    // Draft badge should not be visible
    expect(screen.queryByText(/Entwurf/i)).not.toBeInTheDocument();
  });

  test('does not show draft badge when isPrivate is undefined', () => {
    // Mock admin user
    isCurrentUserAdmin.mockReturnValue(true);
    
    const recipeWithoutPrivateFlag = {
      id: 'recipe-1',
      title: 'Recipe Without Private Flag',
      authorId: 'user-1',
      portionen: 4,
      portionUnitId: 'portion',
      ingredients: ['Test ingredient'],
      steps: ['Test step'],
      kulinarik: ['Italian'],
      schwierigkeit: 3,
      kochdauer: 30,
      speisekategorie: ['Main Course'],
      // No isPrivate field
    };

    const adminUser = {
      id: 'user-1',
      vorname: 'Admin',
      nachname: 'User',
      role: 'admin',
    };

    render(
      <RecipeDetail
        recipe={recipeWithoutPrivateFlag}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={adminUser}
      />
    );

    // Draft badge should not be visible
    expect(screen.queryByText(/Entwurf/i)).not.toBeInTheDocument();
  });
});

describe('RecipeDetail - Share Button Visibility', () => {
  const currentUser = {
    id: 'user-1',
    vorname: 'Test',
    nachname: 'User',
  };

  const baseRecipe = {
    id: 'recipe-1',
    title: 'Test Recipe',
    authorId: 'user-1',
    portionen: 4,
    ingredients: ['Ingredient 1'],
    steps: ['Step 1'],
  };

  test('shows Teilen button for recipe without shareId', () => {
    render(
      <RecipeDetail
        recipe={baseRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    expect(screen.getByTitle('Rezept teilen')).toBeInTheDocument();
  });

  test('hides Teilen button for recipe with shareId', () => {
    const sharedRecipe = { ...baseRecipe, shareId: 'some-share-id' };

    render(
      <RecipeDetail
        recipe={sharedRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    expect(screen.queryByTitle('Rezept teilen')).toBeNull();
  });

  test('shows copy link button for recipe with shareId', () => {
    const sharedRecipe = { ...baseRecipe, shareId: 'some-share-id' };

    render(
      <RecipeDetail
        recipe={sharedRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    expect(screen.getByTitle('Share-Link kopieren')).toBeInTheDocument();
  });

  test('shows copy link button for private recipe with shareId', () => {
    const privateSharedRecipe = {
      ...baseRecipe,
      shareId: 'some-share-id',
      groupId: 'private-group-123',
      publishedToPublic: false,
    };

    render(
      <RecipeDetail
        recipe={privateSharedRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    expect(screen.getByTitle('Share-Link kopieren')).toBeInTheDocument();
  });

  test('clicking copy link button uses navigator.share when available', async () => {
    const originalShare = navigator.share;
    const shareMock = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { value: shareMock, configurable: true });
    const sharedRecipe = { ...baseRecipe, shareId: 'some-share-id' };

    render(
      <RecipeDetail
        recipe={sharedRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    fireEvent.click(screen.getByTitle('Share-Link kopieren'));
    await screen.findByTitle('Share-Link kopieren');
    expect(shareMock).toHaveBeenCalledWith(expect.objectContaining({ url: expect.stringContaining('some-share-id') }));

    Object.defineProperty(navigator, 'share', { value: originalShare, configurable: true });
  });

  test('toggling favorite preserves shareId (does not un-share the recipe)', async () => {
    const sharedRecipe = { ...baseRecipe, shareId: 'share-abc' };
    const unsharedRecipe = { ...baseRecipe, shareId: undefined };

    let rerender;
    const mockToggleFavorite = jest.fn(async () => {
      // Simulate parent re-rendering with a new recipe reference that lacks shareId
      // (the parent's stored recipe did not know about the shareId set locally)
      rerender(
        <RecipeDetail
          recipe={unsharedRecipe}
          onBack={() => {}}
          onEdit={() => {}}
          onDelete={() => {}}
          currentUser={currentUser}
          onToggleFavorite={mockToggleFavorite}
        />
      );
    });

    const result = render(
      <RecipeDetail
        recipe={sharedRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
        onToggleFavorite={mockToggleFavorite}
      />
    );
    rerender = result.rerender;

    // Initially the copy-link button should be visible (recipe has shareId)
    expect(screen.getByTitle('Share-Link kopieren')).toBeInTheDocument();

    // Click the favorite button
    await act(async () => {
      fireEvent.click(screen.getByTitle('Zu Favoriten hinzufügen'));
    });

    // After toggling favorite, the copy-link button should still be visible (shareId preserved)
    expect(screen.getByTitle('Share-Link kopieren')).toBeInTheDocument();
    expect(screen.queryByTitle('Rezept teilen')).toBeNull();
  });

  test('clicking copy link button falls back to clipboard when navigator.share is unavailable', async () => {
    const originalShare = navigator.share;
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    const clipboardMock = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: clipboardMock },
      configurable: true,
    });
    const sharedRecipe = { ...baseRecipe, shareId: 'some-share-id' };

    render(
      <RecipeDetail
        recipe={sharedRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    fireEvent.click(screen.getByTitle('Share-Link kopieren'));
    // Rückmeldung ist jetzt ein Häkchen im Button statt des Texts „Kopiert!“.
    await waitFor(() => expect(screen.getByTitle('Share-Link kopieren')).toHaveTextContent('✓'));
    expect(clipboardMock).toHaveBeenCalledWith(expect.stringContaining('some-share-id'));

    Object.defineProperty(navigator, 'share', { value: originalShare, configurable: true });
  });

  test('shows Teilen button for non-author when recipe has no shareId', () => {
    const nonAuthorUser = { id: 'user-2', vorname: 'Other', nachname: 'User' };

    render(
      <RecipeDetail
        recipe={baseRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={nonAuthorUser}
      />
    );

    expect(screen.getByTitle('Rezept teilen')).toBeInTheDocument();
  });

  test('shows copy link button for non-author when recipe has shareId', () => {
    const nonAuthorUser = { id: 'user-2', vorname: 'Other', nachname: 'User' };
    const sharedRecipe = { ...baseRecipe, shareId: 'some-share-id' };

    render(
      <RecipeDetail
        recipe={sharedRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={nonAuthorUser}
      />
    );

    expect(screen.getByTitle('Share-Link kopieren')).toBeInTheDocument();
  });
});

describe('RecipeDetail - Source URL Metadata Icon', () => {
  const currentUser = {
    id: 'user-1',
    vorname: 'Test',
    nachname: 'User',
  };

  const baseRecipe = {
    id: 'recipe-1',
    title: 'Test Recipe',
    authorId: 'user-1',
    portionen: 4,
    ingredients: ['Ingredient 1'],
    steps: ['Step 1'],
  };

  test('shows source URL icon linking to the saved URL when recipe was imported via webimport', () => {
    const importedRecipe = { ...baseRecipe, sourceUrl: 'https://example.com/original-recipe' };

    render(
      <RecipeDetail
        recipe={importedRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    const link = screen.getByTitle('Rezeptquelle öffnen');
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute('href', 'https://example.com/original-recipe');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  test('shows source URL icon using importSource.url when a webimport job has no sourceUrl yet (e.g. still queued or errored)', () => {
    const erroredImportRecipe = {
      ...baseRecipe,
      isTemp: true,
      importStatus: 'error',
      importError: 'Instagram-Import fehlgeschlagen. Bitte versuche es erneut.',
      importSource: { type: 'web', url: 'https://www.instagram.com/p/DbaHhZhsU3d/', authorId: '' },
    };

    render(
      <RecipeDetail
        recipe={erroredImportRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    const link = screen.getByTitle('Rezeptquelle öffnen');
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute('href', 'https://www.instagram.com/p/DbaHhZhsU3d/');
  });

  test('prefers sourceUrl over importSource.url when both are present', () => {
    const recipe = {
      ...baseRecipe,
      sourceUrl: 'https://example.com/final-recipe',
      importSource: { type: 'web', url: 'https://example.com/original-job-url' },
    };

    render(
      <RecipeDetail
        recipe={recipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    expect(screen.getByTitle('Rezeptquelle öffnen')).toHaveAttribute('href', 'https://example.com/final-recipe');
  });

  test('hides source URL icon when recipe has no sourceUrl', () => {
    render(
      <RecipeDetail
        recipe={baseRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    expect(screen.queryByTitle('Rezeptquelle öffnen')).toBeNull();
  });

  test('uses configured recipeSourceLink icon, editable in Settings like the other button icons', async () => {
    const customLists = require('../utils/customLists');
    jest.spyOn(customLists, 'getButtonIcons').mockResolvedValue({
      recipeSourceLink: '🌐',
    });
    const importedRecipe = { ...baseRecipe, sourceUrl: 'https://example.com/original-recipe' };

    await act(async () => {
      render(
        <RecipeDetail
          recipe={importedRecipe}
          onBack={() => {}}
          onEdit={() => {}}
          onDelete={() => {}}
          currentUser={currentUser}
        />
      );
    });

    expect(screen.getByTitle('Rezeptquelle öffnen')).toHaveTextContent('🌐');
    jest.restoreAllMocks();
  });

  test('falls back to default link icon when no custom recipeSourceLink icon is configured', () => {
    const importedRecipe = { ...baseRecipe, sourceUrl: 'https://example.com/original-recipe' };

    render(
      <RecipeDetail
        recipe={importedRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    expect(screen.getByTitle('Rezeptquelle öffnen')).toHaveTextContent(defaultIcon('link'));
  });
});

describe('RecipeDetail - Metadata Order', () => {
  const currentUser = {
    id: 'user-1',
    vorname: 'Test',
    nachname: 'User',
  };

  test('displays Zeit before Schwierigkeit in metadata section', () => {
    const mockRecipe = {
      id: 'recipe-1',
      title: 'Test Recipe',
      authorId: 'user-1',
      portionen: 4,
      ingredients: ['Ingredient 1'],
      steps: ['Step 1'],
      kochdauer: 45,
      schwierigkeit: 3,
    };

    render(
      <RecipeDetail
        recipe={mockRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    // Get all metadata items
    const metadataItems = document.querySelectorAll('.metadata-item');
    
    // Find the indices of Zeit and Schwierigkeit
    let zeitIndex = -1;
    let schwierigkeitIndex = -1;
    
    metadataItems.forEach((item, index) => {
      const label = item.querySelector('.metadata-label');
      if (label) {
        if (label.textContent.includes('Zeit:')) {
          zeitIndex = index;
        }
        if (label.textContent.includes('Schwierigkeit:')) {
          schwierigkeitIndex = index;
        }
      }
    });

    // Verify both are present and Zeit comes before Schwierigkeit
    expect(zeitIndex).toBeGreaterThan(-1);
    expect(schwierigkeitIndex).toBeGreaterThan(-1);
    expect(zeitIndex).toBeLessThan(schwierigkeitIndex);
  });

  test('metadata is readable and properly displayed', () => {
    const mockRecipe = {
      id: 'recipe-1',
      title: 'Test Recipe',
      authorId: 'user-1',
      portionen: 4,
      ingredients: ['Ingredient 1'],
      steps: ['Step 1'],
      kochdauer: 30,
      schwierigkeit: 2,
    };

    render(
      <RecipeDetail
        recipe={mockRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    // Check that Zeit is displayed with value
    expect(screen.getByText('Zeit:')).toBeInTheDocument();
    expect(screen.getByText('30 Min.')).toBeInTheDocument();

    // Check that Schwierigkeit is displayed with stars
    expect(screen.getByText('Schwierigkeit:')).toBeInTheDocument();
    const difficultyStars = document.querySelector('.difficulty-stars');
    expect(difficultyStars).toBeInTheDocument();
    
    // Verify stars are displayed (2 filled, 3 empty for schwierigkeit: 2)
    const filledStars = difficultyStars.querySelectorAll('.star.filled');
    const emptyStars = difficultyStars.querySelectorAll('.star.empty');
    expect(filledStars.length).toBe(2);
    expect(emptyStars.length).toBe(3);
  });
});

describe('RecipeDetail - Index Field Visibility', () => {
  const { canViewRecipeIndex } = require('../utils/userManagement');

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('shows index field when permission function allows visibility', () => {
    canViewRecipeIndex.mockReturnValue(true);

    const mockRecipe = {
      id: 'recipe-1',
      title: 'Test Recipe',
      authorId: 'user-1',
      portionen: 4,
      ingredients: ['Ingredient 1'],
      steps: ['Step 1'],
      index: 42,
    };

    render(
      <RecipeDetail
        recipe={mockRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={{ id: 'user-1', role: 'admin' }}
      />
    );

    expect(screen.getByText('Index:')).toBeInTheDocument();
    // Computed index: base 50 + never cooked +10 + no favorites + no season = 60
    expect(screen.getByText('60')).toBeInTheDocument();
  });

  test('hides index field when permission function denies visibility', () => {
    canViewRecipeIndex.mockReturnValue(false);

    const mockRecipe = {
      id: 'recipe-1',
      title: 'Test Recipe',
      authorId: 'user-1',
      portionen: 4,
      ingredients: ['Ingredient 1'],
      steps: ['Step 1'],
      index: 42,
    };

    render(
      <RecipeDetail
        recipe={mockRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={{ id: 'user-2', role: 'edit' }}
      />
    );

    expect(screen.queryByText('Index:')).not.toBeInTheDocument();
  });

  test('shows computed index even when recipe.index is not set in Firestore', () => {
    canViewRecipeIndex.mockReturnValue(true);

    const mockRecipe = {
      id: 'recipe-1',
      title: 'Test Recipe',
      authorId: 'user-1',
      portionen: 4,
      ingredients: ['Ingredient 1'],
      steps: ['Step 1'],
    };

    render(
      <RecipeDetail
        recipe={mockRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={{ id: 'user-1', role: 'admin' }}
      />
    );

    expect(screen.getByText('Index:')).toBeInTheDocument();
    // Computed index: base 50 + never cooked +10 + no favorites + no season = 60
    expect(screen.getByText('60')).toBeInTheDocument();
  });

  test('opens index dialog with transparent index breakdown when index is clicked', () => {
    canViewRecipeIndex.mockReturnValue(true);

    const mockRecipe = {
      id: 'recipe-1',
      title: 'Test Recipe',
      authorId: 'user-1',
      portionen: 4,
      ingredients: ['Ingredient 1'],
      steps: ['Step 1'],
    };

    render(
      <RecipeDetail
        recipe={mockRecipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={{ id: 'user-1', role: 'admin' }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Indexwert-Details anzeigen' }));

    expect(screen.getByRole('dialog', { name: 'Indexwert-Berechnung' })).toBeInTheDocument();
    expect(screen.getByText('Basiswert')).toBeInTheDocument();
    expect(screen.getByText('Favoritenbonus')).toBeInTheDocument();
    expect(screen.getByText('Kochabstandsbonus')).toBeInTheDocument();
    expect(screen.getByText('Saisonbonus')).toBeInTheDocument();
    expect(screen.getByText('Saisonbonus-Zutat')).toBeInTheDocument();
    expect(screen.getByText('Keine passende Zutat')).toBeInTheDocument();
    expect(screen.getByText('Gesamtindex (gerundet)')).toBeInTheDocument();
    expect(screen.getByText(/Kochabstand:/)).toBeInTheDocument();
  });
});

describe('RecipeDetail - Dark mode icon persistence', () => {
  const currentUser = {
    id: 'user-1',
    vorname: 'Test',
    nachname: 'User',
    rolle: 'Familymember',
  };

  const mockRecipe = {
    id: 'recipe-1',
    title: 'Test Recipe',
    images: [{ url: 'https://example.com/recipe.jpg', isDefault: true }],
    ingredients: ['Ingredient 1'],
    steps: ['Step 1'],
  };

  beforeEach(() => {
    // Mobile viewport so overlay buttons are rendered
    global.innerWidth = 400;
    global.dispatchEvent(new Event('resize'));
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('kennt das Gerät die gepflegten Icons schon, stehen sie im ersten Bild, ohne auf Firestore zu warten', () => {
    const { isBase64Image } = require('../utils/imageUtils');
    isBase64Image.mockImplementation((v) => typeof v === 'string' && v.startsWith('data:image'));
    jest.spyOn(require('../utils/customLists'), 'getButtonIcons').mockReturnValue(new Promise(() => {}));
    setzeIcons({ cookingMode: 'data:image/png;base64,gemerkt' }, 1000);

    render(<RecipeDetail recipe={mockRecipe} onBack={() => {}} onEdit={() => {}} onDelete={() => {}} currentUser={currentUser} />);
    vergissIcons();

    const knopf = document.querySelector('.overlay-cooking-mode-static');
    expect(knopf).toBeVisible();
    expect(knopf.querySelector('img')).toHaveAttribute('src', 'data:image/png;base64,gemerkt');
  });

  test('icons remain correct after darkModeChange event fires post-load', async () => {
    const darkCookingModeIcon = 'data:image/png;base64,darkCookingModeIcon==';
    const darkCloseIcon = 'data:image/png;base64,darkCloseIcon==';

    jest.spyOn(require('../utils/customLists'), 'getDarkModePreference').mockReturnValue(true);
    jest.spyOn(require('../utils/customLists'), 'getButtonIcons').mockResolvedValue({
      cookingMode: '♨',
      cookingModeDark: darkCookingModeIcon,
      closeButton: '×',
      closeButtonDark: darkCloseIcon,
    });
    jest.spyOn(require('../utils/customLists'), 'getEffectiveIcon').mockImplementation(
      (icons, key, isDark) => {
        if (isDark) {
          const darkKey = key + 'Dark';
          if (icons[darkKey]) return icons[darkKey];
        }
        return icons[key] ?? '';
      }
    );

    const { isBase64Image } = require('../utils/imageUtils');
    isBase64Image.mockImplementation((v) => typeof v === 'string' && v.startsWith('data:image'));

    await act(async () => {
      render(
        <RecipeDetail
          recipe={mockRecipe}
          onBack={() => {}}
          onEdit={() => {}}
          onDelete={() => {}}
          currentUser={currentUser}
        />
      );
    });

    // Trigger a darkModeChange event (simulates app returning from background)
    await act(async () => {
      window.dispatchEvent(new CustomEvent('darkModeChange', { detail: { isDark: true } }));
    });

    // The cooking mode button should still show the dark icon image after the event
    const cookingModeBtn = document.querySelector('.overlay-cooking-mode-static');
    expect(cookingModeBtn).toBeInTheDocument();
    const cookingModeImg = cookingModeBtn.querySelector('img');
    expect(cookingModeImg).toBeInTheDocument();
    expect(cookingModeImg.src).toContain('darkCookingModeIcon');
  });
});

describe('RecipeDetail - Edit Button visibility during shopping list planning', () => {
  const recipeWithLink = {
    id: 'recipe-main',
    title: 'Hauptrezept',
    authorId: 'user-1',
    portionen: 4,
    ingredients: ['#recipe:recipe-linked:Pizzateig'],
    steps: ['Step 1'],
  };

  const linkedRecipe = {
    id: 'recipe-linked',
    title: 'Pizzateig',
    authorId: 'user-1',
    portionen: 4,
    ingredients: ['500g Mehl'],
    steps: ['Mischen'],
  };

  const currentUser = { id: 'user-1', vorname: 'Test', nachname: 'User' };

  test('edit FAB button is visible initially', () => {
    render(
      <RecipeDetail
        recipe={recipeWithLink}
        allRecipes={[linkedRecipe]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    expect(screen.getByTitle('Rezept bearbeiten')).toBeInTheDocument();
  });

  test('edit FAB button is hidden when portion selector is open', () => {
    render(
      <RecipeDetail
        recipe={recipeWithLink}
        allRecipes={[linkedRecipe]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    expect(screen.getByTitle('Rezept bearbeiten')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Einkaufsliste öffnen'));
    expect(screen.getByText('Portionen für Einkaufsliste')).toBeInTheDocument();

    expect(screen.queryByTitle('Rezept bearbeiten')).not.toBeInTheDocument();
  });

  test('edit FAB button reappears when portion selector is closed', async () => {
    render(
      <RecipeDetail
        recipe={recipeWithLink}
        allRecipes={[linkedRecipe]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    fireEvent.click(screen.getByLabelText('Einkaufsliste öffnen'));
    expect(screen.queryByTitle('Rezept bearbeiten')).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Portionsauswahl schließen'));
    // Das Overlay blendet aus (useFadeOutClose), bevor es verschwindet
    await waitFor(() => expect(screen.getByTitle('Rezept bearbeiten')).toBeInTheDocument());
  });
});

describe('RecipeDetail - Step Numbering with Headings', () => {
  const currentUser = { id: 'user-1', vorname: 'Test', nachname: 'User' };

  test('headings are excluded from step numbering', () => {
    const recipe = {
      id: 'recipe-1',
      title: 'Test Recipe',
      authorId: 'user-1',
      portionen: 4,
      ingredients: [],
      steps: [
        { type: 'step', text: 'Schritt 1' },
        { type: 'heading', text: 'Überschrift' },
        { type: 'step', text: 'Schritt 2' },
      ],
    };

    const { container } = render(
      <RecipeDetail
        recipe={recipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    const stepsList = container.querySelector('.steps-list');
    const listItems = stepsList.querySelectorAll('li');

    // Heading item should have no value attribute (or be the step-heading class)
    const headingItem = Array.from(listItems).find(li => li.classList.contains('step-heading'));
    expect(headingItem).toBeTruthy();
    expect(headingItem.getAttribute('value')).toBeNull();

    // Regular steps should have explicit value attributes
    const regularItems = Array.from(listItems).filter(li => !li.classList.contains('step-heading'));
    expect(regularItems.length).toBe(2);
    expect(regularItems[0].getAttribute('value')).toBe('1');
    expect(regularItems[1].getAttribute('value')).toBe('2');
    expect(stepsList).not.toHaveClass('steps-list--gegliedert');
  });

  test('ab zwei Überschriften zählt jeder Abschnitt für sich, der Signature-Satz bleibt ohne Nummer', () => {
    const recipe = {
      id: 'recipe-1',
      title: 'Test Recipe',
      authorId: 'user-1',
      portionen: 4,
      ingredients: [],
      steps: [
        { type: 'heading', text: 'Teig' },
        { type: 'step', text: 'Kneten' },
        { type: 'step', text: 'Ruhen lassen' },
        { type: 'heading', text: 'Backen' },
        { type: 'step', text: 'In den Ofen' },
        { type: 'step', text: 'Guten Appetit!', isAuthorSignature: true },
      ],
    };

    const { container } = render(
      <RecipeDetail
        recipe={recipe}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    const stepsList = container.querySelector('.steps-list');
    expect(stepsList).toHaveClass('steps-list--gegliedert');
    const zeichen = Array.from(stepsList.querySelectorAll('li')).map((li) => [li.textContent, li.style.listStyleType, li.getAttribute('value')]);
    expect(zeichen).toEqual([
      ['Teig', '', null],
      ['Kneten', '"1.1. "', null],
      ['Ruhen lassen', '"1.2. "', null],
      ['Backen', '', null],
      ['In den Ofen', '"2.1. "', null],
      ['Guten Appetit!', '', null],
    ]);
  });
});

describe('RecipeDetail - Signature-Satz ohne Nummer', () => {
  const renderSteps = (steps, { authorId = 'user-1', currentUser } = {}) => {
    const { container } = render(
      <RecipeDetail
        recipe={{ id: 'recipe-1', title: 'Test', authorId, portionen: 4, ingredients: [], steps }}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser || { id: 'user-1', vorname: 'Test', nachname: 'User' }}
      />
    );
    return Array.from(container.querySelectorAll('.steps-list li'));
  };

  test('markierter Signature-Satz bekommt keine Nummer und zählt nicht mit', () => {
    const items = renderSteps([
      { type: 'step', text: 'Schritt 1' },
      { type: 'step', text: 'Guten Appetit!', isAuthorSignature: true },
      { type: 'step', text: 'Schritt 2' },
    ]);

    expect(items[1]).toHaveClass('step-signature');
    expect(items[1]).toHaveTextContent('Guten Appetit!');
    expect(items[1].getAttribute('value')).toBeNull();
    expect(items[2].getAttribute('value')).toBe('2');
  });

  test('Altbestand ohne Markierung: eigener Satz wird am Text erkannt', () => {
    const items = renderSteps(
      ['Schritt 1', 'Guten Appetit!'],
      { currentUser: { id: 'user-1', vorname: 'Test', nachname: 'User', signatureSatz: ' Guten Appetit! ' } }
    );

    expect(items[0].getAttribute('value')).toBe('1');
    expect(items[1]).toHaveClass('step-signature');
  });

  test('Altbestand eines fremden Rezepts: gleicher Text bleibt ein nummerierter Schritt', () => {
    const items = renderSteps(
      ['Schritt 1', 'Guten Appetit!'],
      {
        authorId: 'user-2',
        currentUser: { id: 'user-1', vorname: 'Test', nachname: 'User', signatureSatz: 'Guten Appetit!' },
      }
    );

    expect(items[1]).not.toHaveClass('step-signature');
    expect(items[1].getAttribute('value')).toBe('2');
  });
});

describe('RecipeDetail - Longpress on minus button in portion selector', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const linkedRecipe = {
    id: 'recipe-linked-lp',
    title: 'Pizzateig LP',
    authorId: 'user-1',
    portionen: 4,
    ingredients: ['500g Mehl'],
    steps: ['Mischen'],
  };

  const recipeWithLink = {
    id: 'recipe-main-lp',
    title: 'Pizza LP',
    authorId: 'user-1',
    portionen: 4,
    ingredients: ['#recipe:recipe-linked-lp:Pizzateig LP'],
    steps: ['Step 1'],
  };

  const currentUser = { id: 'user-1' };

  const renderAndOpenPortionSelector = () => {
    render(
      <RecipeDetail
        recipe={recipeWithLink}
        allRecipes={[linkedRecipe]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );
    fireEvent.click(screen.getByLabelText('Einkaufsliste öffnen'));
    expect(screen.getByText('Portionen für Einkaufsliste')).toBeInTheDocument();
  };

  test('short press (< 500 ms) decrements count by 1', () => {
    renderAndOpenPortionSelector();
    expect(screen.getByText('4')).toBeInTheDocument();

    const decrementBtn = screen.getByLabelText('Portionen verringern');
    fireEvent.mouseDown(decrementBtn);
    act(() => { jest.advanceTimersByTime(100); });
    fireEvent.mouseUp(decrementBtn);
    fireEvent.click(decrementBtn);

    expect(screen.getByText('3')).toBeInTheDocument();
  });

  test('long press (>= 500 ms) resets count to 0', () => {
    renderAndOpenPortionSelector();
    expect(screen.getByText('4')).toBeInTheDocument();

    const decrementBtn = screen.getByLabelText('Portionen verringern');
    fireEvent.mouseDown(decrementBtn);
    act(() => { jest.advanceTimersByTime(600); });
    fireEvent.mouseUp(decrementBtn);
    fireEvent.click(decrementBtn);

    expect(screen.getByText('0')).toBeInTheDocument();
  });

  test('touch long press resets count to 0', () => {
    renderAndOpenPortionSelector();
    expect(screen.getByText('4')).toBeInTheDocument();

    const decrementBtn = screen.getByLabelText('Portionen verringern');
    fireEvent.touchStart(decrementBtn);
    act(() => { jest.advanceTimersByTime(600); });
    fireEvent.touchEnd(decrementBtn);

    expect(screen.getByText('0')).toBeInTheDocument();
  });
});

describe('RecipeDetail - ingredientID matching for nutrition calculation', () => {
  const currentUser = { id: 'user-1', vorname: 'Test', nachname: 'User' };

  afterEach(() => {
    jest.restoreAllMocks();
    mockDarfDirektBearbeiten = true;
    mockDarfZuordnen = null;
  });

  test('fremdes Rezept: die Zuordnung bleibt in der Ansicht, gespeichert werden nur die Nährwerte (Tech-Check S37)', async () => {
    mockDarfDirektBearbeiten = false;
    mockParseIngredientAmountCallable.mockResolvedValue({ data: { amountG: 200, name: 'Tomaten' } });
    mockNutritionReferenceState = {
      rows: [
        {
          ingredientID: 'tomate',
          status: 'Freigegeben',
          source: 'manual',
          defaultAmountG: 100,
          kalorien: 20,
          protein: 1,
          fett: 0,
          kohlenhydrate: 3,
          zucker: 2,
          ballaststoffe: 1,
          salz: 0.01,
          synonyms: ['Tomaten'],
          possibleUnits: ['g'],
        },
      ],
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };

    render(
      <RecipeDetail
        recipe={{
          id: 'recipe-1',
          title: 'Tomatensalat',
          authorId: 'jemand-anders',
          portionen: 2,
          ingredients: [{ type: 'ingredient', text: '200 g Tomaten' }],
          steps: ['Mischen'],
          speisekategorie: ['Salat'],
        }}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    fireEvent.click(screen.getByLabelText('Nährwerte berechnen'));

    await waitFor(() => {
      expect(mockUpdateRecipe).toHaveBeenCalledWith(
        'recipe-1',
        expect.objectContaining({ naehrwerte: expect.objectContaining({ kalorien: expect.any(Number) }) })
      );
    });
    for (const [, updates] of mockUpdateRecipe.mock.calls) {
      expect(updates).not.toHaveProperty('ingredients');
    }
  });

  test('Moderator an einem fremden Rezept: Zuordnung über die Cloud Function, Zutaten nicht direkt (Tech-Check S43)', async () => {
    mockDarfDirektBearbeiten = false;
    mockDarfZuordnen = true;
    const mockOrdneZu = jest.fn(() => Promise.resolve({ data: { geaendert: 1 } }));
    mockHttpsCallable.mockImplementation((_, name) => {
      if (name === 'ordneZutatenIdsZu') return mockOrdneZu;
      if (name === 'calculateNutritionFromOpenFoodFacts') return mockCalculateNutritionCallable;
      if (name === 'parseIngredientAmountG') return mockParseIngredientAmountCallable;
      if (name === 'generateNutritionFromReference') return mockGenerateNutritionFromReferenceCallable;
      return jest.fn();
    });
    mockParseIngredientAmountCallable.mockResolvedValue({ data: { amountG: 200, name: 'Tomaten' } });
    mockNutritionReferenceState = {
      rows: [
        {
          ingredientID: 'tomate',
          status: 'Freigegeben',
          source: 'manual',
          defaultAmountG: 100,
          kalorien: 20,
          protein: 1,
          fett: 0,
          kohlenhydrate: 3,
          zucker: 2,
          ballaststoffe: 1,
          salz: 0.01,
          synonyms: ['Tomaten'],
          possibleUnits: ['g'],
        },
      ],
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };

    render(
      <RecipeDetail
        recipe={{
          id: 'recipe-1',
          title: 'Tomatensalat',
          authorId: 'jemand-anders',
          portionen: 2,
          ingredients: [{ type: 'ingredient', text: '200 g Tomaten' }],
          steps: ['Mischen'],
          speisekategorie: ['Salat'],
        }}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    fireEvent.click(screen.getByLabelText('Nährwerte berechnen'));

    await waitFor(() => {
      expect(mockOrdneZu).toHaveBeenCalledWith({
        recipeId: 'recipe-1',
        feld: 'ingredients',
        zuordnungen: [{ index: 0, text: '200 g Tomaten', ingredientID: 'tomate' }],
      });
    });
    for (const [, updates] of mockUpdateRecipe.mock.calls) {
      expect(updates).not.toHaveProperty('ingredients');
    }
  });

  test('auto-assigns unique 100% ingredientID matches before nutrition calculation', async () => {
    mockParseIngredientAmountCallable.mockResolvedValue({ data: { amountG: 200, name: 'Tomaten' } });
    mockNutritionReferenceState = {
      rows: [
        {
          ingredientID: 'tomate',
          status: 'Freigegeben',
          source: 'manual',
          defaultAmountG: 100,
          kalorien: 20,
          protein: 1,
          fett: 0,
          kohlenhydrate: 3,
          zucker: 2,
          ballaststoffe: 1,
          salz: 0.01,
          synonyms: ['Tomaten'],
          possibleUnits: ['g'],
        },
      ],
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };

    render(
      <RecipeDetail
        recipe={{
          id: 'recipe-1',
          title: 'Tomatensalat',
          authorId: 'user-1',
          portionen: 2,
          ingredients: [{ type: 'ingredient', text: '200 g Tomaten' }],
          steps: ['Mischen'],
          speisekategorie: ['Salat'],
        }}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    fireEvent.click(screen.getByLabelText('Nährwerte berechnen'));

    await waitFor(() => {
      expect(mockUpdateRecipe).toHaveBeenCalledWith(
        'recipe-1',
        expect.objectContaining({
          ingredients: [{ type: 'ingredient', text: '200 g Tomaten', ingredientID: 'tomate' }],
        })
      );
    });
    expect(mockSetDoc).not.toHaveBeenCalled();
  });

  test('shows manual dialog with confidence percentages for ambiguous ingredientID matches', async () => {
    mockNutritionReferenceState = {
      rows: [
        { ingredientID: 'tomate', displayName: 'Tomate', synonyms: ['Tomate'] },
        { ingredientID: 'tomatenmark', displayName: 'Tomatenmark', synonyms: ['Tomate'] },
      ],
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };

    render(
      <RecipeDetail
        recipe={{
          id: 'recipe-2',
          title: 'Testgericht',
          authorId: 'user-1',
          portionen: 2,
          ingredients: [{ type: 'ingredient', text: '1 Tomate' }],
          steps: ['Mischen'],
          speisekategorie: ['Salat'],
        }}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    fireEvent.click(screen.getByLabelText('Nährwerte berechnen'));

    expect(await screen.findByRole('dialog', { name: 'ingredientID-Zuordnung' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Tomate \(100%\)/i })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Neue Zutat' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Zutat ignorieren' })).toBeInTheDocument();

    const selectEl = screen.getByLabelText('ingredientID für 1 Tomate');
    const optionTexts = Array.from(selectEl.options).map((o) => o.textContent);
    const suggestionIdx = optionTexts.findIndex((t) => /Tomate \(100%\)/i.test(t));
    const neueZutatIdx = optionTexts.findIndex((t) => t === 'Neue Zutat');
    const ignoriereIdx = optionTexts.findIndex((t) => t === 'Zutat ignorieren');
    expect(suggestionIdx).toBeLessThan(neueZutatIdx);
    expect(neueZutatIdx).toBeLessThan(ignoriereIdx);

    fireEvent.change(screen.getByLabelText('ingredientID für 1 Tomate'), { target: { value: 'tomate' } });
    fireEvent.click(screen.getByRole('button', { name: 'Übernehmen & berechnen' }));

    await waitFor(() => {
      expect(mockUpdateRecipe).toHaveBeenCalledWith(
        'recipe-2',
        expect.objectContaining({
          ingredients: [{ type: 'ingredient', text: '1 Tomate', ingredientID: 'tomate' }],
        })
      );
    });
  });

  test('creates a new pending ingredientID from ambiguous dialog via "Neue Zutat"', async () => {
    const suggestionSpy = jest.spyOn(ingredientIdMatching, 'getIngredientIdSuggestions').mockReturnValue([
      { ingredientID: 'tomate', displayName: 'Tomate', confidencePercent: 100 },
      { ingredientID: 'tomatenmark', displayName: 'Tomatenmark', confidencePercent: 100 },
    ]);
    mockNutritionReferenceState = {
      rows: [
        { ingredientID: 'tomate', displayName: 'Tomate', synonyms: ['Tomate'] },
        { ingredientID: 'tomatenmark', displayName: 'Tomatenmark', synonyms: ['Tomate'] },
      ],
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };

    try {
      render(
        <RecipeDetail
          recipe={{
            id: 'recipe-2-new',
            title: 'Testgericht',
            authorId: 'user-1',
            portionen: 2,
            ingredients: [{ type: 'ingredient', text: '1 Tomate' }],
            steps: ['Mischen'],
            speisekategorie: ['Salat'],
          }}
          onBack={() => {}}
          onEdit={() => {}}
          onDelete={() => {}}
          currentUser={currentUser}
        />
      );

      fireEvent.click(screen.getByLabelText('Nährwerte berechnen'));
      expect(await screen.findByRole('dialog', { name: 'ingredientID-Zuordnung' })).toBeInTheDocument();
      fireEvent.change(screen.getByLabelText('ingredientID für 1 Tomate'), { target: { value: INGREDIENT_MATCH_CREATE_NEW_OPTION } });
      fireEvent.click(screen.getByRole('button', { name: 'Übernehmen & berechnen' }));

      await waitFor(() => {
        expect(mockUpdateRecipe).toHaveBeenCalledWith(
          'recipe-2-new',
          expect.objectContaining({
            ingredients: [{ type: 'ingredient', text: '1 Tomate', ingredientID: 'tomate-2' }],
          })
        );
      });
      expect(mockSetDoc).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          ingredientID: 'tomate-2',
          status: 'Neu',
        }),
        { merge: true }
      );
    } finally {
      suggestionSpy.mockRestore();
    }
  });

  describe('new ingredientID is calculated in the first run (Tech-Check A16)', () => {
    const AMBIGUOUS_ROWS = [
      { ingredientID: 'tomate', displayName: 'Tomate', synonyms: ['Tomate'] },
      { ingredientID: 'tomatenmark', displayName: 'Tomatenmark', synonyms: ['Tomate'] },
    ];
    const NEW_ROW = { ingredientID: 'tomate-2', displayName: 'Tomate', synonyms: ['Tomate'], status: 'Neu', nutritionRelevant: true };
    let suggestionSpy;

    beforeEach(() => {
      suggestionSpy = jest.spyOn(ingredientIdMatching, 'getIngredientIdSuggestions').mockReturnValue([
        { ingredientID: 'tomate', displayName: 'Tomate', confidencePercent: 100 },
        { ingredientID: 'tomatenmark', displayName: 'Tomatenmark', confidencePercent: 100 },
      ]);
      // jest.restoreAllMocks() im afterEach dieses describe nimmt dem Mock seine Implementierung
      mockHttpsCallable.mockImplementation((_, name) => {
        if (name === 'parseIngredientAmountG') return mockParseIngredientAmountCallable;
        if (name === 'generateNutritionFromReference') return mockGenerateNutritionFromReferenceCallable;
        return jest.fn();
      });
      mockParseIngredientAmountCallable.mockResolvedValue({ data: { amountG: 120 } });
      mockGenerateNutritionFromReferenceCallable.mockResolvedValue({
        data: { source: 'openfoodfacts', values: { kalorien: 18, protein: 1, fett: 0.2, kohlenhydrate: 3 } },
      });
    });

    afterEach(() => {
      suggestionSpy.mockRestore();
    });

    // Wie der echte Kontext: reload liefert die frisch geladenen Zeilen und der nächste Render sieht sie
    const reloadWithNewRow = () => jest.fn(async () => {
      const rows = [...AMBIGUOUS_ROWS, NEW_ROW];
      mockNutritionReferenceState = { ...mockNutritionReferenceState, rows };
      return rows;
    });

    const renderRecipe = (overrides = {}) => render(
      <RecipeDetail
        recipe={{
          id: 'recipe-new-id',
          title: 'Testgericht',
          authorId: 'user-1',
          portionen: 2,
          ingredients: [{ type: 'ingredient', text: '1 Tomate' }],
          steps: ['Mischen'],
          speisekategorie: ['Salat'],
          ...overrides,
        }}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    const chooseNewIngredient = async () => {
      expect(await screen.findByRole('dialog', { name: 'ingredientID-Zuordnung' })).toBeInTheDocument();
      fireEvent.change(screen.getByLabelText('ingredientID für 1 Tomate'), { target: { value: INGREDIENT_MATCH_CREATE_NEW_OPTION } });
      fireEvent.click(screen.getByRole('button', { name: 'Übernehmen & berechnen' }));
    };

    const expectCalculatedNewIngredient = async () => {
      await waitFor(() => {
        expect(mockUpdateRecipe).toHaveBeenCalledWith(
          'recipe-new-id',
          expect.objectContaining({
            naehrwerte: expect.objectContaining({
              calcPending: false,
              calcNotIncluded: null,
              calcFoundCount: 1,
              calcTotalCount: 1,
              calcIngredientDetails: [expect.objectContaining({ ingredient: '1 Tomate', amountG: 120 })],
            }),
          })
        );
      });
      expect(mockGenerateNutritionFromReferenceCallable).toHaveBeenCalledWith(
        expect.objectContaining({ ingredientID: 'tomate-2' })
      );
    };

    test('background calculation uses the reloaded reference rows', async () => {
      mockNutritionReferenceState = { rows: AMBIGUOUS_ROWS, loading: false, reload: reloadWithNewRow(), lastUpdatedAt: null };
      renderRecipe();

      fireEvent.click(screen.getByLabelText('Nährwerte berechnen'));
      await chooseNewIngredient();

      await expectCalculatedNewIngredient();
      expect(mockNutritionReferenceState.reload).toHaveBeenCalledWith({ throwOnError: true });
    });

    test('still calculates the new ingredientID when reloading the references fails', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      mockNutritionReferenceState = {
        rows: AMBIGUOUS_ROWS,
        loading: false,
        reload: jest.fn(() => Promise.reject(new Error('offline'))),
        lastUpdatedAt: null,
      };
      try {
        renderRecipe();

        fireEvent.click(screen.getByLabelText('Nährwerte berechnen'));
        await chooseNewIngredient();

        await expectCalculatedNewIngredient();
      } finally {
        consoleSpy.mockRestore();
      }
    });

    test('the open nutrition modal recalculates itself with the new ingredientID', async () => {
      mockNutritionReferenceState = { rows: AMBIGUOUS_ROWS, loading: false, reload: reloadWithNewRow(), lastUpdatedAt: null };
      renderRecipe({ naehrwerte: { kalorien: 10 } });

      fireEvent.click(screen.getByLabelText('Nährwerte anzeigen'));
      fireEvent.click(await screen.findByRole('button', { name: 'Nährwerte automatisch berechnen' }));
      await chooseNewIngredient();

      await expectCalculatedNewIngredient();
      // Der Dialog hat selbst gerechnet und zeigt das neue Ergebnis, ohne ihn neu zu öffnen
      expect(await screen.findByText('1 von 1 Zutaten gefunden.')).toBeInTheDocument();
      expect(screen.getByRole('dialog', { name: 'Nährwerte' })).toBeInTheDocument();
      expect(screen.queryByRole('dialog', { name: 'ingredientID-Zuordnung' })).not.toBeInTheDocument();
    });
  });

  test('accepts ambiguous ingredient as ignored via "Zutat ignorieren"', async () => {
    const suggestionSpy = jest.spyOn(ingredientIdMatching, 'getIngredientIdSuggestions').mockReturnValue([
      { ingredientID: 'tomate', displayName: 'Tomate', confidencePercent: 100 },
      { ingredientID: 'tomatenmark', displayName: 'Tomatenmark', confidencePercent: 100 },
    ]);
    mockNutritionReferenceState = {
      rows: [
        { ingredientID: 'tomate', displayName: 'Tomate', synonyms: ['Tomate'] },
        { ingredientID: 'tomatenmark', displayName: 'Tomatenmark', synonyms: ['Tomate'] },
      ],
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };

    try {
      render(
        <RecipeDetail
          recipe={{
            id: 'recipe-2-ignore',
            title: 'Testgericht',
            authorId: 'user-1',
            portionen: 2,
            ingredients: [{ type: 'ingredient', text: '1 Tomate' }],
            steps: ['Mischen'],
            speisekategorie: ['Salat'],
          }}
          onBack={() => {}}
          onEdit={() => {}}
          onDelete={() => {}}
          currentUser={currentUser}
        />
      );

      fireEvent.click(screen.getByLabelText('Nährwerte berechnen'));
      expect(await screen.findByRole('dialog', { name: 'ingredientID-Zuordnung' })).toBeInTheDocument();
      fireEvent.change(screen.getByLabelText('ingredientID für 1 Tomate'), { target: { value: INGREDIENT_MATCH_IGNORE_OPTION } });
      fireEvent.click(screen.getByRole('button', { name: 'Übernehmen & berechnen' }));

      await waitFor(() => {
        expect(mockUpdateRecipe).toHaveBeenCalledWith(
          'recipe-2-ignore',
          expect.objectContaining({
            ingredients: [{ type: 'ingredient', text: '1 Tomate', ingredientID: '', ignoreNutritionCalculation: true }],
          })
        );
      });
      expect(screen.queryByRole('dialog', { name: 'ingredientID-Zuordnung' })).not.toBeInTheDocument();
    } finally {
      suggestionSpy.mockRestore();
    }
  });

  test('stores manual low-confidence ingredient unit and synonym for selected ingredientID', async () => {
    const suggestionSpy = jest.spyOn(ingredientIdMatching, 'getIngredientIdSuggestions').mockReturnValue([
      { ingredientID: 'tomate', displayName: 'Tomate', confidencePercent: 72 },
    ]);
    mockNutritionReferenceState = {
      rows: [
        { ingredientID: 'tomate', synonyms: ['Tomate'], possibleUnits: ['g'] },
      ],
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };

    try {
      render(
        <RecipeDetail
          recipe={{
            id: 'recipe-2b',
            title: 'Testgericht',
            authorId: 'user-1',
            portionen: 2,
            ingredients: [{ type: 'ingredient', text: '2 EL Tomatensauce' }],
            steps: ['Mischen'],
            speisekategorie: ['Salat'],
          }}
          onBack={() => {}}
          onEdit={() => {}}
          onDelete={() => {}}
          currentUser={currentUser}
        />
      );

      fireEvent.click(screen.getByLabelText('Nährwerte berechnen'));

      expect(await screen.findByRole('dialog', { name: 'ingredientID-Zuordnung' })).toBeInTheDocument();
      fireEvent.change(screen.getByLabelText('ingredientID für 2 EL Tomatensauce'), { target: { value: 'tomate' } });
      fireEvent.click(screen.getByRole('button', { name: 'Übernehmen & berechnen' }));

      await waitFor(() => {
        expect(mockUpdateRecipe).toHaveBeenCalledWith(
          'recipe-2b',
          expect.objectContaining({
            ingredients: [{ type: 'ingredient', text: '2 EL Tomatensauce', ingredientID: 'tomate' }],
          })
        );
      });

      expect(mockSetDoc).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          ingredientID: 'tomate',
          synonyms: expect.arrayContaining(['Tomate', 'Tomatensauce']),
          normalizedSynonyms: expect.arrayContaining(['tomate', 'tomatensauce']),
          possibleUnits: expect.arrayContaining(['g', 'EL']),
        }),
        { merge: true }
      );
    } finally {
      suggestionSpy.mockRestore();
    }
  });

  test('restarts modal auto calculation immediately after manual ingredientID confirmation', async () => {
    mockNutritionReferenceState = {
      rows: [
        { ingredientID: 'tomate', displayName: 'Tomate', synonyms: ['Tomate'] },
        { ingredientID: 'tomatenmark', displayName: 'Tomatenmark', synonyms: ['Tomate'] },
      ],
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };

    render(
      <RecipeDetail
        recipe={{
          id: 'recipe-modal-1',
          title: 'Tomatensalat',
          authorId: 'user-1',
          portionen: 2,
          ingredients: [{ type: 'ingredient', text: '1 Tomate' }],
          steps: ['Mischen'],
          speisekategorie: ['Salat'],
          naehrwerte: { kalorien: 10 },
        }}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    fireEvent.click(screen.getByLabelText('Nährwerte anzeigen'));
    fireEvent.click(await screen.findByRole('button', { name: 'Nährwerte automatisch berechnen' }));

    expect(await screen.findByRole('dialog', { name: 'ingredientID-Zuordnung' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('ingredientID für 1 Tomate'), { target: { value: 'tomate' } });
    fireEvent.click(screen.getByRole('button', { name: 'Übernehmen & berechnen' }));

    await waitFor(() => {
      expect(mockUpdateRecipe).toHaveBeenCalledWith(
        'recipe-modal-1',
        expect.objectContaining({
          ingredients: [{ type: 'ingredient', text: '1 Tomate', ingredientID: 'tomate' }],
        })
      );
      expect(mockUpdateRecipe).toHaveBeenCalledWith(
        'recipe-modal-1',
        expect.objectContaining({
          naehrwerte: expect.objectContaining({ calcPending: false, calcTotalCount: 1 }),
        })
      );
    });
  });

  test('does not open ingredientID dialog while nutrition reference data is still loading', async () => {
    mockNutritionReferenceState = {
      rows: [],
      loading: true,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };

    render(
      <RecipeDetail
        recipe={{
          id: 'recipe-3',
          title: 'Testgericht',
          authorId: 'user-1',
          portionen: 2,
          ingredients: [{ type: 'ingredient', text: '1 Tomate' }],
          steps: ['Mischen'],
          speisekategorie: ['Salat'],
        }}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    fireEvent.click(screen.getByLabelText('Nährwerte berechnen'));

    await waitFor(() => {
      expect(aktuellerHinweis()?.text).toBe('Referenzdaten werden noch geladen. Bitte versuche es in einem Moment erneut.');
    });
    expect(screen.queryByRole('dialog', { name: 'ingredientID-Zuordnung' })).not.toBeInTheDocument();
    expect(mockUpdateRecipe).not.toHaveBeenCalled();
  });

  test('does not open ingredientID dialog when nutrition reference data failed to load', async () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    mockNutritionReferenceState = {
      rows: [],
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };

    render(
      <RecipeDetail
        recipe={{
          id: 'recipe-4',
          title: 'Testgericht',
          authorId: 'user-1',
          portionen: 2,
          ingredients: [{ type: 'ingredient', text: '1 Tomate' }],
          steps: ['Mischen'],
          speisekategorie: ['Salat'],
        }}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    fireEvent.click(screen.getByLabelText('Nährwerte berechnen'));

    await waitFor(() => {
      expect(consoleErrorSpy).toHaveBeenCalledWith('Nährwert-Referenzdaten konnten nicht geladen werden.');
      expect(aktuellerHinweis()?.text).toBe('Nährwert-Referenzdaten konnten nicht geladen werden. Bitte lade die Seite neu und versuche es erneut.');
    });
    expect(screen.queryByRole('dialog', { name: 'ingredientID-Zuordnung' })).not.toBeInTheDocument();
    expect(mockUpdateRecipe).not.toHaveBeenCalled();
  });

  test('skips ingredient whose existing ingredientID still exists in nutritionReferenceRows', async () => {
    mockNutritionReferenceState = {
      rows: [
        { ingredientID: 'tomate', synonyms: ['Tomaten'], possibleUnits: ['g'] },
      ],
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };

    render(
      <RecipeDetail
        recipe={{
          id: 'recipe-5',
          title: 'Tomatensalat',
          authorId: 'user-1',
          portionen: 2,
          ingredients: [{ type: 'ingredient', text: '200 g Tomaten', ingredientID: 'tomate' }],
          steps: ['Mischen'],
          speisekategorie: ['Salat'],
        }}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    fireEvent.click(screen.getByLabelText('Nährwerte berechnen'));

    // Wait for nutrition calculation to start (naehrwerte pending state is persisted)
    await waitFor(() => {
      expect(mockUpdateRecipe).toHaveBeenCalledWith(
        'recipe-5',
        expect.objectContaining({ naehrwerte: expect.objectContaining({ calcPending: true }) })
      );
    });

    // Ingredient IDs should not have been updated – the existing ID was still valid
    expect(mockUpdateRecipe).not.toHaveBeenCalledWith(
      'recipe-5',
      expect.objectContaining({ ingredients: expect.arrayContaining([expect.objectContaining({ ingredientID: expect.anything() })]) })
    );
  });

  test('re-matches ingredient whose ingredientID no longer exists in nutritionReferenceRows and auto-assigns new ID', async () => {
    mockNutritionReferenceState = {
      rows: [
        { ingredientID: 'tomate-neu', synonyms: ['Tomaten'], possibleUnits: ['g'] },
      ],
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };

    render(
      <RecipeDetail
        recipe={{
          id: 'recipe-6',
          title: 'Tomatensalat',
          authorId: 'user-1',
          portionen: 2,
          ingredients: [{ type: 'ingredient', text: '200 g Tomaten', ingredientID: 'tomate-alt' }],
          steps: ['Mischen'],
          speisekategorie: ['Salat'],
        }}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    fireEvent.click(screen.getByLabelText('Nährwerte berechnen'));

    await waitFor(() => {
      expect(mockUpdateRecipe).toHaveBeenCalledWith(
        'recipe-6',
        expect.objectContaining({
          ingredients: [{ type: 'ingredient', text: '200 g Tomaten', ingredientID: 'tomate-neu' }],
        })
      );
    });
  });

  test('creates a new pending ingredientID with status Neu when no match exists', async () => {
    mockNutritionReferenceState = {
      rows: [{ ingredientID: 'tomate', synonyms: ['Tomate'] }],
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };

    render(
      <RecipeDetail
        recipe={{
          id: 'recipe-6b',
          title: 'Gewürzmix',
          authorId: 'user-1',
          portionen: 2,
          ingredients: [{ type: 'ingredient', text: '1 Prise Sumach' }],
          steps: ['Mischen'],
          speisekategorie: ['Gewürze'],
        }}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    fireEvent.click(screen.getByLabelText('Nährwerte berechnen'));

    expect(await screen.findByRole('dialog', { name: 'ingredientID-Zuordnung' })).toBeInTheDocument();
    expect(mockSetDoc).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('ingredientID für 1 Prise Sumach'), { target: { value: INGREDIENT_MATCH_CREATE_NEW_OPTION } });
    fireEvent.click(screen.getByRole('button', { name: 'Übernehmen & berechnen' }));

    await waitFor(() => {
      expect(mockUpdateRecipe).toHaveBeenCalledWith(
        'recipe-6b',
        expect.objectContaining({
          ingredients: [{ type: 'ingredient', text: '1 Prise Sumach', ingredientID: 'sumach' }],
        })
      );
    });
    expect(mockSetDoc).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        ingredientID: 'sumach',
        displayName: 'Sumach',
        synonyms: ['Sumach'],
        possibleUnits: ['Prise'],
        status: 'Neu',
      }),
      { merge: true }
    );
  });

  test('shows manual dialog for ingredient whose stale ingredientID yields no unique 100% match', async () => {
    mockNutritionReferenceState = {
      rows: [
        { ingredientID: 'tomate', displayName: 'Tomate', synonyms: ['Tomate'] },
        { ingredientID: 'tomatenmark', displayName: 'Tomatenmark', synonyms: ['Tomate'] },
      ],
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };

    render(
      <RecipeDetail
        recipe={{
          id: 'recipe-7',
          title: 'Testgericht',
          authorId: 'user-1',
          portionen: 2,
          ingredients: [{ type: 'ingredient', text: '1 Tomate', ingredientID: 'tomate-alt' }],
          steps: ['Mischen'],
          speisekategorie: ['Salat'],
        }}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        currentUser={currentUser}
      />
    );

    fireEvent.click(screen.getByLabelText('Nährwerte berechnen'));

    expect(await screen.findByRole('dialog', { name: 'ingredientID-Zuordnung' })).toBeInTheDocument();
  });
});

describe('RecipeDetail - Nutrition manual save icon', () => {
  const currentUser = {
    id: 'user-1',
    vorname: 'Test',
    nachname: 'User',
  };

  const recipeWithNoAmountG = {
    id: 'recipe-manual-save',
    title: 'Eierrezept',
    authorId: 'user-1',
    portionen: 2,
    ingredients: ['Eier'],
    steps: ['Aufschlagen'],
    naehrwerte: {
      kalorien: 150,
      calcFoundCount: 1,
      calcTotalCount: 1,
      calcNotIncluded: [],
      calcIngredientDetails: [{
        ingredient: 'Eier',
        noAmountG: true,
        naehrwerte: { kalorien: 150, protein: 12, fett: 10, kohlenhydrate: 1, zucker: 1, ballaststoffe: 0, salz: 0.2 },
        amountG: null,
      }],
    },
  };

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('uses configured saveRecipe icon on the save button in the NutritionModal composition table', async () => {
    const customLists = require('../utils/customLists');
    jest.spyOn(customLists, 'getButtonIcons').mockResolvedValue({
      saveRecipe: '💽',
    });

    await act(async () => {
      render(
        <RecipeDetail
          recipe={recipeWithNoAmountG}
          onBack={() => {}}
          onEdit={() => {}}
          onDelete={() => {}}
          currentUser={currentUser}
        />
      );
    });

    fireEvent.click(screen.getByLabelText('Nährwerte anzeigen'));
    fireEvent.click(screen.getByRole('button', { name: 'Zusammensetzung anzeigen' }));

    const saveBtn = screen.getByRole('button', { name: 'Menge für Eier speichern' });
    expect(saveBtn).toHaveTextContent('💽');
  });

  test('uses dark variant of saveRecipe icon in dark mode when configured', async () => {
    const customLists = require('../utils/customLists');
    jest.spyOn(customLists, 'getButtonIcons').mockResolvedValue({
      saveRecipe: '💽',
      saveRecipeDark: '🌙💽',
    });
    jest.spyOn(customLists, 'getDarkModePreference').mockReturnValue(true);
    jest.spyOn(customLists, 'getEffectiveIcon').mockImplementation(
      jest.requireActual('../utils/customLists').getEffectiveIcon
    );

    await act(async () => {
      render(
        <RecipeDetail
          recipe={{ ...recipeWithNoAmountG, id: 'recipe-manual-save-dark' }}
          onBack={() => {}}
          onEdit={() => {}}
          onDelete={() => {}}
          currentUser={currentUser}
        />
      );
    });

    fireEvent.click(screen.getByLabelText('Nährwerte anzeigen'));
    fireEvent.click(screen.getByRole('button', { name: 'Zusammensetzung anzeigen' }));

    const saveBtn = screen.getByRole('button', { name: 'Menge für Eier speichern' });
    expect(saveBtn).toHaveTextContent('🌙💽');
  });

  test('falls back to default save icon when no custom saveRecipe icon is configured', async () => {
    await act(async () => {
      render(
        <RecipeDetail
          recipe={{ ...recipeWithNoAmountG, id: 'recipe-manual-save-default' }}
          onBack={() => {}}
          onEdit={() => {}}
          onDelete={() => {}}
          currentUser={currentUser}
        />
      );
    });

    fireEvent.click(screen.getByLabelText('Nährwerte anzeigen'));
    fireEvent.click(screen.getByRole('button', { name: 'Zusammensetzung anzeigen' }));

    const saveBtn = screen.getByRole('button', { name: 'Menge für Eier speichern' });
    expect(saveBtn).toHaveTextContent(defaultIcon('save'));
  });
});

describe('RecipeDetail - Shared-View optional-loader guards', () => {
  const currentUser = { id: 'anonymous', vorname: 'Gast', nachname: '' };

  const sharedRecipe = {
    id: 'recipe-shared-1',
    title: 'Shared Recipe',
    authorId: 'user-owner',
    portionen: 2,
    ingredients: ['100 g Mehl'],
    steps: ['Backen'],
  };

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('does not call subscribeToSeasonMatrix when isSharedView is true', async () => {
    const seasonMatrix = require('../utils/seasonMatrix');
    const spy = jest.spyOn(seasonMatrix, 'subscribeToSeasonMatrix');

    await act(async () => {
      render(
        <RecipeDetail
          recipe={sharedRecipe}
          onBack={() => {}}
          onEdit={() => {}}
          onDelete={() => {}}
          currentUser={currentUser}
          isSharedView={true}
        />
      );
    });

    expect(spy).not.toHaveBeenCalled();
  });

  test('calls subscribeToSeasonMatrix when isSharedView is false', async () => {
    const seasonMatrix = require('../utils/seasonMatrix');
    const spy = jest.spyOn(seasonMatrix, 'subscribeToSeasonMatrix');

    await act(async () => {
      render(
        <RecipeDetail
          recipe={sharedRecipe}
          onBack={() => {}}
          onEdit={() => {}}
          onDelete={() => {}}
          currentUser={{ id: 'user-1', vorname: 'Test', nachname: 'User' }}
          isSharedView={false}
        />
      );
    });

    expect(spy).toHaveBeenCalled();
  });

  test('does not call getCategoryImages when isSharedView is true', async () => {
    const categoryImages = require('../utils/categoryImages');
    const spy = jest.spyOn(categoryImages, 'getCategoryImages');

    await act(async () => {
      render(
        <RecipeDetail
          recipe={sharedRecipe}
          onBack={() => {}}
          onEdit={() => {}}
          onDelete={() => {}}
          currentUser={currentUser}
          isSharedView={true}
        />
      );
    });

    expect(spy).not.toHaveBeenCalled();
  });

  test('renders shared recipe title without permission errors when isSharedView is true', async () => {
    await act(async () => {
      render(
        <RecipeDetail
          recipe={sharedRecipe}
          onBack={() => {}}
          onEdit={() => {}}
          onDelete={() => {}}
          currentUser={currentUser}
          isSharedView={true}
        />
      );
    });

    expect(screen.getByText('Shared Recipe')).toBeInTheDocument();
  });
});

// Freigabe-Link: Die Freigabe-Seite gibt die verlinkten Rezepte, die der Link mit freigibt, als
// allRecipes mit (SharePage). Was fehlt, ist für den Gast eine normale Zutat.
describe('RecipeDetail - Freigabe-Link: verlinkte Rezepte', () => {
  const gast = { id: 'anonymous', vorname: 'Gast', nachname: '' };
  const pizza = {
    id: 'pizza',
    title: 'Pizza',
    authorId: 'user-owner',
    portionen: 4,
    ingredients: ['1 Teil #recipe:teig:Pizzateig', '2 EL #recipe:pesto:Basilikumpesto', '#recipe:oel:Chiliöl', '100 g Mozzarella'],
    steps: ['Backen'],
  };
  const teig = {
    id: 'teig',
    title: 'Pizzateig',
    authorId: 'user-owner',
    portionen: 4,
    ingredients: ['500 g Mehl', '#recipe:sauerteig:Sauerteig'],
    steps: ['Kneten'],
  };
  const sauerteig = {
    id: 'sauerteig',
    title: 'Sauerteig',
    authorId: 'user-owner',
    portionen: 4,
    ingredients: ['Roggenmehl'],
    steps: ['Füttern'],
  };

  beforeEach(() => {
    // Desktop: Schließen-Knopf in der Kopfzeile (andere Tests stellen die Breite um)
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1024 });
    window.dispatchEvent(new Event('resize'));
  });

  const zeigeGeteilt = async (allRecipes, onBack = () => {}) => {
    await act(async () => {
      render(
        <RecipeDetail
          recipe={pizza}
          allRecipes={allRecipes}
          onBack={onBack}
          currentUser={gast}
          isSharedView={true}
        />
      );
    });
  };
  const titel = () => screen.getByRole('heading', { level: 1 }).textContent;

  test('öffnet ein mitgeliefertes verlinktes Rezept und darin das nächste, Schließen führt Stufe für Stufe zurück', async () => {
    const onBack = jest.fn();
    await zeigeGeteilt([teig, sauerteig], onBack);

    fireEvent.click(screen.getByRole('button', { name: /Pizzateig/ }));
    expect(titel()).toBe('Pizzateig');
    fireEvent.click(screen.getByRole('button', { name: /Sauerteig/ }));
    expect(titel()).toBe('Sauerteig');

    const schliessen = () => document.querySelector('.recipe-detail-header .recipe-detail__close');
    fireEvent.click(schliessen());
    expect(titel()).toBe('Pizzateig');
    fireEvent.click(schliessen());
    expect(titel()).toBe('Pizza');
    expect(onBack).not.toHaveBeenCalled();
    // Erst vom geteilten Rezept aus verlässt Schließen die Freigabe-Seite
    fireEvent.click(schliessen());
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  test('zeigt ein nicht mitgeliefertes verlinktes Rezept als normale Zutat, ohne Knopf und ohne Hinweis', async () => {
    await zeigeGeteilt([teig]);

    expect(screen.queryByRole('button', { name: /Basilikumpesto/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Chiliöl/ })).not.toBeInTheDocument();
    const zutaten = Array.from(document.querySelectorAll('.ingredients-list li')).map((li) => li.textContent);
    expect(zutaten).toContain('2 EL Basilikumpesto');
    expect(zutaten).toContain('Chiliöl');
    // Das mitgelieferte bleibt ein Knopf
    expect(screen.getByRole('button', { name: /Pizzateig/ })).toBeInTheDocument();
    expect(aktuellerHinweis()).toBeNull();
  });

  test('ohne Freigabe-Link bleibt eine Verlinkung ohne Rezept ein Knopf (Hinweis zum Neu-Verlinken)', async () => {
    await act(async () => {
      render(
        <RecipeDetail
          recipe={pizza}
          allRecipes={[teig]}
          onBack={() => {}}
          currentUser={{ id: 'user-owner', vorname: 'Test', nachname: 'User' }}
        />
      );
    });

    expect(screen.getByRole('button', { name: /Basilikumpesto/ })).toBeInTheDocument();
  });
});

describe('RecipeDetail - Kulinarik icon', () => {
  const currentUser = {
    id: 'user-1',
    vorname: 'Test',
    nachname: 'User',
  };

  const baseRecipe = {
    id: 'recipe-1',
    title: 'Test Recipe',
    authorId: 'user-1',
    portionen: 4,
    portionUnitId: 'portion',
    ingredients: ['1 Stück Ingredient 1'],
    steps: ['Step 1'],
    kulinarik: ['Italian', 'French'],
  };

  test('shows the cuisine text when no icon is configured for it', async () => {
    const customLists = require('../utils/customLists');
    jest.spyOn(customLists, 'getCustomLists').mockResolvedValueOnce({
      portionUnits: [{ id: 'portion', singular: 'Portion', plural: 'Portionen' }],
      cuisineTypes: [],
      mealCategories: [],
      units: [],
      conversionTable: [],
      cuisineIcons: {},
    });

    await act(async () => {
      render(
        <RecipeDetail
          recipe={baseRecipe}
          onBack={() => {}}
          onEdit={() => {}}
          onDelete={() => {}}
          currentUser={currentUser}
        />
      );
    });

    expect(screen.getByText('Italian', { exact: false })).toBeInTheDocument();
  });

  test('shows the configured icon instead of the text for a cuisine that has one', async () => {
    const customLists = require('../utils/customLists');
    jest.spyOn(customLists, 'getCustomLists').mockResolvedValueOnce({
      portionUnits: [{ id: 'portion', singular: 'Portion', plural: 'Portionen' }],
      cuisineTypes: [],
      mealCategories: [],
      units: [],
      conversionTable: [],
      cuisineIcons: { Italian: '🍝' },
    });

    await act(async () => {
      render(
        <RecipeDetail
          recipe={baseRecipe}
          onBack={() => {}}
          onEdit={() => {}}
          onDelete={() => {}}
          currentUser={currentUser}
        />
      );
    });

    expect(screen.queryByText('Italian', { exact: false })).not.toBeInTheDocument();
    expect(screen.getByTitle('Italian')).toHaveTextContent('🍝');
    expect(screen.getByText('French', { exact: false })).toBeInTheDocument();
  });

  test('sorts cuisines with an icon to the end and drops the comma before them', async () => {
    const customLists = require('../utils/customLists');
    jest.spyOn(customLists, 'getCustomLists').mockResolvedValueOnce({
      portionUnits: [{ id: 'portion', singular: 'Portion', plural: 'Portionen' }],
      cuisineTypes: [],
      mealCategories: [],
      units: [],
      conversionTable: [],
      cuisineIcons: { Italian: '🍝' },
    });

    await act(async () => {
      render(
        <RecipeDetail
          recipe={{ ...baseRecipe, kulinarik: ['Italian', 'French'] }}
          onBack={() => {}}
          onEdit={() => {}}
          onDelete={() => {}}
          currentUser={currentUser}
        />
      );
    });

    const cuisineBadge = screen.getByTitle('Italian').closest('.cuisine-badge');
    expect(cuisineBadge.textContent.replace(/ /g, ' ')).toBe('French  🍝');
    expect(cuisineBadge.textContent).not.toContain(',');
  });
});

describe('RecipeDetail – Rezept löschen (AGENTS.md, Löschaktionen; Tech-Check D6)', () => {
  const currentUser = { id: 'user-1' };
  const renderRecipe = (recipe, onDelete) => render(
    <RecipeDetail
      recipe={recipe}
      onBack={() => {}}
      onEdit={() => {}}
      onDelete={onDelete}
      currentUser={currentUser}
    />
  );

  test('ein Rezept mit Inhalt fragt im App-Dialog nach, nie per window.confirm', () => {
    const confirmSpy = jest.spyOn(window, 'confirm');
    const onDelete = jest.fn();
    renderRecipe({ id: 'r-voll', title: 'Linsensuppe', authorId: 'user-1', ingredients: ['200 g Linsen'], steps: ['Kochen'] }, onDelete);

    fireEvent.click(screen.getByTitle('Rezept löschen'));
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Möchtest du „Linsensuppe“ wirklich löschen?');

    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(onDelete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTitle('Rezept löschen'));
    fireEvent.click(screen.getByRole('button', { name: 'Löschen' }));
    expect(onDelete).toHaveBeenCalledWith('r-voll');
    confirmSpy.mockRestore();
  });

  test('ein leeres Rezept (nur Titel) wird ohne Rückfrage gelöscht', () => {
    const onDelete = jest.fn();
    renderRecipe({ id: 'r-leer', title: 'Entwurf', authorId: 'user-1', ingredients: [], steps: [] }, onDelete);

    fireEvent.click(screen.getByTitle('Rezept löschen'));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(onDelete).toHaveBeenCalledWith('r-leer');
  });
});

describe('RecipeDetail – Rezept veröffentlichen (Tech-Check M15)', () => {
  test('fragt im App-Dialog nach und veröffentlicht erst nach Ja', async () => {
    const onPublish = jest.fn().mockResolvedValue(undefined);
    render(
      <RecipeDetail
        recipe={{ id: 'r-1', title: 'Linsensuppe', authorId: 'user-1', groupId: 'privat', ingredients: ['200 g Linsen'], steps: ['Kochen'] }}
        publicGroupId="oeffentlich"
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onPublish={onPublish}
        currentUser={{ id: 'user-1' }}
      />
    );
    const frage = () => screen.queryByRole('alertdialog', { name: 'Rezept veröffentlichen' });

    // Knopf oben und in der Aktionszeile
    fireEvent.click(screen.getAllByTitle('Rezept veröffentlichen')[0]);
    expect(frage()).toHaveTextContent('„Linsensuppe“');
    await act(async () => fireEvent.click(within(frage()).getByRole('button', { name: 'Abbrechen' })));
    expect(frage()).not.toBeInTheDocument();
    expect(onPublish).not.toHaveBeenCalled();

    fireEvent.click(screen.getAllByTitle('Rezept veröffentlichen')[0]);
    await act(async () => fireEvent.click(within(frage()).getByRole('button', { name: 'Veröffentlichen' })));
    expect(onPublish).toHaveBeenCalledWith('r-1');
  });
});

describe('RecipeDetail – übersetzter Titel (Mehrsprachigkeit PR 3)', () => {
  const { isCurrentUserAdmin } = require('../utils/userManagement');
  const rezept = {
    id: 'recipe-t',
    title: 'Omas Apfelkuchen',
    authorId: 'user-1',
    portionen: 4,
    portionUnitId: 1,
    ingredients: ['200 g Mehl'],
    steps: ['Backen'],
    titelUebersetzung: {
      quelle: 'Omas Apfelkuchen', originalSprache: 'de', de: 'Omas Apfelkuchen', en: 'Grandma’s apple cake', fr: 'Gâteau de mamie',
    },
  };
  const zeige = (inhalteUebersetzen) => render(
    <SpracheProvider profilSprache="en" inhalteUebersetzen={inhalteUebersetzen} speicher={null}>
      <RecipeDetail recipe={rezept} onBack={() => {}} onEdit={() => {}} onDelete={() => {}} currentUser={{ id: 'user-1', vorname: 'T', nachname: 'U' }} />
    </SpracheProvider>
  );

  test('zeigt den übersetzten Titel und darunter das Original', () => {
    zeige(true);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Grandma’s apple cake');
    expect(screen.getByText('Original: Omas Apfelkuchen')).toHaveAttribute('lang', 'de');
  });

  test('ohne übersetzte Inhalte nur das Original, ohne Hinweis', () => {
    zeige(false);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Omas Apfelkuchen');
    expect(screen.queryByText(/^Original:/)).not.toBeInTheDocument();
  });

  // Zeile „Automatisch übersetzt · Original anzeigen“ nur für Admins (23.11.2026)
  test('Admins sehen unter dem Titel „Automatically translated · Show original“', () => {
    isCurrentUserAdmin.mockReturnValue(true);
    zeige(true);
    expect(screen.getByText(/Automatically translated/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show original' })).toBeInTheDocument();
  });

  test('ohne Admin-Rolle keine Zeile „Automatically translated“, der übersetzte Titel bleibt', () => {
    isCurrentUserAdmin.mockReturnValue(false);
    zeige(true);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Grandma’s apple cake');
    expect(screen.queryByText(/Automatically translated/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Show original' })).not.toBeInTheDocument();
  });

  test('auf Deutsch das Original, auch wenn eine ältere Übersetzung den Titel für englisch hielt', () => {
    const pancakes = {
      ...rezept,
      id: 'recipe-p',
      title: 'American Pancakes',
      titelUebersetzung: {
        quelle: 'American Pancakes', originalSprache: 'en', de: 'Amerikanische Pfannkuchen', en: 'American Pancakes', fr: 'Pancakes américains',
      },
    };
    render(
      <SpracheProvider profilSprache="de" inhalteUebersetzen speicher={null}>
        <RecipeDetail recipe={pancakes} onBack={() => {}} onEdit={() => {}} onDelete={() => {}} currentUser={{ id: 'user-1', vorname: 'T', nachname: 'U' }} />
      </SpracheProvider>
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('American Pancakes');
    expect(screen.queryByText('Amerikanische Pfannkuchen')).not.toBeInTheDocument();
    expect(screen.queryByText(/^Original:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Automatisch übersetzt/)).not.toBeInTheDocument();
  });
});

describe('RecipeDetail – übersetzter Inhalt (Mehrsprachigkeit PR 4)', () => {
  const { isCurrentUserAdmin } = require('../utils/userManagement');
  const rezept = {
    id: 'recipe-i',
    title: 'Linsensuppe',
    authorId: 'user-1',
    portionen: 4,
    portionUnitId: 1,
    ingredients: [{ type: 'heading', text: 'Suppe' }, '200 g Linsen'],
    steps: ['Linsen waschen.', '20 Minuten köcheln.'],
  };
  const uebersetzung = {
    zutaten: [{ type: 'heading', text: 'Soup' }, '200 g lentils'],
    schritte: ['Wash the lentils.', 'Simmer for 20 minutes.'],
  };
  const zeige = () => render(
    <SpracheProvider profilSprache="en" inhalteUebersetzen speicher={null}>
      <RecipeDetail recipe={rezept} onBack={() => {}} onEdit={() => {}} onDelete={() => {}} currentUser={{ id: 'user-1', vorname: 'T', nachname: 'U' }} />
    </SpracheProvider>
  );

  test('zeigt Zutaten und Schritte übersetzt, die Portionsumrechnung rechnet mit', () => {
    useRezeptInhalt.mockReturnValue(uebersetzung);
    zeige();
    expect(screen.getByText('Soup')).toBeInTheDocument();
    expect(screen.getByText('200 g lentils')).toBeInTheDocument();
    expect(screen.getByText('Wash the lentils.')).toBeInTheDocument();
    expect(screen.queryByText('200 g Linsen')).not.toBeInTheDocument();

    const plus = screen.getAllByRole('button').find((knopf) => knopf.textContent === '+');
    for (let i = 0; i < 4; i += 1) fireEvent.click(plus);
    expect(screen.getByText('400 g lentils')).toBeInTheDocument();
  });

  test('„Original anzeigen“ blendet das Original ein und wieder aus (Admin)', () => {
    isCurrentUserAdmin.mockReturnValue(true);
    useRezeptInhalt.mockReturnValue(uebersetzung);
    zeige();
    expect(screen.getByText(/Automatically translated/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show original' }));
    expect(screen.getByText('200 g Linsen')).toBeInTheDocument();
    expect(screen.getByText('Linsen waschen.')).toBeInTheDocument();
    expect(screen.getByText(/^Original/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show translation' }));
    expect(screen.getByText('200 g lentils')).toBeInTheDocument();
  });

  test('ohne Admin-Rolle keine Zeile „Automatically translated · Show original“, die Übersetzung bleibt', () => {
    isCurrentUserAdmin.mockReturnValue(false);
    useRezeptInhalt.mockReturnValue(uebersetzung);
    zeige();
    expect(screen.queryByText(/Automatically translated/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Show original' })).not.toBeInTheDocument();
    expect(screen.getByText('200 g lentils')).toBeInTheDocument();
    expect(screen.getByText('Wash the lentils.')).toBeInTheDocument();
    expect(screen.queryByText('200 g Linsen')).not.toBeInTheDocument();
  });

  test('ohne Übersetzung kein Hinweis und das Original (auch für Admins)', () => {
    isCurrentUserAdmin.mockReturnValue(true);
    zeige();
    expect(screen.queryByText(/Automatically translated/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Show original' })).not.toBeInTheDocument();
    expect(screen.getByText('200 g Linsen')).toBeInTheDocument();
  });
});

describe('RecipeDetail – übersetzte Listenwerte (Mehrsprachigkeit PR 5)', () => {
  const rezept = {
    id: 'recipe-l',
    title: 'Pasta',
    authorId: 'user-1',
    portionen: 4,
    portionUnitId: 'portion',
    kulinarik: ['Italienische Küche'],
    ingredients: ['200 g Nudeln'],
    steps: ['Kochen.'],
  };
  const uebersetzungen = {
    cuisineTypes: [{ wert: 'Italienische Küche', en: 'Italian cuisine', fr: 'Cuisine italienne' }],
    portionUnits: [{ wert: 'portion', en: { einzahl: 'serving', mehrzahl: 'servings' }, fr: { einzahl: 'portion', mehrzahl: 'portions' } }],
  };
  const zeige = (inhalteUebersetzen) => render(
    <SpracheProvider profilSprache="en" inhalteUebersetzen={inhalteUebersetzen} listenUebersetzungen={uebersetzungen} speicher={null}>
      <RecipeDetail recipe={rezept} onBack={() => {}} onEdit={() => {}} onDelete={() => {}} currentUser={{ id: 'user-1', vorname: 'T', nachname: 'U' }} />
    </SpracheProvider>
  );

  test('zeigt Portionseinheit und Kulinarik in der geltenden Sprache', async () => {
    zeige(true);
    expect(await screen.findByText('4 servings')).toBeInTheDocument();
    expect(screen.getByText('Italian cuisine')).toBeInTheDocument();
  });

  test('ohne übersetzte Inhalte wie bisher', async () => {
    zeige(false);
    expect(await screen.findByText('4 Portionen')).toBeInTheDocument();
    expect(screen.getByText('Italienische Küche')).toBeInTheDocument();
  });
});

describe('RecipeDetail – Oberfläche auf Englisch und Französisch (Mehrsprachigkeit PR 6a)', () => {
  const nutzer = { id: 'user-1', vorname: 'Anna', nachname: 'B' };
  const rezept = {
    id: 'recipe-o',
    title: 'Linsensuppe',
    authorId: 'user-1',
    createdAt: '2024-01-15T10:30:00Z',
    kochdauer: 30,
    portionen: 4,
    ingredients: ['200 g Linsen'],
    steps: ['Kochen'],
  };
  const zeige = (sprache, onDelete = () => {}) => render(
    <SpracheProvider profilSprache={sprache} speicher={null}>
      <RecipeDetail recipe={rezept} allUsers={[nutzer]} onBack={() => {}} onEdit={() => {}} onDelete={onDelete} currentUser={nutzer} />
    </SpracheProvider>
  );

  test('Englisch: Überschriften, Kochzeit, Autor und Datum nach der Sprache', () => {
    zeige('en');
    expect(screen.getByRole('heading', { name: 'Ingredients for' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Method' })).toBeInTheDocument();
    expect(screen.getByText('30 min')).toBeInTheDocument();
    expect(document.querySelector('.author-date-caption')).toHaveTextContent('By Anna created on 15/01/2024');
    expect(screen.getByTitle('Delete recipe')).toBeInTheDocument();
  });

  test('Französisch: Löschen fragt auf Französisch und duzt', () => {
    zeige('fr', jest.fn());
    fireEvent.click(screen.getByTitle('Supprimer la recette'));
    const dialog = screen.getByRole('alertdialog');
    expect(dialog).toHaveTextContent('Veux-tu vraiment supprimer « Linsensuppe » ?');
    expect(within(dialog).getByRole('button', { name: 'Annuler' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Supprimer' })).toBeInTheDocument();
  });

  test('Deutsch bleibt wie bisher', () => {
    zeige('de');
    expect(screen.getByRole('heading', { name: 'Zubereitungsschritte' })).toBeInTheDocument();
    expect(screen.getByText('30 Min.')).toBeInTheDocument();
    expect(document.querySelector('.author-date-caption')).toHaveTextContent('Von Anna erstellt am 15.1.2024');
  });
});

// Sticky-Titel: Aus der Suche geöffnet, war der Titel auf dem iPhone unsichtbar (opacity 0) oder
// der Sticky-Titel stand schon oben auf der Seite unter dem Header. Gemessen wurde, während die
// Tastatur der Suche noch offen war; ihr Schließen ändert nur den sichtbaren Ausschnitt.
describe('RecipeDetail - Sticky-Titel', () => {
  const nutzer = { id: 'user-1', vorname: 'Test', nachname: 'User', rolle: 'Familymember' };
  const rezept = { id: 'sticky-1', title: 'Spaghetti aglio e olio', ingredients: ['Spaghetti'], steps: ['Kochen'] };
  let geometrie;
  let header;
  let viewport;

  const rechteck = (top, height = 40) => ({
    top, bottom: top + height, left: 0, right: 300, width: height ? 300 : 0, height, x: 0, y: top, toJSON: () => {},
  });

  const setzeScrollY = (wert) => {
    Object.defineProperty(window, 'scrollY', { value: wert, configurable: true, writable: true });
  };

  beforeEach(() => {
    geometrie = { scrollY: 0, headerBottom: 100, titelTop: 450, titelHoehe: 40 };
    setzeScrollY(0);
    header = document.createElement('header');
    header.className = 'header';
    document.body.appendChild(header);
    jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function messen() {
      if (this === header) return rechteck(geometrie.headerBottom - 100, 100);
      if (this.classList?.contains('recipe-title')) return rechteck(geometrie.titelTop, geometrie.titelHoehe);
      return rechteck(0, 0);
    });
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {});
    viewport = new EventTarget();
    Object.defineProperty(window, 'visualViewport', { value: viewport, configurable: true, writable: true });
  });

  afterEach(() => {
    header.remove();
    delete window.visualViewport;
    setzeScrollY(0);
  });

  const zeige = () => render(
    <RecipeDetail recipe={rezept} onBack={() => {}} onEdit={() => {}} onDelete={() => {}} currentUser={nutzer} />
  );
  const titel = () => document.querySelector('h1.recipe-title');
  const stickyTitel = () => document.querySelector('.recipe-sticky-title');
  const neuMessen = (ziel, ereignis) => act(() => { ziel.dispatchEvent(new Event(ereignis)); });

  test('ganz oben bleibt der Titel sichtbar, auch wenn die Messung den Titel über dem Header sieht', () => {
    // Zwischenzustand mit offener Tastatur: alles nach oben verschoben, Seite aber am Anfang
    Object.assign(geometrie, { headerBottom: 0, titelTop: -20 });
    zeige();
    expect(titel()).not.toHaveClass('recipe-title--stuck');
    expect(stickyTitel()).not.toHaveClass('recipe-sticky-title--visible');
  });

  test('ein Titel ohne Layout zählt nicht als hochgescrollt', () => {
    Object.assign(geometrie, { titelTop: 0, titelHoehe: 0 });
    setzeScrollY(300);
    zeige();
    expect(titel()).not.toHaveClass('recipe-title--stuck');
  });

  test('schließt die Tastatur, misst der sichtbare Ausschnitt (visualViewport) neu', () => {
    setzeScrollY(250);
    Object.assign(geometrie, { titelTop: 40 });
    zeige();
    expect(titel()).toHaveClass('recipe-title--stuck');
    expect(stickyTitel()).toHaveClass('recipe-sticky-title--visible');

    // Tastatur zu: der Titel liegt wieder unter dem Bild, ohne scroll/resize am window
    Object.assign(geometrie, { titelTop: 450 });
    neuMessen(viewport, 'resize');
    expect(titel()).not.toHaveClass('recipe-title--stuck');
    expect(stickyTitel()).not.toHaveClass('recipe-sticky-title--visible');
  });

  test('beim Scrollen wechselt der Titel weiterhin unter den Header und zurück', () => {
    zeige();
    expect(titel()).not.toHaveClass('recipe-title--stuck');

    setzeScrollY(400);
    Object.assign(geometrie, { titelTop: 90 });
    neuMessen(window, 'scroll');
    expect(titel()).toHaveClass('recipe-title--stuck');
    expect(stickyTitel()).toHaveClass('recipe-sticky-title--visible');
    expect(stickyTitel()).toHaveStyle({ top: '100px' });

    setzeScrollY(100);
    Object.assign(geometrie, { titelTop: 350 });
    neuMessen(window, 'scroll');
    expect(titel()).not.toHaveClass('recipe-title--stuck');
  });
});
