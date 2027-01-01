import React from 'react';
import { render, screen, fireEvent, within, act, waitFor } from '@testing-library/react';
import Kueche from './Kueche';
import { SpracheProvider } from '../contexts/SpracheContext';
import { stelleSeiteNach } from '../test-utils';
import { getKalibrierungsSnapshotsOnce } from '../utils/drinkWeightsFirestore';
import { getCookDatesForRecipes } from '../utils/recipeCookDates';

const DEFAULT_MENU_IMAGE = 'data:image/png;base64,defaultmenuimage';
let mockNutritionReferenceStateHolder = { rows: [], loading: false, reload: jest.fn(), lastUpdatedAt: null };

jest.mock('../utils/customLists', () => ({
  getButtonIcons: () => Promise.resolve({ timelineMenuDefaultImg: DEFAULT_MENU_IMAGE }),
  DEFAULT_BUTTON_ICONS: { kuecheFab: '+' },
  getEffectiveIcon: jest.fn((icons, key, isDarkMode) => {
    if (isDarkMode && icons[`${key}Dark`]) return icons[`${key}Dark`];
    return icons[key] ?? '';
  }),
  getDarkModePreference: jest.fn(() => false),
  getDarkModeMode: () => 'auto',
  getAlarmSoundPreference: () => 'default',
  saveAlarmSoundPreference: () => {},
  saveDarkModePreference: () => {},
  applyDarkModePreference: () => {},
  ALARM_SOUNDS: [{ key: 'default', label: 'Standard' }],
}));

jest.mock('../utils/recipeCookDates', () => ({
  getCookDatesForRecipes: jest.fn(() => Promise.resolve([])),
}));

jest.mock('../utils/imageUtils', () => ({
  ...jest.requireActual('../utils/imageUtils'),
  isBase64Image: jest.fn(() => false),
}));

// Fotos je Mitglied für den Kreis in der Profilkarte; ohne Mock fragte er das echte Firestore
const mockProfilfotos = {};
const mockBeobachtet = [];
jest.mock('../utils/profilfotoFirestore', () => ({
  beobachteProfilfoto: (userId, onChange) => {
    mockBeobachtet.push(userId);
    onChange(mockProfilfotos[userId] || null);
    return () => {};
  },
}));

jest.mock('../utils/appCallsFirestore', () => ({
  getRecentAppCalls: jest.fn(),
}));

jest.mock('../utils/recipeCallsFirestore', () => ({
  ...jest.requireActual('../utils/recipeCallsFirestore'),
  getRezeptAufrufTage: jest.fn(),
}));

jest.mock('../utils/userManagement', () => ({
  canUseShortcuts: () => true,
  darfEinfuehrungenTesten: () => false,
  updateUserProfile: jest.fn(() => Promise.resolve({ success: true, message: 'Profil erfolgreich aktualisiert.' })),
  setUserSprache: jest.fn(() => Promise.resolve()),
}));

jest.mock('../utils/drinkWeightsFirestore', () => ({
  getKalibrierungsSnapshotsOnce: jest.fn(),
}));

jest.mock('../utils/cuisineProposalsFirestore', () => ({
  getCuisineProposals: jest.fn(() => Promise.resolve([])),
}));

jest.mock('../contexts/NutritionReferenceContext', () => ({
  useNutritionReference: () => mockNutritionReferenceStateHolder,
}));

jest.mock('./NetworkPage', () => () => <div data-testid="network-page" />);
jest.mock('./WeinbegleitungSeite', () => ({ onBack }) => (
  <div data-testid="weinbegleitung-seite"><button type="button" onClick={onBack}>Seite schließen</button></div>
));

