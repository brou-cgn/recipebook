import React from 'react';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../test-utils';
import RecipeDetail from './RecipeDetail';
import CookingSessionDock from './CookingSessionDock';
import { CookingSessionProvider } from '../contexts/CookingSessionContext';
import useAblaufWeg from '../hooks/useAblaufWeg';
import { resetViewportCoverForTests } from '../hooks/useViewportFitCover';
import { isBase64Image } from '../utils/imageUtils';
import { defaultIcon } from '../utils/defaultButtonIcons';
import { printRecipe } from './print/printRunner';

jest.mock('firebase/firestore', () => jest.requireActual('../../config/jest/leereDatenbank'));

// Eingerichtete Button-Icons (Admin); je Test überschreibbar
let mockButtonIcons = {};

jest.mock('../utils/imageUtils', () => ({
  isBase64Image: jest.fn(() => false),
}));

jest.mock('../utils/userFavorites', () => ({
  getCachedUserFavorites: () => null,
  getUserFavorites: () => Promise.resolve([]),
}));

jest.mock('../utils/userManagement', () => ({
  // Weinbegleitung (WeinDazu): ohne Recht kein Knopf „Passenden Wein finden“
  canEditRecipes: () => false,
  canDirectlyEditRecipe: () => true,
  canCreateNewVersion: () => true,
  canDeleteRecipe: () => true,
  canDeleteRecipes: () => true,
  canViewRecipeIndex: () => false,
}));

jest.mock('../utils/recipeVersioning', () => ({
  isRecipeVersion: () => false,
  getVersionNumber: () => 0,
  getRecipeVersions: () => [],
  getParentRecipe: () => null,
  sortRecipeVersions: (recipes) => recipes,
}));

jest.mock('../utils/customLists', () => ({
  getCustomLists: () => Promise.resolve({
    portionUnits: [{ id: 'portion', singular: 'Portion', plural: 'Portionen' }],
    cuisineTypes: [],
    mealCategories: [],
    units: [],
  }),
  getButtonIcons: () => Promise.resolve(mockButtonIcons),
  DEFAULT_BUTTON_ICONS: {
    ratingHeartEmpty: '♡',
    ratingHeartEmptyModal: '♡',
    ratingHeartFilled: '♥',
  },
  getEffectiveIcon: (icons, key) => icons[key] ?? '',
  getDarkModePreference: () => false,
  ALARM_SOUNDS: [{ key: 'radar', label: 'Radar' }],
  getAlarmSoundPreference: () => 'radar',
  saveAlarmSoundPreference: () => {},
}));

jest.mock('./print/printRunner', () => ({ printRecipe: jest.fn() }));

jest.mock('../utils/recipeCookDates', () => ({
  getRecentlyCookedRecipeIds: () => Promise.resolve([]),
}));

// Ohne Firestore, damit die Button-Icons fertig laden (wie in RecipeDetail.test.js)
jest.mock('../utils/categoryImages', () => ({
  getCategoryImages: () => Promise.resolve([]),
}));

const rouladen = {
  id: 'rouladen',
  title: 'Rinderrouladen',
  authorId: 'user-1',
  image: 'test-image.jpg',
  portionen: 4,
  ingredients: ['4 Rinderrouladen'],
  steps: ['Rouladen flach klopfen.', 'Rouladen rundherum anbraten.', 'Zugedeckt schmoren lassen.'],
};
const rotkohl = {
  id: 'rotkohl',
  title: 'Apfelrotkohl',
  authorId: 'user-1',
  image: 'test-image.jpg',
  portionen: 4,
  ingredients: ['1 Rotkohl'],
  steps: ['Rotkohl fein hobeln.', 'Zugedeckt köcheln lassen.'],
};
const kloesse = {
  id: 'kloesse',
  title: 'Kartoffelklöße',
  authorId: 'user-1',
  image: 'test-image.jpg',
  portionen: 8,
  ingredients: ['1 kg Kartoffeln'],
  steps: ['Kartoffeln kochen.', 'Klöße formen.'],
};
const bratapfel = {
  id: 'bratapfel',
  title: 'Bratapfel',
  authorId: 'user-1',
  image: 'test-image.jpg',
  portionen: 4,
  ingredients: ['4 Äpfel'],
  steps: ['Äpfel füllen und backen.'],
};
const pudding = {
  id: 'pudding',
  title: 'Vanillepudding',
  authorId: 'user-1',
  image: 'test-image.jpg',
  portionen: 4,
  ingredients: ['1 l Milch'],
  steps: ['Milch aufkochen.'],
};
const salat = {
  id: 'salat',
  title: 'Gurkensalat',
  authorId: 'user-1',
  image: 'test-image.jpg',
  portionen: 4,
  ingredients: ['1 Gurke'],
  steps: ['Gurke hobeln.'],
};
const allRecipes = [rouladen, rotkohl, kloesse, bratapfel, pudding, salat];

const flaggedUser = { id: 'user-1', vorname: 'Test', nachname: 'User', parallelKochen: true };
const sundayMenu = {
  id: 'menu-1',
  name: 'Sonntagsessen',
  sections: [
    { name: 'Hauptgang', recipeIds: ['rouladen'] },
    { name: 'Beilagen', recipeIds: ['rotkohl', 'kloesse'] },
  ],
};

// Spielt die App nach: Die Kochsitzung öffnet Rezepte, indem sie das angezeigte Rezept wechselt
function Harness({ user = flaggedUser, recipes = allRecipes, initial = rouladen, ...props }) {
  const [current, setCurrent] = React.useState(initial);
  return (
    <CookingSessionProvider onOpenRecipe={(recipe) => setCurrent(recipes.find((r) => r.id === recipe.id) || recipe)}>
      <RecipeDetail
        recipe={current}
        allRecipes={recipes}
        currentUser={user}
        onBack={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        {...props}
      />
    </CookingSessionProvider>
  );
}

// Die einrichtbaren Button-Icons laden asynchron; bis dahin sind die Knöpfe unsichtbar (wie die FABs)
async function enterCookingMode() {
  await act(async () => {});
  fireEvent.click(document.querySelector('.overlay-cooking-mode-static'));
  // Icons der Knöpfe im Kochmodus
  await act(async () => {});
}

function titleBarTitle() {
  return document.querySelector('.cooking-mode-titlebar-title')?.textContent;
}

function openSheet() {
  fireEvent.click(screen.getByRole('button', { name: 'Weiteres Rezept dazunehmen' }));
  return screen.getByRole('dialog', { name: 'Was kochst du dazu?' });
}

function addRecipeViaSearch(query, title) {
  const sheet = openSheet();
  fireEvent.change(within(sheet).getByLabelText('Rezept suchen'), { target: { value: query } });
  fireEvent.click(within(sheet).getByRole('button', { name: `${title} dazunehmen` }));
}

function activeStepIndex() {
  return Array.from(document.querySelectorAll('.step-card')).findIndex((card) => card.classList.contains('active'));
}

beforeEach(() => {
  Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 400 });
  Object.defineProperty(navigator, 'wakeLock', {
    writable: true,
    configurable: true,
    value: { request: jest.fn().mockResolvedValue({ release: jest.fn().mockResolvedValue(undefined) }) },
  });
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
  mockButtonIcons = {};
  Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 768 });
});

// Handy im Querformat (iPhone 15): RecipeDetail schaltet den Kochmodus dann von selbst ein
function setLandscapeViewport() {
  Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 852 });
  Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 393 });
}

function landscapeTitle() {
  return document.querySelector('.cooking-mode-landscape-title')?.textContent;
}

function railItemsOf() {
  const rail = screen.getByRole('navigation', { name: 'Rezepte am Herd' });
  return within(rail).getAllByRole('listitem');
}

