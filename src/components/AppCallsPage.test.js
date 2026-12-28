import React from 'react';
import { act, render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import AppCallsPage from './AppCallsPage';
import { aktuellerHinweis } from '../utils/hinweis';
import { uebernimmListenAenderungen } from '../utils/listenAenderungen';
import { INGREDIENT_MATCH_CREATE_NEW_OPTION } from '../hooks/useIngredientIDMatching';

let mockNutritionReferenceState = { rows: [], loading: false, reload: jest.fn(), lastUpdatedAt: null };
const mockGetIngredientIdSuggestions = jest.fn(() => []);
const mockSetCustomIngredientMatchingTerms = jest.fn();
const mockNutritionModalProps = jest.fn();
const mockSetDoc = jest.fn(() => Promise.resolve());
const mockHttpsCallable = jest.fn();

jest.mock('../firebase', () => ({
  db: {},
  functions: {},
}));

jest.mock('firebase/functions', () => ({
  httpsCallable: (...args) => mockHttpsCallable(...args),
}));

jest.mock('firebase/firestore', () => ({
  doc: jest.fn((db, coll, id) => `${coll}/${id}`),
  getDoc: () => Promise.resolve({ exists: () => false }),
  serverTimestamp: jest.fn(() => 'server-ts'),
  setDoc: (...args) => mockSetDoc(...args),
}));

jest.mock('./NutritionModal', () => function MockNutritionModal(props) {
  const { recipe, onClose, onEnsureIngredientIDs } = props;
  mockNutritionModalProps(props);
  return (
    <div data-testid="nutrition-modal-mock">
      <p>Nährwerte Mock {recipe?.title}</p>
      <button onClick={() => onEnsureIngredientIDs?.()}>IDs prüfen</button>
      <button onClick={onClose}>Schließen</button>
    </div>
  );
});

jest.mock('../contexts/NutritionReferenceContext', () => ({
  useNutritionReference: () => mockNutritionReferenceState,
}));

jest.mock('../utils/ingredientIdMatching', () => {
  const actual = jest.requireActual('../utils/ingredientIdMatching');
  return {
    ...actual,
    getIngredientIdSuggestions: (...args) => mockGetIngredientIdSuggestions(...args),
    setCustomIngredientMatchingTerms: (...args) => mockSetCustomIngredientMatchingTerms(...args),
    initializeCommonUnitsFromFirebase: jest.fn(() => Promise.resolve()),
    initializeIgnoredMarkersFromFirebase: jest.fn(() => Promise.resolve()),
  };
});

// Mock utility modules
jest.mock('../utils/appCallsFirestore', () => ({
  getAppCalls: jest.fn(() => Promise.resolve([])),
  getAppCallDays: jest.fn(() => Promise.resolve([])),
  getAppCallAggregates: jest.fn(() => Promise.resolve([])),
  APP_CALLS_LIMIT: 5000,
}));

jest.mock('../utils/recipeCallsFirestore', () => ({
  getRecipeCalls: jest.fn(() => Promise.resolve([])),
  getRecipeCallDays: jest.fn(() => Promise.resolve([])),
  getRecipeCallAggregates: jest.fn(() => Promise.resolve([])),
  RECIPE_CALLS_LIMIT: 5000,
}));

jest.mock('../utils/nutzungFirestore', () => ({
  getNutzungTage: jest.fn(() => Promise.resolve([])),
}));

jest.mock('../utils/imageUtils', () => ({
  isBase64Image: jest.fn(() => false),
}));

jest.mock('../utils/recipeFirestore', () => ({
  enableRecipeSharing: jest.fn(() => Promise.resolve()),
}));

jest.mock('../utils/settingsFirestore', () => ({
  getSetting: () => Promise.resolve([]),
  saveSettings: jest.fn(() => Promise.resolve()),
}));

jest.mock('../utils/customLists', () => ({
  getButtonIcons: jest.fn(() => Promise.resolve({})),
  DEFAULT_BUTTON_ICONS: { closeButtonDefaultImg: '✕', saveRecipe: '💾' },
  getEffectiveIcon: jest.fn((icons, key, isDarkMode) => {
    if (isDarkMode && icons[`${key}Dark`]) return icons[`${key}Dark`];
    return icons[key] ?? '';
  }),
  getDarkModePreference: jest.fn(() => false),
  getInspirationListSettings: jest.fn(() =>
    Promise.resolve({
      inspirationListName: 'Inspirationen',
      inspirationListDescription: 'Interaktive Liste',
      inspirationTargetListName: 'Für jeden Tag',
      inspirationTargetListDescription: 'Klassische Liste',
    })
  ),
  DEFAULT_INSPIRATION_LIST_NAME: 'Inspirationen',
  DEFAULT_INSPIRATION_LIST_DESCRIPTION: '',
  DEFAULT_INSPIRATION_TARGET_LIST_NAME: 'Für jeden Tag',
  DEFAULT_INSPIRATION_TARGET_LIST_DESCRIPTION: '',
  DEFAULT_STANDARD_INGREDIENT_UNITS: ['g', 'kg'],
  DEFAULT_STANDARD_INGREDIENT_ADJECTIVES: ['frisch', 'warm'],
  COMMON_ADJECTIVE_GROUPS: ['temperature', 'state', 'sizing', 'protected'],
  COMMON_UNIT_GROUPS: ['volume', 'kitchenSize', 'weight', 'dimension'],
  DEFAULT_COMMON_UNITS: {
    volume: ['ml', 'l'],
    kitchenSize: ['Esslöffel'],
    weight: ['g', 'kg'],
    dimension: ['cm'],
  },
  getCustomLists: jest.fn(() =>
    Promise.resolve({ cuisineTypes: ['Spanisch', 'Italienisch'], cuisineGroups: [] })
  ),
  saveCustomLists: jest.fn(() => Promise.resolve()),
  getStandardIngredientTerms: jest.fn(() =>
    Promise.resolve({ standardUnits: ['Tasse'], standardAdjectives: ['frisch'] })
  ),
  getCommonAdjectives: jest.fn(() =>
    Promise.resolve({ temperature: [], state: [], sizing: [], protected: [] })
  ),
  saveCommonAdjectives: jest.fn(() => Promise.resolve()),
  getIgnoredTerms: jest.fn(() => Promise.resolve(['optional', 'ggf', 'gegebenenfalls'])),
  saveIgnoredTerms: jest.fn(() => Promise.resolve()),
  getCommonUnits: jest.fn(() =>
    Promise.resolve({ volume: [], kitchenSize: [], weight: [], dimension: [] })
  ),
  saveCommonUnits: jest.fn(() => Promise.resolve()),
}));

jest.mock('../utils/listenAenderungen');

jest.mock('../utils/cuisineProposalsFirestore', () => ({
  getCuisineProposals: jest.fn(() => Promise.resolve([])),
  addCuisineProposal: jest.fn(() => Promise.resolve('new-id')),
  updateCuisineProposal: jest.fn(() => Promise.resolve()),
  releaseCuisineProposal: jest.fn(() => Promise.resolve()),
  discardCuisineProposal: jest.fn(() => Promise.resolve()),
}));

const adminUser = {
  id: 'admin-1',
  vorname: 'Admin',
  nachname: 'User',
  email: 'admin@example.com',
  role: 'admin',
  appCalls: true,
};

const moderatorUser = {
  id: 'moderator-1',
  vorname: 'Moderator',
  nachname: 'User',
  email: 'moderator@example.com',
  role: 'moderator',
  appCalls: true,
};

/** Öffnet einen Reiter und wartet, bis er seine Listen, Einheiten und Icons hat. */
const oeffneTab = async (name) => {
  fireEvent.click(await screen.findByText(name));
  await act(async () => {});
};

describe('AppCallsPage – Kulinariktypen release with rename', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockHttpsCallable.mockReset();
    mockHttpsCallable.mockImplementation((_functions, fnName) => {
      if (fnName === 'runNutritionRecalcForFlaggedRecipes') {
        return jest.fn(() => Promise.resolve({
          data: { updatedRecipes: [], failedRecipes: [], affectedRecipeCount: 0 },
        }));
      }
      return jest.fn(() => Promise.resolve({ data: {} }));
    });
    mockSetDoc.mockClear();
    mockSetCustomIngredientMatchingTerms.mockClear();
    mockNutritionReferenceState = { rows: [], loading: false, reload: jest.fn(), lastUpdatedAt: null };
    mockGetIngredientIdSuggestions.mockReset();
    mockGetIngredientIdSuggestions.mockReturnValue([]);
    mockNutritionModalProps.mockReset();
    const { getCustomLists, saveCustomLists, getButtonIcons, getEffectiveIcon, getInspirationListSettings } = require('../utils/customLists');
    getButtonIcons.mockResolvedValue({});
    getEffectiveIcon.mockImplementation((icons, key, isDarkMode) => {
      if (isDarkMode && icons[`${key}Dark`]) return icons[`${key}Dark`];
      return icons[key] ?? '';
    });
    getCustomLists.mockResolvedValue({
      cuisineTypes: ['Spanisch', 'Italienisch'],
      cuisineGroups: [],
    });
    saveCustomLists.mockResolvedValue();
    getInspirationListSettings.mockResolvedValue({
      inspirationListName: 'Inspirationen',
      inspirationListDescription: 'Interaktive Liste',
      inspirationTargetListName: 'Für jeden Tag',
      inspirationTargetListDescription: 'Klassische Liste',
    });
    const { getAppCalls } = require('../utils/appCallsFirestore');
    getAppCalls.mockResolvedValue([]);
    const { getRecipeCalls } = require('../utils/recipeCallsFirestore');
    getRecipeCalls.mockResolvedValue([]);
    const { getCuisineProposals, releaseCuisineProposal } = require('../utils/cuisineProposalsFirestore');
    getCuisineProposals.mockResolvedValue([]);
    releaseCuisineProposal.mockResolvedValue();
  });

  test('releasing an unedited proposal adds it to cuisineTypes without modifying other types', async () => {
    const { getCuisineProposals, releaseCuisineProposal } = require('../utils/cuisineProposalsFirestore');
    const { saveCustomLists } = require('../utils/customLists');
    getCuisineProposals.mockResolvedValueOnce([
      { id: 'p1', name: 'Spanisch', originalName: 'Spanisch', groupName: null, released: false, source: 'recipe_form' },
    ]);

    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[{ id: 'r1', kulinarik: ['Spanisch'] }]}
        onUpdateRecipe={jest.fn()}
      />
    );

    // Switch to Kulinariktypen tab
    await oeffneTab('Kulinariktypen');

    // Wait for proposals to load and click Freigeben
    await waitFor(() => screen.getByTitle('Kulinariktyp freigeben'));
    fireEvent.click(screen.getByTitle('Kulinariktyp freigeben'));

    await waitFor(() => expect(releaseCuisineProposal).toHaveBeenCalledWith('p1'));

    // cuisineTypes already contains 'Spanisch', so list stays the same
    await waitFor(() => expect(saveCustomLists).toHaveBeenCalledWith(
      expect.objectContaining({ cuisineTypes: expect.arrayContaining(['Spanisch', 'Italienisch']) })
    ));
  });

  test('releasing a renamed proposal replaces the original name in cuisineTypes', async () => {
    const { getCuisineProposals, releaseCuisineProposal } = require('../utils/cuisineProposalsFirestore');
    const { saveCustomLists } = require('../utils/customLists');
    getCuisineProposals.mockResolvedValueOnce([
      {
        id: 'p1',
        name: 'Spanische Küche',
        originalName: 'Spanisch',
        groupName: null,
        released: false,
        source: 'recipe_form',
      },
    ]);

    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[{ id: 'r1', kulinarik: ['Spanisch'] }]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Kulinariktypen');

    await waitFor(() => screen.getByTitle('Kulinariktyp freigeben'));
    fireEvent.click(screen.getByTitle('Kulinariktyp freigeben'));

    await waitFor(() => expect(releaseCuisineProposal).toHaveBeenCalledWith('p1'));

    await waitFor(() => expect(saveCustomLists).toHaveBeenCalledWith(
      expect.objectContaining({
        cuisineTypes: expect.arrayContaining(['Spanische Küche', 'Italienisch']),
      })
    ));

    // 'Spanisch' must no longer be in the saved list
    const savedArg = saveCustomLists.mock.calls[0][0];
    expect(savedArg.cuisineTypes).not.toContain('Spanisch');
  });

  test('releasing a renamed proposal renames the type everywhere before it leaves the proposals', async () => {
    const { getCuisineProposals, releaseCuisineProposal } = require('../utils/cuisineProposalsFirestore');
    const { saveCustomLists } = require('../utils/customLists');
    const proposal = { groupName: null, released: false, source: 'recipe_form' };
    getCuisineProposals.mockResolvedValueOnce([
      { ...proposal, id: 'p1', name: 'Spanische Küche', originalName: 'Spanisch' },
      { ...proposal, id: 'p2', name: 'Spanische Küche', originalName: 'spanisch (neu)' },
    ]);

    render(<AppCallsPage onBack={jest.fn()} currentUser={adminUser} />);
    await oeffneTab('Kulinariktypen');
    fireEvent.click(screen.getAllByTitle('Kulinariktyp freigeben')[0]);

    await waitFor(() => expect(releaseCuisineProposal).toHaveBeenCalledTimes(2));
    expect(uebernimmListenAenderungen.mock.calls).toEqual([[
      'cuisineTypes', [{ von: 'Spanisch', nach: 'Spanische Küche' }, { von: 'spanisch (neu)', nach: 'Spanische Küche' }],
    ]]);
    const reihenfolge = [uebernimmListenAenderungen, saveCustomLists, releaseCuisineProposal].map(({ mock }) => mock.invocationCallOrder[0]);
    expect(reihenfolge).toEqual([...reihenfolge].sort((x, y) => x - y));
  });

  test('releasing a renamed proposal updates group children correctly', async () => {
    const { getCuisineProposals } = require('../utils/cuisineProposalsFirestore');
    const { getCustomLists, saveCustomLists } = require('../utils/customLists');
    getCustomLists.mockResolvedValue({
      cuisineTypes: ['Spanisch', 'Italienisch'],
      cuisineGroups: [
        { name: 'Europäisch', children: ['Spanisch', 'Italienisch'] },
      ],
    });
    getCuisineProposals.mockResolvedValueOnce([
      {
        id: 'p1',
        name: 'Spanische Küche',
        originalName: 'Spanisch',
        groupName: 'Europäisch',
        released: false,
        source: 'recipe_form',
      },
    ]);

    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Kulinariktypen');

    await waitFor(() => screen.getByTitle('Kulinariktyp freigeben'));
    fireEvent.click(screen.getByTitle('Kulinariktyp freigeben'));

    await waitFor(() => expect(saveCustomLists).toHaveBeenCalled());

    const savedArg = saveCustomLists.mock.calls[0][0];
    const europäisch = savedArg.cuisineGroups.find(g => g.name === 'Europäisch');
    expect(europäisch.children).toContain('Spanische Küche');
    expect(europäisch.children).not.toContain('Spanisch');
    expect(europäisch.children).toContain('Italienisch');
  });

  test('releasing a proposal without originalName falls back to current behavior', async () => {
    const { getCuisineProposals, releaseCuisineProposal } = require('../utils/cuisineProposalsFirestore');
    const { getCustomLists, saveCustomLists } = require('../utils/customLists');
    // No originalName field (legacy proposal)
    getCuisineProposals.mockResolvedValueOnce([
      { id: 'p1', name: 'Mexikanisch', groupName: null, released: false, source: 'manual' },
    ]);
    getCustomLists.mockResolvedValue({
      cuisineTypes: ['Spanisch'],
      cuisineGroups: [],
    });

    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Kulinariktypen');

    await waitFor(() => screen.getByTitle('Kulinariktyp freigeben'));
    fireEvent.click(screen.getByTitle('Kulinariktyp freigeben'));

    await waitFor(() => expect(releaseCuisineProposal).toHaveBeenCalledWith('p1'));

    await waitFor(() => expect(saveCustomLists).toHaveBeenCalledWith(
      expect.objectContaining({
        cuisineTypes: expect.arrayContaining(['Spanisch', 'Mexikanisch']),
      })
    ));
  });
});

