import React from 'react';
import { render, screen, fireEvent, act, cleanup, within, waitFor } from '@testing-library/react';
import App from './App';
import { stelleSeiteNach } from './test-utils';

let mockAuthStateCallback;
let mockAngemeldet = null; // wer beim Laden der Seite noch angemeldet ist
const mockRecipeListRender = jest.fn();
const mockRecipeFormProps = jest.fn();
const mockTagesmenuProps = jest.fn();
const mockRecipeDetailProps = jest.fn();
const mockMenuDetailProps = jest.fn();

jest.mock('./components/RecipeList', () => function MockRecipeList(props) {
  mockRecipeListRender(props);
  return (
    <div data-testid="recipe-list-view">
      Recipe List
      <button type="button" onClick={() => props.onAddRecipe?.()}>add-recipe</button>
      <button type="button" onClick={() => props.onSelectRecipe?.({ id: 'recipe-1', title: 'Recipe 1' })}>open-recipe</button>
    </div>
  );
});

jest.mock('./components/Startseite', () => function MockStartseite(props) {
  return (
    <div data-testid="startseite-view">
      Startseite
      <button type="button" onClick={() => props.onViewChange?.('groups')}>startseite-go-groups</button>
      <button type="button" onClick={() => props.onOpenSeasonalRecipes?.()}>startseite-go-seasonal</button>
      {props.onAddRecipe && <button type="button" onClick={() => props.onAddRecipe()}>startseite-add-recipe</button>}
      <button type="button" onClick={() => props.onCarouselsLoadedChange?.(true)}>startseite-geladen</button>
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
        <button type="button" onClick={() => props.onMenueOffen?.(true)}>menue-auf</button>
        <button type="button" onClick={() => props.onMenueOffen?.(false)}>menue-zu</button>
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
      {props.onAddMenu && <button type="button" onClick={() => props.onAddMenu()}>add-menu</button>}
      <button type="button" onClick={() => props.onSelectMenu?.({ id: 'menu-1', title: 'Menu 1' })}>open-menu</button>
    </div>
  );
});

jest.mock('./components/MenuDetail', () => function MockMenuDetail(props) {
  mockMenuDetailProps(props);
  return (
    <div data-testid="menu-detail-view">
      Menu Detail
      <button type="button" onClick={() => props.onBack?.()}>back-from-menu</button>
    </div>
  );
});

jest.mock('./components/MenuForm', () => function MockMenuForm() {
  return <div data-testid="menu-form-view">Menu Form</div>;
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
      <button type="button" onClick={() => props.onDeleteGroup?.('private-1')}>delete-group</button>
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

// Verhält sich beim Direktlink /wichteln wie die echte EventsPage: startet auf Wichteln
// und meldet die Anfrage als erledigt.
jest.mock('./components/EventsPage', () => {
  const React = require('react');
  return function MockEventsPage({ pendingWichtelSeite, onPendingWichtelSeiteHandled }) {
    const [startetInWichteln] = React.useState(Boolean(pendingWichtelSeite));
    React.useEffect(() => {
      if (pendingWichtelSeite) onPendingWichtelSeiteHandled?.();
    }, [pendingWichtelSeite, onPendingWichtelSeiteHandled]);
    return (
      <div
        data-testid="events-view"
        data-start-wichteln={String(startetInWichteln)}
        data-pending-wichtel={String(Boolean(pendingWichtelSeite))}
      >
        Events
      </div>
    );
  };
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
    callback(mockAngemeldet);
    return () => {};
  },
  canEditRecipes: (user) => user?.role === 'edit',
  canEditMenu: jest.fn(() => false),
  canDeleteMenu: jest.fn(() => false),
  getRolePermissions: jest.fn(() => Promise.resolve({})),
  ROLE_PERMISSIONS_DEFAULT: {},
  saveFcmToken: () => Promise.resolve(),
  merkeEinfuehrungGesehen: jest.fn(),
}));

const {
  getRolePermissions: mockGetRolePermissions, canEditMenu: mockCanEditMenu, merkeEinfuehrungGesehen: mockMerkeEinfuehrungGesehen,
} = jest.requireMock('./utils/userManagement');

// Die Einführung einer Seite selbst prüft components/einfuehrung/; hier zählt, wann die App welche ihrer Folgen zeigt
jest.mock('./components/einfuehrung/Einfuehrung', () => function MockEinfuehrung({ folge, menues, onEnde }) {
  return (
    <div data-testid="einfuehrung" data-folge={folge} data-menues={menues.length}>
      <button type="button" onClick={() => onEnde('fertig')}>einfuehrung-fertig</button>
    </div>
  );
});
// Weitere Folgen einer Seite stellt ein Test selbst ein (regeln.md R8); sonst hat jede Seite nur ihre eigene
let mockWeitereFolgen = {};
jest.mock('./components/einfuehrung/folgen', () => ({
  __esModule: true,
  default: (seite) => [seite, ...(mockWeitereFolgen[seite] || [])],
}));
const { subscribeToRecipes: mockSubscribeToRecipes } = jest.requireMock('./utils/recipeFirestore');
const { subscribeToGroups: mockSubscribeToGroups } = jest.requireMock('./utils/groupFirestore');
const { subscribeToMenus: mockSubscribeToMenus, updateMenuPortionCount: mockUpdateMenuPortionCount } = jest.requireMock('./utils/menuFirestore');
const { logRecipeCall: mockLogRecipeCall } = jest.requireMock('./utils/recipeCallsFirestore');

jest.mock('./utils/pushNotifications', () => ({
  requestNotificationPermission: () => Promise.resolve('default'),
  setupForegroundMessageListener: () => () => {},
  updateMessagingServiceWorker: () => Promise.resolve(),
  notifyPrivateListMembers: () => Promise.resolve(),
}));

jest.mock('./utils/userFavorites', () => ({
  setzeFavorit: jest.fn(),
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
  setzeMenueFavorit: jest.fn(),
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
  subscribeToTempRecipes: jest.fn(() => () => {}),
  addRecipe: jest.fn(),
  updateRecipe: jest.fn(),
  deleteRecipe: jest.fn(),
  enableRecipeSharing: () => Promise.resolve(),
}));

