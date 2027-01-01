import React from 'react';
import { render, screen, fireEvent, waitFor, act, within } from '@testing-library/react';
import { useSensor, TouchSensor } from '@dnd-kit/core';
import RecipeForm from './RecipeForm';
import { SpracheProvider } from '../contexts/SpracheContext';
import { rephraseRecipeSteps, applyRecipeVersionChanges } from '../utils/aiOcrService';
import { aktuellerHinweis, schliesseHinweis } from '../utils/hinweis';
import { ergaenzeListe } from '../utils/settingsFirestore';

afterEach(() => schliesseHinweis());

// Mock the utility modules
jest.mock('../utils/emojiUtils', () => ({
  removeEmojis: (text) => text,
  containsEmojis: () => false,
}));

jest.mock('../utils/imageUtils', () => ({
  fileToBase64: jest.fn(),
  isBase64Image: jest.fn(() => false),
  analyzeImageBrightness: jest.fn(() => Promise.resolve({ isBright: false })),
  generateThumbnailBlob: jest.fn(() => Promise.resolve(null)),
}));

// Das Modul wird per import() nachgeladen und dabei kopiert: jest.spyOn sieht der
// Code dann nicht. Tests ändern Icons deshalb über diese Variable.
let mockButtonIconOverrides = {};

jest.mock('../utils/customLists', () => ({
  getCustomLists: () => Promise.resolve({
    cuisineTypes: ['Italian', 'Thai', 'Chinese'],
    mealCategories: ['Appetizer', 'Main Course', 'Dessert'],
    units: [],
    portionUnits: [
      { id: 'portion', singular: 'Portion', plural: 'Portionen' }
    ]
  }),
  getButtonIcons: () => Promise.resolve({
    cookingMode: '👨‍🍳',
    importRecipe: '📥',
    scanImage: '📷',
    webImport: '🌐',
    saveRecipe: '💾',
    closeButtonDefaultImg: '✕',
    addImage: '🖼',
    addIngredient: '🥕',
    addStep: '📝',
    swipeDelete: '🗑',
    ...mockButtonIconOverrides,
  }),
  DEFAULT_BUTTON_ICONS: {
    cookingMode: '👨‍🍳',
    importRecipe: '📥',
    scanImage: '📷',
    webImport: '🌐',
    saveRecipe: '💾',
    closeButton: '✕',
    closeButtonAlt: '✕',
    menuCloseButton: '✕',
    filterButton: '⚙',
    filterButtonActive: '🔽',
    copyLink: '📋',
    nutritionEmpty: '➕',
    nutritionFilled: '🥦',
    ratingHeartEmpty: '🤍',
    ratingHeartEmptyModal: '♡',
    ratingHeartFilled: '♥',
    shoppingList: '🛒',
    bringButton: '🛍️',
    timerStart: '⏱',
    timerStop: '⏹',
    cookDate: '📅',
    addRecipe: '➕',
    addPrivateRecipe: '🔒',
    addImage: '🖼',
    addIngredient: '🥕',
    addStep: '📝',
    swipeRight: '👍',
    swipeLeft: '👎',
    swipeUp: '⭐',
    swipeDelete: '🗑',
    menuFavoritesButton: '★'
  },
  getEffectiveIcon: (icons, key) => icons[key] ?? '',
  getDarkModePreference: () => false,
}));

jest.mock('../utils/settingsFirestore', () => ({
  ...jest.requireActual('../utils/settingsFirestore'),
  ergaenzeListe: jest.fn(),
}));

jest.mock('../utils/userManagement', () => ({
  isCurrentUserAdmin: jest.fn(() => false),
  getUserAiOcrScanCount: jest.fn(() => Promise.resolve(0)),
  ROLES: {
    ADMIN: 'admin',
    EDIT: 'edit',
    COMMENT: 'comment',
    READ: 'read',
    GUEST: 'guest'
  }
}));

jest.mock('../utils/categoryImages', () => ({
  // Das Formular fragt kein Kategoriebild mehr ab (Tech-Check P34, PR 2b); der Mock belegt das
  // Für ladeKategorieBilder (rezeptBilder.js), falls ein Test den Stand „nicht geladen“ prüft
  getCategoryImages: jest.fn(() => Promise.resolve([])),
}));

jest.mock('../utils/storageUtils', () => ({
  uploadRecipeImage: jest.fn(),
  deleteRecipeImage: jest.fn(),
  uploadRecipeThumbnail: jest.fn(),
}));

jest.mock('../utils/recipeLinks', () => ({
  encodeRecipeLink: jest.fn((id, title) => `#${id}-${title}`),
  decodeRecipeLink: jest.fn((text) => null), // Returns null for non-recipe-link text
  containsHashForTypeahead: jest.fn(() => false),
}));

jest.mock('../utils/cuisineProposalsFirestore', () => ({
  addCuisineProposal: jest.fn(() => Promise.resolve('proposal-id-1')),
}));

jest.mock('../utils/aiOcrService', () => ({
  rephraseRecipeSteps: jest.fn(),
  applyRecipeVersionChanges: jest.fn(),
}));

jest.mock('firebase/auth', () => ({ onAuthStateChanged: () => () => {} }));

jest.mock('../contexts/NutritionReferenceContext', () => ({
  useNutritionReference: () => ({ rows: [], loading: false }),
}));

// Mock @dnd-kit modules
jest.mock('@dnd-kit/core', () => ({
  DndContext: ({ children }) => <div>{children}</div>,
  closestCenter: jest.fn(),
  PointerSensor: jest.fn(),
  TouchSensor: jest.fn(),
  KeyboardSensor: jest.fn(),
  useSensor: jest.fn(),
  useSensors: jest.fn(() => []),
}));

jest.mock('@dnd-kit/sortable', () => ({
  SortableContext: ({ children }) => <div>{children}</div>,
  arrayMove: jest.fn((array, oldIndex, newIndex) => {
    const newArray = [...array];
    const [item] = newArray.splice(oldIndex, 1);
    newArray.splice(newIndex, 0, item);
    return newArray;
  }),
  sortableKeyboardCoordinates: jest.fn(),
  verticalListSortingStrategy: jest.fn(),
  useSortable: () => ({
    attributes: {},
    listeners: {},
    setNodeRef: jest.fn(),
    transform: null,
    transition: null,
    isDragging: false,
  }),
}));

jest.mock('@dnd-kit/utilities', () => ({
  CSS: {
    Transform: {
      toString: () => '',
    },
  },
}));

describe('RecipeForm - Author Field', () => {
  const mockOnSave = jest.fn();
  const mockOnCancel = jest.fn();
  const allUsers = [
    { id: 'admin-1', vorname: 'Admin', nachname: 'User', email: 'admin@example.com', role: 'admin' },
    { id: 'user-1', vorname: 'Regular', nachname: 'User', email: 'user@example.com', role: 'edit' },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('renders same icon button content for adding ingredients and steps', () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    expect(screen.getByRole('button', { name: 'Zutat hinzufügen' })).toHaveTextContent('🥕');
    expect(screen.getByRole('button', { name: 'Schritt hinzufügen' })).toHaveTextContent('🥕');
  });

  test('shows author dropdown for admin user', () => {
    const adminUser = {
      id: 'admin-1',
      vorname: 'Admin',
      nachname: 'User',
      email: 'admin@example.com',
      role: 'admin',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={adminUser}
        allUsers={allUsers}
      />
    );

    // Check that author field is a select (dropdown)
    const authorField = screen.getByLabelText('Autor');
    expect(authorField.tagName).toBe('SELECT');

    expect(screen.getByText('Admin User (admin@example.com)')).toBeInTheDocument();
    expect(screen.getByText('Regular User (user@example.com)')).toBeInTheDocument();
  });

  test('does not show author field for non-admin user', () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    // Author field should not be visible for non-admin users
    expect(screen.queryByLabelText('Autor')).not.toBeInTheDocument();
  });

  test('sets current user as author for new recipe', async () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    // Fill in required fields
    fireEvent.change(screen.getByLabelText('Rezepttitel *'), {
      target: { value: 'Test Recipe' },
    });

    fireEvent.change(screen.getByPlaceholderText('Zutat 1'), { target: { value: 'Test Zutat' } });
    fireEvent.change(screen.getByPlaceholderText('Schritt 1'), { target: { value: 'Test Schritt' } });

    // Select a required category
    const speisekategorieSelect = screen.getByLabelText('Speisekategorie (Mehrfachauswahl möglich)');
    await waitFor(() => expect(speisekategorieSelect.options.length).toBeGreaterThan(0));
    speisekategorieSelect.options[0].selected = true;
    fireEvent.change(speisekategorieSelect);

    // Submit form
    fireEvent.submit(document.querySelector('.recipe-form'));

    // Check that onSave was called with authorId set to current user
    await waitFor(() => expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Test Recipe',
        authorId: 'user-1',
      })
    ));
  });

  test('admin can change author when creating recipe', async () => {
    const adminUser = {
      id: 'admin-1',
      vorname: 'Admin',
      nachname: 'User',
      email: 'admin@example.com',
      role: 'admin',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={adminUser}
        allUsers={allUsers}
      />
    );

    // Fill in required fields
    fireEvent.change(screen.getByLabelText('Rezepttitel *'), {
      target: { value: 'Test Recipe' },
    });

    fireEvent.change(screen.getByPlaceholderText('Zutat 1'), { target: { value: 'Test Zutat' } });
    fireEvent.change(screen.getByPlaceholderText('Schritt 1'), { target: { value: 'Test Schritt' } });

    // Change author
    const authorField = screen.getByLabelText('Autor');
    fireEvent.change(authorField, { target: { value: 'user-1' } });

    // Select a required category
    const speisekategorieSelect = screen.getByLabelText('Speisekategorie (Mehrfachauswahl möglich)');
    await waitFor(() => expect(speisekategorieSelect.options.length).toBeGreaterThan(0));
    speisekategorieSelect.options[0].selected = true;
    fireEvent.change(speisekategorieSelect);

    // Submit form
    fireEvent.submit(document.querySelector('.recipe-form'));

    // Check that onSave was called with the selected authorId
    await waitFor(() => expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Test Recipe',
        authorId: 'user-1',
      })
    ));
  });

  test('preserves authorId when editing existing recipe', async () => {
    const adminUser = {
      id: 'admin-1',
      vorname: 'Admin',
      nachname: 'User',
      email: 'admin@example.com',
      role: 'admin',
    };

    const existingRecipe = {
      id: 'recipe-1',
      title: 'Existing Recipe',
      authorId: 'user-1',
      portionen: 4,
      kulinarik: [],
      schwierigkeit: 3,
      kochdauer: 30,
      speisekategorie: ['Main Course'],
      ingredients: ['Ingredient 1'],
      steps: ['Step 1'],
      image: '',
    };

    render(
      <RecipeForm
        recipe={existingRecipe}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={adminUser}
        allUsers={allUsers}
      />
    );

    // Submit form without changing anything
    fireEvent.submit(document.querySelector('.recipe-form'));

    // Check that onSave was called with the original authorId
    await waitFor(() => expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'recipe-1',
        title: 'Existing Recipe',
        authorId: 'user-1',
      })
    ));
  });

  test('admin can change author when editing existing recipe', async () => {
    const adminUser = {
      id: 'admin-1',
      vorname: 'Admin',
      nachname: 'User',
      email: 'admin@example.com',
      role: 'admin',
    };

    const existingRecipe = {
      id: 'recipe-1',
      title: 'Existing Recipe',
      authorId: 'user-1',
      portionen: 4,
      kulinarik: [],
      schwierigkeit: 3,
      kochdauer: 30,
      speisekategorie: ['Main Course'],
      ingredients: ['Ingredient 1'],
      steps: ['Step 1'],
      image: '',
    };

    render(
      <RecipeForm
        recipe={existingRecipe}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={adminUser}
        allUsers={allUsers}
      />
    );

    // Change author
    const authorField = screen.getByLabelText('Autor');
    fireEvent.change(authorField, { target: { value: 'admin-1' } });

    // Submit form
    fireEvent.submit(document.querySelector('.recipe-form'));

    // Check that onSave was called with the new authorId
    await waitFor(() => expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'recipe-1',
        authorId: 'admin-1',
      })
    ));
  });
});

describe('RecipeForm - Difficulty Field', () => {
  const mockOnSave = jest.fn();
  const mockOnCancel = jest.fn();
  const currentUser = {
    id: 'user-1',
    vorname: 'Regular',
    nachname: 'User',
    email: 'user@example.com',
    role: 'edit',
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('difficulty field has no pre-selection when adding a new recipe', () => {
    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={currentUser}
      />
    );

    const stars = document.querySelectorAll('.difficulty-slider .star');
    expect(stars.length).toBe(5);
    stars.forEach((star) => {
      expect(star).toHaveClass('empty');
      expect(star).not.toHaveClass('filled');
    });
  });
});

describe('RecipeForm - Kochdauer', () => {
  const currentUser = { id: 'user-1', vorname: 'Regular', nachname: 'User', email: 'user@example.com', role: 'edit' };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('Feld heißt „Kochdauer (Minuten)“, erklärt sich und hat keinen Platzhalter 30', () => {
    render(<RecipeForm recipe={null} onSave={jest.fn()} onCancel={jest.fn()} currentUser={currentUser} />);

    const feld = screen.getByLabelText('Kochdauer (Minuten)');
    expect(feld).toHaveValue(null);
    expect(feld).not.toHaveAttribute('placeholder');
    expect(feld).toHaveAccessibleDescription('Vorbereitung und Garen, ohne Ruhezeit');
  });

  test('Rezept ohne Kochdauer: Feld bleibt leer', () => {
    const rezept = { id: 'r1', title: 'Salat', ingredients: ['1 Gurke'], steps: ['Schneiden.'], speisekategorie: [] };
    render(<RecipeForm recipe={rezept} onSave={jest.fn()} onCancel={jest.fn()} currentUser={currentUser} />);

    expect(screen.getByLabelText('Kochdauer (Minuten)')).toHaveValue(null);
  });

  test('Rezept mit Kochdauer: Wert steht im Feld', () => {
    const rezept = { id: 'r1', title: 'Salat', ingredients: ['1 Gurke'], steps: ['Schneiden.'], kochdauer: 37 };
    render(<RecipeForm recipe={rezept} onSave={jest.fn()} onCancel={jest.fn()} currentUser={currentUser} />);

    expect(screen.getByLabelText('Kochdauer (Minuten)')).toHaveValue(37);
  });

  test('neues Rezept ohne Kochdauer wird ohne Wert gespeichert (kein Ersatzwert)', async () => {
    const onSave = jest.fn(() => Promise.resolve());
    render(<RecipeForm recipe={null} onSave={onSave} onCancel={jest.fn()} currentUser={currentUser} />);

    fireEvent.change(screen.getByLabelText('Rezepttitel *'), { target: { value: 'Gurkensalat' } });
    fireEvent.change(screen.getByPlaceholderText('Zutat 1'), { target: { value: '1 Gurke' } });
    fireEvent.change(screen.getByPlaceholderText('Schritt 1'), { target: { value: 'Schneiden.' } });
    const kategorie = screen.getByLabelText('Speisekategorie (Mehrfachauswahl möglich)');
    await waitFor(() => expect(kategorie.options.length).toBeGreaterThan(0));
    kategorie.options[0].selected = true;
    fireEvent.change(kategorie);
    fireEvent.submit(document.querySelector('.recipe-form'));

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0][0].kochdauer).toBeUndefined();
  });

  test.each([
    ['en', 'Cooking time (minutes)', 'Prep and cooking, without resting time'],
    ['fr', 'Durée (minutes)', 'Préparation et cuisson, sans temps de repos'],
  ])('%s: Beschriftung und Hinweis übersetzt', (sprache, beschriftung, hinweis) => {
    render(
      <SpracheProvider profilSprache={sprache} speicher={null}>
        <RecipeForm recipe={null} onSave={jest.fn()} onCancel={jest.fn()} currentUser={currentUser} />
      </SpracheProvider>
    );
    expect(screen.getByLabelText(beschriftung)).toHaveAccessibleDescription(hinweis);
  });
});

describe('RecipeForm - Notizen (Tech-Check P39)', () => {
  const currentUser = { id: 'user-1', vorname: 'Regular', nachname: 'User', email: 'user@example.com', role: 'edit' };
  const rezept = (extra = {}) => ({
    id: 'r1', title: 'Kinderpunsch', authorId: 'user-1', portionen: 4, kulinarik: [], schwierigkeit: 2,
    speisekategorie: ['Main Course'], ingredients: ['1 l Apfelsaft'], steps: ['Erwärmen.'], image: '', ...extra,
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('Feld „Notizen“ mit Hinweis, dass es nur im Formular steht', () => {
    render(<RecipeForm recipe={null} onSave={jest.fn()} onCancel={jest.fn()} currentUser={currentUser} />);

    const feld = screen.getByLabelText('Notizen');
    expect(feld.tagName).toBe('TEXTAREA');
    expect(feld).toHaveValue('');
    expect(feld).toHaveAccessibleDescription('Nur hier im Formular sichtbar, nicht in der Rezeptansicht.');
  });

  test('gespeicherte Notizen stehen im Feld, auch mehrzeilig', () => {
    render(<RecipeForm recipe={rezept({ notizen: 'Für kleine Kinder halb dosieren.\nHeiß servieren.' })}
      onSave={jest.fn()} onCancel={jest.fn()} currentUser={currentUser} />);

    expect(screen.getByLabelText('Notizen')).toHaveValue('Für kleine Kinder halb dosieren.\nHeiß servieren.');
  });

  test('geänderte Notizen werden getrimmt gespeichert', async () => {
    const onSave = jest.fn(() => Promise.resolve());
    render(<RecipeForm recipe={rezept()} onSave={onSave} onCancel={jest.fn()} currentUser={currentUser} />);

    fireEvent.change(screen.getByLabelText('Notizen'), { target: { value: '  Mit Zimtstange.  ' } });
    fireEvent.submit(document.querySelector('.recipe-form'));

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0][0].notizen).toBe('Mit Zimtstange.');
  });

  test('geleerte Notizen kommen als undefined an (App löscht das Feld)', async () => {
    const onSave = jest.fn(() => Promise.resolve());
    render(<RecipeForm recipe={rezept({ notizen: 'Alt' })} onSave={onSave} onCancel={jest.fn()} currentUser={currentUser} />);

    fireEvent.change(screen.getByLabelText('Notizen'), { target: { value: '   ' } });
    fireEvent.submit(document.querySelector('.recipe-form'));

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0][0].notizen).toBeUndefined();
  });

  test('eigene Version übernimmt die Notizen', async () => {
    const onSave = jest.fn(() => Promise.resolve());
    render(<RecipeForm recipe={rezept({ notizen: 'Variante mit Orangensaft.' })} isCreatingVersion
      onSave={onSave} onCancel={jest.fn()} currentUser={currentUser} />);

    fireEvent.submit(document.querySelector('.recipe-form'));
    // Am eigenen Rezept fragt das Formular erst, ob Version oder neues Rezept
    fireEvent.click(await screen.findByRole('button', { name: 'Neue Version' }));

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0][0].notizen).toBe('Variante mit Orangensaft.');
  });

  test.each([
    ['en', 'Notes', 'Only visible here in the form, not in the recipe view.'],
    ['fr', 'Notes', 'Visible uniquement ici dans le formulaire, pas dans la fiche recette.'],
  ])('%s: Beschriftung und Hinweis übersetzt', (sprache, beschriftung, hinweis) => {
    render(
      <SpracheProvider profilSprache={sprache} speicher={null}>
        <RecipeForm recipe={null} onSave={jest.fn()} onCancel={jest.fn()} currentUser={currentUser} />
      </SpracheProvider>
    );
    expect(screen.getByLabelText(beschriftung)).toHaveAccessibleDescription(hinweis);
  });
});