describe('RecipeDetail – parallel kochen (Rollen-Flag parallelKochen)', () => {
  test('without the flag the cooking mode has no title bar', async () => {
    renderWithProviders(<Harness user={{ id: 'user-1', vorname: 'Test', nachname: 'User' }} />);
    await enterCookingMode();
    expect(document.querySelector('.cooking-mode-active')).toBeInTheDocument();
    expect(document.querySelector('.cooking-mode-titlebar')).toBeNull();
  });

  test('the title bar names the recipe and the sheet suggests the other recipes of the menu', async () => {
    renderWithProviders(<Harness menu={sundayMenu} />);
    await enterCookingMode();
    expect(titleBarTitle()).toBe('Rinderrouladen');

    const sheet = openSheet();
    const menuSection = within(sheet).getByRole('region', { name: 'Aus der Festtafel „Sonntagsessen“' });
    expect(within(menuSection).getByRole('button', { name: 'Apfelrotkohl dazunehmen' })).toBeInTheDocument();
    expect(within(menuSection).getByRole('button', { name: 'Kartoffelklöße dazunehmen' })).toBeInTheDocument();
    expect(within(menuSection).queryByRole('button', { name: 'Rinderrouladen dazunehmen' })).toBeNull();

    fireEvent.click(within(sheet).getByRole('button', { name: 'Abbrechen' }));
    // Das Sheet blendet aus (useFadeOutClose), bevor es verschwindet
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Was kochst du dazu?' })).toBeNull());
  });

  test('the search finds recipes by title and leaves out the current one', async () => {
    renderWithProviders(<Harness />);
    await enterCookingMode();
    const sheet = openSheet();

    fireEvent.change(within(sheet).getByLabelText('Rezept suchen'), { target: { value: 'klö' } });
    expect(within(sheet).getByRole('button', { name: 'Kartoffelklöße dazunehmen' })).toBeInTheDocument();

    fireEvent.change(within(sheet).getByLabelText('Rezept suchen'), { target: { value: 'roulad' } });
    expect(within(sheet).getByText('Kein Rezept gefunden.')).toBeInTheDocument();
    await act(async () => {});
  });

  test('adding a recipe parks the current one; „Zurück“ brings it back at its step', async () => {
    renderWithProviders(<Harness />);
    await enterCookingMode();
    fireEvent.click(document.querySelectorAll('.step-card')[1]);
    expect(activeStepIndex()).toBe(1);

    addRecipeViaSearch('rotkohl', 'Apfelrotkohl');

    expect(titleBarTitle()).toBe('Apfelrotkohl');
    expect(document.querySelector('.cooking-mode-active')).toBeInTheDocument();
    expect(activeStepIndex()).toBe(0);
    expect(screen.getByText('„Rinderrouladen“ läuft im Hintergrund')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));

    expect(titleBarTitle()).toBe('Rinderrouladen');
    expect(activeStepIndex()).toBe(1);
    await act(async () => {});
  });

  test('ending the cooking mode lets the next recipe move up; the last one ends normally', async () => {
    renderWithProviders(<Harness />);
    await enterCookingMode();
    addRecipeViaSearch('rotkohl', 'Apfelrotkohl');
    expect(titleBarTitle()).toBe('Apfelrotkohl');

    fireEvent.click(screen.getByRole('button', { name: 'Kochmodus beenden' }));
    expect(titleBarTitle()).toBe('Rinderrouladen');
    expect(document.querySelector('.cooking-mode-active')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Kochmodus beenden' }));
    expect(document.querySelector('.cooking-mode-active')).toBeNull();
    await act(async () => {});
  });

  test('the add button has no text, only its own icon (default: pot with plus)', async () => {
    isBase64Image.mockImplementation((value) => typeof value === 'string' && value.startsWith('data:image/'));
    renderWithProviders(<Harness />);
    await enterCookingMode();

    const button = screen.getByRole('button', { name: 'Weiteres Rezept dazunehmen' });
    expect(button.textContent.trim()).toBe('');
    expect(button).toHaveAttribute('title', 'Weiteres Rezept dazunehmen');
    expect(button.querySelector('img')).toHaveAttribute('src', defaultIcon('potPlus'));
  });

  test('the add button shows the icon configured as button icon cookingAddRecipe', async () => {
    isBase64Image.mockImplementation((value) => typeof value === 'string' && value.startsWith('data:image/'));
    mockButtonIcons = { cookingAddRecipe: 'data:image/png;base64,QUJD' };
    renderWithProviders(<Harness />);
    await enterCookingMode();

    const button = screen.getByRole('button', { name: 'Weiteres Rezept dazunehmen' });
    expect(button.querySelector('img')).toHaveAttribute('src', 'data:image/png;base64,QUJD');
    expect(button).toHaveStyle({ visibility: 'visible' });
    expect(button.textContent.trim()).toBe('');
  });

  test('with six recipes the sheet asks to end one first', async () => {
    renderWithProviders(<Harness />);
    await enterCookingMode();
    addRecipeViaSearch('rotkohl', 'Apfelrotkohl');
    addRecipeViaSearch('klö', 'Kartoffelklöße');
    addRecipeViaSearch('brat', 'Bratapfel');
    addRecipeViaSearch('pudding', 'Vanillepudding');
    addRecipeViaSearch('gurke', 'Gurkensalat');

    const sheet = openSheet();
    expect(within(sheet).getByText(/Es kochen schon sechs Rezepte gleichzeitig/)).toBeInTheDocument();
    expect(within(sheet).queryByLabelText('Rezept suchen')).toBeNull();
    await act(async () => {});
  });

  test('the dock at the bottom shows the parked recipe; tapping it swaps both recipes', async () => {
    renderWithProviders(<Harness />);
    await enterCookingMode();
    expect(document.querySelector('.cooking-dock')).toBeNull();
    fireEvent.click(document.querySelectorAll('.step-card')[1]);
    addRecipeViaSearch('rotkohl', 'Apfelrotkohl');

    expect(document.querySelector('.cooking-mode-has-dock')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Rinderrouladen öffnen, Schritt 2 von 3' }));

    expect(titleBarTitle()).toBe('Rinderrouladen');
    expect(activeStepIndex()).toBe(1);
    expect(screen.getByRole('button', { name: 'Apfelrotkohl öffnen, Schritt 1 von 2' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Rinderrouladen öffnen/ })).toBeNull();
    await act(async () => {});
  });

  test('closing a recipe with a running timer parks it; the dock outside the cooking mode shows it', async () => {
    const timedRouladen = { ...rouladen, steps: ['Rouladen flach klopfen.', 'Rouladen anbraten.', 'Zugedeckt 90 Minuten schmoren lassen.'] };
    function CloseHarness({ show }) {
      return (
        <CookingSessionProvider onOpenRecipe={() => {}}>
          {show && (
            <RecipeDetail
              recipe={timedRouladen}
              allRecipes={allRecipes}
              currentUser={flaggedUser}
              onBack={() => {}}
              onEdit={() => {}}
              onDelete={() => {}}
            />
          )}
          <CookingSessionDock placement="top" />
        </CookingSessionProvider>
      );
    }
    const { rerender } = renderWithProviders(<CloseHarness show />);
    await enterCookingMode();
    fireEvent.click(document.querySelector('.step-timer-start-btn'));

    rerender(<CloseHarness show={false} />);

    expect(screen.getByRole('button', { name: 'Rinderrouladen öffnen, Timer 1:30:00' })).toBeInTheDocument();
    expect(screen.getByText('„Rinderrouladen“ läuft im Hintergrund')).toBeInTheDocument();
  });

  test('closing a recipe without a running timer does not park it', async () => {
    function CloseHarness({ show }) {
      return (
        <CookingSessionProvider onOpenRecipe={() => {}}>
          {show && (
            <RecipeDetail recipe={rouladen} allRecipes={allRecipes} currentUser={flaggedUser} onBack={() => {}} onEdit={() => {}} onDelete={() => {}} />
          )}
          <CookingSessionDock placement="top" />
        </CookingSessionProvider>
      );
    }
    const { rerender } = renderWithProviders(<CloseHarness show />);
    await enterCookingMode();

    rerender(<CloseHarness show={false} />);

    expect(screen.queryByRole('navigation', { name: 'Rezepte im Hintergrund' })).toBeNull();
  });

  test('only recipes of the open menu write their portions into it', async () => {
    const onPortionCountChange = jest.fn();
    renderWithProviders(<Harness menu={{ ...sundayMenu, sections: [{ name: 'Hauptgang', recipeIds: ['rouladen'] }] }} onPortionCountChange={onPortionCountChange} />);
    await enterCookingMode();

    fireEvent.click(screen.getAllByRole('button', { name: '+' })[0]);
    expect(onPortionCountChange).toHaveBeenCalledWith('rouladen', 5);

    addRecipeViaSearch('rotkohl', 'Apfelrotkohl');
    onPortionCountChange.mockClear();
    fireEvent.click(screen.getAllByRole('button', { name: '+' })[0]);
    expect(onPortionCountChange).not.toHaveBeenCalled();
  });
});

describe('RecipeDetail – parallel kochen im Querformat (Entwurf Q2, Rezept-Schiene)', () => {
  beforeEach(setLandscapeViewport);

  test('the rail replaces title bar and dock; the ingredients column names the recipe', async () => {
    renderWithProviders(<Harness />);
    await act(async () => {});

    const content = document.querySelector('.recipe-detail-content');
    expect(content).toHaveClass('cooking-mode-landscape');
    expect(content).toHaveClass('cooking-mode-has-rail');
    expect(document.querySelector('.cooking-mode-titlebar')).toBeNull();
    expect(landscapeTitle()).toBe('Rinderrouladen');

    const rail = screen.getByRole('navigation', { name: 'Rezepte am Herd' });
    expect(within(rail).getByRole('img', { name: 'Rinderrouladen' })).toBeInTheDocument();
    expect(within(rail).getByRole('button', { name: 'Weiteres Rezept dazunehmen' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Rezepte im Hintergrund' })).toBeNull();
  });

  test('„+“ in the rail adds a recipe; the order stays and tapping the parked one swaps back at its step', async () => {
    renderWithProviders(<Harness />);
    await act(async () => {});
    fireEvent.click(document.querySelectorAll('.step-card')[1]);
    addRecipeViaSearch('rotkohl', 'Apfelrotkohl');

    expect(landscapeTitle()).toBe('Apfelrotkohl');
    let items = railItemsOf();
    expect(items).toHaveLength(2);
    expect(within(items[0]).getByRole('button', { name: 'Rinderrouladen öffnen, Schritt 2 von 3' })).toBeInTheDocument();
    expect(items[1]).toHaveClass('cooking-rail-item--current');

    fireEvent.click(within(items[0]).getByRole('button', { name: 'Rinderrouladen öffnen, Schritt 2 von 3' }));

    expect(landscapeTitle()).toBe('Rinderrouladen');
    expect(activeStepIndex()).toBe(1);
    items = railItemsOf();
    expect(items[0]).toHaveClass('cooking-rail-item--current');
    expect(within(items[1]).getByRole('button', { name: 'Apfelrotkohl öffnen, Schritt 1 von 2' })).toBeInTheDocument();
    await act(async () => {});
  });

  test('without the flag the landscape cooking mode stays as before', async () => {
    renderWithProviders(<Harness user={{ ...flaggedUser, parallelKochen: false }} />);
    await act(async () => {});

    const content = document.querySelector('.recipe-detail-content');
    expect(content).toHaveClass('cooking-mode-landscape');
    expect(content).not.toHaveClass('cooking-mode-has-rail');
    expect(screen.queryByRole('navigation', { name: 'Rezepte am Herd' })).toBeNull();
    expect(landscapeTitle()).toBeUndefined();
  });

  describe('the rail stands opposite the camera', () => {
    function setDeviceOrientation(value) {
      Object.defineProperty(window, 'orientation', { configurable: true, writable: true, value });
    }

    function railNav() {
      return screen.getByRole('navigation', { name: 'Rezepte am Herd' });
    }

    afterEach(() => {
      delete window.orientation;
    });

    test('turned to the left (camera on the left): the rail moves to the right', async () => {
      setDeviceOrientation(90);
      renderWithProviders(<Harness />);
      await act(async () => {});

      expect(document.querySelector('.recipe-detail-content')).toHaveClass('cooking-mode-rail-right');
      expect(railNav()).toHaveClass('cooking-rail--right');
    });

    test('turned to the right (camera on the right): the rail stays on the left; it follows a half turn', async () => {
      setDeviceOrientation(-90);
      renderWithProviders(<Harness />);
      await act(async () => {});

      expect(document.querySelector('.recipe-detail-content')).not.toHaveClass('cooking-mode-rail-right');
      expect(railNav()).toHaveClass('cooking-rail--left');

      // Von quer nach quer gedreht: kein resize, nur orientationchange
      setDeviceOrientation(90);
      act(() => { window.dispatchEvent(new Event('orientationchange')); });
      expect(document.querySelector('.recipe-detail-content')).toHaveClass('cooking-mode-rail-right');
      expect(railNav()).toHaveClass('cooking-rail--right');
    });

    test('without a known direction the rail stays on the left, within the safe area as before', async () => {
      renderWithProviders(<Harness />);
      await act(async () => {});

      expect(railNav()).toHaveClass('cooking-rail--left');
      expect(document.querySelector('.recipe-detail-content')).not.toHaveClass('cooking-mode-rail-right');
    });

    test('rotating back to portrait ends the cooking mode', async () => {
      setDeviceOrientation(90);
      renderWithProviders(<Harness />);
      await act(async () => {});

      setDeviceOrientation(0);
      Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 393 });
      Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 852 });
      act(() => { window.dispatchEvent(new Event('resize')); });
      act(() => { jest.advanceTimersByTime(200); });

      expect(screen.queryByRole('navigation', { name: 'Rezepte am Herd' })).toBeNull();
      await act(async () => {});
    });

    test('without the flag the rail stays away, whatever the direction', async () => {
      setDeviceOrientation(90);
      renderWithProviders(<Harness user={{ ...flaggedUser, parallelKochen: false }} />);
      await act(async () => {});

      expect(document.querySelector('.recipe-detail-content')).toHaveClass('cooking-mode-landscape');
      expect(document.querySelector('.recipe-detail-content')).not.toHaveClass('cooking-mode-rail-right');
    });
  });
});

