import React from 'react';
import { render, screen, act } from '@testing-library/react';
import { NutritionReferenceProvider } from '../contexts/NutritionReferenceContext';
import SharePage from './SharePage';
import { SpracheProvider } from '../contexts/SpracheContext';

// MockRecipeDetail calls useNutritionReference — reproduces the real component's
// context dependency. Without a NutritionReferenceProvider in the tree this
// would throw: "useNutritionReference muss innerhalb eines NutritionReferenceProvider
// verwendet werden".
jest.mock('./RecipeDetail', () => {
  const React = require('react');
  const { useNutritionReference } = require('../contexts/NutritionReferenceContext');
  return function MockRecipeDetail({ recipe, allRecipes }) {
    const { rows } = useNutritionReference();
    return (
      <div data-testid="recipe-detail">
        {recipe?.title} rows:{rows.length} verlinkt:{(allRecipes || []).map((r) => r.id).join(',')}
      </div>
    );
  };
});

const mockGetRecipeByShareId = jest.fn();
const mockGetSharedLinkedRecipes = jest.fn();

jest.mock('../utils/recipeFirestore', () => ({
  getRecipeByShareId: (...args) => mockGetRecipeByShareId(...args),
  getSharedLinkedRecipes: (...args) => mockGetSharedLinkedRecipes(...args),
}));

// Firestore stubs required by NutritionReferenceProvider — use top-level
// variables so beforeEach can configure return values (same pattern as
// NutritionReferenceContext.test.js).
const mockGetDocs = jest.fn();
const mockGetDoc = jest.fn();

jest.mock('../firebase', () => ({ db: {} }));

jest.mock('firebase/firestore', () => ({
  collection: jest.fn(() => 'nutritionReferences-collection'),
  getDocs: (...args) => mockGetDocs(...args),
  doc: jest.fn(() => 'appConfig/nutritionReferences'),
  getDoc: (...args) => mockGetDoc(...args),
  onSnapshot: () => () => {},
  query: (ref) => ref,
  limit: () => null,
}));

function renderWithProvider(ui) {
  return render(<NutritionReferenceProvider>{ui}</NutritionReferenceProvider>);
}

describe('SharePage', () => {
  beforeEach(() => {
    mockGetRecipeByShareId.mockReset();
    mockGetSharedLinkedRecipes.mockReset();
    mockGetSharedLinkedRecipes.mockResolvedValue([]);
    mockGetDocs.mockResolvedValue({ docs: [] });
    mockGetDoc.mockResolvedValue({ exists: () => false, data: () => null });
  });

  test('renders RecipeDetail inside NutritionReferenceProvider without context crash', async () => {
    mockGetRecipeByShareId.mockResolvedValue({
      id: 'recipe-1',
      title: 'Shared Recipe',
      zutaten: [],
    });

    await act(async () => {
      renderWithProvider(
        <SharePage shareId="share-abc" currentUser={null} onClose={() => {}} />
      );
    });

    expect(screen.getByTestId('recipe-detail')).toBeInTheDocument();
    expect(screen.getByText(/Shared Recipe/)).toBeInTheDocument();
  });

  test('shows loading state while fetching recipe', () => {
    // Never resolves — keeps loading state
    mockGetRecipeByShareId.mockImplementation(() => new Promise(() => {}));

    renderWithProvider(
      <SharePage shareId="share-abc" currentUser={null} onClose={() => {}} />
    );

    expect(screen.getByText('Rezept wird geladen\u2026')).toBeInTheDocument();
  });

  test('shows not-found message when share link is invalid', async () => {
    mockGetRecipeByShareId.mockResolvedValue(null);

    await act(async () => {
      renderWithProvider(
        <SharePage shareId="unknown-id" currentUser={null} onClose={() => {}} />
      );
    });

    expect(screen.getByText('Rezept nicht gefunden')).toBeInTheDocument();
    expect(
      screen.getByText(/Dieser Share-Link ist ungültig/)
    ).toBeInTheDocument();
  });
});

