import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import MobileSearchOverlay from './MobileSearchOverlay';
import { SpracheProvider } from '../contexts/SpracheContext';

const mockNutritionReferenceState = {
  rows: [
    { ingredientID: 'ing-spargel', seasonRelevant: true, seasonalFamily: 'Spargel' },
    { ingredientID: 'ing-karotte', seasonRelevant: true, seasonalFamily: 'Karotte' },
    { ingredientID: 'ing-tomate', seasonRelevant: true, seasonalFamily: 'Tomate' },
  ],
  loading: false,
};

jest.mock('../contexts/NutritionReferenceContext', () => ({
  useNutritionReference: () => mockNutritionReferenceState,
}));

jest.mock('../utils/userFavorites', () => ({
  getUserFavorites: jest.fn(() => Promise.resolve([])),
}));

jest.mock('../utils/customLists', () => ({
  expandCuisineSelection: jest.fn((selected) => selected),
}));

const mockRecipes = [
  { id: '1', title: 'Sushi', kulinarik: ['Japanische Küche'] },
  { id: '2', title: 'Pad Thai', kulinarik: ['Thailändische Küche'] },
  { id: '3', title: 'Pizza', kulinarik: ['Italienische Küche'] },
];

const mockCuisineTypes = ['Japanische Küche', 'Thailändische Küche', 'Italienische Küche'];

const mockCuisineGroups = [
  { name: 'Asiatische Küche', children: ['Japanische Küche', 'Thailändische Küche'] },
  { name: 'Europäische Küche', children: ['Italienische Küche'] },
];

function renderOverlay(props = {}) {
  return render(
    <MobileSearchOverlay
      isOpen={true}
      onClose={jest.fn()}
      recipes={mockRecipes}
      onSelectRecipe={jest.fn()}
      onSearch={jest.fn()}
      currentUser={null}
      cuisineTypes={mockCuisineTypes}
      cuisineGroups={mockCuisineGroups}
      onCuisineFilterChange={jest.fn()}
      {...props}
    />
  );
}

describe('MobileSearchOverlay – Markierungen für die Einführung des Kochbuchs', () => {
  test('Kulinarik und Speisekategorien sagen, was sie filtern; Autoren und Listen in derselben Reihe nicht', () => {
    renderOverlay({
      recipes: [{ id: '1', title: 'Pizza', kulinarik: ['Italienische Küche'], speisekategorie: ['Hauptspeisen'], authorId: 'a1' }],
      mealCategories: ['Hauptspeisen'],
      availableAuthors: [{ id: 'a1', name: 'Marc' }],
      privateLists: [{ id: 'l1', name: 'Familienrezepte', recipeIds: ['1'] }],
      currentUser: { id: 'u1' },
    });
    expect(screen.getByRole('button', { name: 'Italienische Küche' })).toHaveAttribute('data-kulinarik', 'Italienische Küche');
    expect(screen.getByRole('button', { name: 'Hauptspeisen' })).toHaveAttribute('data-speisekategorie', 'Hauptspeisen');
    // Die Einführung hebt nie eine Liste hervor: Sie öffnete eine andere Ansicht (components/einfuehrung/kochbuch.js)
    const andere = [...document.querySelectorAll('.mobile-search-cuisine-pill:not([data-kulinarik]):not([data-speisekategorie])')];
    expect(andere.map((pille) => pille.textContent)).toEqual(['Marc', 'Familienrezepte']);
  });
});

describe('MobileSearchOverlay – Tipp neben die Suche', () => {
  test('die freie Fläche darüber schließt sie, ein Tipp in die Suche nicht', async () => {
    const onClose = jest.fn();
    renderOverlay({ onClose });
    fireEvent.click(screen.getByRole('searchbox'));
    fireEvent.click(document.querySelector('.mobile-search-panel'));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(document.querySelector('[data-einfuehrung="suche-daneben"]'));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });
});