describe('AppCallsPage – Offene Vorschläge: Fehler, Duplikate, Verwerfen', () => {
  const renderKulinarikTab = async () => {
    render(
      <AppCallsPage onBack={jest.fn()} currentUser={adminUser} recipes={[]} onUpdateRecipe={jest.fn()} />
    );
    await oeffneTab('Kulinariktypen');
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useRealTimers();
    mockNutritionReferenceState = { rows: [], loading: false, reload: jest.fn(), lastUpdatedAt: null };
    const { getCustomLists, saveCustomLists, getButtonIcons, getInspirationListSettings } = require('../utils/customLists');
    getButtonIcons.mockResolvedValue({});
    getCustomLists.mockResolvedValue({
      cuisineTypes: ['Spanisch', 'Deutsch'],
      cuisineGroups: [{ name: 'Europäisch', children: ['Spanisch', 'Deutsch'] }],
    });
    saveCustomLists.mockResolvedValue();
    getInspirationListSettings.mockResolvedValue({
      inspirationListName: 'Inspirationen',
      inspirationListDescription: 'Interaktive Liste',
      inspirationTargetListName: 'Für jeden Tag',
      inspirationTargetListDescription: 'Klassische Liste',
    });
    const { getAppCalls } = require('../utils/appCallsFirestore');
    getAppCalls.mockResolvedValue([]);
    const { getRecipeCalls } = require('../utils/recipeCallsFirestore');
    getRecipeCalls.mockResolvedValue([]);
    const { getCuisineProposals, releaseCuisineProposal, discardCuisineProposal } = require('../utils/cuisineProposalsFirestore');
    getCuisineProposals.mockResolvedValue([
      { id: 'p1', name: 'Deutsch', originalName: 'Deutsch', groupName: null, released: false, source: 'recipe_form' },
    ]);
    releaseCuisineProposal.mockResolvedValue();
    discardCuisineProposal.mockResolvedValue();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('a failed release shows an error and keeps the proposal, so it can be released again', async () => {
    erwarteMeldung('Error releasing cuisine proposal: Error: denied');
    const { releaseCuisineProposal } = require('../utils/cuisineProposalsFirestore');
    releaseCuisineProposal.mockRejectedValueOnce(Object.assign(new Error('denied'), { code: 'permission-denied' }));

    await renderKulinarikTab();
    fireEvent.click(await screen.findByTitle('Kulinariktyp freigeben'));

    expect(await screen.findByRole('alert')).toHaveTextContent('„Deutsch“ konnte nicht freigegeben werden: Keine Berechtigung');
    expect(screen.getByText('Deutsch', { selector: '.cuisine-proposal-name' })).toBeInTheDocument();

    fireEvent.click(screen.getByTitle('Kulinariktyp freigeben'));
    expect(await screen.findByText('Keine offenen Kulinariktypen vorhanden.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('if the recipes cannot be renamed, neither the lists nor the proposal change', async () => {
    erwarteMeldung('Error releasing cuisine proposal: Error: offline');
    const { getCuisineProposals, releaseCuisineProposal } = require('../utils/cuisineProposalsFirestore');
    const { saveCustomLists } = require('../utils/customLists');
    getCuisineProposals.mockResolvedValue([{ id: 'p1', name: 'Deutsche Küche', originalName: 'Deutsch', groupName: null }]);
    uebernimmListenAenderungen.mockRejectedValueOnce(new Error('offline'));

    await renderKulinarikTab();
    fireEvent.click(await screen.findByTitle('Kulinariktyp freigeben'));

    expect(await screen.findByRole('alert')).toHaveTextContent('„Deutsche Küche“ konnte nicht freigegeben werden: offline');
    expect(screen.getByText('Deutsche Küche', { selector: '.cuisine-proposal-name' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Deutsch umbenennen' })).toBeInTheDocument();
    expect(saveCustomLists).not.toHaveBeenCalled();
    expect(releaseCuisineProposal).not.toHaveBeenCalled();
  });

  test('releasing a proposal also releases same-name duplicates and removes them from the list', async () => {
    const { getCuisineProposals, releaseCuisineProposal } = require('../utils/cuisineProposalsFirestore');
    getCuisineProposals.mockResolvedValue([
      { id: 'p1', name: 'Deutsch', originalName: 'Deutsch', groupName: null, released: false, source: 'recipe_form' },
      { id: 'p2', name: 'deutsch', originalName: 'deutsch', groupName: null, released: false, source: 'recipe_form' },
    ]);

    await renderKulinarikTab();
    await waitFor(() => expect(screen.getAllByTitle('Kulinariktyp freigeben')).toHaveLength(2));
    fireEvent.click(screen.getAllByTitle('Kulinariktyp freigeben')[0]);

    await waitFor(() => expect(screen.getByText('Keine offenen Kulinariktypen vorhanden.')).toBeInTheDocument());
    expect(releaseCuisineProposal).toHaveBeenCalledWith('p1');
    expect(releaseCuisineProposal).toHaveBeenCalledWith('p2');
  });

  test('discarding hides the row at once and deletes it after the undo window', async () => {
    const { discardCuisineProposal } = require('../utils/cuisineProposalsFirestore');
    const { saveCustomLists } = require('../utils/customLists');

    await renderKulinarikTab();
    await screen.findAllByRole('button', { name: 'Deutsch entfernen' });
    const deleteButton = within(document.querySelector('.cuisine-proposal-list'))
      .getByRole('button', { name: 'Deutsch entfernen' });
    jest.useFakeTimers();
    fireEvent.click(deleteButton);

    expect(screen.queryByText('Deutsch', { selector: '.cuisine-proposal-name' })).not.toBeInTheDocument();
    expect(screen.getByText('„Deutsch“ verworfen')).toBeInTheDocument();
    expect(discardCuisineProposal).not.toHaveBeenCalled();

    act(() => jest.advanceTimersByTime(6000));
    jest.useRealTimers();

    await waitFor(() => expect(discardCuisineProposal).toHaveBeenCalledWith('p1'));
    expect(uebernimmListenAenderungen.mock.calls).toEqual([['cuisineTypes', [{ von: 'Deutsch', nach: null }]]]);
    expect(saveCustomLists).toHaveBeenCalledWith({
      cuisineTypes: ['Spanisch'],
      cuisineGroups: [{ name: 'Europäisch', children: ['Spanisch'] }],
    });
  });

  test('discarding a renamed proposal removes the name from the recipe, not the existing type it was renamed to', async () => {
    const { getCuisineProposals, discardCuisineProposal } = require('../utils/cuisineProposalsFirestore');
    const { saveCustomLists } = require('../utils/customLists');
    getCuisineProposals.mockResolvedValue([{ id: 'p1', name: 'Spanisch', originalName: 'Deutsch', groupName: null }]);

    await renderKulinarikTab();
    jest.useFakeTimers();
    fireEvent.click(within(document.querySelector('.cuisine-proposal-list')).getByRole('button', { name: 'Spanisch entfernen' }));
    act(() => jest.advanceTimersByTime(6000));
    jest.useRealTimers();

    await waitFor(() => expect(discardCuisineProposal).toHaveBeenCalledWith('p1'));
    expect(uebernimmListenAenderungen.mock.calls).toEqual([['cuisineTypes', [{ von: 'Deutsch', nach: null }]]]);
    expect(saveCustomLists.mock.calls[0][0].cuisineTypes).toEqual(['Spanisch']);
  });

  test('mobile: left-swipe reveals the delete action and discards after the undo window', async () => {
    const { discardCuisineProposal } = require('../utils/cuisineProposalsFirestore');

    await renderKulinarikTab();
    const name = await screen.findByText('Deutsch', { selector: '.cuisine-proposal-name' });
    const content = name.closest('.cuisine-proposal-row-content');
    fireEvent.touchStart(content, { touches: [{ clientX: 300, clientY: 10 }] });
    fireEvent.touchMove(content, { touches: [{ clientX: 200, clientY: 12 }] });
    fireEvent.touchEnd(content);

    const swipeAction = document.querySelector('.cuisine-proposal-row .swipe-delete-action');
    expect(swipeAction.closest('.cuisine-proposal-row')).toHaveClass('swipe-delete-active');
    jest.useFakeTimers();
    fireEvent.click(swipeAction);
    expect(screen.queryByText('Deutsch', { selector: '.cuisine-proposal-name' })).not.toBeInTheDocument();
    act(() => jest.advanceTimersByTime(6000));
    jest.useRealTimers();

    await waitFor(() => expect(discardCuisineProposal).toHaveBeenCalledWith('p1'));
  });

  test('Rückgängig restores a discarded proposal without deleting it', async () => {
    const { discardCuisineProposal } = require('../utils/cuisineProposalsFirestore');

    await renderKulinarikTab();
    await screen.findAllByRole('button', { name: 'Deutsch entfernen' });
    const deleteButton = within(document.querySelector('.cuisine-proposal-list'))
      .getByRole('button', { name: 'Deutsch entfernen' });
    jest.useFakeTimers();
    fireEvent.click(deleteButton);
    fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
    act(() => jest.advanceTimersByTime(6000));
    jest.useRealTimers();

    expect(screen.getByText('Deutsch', { selector: '.cuisine-proposal-name' })).toBeInTheDocument();
    expect(discardCuisineProposal).not.toHaveBeenCalled();
  });
});

describe('AppCallsPage – Kulinariktypen & Gruppen management', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockNutritionReferenceState = { rows: [], loading: false, reload: jest.fn(), lastUpdatedAt: null };
    mockGetIngredientIdSuggestions.mockReset();
    mockGetIngredientIdSuggestions.mockReturnValue([]);
    mockNutritionModalProps.mockReset();
    const { getCustomLists, saveCustomLists, getButtonIcons, getInspirationListSettings } = require('../utils/customLists');
    getButtonIcons.mockResolvedValue({});
    getCustomLists.mockResolvedValue({
      cuisineTypes: ['Spanisch', 'Italienisch'],
      cuisineGroups: [{ name: 'Europäisch', children: ['Spanisch'] }],
    });
    saveCustomLists.mockResolvedValue();
    getInspirationListSettings.mockResolvedValue({
      inspirationListName: 'Inspirationen',
      inspirationListDescription: 'Interaktive Liste',
      inspirationTargetListName: 'Für jeden Tag',
      inspirationTargetListDescription: 'Klassische Liste',
    });
    const { getAppCalls } = require('../utils/appCallsFirestore');
    getAppCalls.mockResolvedValue([]);
    const { getRecipeCalls } = require('../utils/recipeCallsFirestore');
    getRecipeCalls.mockResolvedValue([]);
    const { getCuisineProposals } = require('../utils/cuisineProposalsFirestore');
    getCuisineProposals.mockResolvedValue([]);
  });

  test('Kulinariktypen tab shows existing cuisineTypes list', async () => {
    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Kulinariktypen');

    // 'Spanisch' appears in both the types list item and in the Europäisch group children
    const spanischItems = await screen.findAllByText('Spanisch');
    expect(spanischItems.length).toBe(2);
    expect(screen.getByText('Kulinarik-Typen')).toBeInTheDocument();
    expect(screen.getAllByText('Italienisch').length).toBeGreaterThanOrEqual(1);
  });

  test('Kulinariktypen tab shows existing cuisineGroups', async () => {
    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Kulinariktypen');

    expect(await screen.findByText('Europäisch')).toBeInTheDocument();
  });

  test('adding a new cuisineType saves it', async () => {
    const { saveCustomLists } = require('../utils/customLists');

    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Kulinariktypen');

    const input = await screen.findByPlaceholderText('Neuen Kulinarik-Typ hinzufügen...');
    fireEvent.change(input, { target: { value: 'Mexikanisch' } });
    fireEvent.click(screen.getAllByRole('button', { name: /Hinzufügen/i })[0]);

    await waitFor(() => expect(saveCustomLists).toHaveBeenCalledWith(
      expect.objectContaining({
        cuisineTypes: expect.arrayContaining(['Spanisch', 'Italienisch', 'Mexikanisch']),
      })
    ));
  });

  const zeigeTypen = async () => {
    render(<AppCallsPage onBack={jest.fn()} currentUser={adminUser} />);
    await oeffneTab('Kulinariktypen');
  };
  const typen = () => Array.from(document.querySelectorAll('.list-item > span')).map((el) => el.textContent);
  const OHNE_SPANISCH = { cuisineTypes: ['Italienisch'], cuisineGroups: [{ name: 'Europäisch', children: [] }] };

  test('a removed cuisineType disappears at once; recipes and lists follow after the undo window', async () => {
    const { saveCustomLists } = require('../utils/customLists');
    await zeigeTypen();
    jest.useFakeTimers();
    fireEvent.click(screen.getByRole('button', { name: 'Spanisch entfernen' }));

    expect(typen()).toEqual(['Italienisch']);
    expect(screen.queryByText('Spanisch')).not.toBeInTheDocument();
    expect(uebernimmListenAenderungen).not.toHaveBeenCalled();

    await act(() => jest.advanceTimersByTimeAsync(6000));
    jest.useRealTimers();
    expect(uebernimmListenAenderungen.mock.calls).toEqual([['cuisineTypes', [{ von: 'Spanisch', nach: null }]]]);
    expect(saveCustomLists.mock.calls).toEqual([[OHNE_SPANISCH]]);
    expect(typen()).toEqual(['Italienisch']);
  });

  test('Rückgängig keeps the cuisineType at its position and saves nothing', async () => {
    const { saveCustomLists } = require('../utils/customLists');
    await zeigeTypen();
    jest.useFakeTimers();
    fireEvent.click(screen.getByRole('button', { name: 'Spanisch entfernen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
    await act(() => jest.advanceTimersByTimeAsync(6000));
    jest.useRealTimers();

    expect(typen()).toEqual(['Spanisch', 'Italienisch']);
    expect(uebernimmListenAenderungen).not.toHaveBeenCalled();
    expect(saveCustomLists).not.toHaveBeenCalled();
  });

  test('adding a type that was just removed takes the removal back', async () => {
    await zeigeTypen();
    jest.useFakeTimers();
    fireEvent.click(screen.getByRole('button', { name: 'Spanisch entfernen' }));
    fireEvent.change(screen.getByLabelText('Neuen Kulinarik-Typ eingeben'), { target: { value: ' spanisch ' } });
    fireEvent.click(screen.getAllByRole('button', { name: /Hinzufügen/i })[0]);
    await act(() => jest.advanceTimersByTimeAsync(6000));
    jest.useRealTimers();

    expect(typen()).toEqual(['Spanisch', 'Italienisch']);
    expect(screen.getByLabelText('Neuen Kulinarik-Typ eingeben')).toHaveValue('');
    expect(uebernimmListenAenderungen).not.toHaveBeenCalled();
  });

  test('renaming a cuisineType renames it everywhere, then in the lists', async () => {
    const { saveCustomLists } = require('../utils/customLists');
    await zeigeTypen();
    fireEvent.click(screen.getByRole('button', { name: 'Spanisch umbenennen' }));
    const feld = screen.getByRole('textbox', { name: 'Kulinariktyp umbenennen' });
    fireEvent.change(feld, { target: { value: 'Spanische Küche ' } });
    fireEvent.keyDown(feld, { key: 'Enter' });

    expect(typen()).toEqual(['Spanische Küche', 'Italienisch']);
    await waitFor(() => expect(saveCustomLists).toHaveBeenCalledWith({
      cuisineTypes: ['Spanische Küche', 'Italienisch'], cuisineGroups: [{ name: 'Europäisch', children: ['Spanische Küche'] }],
    }));
    expect(uebernimmListenAenderungen.mock.calls).toEqual([['cuisineTypes', [{ von: 'Spanisch', nach: 'Spanische Küche' }]]]);
  });

  test('if renaming fails, the old name is back and a hint says so', async () => {
    erwarteMeldung('Error saving cuisine lists: Error: offline');
    const { saveCustomLists } = require('../utils/customLists');
    uebernimmListenAenderungen.mockRejectedValueOnce(new Error('offline'));
    await zeigeTypen();
    fireEvent.click(screen.getByRole('button', { name: 'Spanisch umbenennen' }));
    const feld = screen.getByRole('textbox', { name: 'Kulinariktyp umbenennen' });
    fireEvent.change(feld, { target: { value: 'Iberisch' } });
    await act(async () => fireEvent.keyDown(feld, { key: 'Enter' }));

    expect(typen()).toEqual(['Spanisch', 'Italienisch']);
    expect(saveCustomLists).not.toHaveBeenCalled();
    expect(aktuellerHinweis().text).toMatch(/^Fehler beim Speichern der Kulinarik-Listen/);
  });

  test('Rückgängig puts a removed group back and saves again', async () => {
    const { saveCustomLists } = require('../utils/customLists');
    await zeigeTypen();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Europäisch entfernen' })));
    expect(saveCustomLists.mock.calls).toEqual([[{ cuisineTypes: ['Spanisch', 'Italienisch'], cuisineGroups: [] }]]);

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' })));
    expect(saveCustomLists).toHaveBeenLastCalledWith({
      cuisineTypes: ['Spanisch', 'Italienisch'], cuisineGroups: [{ name: 'Europäisch', children: ['Spanisch'] }],
    });
    expect(uebernimmListenAenderungen.mock.calls.every(([, aenderungen]) => aenderungen.length === 0)).toBe(true);
  });

  test('adding a new cuisineGroup saves it', async () => {
    const { saveCustomLists } = require('../utils/customLists');

    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Kulinariktypen');

    const input = await screen.findByPlaceholderText('Neue Gruppe hinzufügen (z.B. Asiatische Küche)...');
    fireEvent.change(input, { target: { value: 'Asiatisch' } });

    const addButtons = screen.getAllByRole('button', { name: /Hinzufügen/i });
    fireEvent.click(addButtons[1]);

    await waitFor(() => expect(saveCustomLists).toHaveBeenCalledWith(
      expect.objectContaining({
        cuisineGroups: expect.arrayContaining([
          expect.objectContaining({ name: 'Asiatisch' }),
        ]),
      })
    ));
  });
});

describe('AppCallsPage – Nährwertberechnungen tab', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockNutritionReferenceState = { rows: [], loading: false, reload: jest.fn(), lastUpdatedAt: null };
    mockGetIngredientIdSuggestions.mockReset();
    mockGetIngredientIdSuggestions.mockReturnValue([]);
    mockNutritionModalProps.mockReset();
    const {
      getCustomLists,
      getButtonIcons,
      getInspirationListSettings,
      getStandardIngredientTerms,
    } = require('../utils/customLists');
    getButtonIcons.mockResolvedValue({});
    getCustomLists.mockResolvedValue({ cuisineTypes: [], cuisineGroups: [] });
    getStandardIngredientTerms.mockResolvedValue({
      standardUnits: ['Tasse'],
      standardAdjectives: ['frisch'],
    });
    getInspirationListSettings.mockResolvedValue({
      inspirationListName: 'Inspirationen',
      inspirationListDescription: 'Interaktive Liste',
      inspirationTargetListName: 'Für jeden Tag',
      inspirationTargetListDescription: 'Klassische Liste',
    });
    const { getAppCalls } = require('../utils/appCallsFirestore');
    getAppCalls.mockResolvedValue([]);
    const { getRecipeCalls } = require('../utils/recipeCallsFirestore');
    getRecipeCalls.mockResolvedValue([]);
    const { getCuisineProposals } = require('../utils/cuisineProposalsFirestore');
    getCuisineProposals.mockResolvedValue([]);
  });

  test('shows recipe title for pending calculations', async () => {
    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[
          { id: 'r1', title: 'Spaghetti Carbonara', naehrwerte: { calcPending: true, calcPendingAt: Date.now() } },
        ]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Nährwertberechnungen');

    expect(await screen.findByText('Spaghetti Carbonara')).toBeInTheDocument();
  });

  test('shows "—" when calcPendingAt is not set', async () => {
    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[
          { id: 'r1', title: 'Gemüsesuppe', naehrwerte: { calcPending: true } },
        ]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Nährwertberechnungen');

    await screen.findByText('Gemüsesuppe');
    expect(screen.getByText('—')).toBeInTheDocument();
  });

  test('shows recipe id as fallback when title is missing', async () => {
    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[
          { id: 'recipe-42', naehrwerte: { calcPending: true } },
        ]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Nährwertberechnungen');

    expect(await screen.findByText('recipe-42')).toBeInTheDocument();
  });

  test('shows "Keine aktiven Berechnungen vorhanden." when no pending', async () => {
    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[{ id: 'r1', title: 'Kuchen', naehrwerte: { calcPending: false } }]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Nährwertberechnungen');

    expect(await screen.findByText('Keine aktiven Berechnungen vorhanden.')).toBeInTheDocument();
  });

  test('shows completed calculations sorted by newest completion date first', async () => {
    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[
          { id: 'r1', title: 'Älteres Rezept', naehrwerte: { calcPending: false, calcCompletedAt: 1710000000000, calcNotIncluded: [{ ingredient: 'x', error: 'y' }] } },
          { id: 'r2', title: 'Neuestes Rezept', naehrwerte: { calcPending: false, calcCompletedAt: 1720000000000, calcNotIncluded: [{ ingredient: 'x', error: 'y' }] } },
        ]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Nährwertberechnungen');

    const openButtons = screen.getAllByRole('button', { name: 'Öffnen' });
    const firstRow = openButtons[0].closest('tr');
    expect(firstRow).toHaveTextContent('Neuestes Rezept');
  });

  test('opens nutrition dialog from completed calculation entry', async () => {
    mockNutritionReferenceState = {
      rows: [{ ingredientID: 'gemuesepfanne', synonyms: ['Gemüsepfanne'] }],
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };

    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[
          { id: 'r1', title: 'Gemüsepfanne', naehrwerte: { calcPending: false, calcCompletedAt: 1720000000000, calcNotIncluded: [{ ingredient: 'x', error: 'y' }] } },
        ]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Nährwertberechnungen');
    fireEvent.click(screen.getByRole('button', { name: 'Öffnen' }));

    expect(await screen.findByTestId('nutrition-modal-mock')).toBeInTheDocument();
    expect(screen.getByText('Nährwerte Mock Gemüsepfanne')).toBeInTheDocument();
    const modalProps = mockNutritionModalProps.mock.calls.at(-1)?.[0];
    expect(modalProps).toEqual(expect.objectContaining({
      onEnsureIngredientIDs: expect.any(Function),
      nutritionReferenceRows: mockNutritionReferenceState.rows,
    }));
    expect(modalProps.autoCalcIcon).toBeTruthy();
    expect(modalProps.autoCalcIcon).not.toBe('+');
  });

  test('passes the configured nutrition manual-save icon to the nutrition modal', async () => {
    const { getButtonIcons, getEffectiveIcon } = require('../utils/customLists');
    getButtonIcons.mockReset();
    getButtonIcons.mockResolvedValue({});
    getEffectiveIcon.mockImplementation((icons, key, isDarkMode) => {
      if (key === 'saveRecipe') return '💽';
      if (key === 'nutritionEmpty') return '🥗';
      if (isDarkMode && icons[`${key}Dark`]) return icons[`${key}Dark`];
      return icons[key] ?? '';
    });

    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[
          { id: 'r1', title: 'Gemüsepfanne', naehrwerte: { calcPending: false, calcCompletedAt: 1720000000000, calcNotIncluded: [{ ingredient: 'x', error: 'y' }] } },
        ]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Nährwertberechnungen');
    fireEvent.click(screen.getByRole('button', { name: 'Öffnen' }));

    await waitFor(() => expect(getButtonIcons).toHaveBeenCalled());
    await waitFor(() => {
      expect(
        mockNutritionModalProps.mock.calls.some(([props]) => props.manualSaveIcon === '💽')
      ).toBe(true);
    });
    expect(getEffectiveIcon.mock.calls.some(([, key]) => key === 'saveRecipe')).toBe(true);
  });

  test('shows ingredientID dialog and persists manual selection when modal requests matching', async () => {
    mockNutritionReferenceState = {
      rows: [
        { ingredientID: 'tomate', displayName: 'Tomate', synonyms: ['Tomate'] },
        { ingredientID: 'tomatenmark', displayName: 'Tomatenmark', synonyms: ['Tomate'] },
      ],
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };
    mockGetIngredientIdSuggestions.mockReturnValue([
      { ingredientID: 'tomate', displayName: 'Tomate', confidencePercent: 100 },
      { ingredientID: 'tomatenmark', displayName: 'Tomatenmark', confidencePercent: 100 },
    ]);
    const onUpdateRecipe = jest.fn(() => Promise.resolve());

    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[
          {
            id: 'r1',
            title: 'Gemüsepfanne',
            ingredients: [{ type: 'ingredient', text: '1 Tomate' }],
            naehrwerte: { calcPending: false, calcCompletedAt: 1720000000000, calcNotIncluded: [{ ingredient: '1 Tomate', error: 'Nicht gefunden' }] },
          },
        ]}
        onUpdateRecipe={onUpdateRecipe}
      />
    );

    await oeffneTab('Nährwertberechnungen');
    fireEvent.click(screen.getByRole('button', { name: 'Öffnen' }));
    fireEvent.click(await screen.findByRole('button', { name: 'IDs prüfen' }));

    expect(await screen.findByRole('dialog', { name: 'ingredientID-Zuordnung' })).toBeInTheDocument();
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

    await waitFor(() => expect(onUpdateRecipe).toHaveBeenCalledWith(
      'r1',
      {
        ingredients: [{ type: 'ingredient', text: '1 Tomate', ingredientID: 'tomate' }],
      }
    ));
  });

  test('allows searching the full ingredient catalog and selecting a match not among the suggestions', async () => {
    mockNutritionReferenceState = {
      rows: [
        { ingredientID: 'tomate', displayName: 'Tomate', synonyms: ['Tomate'] },
        { ingredientID: 'zitrone', displayName: 'Zitrone', synonyms: ['Zitrone'] },
      ],
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };
    mockGetIngredientIdSuggestions.mockReturnValue([
      { ingredientID: 'tomate', displayName: 'Tomate', confidencePercent: 39 },
    ]);
    const onUpdateRecipe = jest.fn(() => Promise.resolve());

    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[
          {
            id: 'r1',
            title: 'Gemüsepfanne',
            ingredients: [{ type: 'ingredient', text: '1 Bio-Zitrone' }],
            naehrwerte: { calcPending: false, calcCompletedAt: 1720000000000, calcNotIncluded: [{ ingredient: '1 Bio-Zitrone', error: 'Nicht gefunden' }] },
          },
        ]}
        onUpdateRecipe={onUpdateRecipe}
      />
    );

    await oeffneTab('Nährwertberechnungen');
    fireEvent.click(screen.getByRole('button', { name: 'Öffnen' }));
    fireEvent.click(await screen.findByRole('button', { name: 'IDs prüfen' }));
    expect(await screen.findByRole('dialog', { name: 'ingredientID-Zuordnung' })).toBeInTheDocument();

    expect(screen.getByRole('option', { name: 'Bestehende Zutaten durchsuchen…' })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('ingredientID für 1 Bio-Zitrone'), {
      target: { value: '__ingredient_match_search_existing__' },
    });

    const searchDialog = await screen.findByRole('dialog', { name: 'Bestehende Zutaten durchsuchen' });
    fireEvent.change(within(searchDialog).getByLabelText('Zutat suchen'), { target: { value: 'zitro' } });
    fireEvent.click(within(searchDialog).getByRole('button', { name: /Zitrone/ }));

    expect(screen.queryByRole('dialog', { name: 'Bestehende Zutaten durchsuchen' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('ingredientID für 1 Bio-Zitrone')).toHaveValue('zitrone');

    fireEvent.click(screen.getByRole('button', { name: 'Übernehmen & berechnen' }));

    await waitFor(() => expect(onUpdateRecipe).toHaveBeenCalledWith(
      'r1',
      {
        ingredients: [{ type: 'ingredient', text: '1 Bio-Zitrone', ingredientID: 'zitrone' }],
      }
    ));
  });

  test('shows ingredient info panel when info button is clicked', async () => {
    mockNutritionReferenceState = {
      rows: [
        { ingredientID: 'tomate', displayName: 'Tomate', synonyms: ['Tomate'] },
        { ingredientID: 'tomatenmark', displayName: 'Tomatenmark', synonyms: ['Tomate'] },
      ],
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };
    mockGetIngredientIdSuggestions.mockReturnValue([
      { ingredientID: 'tomate', displayName: 'Tomate', confidencePercent: 100 },
      { ingredientID: 'tomatenmark', displayName: 'Tomatenmark', confidencePercent: 100 },
    ]);

    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[
          {
            id: 'r-info',
            title: 'Tomatensalat',
            ingredients: [{ type: 'ingredient', text: '200 g Tomaten' }],
            naehrwerte: { calcPending: false, calcCompletedAt: 1720000000000, calcNotIncluded: [{ ingredient: '200 g Tomaten', error: 'Nicht gefunden' }] },
          },
        ]}
        onUpdateRecipe={jest.fn(() => Promise.resolve())}
      />
    );

    await oeffneTab('Nährwertberechnungen');
    fireEvent.click(screen.getByRole('button', { name: 'Öffnen' }));
    fireEvent.click(await screen.findByRole('button', { name: 'IDs prüfen' }));

    expect(await screen.findByRole('dialog', { name: 'ingredientID-Zuordnung' })).toBeInTheDocument();

    const infoBtn = screen.getByRole('button', { name: /Details zur Erkennung/ });
    expect(infoBtn).toBeInTheDocument();
    expect(infoBtn).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(infoBtn);

    expect(infoBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Menge')).toBeInTheDocument();
    expect(screen.getByText('Einheit')).toBeInTheDocument();
    expect(screen.getByText('Zutat')).toBeInTheDocument();
    expect(screen.getByText('Ignoriert')).toBeInTheDocument();

    // clicking again collapses the panel
    fireEvent.click(infoBtn);
    expect(infoBtn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Menge')).not.toBeInTheDocument();
  });

  test('learns synonyms and units for manual existing ingredientID assignments below 100% confidence', async () => {
    mockNutritionReferenceState = {
      rows: [
        { ingredientID: 'walnuss', displayName: 'Walnuss', synonyms: ['Walnuss'], possibleUnits: ['EL'] },
      ],
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };
    mockGetIngredientIdSuggestions.mockReturnValue([
      { ingredientID: 'walnuss', displayName: 'Walnuss', confidencePercent: 75 },
    ]);
    const onUpdateRecipe = jest.fn(() => Promise.resolve());

    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[
          {
            id: 'r-walnuss',
            title: 'Walnussbrot',
            ingredients: [{ type: 'ingredient', text: '50 g Walnüsse' }],
            naehrwerte: { calcPending: false, calcCompletedAt: 1720000000000, calcNotIncluded: [{ ingredient: '50 g Walnüsse', error: 'Nicht gefunden' }] },
          },
        ]}
        onUpdateRecipe={onUpdateRecipe}
      />
    );

    await oeffneTab('Nährwertberechnungen');
    fireEvent.click(screen.getByRole('button', { name: 'Öffnen' }));
    fireEvent.click(await screen.findByRole('button', { name: 'IDs prüfen' }));
    mockSetDoc.mockClear();

    fireEvent.change(screen.getByLabelText('ingredientID für 50 g Walnüsse'), { target: { value: 'walnuss' } });
    fireEvent.click(screen.getByRole('button', { name: 'Übernehmen & berechnen' }));

    await waitFor(() => expect(onUpdateRecipe).toHaveBeenCalledWith(
      'r-walnuss',
      {
        ingredients: [{ type: 'ingredient', text: '50 g Walnüsse', ingredientID: 'walnuss' }],
      }
    ));
    expect(mockSetDoc).toHaveBeenCalledTimes(1);
    const [, payload, options] = mockSetDoc.mock.calls[0];
    expect(payload).toEqual(expect.objectContaining({
      ingredientID: 'walnuss',
      synonyms: expect.arrayContaining(['Walnuss', 'Walnüsse']),
      normalizedSynonyms: expect.arrayContaining(['walnuss', 'walnuesse']),
      possibleUnits: expect.arrayContaining(['EL', 'g']),
    }));
    expect(options).toEqual({ merge: true });
  });

  test('creates a new pending ingredientID from ambiguous selection via "Neue Zutat"', async () => {
    mockNutritionReferenceState = {
      rows: [
        { ingredientID: 'tomate', displayName: 'Tomate', synonyms: ['Tomate'] },
        { ingredientID: 'tomatenmark', displayName: 'Tomatenmark', synonyms: ['Tomate'] },
      ],
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };
    mockGetIngredientIdSuggestions.mockReturnValue([
      { ingredientID: 'tomate', displayName: 'Tomate', confidencePercent: 100 },
      { ingredientID: 'tomatenmark', displayName: 'Tomatenmark', confidencePercent: 100 },
    ]);
    const onUpdateRecipe = jest.fn(() => Promise.resolve());

    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[
          {
            id: 'r-new-ambiguous',
            title: 'Gemüsepfanne',
            ingredients: [{ type: 'ingredient', text: '1 Tomate' }],
            naehrwerte: { calcPending: false, calcCompletedAt: 1720000000000, calcNotIncluded: [{ ingredient: '1 Tomate', error: 'Nicht gefunden' }] },
          },
        ]}
        onUpdateRecipe={onUpdateRecipe}
      />
    );

    await oeffneTab('Nährwertberechnungen');
    fireEvent.click(screen.getByRole('button', { name: 'Öffnen' }));
    fireEvent.click(await screen.findByRole('button', { name: 'IDs prüfen' }));
    fireEvent.change(screen.getByLabelText('ingredientID für 1 Tomate'), { target: { value: INGREDIENT_MATCH_CREATE_NEW_OPTION } });
    fireEvent.click(screen.getByRole('button', { name: 'Übernehmen & berechnen' }));

    await waitFor(() => expect(onUpdateRecipe).toHaveBeenCalledWith(
      'r-new-ambiguous',
      {
        ingredients: [{ type: 'ingredient', text: '1 Tomate', ingredientID: 'tomate-2' }],
      }
    ));
    expect(mockSetDoc).toHaveBeenCalled();
    expect(mockSetDoc.mock.calls[0][1]).toEqual(expect.objectContaining({
      ingredientID: 'tomate-2',
      status: 'Neu',
    }));
    expect(mockSetDoc.mock.calls[0][2]).toEqual({ merge: true });
  });

  test('creates a new pending ingredientID with status Neu when no match exists', async () => {
    mockNutritionReferenceState = {
      rows: [],
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };
    mockGetIngredientIdSuggestions.mockReturnValue([]);
    const onUpdateRecipe = jest.fn(() => Promise.resolve());

    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[
          {
            id: 'r-new',
            title: 'Gemüsepfanne',
            ingredients: [{ type: 'ingredient', text: '1 Prise Sumach' }],
            naehrwerte: { calcPending: false, calcCompletedAt: 1720000000000, calcNotIncluded: [{ ingredient: '1 Prise Sumach', error: 'Nicht gefunden' }] },
          },
        ]}
        onUpdateRecipe={onUpdateRecipe}
      />
    );

    await oeffneTab('Nährwertberechnungen');
    fireEvent.click(screen.getByRole('button', { name: 'Öffnen' }));
    fireEvent.click(await screen.findByRole('button', { name: 'IDs prüfen' }));

    expect(await screen.findByRole('dialog', { name: 'ingredientID-Zuordnung' })).toBeInTheDocument();
    expect(mockSetDoc).not.toHaveBeenCalled();
    expect(onUpdateRecipe).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('ingredientID für 1 Prise Sumach'), { target: { value: INGREDIENT_MATCH_CREATE_NEW_OPTION } });
    fireEvent.click(screen.getByRole('button', { name: 'Übernehmen & berechnen' }));

    await waitFor(() => expect(onUpdateRecipe).toHaveBeenCalledWith(
      'r-new',
      {
        ingredients: [{ type: 'ingredient', text: '1 Prise Sumach', ingredientID: 'sumach' }],
      }
    ));
    expect(mockSetDoc).toHaveBeenCalled();
    const setDocPayload = mockSetDoc.mock.calls[0][1];
    const setDocOptions = mockSetDoc.mock.calls[0][2];
    expect(setDocPayload).toEqual(expect.objectContaining({
      ingredientID: 'sumach',
      displayName: 'Sumach',
      synonyms: ['Sumach'],
      possibleUnits: ['Prise'],
      status: 'Neu',
    }));
    expect(setDocOptions).toEqual({ merge: true });
  });

  test('shows warning symbol only for recipes with non-included ingredients', async () => {
    mockNutritionReferenceState = {
      rows: [{ ingredientID: 'tomate', recalc: true, recalcDate: 1720000000000 }],
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };

    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[
          {
            id: 'r1',
            title: 'Mit Hinweis',
            naehrwerte: {
              calcPending: false,
              calcCompletedAt: 1720000000000,
              calcNotIncluded: [{ ingredient: '1 Prise X', error: 'Nicht gefunden' }],
            },
          },
          {
            id: 'r2',
            title: 'Ohne Hinweis',
            ingredients: [{ type: 'ingredient', text: '100 g Tomate', ingredientID: 'tomate' }],
            naehrwerte: { calcPending: false, calcCompletedAt: 1710000000000, calcNotIncluded: [] },
          },
        ]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Nährwertberechnungen');

    const withWarningRow = screen.getByText('Mit Hinweis').closest('tr');
    const withoutWarningRow = screen.getByText('Ohne Hinweis').closest('tr');

    expect(within(withWarningRow).getByLabelText('Enthält nicht einkalkulierte Zutaten')).toBeInTheDocument();
    expect(within(withoutWarningRow).queryByLabelText('Enthält nicht einkalkulierte Zutaten')).not.toBeInTheDocument();
  });

  test('does not show ingredient word context dialog outside missing ingredientID tab', async () => {
    mockNutritionReferenceState = {
      rows: [
        { ingredientID: 'tomate', displayName: 'Tomate', synonyms: ['Tomate'] },
        { ingredientID: 'tomatenmark', displayName: 'Tomatenmark', synonyms: ['Tomate'] },
      ],
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };
    mockGetIngredientIdSuggestions.mockReturnValue([
      { ingredientID: 'tomate', displayName: 'Tomate', confidencePercent: 100 },
      { ingredientID: 'tomatenmark', displayName: 'Tomatenmark', confidencePercent: 100 },
    ]);

    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[
          {
            id: 'r1',
            title: 'Gemüsepfanne',
            ingredients: [{ type: 'ingredient', text: '1 frische Tomate' }],
            naehrwerte: { calcPending: false, calcCompletedAt: 1720000000000, calcNotIncluded: [{ ingredient: '1 frische Tomate', error: 'Nicht gefunden' }] },
          },
        ]}
        onUpdateRecipe={jest.fn(() => Promise.resolve())}
      />
    );

    await oeffneTab('Nährwertberechnungen');
    fireEvent.click(screen.getByRole('button', { name: 'Öffnen' }));
    fireEvent.click(await screen.findByRole('button', { name: 'IDs prüfen' }));
    expect(await screen.findByRole('dialog', { name: 'ingredientID-Zuordnung' })).toBeInTheDocument();

    expect(screen.queryByRole('combobox', { name: /Segment für.*frische/i })).not.toBeInTheDocument();
  });

  test('opens recipe detail when recipe name is clicked', async () => {
    const onSelectRecipe = jest.fn();
    const recipe = { id: 'r1', title: 'Kichererbsensalat', naehrwerte: { calcPending: false, calcCompletedAt: 1720000000000, calcNotIncluded: [{ ingredient: 'x', error: 'y' }] } };

    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[recipe]}
        onUpdateRecipe={jest.fn()}
        onSelectRecipe={onSelectRecipe}
      />
    );

    await oeffneTab('Nährwertberechnungen');
    fireEvent.click(screen.getByRole('button', { name: 'Kichererbsensalat' }));

    expect(onSelectRecipe).toHaveBeenCalledWith(recipe);
  });

  test('shows recipe in completed list when recalcDate is after calcCompletedAt', async () => {
    mockNutritionReferenceState = {
      rows: [{ ingredientID: 'tomate', recalc: true, recalcDate: 1800000000000 }],
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };

    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[
          {
            id: 'r1',
            title: 'Tomatensuppe',
            ingredients: [{ type: 'ingredient', text: '100 g Tomate', ingredientID: 'tomate' }],
            naehrwerte: { calcPending: false, calcCompletedAt: 1700000000000 },
          },
        ]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Nährwertberechnungen');
    expect(screen.getByText('Tomatensuppe')).toBeInTheDocument();
  });

  test('nutrition filter is active by default and keeps completed list filtered', async () => {
    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[
          {
            id: 'r1',
            title: 'Tomatensuppe',
            ingredients: [{ type: 'ingredient', text: '100 g Tomate', ingredientID: 'tomate' }],
            naehrwerte: { calcPending: false, calcCompletedAt: 1800000000000 },
          },
        ]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Nährwertberechnungen');

    const checkbox = screen.getByLabelText('Fehlerfreie Nährwertberechnungen verbergen');
    expect(checkbox).toBeChecked();
    expect(screen.queryByText('Tomatensuppe')).not.toBeInTheDocument();
    expect(await screen.findByText('Keine abgeschlossenen Berechnungen vorhanden.')).toBeInTheDocument();
  });

  test('keeps recipes with pending manual amounts visible when nutrition filter is active', async () => {
    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[
          {
            id: 'r1',
            title: 'Brotsalat',
            ingredients: [{ type: 'ingredient', text: '1 Scheibe Brot', ingredientID: 'brot' }],
            naehrwerte: {
              calcPending: false,
              calcCompletedAt: 1800000000000,
              calcNotIncluded: [],
              calcIngredientDetails: [
                {
                  ingredient: '1 Scheibe Brot',
                  noAmountG: true,
                  naehrwerte: { kalorien: 250, protein: 7, fett: 2, kohlenhydrate: 49, zucker: 5, ballaststoffe: 4, salz: 1 },
                },
              ],
            },
          },
        ]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Nährwertberechnungen');
    expect(screen.getByText('Brotsalat')).toBeInTheDocument();
  });

  test('disabling nutrition filter shows all completed calculations', async () => {
    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[
          {
            id: 'r1',
            title: 'Tomatensuppe',
            ingredients: [{ type: 'ingredient', text: '100 g Tomate', ingredientID: 'tomate' }],
            naehrwerte: { calcPending: false, calcCompletedAt: 1800000000000 },
          },
        ]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Nährwertberechnungen');

    fireEvent.click(screen.getByLabelText('Fehlerfreie Nährwertberechnungen verbergen'));
    expect(await screen.findByText('Tomatensuppe')).toBeInTheDocument();
  });

  test('does not show recipe in completed list when recalcDate is before calcCompletedAt', async () => {
    mockNutritionReferenceState = {
      rows: [{ ingredientID: 'tomate', recalc: true, recalcDate: 1700000000000 }],
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };

    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[
          {
            id: 'r1',
            title: 'Tomatensuppe',
            ingredients: [{ type: 'ingredient', text: '100 g Tomate', ingredientID: 'tomate' }],
            naehrwerte: { calcPending: false, calcCompletedAt: 1800000000000 },
          },
        ]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Nährwertberechnungen');
    expect(screen.queryByText('Tomatensuppe')).not.toBeInTheDocument();
    expect(await screen.findByText('Keine abgeschlossenen Berechnungen vorhanden.')).toBeInTheDocument();
  });
});