describe('RecipeForm - Multi-Select Fields', () => {
  const mockOnSave = jest.fn();
  const mockOnCancel = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('Kulinarik field is a search input for pill-based selection', () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    const kulinarikSearch = screen.getByLabelText('Kulinarik und Speisekategorien suchen');
    expect(kulinarikSearch.tagName).toBe('INPUT');
    expect(kulinarikSearch).toHaveAttribute('type', 'text');
    expect(screen.getByText('Kulinarik (Mehrfachauswahl möglich)')).toBeInTheDocument();

    const speisekategorieLabel = screen.getByText('Speisekategorie (Mehrfachauswahl möglich)');
    const kulinarikHeading = screen.getByText('Kulinarik (Mehrfachauswahl möglich)');
    // Reihenfolge: Speisekategorie, Kulinarik-Überschrift, dann das gemeinsame Suchfeld.
    expect(speisekategorieLabel.compareDocumentPosition(kulinarikHeading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(kulinarikHeading.compareDocumentPosition(kulinarikSearch) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test('Speisekategorie field is a multi-select dropdown', () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    const speisekategorieField = screen.getByLabelText('Speisekategorie (Mehrfachauswahl möglich)');
    expect(speisekategorieField.tagName).toBe('SELECT');
    expect(speisekategorieField).toHaveAttribute('multiple');
  });

  test('does not render selected Speisekategorie banner in edit view', async () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    const speisekategorieField = screen.getByLabelText('Speisekategorie (Mehrfachauswahl möglich)');
    await waitFor(() => expect(speisekategorieField.options.length).toBeGreaterThan(0));

    speisekategorieField.options[0].selected = true;
    fireEvent.change(speisekategorieField);

    expect(screen.queryByText(/Ausgewählt:/i)).not.toBeInTheDocument();
  });

  test('uses one shared search input for cuisine and meal category pills', async () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    const combinedSearch = screen.getByLabelText('Kulinarik und Speisekategorien suchen');
    expect(combinedSearch.tagName).toBe('INPUT');
    expect(combinedSearch).toHaveAttribute('type', 'text');
    expect(screen.queryByLabelText('Speisekategorien suchen')).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Italian' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Appetizer' })).toBeInTheDocument();
    });

    fireEvent.change(combinedSearch, { target: { value: 'App' } });
    expect(screen.getByRole('button', { name: 'Appetizer' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Italian' })).not.toBeInTheDocument();

    fireEvent.change(combinedSearch, { target: { value: 'zzzz' } });
    expect(screen.queryByRole('button', { name: 'Appetizer' })).not.toBeInTheDocument();
  });

  test('can select multiple cuisines in Kulinarik field', async () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    // Wait for cuisine pills to appear
    await waitFor(() => expect(screen.getByRole('button', { name: 'Italian' })).toBeInTheDocument());

    // Click the Italian and Thai pills to select them
    fireEvent.click(screen.getByRole('button', { name: 'Italian' }));
    fireEvent.click(screen.getByRole('button', { name: 'Thai' }));

    // Fill in required title and other required fields
    fireEvent.change(screen.getByLabelText('Rezepttitel *'), {
      target: { value: 'Test Recipe' },
    });

    fireEvent.change(screen.getByPlaceholderText('Zutat 1'), { target: { value: 'Test Zutat' } });
    fireEvent.change(screen.getByPlaceholderText('Schritt 1'), { target: { value: 'Test Schritt' } });

    // Select a required category
    const speisekategorieSelect = screen.getByLabelText('Speisekategorie (Mehrfachauswahl möglich)');
    speisekategorieSelect.options[0].selected = true;
    fireEvent.change(speisekategorieSelect);

    // Submit form
    fireEvent.submit(document.querySelector('.recipe-form'));

    // Check that onSave was called with multiple cuisines
    await waitFor(() => expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        kulinarik: expect.arrayContaining(['Italian', 'Thai']),
      })
    ));
  });

  test('can select multiple categories in Speisekategorie field', async () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    const speisekategorieField = screen.getByLabelText('Speisekategorie (Mehrfachauswahl möglich)');

    // Wait for options to load
    await waitFor(() => expect(speisekategorieField.options.length).toBeGreaterThan(0));
    
    // Get the options
    const appetizerOption = screen.getByRole('option', { name: 'Appetizer' });
    const mainCourseOption = screen.getByRole('option', { name: 'Main Course' });
    
    // Select multiple options by setting selected property
    appetizerOption.selected = true;
    mainCourseOption.selected = true;
    
    // Trigger change event
    fireEvent.change(speisekategorieField);

    // Fill in required title and other required fields
    fireEvent.change(screen.getByLabelText('Rezepttitel *'), {
      target: { value: 'Test Recipe' },
    });

    fireEvent.change(screen.getByPlaceholderText('Zutat 1'), { target: { value: 'Test Zutat' } });
    fireEvent.change(screen.getByPlaceholderText('Schritt 1'), { target: { value: 'Test Schritt' } });

    // Submit form
    fireEvent.submit(document.querySelector('.recipe-form'));

    // Check that onSave was called with multiple categories
    await waitFor(() => expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        speisekategorie: expect.arrayContaining(['Appetizer', 'Main Course']),
      })
    ));
  });

  test('can select multiple categories with Speisekategorie pills', async () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    await waitFor(() => expect(screen.getByRole('button', { name: 'Appetizer' })).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: 'Appetizer' }));
    fireEvent.click(screen.getByRole('button', { name: 'Main Course' }));

    fireEvent.change(screen.getByLabelText('Rezepttitel *'), {
      target: { value: 'Test Recipe' },
    });
    fireEvent.change(screen.getByPlaceholderText('Zutat 1'), { target: { value: 'Test Zutat' } });
    fireEvent.change(screen.getByPlaceholderText('Schritt 1'), { target: { value: 'Test Schritt' } });

    fireEvent.submit(document.querySelector('.recipe-form'));

    await waitFor(() => expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        speisekategorie: expect.arrayContaining(['Appetizer', 'Main Course']),
      })
    ));
  });

  test('loads existing recipe with array kulinarik correctly', async () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    const existingRecipe = {
      id: 'recipe-1',
      title: 'Existing Recipe',
      authorId: 'user-1',
      portionen: 4,
      kulinarik: ['Italian', 'Chinese'],
      schwierigkeit: 3,
      kochdauer: 30,
      speisekategorie: ['Main Course'],
      ingredients: ['Ingredient 1'],
      steps: ['Step 1'],
      image: '',
    };

    render(
      <RecipeForm
        recipe={existingRecipe}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    // Wait for cuisine pills to appear and verify selected pills are shown active
    await waitFor(() => {
      const italianPill = screen.getByRole('button', { name: 'Italian' });
      expect(italianPill).toHaveAttribute('aria-pressed', 'true');
    });

    // Submit form and verify kulinarik values are preserved
    fireEvent.submit(document.querySelector('.recipe-form'));
    await waitFor(() => expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        kulinarik: expect.arrayContaining(['Italian', 'Chinese']),
      })
    ));
  });

  test('converts old string format speisekategorie to array', async () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    const existingRecipe = {
      id: 'recipe-1',
      title: 'Existing Recipe',
      authorId: 'user-1',
      portionen: 4,
      kulinarik: ['Italian'],
      schwierigkeit: 3,
      kochdauer: 30,
      speisekategorie: 'Dessert', // Old string format
      ingredients: ['Ingredient 1'],
      steps: ['Step 1'],
      image: '',
    };

    render(
      <RecipeForm
        recipe={existingRecipe}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    // Submit form
    fireEvent.submit(document.querySelector('.recipe-form'));

    // Check that speisekategorie was converted to array
    await waitFor(() => expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        speisekategorie: ['Dessert'],
      })
    ));
  });

  test('prevents saving when no Speisekategorie is selected', async () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    // Wait for customLists to load
    await waitFor(() => {
      expect(screen.getByLabelText('Speisekategorie (Mehrfachauswahl möglich)')).toBeInTheDocument();
    });

    // Fill in required title but leave speisekategorie empty
    fireEvent.change(screen.getByLabelText('Rezepttitel *'), {
      target: { value: 'Test Recipe' },
    });

    // Submit form without selecting a category
    fireEvent.submit(document.querySelector('.recipe-form'));

    expect(screen.getByRole('alert')).toHaveTextContent('Bitte wähle mindestens eine Speisekategorie aus');
    expect(screen.getByLabelText('Speisekategorie (Mehrfachauswahl möglich)')).toHaveAttribute('aria-invalid', 'true');
    expect(mockOnSave).not.toHaveBeenCalled();

    // The message disappears once a category is picked
    const select = screen.getByLabelText('Speisekategorie (Mehrfachauswahl möglich)');
    await waitFor(() => expect(select.options.length).toBeGreaterThan(0));
    select.options[0].selected = true;
    fireEvent.change(select);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  // Statt alert() (Tech-Check M15): je Versuch die Meldung am ersten Feld, dem etwas fehlt, von oben nach unten
  test('meldet Titel, Zutat und Schritt am Feld, eins nach dem anderen', async () => {
    render(<RecipeForm recipe={null} onSave={mockOnSave} onCancel={mockOnCancel} currentUser={{ id: 'user-1', role: 'edit' }} />);
    const select = await screen.findByLabelText('Speisekategorie (Mehrfachauswahl möglich)');
    await waitFor(() => expect(select.options.length).toBeGreaterThan(0));
    const titel = screen.getByLabelText('Rezepttitel *');
    const speichern = () => fireEvent.submit(document.querySelector('.recipe-form'));
    const abschnitt = (name) => screen.getByRole('heading', { level: 3, name }).closest('.form-section');

    fireEvent.change(titel, { target: { value: '   ' } });
    speichern();
    expect(screen.getByRole('alert')).toHaveTextContent('Bitte gib einen Rezepttitel ein.');
    expect(titel).toHaveAccessibleDescription('Bitte gib einen Rezepttitel ein.');

    fireEvent.change(titel, { target: { value: 'Suppe' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    select.options[0].selected = true;
    fireEvent.change(select);
    speichern();
    expect(within(abschnitt('Zutaten')).getByRole('alert')).toHaveTextContent('Bitte gib mindestens eine Zutat ein.');

    fireEvent.change(screen.getByPlaceholderText('Zutat 1'), { target: { value: '1 Zwiebel' } });
    speichern();
    expect(within(abschnitt('Zubereitungsschritte')).getByRole('alert'))
      .toHaveTextContent('Bitte gib mindestens einen Zubereitungsschritt ein.');
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(mockOnSave).not.toHaveBeenCalled();
  });

  test('new cuisine pill appears for search text with no exact match and activates type immediately', async () => {
    const { addCuisineProposal } = require('../utils/cuisineProposalsFirestore');
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    // Wait for cuisine pills to load
    await waitFor(() => expect(screen.getByRole('button', { name: 'Italian' })).toBeInTheDocument());

    // Type a cuisine name that does not exist yet
    const kulinarikSearch = screen.getByLabelText('Kulinarik und Speisekategorien suchen');
    fireEvent.change(kulinarikSearch, { target: { value: 'Peruanisch' } });

    // The new pill (dashed border) should appear showing the typed text
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Peruanisch' })).toBeInTheDocument();
    });

    // Click the new cuisine pill
    fireEvent.click(screen.getByRole('button', { name: 'Peruanisch' }));

    // The input should be cleared immediately after clicking
    await waitFor(() => {
      expect(kulinarikSearch.value).toBe('');
    });

    // The new type should now be active in the pill list
    await waitFor(() => {
      const pill = screen.getByRole('button', { name: 'Peruanisch' });
      expect(pill).toHaveAttribute('aria-pressed', 'true');
    });

    // The type should have been saved to the main cuisineTypes list
    await waitFor(() => expect(ergaenzeListe).toHaveBeenCalledWith('cuisineTypes', 'Peruanisch'));

    // The proposal should also have been submitted for Küchenbetrieb visibility
    expect(addCuisineProposal).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Peruanisch', source: 'recipe_form' })
    );
  });

  test('import review offers unknown cuisines as "Neu: …?" pills that create the type on click', async () => {
    const { addCuisineProposal } = require('../utils/cuisineProposalsFirestore');
    addCuisineProposal.mockClear();

    const tempRecipe = {
      id: 'temp-1',
      title: 'Moussaka',
      isTemp: true,
      ingredients: ['1 Aubergine'],
      steps: ['Schichten.'],
      kulinarik: [],
      kulinarikVorschlag: ['Griechische Küche', 'Thai'],
    };

    render(
      <RecipeForm
        recipe={tempRecipe}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={{ id: 'user-1', vorname: 'R', nachname: 'U', email: 'u@example.com', role: 'edit' }}
      />
    );

    await waitFor(() => expect(screen.getByRole('button', { name: 'Italian' })).toBeInTheDocument());

    // Nothing is created up front - only offered
    expect(ergaenzeListe).not.toHaveBeenCalled();
    const suggestion = screen.getByRole('button', { name: 'Neu: Griechische Küche?' });
    // A suggestion that already exists in the list is not offered again
    expect(screen.queryByRole('button', { name: 'Neu: Thai?' })).not.toBeInTheDocument();

    fireEvent.click(suggestion);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Griechische Küche' })).toHaveAttribute('aria-pressed', 'true');
    });
    expect(screen.queryByRole('button', { name: 'Neu: Griechische Küche?' })).not.toBeInTheDocument();
    await waitFor(() => expect(ergaenzeListe).toHaveBeenCalledWith('cuisineTypes', 'Griechische Küche'));
    expect(addCuisineProposal).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Griechische Küche', source: 'recipe_form' })
    );
  });

  test('new cuisine pill activates type even when addCuisineProposal fails', async () => {
    erwarteMeldung('Error adding new cuisine type: Error: Firestore unavailable');
    const { addCuisineProposal } = require('../utils/cuisineProposalsFirestore');
    addCuisineProposal.mockRejectedValueOnce(new Error('Firestore unavailable'));

    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    // Wait for cuisine pills to load
    await waitFor(() => expect(screen.getByRole('button', { name: 'Italian' })).toBeInTheDocument());

    // Type a new cuisine name
    const kulinarikSearch = screen.getByLabelText('Kulinarik und Speisekategorien suchen');
    fireEvent.change(kulinarikSearch, { target: { value: 'Mexikanisch' } });

    // Click the new cuisine pill
    await waitFor(() => expect(screen.getByRole('button', { name: 'Mexikanisch' })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Mexikanisch' }));

    // Type is immediately added to kulinarik even though the proposal save fails
    await waitFor(() => {
      const pill = screen.getByRole('button', { name: 'Mexikanisch' });
      expect(pill).toHaveAttribute('aria-pressed', 'true');
    });
  });

  test('does not add an already existing cuisine type to the list', async () => {

    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    // Wait for cuisine pills to load
    await waitFor(() => expect(screen.getByRole('button', { name: 'Italian' })).toBeInTheDocument());

    // Click the existing "Italian" pill directly (handleCuisinePillToggle)
    fireEvent.click(screen.getByRole('button', { name: 'Italian' }));

    // The Italian pill should now be active (selected)
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Italian' })).toHaveAttribute('aria-pressed', 'true');
    });

    expect(ergaenzeListe).not.toHaveBeenCalled();
  });

  test('cuisine types that are also cuisine group names are shown as selectable pills', async () => {
    const customListsMock = require('../utils/customLists');
    // Override mock to include a cuisine type that is also a group name
    const spy = jest.spyOn(customListsMock, 'getCustomLists').mockResolvedValueOnce({
      cuisineTypes: ['Italian', 'Thai', 'Chinese', 'Asian'],
      cuisineGroups: [{ name: 'Asian', children: ['Thai', 'Chinese'] }],
      mealCategories: ['Appetizer', 'Main Course', 'Dessert'],
      units: [],
      portionUnits: [{ id: 'portion', singular: 'Portion', plural: 'Portionen' }],
    });

    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    // All cuisine types should be visible as pills, including 'Asian' which is a group name
    await waitFor(() => expect(screen.getByRole('button', { name: 'Italian' })).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Thai' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chinese' })).toBeInTheDocument();
    // 'Asian' is a group name but must still appear as a selectable pill
    expect(screen.getByRole('button', { name: 'Asian' })).toBeInTheDocument();

    spy.mockRestore();
  });
});