describe('MobileSearchOverlay – cuisine group children in search', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test('shows cuisine group pills when search matches group name', async () => {
    renderOverlay();
    const input = screen.getByRole('searchbox');

    fireEvent.change(input, { target: { value: 'Asia' } });

    await waitFor(() => {
      expect(screen.getByText('Asiatische Küche')).toBeInTheDocument();
    });
  });

  test('also shows child cuisine types when parent group matches the search', async () => {
    renderOverlay();
    const input = screen.getByRole('searchbox');

    fireEvent.change(input, { target: { value: 'Asia' } });

    await waitFor(() => {
      expect(screen.getByText('Asiatische Küche')).toBeInTheDocument();
      expect(screen.getByText('Japanische Küche')).toBeInTheDocument();
      expect(screen.getByText('Thailändische Küche')).toBeInTheDocument();
    });
  });

  test('does not show unrelated group children when another group matches', async () => {
    renderOverlay();
    const input = screen.getByRole('searchbox');

    fireEvent.change(input, { target: { value: 'Asia' } });

    await waitFor(() => {
      expect(screen.queryByText('Europäische Küche')).not.toBeInTheDocument();
      expect(screen.queryByText('Italienische Küche')).not.toBeInTheDocument();
    });
  });

  test('shows all group pills without filtering when search term is empty', () => {
    renderOverlay();
    // With no search term, all group names should be visible
    expect(screen.getByText('Asiatische Küche')).toBeInTheDocument();
    expect(screen.getByText('Europäische Küche')).toBeInTheDocument();
  });

  test('does not show duplicate pill when type and group share the same name', () => {
    // "Japanische Küche" is both a cuisine type (with recipes) AND a cuisine group name.
    // It should appear exactly once in the pill list.
    render(
      <MobileSearchOverlay
        isOpen={true}
        onClose={jest.fn()}
        recipes={[{ id: '1', title: 'Sushi', kulinarik: ['Japanische Küche'] }]}
        onSelectRecipe={jest.fn()}
        onSearch={jest.fn()}
        currentUser={null}
        cuisineTypes={['Japanische Küche']}
        cuisineGroups={[{ name: 'Japanische Küche', children: ['Japanische Küche', 'Sushi'] }]}
        onCuisineFilterChange={jest.fn()}
      />
    );
    const pills = screen.getAllByRole('button', { name: 'Japanische Küche' });
    expect(pills).toHaveLength(1);
  });
});