describe('AppCallsPage – Standardeinheiten/-adjektive tab', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSetDoc.mockClear();
    mockSetCustomIngredientMatchingTerms.mockClear();
    mockNutritionReferenceState = { rows: [], loading: false, reload: jest.fn(), lastUpdatedAt: null };
    mockGetIngredientIdSuggestions.mockReset();
    mockGetIngredientIdSuggestions.mockReturnValue([]);
    mockNutritionModalProps.mockReset();
    const {
      getCustomLists,
      getStandardIngredientTerms,
      getCommonAdjectives,
      saveCommonAdjectives,
      getButtonIcons,
      getInspirationListSettings,
    } = require('../utils/customLists');
    getButtonIcons.mockResolvedValue({});
    getCustomLists.mockResolvedValue({
      cuisineTypes: ['Spanisch'],
      cuisineGroups: [],
    });
    getStandardIngredientTerms.mockResolvedValue({
      standardUnits: ['Tasse'],
      standardAdjectives: ['frisch'],
    });
    getCommonAdjectives.mockResolvedValue({
      temperature: ['warm'],
      state: ['frisch'],
      sizing: ['groß'],
      protected: ['weiß'],
    });
    saveCommonAdjectives.mockResolvedValue();
    getInspirationListSettings.mockResolvedValue({
      inspirationListName: 'Inspirationen',
      inspirationListDescription: 'Interaktive Liste',
      inspirationTargetListName: 'Für jeden Tag',
      inspirationTargetListDescription: 'Klassische Liste',
    });
    const { getAppCalls } = require('../utils/appCallsFirestore');
    getAppCalls.mockResolvedValue([]);
    const { getRecipeCalls } = require('../utils/recipeCallsFirestore');
    getRecipeCalls.mockResolvedValue([]);
    const { getCuisineProposals } = require('../utils/cuisineProposalsFirestore');
    getCuisineProposals.mockResolvedValue([]);
  });

  test('shows loaded standard terms, applies them in memory, and renders without standalone standard units section', async () => {
    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Standardeinheiten/-adjektive');

    expect(screen.queryByText('Standard-Einheiten')).not.toBeInTheDocument();
    expect(screen.getByText('Temperatur')).toBeInTheDocument();
    expect(screen.getByText('Zustand')).toBeInTheDocument();
    expect(screen.getByText('Größe')).toBeInTheDocument();
    expect(screen.getByText('Geschützt')).toBeInTheDocument();
    expect(screen.queryByText('Standard-Einheitengruppen')).not.toBeInTheDocument();
    expect(screen.queryByText('Einheiten nach Kategorien für das ingredientID-Matching. Diese Einheiten werden automatisch erkannt und ignoriert.')).not.toBeInTheDocument();
    expect(await screen.findByText('frisch')).toBeInTheDocument();
    expect(mockSetCustomIngredientMatchingTerms).toHaveBeenCalledWith({
      units: ['Tasse'],
      adjectives: ['frisch'],
    });
    expect(screen.queryByRole('button', { name: 'Jetzt deployen' })).not.toBeInTheDocument();
  });

  test('renders grouped common adjectives and persists add/remove per group', async () => {
    const { saveCommonAdjectives } = require('../utils/customLists');

    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Standardeinheiten/-adjektive');

    const temperaturSection = screen.getByText('Temperatur').closest('.settings-section');
    const geschuetztSection = screen.getByText('Geschützt').closest('.settings-section');
    expect(temperaturSection).toBeTruthy();
    expect(geschuetztSection).toBeTruthy();
    await within(temperaturSection).findByText('warm');

    fireEvent.change(within(temperaturSection).getByPlaceholderText('Neues Adjektiv für Temperatur hinzufügen...'), {
      target: { value: 'heiß' },
    });
    fireEvent.click(within(temperaturSection).getByRole('button', { name: 'Hinzufügen' }));

    await waitFor(() => expect(saveCommonAdjectives).toHaveBeenCalledWith(
      {
        temperature: ['warm', 'heiß'],
        state: ['frisch'],
        sizing: ['groß'],
        protected: ['weiß'],
      },
      adminUser.id,
    ));

    fireEvent.click(within(geschuetztSection).getByTitle('weiß entfernen'));
    await waitFor(() => expect(saveCommonAdjectives).toHaveBeenLastCalledWith(
      {
        temperature: ['warm', 'heiß'],
        state: ['frisch'],
        sizing: ['groß'],
        protected: [],
      },
      adminUser.id,
    ));
  });

  test('uses default standard terms as fallback when loading fails', async () => {
    const { getStandardIngredientTerms, getCommonAdjectives } = require('../utils/customLists');
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    getStandardIngredientTerms.mockRejectedValue(new Error('Firestore down'));
    getCommonAdjectives.mockResolvedValue({ temperature: [], state: [], sizing: [], protected: [] });

    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Standardeinheiten/-adjektive');

    expect(screen.queryByText('Standard-Einheiten')).not.toBeInTheDocument();
    expect(screen.getByText('Temperatur')).toBeInTheDocument();
    expect(screen.queryByText('Standard-Einheitengruppen')).not.toBeInTheDocument();
    await waitFor(() => expect(mockSetCustomIngredientMatchingTerms).toHaveBeenCalledWith({
      units: ['g', 'kg'],
      adjectives: ['frisch', 'warm'],
    }));
    expect(errorSpy).toHaveBeenCalledWith(
      'Error loading standard ingredient terms:',
      expect.any(Error)
    );
    errorSpy.mockRestore();
  });

  test('uses list-input/list-items layout for standard unit groups and persists group updates', async () => {
    const { getCommonUnits, saveCommonUnits } = require('../utils/customLists');
    getCommonUnits.mockResolvedValue({
      volume: ['ml'],
      kitchenSize: ['Esslöffel'],
      weight: ['g'],
      dimension: ['cm'],
    });

    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Standardeinheiten/-adjektive');

    const volumenSection = screen.getByText('Volumen').closest('.standard-terms-group-section');
    expect(volumenSection).toBeTruthy();
    expect(volumenSection.querySelector('.list-input')).toBeTruthy();
    expect(volumenSection.querySelector('.list-items')).toBeTruthy();
    await within(volumenSection).findByText('ml');

    fireEvent.change(within(volumenSection).getByPlaceholderText('Volumen hinzufügen...'), {
      target: { value: 'dl' },
    });
    fireEvent.click(within(volumenSection).getByRole('button', { name: 'Hinzufügen' }));

    await waitFor(() => expect(saveCommonUnits).toHaveBeenCalledWith(
      {
        volume: ['ml', 'dl'],
        kitchenSize: ['Esslöffel'],
        weight: ['g'],
        dimension: ['cm'],
      },
      adminUser.id,
    ));
  });

  test('speichert eine Einheitengruppe erst, wenn sie geladen ist (sonst überschreibt die leere Startliste den Stand)', async () => {
    const { getCommonUnits, saveCommonUnits } = require('../utils/customLists');
    let resolveUnits;
    getCommonUnits.mockImplementationOnce(() => new Promise((resolve) => { resolveUnits = resolve; }));

    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Standardeinheiten/-adjektive');
    const volumenSection = screen.getByText('Volumen').closest('.standard-terms-group-section');
    const input = within(volumenSection).getByPlaceholderText('Volumen hinzufügen...');

    fireEvent.change(input, { target: { value: 'dl' } });
    fireEvent.click(within(volumenSection).getByRole('button', { name: 'Hinzufügen' }));
    await Promise.resolve();
    expect(saveCommonUnits).not.toHaveBeenCalled();
    expect(input).toHaveValue('dl');

    resolveUnits({ volume: ['ml'], kitchenSize: ['Esslöffel'], weight: ['kg'], dimension: [] });
    await within(volumenSection).findByText('ml');

    fireEvent.click(within(volumenSection).getByRole('button', { name: 'Hinzufügen' }));
    await waitFor(() => expect(saveCommonUnits).toHaveBeenCalledWith(
      { volume: ['ml', 'dl'], kitchenSize: ['Esslöffel'], weight: ['kg'], dimension: [] },
      adminUser.id,
    ));
  });

  describe('AppCallsPage – Standardbegriffe: Löschen mit Rückgängig (D4)', () => {
    const openTab = async () => {
      render(
        <AppCallsPage
          onBack={jest.fn()}
          currentUser={adminUser}
          recipes={[]}
          onUpdateRecipe={jest.fn()}
        />
      );
      await oeffneTab('Standardeinheiten/-adjektive');
    };

    beforeEach(() => {
      const { getCommonAdjectives, getCommonUnits, getIgnoredTerms } = require('../utils/customLists');
      getCommonAdjectives.mockResolvedValue({ temperature: ['warm', 'heiß'], state: [], sizing: [], protected: [] });
      getCommonUnits.mockResolvedValue({ volume: ['ml', 'dl', 'l'], kitchenSize: [], weight: [], dimension: [] });
      getIgnoredTerms.mockResolvedValue(['optional', 'ggf', 'gegebenenfalls']);
    });

    test('Adjektiv: Entfernen speichert sofort, Rückgängig stellt es an der alten Stelle wieder her', async () => {
      const { saveCommonAdjectives } = require('../utils/customLists');
      await openTab();

      fireEvent.click(await screen.findByTitle('warm entfernen'));
      await waitFor(() => expect(saveCommonAdjectives).toHaveBeenLastCalledWith(
        expect.objectContaining({ temperature: ['heiß'] }),
        adminUser.id,
      ));

      fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
      await waitFor(() => expect(saveCommonAdjectives).toHaveBeenLastCalledWith(
        expect.objectContaining({ temperature: ['warm', 'heiß'] }),
        adminUser.id,
      ));
    });

    test('Ignorierter Begriff: Rückgängig stellt die Reihenfolge wieder her', async () => {
      const { saveIgnoredTerms } = require('../utils/customLists');
      await openTab();

      fireEvent.click(await screen.findByTitle('ggf entfernen'));
      await waitFor(() => expect(saveIgnoredTerms).toHaveBeenLastCalledWith(
        ['optional', 'gegebenenfalls'],
        adminUser.id,
      ));

      fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
      await waitFor(() => expect(saveIgnoredTerms).toHaveBeenLastCalledWith(
        ['optional', 'ggf', 'gegebenenfalls'],
        adminUser.id,
      ));
    });

    test('Einheit: Rückgängig stellt sie an der alten Stelle wieder her', async () => {
      const { saveCommonUnits } = require('../utils/customLists');
      await openTab();

      fireEvent.click(await screen.findByTitle('dl entfernen'));
      await waitFor(() => expect(saveCommonUnits).toHaveBeenLastCalledWith(
        expect.objectContaining({ volume: ['ml', 'l'] }),
        adminUser.id,
      ));

      fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
      await waitFor(() => expect(saveCommonUnits).toHaveBeenLastCalledWith(
        expect.objectContaining({ volume: ['ml', 'dl', 'l'] }),
        adminUser.id,
      ));
    });
  });
});

