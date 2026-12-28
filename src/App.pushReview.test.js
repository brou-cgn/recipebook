import React from 'react';
import { render, screen, act, cleanup, fireEvent, within } from '@testing-library/react';
import App from './App';
import { deleteField } from 'firebase/firestore';
import { addRecipe, deleteRecipe, updateRecipe } from './utils/recipeFirestore';

let mockAuthStateCallback;
let mockEmitTempRecipes;
const mockTakePendingReviewImport = jest.fn();
const mockRecipeListRender = jest.fn();
const mockRecipeFormProps = jest.fn();
const mockTagesmenuProps = jest.fn();
const mockRecipeDetailProps = jest.fn();
let mockOffenesRezept = { id: 'recipe-1', title: 'Recipe 1' };

jest.mock('./components/RecipeList', () => function MockRecipeList(props) {
  mockRecipeListRender(props);
  return (
    <div data-testid="recipe-list-view">
      Recipe List
      <button type="button" onClick={() => props.onAddRecipe?.()}>add-recipe</button>
      <button type="button" onClick={() => props.onSelectRecipe?.(mockOffenesRezept)}>open-recipe</button>
    </div>
  );
});

jest.mock('./components/Startseite', () => function MockStartseite(props) {
  return (
    <div data-testid="startseite-view">
      Startseite
      <button type="button" onClick={() => props.onViewChange?.('groups')}>startseite-go-groups</button>
      <button type="button" onClick={() => props.onOpenSeasonalRecipes?.()}>startseite-go-seasonal</button>
      <button
        type="button"
        onClick={() => props.onViewChange?.('appCalls', {
          visibleTabs: ['kulinariktypen'],
          activeTab: 'kulinariktypen',
        })}
      >
        startseite-open-restricted-appcalls
      </button>
    </div>
  );
});

jest.mock('./components/RecipeDetail', () => function MockRecipeDetail(props) {
  mockRecipeDetailProps(props);
  return (
    <div data-testid="recipe-detail-view">
      Recipe Detail
      <button type="button" onClick={() => props.onBack?.()}>back-from-recipe</button>
      <button type="button" onClick={() => props.onEdit?.(props.recipe)}>edit-recipe</button>
      <button type="button" onClick={() => props.onCreateVersion?.(props.recipe)}>version-recipe</button>
    </div>
  );
});

jest.mock('./components/RecipeForm', () => function MockRecipeForm(props) {
  mockRecipeFormProps(props);
  return (
    <div
      data-testid="recipe-form-view"
      data-initial-url={props.initialWebImportUrl || ''}
      data-initial-author={props.initialWebImportAuthorId || ''}
      data-recipe-id={props.recipe?.id || ''}
    >
      Recipe Form
    </div>
  );
});

jest.mock('./components/Header', () => {
  const React = require('react');
  return React.forwardRef(function MockHeader(props, ref) {
    return (
      <div ref={ref} data-testid="header" data-current-view={props.currentView}>
        <button type="button" onClick={() => props.onViewChange?.('recipes')}>go-recipes</button>
        <button type="button" onClick={() => props.onViewChange?.('groups')}>go-groups</button>
        <button type="button" onClick={() => props.onViewChange?.('appCalls')}>go-appcalls</button>
        {props.onChefkochClick && (
          <button type="button" onClick={() => props.onChefkochClick()}>go-kueche</button>
        )}
        {props.startseiteEnabled && (
          <button type="button" onClick={() => props.onViewChange?.('startseite')}>go-startseite</button>
        )}
      </div>
    );
  });
});

jest.mock('./components/Settings', () => function MockSettings() {
  return null;
});

jest.mock('./components/MenuList', () => function MockMenuList(props) {
  return (
    <div data-testid="menu-list-view">
      Menu List
      <button type="button" onClick={() => props.onAddMenu?.()}>add-menu</button>
      <button type="button" onClick={() => props.onSelectMenu?.({ id: 'menu-1', title: 'Menu 1' })}>open-menu</button>
    </div>
  );
});

jest.mock('./components/MenuDetail', () => function MockMenuDetail(props) {
  return (
    <div data-testid="menu-detail-view">
      Menu Detail
      <button type="button" onClick={() => props.onBack?.()}>back-from-menu</button>
    </div>
  );
});