describe('RecipeForm - Kategoriebild nicht im Rezept speichern (Tech-Check P34, PR 2b)', () => {
  const mockOnSave = jest.fn();
  const mockOnCancel = jest.fn();
  const { _kategorieBilderFuerTests } = require('../utils/rezeptBilder');
  const KUCHEN = { id: 'kuchen', image: 'data:image/png;base64,kuchen-kategoriebild', categories: ['Dessert'], order: 0 };
  const EIGENES = 'https://firebasestorage.googleapis.com/v0/b/demo/o/recipes%2Feigenes.jpg?alt=media';
  const nutzer = { id: 'user-1', vorname: 'Regular', nachname: 'User', email: 'user@example.com', role: 'edit' };
  const basis = {
    id: 'recipe-1',
    title: 'Apfelkuchen',
    authorId: 'user-1',
    portionen: 4,
    kulinarik: [],
    schwierigkeit: 3,
    kochdauer: 30,
    speisekategorie: ['Dessert'],
    ingredients: ['Mehl'],
    steps: ['Backen'],
  };
  const mitKategoriebild = { ...basis, image: KUCHEN.image, images: [{ url: KUCHEN.image, isDefault: true }] };

  beforeEach(() => {
    jest.clearAllMocks();
    _kategorieBilderFuerTests([KUCHEN]);
  });

  const zeigen = (props) => render(
    <RecipeForm onSave={mockOnSave} onCancel={mockOnCancel} currentUser={nutzer} {...props} />
  );

  const speichern = async () => {
    fireEvent.submit(document.querySelector('.recipe-form'));
    await waitFor(() => expect(mockOnSave).toHaveBeenCalledTimes(1));
    return mockOnSave.mock.calls[0][0];
  };

  test('neues Rezept ohne Foto: image und images leer', async () => {
    zeigen({ recipe: null });

    fireEvent.change(screen.getByLabelText('Rezepttitel *'), { target: { value: 'Test Recipe' } });
    fireEvent.change(screen.getByPlaceholderText('Zutat 1'), { target: { value: 'Test Zutat' } });
    fireEvent.change(screen.getByPlaceholderText('Schritt 1'), { target: { value: 'Test Schritt' } });
    const speisekategorieField = screen.getByLabelText('Speisekategorie (Mehrfachauswahl möglich)');
    await waitFor(() => expect(speisekategorieField.options.length).toBeGreaterThan(0));
    screen.getByRole('option', { name: 'Main Course' }).selected = true;
    fireEvent.change(speisekategorieField);

    const gespeichert = await speichern();
    expect(gespeichert).toEqual(expect.objectContaining({ title: 'Test Recipe', speisekategorie: ['Main Course'], image: '', images: [] }));
  });

  test('Rezept ohne Foto bearbeiten: bleibt ohne Bild', async () => {
    zeigen({ recipe: { ...basis, image: '' } });
    const gespeichert = await speichern();
    expect(gespeichert).toEqual(expect.objectContaining({ id: 'recipe-1', image: '', images: [] }));
  });

  test('gespeichertes Kategoriebild: als Kategoriebild gekennzeichnet und beim Speichern entfernt', async () => {
    zeigen({ recipe: mitKategoriebild });

    expect(screen.getByText('Kategoriebild')).toBeInTheDocument();
    expect(screen.getByText(/Beim Speichern wird es nicht mehr im Rezept abgelegt/)).toBeInTheDocument();
    // Kein Standardbild-Abzeichen für das Kategoriebild
    expect(screen.queryByText('Standard')).not.toBeInTheDocument();

    const gespeichert = await speichern();
    expect(gespeichert).toEqual(expect.objectContaining({ id: 'recipe-1', image: '', images: [] }));
  });

  test('nur image (altes Einzelfeld) mit Kategoriebild: wird ebenfalls entfernt', async () => {
    zeigen({ recipe: { ...basis, image: KUCHEN.image } });
    const gespeichert = await speichern();
    expect(gespeichert).toEqual(expect.objectContaining({ image: '', images: [] }));
  });

  test('neue Version eines Rezepts mit gespeichertem Kategoriebild: ohne Kategoriebild', async () => {
    zeigen({ recipe: mitKategoriebild, isCreatingVersion: true });
    fireEvent.submit(document.querySelector('.recipe-form'));
    // Am eigenen Rezept fragt das Formular erst, ob Version oder neues Rezept
    fireEvent.click(await screen.findByRole('button', { name: 'Neue Version' }));
    await waitFor(() => expect(mockOnSave).toHaveBeenCalledTimes(1));
    const gespeichert = mockOnSave.mock.calls[0][0];
    expect(gespeichert).toEqual(expect.objectContaining({ image: '', images: [] }));
    expect(gespeichert.versionCreatedFrom).toBe('Apfelkuchen');
  });

  test('Import bestätigen (isTemp) mit gespeichertem Kategoriebild: ohne Kategoriebild', async () => {
    zeigen({ recipe: { ...mitKategoriebild, id: 'temp-1', isTemp: true } });
    const gespeichert = await speichern();
    expect(gespeichert).toEqual(expect.objectContaining({ id: 'temp-1', image: '', images: [] }));
  });

  test('Kategoriebilder nur aus Function-Antworten (nicht vollständig geladen): nichts entfernen', async () => {
    _kategorieBilderFuerTests([KUCHEN], { vollstaendig: false });
    zeigen({ recipe: mitKategoriebild });

    expect(screen.queryByText('Kategoriebild')).not.toBeInTheDocument();
    const gespeichert = await speichern();
    expect(gespeichert.image).toBe(KUCHEN.image);
    expect(gespeichert.images).toEqual([expect.objectContaining({ url: KUCHEN.image, isDefault: true })]);
  });

  test('Kategoriebilder nicht geladen: nichts entfernen', async () => {
    const { getCategoryImages } = require('../utils/categoryImages');
    // Laden scheitert (getCategoryImages liefert bei Fehlern [])
    getCategoryImages.mockResolvedValue([]);
    _kategorieBilderFuerTests();
    zeigen({ recipe: mitKategoriebild });

    const gespeichert = await speichern();
    expect(gespeichert.image).toBe(KUCHEN.image);
    expect(gespeichert.images).toEqual([expect.objectContaining({ url: KUCHEN.image, isDefault: true })]);
  });

  test('eigenes Foto neben gespeichertem Kategoriebild: Foto bleibt und wird Standardbild', async () => {
    zeigen({
      recipe: {
        ...basis,
        image: KUCHEN.image,
        images: [
          { url: KUCHEN.image, isDefault: true },
          { url: EIGENES, isDefault: false, thumbnailUrl: 'https://example.com/eigenes-thumb.jpg', imageBrightness: 'dark' },
        ],
      },
    });
    const gespeichert = await speichern();
    expect(gespeichert.image).toBe(EIGENES);
    expect(gespeichert.images).toEqual([
      { url: EIGENES, isDefault: true, thumbnailUrl: 'https://example.com/eigenes-thumb.jpg', imageBrightness: 'dark' },
    ]);
  });

  test('eigene Fotos bleiben unangetastet, auch fast gleiche Daten-URLs', async () => {
    const fastGleich = `${KUCHEN.image}x`;
    zeigen({
      recipe: {
        ...basis,
        image: EIGENES,
        images: [
          { url: EIGENES, isDefault: true },
          { url: fastGleich, isDefault: false },
        ],
      },
    });

    expect(screen.queryByText('Kategoriebild')).not.toBeInTheDocument();
    const gespeichert = await speichern();
    expect(gespeichert.image).toBe(EIGENES);
    expect(gespeichert.images.map((bild) => bild.url)).toEqual([EIGENES, fastGleich]);
  });

  test('gespeicherte Bilder entfernen löscht nichts im Storage, das macht der Server nach dem Speichern (P56)', async () => {
    const { deleteRecipeImage } = require('../utils/storageUtils');
    zeigen({
      recipe: {
        ...basis,
        image: EIGENES,
        images: [
          { url: EIGENES, isDefault: true },
          { url: KUCHEN.image, isDefault: false },
        ],
      },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Bild 2 entfernen' }));
    await waitFor(() => expect(screen.queryByText('Kategoriebild')).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: 'Bild 1 entfernen' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Bild \d entfernen$/ })).not.toBeInTheDocument());
    expect(deleteRecipeImage).not.toHaveBeenCalled();
    expect(await speichern()).toEqual(expect.objectContaining({ image: '', images: [] }));
  });

  test('Validierung blockiert ohne Speisekategorie, wie bisher', () => {
    zeigen({ recipe: null });
    fireEvent.change(screen.getByLabelText('Rezepttitel *'), { target: { value: 'Test Recipe' } });
    fireEvent.submit(document.querySelector('.recipe-form'));

    expect(screen.getByRole('alert')).toHaveTextContent('Bitte wähle mindestens eine Speisekategorie aus');
    expect(mockOnSave).not.toHaveBeenCalled();
  });
});

describe('RecipeForm - OCR Scan Integration', () => {
  const mockOnSave = jest.fn();
  const mockOnCancel = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('shows OCR scan button for new recipe', () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
      fotoscan: true,
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    // OCR scan label and file input should be present for new recipes
    const ocrLabel = screen.getByTitle('Rezept mit Kamera scannen');
    expect(ocrLabel).toBeInTheDocument();
    expect(ocrLabel).toHaveTextContent('Fotoscan');

    // Verify the hidden file input exists
    const ocrInput = document.getElementById('ocrImageUpload');
    expect(ocrInput).toBeInTheDocument();
    expect(ocrInput).toHaveAttribute('type', 'file');
    expect(ocrInput).toHaveAttribute('accept', 'image/jpeg,image/jpg,image/png');
    expect(ocrInput).toHaveAttribute('multiple');
  });

  test('does not show OCR scan button when editing existing recipe', () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    const existingRecipe = {
      id: 'recipe-1',
      title: 'Existing Recipe',
      authorId: 'user-1',
      portionen: 4,
      kulinarik: [],
      schwierigkeit: 3,
      kochdauer: 30,
      speisekategorie: [],
      ingredients: ['Ingredient 1'],
      steps: ['Step 1'],
      image: '',
    };

    render(
      <RecipeForm
        recipe={existingRecipe}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    // OCR scan label should NOT be present for existing recipes
    const ocrLabel = screen.queryByText('📷 Bild scannen');
    expect(ocrLabel).not.toBeInTheDocument();
    
    // Verify the file input also doesn't exist
    const ocrInput = document.getElementById('ocrImageUpload');
    expect(ocrInput).not.toBeInTheDocument();
  });

  test('OCR file upload opens OCR modal with image', async () => {
    const { fileToBase64 } = require('../utils/imageUtils');
    fileToBase64.mockResolvedValue('data:image/png;base64,test');

    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
      fotoscan: true,
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    // Select a file for OCR scanning
    const ocrInput = document.getElementById('ocrImageUpload');
    const file = new File(['test'], 'test.png', { type: 'image/png' });
    fireEvent.change(ocrInput, { target: { files: [file] } });

    // Verify OCR modal is open
    await waitFor(() => {
      expect(screen.getByText('Rezept scannen')).toBeInTheDocument();
    });
  });

  test('shows both OCR scan and import buttons for admin with fotoscan', () => {
    const adminWithFotoscan = {
      id: 'admin-1',
      vorname: 'Admin',
      nachname: 'User',
      email: 'admin@example.com',
      role: 'admin',
      fotoscan: true,
      recipeImport: true,
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={adminWithFotoscan}
      />
    );

    // Both OCR scan label and import button should be present for admin with fotoscan
    expect(screen.getByTitle('Rezept mit Kamera scannen')).toBeInTheDocument();
    expect(screen.getByTitle('Rezept aus externer Quelle importieren')).toBeInTheDocument();
  });
});

describe('RecipeForm - Fotoscan Feature', () => {
  const mockOnSave = jest.fn();
  const mockOnCancel = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('shows OCR scan button when user has fotoscan enabled', () => {
    const userWithFotoscan = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
      fotoscan: true,
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={userWithFotoscan}
      />
    );

    // OCR scan button should be visible
    const ocrLabel = screen.getByTitle('Rezept mit Kamera scannen');
    expect(ocrLabel).toBeInTheDocument();
    expect(ocrLabel).toHaveTextContent('Fotoscan');

    // Verify the hidden file input exists
    const ocrInput = document.getElementById('ocrImageUpload');
    expect(ocrInput).toBeInTheDocument();
    expect(ocrInput).toHaveAttribute('type', 'file');
  });

  test('hides OCR scan button when user has fotoscan disabled', () => {
    const userWithoutFotoscan = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
      fotoscan: false,
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={userWithoutFotoscan}
      />
    );

    // OCR scan button should NOT be visible
    const ocrLabel = screen.queryByTitle('Rezept mit Kamera scannen');
    expect(ocrLabel).not.toBeInTheDocument();
    
    // Verify the file input also doesn't exist
    const ocrInput = document.getElementById('ocrImageUpload');
    expect(ocrInput).not.toBeInTheDocument();
  });

  test('hides OCR scan button when fotoscan is undefined', () => {
    const userWithoutFotoscanField = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
      // fotoscan field is not set (undefined)
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={userWithoutFotoscanField}
      />
    );

    // OCR scan button should NOT be visible when fotoscan is undefined
    const ocrLabel = screen.queryByTitle('Rezept mit Kamera scannen');
    expect(ocrLabel).not.toBeInTheDocument();
  });

  test('import button is visible for admin regardless of fotoscan setting', () => {
    const adminWithoutFotoscan = {
      id: 'admin-1',
      vorname: 'Admin',
      nachname: 'User',
      email: 'admin@example.com',
      role: 'admin',
      fotoscan: false,
      recipeImport: true,
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={adminWithoutFotoscan}
      />
    );

    // Import button should be visible for admin even when fotoscan is disabled
    const importButton = screen.getByTitle('Rezept aus externer Quelle importieren');
    expect(importButton).toBeInTheDocument();
  });
});

describe('RecipeForm - Import Button Authorization', () => {
  const mockOnSave = jest.fn();
  const mockOnCancel = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('shows import button for admin users', () => {
    const adminUser = {
      id: 'admin-1',
      vorname: 'Admin',
      nachname: 'User',
      email: 'admin@example.com',
      role: 'admin',
      recipeImport: true,
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={adminUser}
      />
    );

    // Import button should be visible for admin users
    const importButton = screen.getByTitle('Rezept aus externer Quelle importieren');
    expect(importButton).toBeInTheDocument();
    expect(importButton).toHaveTextContent('Import');
  });

  test('hides import button for non-admin users', () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
      recipeImport: false,
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    // Import button should NOT be visible for users without recipeImport permission
    const importButton = screen.queryByTitle('Rezept aus externer Quelle importieren');
    expect(importButton).not.toBeInTheDocument();
  });

  test('hides import button when recipeImport is undefined', () => {
    const userWithoutImportFlag = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
      // recipeImport is undefined
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={userWithoutImportFlag}
      />
    );

    // Import button should NOT be visible when recipeImport is undefined
    const importButton = screen.queryByTitle('Rezept aus externer Quelle importieren');
    expect(importButton).not.toBeInTheDocument();
  });

  test('hides import button when editing existing recipe (even for admin)', () => {
    const adminUser = {
      id: 'admin-1',
      vorname: 'Admin',
      nachname: 'User',
      email: 'admin@example.com',
      role: 'admin',
      recipeImport: true,
    };

    const existingRecipe = {
      id: 'recipe-1',
      title: 'Existing Recipe',
      authorId: 'user-1',
      portionen: 4,
      kulinarik: [],
      schwierigkeit: 3,
      kochdauer: 30,
      speisekategorie: [],
      ingredients: ['Ingredient 1'],
      steps: ['Step 1'],
      image: '',
    };

    render(
      <RecipeForm
        recipe={existingRecipe}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={adminUser}
      />
    );

    // Import button should NOT be visible when editing (even for admin)
    const importButton = screen.queryByTitle('Rezept aus externer Quelle importieren');
    expect(importButton).not.toBeInTheDocument();
  });

  test('hides import button when creating version (even for admin)', () => {
    const adminUser = {
      id: 'admin-1',
      vorname: 'Admin',
      nachname: 'User',
      email: 'admin@example.com',
      role: 'admin',
      recipeImport: true,
    };

    const existingRecipe = {
      id: 'recipe-1',
      title: 'Existing Recipe',
      authorId: 'user-1',
      portionen: 4,
      kulinarik: [],
      schwierigkeit: 3,
      kochdauer: 30,
      speisekategorie: [],
      ingredients: ['Ingredient 1'],
      steps: ['Step 1'],
      image: '',
    };

    render(
      <RecipeForm
        recipe={existingRecipe}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={adminUser}
        isCreatingVersion={true}
      />
    );

    // Import button should NOT be visible when creating a version
    const importButton = screen.queryByTitle('Rezept aus externer Quelle importieren');
    expect(importButton).not.toBeInTheDocument();
  });

  test('admin can click import button and it opens modal', () => {
    const adminUser = {
      id: 'admin-1',
      vorname: 'Admin',
      nachname: 'User',
      email: 'admin@example.com',
      role: 'admin',
      recipeImport: true,
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={adminUser}
      />
    );

    // Click the import button
    const importButton = screen.getByTitle('Rezept aus externer Quelle importieren');
    fireEvent.click(importButton);

    // Verify the import modal is opened
    expect(screen.getByText('Rezept importieren')).toBeInTheDocument();
  });
});