describe('MobileSearchOverlay – dynamic cuisine type expansion on search', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test('adds extra matching cuisine types when search reduces visible count below max', async () => {
    // 7 cuisine types, each with at least 1 recipe. Only the top 5 appear by default.
    // When user types "isch", only some of the top-5 match, so the remainder should
    // be filled from the full sorted list.
    const extendedCuisineTypes = [
      'Französisch', 'Spanisch', 'Japanisch', 'Mexikanisch', 'Indisch',
      'Griechisch', 'Türkisch',
    ];
    const extendedRecipes = extendedCuisineTypes.map((k, i) => ({
      id: String(i + 1),
      title: `Rezept ${i + 1}`,
      kulinarik: [k],
    }));

    render(
      <MobileSearchOverlay
        isOpen={true}
        onClose={jest.fn()}
        recipes={extendedRecipes}
        onSelectRecipe={jest.fn()}
        onSearch={jest.fn()}
        currentUser={null}
        cuisineTypes={extendedCuisineTypes}
        cuisineGroups={[]}
        onCuisineFilterChange={jest.fn()}
      />
    );

    const input = screen.getByRole('searchbox');
    fireEvent.change(input, { target: { value: 'isch' } });

    // All 7 types contain "isch", so up to MAX_CUISINE_TYPE_PILLS (5) should appear
    // even though only a subset are in the initial top-5.
    await waitFor(() => {
      const pills = screen.getAllByRole('button', { name: /isch/i });
      expect(pills.length).toBeGreaterThanOrEqual(5);
    });
  });

  test('does not exceed MAX_CUISINE_TYPE_PILLS from dynamic expansion alone', async () => {
    const extendedCuisineTypes = [
      'Französisch', 'Spanisch', 'Japanisch', 'Mexikanisch', 'Indisch',
      'Griechisch', 'Türkisch',
    ];
    const extendedRecipes = extendedCuisineTypes.map((k, i) => ({
      id: String(i + 1),
      title: `Rezept ${i + 1}`,
      kulinarik: [k],
    }));

    render(
      <MobileSearchOverlay
        isOpen={true}
        onClose={jest.fn()}
        recipes={extendedRecipes}
        onSelectRecipe={jest.fn()}
        onSearch={jest.fn()}
        currentUser={null}
        cuisineTypes={extendedCuisineTypes}
        cuisineGroups={[]}
        onCuisineFilterChange={jest.fn()}
      />
    );

    const input = screen.getByRole('searchbox');
    fireEvent.change(input, { target: { value: 'isch' } });

    await waitFor(() => {
      const pills = screen.getAllByRole('button', { name: /isch/i });
      // Exactly 5 cuisine type pills
      expect(pills.length).toBe(5);
    });
  });

  test('shows all matching types when fewer than max match the search', async () => {
    // Only 2 cuisine types, both matching the search – both should be shown.
    const fewCuisineTypes = ['Griechisch', 'Türkisch'];
    const fewRecipes = fewCuisineTypes.map((k, i) => ({
      id: String(i + 1),
      title: `Rezept ${i + 1}`,
      kulinarik: [k],
    }));

    render(
      <MobileSearchOverlay
        isOpen={true}
        onClose={jest.fn()}
        recipes={fewRecipes}
        onSelectRecipe={jest.fn()}
        onSearch={jest.fn()}
        currentUser={null}
        cuisineTypes={fewCuisineTypes}
        cuisineGroups={[]}
        onCuisineFilterChange={jest.fn()}
      />
    );

    const input = screen.getByRole('searchbox');
    fireEvent.change(input, { target: { value: 'isch' } });

    await waitFor(() => {
      expect(screen.getByText('Griechisch')).toBeInTheDocument();
      expect(screen.getByText('Türkisch')).toBeInTheDocument();
    });
  });

  test('cuisine types without recipes are not added by dynamic expansion', async () => {
    // 'Spanisch' has no recipes → should not appear even though it matches 'isch'
    const types = ['Griechisch', 'Spanisch'];
    const recipesOnlyGreek = [{ id: '1', title: 'Tzatziki', kulinarik: ['Griechisch'] }];

    render(
      <MobileSearchOverlay
        isOpen={true}
        onClose={jest.fn()}
        recipes={recipesOnlyGreek}
        onSelectRecipe={jest.fn()}
        onSearch={jest.fn()}
        currentUser={null}
        cuisineTypes={types}
        cuisineGroups={[]}
        onCuisineFilterChange={jest.fn()}
      />
    );

    const input = screen.getByRole('searchbox');
    fireEvent.change(input, { target: { value: 'isch' } });

    await waitFor(() => {
      expect(screen.getByText('Griechisch')).toBeInTheDocument();
      expect(screen.queryByText('Spanisch')).not.toBeInTheDocument();
    });
  });
});

describe('MobileSearchOverlay – cuisine pills stay active when favorites toggled', () => {
  beforeEach(() => {
    localStorage.clear();
    const { expandCuisineSelection } = require('../utils/customLists');
    expandCuisineSelection.mockImplementation((selected) => selected);
  });

  test('cuisine pill remains active after favorites pill is toggled on', () => {
    const onFavoritesToggle = jest.fn();
    renderOverlay({ onFavoritesToggle });

    // Click a cuisine pill to select it
    const cuisinePill = screen.getByText('Japanische Küche');
    fireEvent.click(cuisinePill);
    expect(cuisinePill).toHaveClass('active');

    // Now toggle favorites on
    const favoritesPill = screen.getByText('Favoriten');
    fireEvent.click(favoritesPill);
    expect(favoritesPill).toHaveClass('active');

    // Cuisine pill should still be active
    expect(cuisinePill).toHaveClass('active');
  });

  test('multiple cuisine pills remain active after favorites pill is toggled', () => {
    renderOverlay();

    // Select two cuisine pills
    const japanPill = screen.getByText('Japanische Küche');
    const itaPill = screen.getByText('Italienische Küche');
    fireEvent.click(japanPill);
    fireEvent.click(itaPill);
    expect(japanPill).toHaveClass('active');
    expect(itaPill).toHaveClass('active');

    // Toggle favorites
    const favoritesPill = screen.getByText('Favoriten');
    fireEvent.click(favoritesPill);

    // Both cuisine pills should still be active
    expect(japanPill).toHaveClass('active');
    expect(itaPill).toHaveClass('active');
  });
});

