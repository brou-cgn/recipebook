import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import RecipeFilterSidebar from './RecipeFilterSidebar';
import { SpracheProvider } from '../contexts/SpracheContext';

const mockRecipes = [
  { id: '1', title: 'Sushi', kulinarik: ['Japanische Küche'], speisekategorie: ['Hauptgericht'] },
  { id: '2', title: 'Pad Thai', kulinarik: ['Thailändische Küche'], speisekategorie: ['Hauptgericht'] },
  { id: '3', title: 'Tiramisu', kulinarik: ['Italienische Küche'], speisekategorie: ['Dessert'] },
];

const mockCuisineTypes = ['Japanische Küche', 'Thailändische Küche', 'Italienische Küche', 'Unbenutzte Küche'];
const mockCuisineGroups = [
  { name: 'Asiatische Küche', children: ['Japanische Küche', 'Thailändische Küche'] },
];
const mockMealCategories = ['Hauptgericht', 'Dessert', 'Ungenutzte Kategorie'];
const mockAuthors = [{ id: 'a1', name: 'Johannes' }, { id: 'a2', name: 'Katrin' }];
const mockPrivateLists = [{ id: 'l1', name: 'Alltagsrezepte' }, { id: 'l2', name: 'Inspirationen' }];
const mockCurrentUser = { id: 'u1' };

function renderSidebar(props = {}) {
  return render(
    <RecipeFilterSidebar
      recipes={mockRecipes}
      currentUser={mockCurrentUser}
      cuisineTypes={mockCuisineTypes}
      cuisineGroups={mockCuisineGroups}
      mealCategories={mockMealCategories}
      availableAuthors={mockAuthors}
      privateLists={mockPrivateLists}
      {...props}
    />
  );
}