describe('RecipeForm - Ingredient Formatting', () => {
  const mockOnSave = jest.fn();
  const mockOnCancel = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('formats ingredients with spaces between numbers and units on save', async () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    // Fill in required title
    fireEvent.change(screen.getByLabelText('Rezepttitel *'), {
      target: { value: 'Test Recipe' },
    });

    // Add ingredients without spaces (e.g., "100ml", "250g")
    const ingredientInputs = screen.getAllByPlaceholderText(/Zutat/);
    fireEvent.change(ingredientInputs[0], { target: { value: '100ml Milch' } });
    
    // Add more ingredients
    fireEvent.click(screen.getByRole('button', { name: 'Zutat hinzufügen' }));
    const updatedIngredientInputs = screen.getAllByPlaceholderText(/Zutat/);
    fireEvent.change(updatedIngredientInputs[1], { target: { value: '250g Mehl' } });

    fireEvent.click(screen.getByRole('button', { name: 'Zutat hinzufügen' }));
    const finalIngredientInputs = screen.getAllByPlaceholderText(/Zutat/);
    fireEvent.change(finalIngredientInputs[2], { target: { value: '2EL Öl' } });

    // Fill in a step
    fireEvent.change(screen.getByPlaceholderText('Schritt 1'), { target: { value: 'Test Schritt' } });

    // Select a required category
    const speisekategorieSelect = screen.getByLabelText('Speisekategorie (Mehrfachauswahl möglich)');
    await waitFor(() => expect(speisekategorieSelect.options.length).toBeGreaterThan(0));
    speisekategorieSelect.options[0].selected = true;
    fireEvent.change(speisekategorieSelect);

    // Submit form
    fireEvent.submit(document.querySelector('.recipe-form'));

    // Verify onSave was called with formatted ingredients
    await waitFor(() => expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Test Recipe',
        ingredients: ['100 ml Milch', '250 g Mehl', '2 EL Öl'],
      })
    ));
  });

  test('formats ingredients when editing existing recipe', async () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    const existingRecipe = {
      id: 'recipe-1',
      title: 'Existing Recipe',
      authorId: 'user-1',
      portionen: 4,
      kulinarik: [],
      schwierigkeit: 3,
      kochdauer: 30,
      speisekategorie: ['Main Course'],
      ingredients: ['100ml Wasser', '500g Zucker'],
      steps: ['Step 1'],
      image: '',
    };

    render(
      <RecipeForm
        recipe={existingRecipe}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    // Submit form without changing ingredients
    fireEvent.submit(document.querySelector('.recipe-form'));

    // Verify onSave was called with formatted ingredients
    await waitFor(() => expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'recipe-1',
        ingredients: ['100 ml Wasser', '500 g Zucker'],
      })
    ));
  });

  test('preserves ingredientID when saving ingredients without headings', async () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    const existingRecipe = {
      id: 'recipe-1',
      title: 'Existing Recipe',
      authorId: 'user-1',
      portionen: 4,
      kulinarik: [],
      schwierigkeit: 3,
      kochdauer: 30,
      speisekategorie: ['Main Course'],
      ingredients: [
        { type: 'ingredient', text: '100ml Wasser', ingredientID: 'ing-1' },
        { type: 'ingredient', text: '500g Zucker', ingredientID: 'ing-2' },
      ],
      steps: ['Step 1'],
      image: '',
    };

    render(
      <RecipeForm
        recipe={existingRecipe}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    fireEvent.submit(document.querySelector('.recipe-form'));

    await waitFor(() => expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'recipe-1',
        ingredients: [
          { type: 'ingredient', text: '100 ml Wasser', ingredientID: 'ing-1' },
          { type: 'ingredient', text: '500 g Zucker', ingredientID: 'ing-2' },
        ],
      })
    ));
  });

  test('preserves already formatted ingredients', async () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    // Fill in required title
    fireEvent.change(screen.getByLabelText('Rezepttitel *'), {
      target: { value: 'Test Recipe' },
    });

    // Add ingredient with proper spacing
    const ingredientInputs = screen.getAllByPlaceholderText(/Zutat/);
    fireEvent.change(ingredientInputs[0], { target: { value: '100 ml Milch' } });

    // Fill in a step
    fireEvent.change(screen.getByPlaceholderText('Schritt 1'), { target: { value: 'Test Schritt' } });

    // Select a required category
    const speisekategorieSelect = screen.getByLabelText('Speisekategorie (Mehrfachauswahl möglich)');
    await waitFor(() => expect(speisekategorieSelect.options.length).toBeGreaterThan(0));
    speisekategorieSelect.options[0].selected = true;
    fireEvent.change(speisekategorieSelect);

    // Submit form
    fireEvent.submit(document.querySelector('.recipe-form'));

    // Verify the already-formatted ingredient is preserved
    await waitFor(() => expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        ingredients: ['100 ml Milch'],
      })
    ));
  });

  test('filters out empty ingredients before formatting', async () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    // Fill in required title
    fireEvent.change(screen.getByLabelText('Rezepttitel *'), {
      target: { value: 'Test Recipe' },
    });

    // Add one ingredient and leave others empty
    const ingredientInputs = screen.getAllByPlaceholderText(/Zutat/);
    fireEvent.change(ingredientInputs[0], { target: { value: '100ml Milch' } });

    // Add empty ingredient
    fireEvent.click(screen.getByRole('button', { name: 'Zutat hinzufügen' }));

    // Fill in a step
    fireEvent.change(screen.getByPlaceholderText('Schritt 1'), { target: { value: 'Test Schritt' } });

    // Select a required category
    const speisekategorieSelect = screen.getByLabelText('Speisekategorie (Mehrfachauswahl möglich)');
    await waitFor(() => expect(speisekategorieSelect.options.length).toBeGreaterThan(0));
    speisekategorieSelect.options[0].selected = true;
    fireEvent.change(speisekategorieSelect);

    // Submit form
    fireEvent.submit(document.querySelector('.recipe-form'));

    // Verify only non-empty ingredients were formatted
    await waitFor(() => expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        ingredients: ['100 ml Milch'],
      })
    ));
  });
});

describe('RecipeForm - Swipe Delete', () => {
  const mockOnSave = jest.fn();
  const mockOnCancel = jest.fn();
  const regularUser = {
    id: 'user-1',
    vorname: 'Regular',
    nachname: 'User',
    email: 'user@example.com',
    role: 'edit',
  };

  const swipeLeft = (element) => {
    fireEvent.touchStart(element, { touches: [{ clientX: 220, clientY: 24 }] });
    fireEvent.touchMove(element, { touches: [{ clientX: 80, clientY: 24 }] });
    fireEvent.touchEnd(element, { changedTouches: [{ clientX: 80, clientY: 24 }] });
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('reveals delete button on ingredient swipe and deletes after click', async () => {
    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    fireEvent.change(screen.getByPlaceholderText('Zutat 1'), { target: { value: 'Milch' } });
    fireEvent.click(screen.getByRole('button', { name: 'Zutat hinzufügen' }));
    fireEvent.change(screen.getByPlaceholderText('Zutat 2'), { target: { value: 'Mehl' } });

    swipeLeft(screen.getByPlaceholderText('Zutat 1'));

    const deleteButton = await screen.findByRole('button', { name: 'Zutat löschen' });
    fireEvent.click(deleteButton);

    await waitFor(() => expect(screen.getAllByPlaceholderText(/Zutat/)).toHaveLength(1));
    expect(screen.getByText('Zutat gelöscht.')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Zutat 1')).toHaveValue('Mehl');
  });

  test('keeps swipe delete background stationary while ingredient input slides left', () => {
    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    const ingredientInput = screen.getByPlaceholderText('Zutat 1');
    swipeLeft(ingredientInput);

    const item = ingredientInput.closest('.form-list-item');
    const wrapper = ingredientInput.closest('.input-wrapper');

    expect(item).toHaveClass('swipe-delete-active');
    expect(item.style.transform).toBe('');
    expect(wrapper.style.transform).toMatch(/translateX\(-\d+px\)/);
  });

  test('reveals delete button on step swipe and deletes after click', async () => {
    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    fireEvent.change(screen.getByPlaceholderText('Schritt 1'), { target: { value: 'Mischen' } });
    fireEvent.click(screen.getByRole('button', { name: 'Schritt hinzufügen' }));
    fireEvent.change(screen.getByPlaceholderText('Schritt 2'), { target: { value: 'Backen' } });

    swipeLeft(screen.getByPlaceholderText('Schritt 1'));

    const deleteButton = await screen.findByRole('button', { name: 'Schritt löschen' });
    fireEvent.click(deleteButton);

    await waitFor(() => expect(screen.getAllByPlaceholderText(/Schritt/)).toHaveLength(1));
    expect(screen.getByText('Schritt gelöscht.')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Schritt 1')).toHaveValue('Backen');
  });

  test('keeps swipe delete background stationary while step input slides left', () => {
    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    const stepInput = screen.getByPlaceholderText('Schritt 1');
    swipeLeft(stepInput);

    const item = stepInput.closest('.form-list-item');
    const wrapper = stepInput.closest('.input-wrapper');

    expect(item).toHaveClass('swipe-delete-active');
    expect(item.style.transform).toBe('');
    expect(wrapper.style.transform).toMatch(/translateX\(-\d+px\)/);
  });

  test('deleting the last ingredient replaces it with a new empty ingredient input', async () => {
    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    fireEvent.change(screen.getByPlaceholderText('Zutat 1'), { target: { value: 'Milch' } });
    swipeLeft(screen.getByPlaceholderText('Zutat 1'));
    fireEvent.click(await screen.findByRole('button', { name: 'Zutat löschen' }));

    await waitFor(() => expect(screen.getAllByPlaceholderText(/Zutat/)).toHaveLength(1));
    expect(screen.getByPlaceholderText('Zutat 1')).toHaveValue('');
  });

  test('auto-hides delete banners after 6 seconds (CLAUDE.md undo-snackbar spec) and allows multiple banners', async () => {
    jest.useFakeTimers();
    try {
      render(
        <RecipeForm
          recipe={null}
          onSave={mockOnSave}
          onCancel={mockOnCancel}
          currentUser={regularUser}
        />
      );

      fireEvent.change(screen.getByPlaceholderText('Zutat 1'), { target: { value: 'Milch' } });
      fireEvent.click(screen.getByRole('button', { name: 'Zutat hinzufügen' }));
      fireEvent.change(screen.getByPlaceholderText('Zutat 2'), { target: { value: 'Mehl' } });

      swipeLeft(screen.getByPlaceholderText('Zutat 2'));
      fireEvent.click(await screen.findByRole('button', { name: 'Zutat löschen' }));

      expect(screen.getByText('Zutat gelöscht.')).toBeInTheDocument();

      swipeLeft(screen.getByPlaceholderText('Zutat 1'));
      fireEvent.click(await screen.findByRole('button', { name: 'Zutat löschen' }));

      await waitFor(() => expect(screen.getAllByText('Zutat gelöscht.')).toHaveLength(2));
      expect(screen.getAllByRole('button', { name: 'Rückgängig' })).toHaveLength(2);

      act(() => {
        jest.advanceTimersByTime(5999);
      });
      expect(screen.getAllByText('Zutat gelöscht.')).toHaveLength(2);

      act(() => {
        jest.advanceTimersByTime(1);
      });

      await waitFor(() => {
        expect(screen.queryByText('Zutat gelöscht.')).not.toBeInTheDocument();
      });
    } finally {
      jest.useRealTimers();
    }
  });

  test('clicking "Rückgängig" restores a swipe-deleted ingredient at its original position', async () => {
    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    fireEvent.change(screen.getByPlaceholderText('Zutat 1'), { target: { value: 'Milch' } });
    fireEvent.click(screen.getByRole('button', { name: 'Zutat hinzufügen' }));
    fireEvent.change(screen.getByPlaceholderText('Zutat 2'), { target: { value: 'Mehl' } });

    swipeLeft(screen.getByPlaceholderText('Zutat 1'));
    fireEvent.click(await screen.findByRole('button', { name: 'Zutat löschen' }));

    expect(screen.queryByDisplayValue('Milch')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));

    expect(screen.getByPlaceholderText('Zutat 1')).toHaveValue('Milch');
    expect(screen.getByPlaceholderText('Zutat 2')).toHaveValue('Mehl');
  });

  test('uses configurable swipe delete icon from settings', async () => {
    mockButtonIconOverrides = { swipeDelete: 'DEL' };

    try {
      render(
        <RecipeForm
          recipe={null}
          onSave={mockOnSave}
          onCancel={mockOnCancel}
          currentUser={regularUser}
        />
      );

      fireEvent.click(screen.getByRole('button', { name: 'Zutat hinzufügen' }));
      swipeLeft(screen.getByPlaceholderText('Zutat 1'));

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Zutat löschen' })).toHaveTextContent('DEL');
      });
    } finally {
      mockButtonIconOverrides = {};
    }
  });
});

// Mock dnd-kit modules for drag and drop tests
jest.mock('@dnd-kit/core', () => ({
  DndContext: ({ children }) => <div>{children}</div>,
  closestCenter: jest.fn(),
  KeyboardSensor: jest.fn(),
  PointerSensor: jest.fn(),
  TouchSensor: jest.fn(),
  useSensor: jest.fn(),
  useSensors: jest.fn(() => []),
}));

jest.mock('@dnd-kit/sortable', () => ({
  arrayMove: (array, fromIndex, toIndex) => {
    const newArray = [...array];
    const [movedItem] = newArray.splice(fromIndex, 1);
    newArray.splice(toIndex, 0, movedItem);
    return newArray;
  },
  SortableContext: ({ children }) => <div>{children}</div>,
  sortableKeyboardCoordinates: jest.fn(),
  verticalListSortingStrategy: jest.fn(),
  useSortable: () => ({
    attributes: {},
    listeners: {},
    setNodeRef: jest.fn(),
    transform: null,
    transition: null,
    isDragging: false,
  }),
}));

jest.mock('@dnd-kit/utilities', () => ({
  CSS: {
    Transform: {
      toString: () => '',
    },
  },
}));

describe('RecipeForm - Drag and Drop', () => {
  const mockOnSave = jest.fn();
  const mockOnCancel = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('renders drag handles for ingredients', () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    // Add a second ingredient to ensure drag handles are visible
    fireEvent.click(screen.getByRole('button', { name: 'Zutat hinzufügen' }));

    // Check for drag handles (⋮⋮ symbol)
    const dragHandles = screen.getAllByLabelText('Zutat verschieben');
    expect(dragHandles.length).toBeGreaterThan(0);
  });

  test('renders drag handles for steps', () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    // Add a second step to ensure drag handles are visible
    fireEvent.click(screen.getByRole('button', { name: 'Schritt hinzufügen' }));

    // Check for drag handles (⋮⋮ symbol)
    const dragHandles = screen.getAllByLabelText('Schritt verschieben');
    expect(dragHandles.length).toBeGreaterThan(0);
  });

  test('ingredients maintain order when submitted', async () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    // Fill in title
    fireEvent.change(screen.getByLabelText('Rezepttitel *'), {
      target: { value: 'Test Recipe' },
    });

    // Add ingredients in specific order
    const ingredientInputs = screen.getAllByPlaceholderText(/Zutat/);
    fireEvent.change(ingredientInputs[0], { target: { value: 'First Ingredient' } });
    
    fireEvent.click(screen.getByRole('button', { name: 'Zutat hinzufügen' }));
    const updatedInputs = screen.getAllByPlaceholderText(/Zutat/);
    fireEvent.change(updatedInputs[1], { target: { value: 'Second Ingredient' } });

    fireEvent.click(screen.getByRole('button', { name: 'Zutat hinzufügen' }));
    const finalInputs = screen.getAllByPlaceholderText(/Zutat/);
    fireEvent.change(finalInputs[2], { target: { value: 'Third Ingredient' } });

    // Fill in a step
    fireEvent.change(screen.getByPlaceholderText('Schritt 1'), { target: { value: 'Test Schritt' } });

    // Select a required category
    const speisekategorieSelect = screen.getByLabelText('Speisekategorie (Mehrfachauswahl möglich)');
    await waitFor(() => expect(speisekategorieSelect.options.length).toBeGreaterThan(0));
    speisekategorieSelect.options[0].selected = true;
    fireEvent.change(speisekategorieSelect);

    // Submit form
    fireEvent.submit(document.querySelector('.recipe-form'));

    // Verify ingredients are saved in the correct order
    await waitFor(() => expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        ingredients: ['First Ingredient', 'Second Ingredient', 'Third Ingredient'],
      })
    ));
  });

  test('steps maintain order when submitted', async () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    // Fill in title
    fireEvent.change(screen.getByLabelText('Rezepttitel *'), {
      target: { value: 'Test Recipe' },
    });

    // Add steps in specific order
    const stepInputs = screen.getAllByPlaceholderText(/Schritt/);
    fireEvent.change(stepInputs[0], { target: { value: 'First Step' } });
    
    fireEvent.click(screen.getByRole('button', { name: 'Schritt hinzufügen' }));
    const updatedInputs = screen.getAllByPlaceholderText(/Schritt/);
    fireEvent.change(updatedInputs[1], { target: { value: 'Second Step' } });

    fireEvent.click(screen.getByRole('button', { name: 'Schritt hinzufügen' }));
    const finalInputs = screen.getAllByPlaceholderText(/Schritt/);
    fireEvent.change(finalInputs[2], { target: { value: 'Third Step' } });

    // Fill in a required ingredient
    fireEvent.change(screen.getByPlaceholderText('Zutat 1'), { target: { value: 'Test Zutat' } });

    // Select a required category
    const speisekategorieSelect = screen.getByLabelText('Speisekategorie (Mehrfachauswahl möglich)');
    await waitFor(() => expect(speisekategorieSelect.options.length).toBeGreaterThan(0));
    speisekategorieSelect.options[0].selected = true;
    fireEvent.change(speisekategorieSelect);

    // Submit form
    fireEvent.submit(document.querySelector('.recipe-form'));

    // Verify steps are saved in the correct order
    await waitFor(() => expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        steps: ['First Step', 'Second Step', 'Third Step'],
      })
    ));
  });

  test('drag handles have proper accessibility attributes', () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    // Check ingredient drag handles
    const ingredientDragHandles = screen.getAllByLabelText('Zutat verschieben');
    ingredientDragHandles.forEach(handle => {
      expect(handle).toHaveAttribute('aria-label', 'Zutat verschieben');
      expect(handle.tagName).toBe('BUTTON');
    });

    // Check step drag handles
    const stepDragHandles = screen.getAllByLabelText('Schritt verschieben');
    stepDragHandles.forEach(handle => {
      expect(handle).toHaveAttribute('aria-label', 'Schritt verschieben');
      expect(handle.tagName).toBe('BUTTON');
    });
  });

  test('multiple ingredients can be added and each has a drag handle', () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    // Add multiple ingredients
    fireEvent.click(screen.getByRole('button', { name: 'Zutat hinzufügen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Zutat hinzufügen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Zutat hinzufügen' }));

    // Should have 4 ingredients total (1 initial + 3 added)
    const ingredientInputs = screen.getAllByPlaceholderText(/Zutat/);
    expect(ingredientInputs).toHaveLength(4);

    // Should have 4 drag handles
    const dragHandles = screen.getAllByLabelText('Zutat verschieben');
    expect(dragHandles).toHaveLength(4);
  });

  test('multiple steps can be added and each has a drag handle', () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    // Add multiple steps
    fireEvent.click(screen.getByRole('button', { name: 'Schritt hinzufügen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Schritt hinzufügen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Schritt hinzufügen' }));

    // Should have 4 steps total (1 initial + 3 added)
    const stepInputs = screen.getAllByPlaceholderText(/Schritt/);
    expect(stepInputs).toHaveLength(4);

    // Should have 4 drag handles
    const dragHandles = screen.getAllByLabelText('Schritt verschieben');
    expect(dragHandles).toHaveLength(4);
  });

  test('uses touch sensor activation constraint to avoid accidental drags', () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    expect(useSensor).toHaveBeenCalledWith(TouchSensor, {
      activationConstraint: {
        delay: 200,
        tolerance: 8,
      },
    });
  });

  test('renders drag handle inside ingredient input wrapper', () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    const ingredientInput = screen.getByPlaceholderText('Zutat 1');
    const handle = screen.getByLabelText('Zutat verschieben');
    const row = ingredientInput.closest('.form-list-item');
    const inputWrapper = ingredientInput.closest('.input-wrapper');

    expect(row).not.toBeNull();
    expect(inputWrapper).not.toBeNull();
    expect(inputWrapper.contains(handle)).toBe(true);
  });

  test('renders drag handle inside step input wrapper', () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    const stepInput = screen.getByPlaceholderText('Schritt 1');
    const handle = screen.getByLabelText('Schritt verschieben');
    const row = stepInput.closest('.form-list-item');
    const inputWrapper = stepInput.closest('.input-wrapper');

    expect(row).not.toBeNull();
    expect(inputWrapper).not.toBeNull();
    expect(inputWrapper.contains(handle)).toBe(true);
  });

  test('renders the delete button outside the input field, not inline in the text', () => {
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    const ingredientDeleteButton = screen.getByLabelText('Zutat entfernen');
    expect(ingredientDeleteButton).toBeInTheDocument();
    expect(ingredientDeleteButton.closest('.input-wrapper')).toBeNull();
    expect(ingredientDeleteButton.closest('.form-list-item-delete-col')).not.toBeNull();

    const stepDeleteButton = screen.getByLabelText('Schritt entfernen');
    expect(stepDeleteButton).toBeInTheDocument();
    expect(stepDeleteButton.closest('.input-wrapper')).toBeNull();
    expect(stepDeleteButton.closest('.form-list-item-delete-col')).not.toBeNull();
  });
});