describe('MobileSearchOverlay – seasonal filter pill', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test('shows the "Saisonal" pill next to favorites', () => {
    renderOverlay();
    expect(screen.getByText('Favoriten')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Saisonal' })).toBeInTheDocument();
  });

  test('toggles seasonal state and calls onSeasonalToggle callback', () => {
    const onSeasonalToggle = jest.fn();
    renderOverlay({ onSeasonalToggle });

    const seasonalPill = screen.getByRole('button', { name: 'Saisonal' });
    fireEvent.click(seasonalPill);
    expect(onSeasonalToggle).toHaveBeenCalledWith(true);
    expect(seasonalPill).toHaveClass('active');
  });

  test('filters recipes by active Hauptsaison ingredients only', async () => {
    const currentMonth = new Date().getMonth() + 1;
    renderOverlay({
      recipes: [
        { id: '1', title: 'Spargelsuppe', ingredients: [{ type: 'ingredient', text: '500g Spargel', ingredientID: 'ing-spargel' }] },
        { id: '2', title: 'Karottensuppe', ingredients: [{ type: 'ingredient', text: '300g Karotte', ingredientID: 'ing-karotte' }] },
        { id: '3', title: 'Tomatensuppe', ingredients: [{ type: 'ingredient', text: '300g Tomate', ingredientID: 'ing-tomate' }] },
      ],
      seasonMatrixEntries: [
        { id: 'spargel', name: 'Spargel', mainSeasonMonths: [currentMonth], secondarySeasonMonths: [], isActive: true },
        { id: 'karotte', name: 'Karotte', mainSeasonMonths: [], secondarySeasonMonths: [currentMonth], isActive: true },
        { id: 'tomate', name: 'Tomate', mainSeasonMonths: [currentMonth], secondarySeasonMonths: [], isActive: false },
      ],
      cuisineTypes: [],
      cuisineGroups: [],
    });

    fireEvent.click(screen.getByRole('button', { name: 'Saisonal' }));

    await waitFor(() => {
      expect(screen.getByText('Spargelsuppe')).toBeInTheDocument();
      expect(screen.queryByText('Karottensuppe')).not.toBeInTheDocument();
      expect(screen.queryByText('Tomatensuppe')).not.toBeInTheDocument();
    });
  });
});

describe('MobileSearchOverlay – Inhaltsart-Pillen "Rezepte"/"Tutorials"', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test('zeigt beide Pillen standardmaessig aktiv', () => {
    renderOverlay();
    expect(screen.getByRole('button', { name: 'Rezepte' })).toHaveClass('active');
    expect(screen.getByRole('button', { name: 'Tutorials' })).toHaveClass('active');
  });

  test('meldet das Umschalten nach oben', () => {
    const onRecipesToggle = jest.fn();
    const onTutorialsToggle = jest.fn();
    renderOverlay({ onRecipesToggle, onTutorialsToggle });

    const recipesPill = screen.getByRole('button', { name: 'Rezepte' });
    fireEvent.click(recipesPill);
    expect(onRecipesToggle).toHaveBeenCalledWith(false);
    expect(recipesPill).not.toHaveClass('active');

    const tutorialsPill = screen.getByRole('button', { name: 'Tutorials' });
    fireEvent.click(tutorialsPill);
    expect(onTutorialsToggle).toHaveBeenCalledWith(false);
    expect(tutorialsPill).not.toHaveClass('active');
  });

  test('blendet die Rezept-Kacheln aus, wenn die Rezepte-Pille aus ist', async () => {
    renderOverlay({
      recipes: [{ id: '1', title: 'Sushi' }],
      cuisineTypes: [],
      cuisineGroups: [],
    });
    expect(screen.getByText('Sushi')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Rezepte' }));

    await waitFor(() => {
      expect(screen.queryByText('Sushi')).not.toBeInTheDocument();
      expect(screen.getByText('Rezepte sind ausgeblendet')).toBeInTheDocument();
    });
  });

  test('uebernimmt die Werte der Eltern-Komponente beim Oeffnen', () => {
    renderOverlay({ showRecipes: false, showTutorials: true });
    expect(screen.getByRole('button', { name: 'Rezepte' })).not.toHaveClass('active');
    expect(screen.getByRole('button', { name: 'Tutorials' })).toHaveClass('active');
  });
});