describe('RecipeDetail – Schiene ohne Abstand zum Displayrand (viewport-fit=cover nur beim Drehen)', () => {
  const INITIAL_VIEWPORT = 'width=device-width, initial-scale=1';

  function viewportContent() {
    return document.querySelector('meta[name="viewport"]').getAttribute('content');
  }

  // Drehen wie auf dem iPhone: window.orientation und orientationchange, dann resize; RecipeDetail entprellt 150 ms
  function rotateTo(orientation, width, height) {
    Object.defineProperty(window, 'orientation', { configurable: true, writable: true, value: orientation });
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: width });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: height });
    act(() => { window.dispatchEvent(new Event('orientationchange')); });
    act(() => { window.dispatchEvent(new Event('resize')); });
    act(() => { jest.advanceTimersByTime(200); });
  }

  beforeEach(() => {
    document.head.innerHTML = `<meta name="viewport" content="${INITIAL_VIEWPORT}" />`;
    Object.defineProperty(window, 'orientation', { configurable: true, writable: true, value: 0 });
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 393 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 852 });
  });

  afterEach(() => {
    resetViewportCoverForTests();
    delete window.orientation;
    document.head.innerHTML = '';
  });

  test('rotated into landscape with a recipe open, the page reaches the edge; rotated back, the safe area returns', async () => {
    renderWithProviders(<Harness />);
    await act(async () => {});
    expect(viewportContent()).toBe(INITIAL_VIEWPORT);

    rotateTo(90, 852, 393);
    expect(viewportContent()).toBe(`${INITIAL_VIEWPORT}, viewport-fit=cover`);
    const content = document.querySelector('.recipe-detail-content');
    expect(content).toHaveClass('cooking-mode-landscape');
    expect(content).toHaveClass('cooking-mode-rail-right');
    expect(screen.getByRole('navigation', { name: 'Rezepte am Herd' })).toHaveClass('cooking-rail--right');

    rotateTo(0, 393, 852);
    expect(viewportContent()).toBe(INITIAL_VIEWPORT);
    expect(screen.queryByRole('navigation', { name: 'Rezepte am Herd' })).toBeNull();
    await act(async () => {});
  });

  test('opened in landscape without rotating, nothing switches in between; the rail stays within the safe area', async () => {
    Object.defineProperty(window, 'orientation', { configurable: true, writable: true, value: 90 });
    setLandscapeViewport();
    renderWithProviders(<Harness />);
    await act(async () => {});

    expect(screen.getByRole('navigation', { name: 'Rezepte am Herd' })).toHaveClass('cooking-rail--right');
    expect(viewportContent()).toBe(INITIAL_VIEWPORT);

    // Erst die nächste Drehung (hier von quer nach quer) schaltet um
    rotateTo(-90, 852, 393);
    expect(viewportContent()).toBe(`${INITIAL_VIEWPORT}, viewport-fit=cover`);
    expect(screen.getByRole('navigation', { name: 'Rezepte am Herd' })).toHaveClass('cooking-rail--left');
  });

  test('without the flag rotating changes nothing', async () => {
    renderWithProviders(<Harness user={{ ...flaggedUser, parallelKochen: false }} />);
    await act(async () => {});

    rotateTo(90, 852, 393);
    expect(document.querySelector('.recipe-detail-content')).toHaveClass('cooking-mode-landscape');
    expect(viewportContent()).toBe(INITIAL_VIEWPORT);
    await act(async () => {});
  });
});