describe('RecipeForm - Heading Functionality', () => {
  const mockOnSave = jest.fn();
  const mockOnCancel = jest.fn();
  const mockUser = {
    id: 'user-1',
    vorname: 'Test',
    nachname: 'User',
    email: 'test@example.com',
    role: 'edit',
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('shows format option in context menu for ingredients', async () => {
    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={mockUser}
      />
    );

    await waitFor(() => {
      const ingredientInput = screen.getByPlaceholderText('Zutat 1');
      expect(ingredientInput).toBeInTheDocument();
    });

    // Open context menu on ingredient input
    const ingredientInput = screen.getByPlaceholderText('Zutat 1');
    fireEvent.contextMenu(ingredientInput);

    await waitFor(() => {
      expect(screen.getByText('Als Überschrift formatieren')).toBeInTheDocument();
    });
  });

  test('can toggle ingredient to heading and back', async () => {
    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={mockUser}
      />
    );

    await waitFor(() => {
      const ingredientInput = screen.getByPlaceholderText('Zutat 1');
      expect(ingredientInput).toBeInTheDocument();
    });

    // Open context menu and toggle to heading
    const ingredientInput = screen.getByPlaceholderText('Zutat 1');
    fireEvent.contextMenu(ingredientInput);
    const toggleButton = screen.getByText('Als Überschrift formatieren');
    fireEvent.click(toggleButton);

    await waitFor(() => {
      const headingInput = screen.getByPlaceholderText('Zwischenüberschrift');
      expect(headingInput).toBeInTheDocument();
    });

    // Open context menu again and toggle back to ingredient
    const headingInput = screen.getByPlaceholderText('Zwischenüberschrift');
    fireEvent.contextMenu(headingInput);
    const toggleBackButton = screen.getByText('Als Zutat formatieren');
    expect(toggleBackButton).toBeInTheDocument();

    fireEvent.click(toggleBackButton);

    await waitFor(() => {
      const ingredientInput2 = screen.getByPlaceholderText('Zutat 1');
      expect(ingredientInput2).toBeInTheDocument();
    });
  });

  test('can toggle step to heading and back', async () => {
    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={mockUser}
      />
    );

    await waitFor(() => {
      const stepInput = screen.getByPlaceholderText('Schritt 1');
      expect(stepInput).toBeInTheDocument();
    });

    // Open context menu on step textarea and toggle to heading
    const stepInput = screen.getByPlaceholderText('Schritt 1');
    fireEvent.contextMenu(stepInput);
    const toggleButton = screen.getByText('Als Überschrift formatieren');
    fireEvent.click(toggleButton);

    await waitFor(() => {
      // Should have a heading placeholder
      const headingInputs = screen.getAllByPlaceholderText('Zwischenüberschrift');
      expect(headingInputs.length).toBeGreaterThan(0);
    });
  });

  test('numbers the steps per section once there are two headings', () => {
    const steps = [
      { type: 'heading', text: 'Teig' }, { type: 'step', text: 'Kneten' },
      { type: 'heading', text: 'Backen' }, { type: 'step', text: 'Formen' }, { type: 'step', text: 'Backen' },
    ];
    render(
      <RecipeForm
        recipe={{ id: 'r1', title: 'Brot', ingredients: ['500 g Mehl'], steps, speisekategorie: [] }}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={mockUser}
      />
    );

    expect(screen.getByPlaceholderText('Schritt 1.1')).toHaveValue('Kneten');
    expect(screen.getByPlaceholderText('Schritt 2.1')).toHaveValue('Formen');
    expect(screen.getByPlaceholderText('Schritt 2.2')).toHaveValue('Backen');
  });

  test('saves recipe with heading items correctly', async () => {
    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={mockUser}
      />
    );

    await waitFor(() => {
      expect(screen.getByPlaceholderText('Zutat 1')).toBeInTheDocument();
    });

    // Add some text to ingredient
    const ingredientInput = screen.getByPlaceholderText('Zutat 1');
    fireEvent.change(ingredientInput, { target: { value: 'Teig' } });

    // Toggle to heading via context menu
    fireEvent.contextMenu(ingredientInput);
    const toggleButton = screen.getByText('Als Überschrift formatieren');
    fireEvent.click(toggleButton);

    await waitFor(() => {
      expect(screen.getByPlaceholderText('Zwischenüberschrift')).toBeInTheDocument();
    });

    // Fill in title (required field)
    const titleInput = screen.getByPlaceholderText('z.B. Spaghetti Carbonara');
    fireEvent.change(titleInput, { target: { value: 'Test Rezept' } });

    // Add text to the step (required to have non-empty content)
    const stepInput = screen.getByPlaceholderText('Schritt 1');
    fireEvent.change(stepInput, { target: { value: 'Test Schritt' } });

    // Select a required category
    const speisekategorieSelect = screen.getByLabelText('Speisekategorie (Mehrfachauswahl möglich)');
    await waitFor(() => expect(speisekategorieSelect.options.length).toBeGreaterThan(0));
    speisekategorieSelect.options[0].selected = true;
    fireEvent.change(speisekategorieSelect);

    // Submit form
    const form = titleInput.closest('form');
    fireEvent.submit(form);

    await waitFor(() => {
      expect(mockOnSave).toHaveBeenCalled();
    });

    const savedData = mockOnSave.mock.calls[0][0];
    
    // Check that ingredients array contains object with type and text
    expect(savedData.ingredients).toBeDefined();
    expect(savedData.ingredients.length).toBeGreaterThan(0);
    expect(savedData.ingredients[0]).toHaveProperty('type');
    expect(savedData.ingredients[0]).toHaveProperty('text');
    expect(savedData.ingredients[0].type).toBe('heading');
    expect(savedData.ingredients[0].text).toBe('Teig');
  });

  test('loads recipe with heading items correctly', async () => {
    const recipeWithHeadings = {
      id: 'test-1',
      title: 'Test Recipe',
      ingredients: [
        { type: 'heading', text: 'Für den Teig' },
        { type: 'ingredient', text: '200g Mehl' },
        { type: 'ingredient', text: '100ml Milch' },
      ],
      steps: [
        { type: 'heading', text: 'Vorbereitung' },
        { type: 'step', text: 'Mehl sieben' },
      ],
      portionen: 4,
      portionUnitId: 'portion',
      kulinarik: [],
      speisekategorie: [],
      schwierigkeit: 3,
      kochdauer: 30,
      authorId: 'user-1',
    };

    render(
      <RecipeForm
        recipe={recipeWithHeadings}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={mockUser}
      />
    );

    await waitFor(() => {
      // Should display heading placeholder for first ingredient
      const headingInputs = screen.getAllByPlaceholderText('Zwischenüberschrift');
      expect(headingInputs.length).toBeGreaterThan(0);
      
      // Should display heading text
      expect(headingInputs[0].value).toBe('Für den Teig');
      
      // Should display regular ingredient
      const ingredientInputs = screen.getAllByPlaceholderText(/Zutat/);
      expect(ingredientInputs.length).toBe(2);
      expect(ingredientInputs[0].value).toBe('200g Mehl');
    });
  });

  test('maintains backward compatibility with string-based ingredients', async () => {
    const oldRecipe = {
      id: 'test-old',
      title: 'Old Recipe',
      ingredients: ['200g Mehl', '100ml Milch'],
      steps: ['Mehl sieben', 'Milch hinzufügen'],
      portionen: 4,
      portionUnitId: 'portion',
      kulinarik: [],
      speisekategorie: [],
      schwierigkeit: 3,
      kochdauer: 30,
      authorId: 'user-1',
    };

    render(
      <RecipeForm
        recipe={oldRecipe}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={mockUser}
      />
    );

    await waitFor(() => {
      // Should convert strings to objects and display correctly
      const ingredientInputs = screen.getAllByPlaceholderText(/Zutat/);
      expect(ingredientInputs.length).toBe(2);
      expect(ingredientInputs[0].value).toBe('200g Mehl');
      expect(ingredientInputs[1].value).toBe('100ml Milch');
    });
  });
});

describe('RecipeForm - Private Checkbox', () => {
  const mockOnSave = jest.fn();
  const mockOnCancel = jest.fn();
  const { isCurrentUserAdmin } = require('../utils/userManagement');

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('shows private checkbox for admin users', async () => {
    // Mock admin user
    isCurrentUserAdmin.mockReturnValue(true);
    
    const adminUser = {
      id: 'admin-1',
      vorname: 'Admin',
      nachname: 'User',
      email: 'admin@example.com',
      role: 'admin',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={adminUser}
      />
    );

    // Wait for component to load
    await waitFor(() => {
      expect(screen.getByText(/Entwurf:/i)).toBeInTheDocument();
    });
    
    // Check that checkbox exists using aria-label
    const draftCheckbox = screen.getByRole('checkbox', { name: /Rezept als Entwurf markieren/i });
    expect(draftCheckbox).toBeInTheDocument();
    expect(draftCheckbox).not.toBeChecked();
  });

  test('does not show private checkbox for non-admin users', () => {
    // Mock non-admin user
    isCurrentUserAdmin.mockReturnValue(false);
    
    const regularUser = {
      id: 'user-1',
      vorname: 'Regular',
      nachname: 'User',
      email: 'user@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    // Private checkbox should not be visible
    expect(screen.queryByText(/Entwurf:/i)).not.toBeInTheDocument();
  });

  test('loads isPrivate value from existing recipe', async () => {
    // Mock admin user
    isCurrentUserAdmin.mockReturnValue(true);
    
    const adminUser = {
      id: 'admin-1',
      vorname: 'Admin',
      nachname: 'User',
      email: 'admin@example.com',
      role: 'admin',
    };

    const privateRecipe = {
      id: 'test-private',
      title: 'Private Recipe',
      ingredients: ['Test ingredient'],
      steps: ['Test step'],
      portionen: 4,
      portionUnitId: 'portion',
      kulinarik: [],
      speisekategorie: [],
      schwierigkeit: 3,
      kochdauer: 30,
      authorId: 'admin-1',
      isPrivate: true,
    };

    render(
      <RecipeForm
        recipe={privateRecipe}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={adminUser}
      />
    );

    await waitFor(() => {
      const draftCheckbox = screen.getByRole('checkbox', { name: /Rezept als Entwurf markieren/i });
      expect(draftCheckbox).toBeChecked();
    });
  });

  test('saves isPrivate value when submitting form', async () => {
    // Mock admin user
    isCurrentUserAdmin.mockReturnValue(true);
    
    const adminUser = {
      id: 'admin-1',
      vorname: 'Admin',
      nachname: 'User',
      email: 'admin@example.com',
      role: 'admin',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={adminUser}
      />
    );

    // Fill in required fields
    fireEvent.change(screen.getByLabelText('Rezepttitel *'), {
      target: { value: 'Test Private Recipe' },
    });

    fireEvent.change(screen.getByPlaceholderText('Zutat 1'), { target: { value: 'Test Zutat' } });
    fireEvent.change(screen.getByPlaceholderText('Schritt 1'), { target: { value: 'Test Schritt' } });

    // Check the draft checkbox using aria-label
    await waitFor(() => {
      const draftCheckbox = screen.getByRole('checkbox', { name: /Rezept als Entwurf markieren/i });
      fireEvent.click(draftCheckbox);
      expect(draftCheckbox).toBeChecked();
    });

    // Select a required category
    const speisekategorieSelect = screen.getByLabelText('Speisekategorie (Mehrfachauswahl möglich)');
    await waitFor(() => expect(speisekategorieSelect.options.length).toBeGreaterThan(0));
    speisekategorieSelect.options[0].selected = true;
    fireEvent.change(speisekategorieSelect);

    // Submit form
    fireEvent.submit(document.querySelector('.recipe-form'));

    // Check that onSave was called with isPrivate set to true
    await waitFor(() => expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Test Private Recipe',
        isPrivate: true,
      })
    ));
  });

  test('defaults isPrivate to false for new recipes', async () => {
    // Mock admin user
    isCurrentUserAdmin.mockReturnValue(true);
    
    const adminUser = {
      id: 'admin-1',
      vorname: 'Admin',
      nachname: 'User',
      email: 'admin@example.com',
      role: 'admin',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={adminUser}
      />
    );

    // Fill in required fields
    fireEvent.change(screen.getByLabelText('Rezepttitel *'), {
      target: { value: 'Test Recipe' },
    });

    fireEvent.change(screen.getByPlaceholderText('Zutat 1'), { target: { value: 'Test Zutat' } });
    fireEvent.change(screen.getByPlaceholderText('Schritt 1'), { target: { value: 'Test Schritt' } });

    // Submit form without checking the private checkbox
    // Select a required category
    const speisekategorieSelect = screen.getByLabelText('Speisekategorie (Mehrfachauswahl möglich)');
    await waitFor(() => expect(speisekategorieSelect.options.length).toBeGreaterThan(0));
    speisekategorieSelect.options[0].selected = true;
    fireEvent.change(speisekategorieSelect);

    fireEvent.submit(document.querySelector('.recipe-form'));

    // Check that onSave was called with isPrivate set to false
    await waitFor(() => expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Test Recipe',
        isPrivate: false,
      })
    ));
  });
});

describe('RecipeForm - AI OCR Limit', () => {
  const mockOnSave = jest.fn();
  const mockOnCancel = jest.fn();
  const { getUserAiOcrScanCount } = require('../utils/userManagement');

  const userWithPermissions = {
    id: 'user-1',
    vorname: 'Regular',
    nachname: 'User',
    email: 'user@example.com',
    role: 'edit',
    webimport: true,
    fotoscan: true,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('webimport and scan buttons are enabled when AI OCR count < 20', async () => {
    getUserAiOcrScanCount.mockResolvedValue(5);

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={userWithPermissions}
      />
    );

    await waitFor(() => {
      const webimportBtn = screen.getByRole('button', { name: 'Webimport' });
      expect(webimportBtn).not.toBeDisabled();
    });
  });

  test('webimport button is disabled when AI OCR count >= 20', async () => {
    getUserAiOcrScanCount.mockResolvedValue(20);

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={userWithPermissions}
      />
    );

    await waitFor(() => {
      const webimportBtn = screen.getByRole('button', { name: 'Webimport' });
      expect(webimportBtn).toBeDisabled();
    });
  });

  test('webimport button is disabled when AI OCR count > 20', async () => {
    getUserAiOcrScanCount.mockResolvedValue(25);

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={userWithPermissions}
      />
    );

    await waitFor(() => {
      const webimportBtn = screen.getByRole('button', { name: 'Webimport' });
      expect(webimportBtn).toBeDisabled();
    });
  });

  test('limit info text is not shown when AI OCR count >= 20', async () => {
    getUserAiOcrScanCount.mockResolvedValue(20);

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={userWithPermissions}
      />
    );

    await waitFor(() => {
      expect(getUserAiOcrScanCount).toHaveBeenCalled();
    });

    expect(screen.queryByText(/KI-OCR Limit/)).not.toBeInTheDocument();
  });

  test('disabled webimport button shows tooltip with limit reason', async () => {
    getUserAiOcrScanCount.mockResolvedValue(20);

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={userWithPermissions}
      />
    );

    await waitFor(() => {
      const webimportBtn = screen.getByRole('button', { name: 'Webimport' });
      expect(webimportBtn).toHaveAttribute('title', expect.stringContaining('KI-OCR Tageslimit'));
    });
  });

  test('scan button shows disabled state when AI OCR count >= 20', async () => {
    getUserAiOcrScanCount.mockResolvedValue(20);

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={userWithPermissions}
      />
    );

    await waitFor(() => {
      const scanLabel = screen.getByRole('button', { name: 'Fotoscan' });
      expect(scanLabel).toBeDisabled();
    });
  });

  const moderatorWithPermissions = {
    ...userWithPermissions,
    id: 'moderator-1',
    role: 'moderator',
  };

  test('webimport button stays enabled for moderator at count 20 (raised to 50/day)', async () => {
    getUserAiOcrScanCount.mockResolvedValue(20);

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={moderatorWithPermissions}
      />
    );

    await waitFor(() => {
      expect(getUserAiOcrScanCount).toHaveBeenCalled();
    });

    const webimportBtn = screen.getByRole('button', { name: 'Webimport' });
    expect(webimportBtn).not.toBeDisabled();
  });

  test('webimport button is disabled for moderator once count reaches 50', async () => {
    getUserAiOcrScanCount.mockResolvedValue(50);

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={moderatorWithPermissions}
      />
    );

    await waitFor(() => {
      const webimportBtn = screen.getByRole('button', { name: 'Webimport' });
      expect(webimportBtn).toBeDisabled();
      expect(webimportBtn).toHaveAttribute('title', expect.stringContaining('(50/Tag)'));
    });
  });
});