jest.mock('./components/MenuForm', () => function MockMenuForm(props) {
  return (
    <div data-testid="menu-form-view">
      Menu Form
      <button type="button" onClick={() => props.onCancel?.()}>cancel-menu</button>
    </div>
  );
});

jest.mock('./components/Login', () => function MockLogin({ onSwitchToRegister }) {
  return (
    <div data-testid="login-view">
      <button type="button" onClick={onSwitchToRegister}>switch-register</button>
    </div>
  );
});

jest.mock('./components/Register', () => function MockRegister({ onSwitchToLogin }) {
  return (
    <div data-testid="register-view">
      <button type="button" onClick={onSwitchToLogin}>switch-login</button>
    </div>
  );
});

jest.mock('./components/PasswordChangeModal', () => function MockPasswordChangeModal() {
  return null;
});

jest.mock('./components/Kueche', () => function MockKueche(props) {
  return (
    <div data-testid="kueche-view">
      Kueche
      <button
        type="button"
        onClick={() => props.onViewChange?.('appCalls', {
          visibleTabs: ['kulinariktypen'],
          activeTab: 'kulinariktypen',
        })}
      >
        kueche-open-restricted-appcalls
      </button>
      <button type="button" onClick={() => props.onPersonalDataVisibilityChange?.(true)}>open-personal-data</button>
      <button type="button" onClick={() => props.onPersonalDataVisibilityChange?.(false)}>close-personal-data</button>
    </div>
  );
});

jest.mock('./components/SharePage', () => function MockSharePage() {
  return null;
});

jest.mock('./components/MenuSharePage', () => function MockMenuSharePage() {
  return null;
});

jest.mock('./components/GroupList', () => function MockGroupList(props) {
  return (
    <div data-testid="group-list-view">
      <button
        type="button"
        onClick={() => props.onSelectGroup?.({
          id: 'private-1',
          type: 'private',
          name: 'Private Liste alt',
          description: 'Alte Beschreibung',
          listKind: 'classic',
        })}
      >
        open-group
      </button>
      <button type="button" onClick={() => props.onBack?.()}>close-groups</button>
    </div>
  );
});

jest.mock('./components/GroupDetail', () => function MockGroupDetail(props) {
  return (
    <div data-testid="group-detail-view">
      <button type="button" onClick={() => props.onBack?.()}>back-to-groups</button>
      <div data-testid="group-detail-name">{props.group?.name || ''}</div>
      <div data-testid="group-detail-description">{props.group?.description || ''}</div>
      <button
        type="button"
        onClick={() => props.onEditGroupProperties?.('private-1', {
          name: 'Private Liste neu',
          description: 'Neue Beschreibung sofort sichtbar',
          listKind: 'classic',
        })}
      >
        edit-group-properties
      </button>
      <button type="button" onClick={() => props.onActiveTabChange?.('einstellungen')}>open-settings-tab</button>
      <button type="button" onClick={() => props.onActiveTabChange?.('rezepte')}>close-settings-tab</button>
    </div>
  );
});

jest.mock('./components/AppCallsPage', () => function MockAppCallsPage(props) {
  return (
    <div
      data-testid="app-calls-view"
      data-active-tab={props.activeTab || ''}
      data-visible-tabs={JSON.stringify(props.visibleTabs ?? null)}
    >
      <button type="button" onClick={() => props.onBack?.()}>appcalls-back</button>
    </div>
  );
});

jest.mock('./components/MeineKuechenstarsPage', () => function MockMeineKuechenstarsPage() {
  return null;
});

jest.mock('./components/Tagesmenu', () => function MockTagesmenu(props) {
  mockTagesmenuProps(props);
  return <div data-testid="tagesmenu-view">Tagesmenu</div>;
});

jest.mock('./components/UniversalImportModal', () => function MockUniversalImportModal() {
  return null;
});

jest.mock('./components/MobileSearchOverlay', () => function MockMobileSearchOverlay() {
  return null;
});