describe('AppCallsPage – Kochateliereinstellungen tab', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockNutritionReferenceState = { rows: [], loading: false, reload: jest.fn(), lastUpdatedAt: null };
    mockGetIngredientIdSuggestions.mockReset();
    mockGetIngredientIdSuggestions.mockReturnValue([]);
    mockNutritionModalProps.mockReset();
    const { getCustomLists, getButtonIcons, getInspirationListSettings } = require('../utils/customLists');
    getButtonIcons.mockResolvedValue({});
    getCustomLists.mockResolvedValue({ cuisineTypes: [], cuisineGroups: [] });
    getInspirationListSettings.mockResolvedValue({
      inspirationListName: 'Inspirationen',
      inspirationListDescription: 'Interaktive Beschreibung',
      inspirationTargetListName: 'Für jeden Tag',
      inspirationTargetListDescription: 'Klassische Beschreibung',
    });
    const { getAppCalls } = require('../utils/appCallsFirestore');
    getAppCalls.mockResolvedValue([]);
    const { getRecipeCalls } = require('../utils/recipeCallsFirestore');
    getRecipeCalls.mockResolvedValue([]);
    const { getCuisineProposals } = require('../utils/cuisineProposalsFirestore');
    getCuisineProposals.mockResolvedValue([]);
  });

  test('shows kochateliereinstellungen tab with multiline description fields', async () => {
    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Kochateliereinstellungen');

    const nameFields = await screen.findAllByLabelText('Name:');
    expect(nameFields).toHaveLength(2);
    const descriptionFields = screen.getAllByLabelText('Beschreibung:');
    expect(descriptionFields).toHaveLength(2);
    descriptionFields.forEach((field) => {
      expect(field.tagName).toBe('TEXTAREA');
    });
    expect(screen.getByDisplayValue('Inspirationen')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Für jeden Tag')).toBeInTheDocument();
  });

  test('saves kochateliereinstellungen values', async () => {
    const { saveSettings } = require('../utils/settingsFirestore');

    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Kochateliereinstellungen');

    fireEvent.change(await screen.findByDisplayValue('Inspirationen'), { target: { value: 'Neue Inspirationen' } });
    fireEvent.change(screen.getByDisplayValue('Interaktive Beschreibung'), { target: { value: 'Mehrzeilige Interaktivbeschreibung' } });
    fireEvent.change(screen.getByDisplayValue('Für jeden Tag'), { target: { value: 'Wochenplanung' } });
    fireEvent.change(screen.getByDisplayValue('Klassische Beschreibung'), { target: { value: 'Mehrzeilige Zielbeschreibung' } });

    fireEvent.click(screen.getByRole('button', { name: 'Kochateliereinstellungen speichern' }));

    await waitFor(() => expect(saveSettings).toHaveBeenCalledWith({
      inspirationListName: 'Neue Inspirationen',
      inspirationListDescription: 'Mehrzeilige Interaktivbeschreibung',
      inspirationTargetListName: 'Wochenplanung',
      inspirationTargetListDescription: 'Mehrzeilige Zielbeschreibung',
    }));
  });

  test('persists kochateliereinstellungen on blur for all fields', async () => {
    const { saveSettings } = require('../utils/settingsFirestore');

    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Kochateliereinstellungen');

    const updates = [
      {
        previousValue: 'Inspirationen',
        nextValue: 'Neue Inspirationen Auto',
        expectedPayload: {
          inspirationListName: 'Neue Inspirationen Auto',
          inspirationListDescription: 'Interaktive Beschreibung',
          inspirationTargetListName: 'Für jeden Tag',
          inspirationTargetListDescription: 'Klassische Beschreibung',
        },
      },
      {
        previousValue: 'Interaktive Beschreibung',
        nextValue: 'Neue Interaktivbeschreibung Auto',
        expectedPayload: {
          inspirationListName: 'Neue Inspirationen Auto',
          inspirationListDescription: 'Neue Interaktivbeschreibung Auto',
          inspirationTargetListName: 'Für jeden Tag',
          inspirationTargetListDescription: 'Klassische Beschreibung',
        },
      },
      {
        previousValue: 'Für jeden Tag',
        nextValue: 'Wochenplanung Auto',
        expectedPayload: {
          inspirationListName: 'Neue Inspirationen Auto',
          inspirationListDescription: 'Neue Interaktivbeschreibung Auto',
          inspirationTargetListName: 'Wochenplanung Auto',
          inspirationTargetListDescription: 'Klassische Beschreibung',
        },
      },
      {
        previousValue: 'Klassische Beschreibung',
        nextValue: 'Neue Zielbeschreibung Auto',
        expectedPayload: {
          inspirationListName: 'Neue Inspirationen Auto',
          inspirationListDescription: 'Neue Interaktivbeschreibung Auto',
          inspirationTargetListName: 'Wochenplanung Auto',
          inspirationTargetListDescription: 'Neue Zielbeschreibung Auto',
        },
      },
    ];

    for (const { previousValue, nextValue, expectedPayload } of updates) {
      const field = await screen.findByDisplayValue(previousValue);
      fireEvent.change(field, { target: { value: nextValue } });
      fireEvent.blur(field);

      await waitFor(() => expect(saveSettings).toHaveBeenLastCalledWith(expectedPayload));
    }
  });

  test('moderator can save kochateliereinstellungen values', async () => {
    const { saveSettings } = require('../utils/settingsFirestore');

    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={moderatorUser}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Kochateliereinstellungen');

    fireEvent.change(await screen.findByDisplayValue('Inspirationen'), { target: { value: 'Moderierte Inspirationen' } });
    fireEvent.change(screen.getByDisplayValue('Interaktive Beschreibung'), { target: { value: 'Beschreibung durch Moderator' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kochateliereinstellungen speichern' }));

    await waitFor(() => expect(saveSettings).toHaveBeenCalledWith({
      inspirationListName: 'Moderierte Inspirationen',
      inspirationListDescription: 'Beschreibung durch Moderator',
      inspirationTargetListName: 'Für jeden Tag',
      inspirationTargetListDescription: 'Klassische Beschreibung',
    }));
  });

  test('non admin/moderator cannot edit kochateliereinstellungen', async () => {
    const { saveSettings } = require('../utils/settingsFirestore');
    const editUser = {
      id: 'edit-1',
      vorname: 'Edit',
      nachname: 'User',
      email: 'edit@example.com',
      role: 'edit',
      appCalls: true,
    };

    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={editUser}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await oeffneTab('Kochateliereinstellungen');

    const saveButton = await screen.findByRole('button', { name: 'Kochateliereinstellungen speichern' });
    expect(saveButton).toBeDisabled();
    expect(screen.getByDisplayValue('Inspirationen')).toBeDisabled();
    expect(screen.getByDisplayValue('Interaktive Beschreibung')).toBeDisabled();

    fireEvent.click(saveButton);
    await waitFor(() => expect(saveSettings).not.toHaveBeenCalled());
  });
});

describe('AppCallsPage – eigene Aufrufe ausblenden', () => {
  const eigenerCall = {
    id: 'call-eigener',
    userId: 'admin-1',
    userVorname: 'Anna',
    userNachname: 'Beispiel',
    userEmail: 'anna@example.com',
    isGuest: false,
    timestamp: null,
  };
  const otherCall = {
    id: 'call-other',
    userId: 'u-max',
    userVorname: 'Max',
    userNachname: 'Mustermann',
    userEmail: 'max@example.com',
    isGuest: false,
    timestamp: null,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockNutritionReferenceState = { rows: [], loading: false, reload: jest.fn(), lastUpdatedAt: null };
    mockGetIngredientIdSuggestions.mockReset();
    mockGetIngredientIdSuggestions.mockReturnValue([]);
    mockNutritionModalProps.mockReset();
    const { getCustomLists, getButtonIcons, getInspirationListSettings } = require('../utils/customLists');
    getButtonIcons.mockResolvedValue({});
    getCustomLists.mockResolvedValue({ cuisineTypes: [], cuisineGroups: [] });
    getInspirationListSettings.mockResolvedValue({
      inspirationListName: 'Inspirationen',
      inspirationListDescription: '',
      inspirationTargetListName: 'Für jeden Tag',
      inspirationTargetListDescription: '',
    });
    const { getAppCalls } = require('../utils/appCallsFirestore');
    getAppCalls.mockResolvedValue([eigenerCall, otherCall]);
    const { getRecipeCalls } = require('../utils/recipeCallsFirestore');
    getRecipeCalls.mockResolvedValue([]);
    const { getCuisineProposals } = require('../utils/cuisineProposalsFirestore');
    getCuisineProposals.mockResolvedValue([]);
  });

  test('filter checkbox is present on App-Aufrufe tab', async () => {
    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
      />
    );

    expect(await screen.findByLabelText('Eigene Aufrufe ausblenden')).toBeInTheDocument();
  });

  test('filter is checked by default and hides the own entries', async () => {
    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
      />
    );

    const checkbox = await screen.findByLabelText('Eigene Aufrufe ausblenden');
    expect(checkbox).toBeChecked();
    expect(screen.queryByText('Beispiel')).not.toBeInTheDocument();
    expect(screen.getByText('Mustermann')).toBeInTheDocument();
  });

  test('unchecking the filter shows the own entries', async () => {
    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
      />
    );

    const checkbox = await screen.findByLabelText('Eigene Aufrufe ausblenden');
    fireEvent.click(checkbox);

    expect(screen.getByText('Beispiel')).toBeInTheDocument();
    expect(screen.getByText('Mustermann')).toBeInTheDocument();
  });

  test('moderator sees no e-mail addresses, even from legacy log entries', async () => {
    const { getAppCalls } = require('../utils/appCallsFirestore');
    getAppCalls.mockResolvedValue([{ ...otherCall, userId: 'u-max', userEmail: 'legacy@example.com' }]);
    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={{ id: 'mod-1', role: 'moderator', appCalls: true, appCallsMenu: true }}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
        allUsers={[{ id: 'u-max', vorname: 'Max', nachname: 'Mustermann' }]}
      />
    );

    expect(await screen.findByText('Mustermann')).toBeInTheDocument();
    expect(screen.queryByText('legacy@example.com')).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'E-Mail' })).not.toBeInTheDocument();
  });

  test('admin sees the e-mail address resolved from the user profiles', async () => {
    const { getAppCalls } = require('../utils/appCallsFirestore');
    getAppCalls.mockResolvedValue([{ ...otherCall, userId: 'u-max', userEmail: undefined }]);
    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
        allUsers={[{ id: 'u-max', vorname: 'Max', nachname: 'Mustermann', email: 'max@example.com' }]}
      />
    );

    expect(await screen.findByText('max@example.com')).toBeInTheDocument();
  });

  test('stats show filtered count when filter is active', async () => {
    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
      />
    );

    await screen.findByLabelText('Eigene Aufrufe ausblenden');
    expect(screen.getByText(/von 2 Einträgen \(gefiltert\)/)).toBeInTheDocument();
  });

  test('stats show total count when filter is inactive', async () => {
    const { container } = render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={adminUser}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
      />
    );

    const checkbox = await screen.findByLabelText('Eigene Aufrufe ausblenden');
    fireEvent.click(checkbox);

    const stats = container.querySelector('.app-calls-stats');
    expect(stats.textContent).toMatch(/2/);
    expect(stats.textContent).not.toMatch(/gefiltert/);
  });
});

