import React from 'react';
import { render, screen, fireEvent, act, waitFor, within, cleanup } from '@testing-library/react';
import { SpracheProvider } from '../contexts/SpracheContext';
import MenuDetail from './MenuDetail';

// Angefangene Einkaufslisten (docs/vorhaben/vorrat.md): hier ist nie eine gemerkt
jest.mock('../utils/einkaufslistenFirestore', () => ({
  ladeEinkaufsliste: (_uid, _listeId, callback) => callback(null),
  subscribeEinkaufsliste: () => () => {},
  saveEinkaufsliste: () => Promise.resolve(),
  deleteEinkaufsliste: () => Promise.resolve(),
}));

jest.mock('./RecipeCard', () => function MockRecipeCard({ recipe, onClick, isFavorite }) {
  return (
    <div data-testid="recipe-card" onClick={onClick}>
      {isFavorite && <span data-testid="fav-badge">★</span>}
      <span>{recipe.title}</span>
    </div>
  );
});

jest.mock('./ShoppingListModal', () => function MockShoppingListModal({ items, onEnableSharing }) {
  return (
    <ul data-testid="shopping-list" data-legt-link-an={Boolean(onEnableSharing)}>
      {(items || []).map((item, i) => (
        <li key={i} data-testid="shopping-item">{item.text}</li>
      ))}
    </ul>
  );
});

jest.mock('../utils/imageUtils', () => ({
  isBase64Image: jest.fn(() => false),
}));

jest.mock('../utils/userFavorites', () => ({
  getUserFavorites: () => Promise.resolve([]),
}));

jest.mock('../utils/menuFavorites', () => ({
  getUserMenuFavorites: () => Promise.resolve([]),
}));

jest.mock('../utils/menuSections', () => {
  const actual = jest.requireActual('../utils/menuSections');
  return { ...actual, groupRecipesBySections: actual.groupRecipesBySections };
});

jest.mock('../utils/customLists', () => ({
  getButtonIcons: () => Promise.resolve({ closeButtonDefaultImg: '✕', copyLink: '📋' }),
  getCustomLists: () => Promise.resolve({ conversionTable: [] }),
  addMissingConversionEntries: jest.fn(() => Promise.resolve()),
  getEffectiveIcon: (icons, key) => icons[key] ?? '',
  getDarkModePreference: () => false,
}));

let mockDarfRezepteBearbeiten = false;
jest.mock('../utils/userManagement', () => ({
  canEditMenu: () => true,
  canDeleteMenu: () => true,
  // Weinbegleitung: ohne Recht kein Knopf „Weinbegleitung erstellen“
  canEditRecipes: () => mockDarfRezepteBearbeiten,
}));
beforeEach(() => { mockDarfRezepteBearbeiten = false; });

jest.mock('../utils/menuFirestore', () => ({
  enableMenuSharing: jest.fn(() => Promise.resolve('new-share-id')),
  disableMenuSharing: jest.fn(() => Promise.resolve()),
  saveMenuWeinbegleitung: jest.fn(() => Promise.resolve()),
}));

jest.mock('../utils/categoryImages', () => ({
  getImageForCategory: () => Promise.resolve(null),
}));

// CRA's jest config resets mock implementations (including the one passed to
// jest.fn()) before every test, so these fall back to a no-op unsubscribe
// whenever a test hasn't set its own mockImplementation.
const mockSubscribeToEvent = jest.fn();
const mockSubscribeToGuestProfiles = jest.fn();
jest.mock('../utils/eventsFirestore', () => ({
  getEvent: jest.fn(() => Promise.resolve(null)),
  subscribeToEvent: (...args) => mockSubscribeToEvent(...args) || (() => {}),
  subscribeToGuestProfiles: (...args) => mockSubscribeToGuestProfiles(...args) || (() => {}),
}));

const mockMenu = {
  id: 'menu-1',
  name: 'Testmenü',
  recipeIds: [],
};

const mockMenuWithMeta = {
  id: 'menu-2',
  name: 'Testmenü mit Metadaten',
  description: 'Eine Beschreibung',
  menuDate: '2024-01-15',
  authorId: 'user-1',
  recipeIds: [],
};

const currentUser = { id: 'user-1' };