jest.mock('./utils/userManagement', () => ({
  loginUser: jest.fn(),
  logoutUser: jest.fn(),
  registerUser: jest.fn(),
  loginAsGuest: jest.fn(),
  sendPasswordResetEmail: jest.fn(),
  getUsers: () => Promise.resolve([]),
  onAuthStateChange: (callback) => {
    mockAuthStateCallback = callback;
    callback(null);
    return () => {};
  },
  canEditRecipes: (user) => user?.role === 'edit',
  canEditMenu: jest.fn(() => false),
  canDeleteMenu: jest.fn(() => false),
  getRolePermissions: jest.fn(() => Promise.resolve({})),
  ROLE_PERMISSIONS_DEFAULT: {},
  saveFcmToken: () => Promise.resolve(),
}));

const { getRolePermissions: mockGetRolePermissions } = jest.requireMock('./utils/userManagement');
const { subscribeToRecipes: mockSubscribeToRecipes } = jest.requireMock('./utils/recipeFirestore');
const { subscribeToGroups: mockSubscribeToGroups } = jest.requireMock('./utils/groupFirestore');

jest.mock('./utils/pushNotifications', () => ({
  requestNotificationPermission: () => Promise.resolve('default'),
  setupForegroundMessageListener: () => () => {},
  updateMessagingServiceWorker: () => Promise.resolve(),
  notifyPrivateListMembers: () => Promise.resolve(),
}));

const mockReconnectFirestore = jest.fn();
jest.mock('./utils/firestoreReconnect', () => ({
  reconnectFirestore: (...args) => mockReconnectFirestore(...args),
}));

jest.mock('./utils/pushTapHandoff', () => ({
  appendPushLog: () => Promise.resolve(),
  takePendingReviewImport: (...args) => mockTakePendingReviewImport(...args),
}));

jest.mock('./utils/userFavorites', () => ({
  toggleFavorite: jest.fn(),
  migrateGlobalFavorites: jest.fn(),
}));

jest.mock('./utils/tutorialsFirestore', () => ({ subscribeToTutorials: () => () => {} }));

jest.mock('./utils/seasonMatrix', () => ({ getSeasonMatrixOnce: () => Promise.resolve([]) }));

jest.mock('./utils/recipeCookDates', () => ({ getAllCookDatesForUser: () => Promise.resolve(new Map()) }));

jest.mock('./utils/eventsFirestore', () => ({
  subscribeToEvents: () => () => {},
  subscribeToAllEvents: () => () => {},
  subscribeToGuestProfiles: () => () => {},
  subscribeToAllGuestProfiles: () => () => {},
  subscribeToAllCustomDrinks: () => () => {},
}));

jest.mock('./contexts/NutritionReferenceContext', () => ({
  NutritionReferenceProvider: ({ children }) => children,
  useNutritionReference: () => ({ rows: [], loading: false }),
}));

jest.mock('./utils/menuFavorites', () => ({
  toggleMenuFavorite: jest.fn(),
}));

jest.mock('./utils/onboardingSettings', () => ({
  getOnboardingTestmodeActive: jest.fn(() => Promise.resolve(false)),
  saveOnboardingTestmodeActive: jest.fn(),
  shouldShowOnboardingOverlay: (currentUser, onboardingTestmodeActive) => Boolean(onboardingTestmodeActive && currentUser?.onboardingTestmode),
}));

const { getOnboardingTestmodeActive: mockGetOnboardingTestmodeActive } = jest.requireMock('./utils/onboardingSettings');

jest.mock('./utils/faviconUtils', () => ({
  applyFaviconSettings: () => Promise.resolve(),
}));

jest.mock('./utils/customLists', () => ({
  getListenUebersetzungen: () => Promise.resolve(null),
  applyTileSizePreference: jest.fn(),
  applyDarkModePreference: jest.fn(),
  expandCuisineSelection: jest.fn(() => []),
  getCustomLists: () => Promise.resolve({
    portionUnits: [{ id: 'portion', singular: 'Portion', plural: 'Portionen' }],
    cuisineTypes: [],
    cuisineGroups: [],
    mealCategories: [],
    units: [],
  }),
  DEFAULT_BUTTON_ICONS: {},
  getDarkModePreference: () => false,
  getButtonIcons: () => Promise.resolve({}),
  getEffectiveIcon: () => '',
  getInspirationListSettings: () => Promise.resolve({}),
}));

jest.mock('./utils/recipeCallsFirestore', () => ({
  logRecipeCall: jest.fn(),
}));