describe('Kueche', () => {
  beforeEach(() => {
    getKalibrierungsSnapshotsOnce.mockResolvedValue([
      { eventId: 'e1', erstelltAm: new Date() },
      { eventId: 'e2', erstelltAm: new Date() },
    ]);
    const { getRecentAppCalls } = require('../utils/appCallsFirestore');
    getRecentAppCalls.mockResolvedValue([]);
    const { getRezeptAufrufTage } = require('../utils/recipeCallsFirestore');
    getRezeptAufrufTage.mockResolvedValue([]);
    getCookDatesForRecipes.mockResolvedValue([]);
    const { getCuisineProposals } = require('../utils/cuisineProposalsFirestore');
    getCuisineProposals.mockResolvedValue([]);
    const { getEffectiveIcon } = require('../utils/customLists');
    getEffectiveIcon.mockImplementation((icons, key, isDarkMode) => {
      if (isDarkMode && icons[`${key}Dark`]) return icons[`${key}Dark`];
      return icons[key] ?? '';
    });
    mockNutritionReferenceStateHolder = { rows: [], loading: false, reload: jest.fn(), lastUpdatedAt: null };
  });

  const mockRecipes = [
    {
      id: '1',
      title: 'My Recipe',
      createdAt: { toDate: () => new Date('2024-01-15') },
      ingredients: ['a'],
      steps: ['b'],
      authorId: 'user-1',
    },
    {
      id: '2',
      title: 'Other Recipe',
      createdAt: { toDate: () => new Date('2024-01-20') },
      ingredients: ['c'],
      steps: ['d'],
      authorId: 'user-2',
    },
  ];

  const mockMenus = [
    {
      id: 'm1',
      name: 'My Menu',
      createdAt: { toDate: () => new Date('2024-01-16') },
      recipeIds: ['1', '2'],
      authorId: 'user-1',
    },
    {
      id: 'm2',
      name: 'Other Menu',
      createdAt: { toDate: () => new Date('2024-01-18') },
      recipeIds: ['1'],
      authorId: 'user-2',
    },
  ];

  const mockUsers = [
    { id: 'user-1', vorname: 'John', nachname: 'Doe' },
    { id: 'user-2', vorname: 'Jane', nachname: 'Smith' },
  ];

  test('shows only recipes authored by the current user', () => {
    render(
      <Kueche
        recipes={mockRecipes}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1' }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Mein Kochbuch' }));
    expect(screen.getByText('My Recipe')).toBeInTheDocument();
    expect(screen.queryByText('Other Recipe')).not.toBeInTheDocument();
  });

  test('shows all recipes when currentUser is not provided', () => {
    render(
      <Kueche
        recipes={mockRecipes}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Mein Kochbuch' }));
    expect(screen.getByText('My Recipe')).toBeInTheDocument();
    expect(screen.getByText('Other Recipe')).toBeInTheDocument();
  });

  test('shows only menus authored by the current user', () => {
    render(
      <Kueche
        recipes={[]}
        menus={mockMenus}
        onSelectRecipe={() => {}}
        onSelectMenu={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1' }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Mein Kochbuch' }));
    expect(screen.getByText('My Menu')).toBeInTheDocument();
    expect(screen.queryByText('Other Menu')).not.toBeInTheDocument();
  });

  test('menus appear in the combined timeline alongside recipes', () => {
    render(
      <Kueche
        recipes={mockRecipes}
        menus={mockMenus}
        onSelectRecipe={() => {}}
        onSelectMenu={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1' }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Mein Kochbuch' }));
    expect(screen.getByText('My Recipe')).toBeInTheDocument();
    expect(screen.getByText('My Menu')).toBeInTheDocument();
  });

  test('does not show menus belonging to other users in the timeline', () => {
    render(
      <Kueche
        recipes={mockRecipes}
        menus={mockMenus}
        onSelectRecipe={() => {}}
        onSelectMenu={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-3' }}
      />
    );

    expect(screen.queryByText('My Menu')).not.toBeInTheDocument();
    expect(screen.queryByText('Other Menu')).not.toBeInTheDocument();
  });

  test('calls onSelectMenu when a menu card is clicked', () => {
    const handleSelectMenu = jest.fn();

    render(
      <Kueche
        recipes={[]}
        menus={[mockMenus[0]]}
        onSelectRecipe={() => {}}
        onSelectMenu={handleSelectMenu}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1' }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Mein Kochbuch' }));
    fireEvent.click(screen.getByRole('button', { name: 'My Menu' }));
    expect(handleSelectMenu).toHaveBeenCalledWith(mockMenus[0]);
  });

  test('menu uses menuDate for timeline ordering when set', () => {
    // A menu with menuDate different from createdAt; the timeline should use menuDate
    const menuWithMenuDate = {
      id: 'm4',
      name: 'Date Override Menu',
      createdAt: { toDate: () => new Date('2024-01-01') },
      menuDate: '2024-06-15',
      recipeIds: [],
      authorId: 'user-1',
    };

    render(
      <Kueche
        recipes={[]}
        menus={[menuWithMenuDate]}
        onSelectRecipe={() => {}}
        onSelectMenu={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1' }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Mein Kochbuch' }));
    // The timeline should show the date from menuDate (15. Juni 2024), not createdAt (01. Januar 2024)
    expect(screen.getByText('15. Juni 2024')).toBeInTheDocument();
    expect(screen.queryByText('01. Januar 2024')).not.toBeInTheDocument();
  });

  test('menus use createdBy field as fallback for authorId', () => {
    const menuWithCreatedBy = {
      id: 'm3',
      name: 'Created By Menu',
      createdAt: { toDate: () => new Date('2024-01-17') },
      recipeIds: [],
      createdBy: 'user-1',
    };

    render(
      <Kueche
        recipes={[]}
        menus={[menuWithCreatedBy]}
        onSelectRecipe={() => {}}
        onSelectMenu={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1' }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Mein Kochbuch' }));
    expect(screen.getByText('Created By Menu')).toBeInTheDocument();
  });

  test('menu items in the combined timeline display the default image', async () => {
    const menu = {
      id: 'm5',
      name: 'Image Menu',
      createdAt: { toDate: () => new Date('2024-02-01') },
      recipeIds: ['1'],
      authorId: 'user-1',
    };

    render(
      <Kueche
        recipes={[]}
        menus={[menu]}
        onSelectRecipe={() => {}}
        onSelectMenu={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1' }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Mein Kochbuch' }));
    const img = await screen.findByAltText('Image Menu');
    expect(img).toHaveAttribute('src', DEFAULT_MENU_IMAGE);
  });

  test('renders the Chefkoch tile with the current user full name', () => {
    render(
      <Kueche
        recipes={mockRecipes}
        menus={mockMenus}
        onSelectRecipe={() => {}}
        onSelectMenu={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1', vorname: 'John', nachname: 'Doe' }}
      />
    );

    expect(screen.getByText('Chefkoch')).toBeInTheDocument();
    expect(screen.getByText('John Doe')).toBeInTheDocument();
  });

  test('renders the Chefkoch tile without name when currentUser is not provided', () => {
    render(
      <Kueche
        recipes={mockRecipes}
        menus={mockMenus}
        onSelectRecipe={() => {}}
        onSelectMenu={() => {}}
        allUsers={mockUsers}
      />
    );

    expect(screen.getByText('Chefkoch')).toBeInTheDocument();
    expect(screen.queryByText('John Doe')).not.toBeInTheDocument();
  });

  test('Chefkoch tile has the kueche-tile--chefkoch CSS class', () => {
    render(
      <Kueche
        recipes={[]}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1', vorname: 'John', nachname: 'Doe' }}
      />
    );

    const chefkochTile = screen.getByRole('button', { name: 'Chefkoch' });
    expect(chefkochTile.closest('.kueche-tile')).toHaveClass('kueche-tile--chefkoch');
  });

  test('clicking Chefkoch tile shows the PersonalDataPage', () => {
    render(
      <Kueche
        recipes={[]}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1', vorname: 'John', nachname: 'Doe', email: 'john@example.com' }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Chefkoch' }));
    expect(screen.getByRole('heading', { name: 'Chefkoch', level: 2 })).toBeInTheDocument();
  });

  test('PersonalDataPage back button returns to Kueche', () => {
    render(
      <Kueche
        recipes={[]}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1', vorname: 'John', nachname: 'Doe', email: 'john@example.com' }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Chefkoch' }));
    expect(screen.getByRole('heading', { name: 'Chefkoch', level: 2 })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Abbrechen/i }));
    expect(screen.queryByRole('heading', { name: 'Chefkoch', level: 2 })).not.toBeInTheDocument();
  });

  test('Speichern der persönlichen Daten schließt die Profilseite', async () => {
    jest.requireMock('../utils/userManagement').updateUserProfile.mockResolvedValue({ success: true, message: '' });
    const onProfileUpdated = jest.fn();
    render(
      <Kueche
        recipes={[]}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1', vorname: 'John', nachname: 'Doe', email: 'john@example.com' }}
        onProfileUpdated={onProfileUpdated}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Chefkoch' }));
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));

    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Chefkoch', level: 2 })).not.toBeInTheDocument());
    expect(onProfileUpdated).toHaveBeenCalledWith(expect.objectContaining({ vorname: 'John' }));
  });

  test('eine geänderte Einstellung (Sprache) lässt die Profilseite offen', async () => {
    const onProfileUpdated = jest.fn();
    render(
      <Kueche
        recipes={[]}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1', vorname: 'John', nachname: 'Doe', email: 'john@example.com', sprachwahl: true }}
        onProfileUpdated={onProfileUpdated}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Chefkoch' }));
    fireEvent.click(screen.getByRole('radio', { name: 'English' }));

    await waitFor(() => expect(onProfileUpdated).toHaveBeenCalledWith(expect.objectContaining({ sprache: 'en' })));
    expect(screen.getByRole('heading', { name: 'Chefkoch', level: 2 })).toBeInTheDocument();
  });

  test('renders the info tile above the timeline with recipe and menu counts', () => {
    render(
      <Kueche
        recipes={mockRecipes}
        menus={mockMenus}
        onSelectRecipe={() => {}}
        onSelectMenu={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1' }}
      />
    );

    expect(screen.getByText('Mein Kochbuch')).toBeInTheDocument();
    expect(screen.getAllByText('1')).toHaveLength(2);
    expect(screen.getByText('Rezept')).toBeInTheDocument();
    expect(screen.getByText('Menü')).toBeInTheDocument();
  });

  test('info tile shows plural forms for multiple recipes and menus', () => {
    render(
      <Kueche
        recipes={mockRecipes}
        menus={mockMenus}
        onSelectRecipe={() => {}}
        onSelectMenu={() => {}}
        allUsers={mockUsers}
        currentUser={null}
      />
    );

    expect(screen.getAllByText('2')).toHaveLength(2);
    expect(screen.getByText('Rezepte')).toBeInTheDocument();
    expect(screen.getByText('Menüs')).toBeInTheDocument();
  });

  test('timeline is hidden by default and shown after clicking the tile', () => {
    render(
      <Kueche
        recipes={mockRecipes}
        menus={mockMenus}
        onSelectRecipe={() => {}}
        onSelectMenu={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1' }}
      />
    );

    expect(screen.queryByText('My Recipe')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Mein Kochbuch' }));
    expect(screen.getByText('My Recipe')).toBeInTheDocument();
  });

  test('liest die Kochereignisse der eigenen Rezepte auf einmal, neu nur bei anderer Auswahl (Tech-Check P32)', async () => {
    getCookDatesForRecipes.mockResolvedValue([
      { id: 'k1', userId: 'user-2', recipeId: '1', date: new Date('2024-02-03'), createdAt: new Date('2024-02-03') },
    ]);
    const ansicht = (recipes) => (
      <Kueche recipes={recipes} menus={[]} onSelectRecipe={() => {}} onSelectMenu={() => {}} allUsers={mockUsers} currentUser={{ id: 'user-1' }} />
    );
    const { rerender } = render(ansicht(mockRecipes));
    fireEvent.click(screen.getByRole('button', { name: 'Mein Kochbuch' }));
    await waitFor(() => expect(screen.getAllByText('My Recipe')).toHaveLength(2)); // Rezept und Kochereignis
    expect(getCookDatesForRecipes).toHaveBeenCalledTimes(1);
    expect(getCookDatesForRecipes).toHaveBeenCalledWith(['1']);

    // Eine Änderung an einem Rezept kommt als neue Liste an, die Auswahl bleibt gleich
    rerender(ansicht(mockRecipes.map((recipe) => ({ ...recipe, portionen: 6 }))));
    expect(getCookDatesForRecipes).toHaveBeenCalledTimes(1);

    rerender(ansicht([...mockRecipes, { ...mockRecipes[0], id: '3', title: 'Neues Rezept' }]));
    await waitFor(() => expect(getCookDatesForRecipes).toHaveBeenLastCalledWith(['1', '3']));
  });

  test('clicking the tile again hides the timeline', () => {
    render(
      <Kueche
        recipes={mockRecipes}
        menus={mockMenus}
        onSelectRecipe={() => {}}
        onSelectMenu={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1' }}
      />
    );

    const tile = screen.getByRole('button', { name: 'Mein Kochbuch' });
    fireEvent.click(tile);
    expect(screen.getByText('My Recipe')).toBeInTheDocument();

    fireEvent.click(tile);
    expect(screen.queryByText('My Recipe')).not.toBeInTheDocument();
  });

  test('renders the bar chart in the Mein Kochbuch tile', () => {
    render(
      <Kueche
        recipes={mockRecipes}
        menus={mockMenus}
        onSelectRecipe={() => {}}
        onSelectMenu={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1' }}
      />
    );

    const chart = screen.getByTestId('recipe-bar-chart');
    expect(chart).toBeInTheDocument();
    expect(chart.children).toHaveLength(6);
  });

  test('current month bar has the --current CSS class', () => {
    const now = new Date();
    const recipeThisMonth = {
      id: '3',
      title: 'New Recipe',
      createdAt: { toDate: () => new Date(now.getFullYear(), now.getMonth(), 5) },
      ingredients: [],
      steps: [],
      authorId: 'user-1',
    };

    render(
      <Kueche
        recipes={[recipeThisMonth]}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1' }}
      />
    );

    const chart = screen.getByTestId('recipe-bar-chart');
    const bars = Array.from(chart.children);
    expect(bars[5]).toHaveClass('kueche-bar-chart__bar--meinkochbuch');
    bars.slice(0, 5).forEach(bar => {
      expect(bar).not.toHaveClass('kueche-bar-chart__bar--meinkochbuch');
    });
  });

  test('bar chart only counts recipes belonging to the current user', () => {
    const now = new Date();
    const userRecipe = {
      id: '3',
      title: 'My Current Recipe',
      createdAt: { toDate: () => new Date(now.getFullYear(), now.getMonth(), 5) },
      ingredients: [],
      steps: [],
      authorId: 'user-1',
    };
    const otherRecipe = {
      id: '4',
      title: 'Other Current Recipe',
      createdAt: { toDate: () => new Date(now.getFullYear(), now.getMonth(), 6) },
      ingredients: [],
      steps: [],
      authorId: 'user-2',
    };

    render(
      <Kueche
        recipes={[userRecipe, otherRecipe]}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1' }}
      />
    );

    const chart = screen.getByTestId('recipe-bar-chart');
    const currentBar = Array.from(chart.children)[5];
    // Current month bar should be at 100% height (1 recipe = max)
    expect(currentBar.style.height).toBe('100%');
  });

  const mockGroups = [
    { id: 'g1', type: 'private', ownerId: 'user-1', name: 'My List', memberIds: [] },
    { id: 'g2', type: 'private', ownerId: 'user-2', name: 'Other List', memberIds: [] },
    { id: 'g3', type: 'public', ownerId: null, name: 'Public', memberIds: [] },
  ];

  test('Mise en Place tile shows private list count for current user', () => {
    render(
      <Kueche
        recipes={[]}
        menus={[]}
        groups={mockGroups}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1' }}
      />
    );

    const tile = screen.getByTestId('mise-en-place-tile');
    expect(within(tile).getByText('1')).toBeInTheDocument();
    expect(within(tile).getByText('private Liste')).toBeInTheDocument();
  });

  test('Mise en Place tile shows plural for multiple private lists', () => {
    const multipleGroups = [
      { id: 'g1', type: 'private', ownerId: 'user-1', name: 'List 1', memberIds: [] },
      { id: 'g2', type: 'private', ownerId: 'user-1', name: 'List 2', memberIds: [] },
    ];
    render(
      <Kueche
        recipes={[]}
        menus={[]}
        groups={multipleGroups}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1' }}
      />
    );

    const tile = screen.getByTestId('mise-en-place-tile');
    expect(within(tile).getByText('2')).toBeInTheDocument();
    expect(within(tile).getByText('private Listen')).toBeInTheDocument();
  });

  test('Mise en Place tile shows 0 private Listen when no groups provided', () => {
    render(
      <Kueche
        recipes={[]}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1' }}
      />
    );

    const tile = screen.getByTestId('mise-en-place-tile');
    expect(within(tile).getByText('0')).toBeInTheDocument();
    expect(within(tile).getByText('private Listen')).toBeInTheDocument();
  });

  test('Mise en Place tile counts groups owned by current user', () => {
    render(
      <Kueche
        recipes={[]}
        menus={[]}
        groups={mockGroups}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-2' }}
      />
    );

    const tile = screen.getByTestId('mise-en-place-tile');
    expect(within(tile).getByText('1')).toBeInTheDocument();
    expect(within(tile).getByText('private Liste')).toBeInTheDocument();
  });

  test('Mise en Place tile counts groups where current user is a member but not owner', () => {
    const groupsWithMember = [
      { id: 'g1', type: 'private', ownerId: 'user-2', name: 'Other List', memberIds: ['user-1'] },
      { id: 'g2', type: 'private', ownerId: 'user-2', name: 'Another List', memberIds: [] },
    ];
    render(
      <Kueche
        recipes={[]}
        menus={[]}
        groups={groupsWithMember}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1' }}
      />
    );

    const tile = screen.getByTestId('mise-en-place-tile');
    expect(within(tile).getByText('1')).toBeInTheDocument();
    expect(within(tile).getByText('private Liste')).toBeInTheDocument();
  });

  test('Mise en Place tile counts both owned and member groups', () => {
    const mixedGroups = [
      { id: 'g1', type: 'private', ownerId: 'user-1', name: 'My List', memberIds: [] },
      { id: 'g2', type: 'private', ownerId: 'user-2', name: 'Other List', memberIds: ['user-1'] },
    ];
    render(
      <Kueche
        recipes={[]}
        menus={[]}
        groups={mixedGroups}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1' }}
      />
    );

    const tile = screen.getByTestId('mise-en-place-tile');
    expect(within(tile).getByText('2')).toBeInTheDocument();
    expect(within(tile).getByText('private Listen')).toBeInTheDocument();
  });

  test('Variante A: Mein Kochbuch steht vor Meine Mise en Place', () => {
    render(
      <Kueche
        recipes={[]}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1' }}
      />
    );

    const miseEnPlace = screen.getByTestId('mise-en-place-tile');
    const kochbuchTile = screen.getByRole('button', { name: 'Mein Kochbuch' });
    expect(kochbuchTile.compareDocumentPosition(miseEnPlace)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  test('Küchenbetrieb tile is not rendered for non-admin users', () => {
    render(
      <Kueche
        recipes={[]}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1', appCalls: false }}
      />
    );

    expect(screen.queryByText('Küchenbetrieb')).not.toBeInTheDocument();
  });

  test('Küchenbetrieb tile is rendered for admin users', () => {
    render(
      <Kueche
        recipes={[]}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1', appCalls: true }}
      />
    );

    expect(screen.getByText('Küchenbetrieb')).toBeInTheDocument();
  });

  test('Küchenbetrieb tile shows today call count', async () => {
    const { getRecentAppCalls } = require('../utils/appCallsFirestore');
    const now = new Date();
    getRecentAppCalls.mockResolvedValueOnce([
      { id: 'c1', timestamp: { toDate: () => now } },
      { id: 'c2', timestamp: { toDate: () => now } },
    ]);

    render(
      <Kueche
        recipes={[]}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1', appCalls: true }}
      />
    );

    expect(screen.getByText('Küchenbetrieb')).toBeInTheDocument();
    expect(await screen.findByText('2')).toBeInTheDocument();
    expect(screen.getByText('Aufrufe heute')).toBeInTheDocument();
    // Tech-Check K2: nur die Woche fürs Diagramm, nicht die ganze Historie.
    expect(getRecentAppCalls).toHaveBeenCalledWith(7);
  });

  test('does not load app calls for users without the app calls permission', () => {
    const { getRecentAppCalls } = require('../utils/appCallsFirestore');
    getRecentAppCalls.mockClear();

    render(
      <Kueche
        recipes={[]}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1' }}
      />
    );

    expect(getRecentAppCalls).not.toHaveBeenCalled();
  });

  test('Küchenbetrieb tile calls onViewChange with appCalls when clicked', () => {
    const handleViewChange = jest.fn();

    render(
      <Kueche
        recipes={[]}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1', appCalls: true }}
        onViewChange={handleViewChange}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Küchenbetrieb' }));
    expect(handleViewChange).toHaveBeenCalledWith('appCalls');
  });

  test('Küchenbetrieb tile renders bar chart with 7 bars', () => {
    render(
      <Kueche
        recipes={[]}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1', appCalls: true }}
      />
    );

    const chart = screen.getByTestId('app-calls-bar-chart');
    expect(chart).toBeInTheDocument();
    expect(chart.children).toHaveLength(7);
  });

  test('Meine Küchenstars tile is rendered for logged-in users', () => {
    render(
      <Kueche
        recipes={[]}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1' }}
      />
    );

    expect(screen.getByText('Meine Küchenstars')).toBeInTheDocument();
  });

  test('Meine Küchenstars tile is not rendered when currentUser is not provided', () => {
    render(
      <Kueche
        recipes={[]}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
      />
    );

    expect(screen.queryByText('Meine Küchenstars')).not.toBeInTheDocument();
  });

  test('Meine Küchenstars tile calls onViewChange with meineKuechenstars when clicked', () => {
    const handleViewChange = jest.fn();

    render(
      <Kueche
        recipes={[]}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1' }}
        onViewChange={handleViewChange}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Meine Küchenstars/i }));
    expect(handleViewChange).toHaveBeenCalledWith('meineKuechenstars');
  });

  test('Meine Küchenstars: meistgesehenes eigenes Rezept und Balken der letzten sieben Tage', async () => {
    const { aufrufTag, getRezeptAufrufTage } = require('../utils/recipeCallsFirestore');
    getRezeptAufrufTage.mockResolvedValue([
      { tag: aufrufTag(0), rezepte: { 1: 1, 2: 40 } },
      { tag: aufrufTag(6), rezepte: { 1: 2 } },
      { tag: aufrufTag(10), rezepte: { 1: 4 } },
    ]);

    render(
      <Kueche
        recipes={mockRecipes}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1' }}
      />
    );

    expect(await screen.findByText('My Recipe')).toBeInTheDocument();
    // alle 14 Tage zusammen
    expect(await screen.findByText('7')).toBeInTheDocument();
    // Balken: nur eigene Rezepte, links vor sechs Tagen, rechts heute
    const hoehen = Array.from(screen.getByTestId('recipe-calls-bar-chart').children, (balken) => parseInt(balken.style.height, 10));
    expect(hoehen[0]).toBe(100);
    expect(hoehen[6]).toBe(50);
    expect(Math.max(...hoehen.slice(1, 6))).toBeLessThan(50);
    expect(getRezeptAufrufTage).toHaveBeenCalledWith(14);
  });

  test('Meine Küchenstars tile renders bar chart with 7 bars', () => {
    render(
      <Kueche
        recipes={[]}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1' }}
      />
    );

    const chart = screen.getByTestId('recipe-calls-bar-chart');
    expect(chart).toBeInTheDocument();
    expect(chart.children).toHaveLength(7);
  });

  test('Variante A: Kochbuch, dann Küchenstars, die Verwaltung (Küchenbetrieb) zuletzt in eigenem Abschnitt', () => {
    render(
      <Kueche
        recipes={[]}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={mockUsers}
        currentUser={{ id: 'user-1', appCalls: true }}
      />
    );

    const kuechenbetriebTile = screen.getByRole('button', { name: 'Küchenbetrieb' });
    const kuechenstarsTile = screen.getByRole('button', { name: /Meine Küchenstars/i });
    const kochbuchTile = screen.getByRole('button', { name: 'Mein Kochbuch' });

    expect(kochbuchTile.compareDocumentPosition(kuechenstarsTile)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(kuechenstarsTile.compareDocumentPosition(kuechenbetriebTile)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    const verwaltung = screen.getByRole('heading', { name: 'Verwaltung' }).closest('section');
    expect(within(verwaltung).getByRole('button', { name: 'Küchenbetrieb' })).toBe(kuechenbetriebTile);
  });

  test('FAB button is hidden on Kueche when no relevant Küchenbetrieb tabs are available', async () => {
    await act(async () => {
      render(
        <Kueche
          recipes={[]}
          menus={[]}
          onSelectRecipe={() => {}}
          allUsers={mockUsers}
          currentUser={{ id: 'user-1', kuecheFab: true }}
        />
      );
    });

    expect(screen.queryByRole('button', { name: /Küche-Aktion/i })).not.toBeInTheDocument();
  });

  test('FAB button is rendered on Kueche for open cuisine proposals and opens Küchenbetrieb with the matching tab', async () => {
    const { getCuisineProposals } = require('../utils/cuisineProposalsFirestore');
    getCuisineProposals.mockResolvedValueOnce([{ id: 'proposal-1', name: 'Fusion', released: false }]);
    const handleViewChange = jest.fn();

    await act(async () => {
      render(
        <Kueche
          recipes={[]}
          menus={[]}
          onSelectRecipe={() => {}}
          allUsers={mockUsers}
          currentUser={{ id: 'user-1', kuecheFab: true }}
          onViewChange={handleViewChange}
        />
      );
    });

    fireEvent.click(await screen.findByRole('button', { name: /Küche-Aktion/i }));

    expect(handleViewChange).toHaveBeenCalledWith('appCalls', {
      visibleTabs: ['kulinariktypen'],
      activeTab: 'kulinariktypen',
    });
  });

  test('FAB button prioritizes missing ingredient IDs over nutrition issues and cuisine proposals', async () => {
    const { getCuisineProposals } = require('../utils/cuisineProposalsFirestore');
    getCuisineProposals.mockResolvedValueOnce([{ id: 'proposal-1', name: 'Fusion', released: false }]);
    mockNutritionReferenceStateHolder = {
      rows: [{ ingredientID: 'tomate', recalc: true, recalcDate: { toMillis: () => 2000 } }],
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };
    const handleViewChange = jest.fn();

    await act(async () => {
      render(
        <Kueche
          recipes={[
            {
              id: 'recipe-1',
              title: 'Gemüsepfanne',
              ingredients: [
                { type: 'ingredient', text: '1 Tomate' },
                { type: 'ingredient', text: '200 g Reis', ingredientID: 'tomate' },
              ],
              naehrwerte: {
                calcPending: false,
                calcCompletedAt: 1000,
                calcNotIncluded: [{ ingredient: '1 Tomate', error: 'Nicht gefunden' }],
              },
            },
          ]}
          menus={[]}
          onSelectRecipe={() => {}}
          allUsers={mockUsers}
          currentUser={{ id: 'user-1', kuecheFab: true }}
          onViewChange={handleViewChange}
        />
      );
    });

    fireEvent.click(await screen.findByRole('button', { name: /Küche-Aktion/i }));

    expect(handleViewChange).toHaveBeenCalledWith('appCalls', {
      visibleTabs: ['naehrwert', 'missingIngredientIDs', 'kulinariktypen'],
      activeTab: 'missingIngredientIDs',
    });
  });
  test('Eventplanung tile is shown with the eventplanung permission and opens the eventplanung view', () => {
    const onViewChange = jest.fn();
    render(
      <Kueche
        recipes={[]}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={[]}
        currentUser={{ id: 'user-1', eventplanung: true }}
        onViewChange={onViewChange}
      />
    );

    const tile = screen.getByTestId('eventplanung-tile');
    expect(tile).toHaveClass('kueche-tile--eventplanung');
    expect(within(tile).getByText('Eventplanung')).toBeInTheDocument();
    fireEvent.click(within(tile).getByRole('button', { name: 'Eventplanung' }));
    expect(onViewChange).toHaveBeenCalledWith('eventplanung');
  });

  test('Eventplanung tile shows the calibration event count and a monthly bar chart', async () => {
    render(
      <Kueche
        recipes={[]}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={[]}
        currentUser={{ id: 'user-1', eventplanung: true }}
      />
    );

    const tile = screen.getByTestId('eventplanung-tile');
    expect(await within(tile).findByText('2')).toBeInTheDocument();
    expect(within(tile).getByText('Events')).toBeInTheDocument();
    expect(within(tile).getByTestId('eventplanung-bar-chart').children).toHaveLength(6);
  });

  test('Eventplanung tile is hidden without the eventplanung permission', () => {
    render(
      <Kueche
        recipes={[]}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={[]}
        currentUser={{ id: 'user-1', role: 'admin' }}
      />
    );

    expect(screen.queryByTestId('eventplanung-tile')).not.toBeInTheDocument();
  });

  test('openNetwork opens the network page for users with the follow flag and reports it', () => {
    const onNetworkOpened = jest.fn();
    render(
      <Kueche
        recipes={[]}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={[]}
        currentUser={{ id: 'user-1', role: 'user', follow: true }}
        openNetwork
        onNetworkOpened={onNetworkOpened}
      />
    );

    expect(screen.getByTestId('network-page')).toBeInTheDocument();
    expect(onNetworkOpened).toHaveBeenCalled();
  });

  test('openNetwork without the follow flag stays on Chefkoch but is still consumed', () => {
    const onNetworkOpened = jest.fn();
    render(
      <Kueche
        recipes={[]}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={[]}
        currentUser={{ id: 'user-1', role: 'user' }}
        openNetwork
        onNetworkOpened={onNetworkOpened}
      />
    );

    expect(screen.queryByTestId('network-page')).not.toBeInTheDocument();
    expect(onNetworkOpened).toHaveBeenCalled();
  });

  test('Kachel „Weinbegleitung“ zeigt Stile und Quellen und öffnet die Seite', () => {
    render(
      <Kueche
        recipes={[]}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={[]}
        currentUser={{ id: 'user-1', role: 'read' }}
      />
    );

    const kachel = screen.getByTestId('weinbegleitung-tile');
    expect(within(kachel).getByRole('heading', { name: 'Weinbegleitung' })).toBeInTheDocument();
    expect(kachel).toHaveTextContent('12Weinstile');
    expect(kachel).toHaveTextContent('8Quellen');

    fireEvent.click(within(kachel).getByRole('button', { name: 'Weinbegleitung' }));
    expect(screen.getByTestId('weinbegleitung-seite')).toBeInTheDocument();
    expect(screen.queryByTestId('weinbegleitung-tile')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Seite schließen' }));
    expect(screen.getByTestId('weinbegleitung-tile')).toBeInTheDocument();
  });

  describe('Stelle auf der Seite (Tech-Check P77)', () => {
    const seite = stelleSeiteNach();

    test('eine Unterseite beginnt oben, zurück bei den Kacheln geht es an der alten Stelle weiter', () => {
      render(<Kueche recipes={[]} menus={[]} onSelectRecipe={() => {}} allUsers={[]} currentUser={{ id: 'user-1', role: 'read' }} />);
      seite.scrolle(300);
      fireEvent.click(within(screen.getByTestId('weinbegleitung-tile')).getByRole('button', { name: 'Weinbegleitung' }));
      expect(window.scrollY).toBe(0);
      seite.scrolle(2000);
      fireEvent.click(screen.getByRole('button', { name: 'Seite schließen' }));
      expect(window.scrollY).toBe(300);
    });
  });

  test('Abschnitt „Verwaltung“ erscheint nur mit Küchenbetrieb oder Eventplanung', () => {
    const { rerender } = render(
      <Kueche recipes={[]} menus={[]} onSelectRecipe={() => {}} allUsers={[]} currentUser={{ id: 'user-1' }} />
    );
    expect(screen.queryByRole('heading', { name: 'Verwaltung' })).not.toBeInTheDocument();
    rerender(<Kueche recipes={[]} menus={[]} onSelectRecipe={() => {}} allUsers={[]} currentUser={{ id: 'user-1', eventplanung: true }} />);
    expect(screen.getByRole('heading', { name: 'Verwaltung' })).toBeInTheDocument();
  });

  test('Profilkarte zeigt das Profilfoto statt der Initialen', () => {
    mockProfilfotos['user-foto'] = 'data:image/jpeg;base64,ich';
    const { container } = render(
      <Kueche recipes={[]} onSelectRecipe={() => {}} allUsers={[]} currentUser={{ id: 'user-foto', vorname: 'John', nachname: 'Doe' }} />
    );

    const kreis = container.querySelector('.kueche-profil__avatar');
    expect(kreis.querySelector('img')).toHaveAttribute('src', 'data:image/jpeg;base64,ich');
    expect(kreis).toHaveTextContent('');
  });

  test('Gäste fragen kein Profilfoto ab', () => {
    mockBeobachtet.length = 0;
    const { container } = render(
      <Kueche recipes={[]} onSelectRecipe={() => {}} allUsers={[]} currentUser={{ id: 'gast-1', vorname: 'Gast', isGuest: true }} />
    );

    expect(container.querySelector('.kueche-profil__avatar')).toHaveTextContent('G');
    expect(mockBeobachtet).toEqual([]);
  });

  test('Profilkarte zeigt Initialen, Namen und Signature-Satz', () => {
    const { container } = render(
      <Kueche
        recipes={[]}
        menus={[]}
        onSelectRecipe={() => {}}
        allUsers={[]}
        currentUser={{ id: 'user-1', vorname: 'John', nachname: 'Doe', signatureSatz: 'Ich koche gern.' }}
      />
    );
    expect(container.querySelector('.kueche-profil__avatar')).toHaveTextContent('JD');
    expect(screen.getByText('Ich koche gern.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chefkoch' })).toHaveAccessibleDescription('John Doe Ich koche gern.');
  });

  test('erscheint auf Englisch, Zahlen mit ihrer Bezeichnung in Einzahl und Mehrzahl', () => {
    // renderWithProviders braucht den NutritionReferenceProvider, den diese Datei wegmockt
    render(
      <SpracheProvider profilSprache="en" speicher={null}>
        <Kueche
          recipes={[{ id: 'r1', title: 'Soup', authorId: 'user-1', createdAt: new Date() }]}
          menus={[]}
          onSelectRecipe={() => {}}
          allUsers={[]}
          currentUser={{ id: 'user-1', vorname: 'John', appCalls: true }}
        />
      </SpracheProvider>
    );
    expect(screen.getByRole('heading', { name: 'Chef & more' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'My cookbook' })).toBeInTheDocument();
    expect(screen.getByText('recipe')).toBeInTheDocument();
    expect(screen.getByText('menus')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Administration' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Kitchen operations' })).toBeInTheDocument();
  });

  test('nennt Gäste in der geltenden Sprache, auch im Kürzel', () => {
    const { container } = render(
      <SpracheProvider profilSprache="fr" speicher={null}>
        <Kueche
          recipes={[]}
          menus={[]}
          onSelectRecipe={() => {}}
          allUsers={[]}
          currentUser={{ id: 'anonym1', vorname: 'Gast', nachname: '', role: 'guest', isGuest: true }}
        />
      </SpracheProvider>
    );
    expect(container.querySelector('.kueche-profil__avatar')).toHaveTextContent('I');
    expect(screen.getByRole('button', { name: 'Chef' })).toHaveAccessibleDescription('Invité');
  });

  test('Kachel „Weinbegleitung“ ist ein echter Knopf (Tastatur) und fehlt ohne Anmeldung', () => {
    const { rerender } = render(
      <Kueche recipes={[]} menus={[]} onSelectRecipe={() => {}} allUsers={[]} currentUser={{ id: 'user-1' }} />
    );
    const knopf = within(screen.getByTestId('weinbegleitung-tile')).getByRole('button', { name: 'Weinbegleitung' });
    expect(knopf.tagName).toBe('BUTTON');
    fireEvent.click(knopf);
    expect(screen.getByTestId('weinbegleitung-seite')).toBeInTheDocument();

    rerender(<Kueche recipes={[]} menus={[]} onSelectRecipe={() => {}} allUsers={[]} currentUser={null} />);
    fireEvent.click(screen.getByRole('button', { name: 'Seite schließen' }));
    expect(screen.queryByTestId('weinbegleitung-tile')).not.toBeInTheDocument();
  });
});
