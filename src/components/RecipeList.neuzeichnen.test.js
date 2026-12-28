import { act, fireEvent, screen } from '@testing-library/react';
import RecipeList from './RecipeList';
import { renderWithProviders } from '../test-utils';

// Bei rund 300 Rezepten darf eine Kleinigkeit in der Liste oder in App nicht alle Karten neu zeichnen (Tech-Check P3).
// Gezählt wird an der Bewertung: Sie steht einmal auf jeder Karte und zeichnet mit ihr.

const mockGezeichnet = jest.fn();
jest.mock('./RecipeRating', () => function RecipeRating({ recipeId }) {
  mockGezeichnet(recipeId);
  return null;
});

jest.mock('../utils/userManagement', () => ({
  canEditRecipes: () => true,
  getUsers: () => Promise.resolve([{ id: 'anna', vorname: 'Anna' }]),
}));

jest.mock('../utils/customLists', () => ({
  getButtonIcons: () => Promise.resolve({}),
  getSortSettings: () => Promise.resolve({ newRecipeDays: 30 }),
  DEFAULT_BUTTON_ICONS: {},
  getEffectiveIcon: (icons, key) => icons[key] ?? '',
  getDarkModePreference: () => false,
}));

jest.mock('../utils/userFavorites', () => ({ getUserFavorites: () => Promise.resolve([]) }));
jest.mock('../utils/recipeCallsFirestore', () => ({ getRecentRecipeViewCounts: () => Promise.resolve(new Map()) }));

const REZEPTE = ['Apfelkuchen', 'Brot', 'Curry'].map((title) => ({ id: title.toLowerCase(), title, authorId: 'anna' }));
const NUTZER = { id: 'ben' };
const onSelectRecipe = jest.fn();

// App legt bei jedem Zeichnen neue Funktionen an, etwa onAddRecipe
const liste = (props = {}) => (
  <RecipeList recipes={REZEPTE} currentUser={NUTZER} onSelectRecipe={(rezept) => onSelectRecipe(rezept)} onAddRecipe={() => {}} {...props} />
);

async function oeffne() {
  const ansicht = renderWithProviders(liste());
  await act(async () => {});
  expect(await screen.findAllByText('Anna')).toHaveLength(3);
  mockGezeichnet.mockClear();
  return ansicht;
}

describe('RecipeList zeichnet nur, was sich ändert', () => {
  test('ein gedrückter Knopf zeichnet keine Karte', async () => {
    await oeffne();
    const filter = screen.getByTitle('Weitere Filter');
    fireEvent.mouseDown(filter);
    expect(filter).toHaveClass('pressed');
    fireEvent.mouseUp(filter);
    expect(mockGezeichnet).not.toHaveBeenCalled();
  });

  test('ein neues Zeichnen von App mit denselben Rezepten zeichnet keine Karte', async () => {
    const { rerender } = await oeffne();
    rerender(liste());
    expect(mockGezeichnet).not.toHaveBeenCalled();
  });

  test('Tippen in der Suche nimmt Karten weg, die übrigen bleiben stehen', async () => {
    const { rerender } = await oeffne();
    rerender(liste({ searchTerm: 'r' }));
    expect(screen.queryByText('Apfelkuchen')).not.toBeInTheDocument();
    expect(screen.getByText('Brot')).toBeInTheDocument();
    expect(mockGezeichnet).not.toHaveBeenCalled();
  });

  test('ändert sich ein Rezept, zeichnet nur seine Karte', async () => {
    const { rerender } = await oeffne();
    rerender(liste({ recipes: [REZEPTE[0], { ...REZEPTE[1], title: 'Roggenbrot' }, REZEPTE[2]] }));
    expect(screen.getByText('Roggenbrot')).toBeInTheDocument();
    expect(mockGezeichnet.mock.calls).toEqual([['brot']]);
  });

  test('ein Tipp ruft die Funktion der letzten Zeichnung mit dem Rezept der Karte', async () => {
    const { rerender } = await oeffne();
    const neueste = jest.fn();
    rerender(liste({ onSelectRecipe: neueste }));
    fireEvent.click(screen.getByText('Curry'));
    expect(neueste).toHaveBeenCalledTimes(1);
    expect(neueste).toHaveBeenCalledWith(REZEPTE[2]);
    expect(onSelectRecipe).not.toHaveBeenCalled();
  });
});