jest.mock('./utils/recipeFirestore', () => ({
  subscribeToRecipes: jest.fn(() => () => {}),
  filterVisibleRecipes: (recipes) => recipes,
  subscribeToTempRecipes: (userId, callback) => {
    mockEmitTempRecipes = callback;
    return () => {};
  },
  addRecipe: jest.fn(),
  updateRecipe: jest.fn(),
  deleteRecipe: jest.fn(),
  enableRecipeSharing: () => Promise.resolve(),
  // Die echten Löschhelfer: sie liefern nur deleteField()-Sentinels.
  importFelderZumLoeschen: (...args) => jest.requireActual('./utils/recipeFirestore').importFelderZumLoeschen(...args),
  geleerteFelderZumLoeschen: (...args) => jest.requireActual('./utils/recipeFirestore').geleerteFelderZumLoeschen(...args),
}));

jest.mock('./utils/menuFirestore', () => ({
  subscribeToMenus: () => () => {},
  addMenu: jest.fn(),
  updateMenu: jest.fn(),
  deleteMenu: jest.fn(),
  updateMenuPortionCount: jest.fn(),
}));

jest.mock('./utils/groupFirestore', () => ({
  subscribeToGroups: jest.fn(() => () => {}),
  addGroup: jest.fn(),
  updateGroup: jest.fn(),
  deleteGroup: jest.fn(),
  ensurePublicGroup: () => Promise.resolve('public-group-id'),
  addRecipeToGroup: jest.fn(),
  removeRecipeFromGroup: jest.fn(),
}));


/**
 * Tipp auf die Push-Nachricht „Rezept bereit zur Prüfung" (Tech-Check M8):
 * die App öffnet das Formular mit genau dem angetippten Rezept.
 */
const tempRecipe = (id, title) => ({ id, title, isTemp: true, authorId: 'user-1' });