// Gast öffnet ein verlinktes Rezept aus dem geteilten Rezept: Die Rezeptansicht findet es nur in
// allRecipes, die Freigabe-Seite muss die verlinkten Rezepte also mitgeben.
describe('SharePage: verlinkte Rezepte', () => {
  const pizza = {
    id: 'pizza',
    title: 'Pizza',
    ingredients: [{ type: 'heading', text: 'Teig' }, { type: 'ingredient', text: '1 Teil #recipe:teig:Pizzateig' }, '100 g Mozzarella'],
  };

  beforeEach(() => {
    mockGetRecipeByShareId.mockReset();
    mockGetSharedLinkedRecipes.mockReset();
    mockGetDocs.mockResolvedValue({ docs: [] });
    mockGetDoc.mockResolvedValue({ exists: () => false, data: () => null });
  });

  test('gibt die verlinkten Rezepte an die Rezeptansicht weiter', async () => {
    mockGetRecipeByShareId.mockResolvedValue(pizza);
    mockGetSharedLinkedRecipes.mockResolvedValue([{ id: 'teig', title: 'Pizzateig' }, { id: 'sauerteig', title: 'Sauerteig' }]);

    await act(async () => {
      renderWithProvider(<SharePage shareId="share-abc" currentUser={null} onClose={() => {}} />);
    });

    expect(mockGetSharedLinkedRecipes).toHaveBeenCalledWith('share-abc');
    expect(screen.getByTestId('recipe-detail')).toHaveTextContent('verlinkt:teig,sauerteig');
  });

  test('wartet bei einem Rezept mit Verlinkung, bis die verlinkten Rezepte da sind', async () => {
    let verlinkteFertig;
    mockGetRecipeByShareId.mockResolvedValue(pizza);
    mockGetSharedLinkedRecipes.mockImplementation(() => new Promise((resolve) => { verlinkteFertig = resolve; }));

    await act(async () => {
      renderWithProvider(<SharePage shareId="share-abc" currentUser={null} onClose={() => {}} />);
    });
    // Sonst wäre die Verlinkung anfangs ein Knopf, der nichts öffnet
    expect(screen.queryByTestId('recipe-detail')).not.toBeInTheDocument();
    expect(screen.getByText('Rezept wird geladen…')).toBeInTheDocument();

    await act(async () => verlinkteFertig([{ id: 'teig', title: 'Pizzateig' }]));
    expect(screen.getByTestId('recipe-detail')).toHaveTextContent('verlinkt:teig');
  });

  test('wartet bei einem Rezept ohne Verlinkung nicht auf die verlinkten Rezepte', async () => {
    mockGetRecipeByShareId.mockResolvedValue({ id: 'salat', title: 'Salat', ingredients: ['1 Kopfsalat'] });
    mockGetSharedLinkedRecipes.mockImplementation(() => new Promise(() => {}));

    await act(async () => {
      renderWithProvider(<SharePage shareId="share-abc" currentUser={null} onClose={() => {}} />);
    });

    expect(screen.getByTestId('recipe-detail')).toHaveTextContent('Salat');
    expect(screen.getByTestId('recipe-detail')).toHaveTextContent(/verlinkt:$/);
  });
});

describe('SharePage: Mehrsprachigkeit (PR 6o)', () => {
  beforeEach(() => {
    mockGetRecipeByShareId.mockReset();
    mockGetSharedLinkedRecipes.mockReset();
    mockGetSharedLinkedRecipes.mockResolvedValue([]);
    mockGetDocs.mockResolvedValue({ docs: [] });
    mockGetDoc.mockResolvedValue({ exists: () => false, data: () => null });
  });

  const zeige = (sprache) => render(
    <SpracheProvider profilSprache={sprache} speicher={null}>
      <NutritionReferenceProvider>
        <SharePage shareId="unknown-id" currentUser={null} onClose={() => {}} />
      </NutritionReferenceProvider>
    </SpracheProvider>,
  );

  test('Englisch: Laden und ungültiger Link', async () => {
    let fertig;
    mockGetRecipeByShareId.mockImplementation(() => new Promise((resolve) => { fertig = resolve; }));
    zeige('en');
    expect(screen.getByText('Loading recipe…')).toBeInTheDocument();
    await act(async () => fertig(null));
    expect(screen.getByRole('heading', { name: 'Recipe not found' })).toBeInTheDocument();
    expect(screen.getByText('This share link is invalid or the recipe is no longer shared.')).toBeInTheDocument();
  });

  test('Französisch: ungültiger Link', async () => {
    mockGetRecipeByShareId.mockResolvedValue(null);
    await act(async () => {
      zeige('fr');
    });
    expect(screen.getByRole('heading', { name: 'Recette introuvable' })).toBeInTheDocument();
    expect(screen.getByText('Ce lien de partage n’est pas valide ou la recette n’est plus partagée.')).toBeInTheDocument();
  });
});