jest.mock('./utils/menuFirestore', () => ({
  subscribeToMenus: jest.fn(() => () => {}),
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

describe('App authentication view handling', () => {
  beforeEach(() => {
    mockAuthStateCallback = null;
    mockAngemeldet = null;
    mockGetRolePermissions.mockResolvedValue({});
    mockGetOnboardingTestmodeActive.mockResolvedValue(false);
    mockGetOnboardingTestmodeActive.mockClear();
    mockRecipeListRender.mockClear();
    mockRecipeFormProps.mockClear();
    mockTagesmenuProps.mockClear();
    mockSubscribeToRecipes.mockImplementation(() => () => {});
    mockSubscribeToGroups.mockImplementation(() => () => {});
    mockSubscribeToMenus.mockImplementation(() => () => {});
    localStorage.clear();
    sessionStorage.clear();
    window.history.pushState({}, '', '/');
    window.scrollTo = jest.fn();
    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      writable: true,
      value: 0,
    });
    window.matchMedia = jest.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    }));
  });

  test('resets to login view after authentication from the register screen', async () => {
    render(<App />);

    expect(await screen.findByTestId('login-view')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'switch-register' }));
    expect(await screen.findByTestId('register-view')).toBeInTheDocument();

    await act(async () => {
      mockAuthStateCallback({
        id: 'user-1',
        vorname: 'Test',
        nachname: 'User',
        email: 'test@example.com',
      });
    });

    expect(screen.getByTestId('recipe-list-view')).toBeInTheDocument();
    expect(screen.queryByTestId('register-view')).not.toBeInTheDocument();

    await act(async () => {
      mockAuthStateCallback(null);
    });

    expect(screen.getByTestId('login-view')).toBeInTheDocument();
    expect(screen.queryByTestId('register-view')).not.toBeInTheDocument();
  });

  test('loads startseite directly on login when startseite permission is active', async () => {
    render(<App />);
    expect(await screen.findByTestId('login-view')).toBeInTheDocument();

    mockGetRolePermissions.mockResolvedValue({ user: { startseite: true } });

    await act(async () => {
      mockAuthStateCallback({
        id: 'user-2',
        vorname: 'Start',
        nachname: 'Seite',
        email: 'start@example.com',
        role: 'user',
        startseite: true,
      });
    });

    expect(await screen.findByTestId('startseite-view')).toBeInTheDocument();
    expect(screen.queryByTestId('recipe-list-view')).not.toBeInTheDocument();
    expect(mockRecipeListRender).not.toHaveBeenCalled();
  });

  test('subscribes to recipes once per login, even when groups and role permissions change', async () => {
    let groupsCallback;
    mockSubscribeToGroups.mockImplementation((_userId, callback) => {
      groupsCallback = callback;
      return () => {};
    });
    mockGetRolePermissions.mockResolvedValue({ user: { startseite: true } });

    render(<App />);
    expect(await screen.findByTestId('login-view')).toBeInTheDocument();

    await act(async () => {
      mockAuthStateCallback({
        id: 'user-once',
        vorname: 'Ein',
        nachname: 'Mal',
        email: 'once@example.com',
        role: 'user',
      });
    });
    expect(await screen.findByTestId('startseite-view')).toBeInTheDocument();

    await act(async () => {
      groupsCallback([{ id: 'group-1', type: 'private', ownerId: 'user-once', memberIds: [] }]);
    });
    await act(async () => {
      groupsCallback([
        { id: 'group-1', type: 'private', ownerId: 'user-once', memberIds: [] },
        { id: 'group-2', type: 'private', ownerId: 'other', memberIds: ['user-once'] },
      ]);
    });

    expect(mockSubscribeToRecipes).toHaveBeenCalledTimes(1);
  });

  test('recipes navigation stays on recipe list even when startseite is enabled', async () => {
    render(<App />);
    expect(await screen.findByTestId('login-view')).toBeInTheDocument();

    mockGetRolePermissions.mockResolvedValue({ user: { startseite: true } });

    await act(async () => {
      mockAuthStateCallback({
        id: 'user-3',
        vorname: 'Menu',
        nachname: 'Test',
        email: 'menu@example.com',
        role: 'user',
        startseite: true,
      });
    });

    expect(await screen.findByTestId('startseite-view')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'go-recipes' }));

    expect(screen.getByTestId('recipe-list-view')).toBeInTheDocument();
    expect(screen.queryByTestId('startseite-view')).not.toBeInTheDocument();
  });

  test('bottom navigation renders all primary tabs and switches between top-level views', async () => {
    render(<App />);
    expect(await screen.findByTestId('login-view')).toBeInTheDocument();

    mockGetRolePermissions.mockResolvedValue({ user: { startseite: true } });

    await act(async () => {
      mockAuthStateCallback({
        id: 'user-nav-1',
        vorname: 'Bottom',
        nachname: 'Nav',
        email: 'bottom-nav@example.com',
        role: 'user',
        startseite: true,
      });
    });

    const nav = await screen.findByRole('navigation', { name: 'Hauptnavigation' });
    const navQueries = within(nav);

    expect(navQueries.getByRole('button', { name: 'Küche' })).toHaveAttribute('aria-current', 'page');
    fireEvent.click(navQueries.getByRole('button', { name: 'Kochbuch' }));
    expect(screen.getByTestId('recipe-list-view')).toBeInTheDocument();

    fireEvent.click(navQueries.getByRole('button', { name: 'Festtafel' }));
    expect(await screen.findByTestId('menu-list-view')).toBeInTheDocument();

    fireEvent.click(navQueries.getByRole('button', { name: 'Atelier' }));
    expect(await screen.findByTestId('tagesmenu-view')).toBeInTheDocument();

    fireEvent.click(navQueries.getByRole('button', { name: 'Chefkoch' }));
    expect(await screen.findByTestId('kueche-view')).toBeInTheDocument();
  });

  test('clicking the active bottom navigation tab scrolls back to the top', async () => {
    render(<App />);
    expect(await screen.findByTestId('login-view')).toBeInTheDocument();

    mockGetRolePermissions.mockResolvedValue({ user: { startseite: true } });

    await act(async () => {
      mockAuthStateCallback({
        id: 'user-nav-2',
        vorname: 'Scroll',
        nachname: 'Top',
        email: 'scroll-top@example.com',
        role: 'user',
        startseite: true,
      });
    });

    const nav = await screen.findByRole('navigation', { name: 'Hauptnavigation' });
    fireEvent.click(within(nav).getByRole('button', { name: 'Küche' }));

    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  });

  test('bottom navigation stays visible while scrolling in Kochbuch and remains visible in atelier mode', async () => {
    render(<App />);
    expect(await screen.findByTestId('login-view')).toBeInTheDocument();

    mockGetRolePermissions.mockResolvedValue({ user: { startseite: true } });

    await act(async () => {
      mockAuthStateCallback({
        id: 'user-nav-3',
        vorname: 'Auto',
        nachname: 'Hide',
        email: 'auto-hide@example.com',
        role: 'user',
        startseite: true,
      });
    });

    const nav = await screen.findByRole('navigation', { name: 'Hauptnavigation' });
    const navQueries = within(nav);

    fireEvent.click(navQueries.getByRole('button', { name: 'Kochbuch' }));
    expect(nav).toHaveAttribute('data-visible', 'true');

    // Kochbuch switches to the compact pill representation, so the full bar
    // crossfades out but stays mounted (and "visible" in the isVisible sense).
    expect(nav.className).toContain('bottom-navigation--crossfaded');

    await act(async () => {
      window.scrollY = 24;
      window.dispatchEvent(new Event('scroll'));
    });
    expect(nav).toHaveAttribute('data-visible', 'true');

    fireEvent.click(navQueries.getByRole('button', { name: 'Atelier' }));
    expect(await screen.findByTestId('tagesmenu-view')).toBeInTheDocument();
    // Kochatelier keeps the compact pill visible instead of hiding the bottom nav.
    expect(nav).toHaveAttribute('data-visible', 'true');
  });

  test('loads onboarding testmode only after login', async () => {
    render(<App />);
    expect(await screen.findByTestId('login-view')).toBeInTheDocument();
    expect(mockGetOnboardingTestmodeActive).not.toHaveBeenCalled();

    await act(async () => {
      mockAuthStateCallback({
        id: 'user-nav-onboarding-load',
        vorname: 'Atelier',
        nachname: 'Load',
        email: 'atelier-load@example.com',
        role: 'user',
        startseite: true,
      });
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(mockGetOnboardingTestmodeActive).toHaveBeenCalledTimes(1);
    });
  });

  test('der Reiter „Atelier“ öffnet das Kochatelier sofort, auch im Onboarding-Testmodus: Eine Einführung davor gibt es nicht mehr', async () => {
    mockGetRolePermissions.mockResolvedValue({ user: { startseite: true, onboardingTestmode: true } });
    mockGetOnboardingTestmodeActive.mockResolvedValue(true);

    render(<App />);
    expect(await screen.findByTestId('login-view')).toBeInTheDocument();

    await act(async () => {
      mockAuthStateCallback({
        id: 'user-nav-onboarding-enabled',
        vorname: 'Atelier',
        nachname: 'On',
        email: 'atelier-on@example.com',
        role: 'user',
        startseite: true,
      });
      await Promise.resolve();
    });
    await waitFor(() => expect(mockGetOnboardingTestmodeActive).toHaveBeenCalled());
    await act(async () => {});

    const nav = await screen.findByRole('navigation', { name: 'Hauptnavigation' });
    fireEvent.click(within(nav).getByRole('button', { name: 'Atelier' }));

    expect(await screen.findByTestId('tagesmenu-view')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(nav).toHaveAttribute('data-visible', 'true');
  });

  test('das Atelier merkt sich die gewählten Speisekategorien, aber nur solche, die es in den interaktiven Listen gibt', async () => {
    mockGetRolePermissions.mockResolvedValue({ user: { startseite: true } });
    mockSubscribeToGroups.mockImplementation((_userId, callback) => {
      callback([
        {
          id: 'interactive-1',
          type: 'private',
          listKind: 'interactive',
          ownerId: 'user-nav-categories',
          recipeIds: [],
        },
      ]);
      return () => {};
    });
    mockSubscribeToRecipes.mockImplementation((callback) => {
      callback([
        { id: 'recipe-1', title: 'Tiramisu', groupId: 'interactive-1', speisekategorie: ['Dessert'] },
        { id: 'recipe-2', title: 'Suppe', groupId: 'interactive-1', speisekategorie: ['Suppen'] },
      ]);
      return () => {};
    });

    render(<App />);
    expect(await screen.findByTestId('login-view')).toBeInTheDocument();

    await act(async () => {
      mockAuthStateCallback({
        id: 'user-nav-categories',
        vorname: 'Atelier',
        nachname: 'Kategorie',
        email: 'atelier-categories@example.com',
        role: 'user',
        startseite: true,
      });
      await Promise.resolve();
    });

    const nav = await screen.findByRole('navigation', { name: 'Hauptnavigation' });
    fireEvent.click(within(nav).getByRole('button', { name: 'Atelier' }));

    expect(await screen.findByTestId('tagesmenu-view')).toBeInTheDocument();
    expect(mockTagesmenuProps.mock.lastCall[0].selectedCategories).toEqual([]);

    // Gewählt wird im Filter des Ateliers (TagesmenuFilterOverlay.js); „Frühstück“ trägt hier kein Rezept
    act(() => mockTagesmenuProps.mock.lastCall[0].onSelectedCategoriesChange(['Dessert', 'Frühstück']));
    expect(mockTagesmenuProps.mock.lastCall[0].selectedCategories).toEqual(['Dessert']);
  });

  test('bottom spacing custom property stays at the nav height while scrolling', async () => {
    render(<App />);
    expect(await screen.findByTestId('login-view')).toBeInTheDocument();

    mockGetRolePermissions.mockResolvedValue({ user: { startseite: true } });

    await act(async () => {
      mockAuthStateCallback({
        id: 'user-nav-spacing',
        vorname: 'Bottom',
        nachname: 'Spacing',
        email: 'bottom-spacing@example.com',
        role: 'user',
        startseite: true,
      });
    });

    const nav = await screen.findByRole('navigation', { name: 'Hauptnavigation' });
    const app = nav.closest('.App');
    expect(app).toBeTruthy();
    expect(app.style.getPropertyValue('--bottom-nav-offset')).toBe('var(--bottom-nav-height)');
    expect(app.style.getPropertyValue('--bottom-spacing')).toBe('calc(var(--bottom-nav-height) + 16px)');

    fireEvent.click(within(nav).getByRole('button', { name: 'Kochbuch' }));

    await act(async () => {
      window.scrollY = 24;
      window.dispatchEvent(new Event('scroll'));
    });

    // Die Navigation blendet sich nicht mehr beim Scrollen aus (nur ansichtsabhängig).
    expect(nav).toHaveAttribute('data-visible', 'true');
    expect(app.style.getPropertyValue('--bottom-nav-offset')).toBe('var(--bottom-nav-height)');
    expect(app.style.getPropertyValue('--bottom-spacing')).toBe('calc(var(--bottom-nav-height) + 16px)');

    fireEvent.click(within(nav).getByRole('button', { name: 'Atelier' }));

    expect(await screen.findByTestId('tagesmenu-view')).toBeInTheDocument();
    // Kochatelier keeps the compact pill visible instead of hiding the bottom nav.
    expect(nav).toHaveAttribute('data-visible', 'true');
    expect(app.style.getPropertyValue('--bottom-nav-offset')).toBe('var(--bottom-nav-height)');
    expect(app.style.getPropertyValue('--bottom-spacing')).toBe('calc(var(--bottom-nav-height) + 16px)');
  });

  test('seasonal startseite navigation opens the seasonal recipe overview', async () => {
    render(<App />);
    expect(await screen.findByTestId('login-view')).toBeInTheDocument();

    mockGetRolePermissions.mockResolvedValue({ user: { startseite: true } });

    await act(async () => {
      mockAuthStateCallback({
        id: 'user-3a',
        vorname: 'Saisonal',
        nachname: 'Start',
        email: 'seasonal@example.com',
        role: 'user',
        startseite: true,
      });
    });

    expect(await screen.findByTestId('startseite-view')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'startseite-go-seasonal' }));

    expect(screen.getByTestId('recipe-list-view')).toBeInTheDocument();
    expect(screen.queryByTestId('startseite-view')).not.toBeInTheDocument();
    expect(mockRecipeListRender.mock.lastCall[0].activePrivateListName).toBe('Saisonale Rezepte');
  });

  test('closing groups returns to startseite when groups were opened from startseite', async () => {
    render(<App />);
    expect(await screen.findByTestId('login-view')).toBeInTheDocument();

    mockGetRolePermissions.mockResolvedValue({ user: { startseite: true } });

    await act(async () => {
      mockAuthStateCallback({
        id: 'user-4',
        vorname: 'Start',
        nachname: 'Back',
        email: 'start-back@example.com',
        role: 'user',
        startseite: true,
      });
    });

    expect(await screen.findByTestId('startseite-view')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'startseite-go-groups' }));
    expect(await screen.findByTestId('group-list-view')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'close-groups' }));
    expect(await screen.findByTestId('startseite-view')).toBeInTheDocument();
  });

  test('closing groups still returns to kueche when groups were not opened from startseite', async () => {
    render(<App />);
    expect(await screen.findByTestId('login-view')).toBeInTheDocument();

    mockGetRolePermissions.mockResolvedValue({ user: { startseite: true } });

    await act(async () => {
      mockAuthStateCallback({
        id: 'user-5',
        vorname: 'Kitchen',
        nachname: 'Back',
        email: 'kitchen-back@example.com',
        role: 'user',
        startseite: true,
      });
    });

    expect(await screen.findByTestId('startseite-view')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'go-recipes' }));
    fireEvent.click(screen.getByRole('button', { name: 'go-groups' }));
    expect(await screen.findByTestId('group-list-view')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'close-groups' }));

    expect(await screen.findByTestId('kueche-view')).toBeInTheDocument();
    expect(screen.queryByTestId('startseite-view')).not.toBeInTheDocument();
  });

  test('closing groups after opening a private list still returns to startseite when opened from startseite', async () => {
    render(<App />);
    expect(await screen.findByTestId('login-view')).toBeInTheDocument();

    mockGetRolePermissions.mockResolvedValue({ user: { startseite: true } });

    await act(async () => {
      mockAuthStateCallback({
        id: 'user-6',
        vorname: 'Private',
        nachname: 'List',
        email: 'private-list@example.com',
        role: 'user',
        startseite: true,
      });
    });

    expect(await screen.findByTestId('startseite-view')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'startseite-go-groups' }));
    expect(await screen.findByTestId('group-list-view')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'open-group' }));
    expect(await screen.findByTestId('group-detail-view')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'back-to-groups' }));
    expect(await screen.findByTestId('group-list-view')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'close-groups' }));
    expect(await screen.findByTestId('startseite-view')).toBeInTheDocument();
  });

  test('updates selected private list data immediately after editing group properties', async () => {
    // Das Abo bringt die Änderung erst später: Bis dahin zeigt die App, was gerade gespeichert wurde
    mockSubscribeToGroups.mockImplementation((_userId, callback) => {
      callback([{ id: 'private-1', type: 'private', name: 'Private Liste alt', description: 'Alte Beschreibung', listKind: 'classic' }]);
      return () => {};
    });
    render(<App />);
    expect(await screen.findByTestId('login-view')).toBeInTheDocument();

    mockGetRolePermissions.mockResolvedValue({ user: { startseite: true } });

    await act(async () => {
      mockAuthStateCallback({
        id: 'user-7',
        vorname: 'Edit',
        nachname: 'List',
        email: 'edit-list@example.com',
        role: 'user',
        startseite: true,
      });
    });

    fireEvent.click(screen.getByRole('button', { name: 'startseite-go-groups' }));
    fireEvent.click(screen.getByRole('button', { name: 'open-group' }));

    expect(screen.getByTestId('group-detail-description')).toHaveTextContent('Alte Beschreibung');

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'edit-group-properties' }));
    });

    expect(screen.getByTestId('group-detail-name')).toHaveTextContent('Private Liste neu');
    expect(screen.getByTestId('group-detail-description')).toHaveTextContent('Neue Beschreibung sofort sichtbar');
  });

  test('persists webimport deeplink through login and resumes import after authentication', async () => {
    const deeplinkUrl = 'https://www.chefkoch.de/rezepte/123';
    window.history.pushState(
      {},
      '',
      `/?webimport=${encodeURIComponent(deeplinkUrl)}&webimportAuthor=user-42`
    );

    render(<App />);

    expect(await screen.findByTestId('login-view')).toBeInTheDocument();
    expect(screen.getByText('Bitte melde dich an, um das Rezept zu importieren.')).toBeInTheDocument();
    expect(sessionStorage.getItem('pendingWebimportUrl')).toBe(deeplinkUrl);
    expect(window.location.search).toBe('');

    mockGetRolePermissions.mockResolvedValue({ user: { webimport: true } });

    await act(async () => {
      mockAuthStateCallback({
        id: 'user-8',
        vorname: 'Import',
        nachname: 'User',
        email: 'import@example.com',
        role: 'user',
      });
    });

    const recipeForm = await screen.findByTestId('recipe-form-view');
    expect(recipeForm).toHaveAttribute('data-initial-url', deeplinkUrl);
    expect(recipeForm).toHaveAttribute('data-initial-author', 'user-42');
    expect(sessionStorage.getItem('pendingWebimportUrl')).toBeNull();
    expect(sessionStorage.getItem('pendingWebimportAuthor')).toBeNull();
  });

  test('restores pending webimport deeplink from sessionStorage when URL params are no longer present', async () => {
    const deeplinkUrl = 'https://example.com/rezept';
    sessionStorage.setItem('pendingWebimportUrl', deeplinkUrl);
    sessionStorage.setItem('pendingWebimportAuthor', 'user-99');

    render(<App />);

    expect(await screen.findByTestId('login-view')).toBeInTheDocument();
    expect(screen.getByText('Bitte melde dich an, um das Rezept zu importieren.')).toBeInTheDocument();

    mockGetRolePermissions.mockResolvedValue({ user: { webimport: true } });

    await act(async () => {
      mockAuthStateCallback({
        id: 'user-9',
        vorname: 'Session',
        nachname: 'Restore',
        email: 'session@example.com',
        role: 'user',
      });
    });

    const recipeForm = await screen.findByTestId('recipe-form-view');
    expect(recipeForm).toHaveAttribute('data-initial-url', deeplinkUrl);
    expect(recipeForm).toHaveAttribute('data-initial-author', 'user-99');
    expect(sessionStorage.getItem('pendingWebimportUrl')).toBeNull();
    expect(sessionStorage.getItem('pendingWebimportAuthor')).toBeNull();
  });

  test('Direktlink /wichteln: Anmeldung, danach direkt Events > Wichteln, Adresse zurück auf /', async () => {
    const organisator = {
      id: 'user-10',
      vorname: 'Wichtel',
      nachname: 'Orga',
      email: 'orga@example.com',
      role: 'edit',
    };
    window.history.pushState({}, '', '/wichteln');

    render(<App />);

    expect(await screen.findByTestId('login-view')).toBeInTheDocument();
    expect(screen.queryByText(/Bitte melde dich an/)).toBeNull();
    // Bis zur Anmeldung bleibt der Pfad stehen (übersteht so ein Neuladen der Anmeldeseite).
    expect(window.location.pathname).toBe('/wichteln');

    await act(async () => {
      mockAuthStateCallback(organisator);
    });

    const events = await screen.findByTestId('events-view');
    expect(events).toHaveAttribute('data-start-wichteln', 'true');
    await waitFor(() => expect(events).toHaveAttribute('data-pending-wichtel', 'false'));
    expect(window.location.pathname).toBe('/');

    // Nur einmal: Nach Ab- und erneuter Anmeldung geht es normal weiter.
    await act(async () => {
      mockAuthStateCallback(null);
    });
    expect(screen.getByTestId('login-view')).toBeInTheDocument();

    await act(async () => {
      mockAuthStateCallback(organisator);
    });
    expect(await screen.findByTestId('recipe-list-view')).toBeInTheDocument();
    expect(screen.queryByTestId('events-view')).toBeNull();
  });

  test('clicking the Startseite Küche FAB opens appCalls and passes the restricted tab state through', async () => {
    render(<App />);
    expect(await screen.findByTestId('login-view')).toBeInTheDocument();

    mockGetRolePermissions.mockResolvedValue({ user: { appCalls: true, startseite: true } });

    await act(async () => {
      mockAuthStateCallback({
        id: 'user-10',
        vorname: 'Kueche',
        nachname: 'Fab',
        email: 'kueche-fab@example.com',
        role: 'user',
        appCalls: true,
        kuecheFab: true,
      });
    });

    expect(await screen.findByTestId('startseite-view')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'startseite-open-restricted-appcalls' }));

    const appCallsView = await screen.findByTestId('app-calls-view');
    expect(appCallsView).toHaveAttribute('data-active-tab', 'kulinariktypen');
    expect(appCallsView).toHaveAttribute('data-visible-tabs', '["kulinariktypen"]');
  });

  test('leaving restricted appCalls clears the restricted tab state before a normal reopen', async () => {
    render(<App />);
    expect(await screen.findByTestId('login-view')).toBeInTheDocument();

    mockGetRolePermissions.mockResolvedValue({ user: { appCalls: true, startseite: true } });

    await act(async () => {
      mockAuthStateCallback({
        id: 'user-11',
        vorname: 'Reset',
        nachname: 'Tabs',
        email: 'reset-tabs@example.com',
        role: 'user',
        appCalls: true,
        kuecheFab: true,
      });
    });

    expect(await screen.findByTestId('startseite-view')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'startseite-open-restricted-appcalls' }));

    expect(await screen.findByTestId('app-calls-view')).toHaveAttribute('data-visible-tabs', '["kulinariktypen"]');

    fireEvent.click(screen.getByRole('button', { name: 'appcalls-back' }));
    expect(await screen.findByTestId('kueche-view')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'go-appcalls' }));

    const appCallsView = await screen.findByTestId('app-calls-view');
    expect(appCallsView).toHaveAttribute('data-active-tab', 'app');
    expect(appCallsView).toHaveAttribute('data-visible-tabs', 'null');
  });

  test('bottom navigation is hidden when the recipe form is open', async () => {
    render(<App />);
    expect(await screen.findByTestId('login-view')).toBeInTheDocument();

    mockGetRolePermissions.mockResolvedValue({ user: { startseite: true } });

    await act(async () => {
      mockAuthStateCallback({
        id: 'user-form-recipe',
        vorname: 'Form',
        nachname: 'Recipe',
        email: 'form-recipe@example.com',
        role: 'user',
        startseite: true,
      });
    });

    expect(await screen.findByRole('navigation', { name: 'Hauptnavigation' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'go-recipes' }));
    fireEvent.click(screen.getByRole('button', { name: 'add-recipe' }));

    expect(await screen.findByTestId('recipe-form-view')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Hauptnavigation' })).not.toBeInTheDocument();
  });

  test('bottom navigation is hidden when the recipe detail view is open', async () => {
    render(<App />);
    expect(await screen.findByTestId('login-view')).toBeInTheDocument();

    mockGetRolePermissions.mockResolvedValue({ user: { startseite: true } });

    await act(async () => {
      mockAuthStateCallback({
        id: 'user-detail-recipe',
        vorname: 'Detail',
        nachname: 'Recipe',
        email: 'detail-recipe@example.com',
        role: 'user',
        startseite: true,
      });
    });

    expect(await screen.findByRole('navigation', { name: 'Hauptnavigation' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'go-recipes' }));
    fireEvent.click(screen.getByRole('button', { name: 'open-recipe' }));

    expect(await screen.findByTestId('recipe-detail-view')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Hauptnavigation' })).not.toBeInTheDocument();
  });

  test('stolpert die Rezeptansicht, bleiben Kopfzeile und Menü, und es geht zurück ins Kochbuch (Tech-Check P74)', async () => {
    erwarteMeldung('kaputtes Rezept');
    mockGetRolePermissions.mockResolvedValue({ user: { startseite: true } });
    render(<App />);
    expect(await screen.findByTestId('login-view')).toBeInTheDocument();
    await act(async () => {
      mockAuthStateCallback({ id: 'user-1', vorname: 'Test', email: 'test@example.com', role: 'user', startseite: true });
    });
    fireEvent.click(await screen.findByRole('button', { name: 'go-recipes' }));

    mockRecipeDetailProps.mockImplementation(() => { throw new Error('kaputtes Rezept'); });
    fireEvent.click(await screen.findByRole('button', { name: 'open-recipe' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Hier ist etwas schiefgegangen');
    expect(screen.getByRole('button', { name: 'go-recipes' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Kochbuch öffnen' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByTestId('recipe-list-view')).toBeVisible();
    expect(screen.getByRole('navigation', { name: 'Hauptnavigation' })).toBeInTheDocument();
    await act(async () => {}); // die Symbole der Leiste
  });

  test('bottom navigation is hidden when the menu form is open', async () => {
    render(<App />);
    expect(await screen.findByTestId('login-view')).toBeInTheDocument();

    mockGetRolePermissions.mockResolvedValue({ edit: { startseite: true } });

    await act(async () => {
      mockAuthStateCallback({
        id: 'user-form-menu',
        vorname: 'Form',
        nachname: 'Menu',
        email: 'form-menu@example.com',
        role: 'edit',
        startseite: true,
      });
    });

    const nav = await screen.findByRole('navigation', { name: 'Hauptnavigation' });
    fireEvent.click(within(nav).getByRole('button', { name: 'Festtafel' }));
    fireEvent.click(await screen.findByRole('button', { name: 'add-menu' }));

    expect(await screen.findByTestId('menu-form-view')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Hauptnavigation' })).not.toBeInTheDocument();
  });

  // Rezepte, Menüs und Listen darf erst die Rolle „Bearbeiten“ schreiben (firestore.rules), Tech-Check P55
  test.each([['read', false], ['edit', true]])('Rolle %s: Knöpfe zum Anlegen auf Startseite und Festtafel sichtbar: %s', async (role, sichtbar) => {
    render(<App />);
    expect(await screen.findByTestId('login-view')).toBeInTheDocument();
    mockGetRolePermissions.mockResolvedValue({ [role]: { startseite: true } });
    await act(async () => {
      mockAuthStateCallback({ id: 'user-1', vorname: 'Rolle', nachname: 'Test', email: 'rolle@example.com', role, startseite: true });
    });

    const nav = await screen.findByRole('navigation', { name: 'Hauptnavigation' });
    expect(await screen.findByTestId('startseite-view')).toBeInTheDocument();
    expect(Boolean(screen.queryByRole('button', { name: 'startseite-add-recipe' }))).toBe(sichtbar);
    fireEvent.click(within(nav).getByRole('button', { name: 'Festtafel' }));
    expect(await screen.findByTestId('menu-list-view')).toBeInTheDocument();
    expect(Boolean(screen.queryByRole('button', { name: 'add-menu' }))).toBe(sichtbar);
  });

  test('bottom navigation is hidden when the menu detail view is open', async () => {
    render(<App />);
    expect(await screen.findByTestId('login-view')).toBeInTheDocument();

    mockGetRolePermissions.mockResolvedValue({ user: { startseite: true } });

    await act(async () => {
      mockAuthStateCallback({
        id: 'user-detail-menu',
        vorname: 'Detail',
        nachname: 'Menu',
        email: 'detail-menu@example.com',
        role: 'user',
        startseite: true,
      });
    });

    const nav = await screen.findByRole('navigation', { name: 'Hauptnavigation' });
    fireEvent.click(within(nav).getByRole('button', { name: 'Festtafel' }));
    fireEvent.click(await screen.findByRole('button', { name: 'open-menu' }));

    expect(await screen.findByTestId('menu-detail-view')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Hauptnavigation' })).not.toBeInTheDocument();
  });

  test('bottom navigation is hidden when chef personal data is open', async () => {
    render(<App />);
    expect(await screen.findByTestId('login-view')).toBeInTheDocument();

    mockGetRolePermissions.mockResolvedValue({ user: { startseite: true } });

    await act(async () => {
      mockAuthStateCallback({
        id: 'user-personal-data',
        vorname: 'Chef',
        nachname: 'Data',
        email: 'personal-data@example.com',
        role: 'user',
        startseite: true,
      });
    });

    expect(await screen.findByRole('navigation', { name: 'Hauptnavigation' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'go-kueche' }));
    expect(await screen.findByTestId('kueche-view')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'open-personal-data' }));
    expect(screen.queryByRole('navigation', { name: 'Hauptnavigation' })).not.toBeInTheDocument();

    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'close-personal-data' })); });
    expect(screen.getByRole('navigation', { name: 'Hauptnavigation' })).toBeInTheDocument();
  });

  test('bottom navigation is hidden when the private list settings tab is open', async () => {
    render(<App />);
    expect(await screen.findByTestId('login-view')).toBeInTheDocument();

    mockGetRolePermissions.mockResolvedValue({ user: { startseite: true } });

    await act(async () => {
      mockAuthStateCallback({
        id: 'user-nav-settings',
        vorname: 'Nav',
        nachname: 'Settings',
        email: 'nav-settings@example.com',
        role: 'user',
        startseite: true,
      });
    });

    await screen.findByRole('navigation', { name: 'Hauptnavigation' });

    fireEvent.click(screen.getByRole('button', { name: 'go-groups' }));
    expect(await screen.findByTestId('group-list-view')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'open-group' }));
    expect(await screen.findByTestId('group-detail-view')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Hauptnavigation' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'open-settings-tab' }));
    expect(screen.queryByRole('navigation', { name: 'Hauptnavigation' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'close-settings-tab' }));
    expect(screen.getByRole('navigation', { name: 'Hauptnavigation' })).toBeInTheDocument();

    // Gelöscht wird im selben Reiter: Danach steht die Übersicht der Listen wieder mit der Leiste da
    fireEvent.click(screen.getByRole('button', { name: 'open-settings-tab' }));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'delete-group' })); });
    expect(await screen.findByTestId('group-list-view')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Hauptnavigation' })).toBeInTheDocument();
  });

  describe('Womit die App beginnt, wenn jemand die Startseite hat', () => {
    const ben = { id: 'user-start', vorname: 'Ben', role: 'user' };
    const lade = async ({ art, angemeldet, zuletzt }) => {
      performance.getEntriesByType = () => [{ type: art }];
      mockAngemeldet = angemeldet ? ben : null;
      localStorage.clear();
      if (zuletzt) localStorage.setItem('lastSessionSnapshot', JSON.stringify({ recipeId: null, scrollY: 0, ts: Date.now(), ...zuletzt }));
      mockGetRolePermissions.mockResolvedValue({ user: { startseite: true } });
      render(<App />);
      if (!angemeldet) {
        expect(await screen.findByTestId('login-view')).toBeInTheDocument();
        await act(async () => mockAuthStateCallback(ben));
      }
      await act(async () => {});
      return screen.getByTestId('header').dataset.currentView;
    };
    afterEach(() => { delete performance.getEntriesByType; });

    test('auf der Startseite, wenn jemand die App öffnet', async () => {
      expect(await lade({ art: 'navigate', angemeldet: true })).toBe('startseite');
    });

    test('nach einem Neustart, den niemand wollte, dort, wo man war, sonst im Kochbuch', async () => {
      expect(await lade({ art: 'reload', angemeldet: true, zuletzt: { view: 'menus' } })).toBe('menus');
      cleanup();
      expect(await lade({ art: 'back_forward', angemeldet: true })).toBe('recipes');
    });

    test('nach dem Abmelden (es lädt die Seite neu) beginnt die nächste Anmeldung auf der Startseite', async () => {
      expect(await lade({ art: 'reload', angemeldet: false })).toBe('startseite');
    });

    describe('und wo die Seite steht (Tech-Check P77)', () => {
      const seite = stelleSeiteNach();
      const klicke = (name) => fireEvent.click(screen.getByRole('button', { name }));

      beforeEach(() => mockSubscribeToRecipes.mockImplementation((melde) => {
        melde([{ id: 'recipe-1', title: 'Recipe 1' }]);
        return () => {};
      }));

      test('nach dem Neustart in einem Rezept dort, wo man zuletzt las, und im Kochbuch dahinter oben', async () => {
        await lade({ art: 'reload', angemeldet: true, zuletzt: { view: 'recipes', recipeId: 'recipe-1', scrollY: 500 } });
        expect(await screen.findByTestId('recipe-detail-view')).toBeInTheDocument();
        expect(window.scrollY).toBe(500);
        klicke('back-from-recipe');
        expect(window.scrollY).toBe(0);
        await act(async () => {}); // die Symbole der Leiste
      });

      test('ein Rezept beginnt oben, zurück geht es an die alte Stelle, ein anderer Bereich beginnt immer oben', async () => {
        await lade({ art: 'back_forward', angemeldet: true });
        seite.scrolle(2500);
        klicke('open-recipe');
        expect(await screen.findByTestId('recipe-detail-view')).toBeInTheDocument();
        expect(window.scrollY).toBe(0);
        seite.scrolle(300);
        klicke('back-from-recipe');
        expect(window.scrollY).toBe(2500);

        klicke('go-groups');
        await act(async () => {});
        expect(window.scrollY).toBe(0);
        seite.scrolle(900);
        klicke('go-recipes');
        expect(window.scrollY).toBe(0);
        seite.scrolle(900);
        klicke('go-recipes'); // noch einmal derselbe Bereich
        expect(window.scrollY).toBe(0);
      });
    });
  });

  describe('Einführungen der Seiten (Onboarding in der App)', () => {
    const anna = { id: 'user-einfuehrung', vorname: 'Anna', role: 'user' };
    const breite = window.innerWidth;
    const starte = async ({ testmodus = true, berechtigt = true, handy = true, startseite = false, profil = {} } = {}) => {
      mockGetOnboardingTestmodeActive.mockResolvedValue(testmodus);
      mockGetRolePermissions.mockResolvedValue({ user: { onboardingTestmode: berechtigt, startseite } });
      mockMerkeEinfuehrungGesehen.mockResolvedValue();
      mockSubscribeToRecipes.mockImplementation((melde) => {
        melde([{ id: 'recipe-1', title: 'Recipe 1' }]);
        return () => {};
      });
      // Die Listen sind da: Die Startseite gilt erst dann als geladen
      mockSubscribeToGroups.mockImplementation((_userId, melde) => {
        melde([]);
        return () => {};
      });
      window.innerWidth = handy ? 390 : 1280;
      window.matchMedia = jest.fn().mockImplementation((query) => ({
        matches: handy && query === '(pointer: coarse)', media: query, addEventListener: jest.fn(), removeEventListener: jest.fn(),
      }));
      mockAngemeldet = { ...anna, ...profil };
      render(<App />);
      await screen.findByTestId(startseite ? 'startseite-view' : 'recipe-list-view');
      // Der Testmodus ist geladen und angekommen
      await waitFor(() => expect(mockGetOnboardingTestmodeActive).toHaveBeenCalled());
      await act(async () => {});
    };
    afterEach(() => {
      window.innerWidth = breite;
      mockWeitereFolgen = {};
    });

    test('erscheint beim ersten Öffnen des Kochbuchs; beendet, gilt sie als gesehen und ist weg', async () => {
      await starte();
      expect(await screen.findByTestId('einfuehrung')).toHaveAttribute('data-folge', 'kochbuch');

      fireEvent.click(screen.getByRole('button', { name: 'einfuehrung-fertig' }));
      expect(screen.queryByTestId('einfuehrung')).not.toBeInTheDocument();
      expect(mockMerkeEinfuehrungGesehen).toHaveBeenCalledWith('user-einfuehrung', ['kochbuch']);
    });

    test.each([
      ['der Onboarding-Testmodus ist aus (Einstellungen › Allgemein)', { testmodus: false }],
      ['der Rolle fehlt die Berechtigung „Onboarding-Testmodus“', { berechtigt: false }],
      ['am Rechner', { handy: false }],
      ['das Mitglied hat sie schon gesehen', { profil: { einfuehrungenGesehen: ['kochbuch'] } }],
    ])('erscheint nicht: %s', async (_warum, lage) => {
      // Der Baustein ist da schon geladen: Fehlt er hier, dann nicht, weil er noch unterwegs wäre
      await starte();
      expect(await screen.findByTestId('einfuehrung')).toBeInTheDocument();
      cleanup();

      await starte(lage);
      expect(screen.queryByTestId('einfuehrung')).not.toBeInTheDocument();
    });

    test('kam zu einer Seite eine Funktion dazu, hat sie eine weitere Folge: Wer neu ist, bekommt beide nacheinander, wer die Seite kennt, nur die neue', async () => {
      mockWeitereFolgen = { kochbuch: ['kochbuch-neu'] };
      await starte();
      expect(await screen.findByTestId('einfuehrung')).toHaveAttribute('data-folge', 'kochbuch');

      fireEvent.click(screen.getByRole('button', { name: 'einfuehrung-fertig' }));
      expect(mockMerkeEinfuehrungGesehen).toHaveBeenLastCalledWith('user-einfuehrung', ['kochbuch']);
      expect(screen.getByTestId('einfuehrung')).toHaveAttribute('data-folge', 'kochbuch-neu');

      fireEvent.click(screen.getByRole('button', { name: 'einfuehrung-fertig' }));
      expect(mockMerkeEinfuehrungGesehen).toHaveBeenLastCalledWith('user-einfuehrung', ['kochbuch-neu']);
      expect(screen.queryByTestId('einfuehrung')).not.toBeInTheDocument();
      cleanup();

      await starte({ profil: { einfuehrungenGesehen: ['kochbuch'] } });
      expect(await screen.findByTestId('einfuehrung')).toHaveAttribute('data-folge', 'kochbuch-neu');
      fireEvent.click(screen.getByRole('button', { name: 'einfuehrung-fertig' }));
      expect(screen.queryByTestId('einfuehrung')).not.toBeInTheDocument();
    });

    test('das Menü oben rechts hat seine eigene: Solange es offen ist, ist sie dran und nicht die der Seite darunter', async () => {
      await starte();
      expect(await screen.findByTestId('einfuehrung')).toHaveAttribute('data-folge', 'kochbuch');

      fireEvent.click(screen.getByRole('button', { name: 'menue-auf' }));
      expect(screen.getByTestId('einfuehrung')).toHaveAttribute('data-folge', 'menue');
      fireEvent.click(screen.getByRole('button', { name: 'einfuehrung-fertig' }));
      expect(mockMerkeEinfuehrungGesehen).toHaveBeenLastCalledWith('user-einfuehrung', ['menue']);
      // Unter dem offenen Menü steht die Seite nicht frei da: Ihre Einführung wartet, bis es zu ist
      expect(screen.queryByTestId('einfuehrung')).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'menue-zu' }));
      expect(screen.getByTestId('einfuehrung')).toHaveAttribute('data-folge', 'kochbuch');
    });

    test('jede Seite hat ihre eigene: auf der Startseite die der Küche, sobald die Seite geladen ist, im Kochbuch danach dessen', async () => {
      await starte({ startseite: true });
      expect(screen.queryByTestId('einfuehrung')).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'startseite-geladen' }));
      expect(await screen.findByTestId('einfuehrung')).toHaveAttribute('data-folge', 'kueche');
      fireEvent.click(screen.getByRole('button', { name: 'einfuehrung-fertig' }));
      expect(screen.queryByTestId('einfuehrung')).not.toBeInTheDocument();
      expect(mockMerkeEinfuehrungGesehen).toHaveBeenCalledWith('user-einfuehrung', ['kueche']);
      mockMerkeEinfuehrungGesehen.mockClear();

      fireEvent.click(screen.getByRole('button', { name: 'go-recipes' }));
      expect(await screen.findByTestId('einfuehrung')).toHaveAttribute('data-folge', 'kochbuch');
      // In einem Rezept ist das Kochbuch nicht zu sehen: Seine Einführung wartet, als gesehen gilt sie nicht. Dran ist die des Rezepts
      fireEvent.click(screen.getByRole('button', { name: 'open-recipe' }));
      expect(await screen.findByTestId('recipe-detail-view')).toBeInTheDocument();
      expect(screen.getByTestId('einfuehrung')).toHaveAttribute('data-folge', 'rezeptansicht');
      expect(mockMerkeEinfuehrungGesehen).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole('button', { name: 'back-from-recipe' }));
      expect(await screen.findByTestId('einfuehrung')).toHaveAttribute('data-folge', 'kochbuch');
    });

    test('die Rezeptansicht hat mehrere Folgen, je geöffnetem Rezept läuft eine; der Kochmodus hat seine eigene', async () => {
      mockWeitereFolgen = { rezeptansicht: ['rezeptansicht-danach'] };
      const rezept = () => mockRecipeDetailProps.mock.lastCall[0];
      const kochmodus = (an) => act(() => rezept().onHeaderVisibilityChange(!an));
      await starte({ profil: { einfuehrungenGesehen: ['kochbuch'] } });
      fireEvent.click(screen.getByRole('button', { name: 'open-recipe' }));
      expect(await screen.findByTestId('einfuehrung')).toHaveAttribute('data-folge', 'rezeptansicht');

      // Im Kochmodus blendet die Rezeptansicht die Kopfzeile der App aus: Daran erkennt die App ihn. Dort steht die Rezeptansicht
      // nicht da, der Kochmodus ist eine eigene Seite („Ablaufplan 13“)
      kochmodus(true);
      expect(screen.getByTestId('einfuehrung')).toHaveAttribute('data-folge', 'kochmodus');
      kochmodus(false);
      expect(screen.getByTestId('einfuehrung')).toHaveAttribute('data-folge', 'rezeptansicht');

      fireEvent.click(screen.getByRole('button', { name: 'einfuehrung-fertig' }));
      expect(mockMerkeEinfuehrungGesehen).toHaveBeenLastCalledWith('user-einfuehrung', ['rezeptansicht']);
      expect(screen.queryByTestId('einfuehrung')).not.toBeInTheDocument();
      // Der letzte Tipp der ersten Folge öffnet den Kochmodus: Dort beginnt am selben Rezept dessen Einführung
      kochmodus(true);
      expect(screen.getByTestId('einfuehrung')).toHaveAttribute('data-folge', 'kochmodus');
      fireEvent.click(screen.getByRole('button', { name: 'einfuehrung-fertig' }));
      expect(mockMerkeEinfuehrungGesehen).toHaveBeenLastCalledWith('user-einfuehrung', ['kochmodus']);
      expect(screen.queryByTestId('einfuehrung')).not.toBeInTheDocument();
      // Zurück in der Rezeptansicht folgt am selben Rezept keine weitere
      kochmodus(false);
      expect(screen.queryByTestId('einfuehrung')).not.toBeInTheDocument();
      kochmodus(true);
      expect(screen.queryByTestId('einfuehrung')).not.toBeInTheDocument();
      kochmodus(false);

      // Das nächste geöffnete Rezept
      fireEvent.click(screen.getByRole('button', { name: 'back-from-recipe' }));
      fireEvent.click(await screen.findByRole('button', { name: 'open-recipe' }));
      expect(await screen.findByTestId('einfuehrung')).toHaveAttribute('data-folge', 'rezeptansicht-danach');
      fireEvent.click(screen.getByRole('button', { name: 'einfuehrung-fertig' }));
      expect(mockMerkeEinfuehrungGesehen).toHaveBeenLastCalledWith('user-einfuehrung', ['rezeptansicht-danach']);
      expect(screen.queryByTestId('einfuehrung')).not.toBeInTheDocument();
    });

    test('aus dem Ablauf eines Menüs geöffnet, bekommt das Rezept keine: Dort geht es um den Plan des Abends', async () => {
      mockSubscribeToMenus.mockImplementation((_uid, _admin, melde) => {
        melde([{ id: 'menu-1', title: 'Menu 1' }]);
        return () => {};
      });
      await starte({ startseite: true, profil: { einfuehrungenGesehen: ['kueche'] } });
      fireEvent.click(within(screen.getByRole('navigation', { name: 'Hauptnavigation' })).getByRole('button', { name: 'Festtafel' }));
      // Der Baustein ist geladen: Fehlt die Einführung gleich, dann nicht, weil er noch unterwegs wäre
      expect(await screen.findByTestId('einfuehrung')).toHaveAttribute('data-folge', 'festtafel');
      fireEvent.click(await screen.findByRole('button', { name: 'open-menu' }));
      expect(await screen.findByTestId('menu-detail-view')).toBeInTheDocument();
      // Am geöffneten Menü ist dessen eigene dran
      expect(screen.getByTestId('einfuehrung')).toHaveAttribute('data-folge', 'menueansicht');

      await act(async () => {
        mockMenuDetailProps.mock.lastCall[0].onKochmodus({ rezept: { id: 'recipe-1', title: 'Recipe 1' }, stepIndex: 0, portionen: 4, stand: {} });
      });
      expect(await screen.findByTestId('recipe-detail-view')).toBeInTheDocument();
      expect(mockRecipeDetailProps.mock.lastCall[0].ausAblauf).toBe(true);
      expect(screen.queryByTestId('einfuehrung')).not.toBeInTheDocument();
      expect(mockMerkeEinfuehrungGesehen).not.toHaveBeenCalled();
    });

    test('die der Menüansicht: am geöffneten Menü, nicht im Rezept daraus, und danach wieder', async () => {
      mockSubscribeToMenus.mockImplementation((_uid, _admin, melde) => {
        melde([{ id: 'menu-1', title: 'Menu 1' }]);
        return () => {};
      });
      await starte({ startseite: true, profil: { einfuehrungenGesehen: ['kueche', 'festtafel'] } });
      fireEvent.click(within(screen.getByRole('navigation', { name: 'Hauptnavigation' })).getByRole('button', { name: 'Festtafel' }));
      fireEvent.click(await screen.findByRole('button', { name: 'open-menu' }));
      expect(await screen.findByTestId('einfuehrung')).toHaveAttribute('data-folge', 'menueansicht');

      await act(async () => { mockMenuDetailProps.mock.lastCall[0].onSelectRecipe({ id: 'recipe-1', title: 'Recipe 1' }); });
      expect(await screen.findByTestId('recipe-detail-view')).toBeInTheDocument();
      expect(screen.getByTestId('einfuehrung')).toHaveAttribute('data-folge', 'rezeptansicht');
      fireEvent.click(screen.getByRole('button', { name: 'back-from-recipe' }));
      expect(await screen.findByTestId('menu-detail-view')).toBeInTheDocument();
      expect(screen.getByTestId('einfuehrung')).toHaveAttribute('data-folge', 'menueansicht');

      fireEvent.click(screen.getByRole('button', { name: 'einfuehrung-fertig' }));
      expect(mockMerkeEinfuehrungGesehen).toHaveBeenLastCalledWith('user-einfuehrung', ['menueansicht']);
      expect(screen.queryByTestId('einfuehrung')).not.toBeInTheDocument();
    });

    test('die der Festtafel beginnt, sobald die Menüs geladen sind: Von ihnen hängt ab, welche Schritte es gibt', async () => {
      let meldeMenues;
      mockSubscribeToMenus.mockImplementation((_uid, _admin, melde) => {
        meldeMenues = melde;
        return () => {};
      });
      await starte({ startseite: true, profil: { einfuehrungenGesehen: ['kueche'] } });
      fireEvent.click(within(screen.getByRole('navigation', { name: 'Hauptnavigation' })).getByRole('button', { name: 'Festtafel' }));
      expect(await screen.findByTestId('menu-list-view')).toBeInTheDocument();
      expect(screen.queryByTestId('einfuehrung')).not.toBeInTheDocument();

      await act(async () => { meldeMenues([{ id: 'menu-1', title: 'Menu 1' }]); });
      const einfuehrung = await screen.findByTestId('einfuehrung');
      expect(einfuehrung).toHaveAttribute('data-folge', 'festtafel');
      expect(einfuehrung).toHaveAttribute('data-menues', '1');
    });

    test('die von „Chefkoch & mehr“ zeigt die Kacheln: Stehen die persönlichen Daten da, wartet sie', async () => {
      await starte({ startseite: true, profil: { einfuehrungenGesehen: ['kueche'] } });
      fireEvent.click(within(screen.getByRole('navigation', { name: 'Hauptnavigation' })).getByRole('button', { name: 'Chefkoch' }));
      expect(await screen.findByTestId('kueche-view')).toBeInTheDocument();
      expect(await screen.findByTestId('einfuehrung')).toHaveAttribute('data-folge', 'chefkoch');

      fireEvent.click(screen.getByRole('button', { name: 'open-personal-data' }));
      expect(screen.queryByTestId('einfuehrung')).not.toBeInTheDocument();
      expect(mockMerkeEinfuehrungGesehen).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole('button', { name: 'close-personal-data' }));
      expect(await screen.findByTestId('einfuehrung')).toHaveAttribute('data-folge', 'chefkoch');
    });

    test('die des Kochateliers beginnt gleich nach dem Tipp auf den Reiter: Eine Einführung davor gibt es nicht mehr', async () => {
      await starte({ startseite: true, profil: { einfuehrungenGesehen: ['kueche'] } });
      fireEvent.click(within(screen.getByRole('navigation', { name: 'Hauptnavigation' })).getByRole('button', { name: 'Atelier' }));
      expect(await screen.findByTestId('tagesmenu-view')).toBeInTheDocument();
      expect(await screen.findByTestId('einfuehrung')).toHaveAttribute('data-folge', 'atelier');
    });
  });

  describe('Vom Ablauf eines Menüs in den Kochmodus und zurück (Abendplaner Paket 10)', () => {
    const suppe = { id: 'suppe', title: 'Suppe', portionen: 6 };
    const tatar = { id: 'tatar', title: 'Tatar', portionen: 4 };
    const menue = { id: 'menu-1', title: 'Menu 1', authorId: 'user-ablauf', portionCounts: { suppe: 15 } };
    let meldeMenues;
    const rezept = () => mockRecipeDetailProps.mock.lastCall[0];
    const menueansicht = () => mockMenuDetailProps.mock.lastCall[0];
    const rufe = (aktion) => act(async () => aktion());
    const oeffneMenue = async (menu1 = menue) => {
      mockSubscribeToMenus.mockImplementation((_uid, _admin, melde) => {
        meldeMenues = (menu) => act(async () => melde([menu]));
        melde([menu1]);
        return () => {};
      });
      mockSubscribeToRecipes.mockImplementation((...args) => {
        args.find((arg) => typeof arg === 'function')([suppe, tatar]);
        return () => {};
      });
      render(<App />);
      expect(await screen.findByTestId('login-view')).toBeInTheDocument();
      mockGetRolePermissions.mockResolvedValue({ user: { startseite: true } });
      mockCanEditMenu.mockImplementation((user, menu) => Boolean(menu) && menu.authorId === user.id);
      await act(async () => {
        mockAuthStateCallback({ id: 'user-ablauf', vorname: 'Ab', nachname: 'Lauf', email: 'ablauf@example.com', role: 'user', startseite: true });
      });
      const nav = await screen.findByRole('navigation', { name: 'Hauptnavigation' });
      fireEvent.click(within(nav).getByRole('button', { name: 'Festtafel' }));
      fireEvent.click(await screen.findByRole('button', { name: 'open-menu' }));
      expect(await screen.findByTestId('menu-detail-view')).toBeInTheDocument();
    };

    test('der Schritt gilt nur beim Öffnen, Portionen und Rückweg bis zum Schließen', async () => {
      const stand = { umgeschaltet: { b2: true }, scrollTop: 300 };
      await oeffneMenue();
      expect(menueansicht()).toMatchObject({ menu: menue });
      expect(menueansicht().ablaufStand).toBeUndefined();

      // Tatar steht nicht im Menü, die Suppe verlinkt es: Die Portionen kommen aus dem Weg
      await rufe(() => menueansicht().onKochmodus({ rezept: tatar, stepIndex: 1, portionen: 5, stand }));
      expect(screen.getByTestId('recipe-detail-view')).toBeInTheDocument();
      expect(rezept()).toMatchObject({ recipe: tatar, startSchritt: 1, menuPortionCount: 5, ausAblauf: true, menu: menue });
      await rufe(() => rezept().onGestartet());
      expect(rezept()).toMatchObject({ startSchritt: null, menuPortionCount: 5, ausAblauf: true });

      await rufe(() => rezept().onBack());
      expect(menueansicht()).toMatchObject({ menu: menue, ablaufStand: stand });

      // Gerichte des Menüs haben ihre Portionen dort; ändert sie jemand, auch auf einem anderen Gerät, gilt der neue Stand
      await rufe(() => menueansicht().onKochmodus({ rezept: suppe, stepIndex: 4, portionen: 15, stand }));
      expect(rezept()).toMatchObject({ recipe: suppe, startSchritt: 4, menuPortionCount: 15 });
      await rufe(() => rezept().onPortionCountChange('suppe', 12));
      expect(mockUpdateMenuPortionCount).toHaveBeenCalledWith('menu-1', 'suppe', 12);
      await meldeMenues({ ...menue, portionCounts: { suppe: 12 } });
      expect(rezept().menuPortionCount).toBe(12);

      // Als Aufruf zählt jedes Rezept einmal, so oft man auch hin und her geht
      await rufe(() => rezept().onBack());
      await rufe(() => menueansicht().onKochmodus({ rezept: suppe, stepIndex: 5, portionen: 12, stand }));
      expect(mockLogRecipeCall.mock.calls.map(([, { id }]) => id)).toEqual(['tatar', 'suppe']);

      // Ablauf geschlossen: Ein Rezept aus der Menüansicht öffnet wie immer
      await rufe(() => rezept().onBack());
      await rufe(() => menueansicht().onAblaufGeschlossen());
      expect(menueansicht().ablaufStand).toBeUndefined();
      await rufe(() => menueansicht().onSelectRecipe(suppe));
      expect(rezept()).toMatchObject({ recipe: suppe, startSchritt: null, menuPortionCount: 12, ausAblauf: false });
    });

    test('in einem fremden Menü speichert niemand Portionen: Eine eigene Wahl gilt nur in der Ansicht (Tech-Check P43)', async () => {
      await oeffneMenue({ ...menue, authorId: 'jemand-anderes' });
      await rufe(() => menueansicht().onSelectRecipe(suppe));
      expect(rezept()).toMatchObject({ recipe: suppe, menuPortionCount: 15 });
      expect(rezept().onPortionCountChange).toBeUndefined();
    });

    test('Portionen ohne Netz geändert: Kommt es erst zurück, wenn das Menü schon zu ist, bleibt die Ansicht stehen (vorher war der Bildschirm leer)', async () => {
      let netzWiederDa;
      mockUpdateMenuPortionCount.mockImplementation(() => new Promise((fertig) => { netzWiederDa = fertig; }));
      await oeffneMenue();
      await rufe(() => menueansicht().onSelectRecipe(suppe));
      await rufe(() => { rezept().onPortionCountChange('suppe', 12); });
      await rufe(() => rezept().onBack());
      await rufe(() => menueansicht().onBack());
      expect(screen.getByRole('button', { name: 'open-menu' })).toBeInTheDocument();
      await rufe(() => netzWiederDa());
      expect(screen.getByRole('button', { name: 'open-menu' })).toBeInTheDocument();
    });
  });
});