describe('RecipeForm - Signature Sentence', () => {
  const mockOnSave = jest.fn();
  const mockOnCancel = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('appends signature sentence as last step for new recipe', async () => {
    const userWithSignature = {
      id: 'user-1',
      vorname: 'John',
      nachname: 'Doe',
      email: 'john@example.com',
      role: 'edit',
      signatureSatz: 'Guten Appetit!',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={userWithSignature}
      />
    );

    fireEvent.change(screen.getByLabelText('Rezepttitel *'), {
      target: { value: 'Test Recipe' },
    });

    // Fill in a required ingredient
    fireEvent.change(screen.getByPlaceholderText('Zutat 1'), { target: { value: 'Test Zutat' } });

    const stepInputs = screen.getAllByPlaceholderText(/Schritt/);
    fireEvent.change(stepInputs[0], { target: { value: 'Erster Schritt' } });

    // Select a required category
    const speisekategorieSelect = screen.getByLabelText('Speisekategorie (Mehrfachauswahl möglich)');
    await waitFor(() => expect(speisekategorieSelect.options.length).toBeGreaterThan(0));
    speisekategorieSelect.options[0].selected = true;
    fireEvent.change(speisekategorieSelect);

    fireEvent.submit(document.querySelector('.recipe-form'));

    // Object format (not plain strings) once a signature step is present -
    // it carries isAuthorSignature so it can be recognized and skipped by
    // features that rewrite step text (e.g. "Zubereitungsschritte umformulieren").
    await waitFor(() => expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        steps: [
          { type: 'step', text: 'Erster Schritt' },
          { type: 'step', text: 'Guten Appetit!', isAuthorSignature: true },
        ],
      })
    ));
  });

  test('appends signature sentence when saving an own existing recipe that has none yet', async () => {
    const userWithSignature = {
      id: 'user-1',
      vorname: 'John',
      nachname: 'Doe',
      email: 'john@example.com',
      role: 'edit',
      signatureSatz: 'Guten Appetit!',
    };

    const existingRecipe = {
      id: 'recipe-1',
      title: 'Existing Recipe',
      ingredients: ['Zutat 1'],
      steps: ['Bestehender Schritt'],
      authorId: 'user-1',
      speisekategorie: ['Main Course'],
    };

    render(
      <RecipeForm
        recipe={existingRecipe}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={userWithSignature}
      />
    );

    fireEvent.submit(document.querySelector('.recipe-form'));

    await waitFor(() => expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'recipe-1',
        steps: [
          { type: 'step', text: 'Bestehender Schritt' },
          { type: 'step', text: 'Guten Appetit!', isAuthorSignature: true },
        ],
      })
    ));
  });

  test('does not append own signature sentence to a recipe authored by someone else', async () => {
    const userWithSignature = {
      id: 'user-1',
      vorname: 'John',
      nachname: 'Doe',
      email: 'john@example.com',
      role: 'edit',
      signatureSatz: 'Guten Appetit!',
    };

    const foreignRecipe = {
      id: 'recipe-2',
      title: 'Fremdes Rezept',
      ingredients: ['Zutat 1'],
      steps: ['Fremder Schritt'],
      authorId: 'user-2',
      speisekategorie: ['Main Course'],
    };

    render(
      <RecipeForm
        recipe={foreignRecipe}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={userWithSignature}
      />
    );

    fireEvent.submit(document.querySelector('.recipe-form'));

    await waitFor(() => expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        steps: ['Fremder Schritt'],
      })
    ));
  });

  test('marks an unflagged step matching the signature sentence instead of appending it twice', async () => {
    const userWithSignature = {
      id: 'user-1',
      vorname: 'John',
      nachname: 'Doe',
      email: 'john@example.com',
      role: 'edit',
      signatureSatz: 'Guten Appetit!',
    };

    // Saved before signature steps were flagged: the sentence is a plain string.
    const legacyRecipe = {
      id: 'recipe-1',
      title: 'Altes Rezept',
      ingredients: ['Zutat 1'],
      steps: ['Bestehender Schritt', 'Guten Appetit!'],
      authorId: 'user-1',
      speisekategorie: ['Main Course'],
    };

    render(
      <RecipeForm
        recipe={legacyRecipe}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={userWithSignature}
      />
    );

    fireEvent.submit(document.querySelector('.recipe-form'));

    await waitFor(() => expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        steps: [
          { type: 'step', text: 'Bestehender Schritt' },
          { type: 'step', text: 'Guten Appetit!', isAuthorSignature: true },
        ],
      })
    ));
  });

  test('appends signature sentence when creating a version of a recipe without one', async () => {
    const userWithSignature = {
      id: 'user-1',
      vorname: 'John',
      nachname: 'Doe',
      email: 'john@example.com',
      role: 'edit',
      signatureSatz: 'Guten Appetit!',
    };

    const parentRecipe = {
      id: 'recipe-3',
      title: 'Original',
      ingredients: ['Zutat 1'],
      steps: ['Original-Schritt'],
      authorId: 'user-2',
      speisekategorie: ['Main Course'],
    };

    render(
      <RecipeForm
        recipe={parentRecipe}
        isCreatingVersion
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={userWithSignature}
      />
    );

    fireEvent.submit(document.querySelector('.recipe-form'));

    // The version belongs to the current user (authorId), so their signature applies.
    await waitFor(() => expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        authorId: 'user-1',
        steps: [
          { type: 'step', text: 'Original-Schritt' },
          { type: 'step', text: 'Guten Appetit!', isAuthorSignature: true },
        ],
      })
    ));
  });

  test('does not append signature sentence when user has no signatureSatz', async () => {
    const userWithoutSignature = {
      id: 'user-1',
      vorname: 'John',
      nachname: 'Doe',
      email: 'john@example.com',
      role: 'edit',
    };

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={userWithoutSignature}
      />
    );

    fireEvent.change(screen.getByLabelText('Rezepttitel *'), {
      target: { value: 'Test Recipe' },
    });

    // Fill in a required ingredient
    fireEvent.change(screen.getByPlaceholderText('Zutat 1'), { target: { value: 'Test Zutat' } });

    const stepInputs = screen.getAllByPlaceholderText(/Schritt/);
    fireEvent.change(stepInputs[0], { target: { value: 'Only Step' } });

    // Select a required category
    const speisekategorieSelect = screen.getByLabelText('Speisekategorie (Mehrfachauswahl möglich)');
    await waitFor(() => expect(speisekategorieSelect.options.length).toBeGreaterThan(0));
    speisekategorieSelect.options[0].selected = true;
    fireEvent.change(speisekategorieSelect);

    fireEvent.submit(document.querySelector('.recipe-form'));

    await waitFor(() => expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        steps: ['Only Step'],
      })
    ));
  });

  test('appends signature sentence when reviewing a pending web import (isTemp)', async () => {
    const userWithSignature = {
      id: 'user-1',
      vorname: 'John',
      nachname: 'Doe',
      email: 'john@example.com',
      role: 'edit',
      signatureSatz: 'Guten Appetit!',
    };

    const tempImportRecipe = {
      id: 'temp-1',
      title: 'Importiertes Rezept',
      ingredients: ['Zutat 1'],
      steps: ['Importierter Schritt'],
      authorId: 'user-1',
      speisekategorie: ['Main Course'],
      isTemp: true,
    };

    render(
      <RecipeForm
        recipe={tempImportRecipe}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={userWithSignature}
      />
    );

    fireEvent.submit(document.querySelector('.recipe-form'));

    await waitFor(() => expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        steps: [
          { type: 'step', text: 'Importierter Schritt' },
          { type: 'step', text: 'Guten Appetit!', isAuthorSignature: true },
        ],
      })
    ));
  });

  test('does not rephrase the flagged signature step, and preserves object format on re-save', async () => {
    const userWithSignature = {
      id: 'user-1',
      vorname: 'John',
      nachname: 'Doe',
      email: 'john@example.com',
      role: 'edit',
      signatureSatz: 'Guten Appetit!',
    };

    const recipeWithFlaggedSignature = {
      id: 'recipe-1',
      title: 'Existing Recipe',
      ingredients: ['Zutat 1'],
      steps: [
        { type: 'step', text: 'Bestehender Schritt' },
        { type: 'step', text: 'Guten Appetit!', isAuthorSignature: true },
      ],
      authorId: 'user-1',
      speisekategorie: ['Main Course'],
    };

    render(
      <RecipeForm
        recipe={recipeWithFlaggedSignature}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={userWithSignature}
      />
    );

    fireEvent.submit(document.querySelector('.recipe-form'));

    // A recipe that already has a flagged signature step gets no second one,
    // and the flagged step survives a resave unchanged, object format included.
    await waitFor(() => expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        steps: [
          { type: 'step', text: 'Bestehender Schritt' },
          { type: 'step', text: 'Guten Appetit!', isAuthorSignature: true },
        ],
      })
    ));
  });
});

describe('RecipeForm - Rephrase Steps Button', () => {
  const mockOnSave = jest.fn();
  const mockOnCancel = jest.fn();
  const mockUser = { id: 'user-1', vorname: 'Test', nachname: 'User' };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('is hidden when there is no step text to rephrase', () => {
    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={mockUser}
      />
    );

    expect(screen.queryByTitle(/Zubereitungsschritte per KI umformulieren/)).not.toBeInTheDocument();
  });

  test('appears once a step has text, and only sends non-empty, non-signature step texts', async () => {
    rephraseRecipeSteps.mockResolvedValue(['Schneide die Zwiebel fein.', 'Brate sie glasig an.']);

    const recipeWithSignature = {
      id: 'recipe-1',
      title: 'Zwiebelsuppe',
      ingredients: ['1 Zwiebel'],
      steps: [
        { type: 'step', text: 'Zwiebel schneiden' },
        { type: 'step', text: 'Anbraten' },
        { type: 'step', text: 'Guten Appetit!', isAuthorSignature: true },
      ],
      authorId: 'user-1',
      speisekategorie: ['Main Course'],
    };

    render(
      <RecipeForm
        recipe={recipeWithSignature}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={mockUser}
      />
    );

    const rephraseButton = screen.getByTitle(/Zubereitungsschritte per KI umformulieren/);
    fireEvent.click(rephraseButton);

    await waitFor(() => expect(rephraseRecipeSteps).toHaveBeenCalledWith([
      'Zwiebel schneiden',
      'Anbraten',
    ]));

    // Rephrased texts land back on the two rewritten steps, in order; the
    // flagged signature step is untouched.
    await waitFor(() => {
      expect(screen.getByDisplayValue('Schneide die Zwiebel fein.')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Brate sie glasig an.')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Guten Appetit!')).toBeInTheDocument();
    });
  });

  test('übersetzt die Meldung, wenn die KI nicht geantwortet hat', async () => {
    rephraseRecipeSteps.mockRejectedValue(Object.assign(new Error('Die KI hat nicht geantwortet. Bitte versuche es erneut.'), {
      code: 'functions/unavailable',
    }));
    render(
      <SpracheProvider profilSprache="en" speicher={null}>
        <RecipeForm
          recipe={{ id: 'recipe-1', title: 'Zwiebelsuppe', ingredients: ['1 Zwiebel'], steps: ['Zwiebel schneiden'], authorId: 'user-1' }}
          onSave={mockOnSave}
          onCancel={mockOnCancel}
          currentUser={mockUser}
        />
      </SpracheProvider>
    );

    fireEvent.click(screen.getByTitle(/rephrase/i));

    await waitFor(() => expect(aktuellerHinweis()?.text).toMatch(/: The AI didn’t respond\. Please try again\.$/));
  });

  test('shows a quota message on resource-exhausted and leaves steps unchanged', async () => {
    const quotaError = Object.assign(new Error('Tageslimit für das Umformulieren erreicht (40/40).'), {
      code: 'functions/resource-exhausted',
    });
    rephraseRecipeSteps.mockRejectedValue(quotaError);

    const recipeWithStep = {
      id: 'recipe-1',
      title: 'Zwiebelsuppe',
      ingredients: ['1 Zwiebel'],
      steps: [{ type: 'step', text: 'Zwiebel schneiden' }],
      authorId: 'user-1',
      speisekategorie: ['Main Course'],
    };

    render(
      <RecipeForm
        recipe={recipeWithStep}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={mockUser}
      />
    );

    fireEvent.click(screen.getByTitle(/Zubereitungsschritte per KI umformulieren/));

    await waitFor(() => expect(aktuellerHinweis()?.text).toBe(quotaError.message));
    expect(screen.getByDisplayValue('Zwiebel schneiden')).toBeInTheDocument();
  });
});

describe('RecipeForm - Group Assignment Indicator', () => {
  const mockOnSave = jest.fn();
  const mockOnCancel = jest.fn();

  const mockGroups = [
    { id: 'public-1', name: 'Öffentlich', type: 'public' },
    { id: 'private-1', name: 'Familie', type: 'private' },
  ];

  const mockUser = { id: 'user-1', vorname: 'Test', nachname: 'User' };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('does not show group assignment banner for new recipes (banner removed)', () => {
    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={mockUser}
        groups={mockGroups}
        activeGroupId={null}
      />
    );

    expect(screen.queryByText(/Wird in Liste/i)).not.toBeInTheDocument();
  });

  test('does not show group assignment banner when activeGroupId is a private group', () => {
    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={mockUser}
        groups={mockGroups}
        activeGroupId="private-1"
      />
    );

    expect(screen.queryByText(/Wird in Liste/i)).not.toBeInTheDocument();
  });

  test('does not show group indicator when editing an existing recipe', () => {
    const existingRecipe = { id: 'r1', title: 'Existing', ingredients: [], steps: [] };
    render(
      <RecipeForm
        recipe={existingRecipe}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={mockUser}
        groups={mockGroups}
        activeGroupId={null}
      />
    );

    expect(screen.queryByText(/Wird in Liste/i)).not.toBeInTheDocument();
  });

  test('does not show group indicator when creating a version', () => {
    const existingRecipe = { id: 'r1', title: 'Existing', ingredients: [], steps: [] };
    render(
      <RecipeForm
        recipe={existingRecipe}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={mockUser}
        groups={mockGroups}
        activeGroupId={null}
        isCreatingVersion={true}
      />
    );

    expect(screen.queryByText(/Wird in Liste/i)).not.toBeInTheDocument();
  });

  test('does not show group assignment banner when groups list is empty', () => {
    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={mockUser}
        groups={[]}
        activeGroupId={null}
      />
    );

    expect(screen.queryByText(/Wird in Liste/i)).not.toBeInTheDocument();
  });
});

describe('RecipeForm - Private List Selector', () => {
  const mockOnSave = jest.fn();
  const mockOnCancel = jest.fn();

  const mockGroups = [
    { id: 'public-1', name: 'Öffentlich', type: 'public' },
    { id: 'private-1', name: 'Familie', type: 'private' },
    { id: 'private-2', name: 'Arbeit', type: 'private' },
  ];

  const mockPrivateLists = [
    { id: 'private-1', name: 'Familie', type: 'private' },
    { id: 'private-2', name: 'Arbeit', type: 'private' },
  ];

  const mockUser = { id: 'user-1', vorname: 'Test', nachname: 'User' };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('does not show private list selector when no private lists exist', () => {
    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={mockUser}
        groups={mockGroups}
        privateLists={[]}
        activeGroupId={null}
      />
    );

    expect(screen.queryByLabelText('Private Liste:')).not.toBeInTheDocument();
  });

  test('shows private list selector when private lists are available for new recipe', () => {
    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={mockUser}
        groups={mockGroups}
        privateLists={mockPrivateLists}
        activeGroupId={null}
      />
    );

    const selector = screen.getByLabelText('Private Liste:');
    expect(selector).toBeInTheDocument();
    expect(screen.getByText('Familie')).toBeInTheDocument();
    expect(screen.getByText('Arbeit')).toBeInTheDocument();
  });

  test('private list selector has a default empty option', () => {
    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={mockUser}
        groups={mockGroups}
        privateLists={mockPrivateLists}
        activeGroupId={null}
      />
    );

    const selector = screen.getByLabelText('Private Liste:');
    expect(selector.value).toBe('');
    expect(screen.getByText(/Keine \(öffentlich\)/i)).toBeInTheDocument();
  });

  test('does not show private list selector when editing an existing recipe', () => {
    const existingRecipe = { id: 'r1', title: 'Existing', ingredients: [], steps: [] };
    render(
      <RecipeForm
        recipe={existingRecipe}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={mockUser}
        groups={mockGroups}
        privateLists={mockPrivateLists}
        activeGroupId={null}
      />
    );

    expect(screen.queryByLabelText('Private Liste:')).not.toBeInTheDocument();
  });

  test('does not show private list selector when creating a version', () => {
    const existingRecipe = { id: 'r1', title: 'Existing', ingredients: [], steps: [] };
    render(
      <RecipeForm
        recipe={existingRecipe}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={mockUser}
        groups={mockGroups}
        privateLists={mockPrivateLists}
        activeGroupId={null}
        isCreatingVersion={true}
      />
    );

    expect(screen.queryByLabelText('Private Liste:')).not.toBeInTheDocument();
  });

  test('selector value updates when a private list is selected', () => {
    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={mockUser}
        groups={mockGroups}
        privateLists={mockPrivateLists}
        activeGroupId={null}
      />
    );

    const selector = screen.getByLabelText('Private Liste:');
    expect(selector.value).toBe('');

    // Select a private list
    fireEvent.change(selector, { target: { value: 'private-1' } });

    // Selector should show the selected list
    expect(selector.value).toBe('private-1');
  });

  test('pre-selects private list matching activeGroupId', async () => {
    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={mockUser}
        groups={mockGroups}
        privateLists={mockPrivateLists}
        activeGroupId="private-1"
      />
    );

    await waitFor(() => {
      const selector = screen.getByLabelText('Private Liste:');
      expect(selector.value).toBe('private-1');
    });
  });

  test('renders private list and import/scan controls inside recipe form above title for new recipes', () => {
    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={{ ...mockUser, webimport: true, fotoscan: true, recipeImport: true }}
        groups={mockGroups}
        privateLists={mockPrivateLists}
        activeGroupId={null}
      />
    );

    const form = document.querySelector('.recipe-form');
    const titleInput = screen.getByLabelText('Rezepttitel *');
    const privateListSelector = screen.getByLabelText('Private Liste:');
    const webImportButton = screen.getByTitle('Rezept von Website importieren');
    const ocrScanButton = screen.getByTitle('Rezept mit Kamera scannen');
    const importButton = screen.getByTitle('Rezept aus externer Quelle importieren');

    expect(form).toContainElement(privateListSelector);
    expect(form).toContainElement(webImportButton);
    expect(form).toContainElement(ocrScanButton);
    expect(form).toContainElement(importButton);

    // Symbol und Text, in einer eigenen Reihe (Entscheidung vom 01.01.2027)
    expect([...importButton.parentElement.querySelectorAll('button')].map((knopf) => knopf.lastChild.textContent))
      .toEqual(['Webimport', 'Fotoscan', 'Import']);

    const toolbar = privateListSelector.closest('.recipe-form-toolbar');
    expect(toolbar).toBeInTheDocument();
    expect(toolbar.compareDocumentPosition(titleInput) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});