describe('MobileSearchOverlay – author pills filtered by search term', () => {
  const mockAuthors = [
    { id: 'u1', name: 'Alice' },
    { id: 'u2', name: 'Bob' },
    { id: 'u3', name: 'Charlie' },
  ];

  beforeEach(() => {
    localStorage.clear();
  });

  test('shows all authors when search term is empty', () => {
    renderOverlay({ availableAuthors: mockAuthors, onAuthorFilterChange: jest.fn() });
    expect(screen.getByText('Alice')).toBeInTheDocument();
    expect(screen.getByText('Bob')).toBeInTheDocument();
    expect(screen.getByText('Charlie')).toBeInTheDocument();
  });

  test('filters authors to match the search term', async () => {
    renderOverlay({ availableAuthors: mockAuthors, onAuthorFilterChange: jest.fn() });
    const input = screen.getByRole('searchbox');

    fireEvent.change(input, { target: { value: 'ali' } });

    await waitFor(() => {
      expect(screen.getByText('Alice')).toBeInTheDocument();
      expect(screen.queryByText('Bob')).not.toBeInTheDocument();
      expect(screen.queryByText('Charlie')).not.toBeInTheDocument();
    });
  });

  test('author filtering is case-insensitive', async () => {
    renderOverlay({ availableAuthors: mockAuthors, onAuthorFilterChange: jest.fn() });
    const input = screen.getByRole('searchbox');

    fireEvent.change(input, { target: { value: 'BOB' } });

    await waitFor(() => {
      expect(screen.getByText('Bob')).toBeInTheDocument();
      expect(screen.queryByText('Alice')).not.toBeInTheDocument();
    });
  });

  test('shows no author pills when no author matches the search term', async () => {
    renderOverlay({ availableAuthors: mockAuthors, onAuthorFilterChange: jest.fn() });
    const input = screen.getByRole('searchbox');

    fireEvent.change(input, { target: { value: 'xyz' } });

    await waitFor(() => {
      expect(screen.queryByText('Alice')).not.toBeInTheDocument();
      expect(screen.queryByText('Bob')).not.toBeInTheDocument();
      expect(screen.queryByText('Charlie')).not.toBeInTheDocument();
    });
  });
});

describe('MobileSearchOverlay – active cuisine pills shown leftmost', () => {
  beforeEach(() => {
    localStorage.clear();
    const { expandCuisineSelection } = require('../utils/customLists');
    expandCuisineSelection.mockImplementation((selected) => selected);
  });

  test('active pill moves to the first position within its row after clicking', () => {
    const { container } = renderOverlay();

    const getRows = () => container.querySelectorAll('.mobile-search-cuisine-row');

    // Pick the carousel's second row and its last pill
    const rowsBefore = getRows();
    expect(rowsBefore.length).toBe(2);
    const secondRowButtonsBefore = within(rowsBefore[1]).getAllByRole('button');
    const initialFirstOfRow = secondRowButtonsBefore[0];
    const lastPill = secondRowButtonsBefore[secondRowButtonsBefore.length - 1];

    fireEvent.click(lastPill);

    // After clicking, the clicked pill should now be first within its own row
    // (rows are independent, so it doesn't need to become globally first)
    const secondRowButtonsAfter = within(getRows()[1]).getAllByRole('button');
    expect(secondRowButtonsAfter[0]).toHaveClass('active');
    if (initialFirstOfRow !== lastPill) {
      expect(secondRowButtonsAfter[0]).not.toBe(initialFirstOfRow);
    }
  });

  test('all active pills are shown before any inactive pills', () => {
    renderOverlay();

    // Select two cuisine pills (not the first one)
    const allPills = screen.getAllByRole('button', { name: /Küche$/ });
    fireEvent.click(allPills[1]);
    fireEvent.click(allPills[2]);

    // After clicking, the first two pills should be active
    const updatedPills = screen.getAllByRole('button', { name: /Küche$/ });
    expect(updatedPills[0]).toHaveClass('active');
    expect(updatedPills[1]).toHaveClass('active');
    // Remaining pills should be inactive
    for (let i = 2; i < updatedPills.length; i++) {
      expect(updatedPills[i]).not.toHaveClass('active');
    }
  });
});