describe('Push-Tipp öffnet das Prüf-Rezept', () => {
  let serviceWorker;

  beforeEach(() => {
    jest.useRealTimers();
    mockAuthStateCallback = null;
    mockEmitTempRecipes = null;
    mockTakePendingReviewImport.mockReset();
    mockTakePendingReviewImport.mockResolvedValue(null);
    mockReconnectFirestore.mockReset();
    mockReconnectFirestore.mockResolvedValue(undefined);
    mockGetRolePermissions.mockResolvedValue({});
    mockGetOnboardingTestmodeActive.mockResolvedValue(false);
    mockSubscribeToRecipes.mockImplementation(() => () => {});
    mockSubscribeToGroups.mockImplementation(() => () => {});
    localStorage.clear();
    sessionStorage.clear();
    window.history.pushState({}, '', '/');
    window.scrollTo = jest.fn();
    window.matchMedia = jest.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    }));
    serviceWorker = new EventTarget();
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: serviceWorker });
  });

  afterEach(() => {
    cleanup();
    delete navigator.serviceWorker;
  });

  async function loginWithQueue(queue) {
    render(<App />);
    await screen.findByTestId('login-view');
    await act(async () => {
      mockAuthStateCallback({ id: 'user-1', vorname: 'Test', nachname: 'User', email: 't@example.com' });
    });
    await screen.findByTestId('recipe-list-view');
    await act(async () => {
      mockEmitTempRecipes(queue);
    });
  }

  async function tapNotification(recipeId) {
    await act(async () => {
      serviceWorker.dispatchEvent(new MessageEvent('message', { data: { type: 'REVIEW_IMPORT', recipeId } }));
    });
  }

  test('öffnet das angetippte Rezept, nicht das erste wartende', async () => {
    await loginWithQueue([tempRecipe('a', 'Älteres Rezept'), tempRecipe('b', 'Neues Rezept')]);

    await tapNotification('b');

    expect(screen.getByTestId('recipe-form-view')).toHaveAttribute('data-recipe-id', 'b');
  });

  test('ersetzt ein offenes Prüf-Formular eines anderen Imports', async () => {
    await loginWithQueue([tempRecipe('a', 'Älteres Rezept'), tempRecipe('b', 'Neues Rezept')]);
    await tapNotification('a');
    expect(screen.getByTestId('recipe-form-view')).toHaveAttribute('data-recipe-id', 'a');

    await tapNotification('b');

    expect(screen.getByTestId('recipe-form-view')).toHaveAttribute('data-recipe-id', 'b');
  });

  test('wartet auf das Rezept, wenn der Prüf-Stapel noch den alten Stand zeigt', async () => {
    await loginWithQueue([tempRecipe('a', 'Älteres Rezept')]);

    await tapNotification('b');
    expect(screen.queryByTestId('recipe-form-view')).not.toBeInTheDocument();

    await act(async () => {
      mockEmitTempRecipes([tempRecipe('a', 'Älteres Rezept'), tempRecipe('b', 'Neues Rezept')]);
    });

    expect(screen.getByTestId('recipe-form-view')).toHaveAttribute('data-recipe-id', 'b');
  });

  test('ein laufender Import im Stapel zählt nicht als Prüf-Rezept', async () => {
    await loginWithQueue([{ ...tempRecipe('b', 'Rezept-Import'), importStatus: 'processing' }]);

    await tapNotification('b');
    expect(screen.queryByTestId('recipe-form-view')).not.toBeInTheDocument();

    await act(async () => {
      mockEmitTempRecipes([tempRecipe('b', 'Neues Rezept')]);
    });

    expect(screen.getByTestId('recipe-form-view')).toHaveAttribute('data-recipe-id', 'b');
  });

  test('ohne Nachricht: liest die Ablage des Workers, sobald die App sichtbar wird', async () => {
    await loginWithQueue([tempRecipe('a', 'Älteres Rezept'), tempRecipe('b', 'Neues Rezept')]);
    mockTakePendingReviewImport.mockResolvedValueOnce('b');

    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(screen.getByTestId('recipe-form-view')).toHaveAttribute('data-recipe-id', 'b');
  });

  test('Rezept noch unterwegs: sofort in die Übersicht, Hinweis, Verbindung neu aufbauen, kein anderes Rezept', async () => {
    await loginWithQueue([tempRecipe('a', 'Älteres Rezept')]);
    fireEvent.click(screen.getByText('go-groups'));
    expect(screen.getByTestId('header')).toHaveAttribute('data-current-view', 'groups');

    await tapNotification('b');

    expect(screen.getByTestId('header')).toHaveAttribute('data-current-view', 'recipes');
    expect(screen.queryByTestId('recipe-form-view')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Rezept wird geöffnet');
    expect(mockReconnectFirestore).toHaveBeenCalledTimes(1);

    await act(async () => {
      mockEmitTempRecipes([tempRecipe('a', 'Älteres Rezept'), tempRecipe('b', 'Neues Rezept')]);
    });

    expect(screen.getByTestId('recipe-form-view')).toHaveAttribute('data-recipe-id', 'b');
    expect(screen.queryByText('Rezept wird geöffnet …')).not.toBeInTheDocument();
  });

  test('ein offenes Menüformular geht vor: Der Tipp wartet, bis es zu ist', async () => {
    mockGetRolePermissions.mockResolvedValue({ edit: { startseite: true } });
    render(<App />);
    await screen.findByTestId('login-view');
    await act(async () => { mockAuthStateCallback({ id: 'user-1', vorname: 'Test', role: 'edit' }); });
    fireEvent.click(within(await screen.findByRole('navigation', { name: 'Hauptnavigation' })).getByRole('button', { name: 'Festtafel' }));
    fireEvent.click(await screen.findByText('add-menu'));
    await screen.findByTestId('menu-form-view');
    await act(async () => { mockEmitTempRecipes([tempRecipe('b', 'Neues Rezept')]); });

    await tapNotification('b');
    expect(screen.getByTestId('menu-form-view')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Prüf-Rezept öffnet sich nach dem Schließen des Formulars');

    fireEvent.click(screen.getByText('cancel-menu'));
    expect(await screen.findByTestId('recipe-form-view')).toHaveAttribute('data-recipe-id', 'b');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  test('Rezept liegt schon vor: kein Neuaufbau der Verbindung', async () => {
    await loginWithQueue([tempRecipe('b', 'Neues Rezept')]);

    await tapNotification('b');

    expect(screen.getByTestId('recipe-form-view')).toHaveAttribute('data-recipe-id', 'b');
    expect(mockReconnectFirestore).not.toHaveBeenCalled();
  });

  describe('Import verwerfen: Rückfrage im App-Dialog, nur mit Inhalt (AGENTS.md, Löschaktionen; Tech-Check D6)', () => {
    const cancelForm = async () => {
      const { onCancel } = mockRecipeFormProps.mock.calls[mockRecipeFormProps.mock.calls.length - 1][0];
      await act(async () => { onCancel(); });
    };

    test('mit Inhalt: App-Dialog statt window.confirm, verworfen erst nach Bestätigung', async () => {
      const confirmSpy = jest.spyOn(window, 'confirm');
      deleteRecipe.mockResolvedValue();
      await loginWithQueue([{ ...tempRecipe('b', 'Neues Rezept'), ingredients: ['1 Ei'] }]);
      await tapNotification('b');

      await cancelForm();
      expect(confirmSpy).not.toHaveBeenCalled();
      expect(screen.getByRole('alertdialog')).toHaveTextContent('Möchtest du den Import „Neues Rezept“ wirklich verwerfen?');
      expect(deleteRecipe).not.toHaveBeenCalled();

      await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Verwerfen' })); });
      expect(deleteRecipe).toHaveBeenCalledWith('b');
      expect(screen.queryByTestId('recipe-form-view')).not.toBeInTheDocument();
      confirmSpy.mockRestore();
    });

    test('Abbrechen lässt das Formular offen und verwirft nichts', async () => {
      await loginWithQueue([{ ...tempRecipe('b', 'Neues Rezept'), steps: ['Rühren'] }]);
      await tapNotification('b');

      await cancelForm();
      await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' })); });
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
      expect(screen.getByTestId('recipe-form-view')).toHaveAttribute('data-recipe-id', 'b');
      expect(deleteRecipe).not.toHaveBeenCalled();
    });

    test('ohne Inhalt: wird ohne Rückfrage verworfen', async () => {
      deleteRecipe.mockResolvedValue();
      await loginWithQueue([tempRecipe('b', 'Leerer Import')]);
      await tapNotification('b');

      await cancelForm();
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
      expect(deleteRecipe).toHaveBeenCalledWith('b');
      expect(screen.queryByTestId('recipe-form-view')).not.toBeInTheDocument();
    });
  });

  /**
   * Speichern aus dem Formular: Ein geleertes Feld lässt das Formular weg
   * (portionen und kochdauer als undefined, sourceUrl ganz). Bei einem
   * bestehenden Rezept wird es gelöscht, wenn es vorher gesetzt war – beim
   * Bearbeiten und beim Bestätigen eines Imports. Neue Rezepte und Versionen
   * bekommen kein deleteField(). (sourceUrl hat im Formular derzeit kein
   * Eingabefeld; der Fall ist hier mit Formulardaten ohne sourceUrl nachgestellt.)
   */
  describe('Speichern: im Formular geleerte Felder werden gelöscht', () => {
    const GESETZT = { portionen: 4, kochdauer: 30, sourceUrl: 'https://example.com/rezept' };
    const istGeloescht = (wert) => Boolean(wert) && deleteField().isEqual(wert);
    const enthaeltLoeschung = (daten) => Object.values(daten).some(istGeloescht);
    const formularDaten = (felder) => ({
      title: 'Testrezept', image: '', images: [], portionUnitId: 'portion', kulinarik: [], schwierigkeit: 3,
      speisekategorie: [], ingredients: ['1 Ei'], steps: ['Rühren'], authorId: 'user-1', parentRecipeId: null,
      isPrivate: false, createdAt: '2026-01-01T00:00:00.000Z', versionCreatedFrom: null,
      portionen: undefined, kochdauer: undefined, ...felder,
    });
    const klicke = async (text) => fireEvent.click(await screen.findByText(text));
    const speichere = async (daten) => {
      await screen.findByTestId('recipe-form-view');
      const { onSave } = mockRecipeFormProps.mock.calls[mockRecipeFormProps.mock.calls.length - 1][0];
      await act(async () => { await onSave(daten); });
    };
    const oeffneRezept = async () => {
      await loginWithQueue([]);
      fireEvent.click(screen.getByText('open-recipe'));
      await screen.findByTestId('recipe-detail-view');
    };

    beforeEach(() => {
      updateRecipe.mockReset();
      updateRecipe.mockResolvedValue();
      addRecipe.mockReset();
      addRecipe.mockResolvedValue({ id: 'neu-1' });
      mockRecipeDetailProps.mockClear();
      mockOffenesRezept = { id: 'recipe-1', title: 'Testrezept', authorId: 'user-1', ...GESETZT };
    });
    afterEach(() => {
      mockOffenesRezept = { id: 'recipe-1', title: 'Recipe 1' };
    });

    test.each([
      ['portionen', { portionen: undefined }],
      ['kochdauer', { kochdauer: undefined }],
      ['sourceUrl', {}],
    ])('Bearbeiten: geleertes Feld %s wird gelöscht, die anderen bleiben', async (feld, geleert) => {
      await oeffneRezept();
      await klicke('edit-recipe');

      const daten = { id: 'recipe-1', ...GESETZT, ...geleert };
      if (feld === 'sourceUrl') delete daten.sourceUrl;
      await speichere(formularDaten(daten));

      expect(updateRecipe).toHaveBeenCalledTimes(1);
      const [id, update] = updateRecipe.mock.calls[0];
      expect(id).toBe('recipe-1');
      expect(istGeloescht(update[feld])).toBe(true);
      Object.keys(GESETZT).filter((f) => f !== feld).forEach((f) => expect(update[f]).toBe(GESETZT[f]));
      // Die Ansicht danach zeigt das Feld nicht mehr
      const angezeigt = mockRecipeDetailProps.mock.calls[mockRecipeDetailProps.mock.calls.length - 1][0].recipe;
      expect(angezeigt).not.toHaveProperty(feld);
    });

    test('Bearbeiten: unverändert und geändert ergeben kein deleteField()', async () => {
      await oeffneRezept();
      await klicke('edit-recipe');

      await speichere(formularDaten({ id: 'recipe-1', portionen: 4, kochdauer: 45, sourceUrl: 'https://example.com/anders' }));

      const [, update] = updateRecipe.mock.calls[0];
      expect(update).toMatchObject({ portionen: 4, kochdauer: 45, sourceUrl: 'https://example.com/anders' });
      expect(enthaeltLoeschung(update)).toBe(false);
    });

    test('Bearbeiten: ein vorher leeres Feld bleibt leer, ohne deleteField()', async () => {
      mockOffenesRezept = { id: 'recipe-1', title: 'Testrezept', authorId: 'user-1' };
      await oeffneRezept();
      await klicke('edit-recipe');

      await speichere(formularDaten({ id: 'recipe-1' }));

      expect(updateRecipe.mock.calls[0][0]).toBe('recipe-1');
      expect(enthaeltLoeschung(updateRecipe.mock.calls[0][1])).toBe(false);
    });

    test('Import bestätigen: geleerte Felder werden gelöscht, geänderte übernommen', async () => {
      await loginWithQueue([{ ...tempRecipe('b', 'Neues Rezept'), ...GESETZT }]);
      await tapNotification('b');

      await speichere(formularDaten({ id: 'b', portionen: 2, sourceUrl: GESETZT.sourceUrl }));

      const [id, update] = updateRecipe.mock.calls[0];
      expect(id).toBe('b');
      expect(update.portionen).toBe(2);
      expect(update.sourceUrl).toBe(GESETZT.sourceUrl);
      expect(istGeloescht(update.kochdauer)).toBe(true);
      expect(istGeloescht(update.isTemp)).toBe(true);
    });

    test('neues Rezept und neue Version: kein deleteField()', async () => {
      await oeffneRezept();
      await klicke('version-recipe');
      await speichere(formularDaten({ createdAt: '2026-02-01T00:00:00.000Z', versionCreatedFrom: 'Testrezept' }));

      expect(updateRecipe).not.toHaveBeenCalled();
      expect(addRecipe).toHaveBeenCalledTimes(1);
      expect(enthaeltLoeschung(addRecipe.mock.calls[0][0])).toBe(false);
      expect(addRecipe.mock.calls[0][0]).not.toHaveProperty('sourceUrl');

      await klicke('back-from-recipe');
      await klicke('add-recipe');
      await speichere(formularDaten({}));
      expect(addRecipe).toHaveBeenCalledTimes(2);
      expect(enthaeltLoeschung(addRecipe.mock.calls[1][0])).toBe(false);
    });
  });
});