describe('RecipeFilterSidebar', () => {
  test('renders favorites and seasonal toggles', () => {
    renderSidebar();
    expect(screen.getByRole('button', { name: /Favoriten/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Saisonal/i })).toBeInTheDocument();
  });

  test('renders the Rezepte/Tutorials content toggles, both active by default', () => {
    renderSidebar();
    const recipesPill = screen.getByRole('button', { name: 'Rezepte' });
    const tutorialsPill = screen.getByRole('button', { name: 'Tutorials' });
    expect(recipesPill).toHaveClass('active');
    expect(tutorialsPill).toHaveClass('active');
  });

  test('calls onRecipesToggle/onTutorialsToggle with the inverted value', () => {
    const onRecipesToggle = jest.fn();
    const onTutorialsToggle = jest.fn();
    renderSidebar({ onRecipesToggle, onTutorialsToggle });

    fireEvent.click(screen.getByRole('button', { name: 'Rezepte' }));
    expect(onRecipesToggle).toHaveBeenCalledWith(false);

    fireEvent.click(screen.getByRole('button', { name: 'Tutorials' }));
    expect(onTutorialsToggle).toHaveBeenCalledWith(false);
  });

  test('marks a deactivated content pill as an active filter', () => {
    renderSidebar({ showTutorials: false });
    expect(screen.getByRole('button', { name: 'Tutorials' })).not.toHaveClass('active');
    expect(screen.getByRole('button', { name: /Filter zurücksetzen/i })).toBeInTheDocument();
  });

  test('only shows categories/cuisines with at least one matching recipe', () => {
    renderSidebar();
    expect(screen.getByText('Hauptgericht')).toBeInTheDocument();
    expect(screen.getByText('Dessert')).toBeInTheDocument();
    expect(screen.queryByText('Ungenutzte Kategorie')).not.toBeInTheDocument();
    expect(screen.queryByText('Unbenutzte Küche')).not.toBeInTheDocument();
  });

  test('shows cuisine group name alongside its children', () => {
    renderSidebar();
    expect(screen.getByText('Asiatische Küche')).toBeInTheDocument();
    expect(screen.getByText('Japanische Küche')).toBeInTheDocument();
  });

  test('renders author and private list pills', () => {
    renderSidebar();
    expect(screen.getByText('Johannes')).toBeInTheDocument();
    expect(screen.getByText('Katrin')).toBeInTheDocument();
    expect(screen.getByText('Alltagsrezepte')).toBeInTheDocument();
    expect(screen.getByText('Inspirationen')).toBeInTheDocument();
  });

  test('calls onFavoritesToggle when clicking the Favoriten pill', () => {
    const onFavoritesToggle = jest.fn();
    renderSidebar({ onFavoritesToggle });
    fireEvent.click(screen.getByRole('button', { name: /Favoriten/i }));
    expect(onFavoritesToggle).toHaveBeenCalledWith(true);
  });

  test('toggles a cuisine on and off via onCuisineFilterChange', () => {
    const onCuisineFilterChange = jest.fn();
    renderSidebar({ onCuisineFilterChange, selectedCuisines: [] });
    fireEvent.click(screen.getByText('Japanische Küche'));
    expect(onCuisineFilterChange).toHaveBeenCalledWith(['Japanische Küche']);
  });

  test('private list selection is single-select', () => {
    const onPrivateListFilterChange = jest.fn();
    renderSidebar({ onPrivateListFilterChange, selectedPrivateLists: ['l1'] });
    fireEvent.click(screen.getByText('Inspirationen'));
    expect(onPrivateListFilterChange).toHaveBeenCalledWith(['l2']);
  });

  test('hides private list section when showPrivateListFilters is false', () => {
    renderSidebar({ showPrivateListFilters: false });
    expect(screen.queryByText('Alltagsrezepte')).not.toBeInTheDocument();
  });

  test('shows reset button only when filters are active', () => {
    const { rerender } = renderSidebar();
    expect(screen.queryByRole('button', { name: /Filter zurücksetzen/i })).not.toBeInTheDocument();

    rerender(
      <RecipeFilterSidebar
        recipes={mockRecipes}
        currentUser={mockCurrentUser}
        cuisineTypes={mockCuisineTypes}
        cuisineGroups={mockCuisineGroups}
        mealCategories={mockMealCategories}
        availableAuthors={mockAuthors}
        privateLists={mockPrivateLists}
        showFavoritesOnly={true}
      />
    );
    expect(screen.getByRole('button', { name: /Filter zurücksetzen/i })).toBeInTheDocument();
  });

  test('die Suche ignoriert Umlaute und Akzente bei den Filter-Pills', () => {
    renderSidebar({ searchTerm: 'thailandisch' });
    expect(screen.getByRole('button', { name: 'Thailändische Küche' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Japanische Küche' })).not.toBeInTheDocument();
  });

  test('calls onSearchChange when typing in the search input', () => {
    const onSearchChange = jest.fn();
    renderSidebar({ onSearchChange });
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Sushi' } });
    expect(onSearchChange).toHaveBeenCalledWith('Sushi');
  });
});

describe('RecipeFilterSidebar top-5 category/cuisine cap', () => {
  const manyRecipes = [
    { id: '1', title: 'A', kulinarik: ['Küche 1'], speisekategorie: ['Kategorie 1'] },
    { id: '2', title: 'B', kulinarik: ['Küche 1'], speisekategorie: ['Kategorie 1'] },
    { id: '3', title: 'C', kulinarik: ['Küche 2'], speisekategorie: ['Kategorie 2'] },
    { id: '4', title: 'D', kulinarik: ['Küche 3'], speisekategorie: ['Kategorie 3'] },
    { id: '5', title: 'E', kulinarik: ['Küche 4'], speisekategorie: ['Kategorie 4'] },
    { id: '6', title: 'F', kulinarik: ['Küche 5'], speisekategorie: ['Kategorie 5'] },
    { id: '7', title: 'G', kulinarik: ['Küche 6'], speisekategorie: ['Kategorie 6'] },
  ];
  const manyCategories = ['Kategorie 1', 'Kategorie 2', 'Kategorie 3', 'Kategorie 4', 'Kategorie 5', 'Kategorie 6'];
  const manyCuisines = ['Küche 1', 'Küche 2', 'Küche 3', 'Küche 4', 'Küche 5', 'Küche 6'];

  function renderManySidebar(props = {}) {
    return render(
      <RecipeFilterSidebar
        recipes={manyRecipes}
        mealCategories={manyCategories}
        cuisineTypes={manyCuisines}
        {...props}
      />
    );
  }

  test('shows only the top 5 categories and cuisines by recipe count, most-used first', () => {
    renderManySidebar();
    expect(screen.getByText('Kategorie 1')).toBeInTheDocument();
    expect(screen.getByText('Kategorie 5')).toBeInTheDocument();
    expect(screen.queryByText('Kategorie 6')).not.toBeInTheDocument();
    expect(screen.getByText('Küche 1')).toBeInTheDocument();
    expect(screen.getByText('Küche 5')).toBeInTheDocument();
    expect(screen.queryByText('Küche 6')).not.toBeInTheDocument();
  });

  test('expands to show all categories via the "+" pill, then collapses again via "-"', () => {
    renderManySidebar();
    // Ein ausgeblendeter Eintrag: Einzahl (Mehrsprachigkeit PR 6d)
    fireEvent.click(screen.getByRole('button', { name: '1 weitere Kategorie anzeigen' }));
    expect(screen.getByText('Kategorie 6')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Weniger Kategorien anzeigen/i }));
    expect(screen.queryByText('Kategorie 6')).not.toBeInTheDocument();
  });

  test('expands to show all cuisines via the "+" pill, then collapses again via "-"', () => {
    renderManySidebar();
    fireEvent.click(screen.getByRole('button', { name: '1 weiteren Kulinariktyp anzeigen' }));
    expect(screen.getByText('Küche 6')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Weniger Kulinariktypen anzeigen/i }));
    expect(screen.queryByText('Küche 6')).not.toBeInTheDocument();
  });

  test('does not cap results while a search term is active', () => {
    renderManySidebar({ searchTerm: 'Kategorie' });
    expect(screen.getByText('Kategorie 6')).toBeInTheDocument();
  });
});