describe('MobileSearchOverlay – private list carousel', () => {
  const mockPrivateLists = [
    { id: 'pl1', name: 'Lieblingsrezepte', type: 'private', ownerId: 'user1', memberIds: [] },
    { id: 'pl2', name: 'Familienrezepte', type: 'private', ownerId: 'other', memberIds: ['user1'] },
    { id: 'pl3', name: 'Vegane Liste', type: 'private', ownerId: 'other', memberIds: ['user1'] },
  ];

  const loggedInUser = { id: 'user1' };

  beforeEach(() => {
    localStorage.clear();
    const { expandCuisineSelection } = require('../utils/customLists');
    expandCuisineSelection.mockImplementation((selected) => selected);
  });

  test('shows private list pills for logged-in user', () => {
    renderOverlay({
      currentUser: loggedInUser,
      privateLists: mockPrivateLists,
      onPrivateListFilterChange: jest.fn(),
    });
    expect(screen.getByText('Lieblingsrezepte')).toBeInTheDocument();
    expect(screen.getByText('Familienrezepte')).toBeInTheDocument();
    expect(screen.getByText('Vegane Liste')).toBeInTheDocument();
  });

  test('does not show private list carousel when user is not logged in', () => {
    renderOverlay({
      currentUser: null,
      privateLists: mockPrivateLists,
      onPrivateListFilterChange: jest.fn(),
    });
    expect(screen.queryByText('Lieblingsrezepte')).not.toBeInTheDocument();
    expect(screen.queryByText('Familienrezepte')).not.toBeInTheDocument();
  });

  test('does not show private list carousel when no private lists are provided', () => {
    renderOverlay({
      currentUser: loggedInUser,
      privateLists: [],
      onPrivateListFilterChange: jest.fn(),
    });
    expect(screen.queryByText('Lieblingsrezepte')).not.toBeInTheDocument();
  });

  test('does not show or apply private list pills when private list filters are disabled', () => {
    renderOverlay({
      currentUser: loggedInUser,
      privateLists: mockPrivateLists,
      onPrivateListFilterChange: jest.fn(),
      selectedPrivateLists: ['pl1'],
      showPrivateListFilters: false,
    });

    expect(screen.queryByText('Lieblingsrezepte')).not.toBeInTheDocument();
    expect(screen.getByText('Sushi')).toBeInTheDocument();
    expect(screen.getByText('Pad Thai')).toBeInTheDocument();
  });

  test('filters private list pills by search term', async () => {
    renderOverlay({
      currentUser: loggedInUser,
      privateLists: mockPrivateLists,
      onPrivateListFilterChange: jest.fn(),
    });
    const input = screen.getByRole('searchbox');

    fireEvent.change(input, { target: { value: 'fami' } });

    await waitFor(() => {
      expect(screen.getByText('Familienrezepte')).toBeInTheDocument();
      expect(screen.queryByText('Lieblingsrezepte')).not.toBeInTheDocument();
      expect(screen.queryByText('Vegane Liste')).not.toBeInTheDocument();
    });
  });

  test('private list pill filtering is case-insensitive', async () => {
    renderOverlay({
      currentUser: loggedInUser,
      privateLists: mockPrivateLists,
      onPrivateListFilterChange: jest.fn(),
    });
    const input = screen.getByRole('searchbox');

    fireEvent.change(input, { target: { value: 'VEGAN' } });

    await waitFor(() => {
      expect(screen.getByText('Vegane Liste')).toBeInTheDocument();
      expect(screen.queryByText('Lieblingsrezepte')).not.toBeInTheDocument();
    });
  });

  test('clicking a private list pill calls onPrivateListFilterChange', () => {
    const onPrivateListFilterChange = jest.fn();
    renderOverlay({
      currentUser: loggedInUser,
      privateLists: mockPrivateLists,
      onPrivateListFilterChange,
    });

    fireEvent.click(screen.getByText('Lieblingsrezepte'));
    expect(onPrivateListFilterChange).toHaveBeenCalledWith(['pl1']);
  });

  test('active private list pill is shown first', () => {
    const onPrivateListFilterChange = jest.fn();
    renderOverlay({
      currentUser: loggedInUser,
      privateLists: mockPrivateLists,
      onPrivateListFilterChange,
    });

    // Click the last pill to make it active
    fireEvent.click(screen.getByText('Vegane Liste'));

    expect(onPrivateListFilterChange).toHaveBeenCalledWith(['pl3']);

    // The active pill should now be the first private list pill
    const listPills = screen
      .getAllByRole('button')
      .filter((btn) => mockPrivateLists.some((pl) => pl.name === btn.textContent));
    expect(listPills[0].textContent).toBe('Vegane Liste');
    expect(listPills[0]).toHaveClass('active');
  });

  test('clicking a second private list pill deselects the first (single-select)', () => {
    const onPrivateListFilterChange = jest.fn();
    renderOverlay({
      currentUser: loggedInUser,
      privateLists: mockPrivateLists,
      onPrivateListFilterChange,
    });

    fireEvent.click(screen.getByText('Lieblingsrezepte'));
    expect(onPrivateListFilterChange).toHaveBeenCalledWith(['pl1']);

    fireEvent.click(screen.getByText('Familienrezepte'));
    expect(onPrivateListFilterChange).toHaveBeenCalledWith(['pl2']);

    // Only the second pill should be active
    expect(screen.getByText('Lieblingsrezepte')).not.toHaveClass('active');
    expect(screen.getByText('Familienrezepte')).toHaveClass('active');
  });

  test('clicking the active private list pill deselects it', () => {
    const onPrivateListFilterChange = jest.fn();
    renderOverlay({
      currentUser: loggedInUser,
      privateLists: mockPrivateLists,
      onPrivateListFilterChange,
    });

    fireEvent.click(screen.getByText('Lieblingsrezepte'));
    expect(onPrivateListFilterChange).toHaveBeenCalledWith(['pl1']);

    fireEvent.click(screen.getByText('Lieblingsrezepte'));
    expect(onPrivateListFilterChange).toHaveBeenCalledWith([]);

    expect(screen.getByText('Lieblingsrezepte')).not.toHaveClass('active');
  });
});