describe('RecipeForm - Saving Loading State', () => {
  const mockOnSave = jest.fn();
  const mockOnCancel = jest.fn();

  const regularUser = {
    id: 'user-1',
    vorname: 'Regular',
    nachname: 'User',
    email: 'user@example.com',
    role: 'edit',
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  const fillRequiredFields = async () => {
    fireEvent.change(screen.getByLabelText('Rezepttitel *'), {
      target: { value: 'Test Rezept' },
    });
    fireEvent.change(screen.getByPlaceholderText('Zutat 1'), { target: { value: 'Test Zutat' } });
    fireEvent.change(screen.getByPlaceholderText('Schritt 1'), { target: { value: 'Test Schritt' } });
    const speisekategorieSelect = screen.getByLabelText('Speisekategorie (Mehrfachauswahl möglich)');
    await waitFor(() => expect(speisekategorieSelect.options.length).toBeGreaterThan(0));
    speisekategorieSelect.options[0].selected = true;
    fireEvent.change(speisekategorieSelect);
  };

  test('shows loading overlay while saving', async () => {
    let resolveSave;
    mockOnSave.mockReturnValue(new Promise(resolve => { resolveSave = resolve; }));

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    await fillRequiredFields();

    expect(document.querySelector('.saving-overlay')).not.toBeInTheDocument();

    fireEvent.submit(document.querySelector('.recipe-form'));

    await waitFor(() => {
      expect(document.querySelector('.saving-overlay')).toBeInTheDocument();
    });

    // Three dots should be rendered
    expect(document.querySelectorAll('.saving-overlay-dot')).toHaveLength(3);

    // Overlay disappears after save completes
    await act(async () => { resolveSave(); });

    await waitFor(() => {
      expect(document.querySelector('.saving-overlay')).not.toBeInTheDocument();
    });
  });

  test('disables save FAB button while saving', async () => {
    let resolveSave;
    mockOnSave.mockReturnValue(new Promise(resolve => { resolveSave = resolve; }));

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    await fillRequiredFields();

    const fabButton = document.querySelector('.save-fab-button');
    expect(fabButton).not.toBeDisabled();

    fireEvent.submit(document.querySelector('.recipe-form'));

    await waitFor(() => {
      expect(fabButton).toBeDisabled();
    });

    await act(async () => { resolveSave(); });

    await waitFor(() => {
      expect(fabButton).not.toBeDisabled();
    });
  });

  test('prevents duplicate save calls when already saving', async () => {
    let resolveSave;
    mockOnSave.mockReturnValue(new Promise(resolve => { resolveSave = resolve; }));

    render(
      <RecipeForm
        recipe={null}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        currentUser={regularUser}
      />
    );

    await fillRequiredFields();

    // Submit the form twice
    fireEvent.submit(document.querySelector('.recipe-form'));
    await waitFor(() => expect(document.querySelector('.saving-overlay')).toBeInTheDocument());
    fireEvent.submit(document.querySelector('.recipe-form'));

    await act(async () => { resolveSave(); });

    // onSave should only be called once despite two submits
    await waitFor(() => expect(mockOnSave).toHaveBeenCalledTimes(1));
  });
});

describe('RecipeForm - Mehrere Fotos auf einmal hochladen', () => {
  const { uploadRecipeImage, uploadRecipeThumbnail } = jest.requireMock('../utils/storageUtils');
  const { generateThumbnailBlob, analyzeImageBrightness } = jest.requireMock('../utils/imageUtils');
  const user = { id: 'user-1', vorname: 'A', nachname: 'B', email: 'a@example.com', role: 'edit' };
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  beforeEach(() => {
    jest.clearAllMocks();
    URL.createObjectURL = jest.fn(() => 'blob:mock');
    URL.revokeObjectURL = jest.fn();
    generateThumbnailBlob.mockImplementation(() => Promise.resolve(null));
    uploadRecipeThumbnail.mockImplementation(() => Promise.resolve(null));
    analyzeImageBrightness.mockImplementation(() => Promise.resolve({ isBright: false }));
  });

  afterEach(() => {
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
  });

  const makeFile = (name) => new File(['x'], name, { type: 'image/jpeg' });

  test('Bild-Input erlaubt Mehrfachauswahl im nativen Fotopicker', () => {
    render(<RecipeForm recipe={null} onSave={jest.fn()} onCancel={jest.fn()} currentUser={user} />);
    const input = document.getElementById('imageFile');
    expect(input).toHaveAttribute('type', 'file');
    expect(input).toHaveAttribute('accept', 'image/*');
    expect(input).toHaveAttribute('multiple');
  });

  test('lädt alle gewählten Fotos hoch, behält die Auswahlreihenfolge und macht das erste zum Standardbild', async () => {
    // Das erste Foto braucht am längsten – die Reihenfolge darf trotzdem nicht kippen.
    uploadRecipeImage.mockImplementation((file) => new Promise((resolve) => {
      setTimeout(() => resolve(`https://img/${file.name}`), file.name === 'a.jpg' ? 30 : 0);
    }));
    render(<RecipeForm recipe={null} onSave={jest.fn()} onCancel={jest.fn()} currentUser={user} />);

    const input = document.getElementById('imageFile');
    fireEvent.change(input, { target: { files: [makeFile('a.jpg'), makeFile('b.jpg'), makeFile('c.jpg'), makeFile('d.jpg')] } });

    await waitFor(() => expect(screen.getAllByAltText(/^Rezeptbild \d+$/)).toHaveLength(4));
    expect(uploadRecipeImage).toHaveBeenCalledTimes(4);
    const srcs = screen.getAllByAltText(/^Rezeptbild \d+$/).map((img) => img.getAttribute('src'));
    expect(srcs).toEqual(['https://img/a.jpg', 'https://img/b.jpg', 'https://img/c.jpg', 'https://img/d.jpg']);
    const defaults = document.querySelectorAll('.multi-image-item--default img');
    expect(defaults).toHaveLength(1);
    expect(defaults[0]).toHaveAttribute('src', 'https://img/a.jpg');
    expect(aktuellerHinweis()).toBeNull();
    await waitFor(() => expect(input).not.toBeDisabled());
  });

  test('ein fehlgeschlagenes Foto hält die übrigen nicht auf und wird einmal gemeldet', async () => {
    uploadRecipeImage.mockImplementation((file) => (
      file.name === 'b.jpg'
        ? Promise.reject(new Error('zu groß'))
        : Promise.resolve(`https://img/${file.name}`)
    ));
    render(<RecipeForm recipe={null} onSave={jest.fn()} onCancel={jest.fn()} currentUser={user} />);

    fireEvent.change(document.getElementById('imageFile'), {
      target: { files: [makeFile('a.jpg'), makeFile('b.jpg'), makeFile('c.jpg')] },
    });

    // Einzahl seit Mehrsprachigkeit PR 6h („1 von 3 Bildern konnte …“)
    await waitFor(() => expect(aktuellerHinweis()?.text).toBe('1 von 3 Bildern konnte nicht hochgeladen werden: zu groß'));
    const srcs = screen.getAllByAltText(/^Rezeptbild \d+$/).map((img) => img.getAttribute('src'));
    expect(srcs).toEqual(['https://img/a.jpg', 'https://img/c.jpg']);
  });

  // Tech-Check P56: Gespeicherte Fotos löscht nur der Server, die App nur, was nie gespeichert wurde. Wann ein abgebrochenes Formular so weit
  // ist, entscheidet useUngespeicherteEingaben.js: Bis dahin lassen sich seine Eingaben samt Fotos zurückholen (Tech-Check P73)
  test('verworfen gehen hochgeladene Fotos wieder, gespeichert bleiben sie', async () => {
    const { deleteRecipeImage } = jest.requireMock('../utils/storageUtils');
    const rezept = { id: 'r1', title: 'Suppe', authorId: 'user-1', speisekategorie: ['Dessert'], ingredients: ['Mehl'], steps: ['Kochen'] };
    const onSave = jest.fn(() => Promise.resolve());
    let ungespeichert;
    const eingaben = { lies: () => undefined, melde: (stand) => { ungespeichert = stand; } };
    uploadRecipeImage.mockImplementation((file) => Promise.resolve(`https://img/${file.name}`));
    const hochladen = async () => {
      const ansicht = render(<RecipeForm recipe={rezept} onSave={onSave} onCancel={jest.fn()} currentUser={user} eingaben={eingaben} />);
      fireEvent.change(document.getElementById('imageFile'), { target: { files: [makeFile('a.jpg')] } });
      expect(await screen.findByAltText('Rezeptbild 1')).toHaveAttribute('src', 'https://img/a.jpg');
      return ansicht;
    };

    (await hochladen()).unmount();
    expect(deleteRecipeImage).not.toHaveBeenCalled();
    ungespeichert.raeumeAuf();
    expect(deleteRecipeImage.mock.calls).toEqual([['https://img/a.jpg']]);

    deleteRecipeImage.mockClear();
    const ansicht = await hochladen();
    fireEvent.submit(document.querySelector('.recipe-form'));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0][0].images.map((bild) => bild.url)).toEqual(['https://img/a.jpg']);
    ansicht.unmount();
    ungespeichert?.raeumeAuf();
    expect(deleteRecipeImage).not.toHaveBeenCalled();
  });

  // Tech-Check P57: Wer während des Hochladens speicherte, verlor das Foto ohne Meldung
  describe('speichern, während ein Foto noch hochlädt', () => {
    const rezept = { id: 'r1', title: 'Suppe', authorId: 'user-1', speisekategorie: ['Dessert'], ingredients: ['Mehl'], steps: ['Kochen'] };
    let fertig;
    let onSave;
    let ansicht;

    beforeEach(async () => {
      onSave = jest.fn(() => Promise.resolve());
      uploadRecipeImage.mockImplementation(() => new Promise((resolve, reject) => { fertig = { resolve, reject }; }));
      ansicht = render(<RecipeForm recipe={rezept} onSave={onSave} onCancel={jest.fn()} currentUser={user} />);
      fireEvent.change(document.getElementById('imageFile'), { target: { files: [makeFile('a.jpg')] } });
      fireEvent.submit(document.querySelector('.recipe-form'));
      await act(async () => {});
    });

    test('wartet auf das Foto und speichert dann von selbst', async () => {
      expect(document.querySelectorAll('.multi-image-item--laedt')).toHaveLength(1);
      expect(screen.getByRole('status')).toHaveTextContent('Hochladen...');
      expect(screen.getByRole('alertdialog', { name: 'Foto lädt noch hoch' })).toBeInTheDocument();
      expect(onSave).not.toHaveBeenCalled();

      await act(async () => fertig.resolve('https://img/a.jpg'));
      await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
      expect(onSave.mock.calls[0][0].images.map((bild) => bild.url)).toEqual(['https://img/a.jpg']);
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
      expect(document.querySelector('.multi-image-item--laedt')).toBeNull();
    });

    test('„Ohne das Foto speichern“ speichert sofort, das Foto bleibt nicht liegen', async () => {
      const { deleteRecipeImage } = jest.requireMock('../utils/storageUtils');
      fireEvent.click(screen.getByRole('button', { name: 'Ohne das Foto speichern' }));
      await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
      expect(onSave.mock.calls[0][0].images).toEqual([]);

      ansicht.unmount();
      await act(async () => fertig.resolve('https://img/a.jpg'));
      expect(deleteRecipeImage).toHaveBeenCalledWith('https://img/a.jpg');
    });

    test('scheitert das Foto, bleibt das Formular offen und nichts ist gespeichert', async () => {
      await act(async () => fertig.reject(new Error('zu groß')));
      expect(aktuellerHinweis().text).toBe('zu groß');
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
      expect(onSave).not.toHaveBeenCalled();
    });

    test('Abbrechen lässt weiter bearbeiten, gespeichert wird nicht von selbst', async () => {
      fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Abbrechen' }));
      await act(async () => fertig.resolve('https://img/a.jpg'));
      expect(screen.getByAltText('Rezeptbild 1')).toHaveAttribute('src', 'https://img/a.jpg');
      expect(onSave).not.toHaveBeenCalled();
    });
  });
});