describe('AppCallsPage – Aufruf-Protokolle laden erst mit ihrem Reiter (Tech-Check K2)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockNutritionReferenceState = { rows: [], loading: false, reload: jest.fn(), lastUpdatedAt: null };
    mockGetIngredientIdSuggestions.mockReset();
    mockGetIngredientIdSuggestions.mockReturnValue([]);
    const { getCustomLists, getButtonIcons, getInspirationListSettings } = require('../utils/customLists');
    getButtonIcons.mockResolvedValue({});
    getCustomLists.mockResolvedValue({ cuisineTypes: [], cuisineGroups: [] });
    getInspirationListSettings.mockResolvedValue({
      inspirationListName: 'Inspirationen',
      inspirationListDescription: '',
      inspirationTargetListName: 'Für jeden Tag',
      inspirationTargetListDescription: '',
    });
    const { getCuisineProposals } = require('../utils/cuisineProposalsFirestore');
    getCuisineProposals.mockResolvedValue([]);
    const { getAppCalls, getAppCallAggregates } = require('../utils/appCallsFirestore');
    getAppCalls.mockResolvedValue([]);
    getAppCallAggregates.mockResolvedValue([]);
    const { getRecipeCalls, getRecipeCallDays, getRecipeCallAggregates } = require('../utils/recipeCallsFirestore');
    getRecipeCalls.mockResolvedValue([]);
    getRecipeCallDays.mockResolvedValue([
      {
        id: '2026-11-03', day: '2026-11-03', year: 2026, month: 11, count: 5,
        users: { 'u-erika': { userId: 'u-erika', isGuest: false, userVorname: 'Erika', userNachname: 'Musterfrau', count: 5 } },
      },
    ]);
    getRecipeCallAggregates.mockResolvedValue([
      {
        id: '2026-10_u-max', period: '2026-10', periodType: 'month', year: 2026, month: 10,
        userId: 'u-max', userVorname: 'Max', userNachname: 'Mustermann', isGuest: false, count: 17,
      },
    ]);
  });

  test('ein anderer Reiter liest keine Aufrufe; Rezeptaufrufe werden beim ersten Öffnen einmal geladen', async () => {
    const { getAppCalls, getAppCallAggregates } = require('../utils/appCallsFirestore');
    const { getRecipeCalls, getRecipeCallDays, getRecipeCallAggregates } = require('../utils/recipeCallsFirestore');
    render(<AppCallsPage currentUser={adminUser} recipes={[]} onUpdateRecipe={jest.fn()} activeTab="kulinariktypen" />);

    await screen.findByText('Offene Vorschläge');
    expect(getAppCalls).not.toHaveBeenCalled();
    expect(getAppCallAggregates).not.toHaveBeenCalled();
    expect(getRecipeCalls).not.toHaveBeenCalled();
    expect(getRecipeCallDays).not.toHaveBeenCalled();
    expect(getRecipeCallAggregates).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Rezeptaufrufe' }));
    expect(await screen.findByText('Oktober 2026')).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '17' })).toBeInTheDocument();
    expect(screen.getByText('03.11.2026')).toBeInTheDocument();
    expect(screen.getByText('Musterfrau')).toBeInTheDocument();
    expect(getRecipeCalls).toHaveBeenCalledTimes(1);
    expect(getRecipeCallDays).toHaveBeenCalledTimes(1);
    expect(getRecipeCallAggregates).toHaveBeenCalledTimes(1);
    expect(getAppCalls).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Kulinariktypen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rezeptaufrufe' }));
    expect(await screen.findByText('Oktober 2026')).toBeInTheDocument();
    expect(getRecipeCalls).toHaveBeenCalledTimes(1);
    expect(getRecipeCallAggregates).toHaveBeenCalledTimes(1);
  });

  test('ohne Berechtigung werden keine Aufrufe gelesen', async () => {
    const { getAppCalls } = require('../utils/appCallsFirestore');
    const { getRecipeCalls } = require('../utils/recipeCallsFirestore');
    render(<AppCallsPage currentUser={{ id: 'regular-user', appCalls: false }} recipes={[]} onUpdateRecipe={jest.fn()} />);

    expect(await screen.findByText('Sie haben keine Berechtigung, diese Seite aufzurufen.')).toBeInTheDocument();
    expect(getAppCalls).not.toHaveBeenCalled();
    expect(getRecipeCalls).not.toHaveBeenCalled();
  });
});