describe('MobileSearchOverlay – meal category (Speisekategorie) pills', () => {
  const mockMealCategories = ['Hauptspeisen', 'Desserts', 'Vorspeisen'];
  const mealCategoryRecipes = [
    { id: '1', title: 'Sushi', speisekategorie: ['Hauptspeisen'] },
    { id: '2', title: 'Tiramisu', speisekategorie: ['Desserts'] },
    { id: '3', title: 'Bruschetta', speisekategorie: ['Vorspeisen'] },
  ];

  beforeEach(() => {
    localStorage.clear();
    const { expandCuisineSelection } = require('../utils/customLists');
    expandCuisineSelection.mockImplementation((selected) => selected);
  });

  test('shows only meal categories that have at least one matching recipe', () => {
    renderOverlay({
      recipes: mealCategoryRecipes,
      mealCategories: [...mockMealCategories, 'Drinks'],
    });

    expect(screen.getByText('Hauptspeisen')).toBeInTheDocument();
    expect(screen.getByText('Desserts')).toBeInTheDocument();
    expect(screen.getByText('Vorspeisen')).toBeInTheDocument();
    expect(screen.queryByText('Drinks')).not.toBeInTheDocument();
  });

  test('clicking a category pill calls onMealCategoryFilterChange and marks it active', () => {
    const onMealCategoryFilterChange = jest.fn();
    renderOverlay({
      recipes: mealCategoryRecipes,
      mealCategories: mockMealCategories,
      onMealCategoryFilterChange,
    });

    fireEvent.click(screen.getByText('Desserts'));
    expect(onMealCategoryFilterChange).toHaveBeenCalledWith(['Desserts']);
    expect(screen.getByText('Desserts')).toHaveClass('active');
  });

  test('supports multi-select and filters the tile results to matching categories', () => {
    renderOverlay({
      recipes: mealCategoryRecipes,
      mealCategories: mockMealCategories,
    });

    fireEvent.click(screen.getByText('Desserts'));
    fireEvent.click(screen.getByText('Vorspeisen'));

    expect(screen.getByText('Tiramisu')).toBeInTheDocument();
    expect(screen.getByText('Bruschetta')).toBeInTheDocument();
    expect(screen.queryByText('Sushi')).not.toBeInTheDocument();
  });

  test('clicking an active category pill deselects it', () => {
    const onMealCategoryFilterChange = jest.fn();
    renderOverlay({
      recipes: mealCategoryRecipes,
      mealCategories: mockMealCategories,
      onMealCategoryFilterChange,
    });

    fireEvent.click(screen.getByText('Desserts'));
    fireEvent.click(screen.getByText('Desserts'));

    expect(onMealCategoryFilterChange).toHaveBeenLastCalledWith([]);
    expect(screen.getByText('Desserts')).not.toHaveClass('active');
  });

  test('active category pills are shown before inactive ones within their row', () => {
    renderOverlay({
      recipes: mealCategoryRecipes,
      mealCategories: mockMealCategories,
    });

    const categoryPill = (name) =>
      screen.getAllByRole('button', { name: /^(Hauptspeisen|Desserts|Vorspeisen)$/ }).find((btn) => btn.textContent === name);

    const clickedPill = categoryPill('Vorspeisen');
    fireEvent.click(clickedPill);

    // The clicked pill should now be first within its own row (rows are
    // independent, so it doesn't need to become globally first).
    const ownRow = clickedPill.closest('.mobile-search-cuisine-row');
    const rowButtons = within(ownRow).getAllByRole('button');
    expect(rowButtons[0]).toHaveTextContent('Vorspeisen');
    expect(rowButtons[0]).toHaveClass('active');
  });
});