describe('RecipeForm in anderer Sprache (Mehrsprachigkeit PR 6h)', () => {
  const nutzer = { id: 'user-1', vorname: 'Regular', nachname: 'User', email: 'user@example.com', role: 'edit' };
  // Übersetzungen der Auswahllisten wie in settings/app.listenUebersetzungen (PR 5)
  const listen = {
    mealCategories: [{ wert: 'Dessert', en: 'Sweet course', fr: 'Douceur' }],
    cuisineTypes: [{ wert: 'Thai', en: 'Thai food', fr: 'Thaï' }],
    portionUnits: [{ wert: 'portion', en: { einzahl: 'serving', mehrzahl: 'servings' }, fr: { einzahl: 'part', mehrzahl: 'parts' } }],
  };
  const nudelsalat = {
    id: 'r1',
    title: 'Nudelsalat',
    titelUebersetzung: { quelle: 'Nudelsalat', originalSprache: 'de', en: 'Pasta salad', fr: 'Salade de pâtes' },
    ingredients: ['200 g Nudeln'],
    steps: ['Kochen.'],
    speisekategorie: ['Dessert'],
    kulinarik: ['Thai'],
  };
  const zeigeIn = (sprache, props = {}) => render(
    <SpracheProvider profilSprache={sprache} speicher={null} inhalteUebersetzen listenUebersetzungen={listen}>
      <RecipeForm recipe={null} onSave={jest.fn()} onCancel={jest.fn()} currentUser={nutzer} {...props} />
    </SpracheProvider>
  );

  test('Englisch: Listenwerte übersetzt angezeigt, gespeichert bleiben die deutschen Werte', async () => {
    const onSave = jest.fn(() => Promise.resolve());
    zeigeIn('en', { onSave });

    expect(screen.getByRole('heading', { name: 'Add new recipe' })).toBeInTheDocument();
    expect(await screen.findByRole('option', { name: 'serving / servings' })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Recipe title *'), { target: { value: 'Mango sticky rice' } });
    fireEvent.change(screen.getByPlaceholderText('Ingredient 1'), { target: { value: '200 g Reis' } });
    fireEvent.change(screen.getByPlaceholderText('Step 1'), { target: { value: 'Kochen.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sweet course' }));
    fireEvent.click(screen.getByRole('button', { name: 'Thai food' }));
    fireEvent.submit(document.querySelector('.recipe-form'));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0][0]).toEqual(expect.objectContaining({ speisekategorie: ['Dessert'], kulinarik: ['Thai'] }));
  });

  test('Englisch: Hinweis ohne Speisekategorie', async () => {
    zeigeIn('en');
    fireEvent.change(screen.getByLabelText('Recipe title *'), { target: { value: 'Mango sticky rice' } });
    fireEvent.submit(document.querySelector('.recipe-form'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Please select at least one meal category.');
  });

  test('Englisch: Suche nach der Übersetzung findet den Typ und bietet keinen neuen an', async () => {
    zeigeIn('en');
    await screen.findByRole('button', { name: 'Thai food' });
    fireEvent.change(screen.getByPlaceholderText('Search cuisines or meal categories…'), { target: { value: 'thai food' } });
    expect(screen.getByRole('button', { name: 'Thai food' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'thai food' })).not.toBeInTheDocument();
  });

  test('Französisch: eigene Version mit übersetztem Titel, Inhalt bleibt das Original', () => {
    zeigeIn('fr', { recipe: nudelsalat, isCreatingVersion: true });
    expect(screen.getByRole('heading', { name: 'Créer ta propre version' })).toBeInTheDocument();
    expect(screen.getByText('Tu crées une nouvelle version de « Salade de pâtes ».')).toBeInTheDocument();
    expect(screen.getByLabelText('Titre de la recette *')).toHaveValue('Nudelsalat');
    expect(screen.getByDisplayValue('200 g Nudeln')).toBeInTheDocument();
  });

  test('Deutsch: eigene Version nennt den Titel in typografischen Anführungszeichen', () => {
    render(<RecipeForm recipe={nudelsalat} isCreatingVersion onSave={jest.fn()} onCancel={jest.fn()} currentUser={nutzer} />);
    expect(screen.getByText('Du erstellst eine neue Version von „Nudelsalat“.')).toBeInTheDocument();
  });
});

describe('RecipeForm - Bearbeiten mit KI', () => {
  const kiNutzer = { id: 'user-1', vorname: 'Regular', nachname: 'User', role: 'edit', versionDictation: true };
  const rezept = {
    id: 'r1',
    title: 'Pfannkuchen',
    portionen: 4,
    kochdauer: 30,
    ingredients: [
      { type: 'ingredient', text: '200 g Mehl', ingredientID: 'mehl' },
      { type: 'ingredient', text: '50 g Butter' },
    ],
    steps: ['Teig rühren.', 'In Butter ausbacken.'],
    speisekategorie: ['Dessert'],
    authorId: 'user-1',
  };
  const kiAntwort = {
    title: 'Pfannkuchen',
    portionen: 4,
    kochdauer: 30,
    ingredients: [
      { type: 'ingredient', text: '200 g Mehl' },
      { type: 'ingredient', text: '3 Esslöffel Olivenöl' },
    ],
    steps: [
      { type: 'step', text: 'Teig rühren.' },
      { type: 'step', text: 'In Olivenöl ausbacken.' },
    ],
    summary: 'Butter durch Olivenöl ersetzt.',
  };
  const originalInnerWidth = window.innerWidth;

  const zeige = (props = {}) => render(
    <RecipeForm recipe={rezept} onSave={jest.fn(() => Promise.resolve())} onCancel={jest.fn()} currentUser={kiNutzer} {...props} />
  );
  const kiButton = () => screen.queryByRole('button', { name: 'Rezept mit KI bearbeiten' });
  // Kopfzeile (Desktop) und runder Button (Handy) heißen beim Speichern beide so.
  const speichernButtons = () => screen.queryAllByRole('button', { name: 'Rezept aktualisieren' });

  beforeEach(() => {
    window.scrollTo = jest.fn();
    // Handy: der runde Button übernimmt "Weiter" des Beschreibungs-Overlays
    window.innerWidth = 400;
  });

  afterEach(() => {
    window.innerWidth = originalInnerWidth;
  });

  test('unverändert zeigt der runde Button Bearbeiten statt Speichern, nach einer Änderung Speichern', () => {
    zeige();
    expect(kiButton()).toBeInTheDocument();
    expect(speichernButtons()).toHaveLength(1);

    fireEvent.change(screen.getByLabelText('Rezepttitel *'), { target: { value: 'Pfannkuchen mit Zimt' } });
    expect(kiButton()).not.toBeInTheDocument();
    expect(speichernButtons()).toHaveLength(2);

    // Zurück auf den gespeicherten Stand: wieder Bearbeiten
    fireEvent.change(screen.getByLabelText('Rezepttitel *'), { target: { value: 'Pfannkuchen' } });
    expect(kiButton()).toBeInTheDocument();
  });

  test('eine neue, noch leere Zeile zählt nicht als Änderung, eine gelöschte schon', () => {
    zeige();
    fireEvent.click(screen.getByRole('button', { name: 'Zutat hinzufügen' }));
    expect(kiButton()).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '50 g Butter entfernen' }));
    expect(kiButton()).not.toBeInTheDocument();
  });

  test('ohne Berechtigung versionDictation bleibt es beim Speichern-Button', () => {
    zeige({ currentUser: { ...kiNutzer, versionDictation: false } });
    expect(kiButton()).not.toBeInTheDocument();
    expect(speichernButtons()).toHaveLength(2);
  });

  test('bei eigener Version, neuem Rezept und Import-Prüfung kein Bearbeiten-Button', () => {
    const { unmount } = zeige({ isCreatingVersion: true });
    expect(kiButton()).not.toBeInTheDocument();
    unmount();

    const neu = zeige({ recipe: null });
    expect(kiButton()).not.toBeInTheDocument();
    neu.unmount();

    zeige({ recipe: { ...rezept, isTemp: true } });
    expect(kiButton()).not.toBeInTheDocument();
  });

  test('Klick startet den KI-Flow: Beschreibung wird ins aktuelle Rezept eingearbeitet', async () => {
    applyRecipeVersionChanges.mockResolvedValue(kiAntwort);
    const onSave = jest.fn(() => Promise.resolve());
    zeige({ onSave });

    fireEvent.click(kiButton());
    expect(screen.getByRole('dialog', { name: 'Rezept mit KI bearbeiten' })).toBeInTheDocument();
    // Ohne Text führt der runde Button zurück, mit Text arbeitet er ein
    expect(screen.getByRole('button', { name: 'Zurück zum Formular' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Was soll sich ändern?'), { target: { value: '  Olivenöl statt Butter ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Änderungen einarbeiten' }));

    await waitFor(() => expect(applyRecipeVersionChanges).toHaveBeenCalledWith(
      {
        title: 'Pfannkuchen',
        portionen: 4,
        kochdauer: 30,
        ingredients: [
          { type: 'ingredient', text: '200 g Mehl' },
          { type: 'ingredient', text: '50 g Butter' },
        ],
        steps: [
          { type: 'step', text: 'Teig rühren.' },
          { type: 'step', text: 'In Butter ausbacken.' },
        ],
      },
      'Olivenöl statt Butter',
      'de'
    ));

    expect(await screen.findByText('Eingearbeitet: Butter durch Olivenöl ersetzt. Bitte prüfe Zutaten und Schritte, bevor du speicherst.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByDisplayValue('3 Esslöffel Olivenöl')).toBeInTheDocument();
    expect(screen.getByDisplayValue('In Olivenöl ausbacken.')).toBeInTheDocument();
    // Jetzt gibt es eine Änderung: der runde Button speichert
    expect(kiButton()).not.toBeInTheDocument();
    expect(speichernButtons()).toHaveLength(2);

    fireEvent.submit(document.querySelector('.recipe-form'));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const gespeichert = onSave.mock.calls[0][0];
    // Bearbeitet wird das Rezept selbst, keine neue Version
    expect(gespeichert.id).toBe('r1');
    expect(gespeichert.parentRecipeId).toBeNull();
    // Unveränderte Zeilen behalten ihre Zusatzdaten
    expect(gespeichert.ingredients[0]).toEqual(expect.objectContaining({ text: '200 g Mehl', ingredientID: 'mehl' }));
    expect(gespeichert.ingredients[1]).toEqual(expect.objectContaining({ text: '3 Esslöffel Olivenöl' }));
    expect(gespeichert.steps).toEqual(['Teig rühren.', 'In Olivenöl ausbacken.']);
  });

  test('ohne Text schließt der runde Button die Beschreibung wieder', () => {
    zeige();
    fireEvent.click(kiButton());
    fireEvent.click(screen.getByRole('button', { name: 'Zurück zum Formular' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(kiButton()).toBeInTheDocument();
    expect(applyRecipeVersionChanges).not.toHaveBeenCalled();
  });

  test('Fehler der KI erscheint im Dialog, das Formular bleibt unverändert', async () => {
    applyRecipeVersionChanges.mockRejectedValue(new Error('Tageslimit für Versionsbeschreibungen erreicht (40/40). Versuche es morgen erneut.'));
    zeige();
    fireEvent.click(kiButton());
    fireEvent.change(screen.getByLabelText('Was soll sich ändern?'), { target: { value: 'Olivenöl statt Butter' } });
    fireEvent.click(screen.getByRole('button', { name: 'Änderungen einarbeiten' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Tageslimit für Versionsbeschreibungen erreicht (40/40).');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByDisplayValue('50 g Butter')).toBeInTheDocument();
  });
});

describe('RecipeForm - Quellen-Link aus dem Import', () => {
  const mockOnSave = jest.fn();
  const user = { id: 'user-1', vorname: 'Regular', nachname: 'User', email: 'user@example.com', role: 'edit' };
  const importiert = (overrides) => ({
    id: 'recipe-1',
    title: 'Steinpilzravioli',
    authorId: 'user-1',
    portionen: 4,
    kulinarik: [],
    schwierigkeit: 3,
    kochdauer: 30,
    speisekategorie: ['Main Course'],
    ingredients: ['Ingredient 1'],
    steps: ['Step 1'],
    image: '',
    ...overrides,
  });
  const speichern = async (recipe) => {
    render(<RecipeForm recipe={recipe} onSave={mockOnSave} onCancel={jest.fn()} currentUser={user} />);
    fireEvent.submit(document.querySelector('.recipe-form'));
    await waitFor(() => expect(mockOnSave).toHaveBeenCalled());
    return mockOnSave.mock.calls[0][0];
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('beim Bestätigen kommt der Link aus importSource nach sourceUrl', async () => {
    const gespeichert = await speichern(importiert({
      isTemp: true,
      importSource: { type: 'web', url: 'https://www.example.com/steinpilzravioli' },
    }));

    expect(gespeichert.sourceUrl).toBe('https://www.example.com/steinpilzravioli');
    // importSource selbst gibt das Formular nie weiter
    expect(gespeichert).not.toHaveProperty('importSource');
  });

  test('ein vorhandenes sourceUrl bleibt', async () => {
    const gespeichert = await speichern(importiert({
      isTemp: true,
      sourceUrl: 'https://original.example.com/rezept',
      importSource: { type: 'web', url: 'https://www.example.com/anders' },
    }));

    expect(gespeichert.sourceUrl).toBe('https://original.example.com/rezept');
  });

  test('kein Token-Link einer Textimport-Seite', async () => {
    const gespeichert = await speichern(importiert({
      isTemp: true,
      importSource: { type: 'web', url: 'https://broubook.web.app/recipeImportPage?token=abc' },
    }));

    expect(gespeichert).not.toHaveProperty('sourceUrl');
  });
});

describe('RecipeForm - Speisekategorie aus dem Import (Tech-Check P67)', () => {
  // Die Liste der App hat hier Appetizer, Main Course und Dessert
  const importiert = { id: 'temp-1', isTemp: true, title: 'Mousse', authorId: 'user-1', ingredients: ['Sahne'], steps: ['Schlagen'] };
  const user = { id: 'user-1', vorname: 'Regular', nachname: 'User', email: 'user@example.com', role: 'edit', recipeImport: true };
  const ausgewaehlt = () => [...screen.getByLabelText('Speisekategorie (Mehrfachauswahl möglich)').selectedOptions].map((o) => o.value);
  const zeige = async (props) => {
    const onSave = jest.fn();
    const onBulkImport = jest.fn();
    // act wartet, bis die Liste geladen ist und das Formular die Kategorien daran abgeglichen hat
    await act(async () => {
      render(<RecipeForm onSave={onSave} onBulkImport={onBulkImport} onCancel={jest.fn()} currentUser={user} {...props} />);
    });
    return { onSave, onBulkImport };
  };
  const speichere = () => fireEvent.submit(document.querySelector('.recipe-form'));

  test('ein anderer Name für eine Kategorie der Liste ist ausgewählt und wird so gespeichert', async () => {
    const { onSave } = await zeige({ recipe: { ...importiert, speisekategorie: 'Nachspeise' } });
    expect(ausgewaehlt()).toEqual(['Dessert']);
    speichere();
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0][0].speisekategorie).toEqual(['Dessert']);
  });

  test('eine Kategorie, die es nicht gibt, entfällt, und das Formular verlangt eine', async () => {
    const { onSave } = await zeige({ recipe: { ...importiert, speisekategorie: 'Snack' } });
    speichere();
    expect(await screen.findByText('Bitte wähle mindestens eine Speisekategorie aus.')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  test('ein gespeichertes Rezept behält seine Kategorien, auch wenn die Liste sie gerade nicht nennt', async () => {
    const { onSave } = await zeige({ recipe: { ...importiert, isTemp: false, speisekategorie: ['Dessert', 'Pizzen'] } });
    speichere();
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0][0].speisekategorie).toEqual(['Dessert', 'Pizzen']);
  });

  test('ein CSV-Import bekommt die Kategorien der Liste', async () => {
    // jsdom kennt weder TextDecoder noch File.arrayBuffer
    const ohneTextDecoder = global.TextDecoder;
    global.TextDecoder = jest.requireActual('util').TextDecoder;
    try {
      const { onBulkImport } = await zeige({});
      fireEvent.click(screen.getByRole('button', { name: 'Import' }));
      const csv = 'Name;Speisenkategorie;Zutat1;Zubereitungsschritt1\nMousse;Nachtisch, Snack;Sahne;Schlagen\n';
      const datei = { name: 'rezepte.csv', type: 'text/csv', arrayBuffer: async () => Buffer.from(csv) };
      fireEvent.change(document.getElementById('csv-upload'), { target: { files: [datei] } });
      await screen.findByText(/rezepte\.csv/);
      fireEvent.click(screen.getByRole('button', { name: 'Importieren' }));
      expect(onBulkImport).toHaveBeenCalledWith([expect.objectContaining({ title: 'Mousse', speisekategorie: ['Dessert'] })]);
    } finally {
      global.TextDecoder = ohneTextDecoder;
    }
  });
});

/**
 * Was das Formular beim Speichern für geleerte Felder liefert: portionen und
 * kochdauer als undefined, sourceUrl gar nicht. useRezeptformular.js löscht diese Felder dann
 * im bestehenden Rezept (geleerteFelderZumLoeschen in recipeFirestore.js).
 * Für sourceUrl gibt es kein Eingabefeld; das Formular gibt den geladenen Wert
 * unverändert zurück.
 */
describe('RecipeForm - geleerte Felder beim Bearbeiten', () => {
  const mockOnSave = jest.fn();
  const user = { id: 'user-1', vorname: 'Regular', nachname: 'User', email: 'user@example.com', role: 'edit' };
  const rezept = {
    id: 'recipe-1',
    title: 'Linsensuppe',
    authorId: 'user-1',
    portionen: 4,
    kulinarik: [],
    schwierigkeit: 3,
    kochdauer: 30,
    speisekategorie: ['Main Course'],
    ingredients: ['Ingredient 1'],
    steps: ['Step 1'],
    image: '',
    sourceUrl: 'https://example.com/linsensuppe',
  };
  const speichern = async (aendern = () => {}) => {
    render(<RecipeForm recipe={rezept} onSave={mockOnSave} onCancel={jest.fn()} currentUser={user} />);
    aendern();
    fireEvent.submit(document.querySelector('.recipe-form'));
    await waitFor(() => expect(mockOnSave).toHaveBeenCalled());
    return mockOnSave.mock.calls[0][0];
  };
  const leere = (id) => fireEvent.change(document.getElementById(id), { target: { value: '' } });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('geleert: portionen und kochdauer kommen als undefined', async () => {
    const gespeichert = await speichern(() => {
      leere('portionen');
      leere('kochdauer');
    });

    expect(gespeichert).toMatchObject({ id: 'recipe-1', sourceUrl: rezept.sourceUrl });
    expect(gespeichert.portionen).toBeUndefined();
    expect(gespeichert.kochdauer).toBeUndefined();
  });

  test('unverändert: alle drei Werte kommen zurück', async () => {
    const gespeichert = await speichern();

    expect(gespeichert).toMatchObject({ portionen: 4, kochdauer: 30, sourceUrl: rezept.sourceUrl });
  });

  test('geändert: die neuen Werte kommen zurück', async () => {
    const gespeichert = await speichern(() => {
      fireEvent.change(document.getElementById('portionen'), { target: { value: '6' } });
      fireEvent.change(document.getElementById('kochdauer'), { target: { value: '45' } });
    });

    expect(gespeichert).toMatchObject({ portionen: 6, kochdauer: 45, sourceUrl: rezept.sourceUrl });
  });

  test('ohne sourceUrl im Rezept fehlt der Schlüssel', async () => {
    mockOnSave.mockClear();
    render(<RecipeForm recipe={{ ...rezept, sourceUrl: undefined }} onSave={mockOnSave} onCancel={jest.fn()} currentUser={user} />);
    fireEvent.submit(document.querySelector('.recipe-form'));
    await waitFor(() => expect(mockOnSave).toHaveBeenCalled());

    expect(mockOnSave.mock.calls[0][0]).not.toHaveProperty('sourceUrl');
  });
});

describe('RecipeForm - eigene Version: Version oder neues Rezept', () => {
  const ich = { id: 'user-1', vorname: 'Regular', nachname: 'User', role: 'edit' };
  const eigenes = {
    id: 'r1',
    title: 'Affenjäger',
    portionen: 1,
    ingredients: ['30 ml Kräuterlikör'],
    steps: ['Shaken.'],
    speisekategorie: ['Dessert'],
    authorId: 'user-1',
  };
  const zeige = (props = {}) => {
    const onSave = jest.fn(() => Promise.resolve());
    render(<RecipeForm recipe={eigenes} isCreatingVersion onSave={onSave} onCancel={jest.fn()} currentUser={ich} {...props} />);
    return onSave;
  };
  const speichern = () => fireEvent.click(screen.getAllByRole('button', { name: 'Rezept aktualisieren' })[0]);
  const frage = () => screen.queryByRole('alertdialog', { name: 'Version oder neues Rezept?' });

  beforeEach(() => {
    window.scrollTo = jest.fn();
  });

  test('am eigenen Rezept fragt das Speichern nach und nennt das Rezept', async () => {
    const onSave = zeige();
    speichern();
    expect(await screen.findByRole('alertdialog', { name: 'Version oder neues Rezept?' })).toBeInTheDocument();
    expect(screen.getByText(/bleibt es mit „Affenjäger“ verbunden/)).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  test('„Neue Version“ speichert eine Version des Rezepts', async () => {
    const onSave = zeige();
    speichern();
    fireEvent.click(await screen.findByRole('button', { name: 'Neue Version' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0][0]).toMatchObject({ parentRecipeId: 'r1', versionCreatedFrom: 'Affenjäger' });
    expect(onSave.mock.calls[0][0]).not.toHaveProperty('id');
    expect(frage()).not.toBeInTheDocument();
  });

  test('„Neues Rezept“ speichert ein Rezept für sich', async () => {
    const onSave = zeige();
    speichern();
    fireEvent.click(await screen.findByRole('button', { name: 'Neues Rezept' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0][0]).toMatchObject({ parentRecipeId: null, versionCreatedFrom: null, title: 'Affenjäger' });
    expect(onSave.mock.calls[0][0]).not.toHaveProperty('id');
  });

  test('„Abbrechen“ speichert nichts und lässt das Formular offen', async () => {
    const onSave = zeige();
    speichern();
    await screen.findByRole('alertdialog', { name: 'Version oder neues Rezept?' });
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(frage()).not.toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/^Rezepttitel/)).toHaveValue('Affenjäger');
  });

  test('fehlt noch etwas, steht erst die Meldung am Feld, gefragt wird nicht', async () => {
    const onSave = zeige({ recipe: { ...eigenes, steps: [] } });
    speichern();
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Rezept aktualisieren' }).length).toBeGreaterThan(0));
    expect(frage()).not.toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  test('an einem fremden Rezept wird ohne Rückfrage eine Version gespeichert', async () => {
    const onSave = zeige({ recipe: { ...eigenes, authorId: 'user-2' } });
    speichern();
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(frage()).not.toBeInTheDocument();
    expect(onSave.mock.calls[0][0]).toMatchObject({ parentRecipeId: 'r1', versionCreatedFrom: 'Affenjäger', authorId: 'user-1' });
  });
});