describe('MenuDetail - Action Buttons', () => {
  const setViewportWidth = (width) => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: width });
    window.dispatchEvent(new Event('resize'));
  };

  afterEach(() => {
    setViewportWidth(1024);
  });

  test('renders favorite, edit, delete and share buttons', () => {
    render(
      <MenuDetail
        menu={mockMenu}
        recipes={[]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onSelectRecipe={() => {}}
        onToggleMenuFavorite={() => Promise.resolve()}
        currentUser={currentUser}
        allUsers={[]}
      />
    );

    expect(screen.getByTitle(/Favoriten/i)).toBeInTheDocument();
    expect(screen.getByTitle('Menü bearbeiten')).toBeInTheDocument();
    expect(screen.getByTitle('Menü löschen')).toBeInTheDocument();
    expect(screen.getByTitle('Menü teilen')).toBeInTheDocument();
  });

  test('action-buttons header contains edit and delete, mobile-action-buttons contains favorite/shopping-list/share', () => {
    const { container } = render(
      <MenuDetail
        menu={mockMenu}
        recipes={[]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onSelectRecipe={() => {}}
        onToggleMenuFavorite={() => Promise.resolve()}
        currentUser={currentUser}
        allUsers={[]}
      />
    );

    const actionButtons = container.querySelector('.action-buttons');
    expect(actionButtons).toBeInTheDocument();
    const headerButtons = actionButtons.querySelectorAll('button');
    expect(headerButtons.length).toBe(2);

    const belowImageButtons = container.querySelector('.mobile-action-buttons');
    expect(belowImageButtons).toBeInTheDocument();
    const quickButtons = belowImageButtons.querySelectorAll('button');
    expect(quickButtons.length).toBe(3);
  });

  test('desktop view does not render floating action buttons', () => {
    const { container } = render(
      <MenuDetail
        menu={mockMenu}
        recipes={[]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onSelectRecipe={() => {}}
        onToggleMenuFavorite={() => Promise.resolve()}
        currentUser={currentUser}
        allUsers={[]}
      />
    );

    expect(container.querySelector('.delete-fab-button')).not.toBeInTheDocument();
    expect(container.querySelector('.edit-fab-button')).not.toBeInTheDocument();
    expect(container.querySelector('.publish-fab-button')).not.toBeInTheDocument();
  });

  test('tablet view uses mobile FABs and hides desktop header action buttons', () => {
    setViewportWidth(768);

    const { container } = render(
      <MenuDetail
        menu={mockMenu}
        recipes={[]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onSelectRecipe={() => {}}
        onToggleMenuFavorite={() => Promise.resolve()}
        currentUser={currentUser}
        allUsers={[]}
      />
    );

    const deleteFab = container.querySelector('.delete-fab-button');
    expect(deleteFab).toBeInTheDocument();
    expect(deleteFab).toHaveAttribute('aria-label', 'Menü löschen');
    expect(container.querySelector('.menu-delete-button')).not.toBeInTheDocument();
    expect(container.querySelector('.menu-edit-button')).not.toBeInTheDocument();
  });
});

describe('MenuDetail - Close Button in Title Row', () => {
  test('close button is inside menu-title-row', () => {
    const { container } = render(
      <MenuDetail
        menu={mockMenu}
        recipes={[]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onSelectRecipe={() => {}}
        onToggleMenuFavorite={() => Promise.resolve()}
        currentUser={currentUser}
        allUsers={[]}
      />
    );

    const titleRow = container.querySelector('.menu-title-row');
    expect(titleRow).toBeInTheDocument();
    const closeButton = titleRow.querySelector('.app-close-button');
    expect(closeButton).toBeInTheDocument();
  });

  test('close button is not inside menu-detail-header', () => {
    const { container } = render(
      <MenuDetail
        menu={mockMenu}
        recipes={[]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onSelectRecipe={() => {}}
        onToggleMenuFavorite={() => Promise.resolve()}
        currentUser={currentUser}
        allUsers={[]}
      />
    );

    const header = container.querySelector('.menu-detail-header');
    expect(header).toBeInTheDocument();
    const closeButtonInHeader = header.querySelector('.app-close-button');
    expect(closeButtonInHeader).not.toBeInTheDocument();
  });
});

describe('MenuDetail - Share Buttons', () => {
  test('shows Teilen button for menu without shareId', () => {
    render(
      <MenuDetail
        menu={mockMenu}
        recipes={[]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onSelectRecipe={() => {}}
        onToggleMenuFavorite={() => Promise.resolve()}
        currentUser={currentUser}
        allUsers={[]}
      />
    );

    expect(screen.getByTitle('Menü teilen')).toBeInTheDocument();
  });

  test('hides Teilen button for menu with shareId', () => {
    const sharedMenu = { ...mockMenu, shareId: 'some-share-id' };

    render(
      <MenuDetail
        menu={sharedMenu}
        recipes={[]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onSelectRecipe={() => {}}
        onToggleMenuFavorite={() => Promise.resolve()}
        currentUser={currentUser}
        allUsers={[]}
      />
    );

    expect(screen.queryByTitle('Menü teilen')).toBeNull();
  });

  test('shows copy link button for menu with shareId', () => {
    const sharedMenu = { ...mockMenu, shareId: 'some-share-id' };

    render(
      <MenuDetail
        menu={sharedMenu}
        recipes={[]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onSelectRecipe={() => {}}
        onToggleMenuFavorite={() => Promise.resolve()}
        currentUser={currentUser}
        allUsers={[]}
      />
    );

    expect(screen.getByTitle('Share-Link kopieren')).toBeInTheDocument();
  });
});

describe('MenuDetail - Open Linked Event Button', () => {
  test('does not render when menu has no linked event', () => {
    render(
      <MenuDetail
        menu={mockMenu}
        recipes={[]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onSelectRecipe={() => {}}
        onToggleMenuFavorite={() => Promise.resolve()}
        onOpenEvent={() => {}}
        currentUser={currentUser}
        allUsers={[]}
      />
    );

    expect(screen.queryByTitle('Verknüpftes Event öffnen')).toBeNull();
  });

  test('renders for the event owner and calls onOpenEvent with owner and event id', () => {
    const menuWithEvent = { ...mockMenu, eventId: 'event-1', eventOwnerId: 'user-1' };
    const onOpenEvent = jest.fn();

    render(
      <MenuDetail
        menu={menuWithEvent}
        recipes={[]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onSelectRecipe={() => {}}
        onToggleMenuFavorite={() => Promise.resolve()}
        onOpenEvent={onOpenEvent}
        currentUser={currentUser}
        allUsers={[]}
      />
    );

    const button = screen.getByTitle('Verknüpftes Event öffnen');
    expect(button).toBeInTheDocument();
    fireEvent.click(button);
    expect(onOpenEvent).toHaveBeenCalledWith('user-1', 'event-1');
  });

  test('renders next to the Drinks section heading, not in the page header', () => {
    const menuWithEvent = { ...mockMenu, eventId: 'event-1', eventOwnerId: 'user-1' };

    render(
      <MenuDetail
        menu={menuWithEvent}
        recipes={[]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onSelectRecipe={() => {}}
        onToggleMenuFavorite={() => Promise.resolve()}
        onOpenEvent={() => {}}
        currentUser={currentUser}
        allUsers={[]}
      />
    );

    const button = screen.getByTitle('Verknüpftes Event öffnen');
    expect(button.closest('.action-buttons')).toBeNull();
    const titleRow = button.closest('.section-title-row');
    expect(titleRow).not.toBeNull();
    expect(titleRow.querySelector('.section-title')).toHaveTextContent('Drinks');
  });

  test('does not render for a non-owner even if the menu has a linked event', () => {
    const menuWithEvent = { ...mockMenu, eventId: 'event-1', eventOwnerId: 'someone-else' };

    render(
      <MenuDetail
        menu={menuWithEvent}
        recipes={[]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onSelectRecipe={() => {}}
        onToggleMenuFavorite={() => Promise.resolve()}
        onOpenEvent={() => {}}
        currentUser={currentUser}
        allUsers={[]}
      />
    );

    expect(screen.queryByTitle('Verknüpftes Event öffnen')).toBeNull();
  });
});

describe('MenuDetail - Metadata before Description', () => {
  test('metadata (author/date) appears before description in the DOM', () => {
    const { container } = render(
      <MenuDetail
        menu={mockMenuWithMeta}
        recipes={[]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onSelectRecipe={() => {}}
        onToggleMenuFavorite={() => Promise.resolve()}
        currentUser={currentUser}
        allUsers={[{ id: 'user-1', vorname: 'Max', nachname: 'Mustermann' }]}
      />
    );

    const description = container.querySelector('.menu-description');
    const authorDate = container.querySelector('.menu-author-date');

    expect(description).toBeInTheDocument();
    expect(authorDate).toBeInTheDocument();

    // Verify metadata appears before description in the DOM
    expect(
      authorDate.compareDocumentPosition(description) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });
});

describe('MenuDetail - Getränke im Abschnitt „Drinks“', () => {
  const COLA = { id: 'drink-cola', ownerId: 'anna', name: 'Cola', kategorie: 'softdrinks', einheiten: [{ einheitsgroesse: 0.5 }] };
  const zeige = (props) => render(
    <MenuDetail
      recipes={[]}
      onBack={() => {}}
      onEdit={() => {}}
      onDelete={() => {}}
      onSelectRecipe={() => {}}
      onToggleMenuFavorite={() => Promise.resolve()}
      currentUser={currentUser}
      allUsers={[]}
      {...props}
    />
  );
  const menuWithManualDrinks = {
    id: 'menu-drinks',
    name: 'Menü mit Drinks',
    sections: [
      { name: 'Hauptspeise', recipeIds: [] },
      { name: 'Drinks', recipeIds: [], drinkIds: ['drink-cola'] },
    ],
  };

  test('renders a manually added drink as a recipe-style card', async () => {
    zeige({ menu: menuWithManualDrinks, customDrinks: [COLA] });

    // Uses the same "recipe-card"/"drink-card" classes as the recipe grid - no separate layout/design.
    const drinkCard = (await screen.findByText('Cola')).closest('.drink-card');
    expect(drinkCard).toBeInTheDocument();
    expect(drinkCard.className).toContain('recipe-card');
  });

  test('shows the drink\'s own photo in full (original image, not the thumbnail)', async () => {
    zeige({
      menu: menuWithManualDrinks,
      customDrinks: [{ ...COLA, image: { url: 'https://x/drinks/cola.jpg', thumbnailUrl: 'https://x/drinks/cola-t.jpg' } }],
    });

    const img = await screen.findByAltText('Cola');
    expect(img).toHaveAttribute('src', 'https://x/drinks/cola.jpg');
    expect(img.closest('.recipe-image')).toHaveClass('drink-card-photo');
  });

  test('ein Getränk eines anderen Mitglieds steht auch im Event mit seinem Namen da, nicht mit der internen ID (Tech-Check F35)', async () => {
    mockSubscribeToEvent.mockImplementation((_owner, _id, melde) => {
      melde({ customDrinkIds: ['drink-cola'], berechnung: { ergebnis: [{ drinkId: 'drink-cola', literMitPuffer: 6 }] } });
      return () => {};
    });
    zeige({ menu: { ...mockMenu, eventId: 'event-1', eventOwnerId: currentUser.id }, customDrinks: [COLA] });

    expect(await screen.findByText('Cola')).toBeInTheDocument();
    expect(screen.queryByText('drink-cola')).toBeNull();
  });

  test('solange die Getränke noch laden, steht auch keine interne ID da', async () => {
    zeige({ menu: menuWithManualDrinks, customDrinksLoaded: false });

    expect(await screen.findByText('Getränke werden geladen …')).toBeInTheDocument();
    expect(screen.queryByText('drink-cola')).toBeNull();
  });
});

describe('MenuDetail - Event drink linked to a recipe already in the Drinks section', () => {
  const mojitoRecipe = { id: 'mojito', title: 'Mojito', ingredients: [] };

  const menuWithRecipeAndLinkedEvent = {
    id: 'menu-event-drinks',
    name: 'Menü mit Event',
    eventId: 'event-1',
    eventOwnerId: 'user-1',
    sections: [
      { name: 'Drinks', recipeIds: ['mojito'] },
    ],
  };

  test('shows the recipe only once, not also as a separate event drink card', async () => {
    mockSubscribeToEvent.mockImplementation((ownerId, eventId, cb) => {
      cb({ customDrinkIds: ['drink-mojito'], berechnung: { ergebnis: [] } });
      return () => {};
    });

    render(
      <MenuDetail
        menu={menuWithRecipeAndLinkedEvent}
        recipes={[mojitoRecipe]}
        customDrinks={[{ id: 'drink-mojito', name: '#recipe:mojito:Mojito' }]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onSelectRecipe={() => {}}
        onToggleMenuFavorite={() => Promise.resolve()}
        currentUser={currentUser}
        allUsers={[]}
      />
    );

    expect(await screen.findAllByText('Mojito')).toHaveLength(1);
    expect(screen.getByText('Mojito').closest('.drink-card')).toBeNull();
  });
});

describe('MenuDetail - Shopping List with Linked Recipes', () => {
  const pizzateigRecipe = {
    id: 'pizzateig',
    title: 'Pizzateig',
    portionen: 8,
    ingredients: ['500 g Mehl', '300 ml Wasser', '10 g Salz'],
  };

  const makePizzaRecipe = (id) => ({
    id,
    title: `Pizza ${id}`,
    portionen: 4,
    ingredients: ['1 Teil #recipe:pizzateig:Pizzateig', '200 g Tomatensoße'],
  });

  const menuWith6Pizzas = {
    id: 'menu-pizza',
    name: 'Pizza-Menü',
    recipeIds: ['pizza-1', 'pizza-2', 'pizza-3', 'pizza-4', 'pizza-5', 'pizza-6'],
  };

  const recipes6Pizzas = [
    pizzateigRecipe,
    ...['pizza-1', 'pizza-2', 'pizza-3', 'pizza-4', 'pizza-5', 'pizza-6'].map(makePizzaRecipe),
  ];

  const openShoppingList = async (menu, recipes) => {
    render(
      <MenuDetail
        menu={menu}
        recipes={recipes}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onSelectRecipe={() => {}}
        onToggleMenuFavorite={() => Promise.resolve()}
        currentUser={{ id: 'user-1' }}
        allUsers={[]}
      />
    );
    fireEvent.click(screen.getByLabelText('Einkaufsliste öffnen'));
    fireEvent.click(await screen.findByText('Einkaufsliste erstellen'));
    return screen.findAllByTestId('shopping-item');
  };

  test('6 pizzas each using 1 Teil Pizzateig gives scaled Mehl (not 6x the full recipe)', async () => {
    const items = await openShoppingList(menuWith6Pizzas, recipes6Pizzas);
    const texts = items.map((el) => el.textContent);
    // 6 pizzas × 1 Teil out of 8 Teile = 0.75 → 500 g × 0.75 = 375 g
    expect(texts).toContain('375 g Mehl');
    // Water should be skipped
    expect(texts.some((t) => t.toLowerCase().includes('wasser'))).toBe(false);
  });

  test('Einkaufsliste legt nur dann einen Freigabe-Link für Bring! an, wenn die Regeln es erlauben (Tech-Check P76)', async () => {
    await openShoppingList(menuWith6Pizzas, recipes6Pizzas);
    expect(screen.getByTestId('shopping-list')).toHaveAttribute('data-legt-link-an', 'false');
    cleanup();
    mockDarfRezepteBearbeiten = true;
    await openShoppingList(menuWith6Pizzas, recipes6Pizzas);
    expect(screen.getByTestId('shopping-list')).toHaveAttribute('data-legt-link-an', 'true');
  });

  test('linked recipe ingredients appear exactly once (not once per main recipe)', async () => {
    const items = await openShoppingList(menuWith6Pizzas, recipes6Pizzas);
    const texts = items.map((el) => el.textContent);
    // Mehl should be combined into a single entry
    expect(texts.filter((t) => t.includes('Mehl'))).toHaveLength(1);
  });

  test('2 pizzas each using 0.5 Teil Pizzateig scales correctly', async () => {
    const menuWith2Pizzas = {
      id: 'menu-pizza-2',
      name: 'Pizza-Menü-2',
      recipeIds: ['pizza-a', 'pizza-b'],
    };
    const pizzaWith0_5Teil = (id) => ({
      id,
      title: `Pizza ${id}`,
      portionen: 4,
      ingredients: ['0.5 Teil #recipe:pizzateig:Pizzateig'],
    });
    const recipes = [
      pizzateigRecipe,
      pizzaWith0_5Teil('pizza-a'),
      pizzaWith0_5Teil('pizza-b'),
    ];
    const items = await openShoppingList(menuWith2Pizzas, recipes);
    const texts = items.map((el) => el.textContent);
    // 2 pizzas × 0.5 Teil = 1 Teil out of 8 = 0.125 → 500 g × 0.125 = 62.5 g
    expect(texts).toContain('62 1/2 g Mehl');
  });

  test('6 pizzas each using 2 Teile Pizzateig gives correct Mehl (main bug scenario)', async () => {
    const menuWith6Pizzas2Teile = {
      id: 'menu-pizza-2t',
      name: 'Pizza-Menü 2 Teile',
      recipeIds: ['pizza-1', 'pizza-2', 'pizza-3', 'pizza-4', 'pizza-5', 'pizza-6'],
    };
    const pizzaWith2Teile = (id) => ({
      id,
      title: `Pizza ${id}`,
      portionen: 4,
      ingredients: ['2 Teile #recipe:pizzateig:Pizzateig'],
    });
    const recipes = [
      { id: 'pizzateig', title: 'Pizzateig', portionen: 8, ingredients: ['1170 g Mehl'] },
      ...['pizza-1', 'pizza-2', 'pizza-3', 'pizza-4', 'pizza-5', 'pizza-6'].map(pizzaWith2Teile),
    ];
    const items = await openShoppingList(menuWith6Pizzas2Teile, recipes);
    const texts = items.map((el) => el.textContent);
    // 6 pizzas × 2 Teile = 12 parts needed; 12/8 = 1.5 → 1170 g × 1.5 = 1755 g
    expect(texts).toContain('1755 g Mehl');
  });

  test('portion slider for linked recipe is pre-initialized with calculated total parts', async () => {
    render(
      <MenuDetail
        menu={menuWith6Pizzas}
        recipes={recipes6Pizzas}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onSelectRecipe={() => {}}
        onToggleMenuFavorite={() => Promise.resolve()}
        currentUser={{ id: 'user-1' }}
        allUsers={[]}
      />
    );
    fireEvent.click(screen.getByLabelText('Einkaufsliste öffnen'));
    // The linked recipe section should appear
    await screen.findByText('Verlinkte Rezepte');
    // The counter for Pizzateig should show 6 (6 pizzas × 1 Teil), not 8 (recipe default)
    const pizzateigRow = screen.getByText('Pizzateig').closest('.portion-selector-item');
    const countEl = pizzateigRow.querySelector('.portion-selector-count');
    expect(countEl.textContent).toBe('6');
  });

  test('recipe link without quantityPrefix defaults to 1 Teil', async () => {
    const menuSingle = {
      id: 'menu-single',
      name: 'Single Pizza',
      recipeIds: ['pizza-plain'],
    };
    const pizzaWithNoPrefix = {
      id: 'pizza-plain',
      title: 'Plain Pizza',
      portionen: 4,
      ingredients: ['#recipe:pizzateig:Pizzateig'],
    };
    const recipes = [pizzateigRecipe, pizzaWithNoPrefix];
    const items = await openShoppingList(menuSingle, recipes);
    const texts = items.map((el) => el.textContent);
    // 1 Teil (default) out of 8 = 0.125 → 500 g × 0.125 = 62.5 g
    expect(texts).toContain('62 1/2 g Mehl');
  });

  test('recipe with 0 portions contributes no ingredients to the shopping list', async () => {
    const recipeZero = {
      id: 'recipe-zero',
      title: 'Zero Portions Recipe',
      portionen: 4,
      ingredients: ['100 g Butter'],
    };
    const recipeNormal = {
      id: 'recipe-normal',
      title: 'Normal Recipe',
      portionen: 4,
      ingredients: ['200 g Zucker'],
    };
    const menuWithZero = {
      id: 'menu-zero',
      name: 'Zero Test Menü',
      recipeIds: ['recipe-zero', 'recipe-normal'],
      portionCounts: { 'recipe-zero': 0 },
    };
    const items = await openShoppingList(menuWithZero, [recipeZero, recipeNormal]);
    const texts = items.map((el) => el.textContent);
    // recipe-zero is set to 0 portions → its ingredients must not appear
    expect(texts.some((t) => t.toLowerCase().includes('butter'))).toBe(false);
    // recipe-normal has default portions → its ingredients must appear
    expect(texts).toContain('200 g Zucker');
  });
});

describe('MenuDetail - Edit Button visibility during shopping list planning', () => {
  const simpleMenu = {
    id: 'menu-simple',
    name: 'Einfaches Menü',
    recipeIds: ['recipe-a'],
  };

  const simpleRecipe = {
    id: 'recipe-a',
    title: 'Pasta',
    portionen: 4,
    ingredients: ['200 g Nudeln'],
  };

  test('edit FAB button is visible initially', () => {
    render(
      <MenuDetail
        menu={simpleMenu}
        recipes={[simpleRecipe]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onSelectRecipe={() => {}}
        onToggleMenuFavorite={() => Promise.resolve()}
        currentUser={{ id: 'user-1' }}
        allUsers={[]}
      />
    );

    expect(screen.getByTitle('Menü bearbeiten')).toBeInTheDocument();
  });

  test('edit FAB button is hidden when portion selector is open', () => {
    render(
      <MenuDetail
        menu={simpleMenu}
        recipes={[simpleRecipe]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onSelectRecipe={() => {}}
        onToggleMenuFavorite={() => Promise.resolve()}
        currentUser={{ id: 'user-1' }}
        allUsers={[]}
      />
    );

    expect(screen.getByTitle('Menü bearbeiten')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Einkaufsliste öffnen'));
    expect(screen.getByText('Portionen für Einkaufsliste')).toBeInTheDocument();

    expect(screen.queryByTitle('Menü bearbeiten')).not.toBeInTheDocument();
  });

  test('edit FAB button reappears when portion selector is closed', async () => {
    render(
      <MenuDetail
        menu={simpleMenu}
        recipes={[simpleRecipe]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onSelectRecipe={() => {}}
        onToggleMenuFavorite={() => Promise.resolve()}
        currentUser={{ id: 'user-1' }}
        allUsers={[]}
      />
    );

    fireEvent.click(screen.getByLabelText('Einkaufsliste öffnen'));
    expect(screen.queryByTitle('Menü bearbeiten')).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Portionsauswahl schließen'));
    // Das Overlay blendet aus (useFadeOutClose), bevor es verschwindet
    await waitFor(() => expect(screen.getByTitle('Menü bearbeiten')).toBeInTheDocument());
  });
});

describe('MenuDetail - Longpress on minus button in portion selector', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const longPressMenu = {
    id: 'menu-lp',
    name: 'Longpress Menü',
    recipeIds: ['recipe-lp'],
  };

  const longPressRecipe = {
    id: 'recipe-lp',
    title: 'Longpress Rezept',
    portionen: 4,
    ingredients: ['100 g Butter'],
  };

  const renderMenu = () =>
    render(
      <MenuDetail
        menu={longPressMenu}
        recipes={[longPressRecipe]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onSelectRecipe={() => {}}
        onToggleMenuFavorite={() => Promise.resolve()}
        currentUser={{ id: 'user-1' }}
        allUsers={[]}
      />
    );

  test('short press (< 500 ms) decrements count by 1', () => {
    renderMenu();
    fireEvent.click(screen.getByLabelText('Einkaufsliste öffnen'));
    expect(screen.getByText('4')).toBeInTheDocument();

    const decrementBtn = screen.getByLabelText('Portionen verringern');
    fireEvent.mouseDown(decrementBtn);
    act(() => { jest.advanceTimersByTime(100); });
    fireEvent.mouseUp(decrementBtn);
    fireEvent.click(decrementBtn);

    expect(screen.getByText('3')).toBeInTheDocument();
  });

  test('long press (>= 500 ms) resets count to 0', () => {
    renderMenu();
    fireEvent.click(screen.getByLabelText('Einkaufsliste öffnen'));
    expect(screen.getByText('4')).toBeInTheDocument();

    const decrementBtn = screen.getByLabelText('Portionen verringern');
    fireEvent.mouseDown(decrementBtn);
    act(() => { jest.advanceTimersByTime(600); });
    fireEvent.mouseUp(decrementBtn);
    fireEvent.click(decrementBtn);

    expect(screen.getByText('0')).toBeInTheDocument();
  });

  test('long press does not further decrement on subsequent click', () => {
    renderMenu();
    fireEvent.click(screen.getByLabelText('Einkaufsliste öffnen'));

    const decrementBtn = screen.getByLabelText('Portionen verringern');
    fireEvent.mouseDown(decrementBtn);
    act(() => { jest.advanceTimersByTime(600); });
    fireEvent.mouseUp(decrementBtn);
    // click fires after mouseup on real devices; should be blocked
    fireEvent.click(decrementBtn);

    expect(screen.getByText('0')).toBeInTheDocument();
  });

  test('touch long press resets count to 0', () => {
    renderMenu();
    fireEvent.click(screen.getByLabelText('Einkaufsliste öffnen'));
    expect(screen.getByText('4')).toBeInTheDocument();

    const decrementBtn = screen.getByLabelText('Portionen verringern');
    fireEvent.touchStart(decrementBtn);
    act(() => { jest.advanceTimersByTime(600); });
    fireEvent.touchEnd(decrementBtn);

    expect(screen.getByText('0')).toBeInTheDocument();
  });
});

describe('MenuDetail - Menü löschen mit App-Dialog (D2)', () => {
  const setViewportWidth = (width) => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: width });
    window.dispatchEvent(new Event('resize'));
  };

  afterEach(() => {
    setViewportWidth(1024);
  });

  const renderMenu = (onDelete) => render(
    <MenuDetail
      menu={mockMenu}
      recipes={[]}
      onBack={() => {}}
      onEdit={() => {}}
      onDelete={onDelete}
      onSelectRecipe={() => {}}
      onToggleMenuFavorite={() => Promise.resolve()}
      currentUser={currentUser}
      allUsers={[]}
    />
  );

  test('fragt im App-Dialog nach und löscht erst nach Bestätigung', () => {
    const confirmSpy = jest.spyOn(window, 'confirm');
    setViewportWidth(768);
    const onDelete = jest.fn();
    const { container } = renderMenu(onDelete);

    fireEvent.click(container.querySelector('.delete-fab-button'));
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(onDelete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Löschen' }));
    expect(onDelete).toHaveBeenCalledWith(mockMenu.id);
    confirmSpy.mockRestore();
  });

  test('Abbrechen löscht nichts', () => {
    setViewportWidth(768);
    const onDelete = jest.fn();
    const { container } = renderMenu(onDelete);

    fireEvent.click(container.querySelector('.delete-fab-button'));
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(onDelete).not.toHaveBeenCalled();
  });
});

describe('MenuDetail – Menü veröffentlichen (Tech-Check M15) und Favorit', () => {
  const zeige = (props) => render(
    <MenuDetail
      menu={{ id: 'm-1', name: 'Sommerfest', privat: true, authorId: 'user-1', createdBy: 'user-1', recipeIds: [], sections: [] }}
      recipes={[]}
      onBack={() => {}}
      onEdit={() => {}}
      onDelete={() => {}}
      onSelectRecipe={() => {}}
      currentUser={{ id: 'user-1', role: 'edit' }}
      allUsers={[]}
      {...props}
    />
  );

  test('fragt im App-Dialog nach und veröffentlicht erst nach Ja', async () => {
    const onPublish = jest.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    zeige({ onPublish });
    const frage = () => screen.queryByRole('alertdialog', { name: 'Menü veröffentlichen' });

    // Knopf oben und das Schloss am Bild
    fireEvent.click(screen.getAllByTitle('Menü veröffentlichen')[0]);
    expect(frage()).toHaveTextContent('„Sommerfest“');
    await act(async () => fireEvent.click(within(frage()).getByRole('button', { name: 'Abbrechen' })));
    expect(onPublish).not.toHaveBeenCalled();

    fireEvent.click(screen.getAllByTitle('Menü veröffentlichen')[0]);
    await act(async () => fireEvent.click(within(frage()).getByRole('button', { name: 'Veröffentlichen' })));
    expect(onPublish).toHaveBeenCalledWith('m-1');

    // Gescheitert: Das Menü ist noch privat und lässt sich noch einmal veröffentlichen
    fireEvent.click(screen.getAllByTitle('Menü veröffentlichen')[0]);
    await act(async () => fireEvent.click(within(frage()).getByRole('button', { name: 'Veröffentlichen' })));
    expect(onPublish).toHaveBeenCalledTimes(2);
    expect(screen.queryByTitle('Menü veröffentlichen')).not.toBeInTheDocument();
  });

  test('das Herz schaltet erst um, wenn es gespeichert ist', async () => {
    const onToggleMenuFavorite = jest.fn().mockResolvedValueOnce(false).mockResolvedValue(true);
    zeige({ onToggleMenuFavorite });
    await act(async () => {}); // die eigenen Favoriten sind da
    const tippe = (title) => act(async () => { fireEvent.click(screen.getByTitle(title)); });
    await tippe('Zu Favoriten hinzufügen');
    expect(onToggleMenuFavorite).toHaveBeenLastCalledWith('m-1', true);
    expect(screen.getByTitle('Zu Favoriten hinzufügen')).toBeInTheDocument();
    await tippe('Zu Favoriten hinzufügen');
    await tippe('Aus Favoriten entfernen');
    expect(onToggleMenuFavorite).toHaveBeenLastCalledWith('m-1', false);
    expect(screen.getByTitle('Zu Favoriten hinzufügen')).toBeInTheDocument();
  });
});

describe('MenuDetail in anderer Sprache (Mehrsprachigkeit PR 6f)', () => {
  const zeigeIn = (sprache, menu) => render(
    <SpracheProvider profilSprache={sprache} speicher={null}>
      <MenuDetail
        menu={menu}
        recipes={[]}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onSelectRecipe={() => {}}
        onToggleMenuFavorite={() => Promise.resolve()}
        currentUser={currentUser}
        allUsers={[{ id: 'user-1', vorname: 'Anna' }]}
      />
    </SpracheProvider>
  );

  test('Französisch: Beschriftungen, Datum und der Ersatzabschnitt übersetzt, Menüname bleibt', () => {
    zeigeIn('fr', mockMenuWithMeta);
    expect(screen.getByRole('heading', { level: 1, name: 'Testmenü mit Metadaten' })).toBeInTheDocument();
    expect(screen.getByTitle('Modifier le menu')).toBeInTheDocument();
    expect(screen.getByText('Auteur :')).toBeInTheDocument();
    expect(screen.getByText('15/01/2024')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Toutes les recettes' })).toBeInTheDocument();
  });

  test('Englisch: Standardnamen der Abschnitte übersetzt, eigene bleiben (PR 6g)', () => {
    zeigeIn('en', { ...mockMenu, sections: [{ name: 'Hauptspeise', recipeIds: [] }, { name: 'Fingerfood', recipeIds: [] }] });
    expect(screen.getByRole('heading', { level: 2, name: 'Main course' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Fingerfood' })).toBeInTheDocument();
  });

  test('Englisch: Löschen fragt auf Englisch', () => {
    zeigeIn('en', mockMenu);
    fireEvent.click(screen.getByTitle('Delete menu'));
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Do you really want to delete “Testmenü”?');
  });
});

describe('MenuDetail - verknüpftes Event nur für Besitzer und Admins (Ladezustand)', () => {
  const menuMitEvent = {
    id: 'menu-event',
    name: 'Menü mit Event',
    authorId: 'besitzer',
    eventId: 'event-1',
    eventOwnerId: 'besitzer',
    sections: [{ name: 'Hauptgang', recipeIds: [] }, { name: 'Drinks', recipeIds: [], drinkIds: [] }],
  };

  const zeige = ({ nutzer, isSharedView = false, menu = menuMitEvent }) => render(
    <MenuDetail
      menu={menu}
      recipes={[]}
      onBack={() => {}}
      onEdit={() => {}}
      onDelete={() => {}}
      onSelectRecipe={() => {}}
      onToggleMenuFavorite={() => Promise.resolve()}
      currentUser={nutzer}
      allUsers={[]}
      isSharedView={isSharedView}
    />
  );

  it.each([
    ['ein angemeldetes Mitglied, dem das Event nicht gehört', { id: 'leser', role: 'read' }, false],
    ['ein Gast auf der Freigabe-Seite', null, true],
    ['ein Mitglied auf der Freigabe-Seite', { id: 'leser', role: 'edit' }, true],
  ])('abonniert das Event nicht für %s: kein Laden, keine Fehlermeldung, leerer Drinks-Abschnitt entfällt', (_name, nutzer, isSharedView) => {
    zeige({ nutzer, isSharedView });

    expect(mockSubscribeToEvent).not.toHaveBeenCalled();
    expect(screen.queryByText('Getränke werden geladen …')).toBeNull();
    expect(screen.queryByText('Verknüpftes Event konnte nicht geladen werden.')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Drinks' })).toBeNull();
  });

  it('abonniert das Event für Admins, die laut Regeln jedes Event lesen dürfen', () => {
    zeige({ nutzer: { id: 'chef', role: 'admin' } });
    expect(mockSubscribeToEvent).toHaveBeenCalledWith('besitzer', 'event-1', expect.any(Function), expect.objectContaining({ onPermissionDenied: expect.any(Function) }));
  });

  it('beendet das Laden, wenn die Regeln den Besitzer endgültig ablehnen, und meldet es ihm', () => {
    let ablehnen;
    mockSubscribeToEvent.mockImplementation((_owner, _id, _cb, { onPermissionDenied }) => {
      ablehnen = onPermissionDenied;
      return () => {};
    });
    zeige({ nutzer: { id: 'besitzer', role: 'edit' } });
    expect(screen.getByText('Getränke werden geladen …')).toBeInTheDocument();

    act(() => ablehnen(Object.assign(new Error('denied'), { code: 'permission-denied' })));

    expect(screen.queryByText('Getränke werden geladen …')).toBeNull();
    expect(screen.getByText('Verknüpftes Event konnte nicht geladen werden.')).toBeInTheDocument();
  });

  it('zeigt dem Besitzer auf der Freigabe-Seite keine Fehlermeldung zum Event; ohne Getränke entfällt der Abschnitt', () => {
    mockSubscribeToEvent.mockImplementation((_owner, _id, cb) => { cb(null); return () => {}; });
    zeige({ nutzer: { id: 'besitzer', role: 'edit' }, isSharedView: true });

    expect(mockSubscribeToEvent).toHaveBeenCalled();
    expect(screen.queryByText('Verknüpftes Event konnte nicht geladen werden.')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Drinks' })).toBeNull();
  });
});

describe('MenuDetail - Gäste des Menüs nur für Autor und Admins', () => {
  const menuMitGaesten = { ...mockMenu, authorId: 'besitzer', descriptionGuestIds: ['g1', 'g2'] };
  const zeige = (nutzer, isSharedView = false) => render(
    <MenuDetail
      menu={menuMitGaesten}
      recipes={[]}
      onBack={() => {}}
      onEdit={() => {}}
      onDelete={() => {}}
      onSelectRecipe={() => {}}
      onToggleMenuFavorite={() => Promise.resolve()}
      currentUser={nutzer}
      allUsers={[]}
      isSharedView={isSharedView}
    />
  );

  it.each([
    ['der Autor', { id: 'besitzer', role: 'edit' }],
    ['ein Admin', { id: 'chef', role: 'admin' }],
  ])('%s sieht ihre Vornamen', (_name, nutzer) => {
    mockSubscribeToGuestProfiles.mockImplementation((uid, zeigeGaeste) => {
      zeigeGaeste([{ id: 'g1', vorname: 'Erna' }, { id: 'g2', vorname: 'Karl' }]);
      return () => {};
    });
    zeige(nutzer);
    expect(mockSubscribeToGuestProfiles).toHaveBeenCalledWith('besitzer', expect.any(Function));
    expect(screen.getByText(/Erna und Karl/)).toBeInTheDocument();
  });

  it.each([
    ['ein anderes Mitglied', { id: 'leser', role: 'edit' }, false],
    ['ein Gast auf der Freigabe-Seite', null, true],
  ])('%s fragt sie gar nicht erst ab', (_name, nutzer, isSharedView) => {
    zeige(nutzer, isSharedView);
    expect(mockSubscribeToGuestProfiles).not.toHaveBeenCalled();
  });
});