describe('RecipeFilterSidebar – übersetzte Listen (Mehrsprachigkeit PR 5)', () => {
  const uebersetzungen = {
    cuisineTypes: [{ wert: 'Italienische Küche', en: 'Italian cuisine', fr: 'Cuisine italienne' }],
    cuisineGroups: [{ wert: 'Asiatische Küche', en: 'Asian cuisine', fr: 'Cuisine asiatique' }],
    mealCategories: [{ wert: 'Hauptgericht', en: 'Main course', fr: 'Plat principal' }],
  };
  const zeige = (props = {}) => render(
    <SpracheProvider profilSprache="en" inhalteUebersetzen listenUebersetzungen={uebersetzungen} speicher={null}>
      <RecipeFilterSidebar
        recipes={mockRecipes}
        currentUser={mockCurrentUser}
        cuisineTypes={mockCuisineTypes}
        cuisineGroups={mockCuisineGroups}
        mealCategories={mockMealCategories}
        {...props}
      />
    </SpracheProvider>
  );

  test('zeigt Kategorien und Küchen übersetzt, gefiltert wird weiter mit dem deutschen Wert', () => {
    const onMealCategoryFilterChange = jest.fn();
    zeige({ onMealCategoryFilterChange });
    expect(screen.getByRole('button', { name: 'Main course' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Italian cuisine' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Asian cuisine' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hauptgericht' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Main course' }));
    expect(onMealCategoryFilterChange).toHaveBeenCalledWith(['Hauptgericht']);
  });

  test('die Suche findet Original und Übersetzung', () => {
    const { unmount } = zeige({ searchTerm: 'italian' });
    expect(screen.getByRole('button', { name: 'Italian cuisine' })).toBeInTheDocument();
    unmount();
    zeige({ searchTerm: 'italienisch' });
    expect(screen.getByRole('button', { name: 'Italian cuisine' })).toBeInTheDocument();
  });
});