// iPad Pro 11" quer: Touch-Bildschirm (Finger als Zeiger), breiter als hoch
function setTabletViewport(width = 1194, height = 834) {
  Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: height });
  window.matchMedia = jest.fn((query) => ({
    matches: query === '(pointer: coarse)',
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  }));
}

function carouselCards() {
  const nav = screen.getByRole('navigation', { name: 'Weitere Rezepte am Herd' });
  return within(nav).queryAllByRole('button', { name: /nach vorn holen/ }).map((b) => b.getAttribute('aria-label'));
}

describe('RecipeDetail – parallel kochen auf dem iPad quer (Entwurf I4, Karussell)', () => {
  const originalMatchMedia = window.matchMedia;
  beforeEach(() => setTabletViewport());
  afterEach(() => { window.matchMedia = originalMatchMedia; });

  test('the picture offers the cooking mode; with only one recipe it runs full width (Feinschliff Tablet, Punkt 7)', async () => {
    const onHeaderVisibilityChange = jest.fn();
    renderWithProviders(<Harness onHeaderVisibilityChange={onHeaderVisibilityChange} />);
    await act(async () => {});
    // Bisher ohne Einstieg (Desktop-Ansicht ab 769 px); Schließen bleibt in der Kopfzeile, nicht doppelt auf dem Bild
    expect(document.querySelector('.overlay-cooking-mode-static')).toBeInTheDocument();
    expect(document.querySelector('.overlay-back-button')).toBeNull();

    await enterCookingMode();

    // Bis PR 25 standen quer schon beim ersten Rezept zwei Spalten, links leer
    const content = document.querySelector('.recipe-detail-content');
    expect(content).toHaveClass('cooking-mode-tablet-full');
    expect(content).not.toHaveClass('cooking-mode-split');
    expect(titleBarTitle()).toBe('Rinderrouladen');
    expect(screen.queryByRole('navigation', { name: 'Weitere Rezepte am Herd' })).toBeNull();
    expect(screen.queryByText('Noch kein weiteres Rezept am Herd')).toBeNull();
    // Der Kochmodus füllt den Bildschirm: der App-Header blendet aus
    expect(onHeaderVisibilityChange).toHaveBeenLastCalledWith(false);
  });

  test('„+“ in the title bar adds a recipe; the left column comes with it, the first recipe there at its step', async () => {
    renderWithProviders(<Harness />);
    await enterCookingMode();
    fireEvent.click(document.querySelectorAll('.step-card')[1]);

    const sheet = openSheet();
    fireEvent.change(within(sheet).getByLabelText('Rezept suchen'), { target: { value: 'rotkohl' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Apfelrotkohl dazunehmen' }));

    expect(titleBarTitle()).toBe('Apfelrotkohl');
    expect(document.querySelector('.recipe-detail-content')).toHaveClass('cooking-mode-split');
    expect(carouselCards()).toEqual(['Rinderrouladen nach vorn holen, Schritt 2 von 3']);
    expect(screen.getByRole('button', { name: 'Rinderrouladen nach vorn holen, Schritt 2 von 3' }))
      .toHaveAccessibleDescription('Rouladen rundherum anbraten.');
    // Die Leiste gibt es hier nicht, das Karussell übernimmt ihre Aufgabe
    expect(screen.queryByRole('navigation', { name: 'Rezepte im Hintergrund' })).toBeNull();
    expect(document.querySelector('.recipe-detail-content')).not.toHaveClass('cooking-mode-has-dock');
    await act(async () => {});
  });

  test('tapping a card swaps in place: the recipe in front takes its place, the other cards stay', async () => {
    renderWithProviders(<Harness />);
    await enterCookingMode();
    addRecipeViaSearch('rotkohl', 'Apfelrotkohl');
    addRecipeViaSearch('klö', 'Kartoffelklöße');
    expect(carouselCards()).toEqual([
      'Rinderrouladen nach vorn holen, Schritt 1 von 3',
      'Apfelrotkohl nach vorn holen, Schritt 1 von 2',
    ]);

    fireEvent.click(screen.getByRole('button', { name: 'Rinderrouladen nach vorn holen, Schritt 1 von 3' }));

    expect(titleBarTitle()).toBe('Rinderrouladen');
    expect(carouselCards()).toEqual([
      'Kartoffelklöße nach vorn holen, Schritt 1 von 2',
      'Apfelrotkohl nach vorn holen, Schritt 1 von 2',
    ]);
    await act(async () => {});
  });

  test('turned upright, the iPad keeps the carousel with the same cards (Entwurf T1), not the dock', async () => {
    renderWithProviders(<Harness />);
    await enterCookingMode();
    addRecipeViaSearch('rotkohl', 'Apfelrotkohl');
    expect(document.querySelector('.cooking-mode-split')).toBeInTheDocument();

    setTabletViewport(834, 1194);
    act(() => {
      window.dispatchEvent(new Event('resize'));
      jest.advanceTimersByTime(150);
    });

    expect(document.querySelector('.cooking-mode-active')).toBeInTheDocument();
    expect(document.querySelector('.cooking-mode-split')).toBeInTheDocument();
    expect(titleBarTitle()).toBe('Apfelrotkohl');
    expect(carouselCards()).toEqual(['Rinderrouladen nach vorn holen, Schritt 1 von 3']);
    expect(screen.queryByRole('navigation', { name: 'Rezepte im Hintergrund' })).toBeNull();
    await act(async () => {});
  });

  test('without the flag the iPad still gets the cooking mode (Tech-Check M12): full width, no carousel', async () => {
    const onHeaderVisibilityChange = jest.fn();
    renderWithProviders(
      <Harness user={{ ...flaggedUser, parallelKochen: false }} onHeaderVisibilityChange={onHeaderVisibilityChange} />
    );
    await act(async () => {});
    expect(document.querySelector('.overlay-cooking-mode-static')).toBeInTheDocument();
    expect(document.querySelector('.overlay-back-button')).toBeNull();

    await enterCookingMode();

    const content = document.querySelector('.recipe-detail-content');
    expect(content).toHaveClass('cooking-mode-tablet-full');
    expect(content).not.toHaveClass('cooking-mode-split');
    expect(screen.queryByRole('navigation', { name: 'Weitere Rezepte am Herd' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Rezept dazunehmen' })).toBeNull();
    expect(onHeaderVisibilityChange).toHaveBeenLastCalledWith(false);
  });
});

describe('RecipeDetail – parallel kochen auf dem iPad hochkant (Entwurf T1)', () => {
  const originalMatchMedia = window.matchMedia;
  beforeEach(() => setTabletViewport(834, 1194));
  afterEach(() => { window.matchMedia = originalMatchMedia; });

  test('the picture offers the cooking mode; with one recipe it runs full width, without an empty column', async () => {
    const onHeaderVisibilityChange = jest.fn();
    renderWithProviders(<Harness onHeaderVisibilityChange={onHeaderVisibilityChange} />);
    await act(async () => {});
    // Bisher ohne Einstieg (Desktop-Ansicht ab 769 px Breite); Schließen bleibt in der Kopfzeile
    expect(document.querySelector('.overlay-cooking-mode-static')).toBeInTheDocument();
    expect(document.querySelector('.overlay-back-button')).toBeNull();

    await enterCookingMode();

    const content = document.querySelector('.recipe-detail-content');
    expect(content).toHaveClass('cooking-mode-tablet-full');
    expect(content).not.toHaveClass('cooking-mode-split');
    expect(titleBarTitle()).toBe('Rinderrouladen');
    expect(screen.queryByRole('navigation', { name: 'Weitere Rezepte am Herd' })).toBeNull();
    // Der Kochmodus füllt den Bildschirm: der App-Header blendet aus
    expect(onHeaderVisibilityChange).toHaveBeenLastCalledWith(false);
  });

  test('with the second recipe the carousel joins on the left, holding the first recipe at its step', async () => {
    renderWithProviders(<Harness />);
    await enterCookingMode();
    fireEvent.click(document.querySelectorAll('.step-card')[1]);

    addRecipeViaSearch('rotkohl', 'Apfelrotkohl');

    const content = document.querySelector('.recipe-detail-content');
    expect(content).toHaveClass('cooking-mode-split');
    expect(content).not.toHaveClass('cooking-mode-tablet-full');
    expect(titleBarTitle()).toBe('Apfelrotkohl');
    expect(carouselCards()).toEqual(['Rinderrouladen nach vorn holen, Schritt 2 von 3']);
    // Die Leiste gibt es auch hochkant nicht, das Karussell übernimmt ihre Aufgabe
    expect(screen.queryByRole('navigation', { name: 'Rezepte im Hintergrund' })).toBeNull();
    expect(content).not.toHaveClass('cooking-mode-has-dock');
    await act(async () => {});
  });

  test('from three further recipes the cards share the full height; compact only from four', async () => {
    renderWithProviders(<Harness />);
    await enterCookingMode();
    addRecipeViaSearch('rotkohl', 'Apfelrotkohl');
    addRecipeViaSearch('klö', 'Kartoffelklöße');
    const carouselNav = () => screen.getByRole('navigation', { name: 'Weitere Rezepte am Herd' });
    expect(carouselCards()).toHaveLength(2);
    expect(carouselNav()).not.toHaveClass('cooking-carousel--fill');

    addRecipeViaSearch('bratapfel', 'Bratapfel');
    expect(carouselCards()).toHaveLength(3);
    expect(carouselNav()).toHaveClass('cooking-carousel--fill');
    expect(carouselNav()).not.toHaveClass('cooking-carousel--compact');

    addRecipeViaSearch('pudding', 'Vanillepudding');
    expect(carouselCards()).toHaveLength(4);
    expect(carouselNav()).toHaveClass('cooking-carousel--fill');
    expect(carouselNav()).toHaveClass('cooking-carousel--compact');
    await act(async () => {});
  });

  test('with only one recipe both orientations run full width, turning changes nothing', async () => {
    setTabletViewport(1194, 834);
    renderWithProviders(<Harness />);
    await enterCookingMode();
    expect(document.querySelector('.recipe-detail-content')).toHaveClass('cooking-mode-tablet-full');
    expect(screen.queryByText('Noch kein weiteres Rezept am Herd')).toBeNull();

    setTabletViewport(834, 1194);
    act(() => {
      window.dispatchEvent(new Event('resize'));
      jest.advanceTimersByTime(150);
    });

    const content = document.querySelector('.recipe-detail-content');
    expect(content).toHaveClass('cooking-mode-active');
    expect(content).toHaveClass('cooking-mode-tablet-full');
    expect(content).not.toHaveClass('cooking-mode-split');
    expect(screen.queryByText('Noch kein weiteres Rezept am Herd')).toBeNull();
  });

  test('without the flag upright: cooking mode button and full width, no carousel, no „+“', async () => {
    renderWithProviders(<Harness user={{ ...flaggedUser, parallelKochen: false }} />);
    await act(async () => {});
    expect(document.querySelector('.overlay-cooking-mode-static')).toBeInTheDocument();

    await enterCookingMode();

    expect(document.querySelector('.recipe-detail-content')).toHaveClass('cooking-mode-tablet-full');
    expect(screen.queryByRole('navigation', { name: 'Weitere Rezepte am Herd' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Rezept dazunehmen' })).toBeNull();
  });

  test('the iPad mini (744 px wide) gets the carousel too instead of the dock', async () => {
    setTabletViewport(744, 1133);
    renderWithProviders(<Harness />);
    await enterCookingMode();
    expect(document.querySelector('.recipe-detail-content')).toHaveClass('cooking-mode-tablet-full');

    addRecipeViaSearch('rotkohl', 'Apfelrotkohl');

    expect(document.querySelector('.recipe-detail-content')).toHaveClass('cooking-mode-split');
    expect(carouselCards()).toEqual(['Rinderrouladen nach vorn holen, Schritt 1 von 3']);
    expect(screen.queryByRole('navigation', { name: 'Rezepte im Hintergrund' })).toBeNull();
    await act(async () => {});
  });
});

describe('RecipeDetail – Kochmodus quer: Schritte nur per Wischen', () => {
  beforeEach(setLandscapeViewport);

  test('there are no buttons for the next and the previous step', async () => {
    renderWithProviders(<Harness />);
    await act(async () => {});

    expect(document.querySelector('.cooking-mode-landscape')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nächster Schritt' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Vorheriger Schritt' })).toBeNull();
    expect(document.querySelector('.step-nav')).toBeNull();
  });
});

describe('RecipeDetail – Titelzeile mit Timer anderer Schritte (Feinschliff Tablet, Punkte 2 und 3)', () => {
  const originalMatchMedia = window.matchMedia;
  const gulasch = {
    id: 'gulasch',
    title: 'Rindergulasch',
    authorId: 'user-1',
    image: 'test-image.jpg',
    portionen: 4,
    ingredients: ['1 kg Rindfleisch'],
    steps: ['Fleisch 10 Minuten scharf anbraten.', 'Zwiebeln in Ringe schneiden.', 'Alles zugedeckt 90 Minuten schmoren.'],
  };

  beforeEach(() => {
    window.AudioContext = jest.fn().mockImplementation(() => ({ state: 'running', close: jest.fn(), resume: jest.fn() }));
  });
  afterEach(() => { window.matchMedia = originalMatchMedia; });

  function startTimerOnStep(index) {
    fireEvent.click(document.querySelectorAll('.step-card')[index].querySelector('.step-timer-start-btn'));
  }

  test('auf dem Tablet wie eine Karte: Bild, Name und der Schritt, an dem das Rezept steht', async () => {
    setTabletViewport();
    renderWithProviders(<Harness initial={gulasch} />);
    await enterCookingMode();

    const bar = document.querySelector('.cooking-mode-titlebar');
    expect(bar).toHaveClass('cooking-mode-titlebar--tablet');
    expect(bar.querySelector('.cooking-mode-titlebar-thumb')).toBeInTheDocument();
    expect(within(bar).getByText('Schritt 1 von 3')).toBeInTheDocument();

    fireEvent.click(document.querySelectorAll('.step-dot')[2]);
    expect(within(bar).getByText('Schritt 3 von 3')).toBeInTheDocument();
  });

  test('ein laufender Timer steht nach dem Weiterblättern als Chip in der Titelzeile; Tippen springt zurück (Tech-Check P9)', async () => {
    setTabletViewport();
    renderWithProviders(<Harness initial={gulasch} />);
    await enterCookingMode();

    startTimerOnStep(0);
    // Auf seinem eigenen Schritt steht der Timer auf der Karte, kein Chip
    expect(screen.queryByRole('group', { name: 'Timer anderer Schritte' })).toBeNull();

    fireEvent.click(document.querySelectorAll('.step-dot')[1]);
    const chip = screen.getByRole('button', { name: 'Zu Schritt 1 springen, Timer 10:00' });
    expect(activeStepIndex()).toBe(1);

    fireEvent.click(chip);
    expect(activeStepIndex()).toBe(0);
    expect(screen.queryByRole('group', { name: 'Timer anderer Schritte' })).toBeNull();
  });

  test('auf dem Handy hochkant ohne Bild und Schritt, der Chip kommt trotzdem', async () => {
    renderWithProviders(<Harness initial={gulasch} />);
    await enterCookingMode();

    const bar = document.querySelector('.cooking-mode-titlebar');
    expect(bar).not.toHaveClass('cooking-mode-titlebar--tablet');
    expect(bar.querySelector('.cooking-mode-titlebar-thumb')).toBeNull();

    startTimerOnStep(0);
    fireEvent.click(document.querySelectorAll('.step-dot')[2]);
    expect(screen.getByRole('button', { name: 'Zu Schritt 1 springen, Timer 10:00' })).toBeInTheDocument();
  });
});

describe('RecipeDetail – Timer anderer Schritte ohne Titelzeile (ohne Flag, Tech-Check P9)', () => {
  const originalMatchMedia = window.matchMedia;
  const gulasch = {
    id: 'gulasch',
    title: 'Rindergulasch',
    authorId: 'user-1',
    image: 'test-image.jpg',
    portionen: 4,
    ingredients: ['1 kg Rindfleisch'],
    steps: ['Fleisch 10 Minuten scharf anbraten.', 'Zwiebeln in Ringe schneiden.', 'Alles zugedeckt 90 Minuten schmoren.'],
  };
  const ohneFlag = { ...flaggedUser, parallelKochen: false };

  beforeEach(() => {
    window.AudioContext = jest.fn().mockImplementation(() => ({ state: 'running', close: jest.fn(), resume: jest.fn() }));
  });
  afterEach(() => { window.matchMedia = originalMatchMedia; });

  function startTimerOnStep(index) {
    fireEvent.click(document.querySelectorAll('.step-card')[index].querySelector('.step-timer-start-btn'));
  }

  // Quer schaltet RecipeDetail den Kochmodus selbst ein (siehe setLandscapeViewport)
  const startetSelbst = () => act(async () => {});

  test.each([
    ['Handy hochkant', () => {}, enterCookingMode, 'cooking-mode-active'],
    ['Tablet', () => setTabletViewport(), enterCookingMode, 'cooking-mode-tablet-full'],
    ['Handy quer', () => setLandscapeViewport(), startetSelbst, 'cooking-mode-landscape'],
  ])('%s: der laufende Timer steht nach dem Weiterblättern allein über dem Fortschritt, Tippen springt zurück', async (_name, viewport, kochmodus, layout) => {
    viewport();
    renderWithProviders(<Harness user={ohneFlag} initial={gulasch} />);
    await kochmodus();
    const content = document.querySelector('.recipe-detail-content');
    expect(content).toHaveClass(layout);
    expect(document.querySelector('.cooking-mode-titlebar')).toBeNull();

    startTimerOnStep(0);
    expect(screen.queryByRole('group', { name: 'Timer anderer Schritte' })).toBeNull();
    expect(content).not.toHaveClass('cooking-mode-has-timer-chips');

    fireEvent.click(document.querySelectorAll('.step-dot')[1]);
    const group = screen.getByRole('group', { name: 'Timer anderer Schritte' });
    expect(group).toHaveClass('cooking-mode-timer-chips--alone');
    expect(group.closest('.cooking-mode-steps')).not.toBeNull();
    expect(content).toHaveClass('cooking-mode-has-timer-chips');

    fireEvent.click(within(group).getByRole('button', { name: 'Zu Schritt 1 springen, Timer 10:00' }));
    expect(activeStepIndex()).toBe(0);
    expect(screen.queryByRole('group', { name: 'Timer anderer Schritte' })).toBeNull();
    expect(content).not.toHaveClass('cooking-mode-has-timer-chips');
  });

  test('mit Flag bleiben die Chips in der Titelzeile, nicht doppelt', async () => {
    renderWithProviders(<Harness initial={gulasch} />);
    await enterCookingMode();

    startTimerOnStep(0);
    fireEvent.click(document.querySelectorAll('.step-dot')[1]);
    const groups = screen.getAllByRole('group', { name: 'Timer anderer Schritte' });
    expect(groups).toHaveLength(1);
    expect(groups[0].closest('.cooking-mode-titlebar')).not.toBeNull();
    expect(document.querySelector('.cooking-mode-timer-chips--alone')).toBeNull();
  });
});

describe('RecipeDetail – Zähler in der Schrittkarte auf dem Tablet (Feinschliff Tablet, Punkt 6)', () => {
  const originalMatchMedia = window.matchMedia;
  afterEach(() => { window.matchMedia = originalMatchMedia; });

  test('mit Titelzeile steht „Schritt x von y“ nur dort; unten bleibt „Heute gekocht“ auf dem letzten Schritt', async () => {
    setTabletViewport();
    renderWithProviders(<Harness />);
    await enterCookingMode();

    expect(document.querySelector('.recipe-detail-content')).toHaveClass('cooking-mode-step-in-titlebar');
    const cards = Array.from(document.querySelectorAll('.step-card'));
    cards.forEach((card) => expect(card).not.toHaveTextContent(/Schritt \d von \d/));
    expect(cards[0]).toHaveClass('step-card--no-counter');
    expect(cards[cards.length - 1]).not.toHaveClass('step-card--no-counter');
    expect(within(cards[cards.length - 1]).getByRole('button', { name: 'Heute gekocht' })).toBeInTheDocument();
    expect(within(document.querySelector('.cooking-mode-titlebar')).getByText('Schritt 1 von 3')).toBeInTheDocument();
  });

  test('ohne Flag gibt es keine Titelzeile, der Zähler bleibt in der Karte', async () => {
    setTabletViewport();
    renderWithProviders(<Harness user={{ ...flaggedUser, parallelKochen: false }} />);
    await enterCookingMode();

    expect(document.querySelector('.recipe-detail-content')).not.toHaveClass('cooking-mode-step-in-titlebar');
    expect(document.querySelectorAll('.step-card')[0].querySelector('.step-counter')).toHaveTextContent('Schritt 1 von 3');
  });
});

describe('RecipeDetail – aus dem Ablauf eines Menüs geöffnet (Abendplaner Paket 10)', () => {
  const originalMatchMedia = window.matchMedia;
  const ohneFlag = { ...flaggedUser, parallelKochen: false };
  const rouladenFuer15 = { rezept: rouladen, stepIndex: 2, portionen: 15 };
  let tippeAufTopf;

  // Spielt die App nach: Der Topf im Ablauf öffnet ein Rezept am Schritt, die Kochsitzung wechselt es, Zurück führt in den Ablauf
  function AblaufHarness({ user = flaggedUser, recipes = allRecipes }) {
    const { weg, gehe, angekommen } = useAblaufWeg('menu-1');
    const [offen, setOffen] = React.useState(null);
    const vomAblauf = weg?.rezeptId === offen;
    tippeAufTopf = ({ rezept, ...ziel }) => act(async () => {
      gehe({ ...ziel, rezeptId: rezept.id });
      setOffen(rezept.id);
    });
    return (
      <CookingSessionProvider onOpenRecipe={({ id }) => setOffen(id)}>
        {offen ? (
          <RecipeDetail
            recipe={recipes.find(({ id }) => id === offen)}
            allRecipes={recipes}
            currentUser={user}
            menu={sundayMenu}
            menuPortionCount={vomAblauf ? weg.portionen : null}
            ausAblauf={Boolean(weg)}
            startSchritt={vomAblauf ? weg.stepIndex : null}
            onGestartet={angekommen}
            onBack={() => setOffen(null)}
            onEdit={() => {}}
            onDelete={() => {}}
          />
        ) : <p>Als Nächstes</p>}
      </CookingSessionProvider>
    );
  }
  const imKochmodus = () => document.querySelector('.cooking-mode-active') !== null;
  const portionen = () => document.querySelector('.cooking-mode-ingredients .serving-display').textContent;
  const zurueck = () => screen.getByRole('button', { name: 'Zurück zum Ablauf' });
  const setzeFenster = (width, height) => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: width });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: height });
  };
  const drehe = (width, height) => {
    setzeFenster(width, height);
    act(() => { window.dispatchEvent(new Event('resize')); });
    act(() => { jest.advanceTimersByTime(200); });
  };

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    delete Element.prototype.scrollIntoView;
  });

  test.each([
    ['Handy hochkant', () => setzeFenster(400, 850)],
    ['Handy quer', () => setLandscapeViewport()],
    ['iPad quer', () => setTabletViewport()],
    ['iPad hochkant', () => setTabletViewport(834, 1194)],
  ])('%s: gleich im Kochmodus, am Schritt des Plans und mit seinen Portionen; „Zurück zum Ablauf“ führt zurück', async (_name, viewport) => {
    viewport();
    for (const user of [flaggedUser, ohneFlag]) {
      const { unmount } = renderWithProviders(<AblaufHarness user={user} />);
      await tippeAufTopf(rouladenFuer15);
      expect(imKochmodus()).toBe(true);
      expect(activeStepIndex()).toBe(2);
      expect(portionen()).toBe('15 Portionen');
      fireEvent.click(zurueck());
      expect(screen.getByText('Als Nächstes')).toBeInTheDocument();
      unmount();
    }
  });

  test('beim Öffnen, Drehen und zu einem entfernten Schritt springt er sofort, statt durch die davor zu fahren; nur zum Schritt daneben fährt er weich', async () => {
    const spruenge = [];
    Element.prototype.scrollIntoView = function scrollIntoView({ behavior }) {
      if (!this.matches('.step-card')) return; // quer scrollt auch die Rezeptschiene
      spruenge.push([Array.from(document.querySelectorAll('.step-card')).indexOf(this), behavior, this.closest('.step-carousel').style.scrollBehavior]);
    };
    setzeFenster(393, 852);
    renderWithProviders(<AblaufHarness />);
    await tippeAufTopf(rouladenFuer15);
    expect(spruenge).toEqual([[2, 'auto', 'auto']]);
    fireEvent.click(document.querySelectorAll('.step-dot')[1]);
    expect(spruenge.slice(1)).toEqual([[1, 'smooth', '']]);
    drehe(852, 393);
    expect(spruenge.slice(2)).toEqual([[1, 'auto', 'auto']]);
    drehe(393, 852);
    fireEvent.click(document.querySelectorAll('.step-dot')[0]);
    fireEvent.click(document.querySelectorAll('.step-dot')[2]); // zwei weiter (Tech-Check M22)
    expect(spruenge.slice(4)).toEqual([[0, 'smooth', ''], [2, 'auto', 'auto']]);
    await act(async () => {});
  });

  test('steht es schon in der Kochsitzung, gelten Schritt und Portionen des Plans; wer dort wechselt, findet es wieder, wo es war', async () => {
    renderWithProviders(<AblaufHarness />);
    await tippeAufTopf({ rezept: rouladen, stepIndex: 1, portionen: 4 });
    addRecipeViaSearch('rotkohl', 'Apfelrotkohl');
    expect(activeStepIndex()).toBe(0);
    fireEvent.click(zurueck());

    await tippeAufTopf(rouladenFuer15);
    expect(activeStepIndex()).toBe(2);
    expect(portionen()).toBe('15 Portionen');

    fireEvent.click(document.querySelectorAll('.step-dot')[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Apfelrotkohl öffnen, Schritt 1 von 2' }));
    expect(titleBarTitle()).toBe('Apfelrotkohl');
    fireEvent.click(screen.getByRole('button', { name: 'Rinderrouladen öffnen, Schritt 1 von 3' }));
    expect(activeStepIndex()).toBe(0);
    expect(portionen()).toBe('15 Portionen');
    expect(zurueck()).toBeInTheDocument();
    await act(async () => {});
  });

  test('ein neuer Stand vom Server lässt Schritt und Portionen stehen', async () => {
    const { rerender } = renderWithProviders(<AblaufHarness />);
    await tippeAufTopf({ rezept: kloesse, stepIndex: 1, portionen: 20 });
    rerender(<AblaufHarness recipes={allRecipes.map((recipe) => ({ ...recipe }))} />);
    expect(activeStepIndex()).toBe(1);
    expect(portionen()).toBe('20 Portionen');
  });

  test('beim Drehen bleibt der Kochmodus am Schritt; quer stehen Rückweg und Name über den Zutaten, auch ohne Rolle', async () => {
    setzeFenster(393, 852);
    renderWithProviders(<AblaufHarness user={ohneFlag} />);
    await tippeAufTopf(rouladenFuer15);
    drehe(852, 393);
    expect(document.querySelector('.cooking-mode-landscape')).not.toBeNull();
    expect(zurueck().closest('.cooking-mode-ingredients')).not.toBeNull();
    expect(landscapeTitle()).toBe('Rinderrouladen');
    expect(activeStepIndex()).toBe(2);
    drehe(393, 852);
    expect(imKochmodus()).toBe(true);
    expect(activeStepIndex()).toBe(2);
    await act(async () => {});
  });

  test('quer geöffnet und dann aufgerichtet, bleibt er auch', async () => {
    setLandscapeViewport();
    renderWithProviders(<AblaufHarness />);
    await tippeAufTopf(rouladenFuer15);
    drehe(393, 852);
    expect(imKochmodus()).toBe(true);
    expect(activeStepIndex()).toBe(2);
    await act(async () => {});
  });

  test('wer ihn beendet hat, sieht nach dem Drehen hin und her wieder die Rezeptansicht, wie sonst auch', async () => {
    setzeFenster(393, 852);
    renderWithProviders(<AblaufHarness user={ohneFlag} />);
    await tippeAufTopf(rouladenFuer15);
    fireEvent.click(screen.getByRole('button', { name: 'Kochmodus beenden' }));
    expect(imKochmodus()).toBe(false);
    drehe(852, 393);
    expect(imKochmodus()).toBe(true);
    drehe(393, 852);
    expect(imKochmodus()).toBe(false);
    await act(async () => {});
  });

  test('ohne Ablauf gibt es keinen Rückweg dorthin', async () => {
    renderWithProviders(<Harness menu={sundayMenu} />);
    await enterCookingMode();
    expect(screen.queryByRole('button', { name: 'Zurück zum Ablauf' })).toBeNull();
  });
});

describe('RecipeDetail – verlinkte Zutat antippen und zurück (Tech-Check P46)', () => {
  const ohneFlag = { ...flaggedUser, parallelKochen: false };
  const originalMatchMedia = window.matchMedia;
  const tatar = {
    id: 'tatar', title: 'Rindertatar', authorId: 'user-1', image: 'test-image.jpg', portionen: 4,
    ingredients: ['250 g Rinderfilet'], steps: ['Filet fein würfeln.', 'Abschmecken und kalt stellen.', 'Tatar anrichten.'],
  };
  const suppe = {
    id: 'suppe', title: 'Rote-Bete-Suppe', authorId: 'user-1', image: 'test-image.jpg', portionen: 6,
    ingredients: ['400 g Rote Bete', '2 Portionen #recipe:tatar:Rindertatar'], steps: ['Rote Bete schälen.', 'Zugedeckt 20 Minuten kochen.', 'Suppe pürieren.'],
  };
  const oeffneSuppe = (props) => renderWithProviders(<Harness initial={suppe} recipes={[...allRecipes, suppe, tatar]} menuPortionCount={15} {...props} />);
  const tippeAufTatar = () => fireEvent.click(document.querySelector('.recipe-link-button'));
  const schliesse = () => fireEvent.click(document.querySelector('.overlay-back-button'));
  const zuSchritt = (nummer) => fireEvent.click(document.querySelectorAll('.step-dot')[nummer - 1]);
  const portionen = (zeichen, anzahl = 1) => {
    for (let i = 0; i < anzahl; i += 1) fireEvent.click(screen.getAllByRole('button', { name: zeichen })[0]);
  };
  // Was gerade dasteht: im Kochmodus der Text des Schritts, sonst der Titel, dazu die Portionen
  const stand = () => [
    document.querySelector('.cooking-mode-active .step-card.active .step-content') || screen.getByRole('heading', { level: 1 }),
    document.querySelector('.serving-display'),
  ].map((element) => element.textContent.trim());
  const imKochmodus = () => document.querySelector('.cooking-mode-active') !== null;

  afterEach(() => { window.matchMedia = originalMatchMedia; });

  test('es öffnet oben und mit der Menge aus der Zutat; „Zurück“ führt zu den Portionen, die davor eingestellt waren', async () => {
    oeffneSuppe({ user: ohneFlag });
    await act(async () => {});
    expect(stand()).toEqual(['Rote-Bete-Suppe', '15 Portionen']);
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {});
    tippeAufTatar();
    expect(stand()).toEqual(['Rindertatar', '5 Portionen']);
    expect(screen.getByText('312 1/2 g Rinderfilet')).toBeInTheDocument();
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    scrollTo.mockRestore();
    schliesse();
    expect(stand()).toEqual(['Rote-Bete-Suppe', '15 Portionen']);

    portionen('-', 6);
    tippeAufTatar();
    expect(stand()).toEqual(['Rindertatar', '3 Portionen']);
    schliesse();
    expect(stand()).toEqual(['Rote-Bete-Suppe', '9 Portionen']);
    await act(async () => {});
  });

  test('Bruchteile stehen da wie in der Zutat; Plus und Minus führen auf ganze Portionen, gedruckt wird für ganze', async () => {
    oeffneSuppe({ user: ohneFlag, menuPortionCount: 4 });
    await act(async () => {});
    tippeAufTatar();
    expect(stand()).toEqual(['Rindertatar', '1 1/3 Portionen']);
    fireEvent.click(screen.getByRole('button', { name: 'Rezept drucken' }));
    expect(printRecipe).toHaveBeenCalledWith(expect.objectContaining({ servings: 1, portionLabel: 'Portion' }));
    portionen('+');
    expect(stand()).toEqual(['Rindertatar', '2 Portionen']);
    schliesse();

    portionen('-', 3);
    tippeAufTatar();
    expect(stand()).toEqual(['Rindertatar', '1/3 Portion']);
    expect(screen.getAllByRole('button', { name: '-' })[0]).toBeDisabled();
    portionen('+');
    expect(stand()).toEqual(['Rindertatar', '1 Portion']);
    await act(async () => {});
  });

  test('im Kochmodus beginnt es beim ersten Schritt und der ersten Zutat; zurück ist der Kochmodus am gemerkten Schritt offen', async () => {
    oeffneSuppe({ user: ohneFlag });
    await enterCookingMode();
    zuSchritt(3);
    const zutaten = document.querySelector('.cooking-mode-ingredients');
    zutaten.scrollTop = 120;
    tippeAufTatar();
    expect(stand()).toEqual(['Filet fein würfeln.', '5 Portionen']);
    expect(zutaten.isConnected).toBe(true);
    expect(zutaten.scrollTop).toBe(0);
    zuSchritt(2);
    fireEvent.click(screen.getByRole('button', { name: 'Kochmodus beenden' }));
    expect(stand()).toEqual(['Rindertatar', '5 Portionen']);
    schliesse();
    expect(imKochmodus()).toBe(true);
    expect(stand()).toEqual(['Suppe pürieren.', '15 Portionen']);
    await act(async () => {});
  });

  test.each([
    ['Handy hochkant', () => {}, false],
    ['Handy quer', () => setLandscapeViewport(), true],
    ['iPad quer', () => setTabletViewport(), false],
  ])('%s: „Zurück zu …“ führt im Kochmodus an den gemerkten Schritt des vorigen Rezepts (Tech-Check P49)', async (_name, viewport, quer) => {
    viewport();
    for (const user of [ohneFlag, flaggedUser]) {
      const { unmount } = oeffneSuppe({ user });
      if (quer) await act(async () => {}); else await enterCookingMode();
      zuSchritt(3);
      expect(screen.queryByRole('button', { name: /^Zurück zu/ })).toBeNull();
      tippeAufTatar();
      const zurueck = screen.getByRole('button', { name: 'Zurück zu Rote-Bete-Suppe' });
      // Quer steht er über den Zutaten, darunter der Name des Rezepts
      expect(zurueck.closest('.cooking-mode-ingredients') !== null).toBe(quer);
      if (quer) expect(landscapeTitle()).toBe('Rindertatar');
      fireEvent.click(zurueck);
      expect(stand()).toEqual(['Suppe pürieren.', '15 Portionen']);
      expect(screen.queryByRole('button', { name: /^Zurück zu/ })).toBeNull();
      unmount();
    }
  });

  test('hat nur das Querformat den Kochmodus geöffnet, steht nach dem Zurückdrehen auch das erste Rezept in der Rezeptansicht', async () => {
    setLandscapeViewport();
    oeffneSuppe({ user: ohneFlag });
    await act(async () => {});
    zuSchritt(3);
    tippeAufTatar();
    expect(stand()).toEqual(['Filet fein würfeln.', '5 Portionen']);
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 393 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 852 });
    act(() => { window.dispatchEvent(new Event('resize')); });
    act(() => { jest.advanceTimersByTime(200); });
    expect(stand()).toEqual(['Rindertatar', '5 Portionen']);
    schliesse();
    expect(imKochmodus()).toBe(false);
    expect(stand()).toEqual(['Rote-Bete-Suppe', '15 Portionen']);
    await act(async () => {});
  });

  test('läuft im ersten Rezept ein Timer, führen „Zurück“ im Hinweis und die Leiste an seinen Schritt', async () => {
    oeffneSuppe();
    await enterCookingMode();
    zuSchritt(2);
    fireEvent.click(document.querySelector('.step-timer-start-btn'));
    tippeAufTatar();
    expect(stand()).toEqual(['Filet fein würfeln.', '5 Portionen']);
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(titleBarTitle()).toBe('Rote-Bete-Suppe');
    expect([activeStepIndex(), stand()[1]]).toEqual([1, '15 Portionen']);

    tippeAufTatar();
    zuSchritt(3);
    fireEvent.click(screen.getByRole('button', { name: /^Rote-Bete-Suppe öffnen/ }));
    expect(titleBarTitle()).toBe('Rote-Bete-Suppe');
    expect([activeStepIndex(), stand()[1]]).toEqual([1, '15 Portionen']);
    // Beim Wechsel über die Leiste parkt das Tatar dort mit Schritt und Menge
    fireEvent.click(screen.getByRole('button', { name: 'Rindertatar öffnen, Schritt 3 von 3' }));
    expect(stand()).toEqual(['Tatar anrichten.', '5 Portionen']);
    await act(async () => {});
  });

  test('steht das Rezept mit dem Timer nach dem Schließen wieder vorn, verschwindet der Hinweis, es laufe im Hintergrund', async () => {
    const hinweis = '„Rote-Bete-Suppe“ läuft im Hintergrund';
    oeffneSuppe();
    await enterCookingMode();
    zuSchritt(2);
    fireEvent.click(document.querySelector('.step-timer-start-btn'));
    tippeAufTatar();
    fireEvent.click(screen.getByRole('button', { name: 'Kochmodus beenden' }));
    expect(stand()).toEqual(['Rindertatar', '5 Portionen']);
    expect(screen.getByText(hinweis)).toBeInTheDocument();
    schliesse();
    expect(imKochmodus()).toBe(true);
    expect([activeStepIndex(), stand()[1]]).toEqual([1, '15 Portionen']);
    expect(screen.queryByText(hinweis)).not.toBeInTheDocument();
    await act(async () => {});
  });

  test('dazugenommen kommt es mit der Menge aus der Zutat; kocht es schon mit, gelten beim Antippen sein Schritt und seine Portionen', async () => {
    oeffneSuppe();
    await enterCookingMode();
    zuSchritt(3);
    const verknuepft = within(openSheet()).getByRole('region', { name: 'Verknüpfte Rezepte' });
    fireEvent.click(within(verknuepft).getByRole('button', { name: 'Rindertatar dazunehmen' }));
    expect(stand()).toEqual(['Filet fein würfeln.', '5 Portionen']);
    zuSchritt(2);
    portionen('+');
    fireEvent.click(screen.getByRole('button', { name: 'Rote-Bete-Suppe öffnen, Schritt 3 von 3' }));

    tippeAufTatar();
    expect(stand()).toEqual(['Abschmecken und kalt stellen.', '6 Portionen']);
    fireEvent.click(screen.getByRole('button', { name: 'Rote-Bete-Suppe öffnen, Schritt 3 von 3' }));
    expect(stand()).toEqual(['Suppe pürieren.', '15 Portionen']);
    await act(async () => {});
  });

  test('steht es selbst im Menü, kommt es mit dessen Portionen dazu', async () => {
    oeffneSuppe({ menu: { id: 'menu-1', name: 'Heiligabend', sections: [{ name: 'Vorspeise', recipeIds: ['suppe', 'tatar'] }] } });
    await enterCookingMode();
    fireEvent.click(within(openSheet()).getByRole('button', { name: 'Rindertatar dazunehmen' }));
    expect(stand()).toEqual(['Filet fein würfeln.', '15 Portionen']);
    await act(async () => {});
  });

  test('wer aus dem verlinkten Rezept heraus ein drittes dazunimmt, bekommt es mit seinen eigenen Portionen', async () => {
    oeffneSuppe({ menuPortionCount: null });
    await enterCookingMode();
    portionen('+', 3);
    tippeAufTatar();
    addRecipeViaSearch('klö', 'Kartoffelklöße');
    expect(titleBarTitle()).toBe('Kartoffelklöße');
    expect([activeStepIndex(), stand()[1]]).toEqual([0, '8 Portionen']);
    await act(async () => {});
  });
});