describe('MobileSearchOverlay – pre-populated search term', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test('pre-populates the search field with the provided searchTerm prop', () => {
    renderOverlay({ searchTerm: 'Pasta' });
    const input = screen.getByRole('searchbox');
    expect(input.value).toBe('Pasta');
  });

  test('search field is empty when no searchTerm prop is provided', () => {
    renderOverlay();
    const input = screen.getByRole('searchbox');
    expect(input.value).toBe('');
  });
});

describe('MobileSearchOverlay: Systemliste „Für dich entdeckt“ (Mehrsprachigkeit PR 6p)', () => {
  test('Französisch: der Name der Systemliste ist übersetzt, eigene Namen bleiben', () => {
    render(
      <SpracheProvider profilSprache="fr" speicher={null}>
        <MobileSearchOverlay
          isOpen
          onClose={jest.fn()}
          recipes={[]}
          onSelectRecipe={jest.fn()}
          onSearch={jest.fn()}
          currentUser={{ id: 'user1' }}
          cuisineTypes={[]}
          cuisineGroups={[]}
          onCuisineFilterChange={jest.fn()}
          privateLists={[{ id: 'fde', name: 'Für dich entdeckt', systemKey: 'fuerDichEntdeckt' }, { id: 'l1', name: 'Familienrezepte' }]}
          onPrivateListFilterChange={jest.fn()}
        />
      </SpracheProvider>
    );
    expect(screen.getByText('Découvert pour toi')).toBeInTheDocument();
    expect(screen.queryByText('Für dich entdeckt')).not.toBeInTheDocument();
    expect(screen.getByText('Familienrezepte')).toBeInTheDocument();
  });
});