describe('RecipeFilterSidebar in anderer Sprache (Mehrsprachigkeit PR 6d)', () => {
  const zeigeIn = (sprache) => render(
    <SpracheProvider profilSprache={sprache} speicher={null}>
      <RecipeFilterSidebar
        recipes={mockRecipes}
        currentUser={mockCurrentUser}
        cuisineTypes={mockCuisineTypes}
        cuisineGroups={mockCuisineGroups}
        mealCategories={mockMealCategories}
        availableAuthors={mockAuthors}
        privateLists={mockPrivateLists}
        showPrivateListFilters
      />
    </SpracheProvider>
  );

  test('Englisch: Überschriften, Schnellfilter und Suche', () => {
    zeigeIn('en');
    expect(screen.getByRole('navigation', { name: 'Recipe filters' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Categories' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Cuisine' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Authors' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Favourites/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Seasonal' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Search recipes…')).toBeInTheDocument();
  });

  test('Französisch: Autoren und Listen bleiben, wie sie heißen', () => {
    zeigeIn('fr');
    expect(screen.getByRole('heading', { name: 'Auteurs' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Johannes' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'De saison' })).toBeInTheDocument();
  });
});

describe('RecipeFilterSidebar: Systemliste „Für dich entdeckt“ (Mehrsprachigkeit PR 6p)', () => {
  test('Englisch: Name übersetzt, auch beim Durchsuchen der Listen', () => {
    render(
      <SpracheProvider profilSprache="en" speicher={null}>
        <RecipeFilterSidebar
          recipes={mockRecipes}
          currentUser={mockCurrentUser}
          cuisineTypes={mockCuisineTypes}
          cuisineGroups={mockCuisineGroups}
          mealCategories={mockMealCategories}
          availableAuthors={mockAuthors}
          privateLists={[...mockPrivateLists, { id: 'fde', name: 'Für dich entdeckt', systemKey: 'fuerDichEntdeckt' }]}
          showPrivateListFilters
          searchTerm="discovered"
        />
      </SpracheProvider>
    );
    expect(screen.getByRole('button', { name: 'Discovered for you' })).toBeInTheDocument();
    expect(screen.queryByText('Für dich entdeckt')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Alltagsrezepte' })).not.toBeInTheDocument();
  });
});

describe('RecipeFilterSidebar: übersetzte Namen eigener Listen (Mehrsprachigkeit PR 6u)', () => {
  const alltag = {
    id: 'l1',
    type: 'private',
    name: 'Alltagsrezepte',
    textUebersetzung: {
      quelle: { name: 'Alltagsrezepte', description: '' },
      en: { name: 'Everyday recipes', description: '' },
      fr: { name: 'Recettes du quotidien', description: '' },
      version: 1,
    },
  };
  const zeige = (searchTerm) => render(
    <SpracheProvider profilSprache="en" speicher={null} inhalteUebersetzen>
      <RecipeFilterSidebar
        recipes={mockRecipes}
        currentUser={mockCurrentUser}
        cuisineTypes={mockCuisineTypes}
        cuisineGroups={mockCuisineGroups}
        mealCategories={mockMealCategories}
        availableAuthors={mockAuthors}
        privateLists={[alltag, { id: 'l2', name: 'Inspirationen' }]}
        showPrivateListFilters
        searchTerm={searchTerm}
      />
    </SpracheProvider>
  );

  test('zeigt die Übersetzung; die Suche findet Übersetzung und Original', () => {
    const { unmount } = zeige('everyday');
    expect(screen.getByRole('button', { name: 'Everyday recipes' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Inspirationen' })).not.toBeInTheDocument();
    unmount();
    zeige('alltag');
    expect(screen.getByRole('button', { name: 'Everyday recipes' })).toBeInTheDocument();
  });
});