describe('AppCallsPage – Fehlende Zutaten-IDs tab', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockNutritionReferenceState = { rows: [], loading: false, reload: jest.fn(), lastUpdatedAt: null };
    mockGetIngredientIdSuggestions.mockReset();
    mockGetIngredientIdSuggestions.mockReturnValue([]);
    mockNutritionModalProps.mockReset();
    const { getCustomLists, getButtonIcons, getInspirationListSettings } = require('../utils/customLists');
    getButtonIcons.mockResolvedValue({});
    getCustomLists.mockResolvedValue({ cuisineTypes: [], cuisineGroups: [] });
    getInspirationListSettings.mockResolvedValue({
      inspirationListName: 'Inspirationen',
      inspirationListDescription: 'Interaktive Liste',
      inspirationTargetListName: 'Für jeden Tag',
      inspirationTargetListDescription: 'Klassische Liste',
    });
    const { getAppCalls } = require('../utils/appCallsFirestore');
    getAppCalls.mockResolvedValue([]);
    const { getRecipeCalls } = require('../utils/recipeCallsFirestore');
    getRecipeCalls.mockResolvedValue([]);
    const { getCuisineProposals } = require('../utils/cuisineProposalsFirestore');
    getCuisineProposals.mockResolvedValue([]);
  });

  test('tab button is present', async () => {
    render(<AppCallsPage currentUser={adminUser} recipes={[]} onUpdateRecipe={jest.fn()} />);
    expect(await screen.findByRole('button', { name: 'Fehlende Zutaten-IDs' })).toBeInTheDocument();
  });

  test('shows empty state when all ingredients have IDs', async () => {
    const recipes = [
      { id: 'r1', title: 'Pasta', ingredients: [{ type: 'ingredient', text: '200 g Nudeln', ingredientID: 'nudel' }] },
    ];
    render(<AppCallsPage currentUser={adminUser} recipes={recipes} onUpdateRecipe={jest.fn()} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Fehlende Zutaten-IDs' }));
    expect(await screen.findByText('Alle Zutaten haben bereits eine ingredientID.')).toBeInTheDocument();
  });

  test('clears nutrition reference cache and shows success feedback', async () => {
    const reload = jest.fn(() => Promise.resolve([]));
    mockNutritionReferenceState = { rows: [], loading: false, reload, lastUpdatedAt: null };

    render(<AppCallsPage currentUser={adminUser} recipes={[]} onUpdateRecipe={jest.fn()} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Fehlende Zutaten-IDs' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cache leeren' }));

    await waitFor(() => {
      expect(reload).toHaveBeenCalledWith({ throwOnError: true });
    });
    expect(await screen.findByRole('status')).toHaveTextContent('nutritionReferences-Cache wurde geleert und neu geladen.');
  });

  test('shows an error message when clearing nutrition reference cache fails', async () => {
    const reload = jest.fn(() => Promise.reject(new Error('Netzwerkfehler')));
    mockNutritionReferenceState = { rows: [], loading: false, reload, lastUpdatedAt: null };

    render(<AppCallsPage currentUser={adminUser} recipes={[]} onUpdateRecipe={jest.fn()} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Fehlende Zutaten-IDs' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cache leeren' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Fehler beim Leeren des nutritionReferences-Caches: Netzwerkfehler');
  });

  test('starts manual nutrition recalc job and shows summary feedback', async () => {
    const runRecalc = jest.fn(() => Promise.resolve({
      data: {
        started: true,
        message: 'Recalc-Job gestartet. Ergebnis wird per E-Mail gesendet.',
      },
    }));
    mockHttpsCallable.mockImplementation((_functions, fnName) => {
      if (fnName === 'runNutritionRecalcForFlaggedRecipes') return runRecalc;
      return jest.fn();
    });

    render(<AppCallsPage currentUser={adminUser} recipes={[]} onUpdateRecipe={jest.fn()} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Fehlende Zutaten-IDs' }));
    fireEvent.click(screen.getByRole('button', { name: 'Nährwerte jetzt neu berechnen' }));

    await waitFor(() => {
      expect(mockHttpsCallable).toHaveBeenCalledWith({}, 'runNutritionRecalcForFlaggedRecipes');
      expect(runRecalc).toHaveBeenCalledWith({});
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Recalc-Job gestartet. Ergebnis wird per E-Mail gesendet.'
    );
  });

  test('moderator can start manual nutrition recalc job and gets summary feedback', async () => {
    const runRecalc = jest.fn(() => Promise.resolve({
      data: {
        started: true,
        message: 'Recalc-Job gestartet. Ergebnis wird per E-Mail gesendet.',
      },
    }));
    mockHttpsCallable.mockImplementation((_functions, fnName) => {
      if (fnName === 'runNutritionRecalcForFlaggedRecipes') return runRecalc;
      return jest.fn();
    });

    render(<AppCallsPage currentUser={moderatorUser} recipes={[]} onUpdateRecipe={jest.fn()} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Fehlende Zutaten-IDs' }));
    fireEvent.click(screen.getByRole('button', { name: 'Nährwerte jetzt neu berechnen' }));

    await waitFor(() => {
      expect(mockHttpsCallable).toHaveBeenCalledWith({}, 'runNutritionRecalcForFlaggedRecipes');
      expect(runRecalc).toHaveBeenCalledWith({});
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Recalc-Job gestartet. Ergebnis wird per E-Mail gesendet.'
    );
  });

  test('shows an error message when manual nutrition recalc job fails', async () => {
    const runRecalc = jest.fn(() => Promise.reject(new Error('Cloud Function nicht erreichbar')));
    mockHttpsCallable.mockImplementation((_functions, fnName) => {
      if (fnName === 'runNutritionRecalcForFlaggedRecipes') return runRecalc;
      return jest.fn();
    });

    render(<AppCallsPage currentUser={adminUser} recipes={[]} onUpdateRecipe={jest.fn()} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Fehlende Zutaten-IDs' }));
    fireEvent.click(screen.getByRole('button', { name: 'Nährwerte jetzt neu berechnen' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Fehler beim Starten des Nährwert-Recalc-Jobs: Cloud Function nicht erreichbar'
    );
  });

  test('starts the low-carb full tagging run and shows the summary it returns', async () => {
    const runFullTagging = jest.fn(() => Promise.resolve({
      data: {
        completed: true,
        total: 241,
        added: 55,
        removed: 0,
        unchanged: 121,
        skipped: 65,
        message: '241 Rezepte geprüft: 55 neu als Low Carb getaggt, 0 Tag entfernt, '
          + '121 unverändert, 65 übersprungen (unvollständige Nährwerte).',
      },
    }));
    mockHttpsCallable.mockImplementation((_functions, fnName) => {
      if (fnName === 'runLowCarbFullTagging') return runFullTagging;
      return jest.fn();
    });

    render(<AppCallsPage currentUser={adminUser} recipes={[]} onUpdateRecipe={jest.fn()} />);

    await oeffneTab('Kulinariktypen');
    fireEvent.click(screen.getByRole('button', { name: 'Low Carb für alle Rezepte prüfen' }));

    await waitFor(() => {
      expect(mockHttpsCallable).toHaveBeenCalledWith({}, 'runLowCarbFullTagging');
      expect(runFullTagging).toHaveBeenCalledWith({});
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      '241 Rezepte geprüft: 55 neu als Low Carb getaggt'
    );
  });

  test('moderator can start the low-carb full tagging run', async () => {
    const runFullTagging = jest.fn(() => Promise.resolve({
      data: { completed: true, message: '10 Rezepte geprüft: 2 neu als Low Carb getaggt.' },
    }));
    mockHttpsCallable.mockImplementation((_functions, fnName) => {
      if (fnName === 'runLowCarbFullTagging') return runFullTagging;
      return jest.fn();
    });

    render(<AppCallsPage currentUser={moderatorUser} recipes={[]} onUpdateRecipe={jest.fn()} />);

    await oeffneTab('Kulinariktypen');
    fireEvent.click(screen.getByRole('button', { name: 'Low Carb für alle Rezepte prüfen' }));

    await waitFor(() => {
      expect(runFullTagging).toHaveBeenCalledWith({});
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      '10 Rezepte geprüft: 2 neu als Low Carb getaggt.'
    );
  });

  test('shows an error message when the low-carb full tagging run fails', async () => {
    const runFullTagging = jest.fn(() => Promise.reject(new Error('Cloud Function nicht erreichbar')));
    mockHttpsCallable.mockImplementation((_functions, fnName) => {
      if (fnName === 'runLowCarbFullTagging') return runFullTagging;
      return jest.fn();
    });

    render(<AppCallsPage currentUser={adminUser} recipes={[]} onUpdateRecipe={jest.fn()} />);

    await oeffneTab('Kulinariktypen');
    fireEvent.click(screen.getByRole('button', { name: 'Low Carb für alle Rezepte prüfen' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Fehler bei der Low-Carb-Vollversorgung: Cloud Function nicht erreichbar'
    );
  });

  test('lists recipes with missing ingredient IDs', async () => {
    const recipes = [
      {
        id: 'r1',
        title: 'Tomatensuppe',
        ingredients: [
          { type: 'ingredient', text: '200 g Tomaten' },
          { type: 'ingredient', text: '1 Zwiebel', ingredientID: 'zwiebel' },
        ],
      },
      {
        id: 'r2',
        title: 'Salat',
        ingredients: [{ type: 'ingredient', text: '100 g Salat', ingredientID: 'salat' }],
      },
    ];
    render(<AppCallsPage currentUser={adminUser} recipes={recipes} onUpdateRecipe={jest.fn()} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Fehlende Zutaten-IDs' }));

    expect(await screen.findByText('Tomatensuppe')).toBeInTheDocument();
    expect(screen.queryByText('Salat')).not.toBeInTheDocument();
  });

  test('ignores recipes where missing IDs are only linked recipe ingredients', async () => {
    const recipes = [
      {
        id: 'r1',
        title: 'Mit Verlinkung',
        ingredients: [{ type: 'ingredient', text: '#recipe:linked123:Tomatensoße' }],
      },
      {
        id: 'r2',
        title: 'Mit fehlender ID',
        ingredients: [{ type: 'ingredient', text: '200 g Tomaten' }],
      },
    ];
    render(<AppCallsPage currentUser={adminUser} recipes={recipes} onUpdateRecipe={jest.fn()} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Fehlende Zutaten-IDs' }));

    expect(await screen.findByText('Mit fehlender ID')).toBeInTheDocument();
    expect(screen.queryByText('Mit Verlinkung')).not.toBeInTheDocument();
  });

  test('shows "IDs zuordnen" button for each recipe with missing IDs', async () => {
    const recipes = [
      { id: 'r1', title: 'Tomatensuppe', ingredients: [{ type: 'ingredient', text: '200 g Tomaten' }] },
    ];
    render(<AppCallsPage currentUser={adminUser} recipes={recipes} onUpdateRecipe={jest.fn()} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Fehlende Zutaten-IDs' }));
    expect(await screen.findByRole('button', { name: 'IDs zuordnen' })).toBeInTheDocument();
  });

  test('„IDs zuordnen“ an fremden Rezepten: Moderatoren ja, Bearbeiten nicht (Tech-Check S37)', async () => {
    const recipes = [
      { id: 'r1', title: 'Tomatensuppe', authorId: 'jemand-anders', ingredients: [{ type: 'ingredient', text: '200 g Tomaten' }] },
    ];
    const { unmount } = render(<AppCallsPage currentUser={moderatorUser} recipes={recipes} onUpdateRecipe={jest.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Fehlende Zutaten-IDs' }));
    expect(await screen.findByRole('button', { name: 'IDs zuordnen' })).toBeEnabled();
    unmount();

    const editUser = { id: 'edit-1', role: 'edit', appCalls: true };
    render(<AppCallsPage currentUser={editUser} recipes={recipes} onUpdateRecipe={jest.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Fehlende Zutaten-IDs' }));
    const knopf = await screen.findByRole('button', { name: 'IDs zuordnen' });
    expect(knopf).toBeDisabled();
    expect(knopf).toHaveAttribute('title', 'Zutaten fremder Rezepte speichern nur Autor, Moderatoren und Admins');
  });

  test('Moderator speichert die Zuordnung an einem fremden Rezept über die Cloud Function (Tech-Check S43)', async () => {
    const mockOrdneZu = jest.fn(() => Promise.resolve({ data: { geaendert: 1 } }));
    mockHttpsCallable.mockImplementation((_functions, name) => (name === 'ordneZutatenIdsZu' ? mockOrdneZu : jest.fn()));
    mockNutritionReferenceState = {
      rows: [{ ingredientID: 'tomate', displayName: 'Tomate', synonyms: ['Tomate'] }],
      loading: false,
      reload: jest.fn(() => Promise.resolve([])),
      lastUpdatedAt: null,
    };
    mockGetIngredientIdSuggestions.mockReturnValue([
      { ingredientID: 'tomate', displayName: 'Tomate', confidencePercent: 75 },
    ]);
    const onUpdateRecipe = jest.fn(() => Promise.resolve());

    render(
      <AppCallsPage
        currentUser={moderatorUser}
        recipes={[{ id: 'r1', title: 'Suppe', authorId: 'jemand-anders', ingredients: [{ type: 'ingredient', text: '200 g Tomaten' }] }]}
        onUpdateRecipe={onUpdateRecipe}
      />
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Fehlende Zutaten-IDs' }));
    fireEvent.click(await screen.findByRole('button', { name: 'IDs zuordnen' }));
    expect(await screen.findByRole('dialog', { name: 'ingredientID-Zuordnung' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('ingredientID für 200 g Tomaten'), { target: { value: 'tomate' } });
    fireEvent.click(screen.getByRole('button', { name: 'Übernehmen & berechnen' }));

    await waitFor(() => expect(mockOrdneZu).toHaveBeenCalledWith({
      recipeId: 'r1',
      feld: 'ingredients',
      zuordnungen: [{ index: 0, text: '200 g Tomaten', ingredientID: 'tomate' }],
    }));
    // Die Zutaten eines fremden Rezepts schreibt der Moderator nicht direkt (firestore.rules)
    expect(onUpdateRecipe).not.toHaveBeenCalledWith('r1', expect.objectContaining({ ingredients: expect.anything() }));
  });

  test('Admin speichert die Zuordnung an einem fremden Rezept direkt', async () => {
    mockNutritionReferenceState = {
      rows: [{ ingredientID: 'tomate', displayName: 'Tomate', synonyms: ['Tomate'] }],
      loading: false,
      reload: jest.fn(() => Promise.resolve([])),
      lastUpdatedAt: null,
    };
    mockGetIngredientIdSuggestions.mockReturnValue([
      { ingredientID: 'tomate', displayName: 'Tomate', confidencePercent: 75 },
    ]);
    const onUpdateRecipe = jest.fn(() => Promise.resolve());

    render(
      <AppCallsPage
        currentUser={adminUser}
        recipes={[{ id: 'r1', title: 'Suppe', authorId: 'jemand-anders', ingredients: [{ type: 'ingredient', text: '200 g Tomaten' }] }]}
        onUpdateRecipe={onUpdateRecipe}
      />
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Fehlende Zutaten-IDs' }));
    fireEvent.click(await screen.findByRole('button', { name: 'IDs zuordnen' }));
    fireEvent.change(await screen.findByLabelText('ingredientID für 200 g Tomaten'), { target: { value: 'tomate' } });
    fireEvent.click(screen.getByRole('button', { name: 'Übernehmen & berechnen' }));

    await waitFor(() => expect(onUpdateRecipe).toHaveBeenCalledWith(
      'r1',
      { ingredients: [{ type: 'ingredient', text: '200 g Tomaten', ingredientID: 'tomate' }] }
    ));
    expect(mockHttpsCallable).not.toHaveBeenCalledWith(expect.anything(), 'ordneZutatenIdsZu');
  });

  test('opens recipe detail when recipe title is clicked', async () => {
    const onSelectRecipe = jest.fn();
    const recipe = { id: 'r1', title: 'Tomatensuppe', ingredients: [{ type: 'ingredient', text: '200 g Tomaten' }] };
    render(
      <AppCallsPage
        currentUser={adminUser}
        recipes={[recipe]}
        onUpdateRecipe={jest.fn()}
        onSelectRecipe={onSelectRecipe}
      />
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Fehlende Zutaten-IDs' }));
    fireEvent.click(await screen.findByText('Tomatensuppe'));
    expect(onSelectRecipe).toHaveBeenCalledWith(recipe);
  });

  test('shows stats with correct recipe count', async () => {
    const recipes = [
      { id: 'r1', title: 'Tomatensuppe', ingredients: [{ type: 'ingredient', text: '200 g Tomaten' }] },
      { id: 'r2', title: 'Zwiebelsuppe', ingredients: [{ type: 'ingredient', text: '2 Zwiebeln' }] },
    ];
    const { container } = render(
      <AppCallsPage currentUser={adminUser} recipes={recipes} onUpdateRecipe={jest.fn()} />
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Fehlende Zutaten-IDs' }));
    await screen.findByText('Tomatensuppe');

    const stats = container.querySelector('.app-calls-stats');
    expect(stats.textContent).toMatch(/2/);
    expect(stats.textContent).toMatch(/Rezepte/);
  });

  test('click on ingredient word allows assigning ignored term segment on missing ingredientID page', async () => {
    const { saveIgnoredTerms } = require('../utils/customLists');
    mockNutritionReferenceState = {
      rows: [
        { ingredientID: 'tomate', displayName: 'Tomate', synonyms: ['Tomate'] },
        { ingredientID: 'tomatenmark', displayName: 'Tomatenmark', synonyms: ['Tomate'] },
      ],
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };
    mockGetIngredientIdSuggestions.mockReturnValue([
      { ingredientID: 'tomate', displayName: 'Tomate', confidencePercent: 100 },
      { ingredientID: 'tomatenmark', displayName: 'Tomatenmark', confidencePercent: 100 },
    ]);

    render(
      <AppCallsPage
        currentUser={adminUser}
        recipes={[{ id: 'r1', title: 'Suppe', ingredients: [{ type: 'ingredient', text: '1 frische Tomate' }] }]}
        onUpdateRecipe={jest.fn(() => Promise.resolve())}
      />
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Fehlende Zutaten-IDs' }));
    fireEvent.click(await screen.findByRole('button', { name: 'IDs zuordnen' }));
    expect(await screen.findByRole('dialog', { name: 'ingredientID-Zuordnung' })).toBeInTheDocument();

    const wordSelect = screen.getByRole('combobox', { name: 'Segment für „frische“' });
    fireEvent.change(wordSelect, { target: { value: 'ignoredTerms' } });

    await waitFor(() => expect(saveIgnoredTerms).toHaveBeenCalled());
    const [savedTerms, savedUserId] = saveIgnoredTerms.mock.calls.at(-1);
    expect(savedTerms).toContain('frische');
    expect(savedUserId).toBe(adminUser.id);
  });

  test('context dialog shows ignored terms option and hides standard terms options', async () => {
    mockNutritionReferenceState = {
      rows: [
        { ingredientID: 'tomate', displayName: 'Tomate', synonyms: ['Tomate'] },
        { ingredientID: 'tomatenmark', displayName: 'Tomatenmark', synonyms: ['Tomate'] },
      ],
      loading: false,
      reload: jest.fn(),
      lastUpdatedAt: null,
    };
    mockGetIngredientIdSuggestions.mockReturnValue([
      { ingredientID: 'tomate', displayName: 'Tomate', confidencePercent: 100 },
      { ingredientID: 'tomatenmark', displayName: 'Tomatenmark', confidencePercent: 100 },
    ]);

    render(
      <AppCallsPage
        currentUser={adminUser}
        recipes={[{ id: 'r1', title: 'Suppe', ingredients: [{ type: 'ingredient', text: '1 frischen Tomate' }] }]}
        onUpdateRecipe={jest.fn(() => Promise.resolve())}
      />
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Fehlende Zutaten-IDs' }));
    fireEvent.click(await screen.findByRole('button', { name: 'IDs zuordnen' }));
    expect(await screen.findByRole('dialog', { name: 'ingredientID-Zuordnung' })).toBeInTheDocument();

    const wordSelect = screen.getByRole('combobox', { name: 'Segment für „frischen“' });
    expect(within(wordSelect).getByRole('option', { name: 'Ignorierte Wörter' })).toHaveAttribute('value', 'ignoredTerms');
    expect(screen.queryByRole('option', { name: 'Standard-Einheiten' })).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Standard-Adjektive' })).not.toBeInTheDocument();
  });
});

describe('AppCallsPage – tab preservation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockNutritionReferenceState = { rows: [], loading: false, reload: jest.fn(), lastUpdatedAt: null };
    mockGetIngredientIdSuggestions.mockReset();
    mockGetIngredientIdSuggestions.mockReturnValue([]);
    const { getCustomLists, getButtonIcons, getInspirationListSettings } = require('../utils/customLists');
    const { getCuisineProposals } = require('../utils/cuisineProposalsFirestore');
    const { getAppCalls } = require('../utils/appCallsFirestore');
    const { getRecipeCalls } = require('../utils/recipeCallsFirestore');
    getButtonIcons.mockResolvedValue({});
    getCustomLists.mockResolvedValue({ cuisineTypes: [], cuisineGroups: [] });
    getCuisineProposals.mockResolvedValue([]);
    getAppCalls.mockResolvedValue([]);
    getRecipeCalls.mockResolvedValue([]);
    getInspirationListSettings.mockResolvedValue({
      inspirationListName: 'Inspirationen',
      inspirationListDescription: '',
      inspirationTargetListName: 'Für jeden Tag',
      inspirationTargetListDescription: '',
    });
  });

  describe('AppCallsPage – kuecheFAB tab restriction', () => {
    beforeEach(() => {
      jest.clearAllMocks();
      mockNutritionReferenceState = { rows: [], loading: false, reload: jest.fn(), lastUpdatedAt: null };
      mockGetIngredientIdSuggestions.mockReset();
      mockGetIngredientIdSuggestions.mockReturnValue([]);
      mockNutritionModalProps.mockReset();
      const { getCustomLists, getButtonIcons, getInspirationListSettings } = require('../utils/customLists');
      const { getCuisineProposals } = require('../utils/cuisineProposalsFirestore');
      const { getAppCalls } = require('../utils/appCallsFirestore');
      const { getRecipeCalls } = require('../utils/recipeCallsFirestore');
      getButtonIcons.mockResolvedValue({});
      getCustomLists.mockResolvedValue({ cuisineTypes: [], cuisineGroups: [] });
      getCuisineProposals.mockResolvedValue([{ id: 'proposal-1', name: 'Fusion', released: false }]);
      getAppCalls.mockResolvedValue([]);
      getRecipeCalls.mockResolvedValue([]);
      getInspirationListSettings.mockResolvedValue({
        inspirationListName: 'Inspirationen',
        inspirationListDescription: '',
        inspirationTargetListName: 'Für jeden Tag',
        inspirationTargetListDescription: '',
      });
    });

    test('shows only the tabs passed from the FAB and keeps the requested tab active', async () => {
      render(
        <AppCallsPage
          currentUser={{ id: 'fab-user', kuecheFab: true }}
          recipes={[]}
          onUpdateRecipe={jest.fn()}
          activeTab="kulinariktypen"
          visibleTabs={['kulinariktypen']}
        />
      );

      const kulinarikBtn = await screen.findByRole('button', { name: 'Kulinariktypen' });
      expect(kulinarikBtn.className).toContain('active');
      expect(screen.queryByRole('button', { name: 'App-Aufrufe' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Fehlende Zutaten-IDs' })).not.toBeInTheDocument();
      expect(screen.getByText('Offene Vorschläge')).toBeInTheDocument();
    });

    test('falls back to the first visible FAB tab when the provided activeTab is hidden', async () => {
      render(
        <AppCallsPage
          currentUser={{ id: 'fab-user', kuecheFab: true }}
          recipes={[
            {
              id: 'recipe-1',
              title: 'Salat',
              ingredients: [{ type: 'ingredient', text: '1 Tomate' }],
            },
          ]}
          onUpdateRecipe={jest.fn()}
          activeTab="app"
          visibleTabs={['missingIngredientIDs', 'kulinariktypen']}
        />
      );

      const missingBtn = await screen.findByRole('button', { name: 'Fehlende Zutaten-IDs' });
      expect(missingBtn.className).toContain('active');
      expect(screen.getByRole('button', { name: 'IDs zuordnen' })).toBeInTheDocument();
    });

    test('does not grant restricted access without kuecheFab permission', async () => {
      render(
        <AppCallsPage
          currentUser={{ id: 'regular-user', appCalls: false }}
          recipes={[]}
          onUpdateRecipe={jest.fn()}
          activeTab="kulinariktypen"
          visibleTabs={['kulinariktypen']}
        />
      );

      expect(await screen.findByText('Sie haben keine Berechtigung, diese Seite aufzurufen.')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Kulinariktypen' })).not.toBeInTheDocument();
    });
  });

  test('renders with the tab specified by activeTab prop', async () => {
    render(
      <AppCallsPage
        currentUser={adminUser}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
        activeTab="kulinariktypen"
      />
    );

    await waitFor(() => {
      const kulinarikBtn = screen.getByRole('button', { name: 'Kulinariktypen' });
      expect(kulinarikBtn.className).toContain('active');
    });
  });

  test('calls onActiveTabChange when a tab is switched', async () => {
    const onActiveTabChange = jest.fn();
    render(
      <AppCallsPage
        currentUser={adminUser}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
        activeTab="app"
        onActiveTabChange={onActiveTabChange}
      />
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Rezeptaufrufe' }));
    expect(onActiveTabChange).toHaveBeenCalledWith('recipe');
  });

  test('restores active tab when remounted with preserved activeTab prop', async () => {
    const onActiveTabChange = jest.fn();
    const { unmount } = render(
      <AppCallsPage
        currentUser={adminUser}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
        activeTab="naehrwert"
        onActiveTabChange={onActiveTabChange}
      />
    );

    // Verify the Nährwertberechnungen tab is active
    await waitFor(() => {
      const naehrwertBtn = screen.getByRole('button', { name: 'Nährwertberechnungen' });
      expect(naehrwertBtn.className).toContain('active');
    });

    // Simulate unmount (e.g. user opens a recipe) and remount with preserved tab
    unmount();

    render(
      <AppCallsPage
        currentUser={adminUser}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
        activeTab="naehrwert"
        onActiveTabChange={onActiveTabChange}
      />
    );

    // After remount the same tab should still be active
    await waitFor(() => {
      const naehrwertBtn = screen.getByRole('button', { name: 'Nährwertberechnungen' });
      expect(naehrwertBtn.className).toContain('active');
    });
  });
});

describe('AppCallsPage – Reiter Nutzung (Abendplaner Paket 5)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockNutritionReferenceState = { rows: [], loading: false, reload: jest.fn(), lastUpdatedAt: null };
    mockGetIngredientIdSuggestions.mockReturnValue([]);
    const { getCustomLists, getButtonIcons, getInspirationListSettings } = require('../utils/customLists');
    const { getCuisineProposals } = require('../utils/cuisineProposalsFirestore');
    const { getAppCalls } = require('../utils/appCallsFirestore');
    const { getRecipeCalls } = require('../utils/recipeCallsFirestore');
    const { getNutzungTage } = require('../utils/nutzungFirestore');
    getButtonIcons.mockResolvedValue({});
    getCustomLists.mockResolvedValue({ cuisineTypes: [], cuisineGroups: [] });
    getCuisineProposals.mockResolvedValue([]);
    getAppCalls.mockResolvedValue([]);
    getRecipeCalls.mockResolvedValue([]);
    getNutzungTage.mockResolvedValue([]);
    getInspirationListSettings.mockResolvedValue({
      inspirationListName: 'Inspirationen',
      inspirationListDescription: '',
      inspirationTargetListName: 'Für jeden Tag',
      inspirationTargetListDescription: '',
    });
  });

  // Andere Rolle mit Zugang zum Küchenbetrieb (appCalls), aber weder Admin noch Moderator
  const editorMitAppCalls = {
    id: 'editor-1', vorname: 'Editor', nachname: 'User', email: 'editor@example.com', role: 'edit', appCalls: true,
  };

  test.each([
    ['Admins', adminUser],
    ['Moderatoren', moderatorUser],
  ])('%s sehen den Reiter und die Zähler', async (_rolle, user) => {
    render(<AppCallsPage onBack={jest.fn()} currentUser={user} recipes={[]} onUpdateRecipe={jest.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Nutzung' }));
    expect(await screen.findByText(/Noch keine Zähler/)).toBeInTheDocument();
    const { getNutzungTage } = require('../utils/nutzungFirestore');
    expect(getNutzungTage).toHaveBeenCalledTimes(1);
  });

  test('Rollen mit der Berechtigung appCalls, aber weder Admin noch Moderator, sehen ihn nicht', () => {
    render(<AppCallsPage onBack={jest.fn()} currentUser={editorMitAppCalls} recipes={[]} onUpdateRecipe={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'App-Aufrufe' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nutzung' })).not.toBeInTheDocument();
    const { getNutzungTage } = require('../utils/nutzungFirestore');
    expect(getNutzungTage).not.toHaveBeenCalled();
  });

  test('ein von außen gesetzter Reiter nutzung fällt für andere Rollen auf den ersten Reiter zurück', () => {
    render(
      <AppCallsPage
        onBack={jest.fn()}
        currentUser={editorMitAppCalls}
        recipes={[]}
        onUpdateRecipe={jest.fn()}
        activeTab="nutzung"
        onActiveTabChange={jest.fn()}
      />
    );
    expect(screen.getByRole('button', { name: 'App-Aufrufe' })).toHaveClass('active');
    const { getNutzungTage } = require('../utils/nutzungFirestore');
    expect(getNutzungTage).not.toHaveBeenCalled();
  });
});

describe('AppCallsPage – Reiter', () => {
  beforeEach(() => {
    const { getCustomLists } = require('../utils/customLists');
    getCustomLists.mockResolvedValue({ cuisineTypes: ['Italienisch'], cuisineGroups: [] });
    require('../utils/cuisineProposalsFirestore').getCuisineProposals.mockResolvedValue([]);
    require('../utils/appCallsFirestore').getAppCalls.mockResolvedValue([]);
    require('../utils/recipeCallsFirestore').getRecipeCalls.mockResolvedValue([]);
  });

  test('ein Reiter lädt seine Daten erst beim Öffnen und behält danach Eingaben', async () => {
    const { getCustomLists } = require('../utils/customLists');
    getCustomLists.mockClear();
    render(<AppCallsPage onBack={jest.fn()} currentUser={adminUser} recipes={[]} onUpdateRecipe={jest.fn()} />);
    await screen.findByText('Noch keine Appaufrufe vorhanden.');
    expect(getCustomLists).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Kulinariktypen' }));
    fireEvent.change(await screen.findByLabelText('Neuen Kulinarik-Typ eingeben'), { target: { value: 'Tha' } });

    fireEvent.click(screen.getByRole('button', { name: 'Rezeptaufrufe' }));
    expect(screen.getByLabelText('Neuen Kulinarik-Typ eingeben')).not.toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Kulinariktypen' }));
    expect(screen.getByLabelText('Neuen Kulinarik-Typ eingeben')).toBeVisible();
    expect(screen.getByLabelText('Neuen Kulinarik-Typ eingeben')).toHaveValue('Tha');
    expect(getCustomLists).toHaveBeenCalledTimes(1);
  });
});
