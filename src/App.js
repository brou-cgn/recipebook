import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback, Suspense, lazy } from 'react';
import './App.css';
import './components/UndoSnackbar.css';
import RecipeList from './components/RecipeList';
import RecipeFilterSidebar from './components/RecipeFilterSidebar';
import Header from './components/Header';
import Login from './components/Login';
import SplashScreen from './components/SplashScreen';
import MobileSearchOverlay from './components/MobileSearchOverlay';
import BottomNavigation from './components/BottomNavigation';
import ConfirmDialog from './components/ConfirmDialog';
import { recipeHasContent } from './utils/recipeContent';
import { vorschaubildVeraltet } from './utils/rezeptBilder';
import CookingSessionDock from './components/CookingSessionDock';
import {
  loginUser, 
  logoutUser, 
  registerUser,
  loginAsGuest,
  sendPasswordResetEmail,
  getUsers,
  onAuthStateChange,
  canEditMenu,
  canEditRecipes,
  canDeleteMenu,
  getRolePermissions,
  ROLE_PERMISSIONS_DEFAULT,
  saveFcmToken,
  updateUserProfile,
  ensurePublicProfiles
} from './utils/userManagement';
import {
  requestNotificationPermission,
  setupForegroundMessageListener,
  updateMessagingServiceWorker,
  notifyPrivateListMembers
} from './utils/pushNotifications';
import { appendPushLog, takePendingReviewImport } from './utils/pushTapHandoff';
import { reconnectFirestore } from './utils/firestoreReconnect';
import { 
  toggleFavorite,
  migrateGlobalFavorites
} from './utils/userFavorites';
import { toggleMenuFavorite } from './utils/menuFavorites';
import { getOnboardingTestmodeActive, shouldShowOnboardingOverlay } from './utils/onboardingSettings';
import { applyFaviconSettings } from './utils/faviconUtils';
import { applyTileSizePreference, applyDarkModePreference, getCustomLists, getListenUebersetzungen, expandCuisineSelection, getInspirationListSettings } from './utils/customLists';
import { logRecipeCall } from './utils/recipeCallsFirestore';
import useFollowRequestCount from './hooks/useFollowRequestCount';
import { isRecoveryNavigation } from './utils/navigationType';
import {
  readRecoverySnapshot,
  saveSessionSnapshot,
  clearSessionSnapshot,
  trackSessionScroll,
  restoreScrollPosition,
} from './utils/sessionRestore';
import { addTutorial, updateTutorial, subscribeToTutorials } from './utils/tutorialsFirestore';
import { deleteField, serverTimestamp } from 'firebase/firestore';
import { hasHauptsaisonIngredient } from './utils/recipeSortIndex';
import {
  subscribeToRecipes,
  filterVisibleRecipes,
  loadGuestRecipes,
  addRecipe as addRecipeToFirestore,
  updateRecipe as updateRecipeInFirestore,
  deleteRecipe as deleteRecipeFromFirestore,
  enableRecipeSharing,
  importFelderZumLoeschen,
  geleerteFelderZumLoeschen
} from './utils/recipeFirestore';
import {
  subscribeToMenus,
  addMenu as addMenuToFirestore,
  updateMenu as updateMenuInFirestore,
  deleteMenu as deleteMenuFromFirestore,
  updateMenuPortionCount
} from './utils/menuFirestore';
import {
  subscribeToGroups,
  addGroup as addGroupToFirestore,
  updateGroup as updateGroupInFirestore,
  deleteGroup as deleteGroupFromFirestore,
  ensurePublicGroup,
  addRecipeToGroup as addRecipeToGroupInFirestore,
  removeRecipeFromGroup as removeRecipeFromGroupInFirestore,
  removeGroupMember as removeGroupMemberInFirestore
} from './utils/groupFirestore';
import { zeigeHinweis } from './utils/hinweis';
import { resolveSelectedGroup } from './utils/selectedGroup';
import { filterFuerDichEntdecktGroups, isFuerDichEntdecktList, planFuerDichEntdecktSync, syncFuerDichEntdecktList } from './utils/fuerDichEntdeckt';
import useListenName from './hooks/useListenName';
import useEigeneKochdaten from './hooks/useEigeneKochdaten';
import useSaisonmatrix from './hooks/useSaisonmatrix';
import useAblaufWeg from './hooks/useAblaufWeg';
import {
  subscribeToEvents,
  subscribeToAllEvents,
  subscribeToGuestProfiles,
  subscribeToAllGuestProfiles,
  subscribeToAllCustomDrinks
} from './utils/eventsFirestore';
import { NutritionReferenceProvider, useNutritionReference } from './contexts/NutritionReferenceContext';
import { FollowProvider } from './contexts/FollowContext';
import { CookingSessionProvider } from './contexts/CookingSessionContext';
import MemberProfilePage from './components/MemberProfilePage';
import { RecipeImportQueueProvider, useRecipeImportQueue } from './contexts/RecipeImportQueueContext';
import { useSprache, useSpracheFuerNutzer, useTexte } from './contexts/SpracheContext';
import bereicheTexte from './i18n/texte/bereiche';
import anmeldungTexte from './i18n/texte/anmeldung';
import appMeldungenTexte from './i18n/texte/appMeldungen';
import allgemeinTexte from './i18n/texte/allgemein';
import kochbuchTexte from './i18n/texte/kochbuch';
import { updateAppBadge } from './utils/appBadge';
import { resolveRecipeGroupContext, resolveImportGroupContext } from './utils/recipeGroupContext';
import { openRecipeWithTransition } from './utils/recipeViewTransition';
import { istWichtelSeitenPfad, parseWichtelLink } from './utils/wichtelLinks';

// Lazily loaded: everything below is a secondary view/overlay that isn't
// needed for the initial "recipes" screen. Splitting these out of the main
// bundle cuts the initial JS payload substantially, which matters most on
// slower mobile CPUs/networks (e.g. iPhone on cellular).
const RecipeDetail = lazy(() => import('./components/RecipeDetail'));
const RecipeForm = lazy(() => import('./components/RecipeForm'));
const RecipeVersionDescribe = lazy(() => import('./components/RecipeVersionDescribe'));
const TutorialForm = lazy(() => import('./components/TutorialForm'));
const Settings = lazy(() => import('./components/Settings'));
const MenuList = lazy(() => import('./components/MenuList'));
const MenuDetail = lazy(() => import('./components/MenuDetail'));
const MenuForm = lazy(() => import('./components/MenuForm'));
const Register = lazy(() => import('./components/Register'));
const PasswordChangeModal = lazy(() => import('./components/PasswordChangeModal'));
const Kueche = lazy(() => import('./components/Kueche'));
const SharePage = lazy(() => import('./components/SharePage'));
const MenuSharePage = lazy(() => import('./components/MenuSharePage'));
const WichtelTeilnahmePage = lazy(() => import('./components/WichtelTeilnahmePage'));
const GroupList = lazy(() => import('./components/GroupList'));
const GroupDetail = lazy(() => import('./components/GroupDetail'));
const AppCallsPage = lazy(() => import('./components/AppCallsPage'));
const MeineKuechenstarsPage = lazy(() => import('./components/MeineKuechenstarsPage'));
const EventplanungPage = lazy(() => import('./components/EventplanungPage'));
const EventsPage = lazy(() => import('./components/EventsPage'));
const Tagesmenu = lazy(() => import('./components/Tagesmenu'));
const UniversalImportModal = lazy(() => import('./components/UniversalImportModal'));
const Startseite = lazy(() => import('./components/Startseite'));
const AtelierOnboardingOverlay = lazy(() => import('./components/AtelierOnboardingOverlay'));
const AtelierSwipeTrainerOverlay = lazy(() => import('./components/AtelierSwipeTrainerOverlay'));
const AtelierTasteIntroOverlay = lazy(() => import('./components/AtelierTasteIntroOverlay'));
const AtelierCategorySelectionPage = lazy(() => import('./components/AtelierCategorySelectionPage'));

const ViewLoadingFallback = () => {
  const t = useTexte(allgemeinTexte);
  return <div style={{ padding: '2rem', textAlign: 'center' }}>{t('laden')}</div>;
};

const PENDING_WEBIMPORT_URL_STORAGE_KEY = 'pendingWebimportUrl';
const PENDING_WEBIMPORT_AUTHOR_STORAGE_KEY = 'pendingWebimportAuthor';
const PENDING_EVENT_REMINDER_STORAGE_KEY = 'pendingEventReminderId';
const PENDING_REVIEW_IMPORT_STORAGE_KEY = 'pendingReviewImportFlag';
// How long a tapped import notification waits for its recipe to arrive in the
// review queue before falling back to the first pending one.
const REVIEW_IMPORT_WAIT_MS = 30000;
const ATELIER_ONBOARDING_KEY = 'atelierOnboardingSeen';
// Namen der Tabs: textKey in src/i18n/texte/bereiche.js (Mehrsprachigkeit)
const BOTTOM_NAV_TABS = [
  { key: 'home', textKey: 'kueche', view: 'startseite' },
  { key: 'recipes', textKey: 'kochbuch', view: 'recipes' },
  { key: 'menus', textKey: 'festtafel', view: 'menus' },
  { key: 'atelier', textKey: 'atelier', view: 'tagesmenu' },
  { key: 'chef', textKey: 'chefkoch', view: 'kueche' },
];

// IndexedDB helpers to read/clear shared data written by the service worker
function readSharedDataFromDB() {
  return new Promise((resolve) => {
    const request = indexedDB.open('recipebook-settings', 1);
    request.onsuccess = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('settings')) {
        db.close();
        return resolve({ images: [], title: '', text: '', url: '' });
      }

      const tx = db.transaction(['settings'], 'readonly');
      const store = tx.objectStore('settings');
      // Try new unified key first
      const newReq = store.get('pendingSharedData');
      newReq.onsuccess = () => {
        if (newReq.result && typeof newReq.result === 'object') {
          db.close();
          return resolve({
            images: Array.isArray(newReq.result.images) ? newReq.result.images : [],
            title: newReq.result.title || '',
            text: newReq.result.text || '',
            url: newReq.result.url || '',
          });
        }
        // Fall back to legacy images-only key
        const legacyReq = store.get('pendingSharedImages');
        legacyReq.onsuccess = () => {
          db.close();
          resolve({
            images: Array.isArray(legacyReq.result) ? legacyReq.result : [],
            title: '',
            text: '',
            url: '',
          });
        };
        legacyReq.onerror = () => { db.close(); resolve({ images: [], title: '', text: '', url: '' }); };
      };
      newReq.onerror = () => { db.close(); resolve({ images: [], title: '', text: '', url: '' }); };
    };
    request.onerror = () => resolve({ images: [], title: '', text: '', url: '' });
  });
}

function clearSharedDataFromDB() {
  return new Promise((resolve) => {
    const request = indexedDB.open('recipebook-settings', 1);
    request.onsuccess = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('settings')) {
        db.close();
        return resolve();
      }
      const tx = db.transaction(['settings'], 'readwrite');
      const store = tx.objectStore('settings');
      store.delete('pendingSharedData');
      store.delete('pendingSharedImages');
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); resolve(); };
    };
    request.onerror = () => resolve();
  });
}

// Helper function to check if a recipe matches the category filter
function matchesCategoryFilter(recipe, categoryFilter) {
  if (!categoryFilter) return true;
  
  // Handle both array and string formats for speisekategorie
  if (Array.isArray(recipe.speisekategorie)) {
    return recipe.speisekategorie.includes(categoryFilter);
  }
  return recipe.speisekategorie === categoryFilter;
}

// Helper function to check if a recipe matches the draft filter
function matchesDraftFilter(recipe, showDrafts) {
  if (showDrafts === 'all') return true;
  if (showDrafts === 'yes') return recipe.isPrivate === true;
  if (showDrafts === 'no') return !recipe.isPrivate;
  return true;
}

// Helper function to check if a recipe matches the cuisine (Kulinarik) filter.
// selectedCuisines may include parent group names which are expanded to their children.
function matchesCuisineFilter(recipe, selectedCuisines, cuisineGroups) {
  if (!selectedCuisines || selectedCuisines.length === 0) return true;
  const expanded = expandCuisineSelection(selectedCuisines, cuisineGroups || []);
  if (Array.isArray(recipe.kulinarik)) {
    return expanded.some(c => recipe.kulinarik.includes(c));
  }
  return expanded.includes(recipe.kulinarik);
}

// Helper function to check if a recipe matches the Speisekategorie filter
// selected via the Search Overlay's meal category pills.
function matchesMealCategoryFilter(recipe, selectedCategories) {
  if (!selectedCategories || selectedCategories.length === 0) return true;
  if (Array.isArray(recipe.speisekategorie)) {
    return selectedCategories.some(c => recipe.speisekategorie.includes(c));
  }
  return selectedCategories.includes(recipe.speisekategorie);
}

// Helper function to check if a recipe matches the author filter
function matchesAuthorFilter(recipe, selectedAuthors) {
  if (!selectedAuthors || selectedAuthors.length === 0) return true;
  return selectedAuthors.includes(recipe.authorId);
}

// Helper function to check if a recipe matches the private group filter
// Checks both the recipe's groupId and the group's recipeIds array (for cross-group assignments)
function matchesGroupFilter(recipe, selectedGroup, groups) {
  if (!selectedGroup) return true;
  if (recipe.groupId === selectedGroup) return true;
  const group = groups && groups.find(g => g.id === selectedGroup);
  return Array.isArray(group?.recipeIds) && group.recipeIds.includes(recipe.id);
}

// Helper function to check if a recipe belongs to any of the selected private lists
// (selected via the Search Overlay private list pills)
function matchesPrivateListsFilter(recipe, selectedPrivateLists, groups) {
  if (!selectedPrivateLists || selectedPrivateLists.length === 0) return true;
  return selectedPrivateLists.some((listId) => {
    if (recipe.groupId === listId) return true;
    const group = groups && groups.find(g => g.id === listId);
    return Array.isArray(group?.recipeIds) && group.recipeIds.includes(recipe.id);
  });
}

function AppNutritionRowsSync({ onRows }) {
  const { rows } = useNutritionReference();

  useEffect(() => {
    onRows(rows);
  }, [rows, onRows]);

  return null;
}

function AppReviewRecipesSync({ onReviewRecipes }) {
  const { reviewRecipes } = useRecipeImportQueue();

  useEffect(() => {
    onReviewRecipes(reviewRecipes);
  }, [reviewRecipes, onReviewRecipes]);

  return null;
}

function matchesSeasonalFilter(recipe, showSeasonalOnly, seasonMatrixEntries, nutritionReferenceRows) {
  if (!showSeasonalOnly) return true;
  return hasHauptsaisonIngredient(recipe, seasonMatrixEntries, undefined, nutritionReferenceRows);
}

function getAtelierMealCategories(interactiveLists, recipes) {
  const interactiveListIds = new Set(interactiveLists.map((list) => list.id));
  const interactiveListRecipeIds = new Set(
    interactiveLists.flatMap((list) => Array.isArray(list.recipeIds) ? list.recipeIds : [])
  );
  const categories = new Set();

  recipes.forEach((recipe) => {
    if (!interactiveListIds.has(recipe.groupId) && !interactiveListRecipeIds.has(recipe.id)) {
      return;
    }
    const rawCategories = Array.isArray(recipe?.speisekategorie)
      ? recipe.speisekategorie
      : recipe?.speisekategorie
        ? [recipe.speisekategorie]
        : [];

    rawCategories
      .map((category) => typeof category === 'string' ? category.trim() : '')
      .filter(Boolean)
      .forEach((category) => categories.add(category));
  });

  return Array.from(categories).sort((a, b) => a.localeCompare(b, 'de'));
}

const emptyPrivateListFilterHandler = () => {};

function applyRolePermissionsToUser(user, permissionsMap = {}) {
  if (!user) return user;
  const rolePerms = (permissionsMap && permissionsMap[user.role]) || {};
  return {
    ...user,
    settingsAccess: rolePerms.settingsAccess ?? false,
    fotoscan: rolePerms.fotoscan ?? false,
    webimport: rolePerms.webimport ?? false,
    appCalls: rolePerms.appCalls ?? false,
    appCallsMenu: rolePerms.appCallsMenu ?? false,
    recipeImport: rolePerms.recipeImport ?? false,
    deleteRating: rolePerms.deleteRating ?? false,
    sortCarousel: rolePerms.sortCarousel ?? false,
    tagesmenuTestmode: rolePerms.tagesmenuTestmode ?? false,
    themeToggle: rolePerms.themeToggle ?? false,
    printRecipe: rolePerms.printRecipe ?? true,
    recipeIndex: rolePerms.recipeIndex ?? ROLE_PERMISSIONS_DEFAULT[user.role]?.recipeIndex ?? false,
    startseite: rolePerms.startseite ?? false,
    kuecheFab: rolePerms.kuecheFab ?? false,
    onboardingTestmode: rolePerms.onboardingTestmode ?? false,
    addTutorial: rolePerms.addTutorial ?? false,
    editTutorial: rolePerms.editTutorial ?? false,
    fuerDichEntdeckt: rolePerms.fuerDichEntdeckt ?? false,
    follow: rolePerms.follow ?? false,
    eventplanung: rolePerms.eventplanung ?? false,
    versionDictation: rolePerms.versionDictation ?? false,
    parallelKochen: rolePerms.parallelKochen ?? false,
    weinprofilEinblick: rolePerms.weinprofilEinblick ?? false,
    sprachwahl: rolePerms.sprachwahl ?? false,
  };
}

// Where the previous session left off, if this page load is an involuntary
// restart (iOS discarding the tab / killing the WebKit process) rather than a
// deliberate app open. Read once at module scope, before the first render, so
// the initial view can be derived from it instead of flashing the default
// first. Null on a normal open. See utils/sessionRestore.js.
const recoverySnapshot = readRecoverySnapshot();

/**
 * Determines the initial top-level view after authentication state is known
 * and role permissions have been applied to the user object.
 *
 * A restart the user didn't ask for (see isRecoveryNavigation()) returns to
 * whatever the user was last looking at, and falls back to the recipe
 * overview when that can't be restored - even for users whose Startseite
 * preference would otherwise show the curated landing page. That page is
 * meant to be arrived at deliberately, not to replace whatever the user was
 * doing right before an involuntary reload.
 */
function getInitialViewForUser(user) {
  if (isRecoveryNavigation()) return recoverySnapshot?.view || 'recipes';
  return user?.startseite ? 'startseite' : 'recipes';
}

function getBottomNavActiveKey(currentView) {
  if (currentView === 'startseite') return 'home';
  if (currentView === 'menus') return 'menus';
  if (currentView === 'tagesmenu' || currentView === 'atelierCategorySelection' || currentView === 'groups') return 'atelier';
  if (currentView === 'kueche' || currentView === 'appCalls' || currentView === 'meineKuechenstars' || currentView === 'eventplanung') return 'chef';
  return 'recipes';
}

function getBottomNavBehavior(currentView) {
  if (currentView === 'atelierCategorySelection' || currentView === 'events') return 'hidden';
  return 'visible';
}

function App() {
  // Every recipe from the listener; what the user may see is `recipes` below
  const [allRecipes, setAllRecipes] = useState([]);
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isTutorialFormOpen, setIsTutorialFormOpen] = useState(false);
  const [editingTutorial, setEditingTutorial] = useState(null);
  const [tutorials, setTutorials] = useState([]);
  const [editingRecipe, setEditingRecipe] = useState(null);
  const [importToDiscard, setImportToDiscard] = useState(null);
  const [pendingReviewRecipes, setPendingReviewRecipes] = useState([]);
  const [isCreatingVersion, setIsCreatingVersion] = useState(false);
  // Vorschritt "Änderungen beschreiben" (Berechtigung versionDictation): gilt nur,
  // solange isFormOpen und isCreatingVersion gesetzt sind; handleCreateVersion
  // setzt beides bei jedem Start neu, deshalb braucht kein Abbruchpfad einen Reset.
  const [isDescribingVersion, setIsDescribingVersion] = useState(false);
  // Weiter-Aktion des Beschreibungs-Overlays; wird vom Versionsbutton im Rezept ausgelöst.
  const versionContinueRef = useRef(null);
  const [versionDescribeHasText, setVersionDescribeHasText] = useState(false);
  const [versionChangeSummary, setVersionChangeSummary] = useState('');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [currentView, setCurrentView] = useState('recipes');
  const [groupsOpenedFromStartseite, setGroupsOpenedFromStartseite] = useState(false);
  const [menus, setMenus] = useState([]);
  const [selectedMenu, setSelectedMenu] = useState(null);
  // Laufender Stand statt der Kopie vom Öffnen: Sonst fehlt nach dem Weg über ein Rezept, was die Menüansicht selbst gespeichert hat
  // (Uhrzeiten, Weinbegleitung), und im Rezept, was ein anderes Gerät an den Portionen ändert
  const offenesMenue = menus.find((menu) => menu.id === selectedMenu?.id) || selectedMenu;
  // Vom Ablauf eines Menüs in den Kochmodus und zurück
  const ablaufWeg = useAblaufWeg(selectedMenu?.id);
  const ausAblaufGezaehltRef = useRef(new Set());
  const [pendingEventDetailRequest, setPendingEventDetailRequest] = useState(null);
  const [menuBeforeEventDetail, setMenuBeforeEventDetail] = useState(null);
  const [isMenuFormOpen, setIsMenuFormOpen] = useState(false);
  const [editingMenu, setEditingMenu] = useState(null);
  const [groups, setGroups] = useState([]);
  const [groupsLoading, setGroupsLoading] = useState(true);
  const [selectedGroupSnapshot, setSelectedGroup] = useState(null);
  // Die geöffnete Liste immer aus dem Live-Abo `groups` lesen: der beim Öffnen gemerkte Stand
  // veraltete, Änderungen (z. B. ein entferntes Mitglied) blieben bis zum erneuten Öffnen
  // unsichtbar. Der gemerkte Stand dient nur als Rückfall, solange das Abo die Liste nicht führt.
  const selectedGroup = useMemo(
    () => resolveSelectedGroup(groups, selectedGroupSnapshot),
    [groups, selectedGroupSnapshot]
  );
  const [profileUserId, setProfileUserId] = useState(null);
  // Profil wurde aus der Netzwerk-Seite geöffnet: "Zurück" führt dorthin zurück.
  const [profileFromNetwork, setProfileFromNetwork] = useState(false);
  const [activeGroupId, setActiveGroupId] = useState(null);
  const [isPrivateListSettingsTabOpen, setIsPrivateListSettingsTabOpen] = useState(false);
  const [publicGroupId, setPublicGroupId] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [recipesLoaded, setRecipesLoaded] = useState(false);
  // Events module data (Events, guest profiles, custom drinks): subscribed once here,
  // same as recipes/menus/groups above, so navigating into/out of the Events area
  // doesn't tear down and re-create these listeners (and refetch) on every visit.
  const [events, setEvents] = useState([]);
  const [eventsLoaded, setEventsLoaded] = useState(false);
  const [allEvents, setAllEvents] = useState([]);
  const [allEventsLoaded, setAllEventsLoaded] = useState(false);
  const [guestProfiles, setGuestProfiles] = useState([]);
  const [guestProfilesLoaded, setGuestProfilesLoaded] = useState(false);
  const [allGuestProfiles, setAllGuestProfiles] = useState([]);
  const [allGuestProfilesLoaded, setAllGuestProfilesLoaded] = useState(false);
  const [customDrinks, setCustomDrinks] = useState([]);
  const [customDrinksLoaded, setCustomDrinksLoaded] = useState(false);
  // Whether the Startseite's own carousels (Meine Kochideen, Im Trend) have
  // finished loading their data, reported back via onCarouselsLoadedChange.
  const [startseiteCarouselsLoaded, setStartseiteCarouselsLoaded] = useState(false);
  // Latches to true the first time everything the initial "startseite" view
  // needs (groups, recipes, its own carousels) has loaded, and never resets —
  // used to keep the splash screen up through that first load without
  // bringing it back on later visits to the start page.
  const [initialStartseiteReady, setInitialStartseiteReady] = useState(false);
  // Mirrors initialStartseiteReady but latches one animation frame later, so the
  // splash screen keeps rendering (with the --exiting class) for the duration of
  // its fade/scale-out transition instead of being unmounted mid-animation. See
  // SPLASH_EXIT_DURATION_MS below and splash-screen--exiting in SplashScreen.css.
  // Starts already dismissed on a recovery navigation (see
  // utils/navigationType.js) so that this second splash mount - and its
  // ~380ms exit fade - never shows at all, not just skips its entrance.
  const [splashDismissed, setSplashDismissed] = useState(isRecoveryNavigation);
  const [currentUser, setCurrentUser] = useState(null);
  const [authView, setAuthView] = useState('login'); // 'login' or 'register'
  const [requiresPasswordChange, setRequiresPasswordChange] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  // Sprache aus den persönlichen Einstellungen, ohne Anmeldung die des Browsers
  // (Vorhaben docs/vorhaben/mehrsprachigkeit.md)
  useSpracheFuerNutzer(currentUser, { anmeldungGeprueft: !authLoading });
  const tBereiche = useTexte(bereicheTexte);
  const tAnmeldung = useTexte(anmeldungTexte);
  // Meldungen und Hinweise der App (Mehrsprachigkeit PR 6m)
  const tMeldungen = useTexte(appMeldungenTexte);
  // Überschrift des Kochbuchs: saisonale Ansicht und Name der Systemliste „Für dich entdeckt“ (PR 6p)
  const tKochbuch = useTexte(kochbuchTexte);
  const listenName = useListenName();
  const { sprache, setzeListenUebersetzungen } = useSprache();
  const [allUsers, setAllUsers] = useState([]);
  const [headerVisible, setHeaderVisible] = useState(true);
  const headerRef = useRef(null);
  const [kuecheOpenPersonalData, setKuecheOpenPersonalData] = useState(false);
  const [appCallsActiveTab, setAppCallsActiveTab] = useState('app');
  const [appCallsVisibleTabs, setAppCallsVisibleTabs] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [showSeasonalOnly, setShowSeasonalOnly] = useState(false);
  // Inhaltsart-Pillen der Kochbuch-Ansicht: beide standardmaessig aktiv.
  // Deaktivieren blendet die jeweilige Kachelart (Rezepte bzw. eingewobene
  // Tutorials) aus dem Feed aus.
  const [showRecipes, setShowRecipes] = useState(true);
  const [showTutorials, setShowTutorials] = useState(true);
  const [cuisineGroups, setCuisineGroups] = useState([]);
  const [cuisineTypes, setCuisineTypes] = useState([]);
  const [mealCategories, setMealCategories] = useState([]);
  const [nutritionReferenceRows, setNutritionReferenceRows] = useState([]);
  // Saisonmatrix und eigene Kochdaten einmal je Anmeldung; Kochbuch und Startseite bekommen sie von hier
  // (die Startseite fragte früher je Rezept nach, Tech-Check P32)
  const { eintraege: seasonMatrixEntries, geladen: seasonMatrixLoaded } = useSaisonmatrix(currentUser?.id);
  const { kochdaten: cookDatesMap, geladen: cookDatesLoaded } = useEigeneKochdaten(currentUser?.id);
  const [recipeFilters, setRecipeFilters] = useState({
    showDrafts: 'all',
    selectedCuisines: [],
    selectedCategories: [],
    selectedAuthors: [],
    selectedPrivateLists: [],
    selectedGroup: ''
  });
  const favoritesMigrationCheckedFor = useRef(null);
  const recipeListScrollPositionRef = useRef(0);
  const shouldRestoreRecipeListScrollRef = useRef(false);
  // Ids of temp-review recipes whose confirm/discard has already been kicked
  // off locally but may not have round-tripped through the Firestore
  // listener yet, so they can still briefly linger in pendingReviewRecipes —
  // see the auto-review effect below.
  const handledTempReviewIdsRef = useRef(new Set());
  // Logs "waiting for the form to close" only once per tapped notification.
  const reviewImportWaitingForFormRef = useRef(false);
  // The tapped notification already moved the app to the recipe overview
  // while its recipe is still on the way (see the review-import effect).
  const reviewImportParkedRef = useRef(null);
  // Set when the app was (re)started from a tapped notification's URL.
  const reviewImportFromUrlRef = useRef(null);
  // Tracks whether the previous render was already sitting idle on the
  // recipe overview (no form/detail/menu/settings open) — see the auto-review
  // effect below, which only acts on the transition into that state.
  const wasIdleRecipesOverviewRef = useRef(false);
  const [sharedData, setSharedData] = useState({ images: [], title: '', text: '', url: '' });
  const [showUniversalImport, setShowUniversalImport] = useState(false);
  const [isBottomNavVisible, setIsBottomNavVisible] = useState(true);
  const [webimportDeeplink, setWebimportDeeplink] = useState('');
  const [webimportAuthorId, setWebimportAuthorId] = useState('');
  const [isKuechePersonalDataOpen, setIsKuechePersonalDataOpen] = useState(false);
  const [showAtelierOnboarding, setShowAtelierOnboarding] = useState(false);
  const [showAtelierSwipeTrainer, setShowAtelierSwipeTrainer] = useState(false);
  const [showAtelierTasteIntro, setShowAtelierTasteIntro] = useState(false);
  const [atelierSelectedCategories, setAtelierSelectedCategories] = useState([]);
  const [onboardingTestmodeActive, setOnboardingTestmodeActive] = useState(false);
  // Capture the webimportAuthor URL param synchronously on mount (alongside pendingWebimportUrl)
  const initialWebimportAuthorRef = useRef('');
  // Store pending webimport URL read synchronously on mount, before Firebase loads the user
  const [pendingWebimportUrl, setPendingWebimportUrl] = useState(() => {
    const urlParams = new URLSearchParams(window.location.search);
    let webimportUrl = urlParams.get('webimport');
    let webimportAuthor = urlParams.get('webimportAuthor') || '';
    if (webimportUrl) {
      initialWebimportAuthorRef.current = webimportAuthor;
      try {
        sessionStorage.setItem(PENDING_WEBIMPORT_URL_STORAGE_KEY, webimportUrl);
        if (webimportAuthor) {
          sessionStorage.setItem(PENDING_WEBIMPORT_AUTHOR_STORAGE_KEY, webimportAuthor);
        } else {
          sessionStorage.removeItem(PENDING_WEBIMPORT_AUTHOR_STORAGE_KEY);
        }
      } catch {
        // Ignore storage errors (e.g. restricted environments)
      }
      // Clean the URL immediately so it doesn't persist in browser history
      urlParams.delete('webimport');
      urlParams.delete('webimportAuthor');
      const remainingSearch = urlParams.toString();
      window.history.replaceState(
        {},
        '',
        window.location.pathname + (remainingSearch ? '?' + remainingSearch : '') + window.location.hash
      );
      return webimportUrl;
    }
    try {
      webimportUrl = sessionStorage.getItem(PENDING_WEBIMPORT_URL_STORAGE_KEY);
      webimportAuthor = sessionStorage.getItem(PENDING_WEBIMPORT_AUTHOR_STORAGE_KEY) || '';
    } catch {
      webimportUrl = null;
      webimportAuthor = '';
    }
    if (webimportUrl) {
      initialWebimportAuthorRef.current = webimportAuthor;
      return webimportUrl;
    }
    return null;
  });

  // Store a pending event-reminder deep link (from a consumption-reminder push
  // notification tap) read synchronously on mount, before Firebase loads the user.
  const [pendingEventReminderId, setPendingEventReminderId] = useState(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const eventReminderId = urlParams.get('eventReminder');
    if (eventReminderId) {
      try {
        sessionStorage.setItem(PENDING_EVENT_REMINDER_STORAGE_KEY, eventReminderId);
      } catch {
        // Ignore storage errors (e.g. restricted environments)
      }
      urlParams.delete('eventReminder');
      const remainingSearch = urlParams.toString();
      window.history.replaceState(
        {},
        '',
        window.location.pathname + (remainingSearch ? '?' + remainingSearch : '') + window.location.hash
      );
      return eventReminderId;
    }
    try {
      return sessionStorage.getItem(PENDING_EVENT_REMINDER_STORAGE_KEY);
    } catch {
      return null;
    }
  });

  // Store a pending "reviewImport" deep link (from a background-import-ready
  // push notification tap, see public/firebase-messaging-sw.js) read
  // synchronously on mount, before Firebase loads the user.
  const [pendingReviewImport, setPendingReviewImport] = useState(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const reviewImportFlag = urlParams.get('reviewImport');
    if (reviewImportFlag) {
      try {
        sessionStorage.setItem(PENDING_REVIEW_IMPORT_STORAGE_KEY, reviewImportFlag);
      } catch {
        // Ignore storage errors (e.g. restricted environments)
      }
      urlParams.delete('reviewImport');
      const remainingSearch = urlParams.toString();
      window.history.replaceState(
        {},
        '',
        window.location.pathname + (remainingSearch ? '?' + remainingSearch : '') + window.location.hash
      );
      reviewImportFromUrlRef.current = reviewImportFlag;
      return reviewImportFlag;
    }
    try {
      return sessionStorage.getItem(PENDING_REVIEW_IMPORT_STORAGE_KEY);
    } catch {
      return null;
    }
  });

  // A tap on a follow-request push notification opens the network page under
  // Chefkoch (public/firebase-messaging-sw.js). Cold start: ?followNetwork=1;
  // running app: the service worker posts OPEN_NETWORK.
  const [openNetworkRequested, setOpenNetworkRequested] = useState(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (!urlParams.get('followNetwork')) return false;
    urlParams.delete('followNetwork');
    const remainingSearch = urlParams.toString();
    window.history.replaceState(
      {},
      '',
      window.location.pathname + (remainingSearch ? '?' + remainingSearch : '') + window.location.hash
    );
    return true;
  });

  // IDs of groups the current user belongs to – used to filter group-scoped recipes
  const userGroupIds = useMemo(() => groups.map((g) => g.id), [groups]);

  // Recipes the current user may see. Filtered here rather than in the
  // listener, so a change of groups or role re-filters the loaded recipes
  // instead of re-subscribing to the whole collection (Tech-Check K1).
  // Guests get an already filtered list from getGuestRecipes.
  const currentUserId = currentUser?.id;
  const isGuestUser = !!currentUser?.isGuest;
  const isAdminUser = currentUser?.role === 'admin';
  const recipes = useMemo(() => (
    isGuestUser
      ? allRecipes
      : filterVisibleRecipes(allRecipes, { userId: currentUserId, isAdmin: isAdminUser, userGroupIds })
  ), [allRecipes, isGuestUser, currentUserId, isAdminUser, userGroupIds]);

  // Private lists the current user can manage recipes in
  const privateListsForUser = useMemo(() => groups.filter(
    g => g.type === 'private' && (g.ownerId === currentUser?.id || (Array.isArray(g.memberIds) && g.memberIds.includes(currentUser?.id)))
  ), [groups, currentUser?.id]);

  // Rezepte, Menüs und Listen schreibt erst die Rolle „Bearbeiten“ (isEditOrAdmin in firestore.rules). Wer nur lesen
  // darf, bekommt die Knöpfe dafür gar nicht erst, das Speichern scheiterte sonst (Tech-Check P55).
  const darfAnlegen = canEditRecipes(currentUser);

  // Listen, in die der Anwender manuell Rezepte legen darf (Rechtsswipe, Rezeptformular).
  // "Für dich entdeckt" wird ausschließlich systemseitig befüllt.
  const manuallyAssignableLists = useMemo(
    () => (darfAnlegen ? privateListsForUser.filter((g) => !isFuerDichEntdecktList(g)) : []),
    [privateListsForUser, darfAnlegen]
  );

  // Name of the currently selected private list filter (if any).
  // Falls back to the single selectedPrivateList from the search overlay when no group filter is set.
  // Systemlisten wie „Für dich entdeckt“ in der geltenden Sprache, eigene Namen übersetzt (useListenName, PR 6u).
  const activePrivateListName = useMemo(() => {
    const anzeigeName = (id) => {
      const gruppe = groups.find(g => g.id === id);
      return gruppe ? listenName(gruppe) : undefined;
    };
    if (recipeFilters.selectedGroup) {
      return anzeigeName(recipeFilters.selectedGroup);
    }
    if (recipeFilters.selectedPrivateLists.length === 1) {
      return anzeigeName(recipeFilters.selectedPrivateLists[0]);
    }
    return undefined;
  }, [groups, recipeFilters.selectedGroup, recipeFilters.selectedPrivateLists, listenName]);

  const bottomNavActiveKey = useMemo(() => getBottomNavActiveKey(currentView), [currentView]);
  const bottomNavBehavior = useMemo(() => getBottomNavBehavior(currentView), [currentView]);
  const showBottomNav = Boolean(currentUser?.startseite)
    && !isFormOpen
    && !isTutorialFormOpen
    && !isMenuFormOpen
    && !isPrivateListSettingsTabOpen
    && !selectedRecipe
    && !selectedMenu
    && !isKuechePersonalDataOpen;
  const bottomNavTabs = useMemo(
    () => BOTTOM_NAV_TABS
      .filter((tab) => tab.view !== 'startseite' || currentUser?.startseite)
      .map((tab) => ({ ...tab, label: tBereiche(tab.textKey) })),
    [currentUser?.startseite, tBereiche]
  );
  const followRequestCount = useFollowRequestCount(
    currentUser?.id,
    Boolean(currentUser?.follow) && !currentUser?.isGuest,
  );
  const bottomNavBadgeCounts = useMemo(
    () => ({ recipes: pendingReviewRecipes.length, chef: followRequestCount }),
    [pendingReviewRecipes.length, followRequestCount]
  );

  // Mirrors the pending-review-imports count onto the installed app's home
  // screen/taskbar icon via the Badging API, so it's visible even when the
  // app isn't open (see AppReviewRecipesSync above for how pendingReviewRecipes
  // is populated from the import queue).
  useEffect(() => {
    updateAppBadge(pendingReviewRecipes.length);
  }, [pendingReviewRecipes.length]);
  const appBottomNavStyle = useMemo(() => ({
    '--bottom-nav-offset': showBottomNav && isBottomNavVisible ? 'var(--bottom-nav-height)' : '0px',
    '--bottom-spacing': showBottomNav && isBottomNavVisible ? 'calc(var(--bottom-nav-height) + 16px)' : '0px',
  }), [showBottomNav, isBottomNavVisible]);

  // Recipes belonging to the currently selected group before cuisine/author/list filters
  const selectedGroupUnfilteredRecipes = useMemo(() => {
    if (!selectedGroup) return [];
    if (selectedGroup.type === 'public') {
      // Public group shows recipes explicitly assigned to it, recipes with no group,
      // or recipes that have been published to the public list
      return recipes.filter((r) => r.groupId === selectedGroup.id || !r.groupId || r.publishedToPublic);
    }

    const groupRecipeIds = Array.isArray(selectedGroup.recipeIds) ? selectedGroup.recipeIds : [];
    const groupFilteredRecipes = recipes.filter((r) => r.groupId === selectedGroup.id || groupRecipeIds.includes(r.id));

    return groupFilteredRecipes.filter((recipe) =>
      matchesDraftFilter(recipe, recipeFilters.showDrafts)
    );
  }, [recipes, selectedGroup, recipeFilters.showDrafts]);

  // Recipes belonging to the currently selected group
  const selectedGroupRecipes = useMemo(() => {
    if (!selectedGroup) return [];

    return selectedGroupUnfilteredRecipes.filter((recipe) =>
      matchesCuisineFilter(recipe, recipeFilters.selectedCuisines, cuisineGroups) &&
      matchesMealCategoryFilter(recipe, recipeFilters.selectedCategories) &&
      matchesAuthorFilter(recipe, recipeFilters.selectedAuthors) &&
      matchesSeasonalFilter(recipe, showSeasonalOnly, seasonMatrixEntries, nutritionReferenceRows) &&
      (
        selectedGroup.type === 'private' ||
        matchesPrivateListsFilter(recipe, recipeFilters.selectedPrivateLists, groups)
      )
    );
  }, [selectedGroupUnfilteredRecipes, selectedGroup, recipeFilters.selectedCuisines, recipeFilters.selectedCategories, recipeFilters.selectedAuthors, recipeFilters.selectedPrivateLists, cuisineGroups, groups, showSeasonalOnly, seasonMatrixEntries, nutritionReferenceRows]);

  // Detect share URL: #share/:shareId or /share/:shareId (pathname)
  const getShareIdFromHash = () => {
    const hash = window.location.hash;
    const hashMatch = hash.match(/^#share\/(.+)$/);
    if (hashMatch) return hashMatch[1];
    const pathMatch = window.location.pathname.match(/^\/share\/(.+)$/);
    return pathMatch ? pathMatch[1] : null;
  };

  const [sharePageId, setSharePageId] = useState(() => getShareIdFromHash());

  // Detect menu share URL: #menu-share/:shareId or /menu-share/:shareId (pathname)
  const getMenuShareIdFromHash = () => {
    const hash = window.location.hash;
    const hashMatch = hash.match(/^#menu-share\/(.+)$/);
    if (hashMatch) return hashMatch[1];
    const pathMatch = window.location.pathname.match(/^\/menu-share\/(.+)$/);
    return pathMatch ? pathMatch[1] : null;
  };

  const [menuSharePageId, setMenuSharePageId] = useState(() => getMenuShareIdFromHash());

  // Persönlicher Wichtel-Link: /wichteln/:rundeId/:token oder #wichteln/... (ohne Login)
  const [wichtelLink, setWichtelLink] = useState(() => parseWichtelLink(window.location));

  // Direktlink /wichteln für Organisatoren: öffnet nach der Anmeldung Events > Wichteln.
  // Der Pfad bleibt bis dahin in der Adresse (übersteht so ein Neuladen auf der
  // Anmeldeseite) und wird beim Öffnen auf / zurückgesetzt, siehe Effekt unten.
  const [wichtelSeiteAngefragt, setWichtelSeiteAngefragt] = useState(
    () => istWichtelSeitenPfad(window.location.pathname)
  );

  useEffect(() => {
    const handleHashChange = () => {
      setSharePageId(getShareIdFromHash());
      setMenuSharePageId(getMenuShareIdFromHash());
      setWichtelLink(parseWichtelLink(window.location));
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Set up Firebase auth state observer
  useEffect(() => {
    let cancelled = false;
    const unsubscribe = onAuthStateChange((user) => {
      const applyAuthState = async () => {
        if (cancelled) return;

        if (!user) {
          setCurrentUser(null);
          setCurrentView(getInitialViewForUser(null));
          setAuthLoading(false);
          return;
        }

        let effectiveUser = user;
        try {
          const permissionsMap = await getRolePermissions();
          if (cancelled) return;
          effectiveUser = applyRolePermissionsToUser(user, permissionsMap);
        } catch (error) {
          console.error('Error loading role permissions during auth initialization:', error);
        }

        if (cancelled) return;
        setCurrentUser(effectiveUser);
        setCurrentView(getInitialViewForUser(effectiveUser));
        if (effectiveUser.requiresPasswordChange) {
          setRequiresPasswordChange(true);
        }
        setAuthView('login');
        setAuthLoading(false);
      };

      applyAuthState();
    });
    
    // Cleanup subscription on unmount
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  // Load all users when current user is authenticated (for admin features)
  useEffect(() => {
    if (currentUser) {
      const loadUsers = async () => {
        const users = await getUsers();
        setAllUsers(users);
        // Admins see full profiles: fill in public profiles for users that
        // predate the syncPublicProfile Cloud Function, so other users see
        // their names (see ensurePublicProfiles in userManagement.js).
        if (currentUser.role === 'admin') {
          ensurePublicProfiles(users);
        }
      };
      loadUsers();
    }
  }, [currentUser]);

  // Finish restoring an involuntary restart (see utils/sessionRestore.js):
  // getInitialViewForUser() already put us in the right view at first render,
  // this reopens the recipe that was on screen and restores the scroll
  // position. Waits for recipesLoaded because the recipe is stored by id and
  // has to be resolved against the list the user is actually allowed to see -
  // an id that no longer resolves (deleted, access revoked) simply leaves the
  // view as it is. Runs at most once per app start.
  const recoveryRestoredRef = useRef(false);
  const cancelRecoveryScrollRef = useRef(null);
  useEffect(() => {
    if (recoveryRestoredRef.current || !recoverySnapshot) return;
    if (!currentUser || !recipesLoaded) return;
    recoveryRestoredRef.current = true;

    const { recipeId, scrollY } = recoverySnapshot;
    if (recipeId) {
      const recipe = recipes.find((r) => r.id === recipeId);
      if (recipe) setSelectedRecipe(recipe);
    }
    // Not a plain scrollTo: the view being restored is code-split, so the
    // Suspense fallback is still on screen at this point and the document is
    // nowhere near its final height. restoreScrollPosition keeps trying
    // while it grows - see utils/sessionRestore.js. Its canceller is kept in
    // a ref rather than returned as this effect's cleanup: the effect re-runs
    // on every recipes update (Firestore pushes several right after boot),
    // and a cleanup would abort the restore that's still in progress.
    cancelRecoveryScrollRef.current = restoreScrollPosition(scrollY);
  }, [currentUser, recipesLoaded, recipes]);

  useEffect(() => () => {
    if (cancelRecoveryScrollRef.current) cancelRecoveryScrollRef.current();
  }, []);

  // Record where the user is, so the next involuntary restart can return
  // here. Kept in a ref so the scroll listener below doesn't have to be
  // re-registered on every navigation.
  const sessionStateRef = useRef({ view: 'recipes', recipeId: null });
  sessionStateRef.current = {
    view: currentView,
    recipeId: selectedRecipe?.id || null,
  };

  useEffect(() => {
    if (!currentUser) return undefined;
    // rAF so the scroll position read here is the one *after* this
    // navigation's own scroll changes have been applied, not the outgoing
    // view's.
    const frame = requestAnimationFrame(() => {
      saveSessionSnapshot({ ...sessionStateRef.current, scrollY: window.scrollY });
    });
    return () => cancelAnimationFrame(frame);
  }, [currentUser, currentView, selectedRecipe]);

  useEffect(() => {
    if (!currentUser) return undefined;
    return trackSessionScroll(() => sessionStateRef.current);
  }, [currentUser]);

  // Load role permissions and apply effective fotoscan/webimport to currentUser
  useEffect(() => {
    if (!currentUser?.id) return;
    let cancelled = false;
    const applyRolePermissions = async () => {
      const perms = await getRolePermissions();
      if (cancelled) return;
      setCurrentUser(prev => {
        if (!prev || prev.id !== currentUser.id) return prev;
        return applyRolePermissionsToUser(prev, perms);
      });
    };
    applyRolePermissions();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id, currentUser?.role]);

  useEffect(() => {
    if (!currentUser?.id) return undefined;
    let cancelled = false;
    const loadOnboardingSettings = async () => {
      const active = await getOnboardingTestmodeActive();
      if (!cancelled) setOnboardingTestmodeActive(active);
    };
    loadOnboardingSettings();
    return () => { cancelled = true; };
  }, [currentUser?.id]);

  // Apply favicon settings on mount
  useEffect(() => {
    if (!currentUser) return;
    const loadFavicon = async () => {
      await applyFaviconSettings();
    };
    loadFavicon();
  }, [currentUser]);

  // Initialise push notification permission and register FCM token for the
  // current user.  Runs once when a real (non-guest) user logs in.
  useEffect(() => {
    if (!currentUser?.id || currentUser.isGuest) return;
    let foregroundUnsubscribe = () => {};
    const handleVisibleAgain = () => {
      if (document.visibilityState === 'visible') updateMessagingServiceWorker();
    };
    const initPush = async () => {
      try {
        const token = await requestNotificationPermission();
        if (token) {
          await saveFcmToken(currentUser.id, token);
        }
        foregroundUnsubscribe = setupForegroundMessageListener();
        document.addEventListener('visibilitychange', handleVisibleAgain);
      } catch (err) {
        // Push notifications are optional – never break the main app
        console.warn('pushNotifications: init failed', err);
      }
    };
    initPush();
    return () => {
      foregroundUnsubscribe();
      document.removeEventListener('visibilitychange', handleVisibleAgain);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id]);

  // Apply tile size preference on mount
  useEffect(() => {
    applyTileSizePreference();
  }, []);

  // Apply dark mode preference on mount
  useEffect(() => {
    applyDarkModePreference();
  }, []);

  // Load cuisine groups for hierarchical filter expansion
  useEffect(() => {
    getCustomLists().then(lists => {
      setCuisineGroups(lists.cuisineGroups || []);
      setCuisineTypes(lists.cuisineTypes || []);
      setMealCategories(lists.mealCategories || []);
    }).catch(() => {
      setCuisineGroups([]);
      setCuisineTypes([]);
      setMealCategories([]);
    });
    // Übersetzungen der Auswahllisten (Mehrsprachigkeit PR 5); ohne sie bleibt alles im Original
    getListenUebersetzungen().then(setzeListenUebersetzungen).catch(() => setzeListenUebersetzungen(null));
  }, [setzeListenUebersetzungen]);

  // Detect Web Share Target: read shared data from IndexedDB when URL param is present
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.has('share-target')) {
      window.history.replaceState({}, '', window.location.pathname + window.location.hash);
      readSharedDataFromDB().then((data) => {
        const hasContent = data.images.length > 0 || data.title || data.text || data.url;
        if (hasContent) {
          setSharedData(data);
        }
      });
    }
  }, []);

  // Show Universal Import Modal once user is authenticated and shared data is available
  useEffect(() => {
    const hasContent = sharedData.images.length > 0 || sharedData.title || sharedData.text || sharedData.url;
    if (currentUser && hasContent) {
      setShowUniversalImport(true);
    }
  }, [currentUser, sharedData]);

  // Once currentUser is loaded, process pending webimport URL
  useEffect(() => {
    if (!pendingWebimportUrl) return;
    if (!currentUser) return; // wait for login

    if (currentUser.webimport) {
      // User has webimport permission: open form with WebImport modal
      setWebimportDeeplink(pendingWebimportUrl);
    }
    if (initialWebimportAuthorRef.current) {
      setWebimportAuthorId(initialWebimportAuthorRef.current);
      initialWebimportAuthorRef.current = '';
    }
    // Always open the form (webimport URL is shown in modal if permission exists)
    try {
      sessionStorage.removeItem(PENDING_WEBIMPORT_URL_STORAGE_KEY);
      sessionStorage.removeItem(PENDING_WEBIMPORT_AUTHOR_STORAGE_KEY);
    } catch {
      // Ignore storage errors (e.g. restricted environments)
    }
    setPendingWebimportUrl(null); // consume it so it doesn't trigger again
    setEditingRecipe(null);
    setSelectedRecipe(null);
    setIsCreatingVersion(false);
    setIsFormOpen(true);
  }, [currentUser, pendingWebimportUrl]);

  // Once currentUser is loaded, jump to the Events view so the pending
  // event-reminder ID (read on mount) can be resolved to the consumption form.
  useEffect(() => {
    if (!pendingEventReminderId) return;
    if (!currentUser) return; // wait for login
    setCurrentView('events');
  }, [currentUser, pendingEventReminderId]);

  // Direktlink /wichteln: Sobald jemand angemeldet ist, Events öffnen; EventsPage startet
  // direkt auf der Wichtel-Seite und meldet die Anfrage als erledigt
  // (onPendingWichtelSeiteHandled). Die Adresse geht zurück auf /, damit ein späteres
  // Neuladen nicht wieder dort landet (wie bei den anderen Direktlinks der App).
  useEffect(() => {
    if (!wichtelSeiteAngefragt) return;
    if (!currentUser) return; // wait for login
    if (istWichtelSeitenPfad(window.location.pathname)) {
      window.history.replaceState({}, '', `/${window.location.search}${window.location.hash}`);
    }
    setCurrentView('events');
  }, [currentUser, wichtelSeiteAngefragt]);

  useEffect(() => {
    const container = 'serviceWorker' in navigator ? navigator.serviceWorker : null;
    const handleMessage = (event) => {
      if (event.data?.type === 'OPEN_NETWORK') setOpenNetworkRequested(true);
    };
    container?.addEventListener('message', handleMessage);
    return () => container?.removeEventListener('message', handleMessage);
  }, []);

  // Once the user is loaded, switch to Chefkoch; Kueche opens the network page
  // and clears the request (onNetworkOpened).
  useEffect(() => {
    if (!openNetworkRequested || !currentUser) return;
    handleViewChange('kueche');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser, openNetworkRequested]);

  // A tap on a background-import push notification usually lands on an app
  // that was paused in the background: its review queue is the state from
  // before the pause (or from the offline cache), and the Firestore listener
  // needs a moment to deliver the finished import. Wait that long for the
  // tapped recipe instead of falling back to whatever else happens to be
  // pending.
  const [reviewImportWaitExpired, setReviewImportWaitExpired] = useState(false);
  useEffect(() => {
    setReviewImportWaitExpired(false);
    if (!pendingReviewImport || !currentUser) return undefined;
    const timer = setTimeout(() => setReviewImportWaitExpired(true), REVIEW_IMPORT_WAIT_MS);
    return () => clearTimeout(timer);
  }, [currentUser?.id, pendingReviewImport]);

  // Once currentUser and the pending-review queue are loaded, jump straight
  // to the recipe review triggered by tapping a background-import-ready push
  // notification (see public/firebase-messaging-sw.js).
  useEffect(() => {
    if (!pendingReviewImport) return;
    if (!currentUser) return; // wait for login
    // The notification carries the id of the finished import; open exactly that
    // recipe. Falls back to the first pending one (flag '1' from older
    // notifications, or a recipe that still hasn't shown up once the wait
    // above is over).
    const targetRecipe = pendingReviewRecipes.find((r) => r.id === pendingReviewImport);
    const waitingForRecipe = !targetRecipe && (
      (pendingReviewImport !== '1' && !reviewImportWaitExpired) || // wait for the listener
      (pendingReviewImport === '1' && pendingReviewRecipes.length === 0) // wait for the queue to load
    );
    if (waitingForRecipe) {
      // Don't leave the user on whatever page the app was paused on: go to
      // the recipe overview right away (the banner says the recipe is coming)
      // and force Firestore to reconnect instead of waiting for it to notice
      // that its connection died in the background. A form with input of its
      // own is left alone, see below.
      if (reviewImportParkedRef.current !== pendingReviewImport) {
        reviewImportParkedRef.current = pendingReviewImport;
        appendPushLog('Warte auf Rezept, Verbindung neu aufbauen', pendingReviewImport);
        reconnectFirestore();
        if (!isFormOpen) handleViewChange('recipes');
      }
      return;
    }
    // An open form is only replaced when it is itself the review of another
    // pending import (the auto-review below opens those on its own, so this is
    // the usual case) — that recipe stays in the queue. Any other form
    // (a new recipe, an edit) keeps its unsaved input: the tap waits until it
    // is closed (isFormOpen is a dependency).
    if (isFormOpen && !editingRecipe?.isTemp) {
      if (!reviewImportWaitingForFormRef.current) {
        reviewImportWaitingForFormRef.current = true;
        appendPushLog('Warte auf Schließen des Formulars', editingRecipe?.title || 'neues Rezept');
      }
      return;
    }
    reviewImportWaitingForFormRef.current = false;
    if (targetRecipe) {
      appendPushLog('Prüf-Rezept geöffnet', `${targetRecipe.id} – ${targetRecipe.title || ''}`);
      handleViewChange('recipes');
      handleReviewTempRecipe(targetRecipe);
    } else {
      appendPushLog(
        'Rezept nicht im Prüf-Stapel, Rückfall',
        `${pendingReviewImport}; wartend: ${pendingReviewRecipes.map((r) => r.id).join(', ') || 'keins'}`
      );
      handleNavigateToRecipesOverview();
    }
    reviewImportParkedRef.current = null;
    setPendingReviewImport(null);
    try {
      sessionStorage.removeItem(PENDING_REVIEW_IMPORT_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser, pendingReviewImport, pendingReviewRecipes, reviewImportWaitExpired, isFormOpen]);

  // Tapping a background-import notification while the app is already running
  // (e.g. an installed PWA paused in the background) reaches the page two
  // ways, whichever iOS delivers: the service worker posts the id
  // (REVIEW_IMPORT), and it also leaves it in Cache Storage, read here once
  // the page is visible again (src/utils/pushTapHandoff.js). A cold start
  // arrives as ?reviewImport=<id>, handled when the state above is initialised.
  useEffect(() => {
    const acceptReviewImport = (recipeId, via) => {
      appendPushLog(`App erhält Tipp (${via})`, recipeId);
      try {
        sessionStorage.setItem(PENDING_REVIEW_IMPORT_STORAGE_KEY, recipeId);
      } catch {
        // Ignore storage errors
      }
      setPendingReviewImport(recipeId);
    };
    const checkHandoff = () => {
      if (document.visibilityState === 'hidden') return;
      takePendingReviewImport().then((recipeId) => {
        if (recipeId) acceptReviewImport(recipeId, 'Ablage');
      });
    };
    const handleServiceWorkerMessage = (event) => {
      if (event.data?.type !== 'REVIEW_IMPORT') return;
      // Same tap as the stored handoff: consume it so it doesn't fire again.
      takePendingReviewImport();
      acceptReviewImport(event.data.recipeId || '1', 'Nachricht');
    };
    if (reviewImportFromUrlRef.current) {
      appendPushLog('App erhält Tipp (Start-URL)', reviewImportFromUrlRef.current);
      // The URL already carries this tap; drop its stored copy.
      takePendingReviewImport();
    } else {
      checkHandoff();
    }
    document.addEventListener('visibilitychange', checkHandoff);
    window.addEventListener('focus', checkHandoff);
    window.addEventListener('pageshow', checkHandoff);
    const container = 'serviceWorker' in navigator ? navigator.serviceWorker : null;
    container?.addEventListener('message', handleServiceWorkerMessage);
    return () => {
      document.removeEventListener('visibilitychange', checkHandoff);
      window.removeEventListener('focus', checkHandoff);
      window.removeEventListener('pageshow', checkHandoff);
      container?.removeEventListener('message', handleServiceWorkerMessage);
    };
  }, []);

  // Ensure the system-wide public group exists and store its ID
  useEffect(() => {
    if (!currentUser) return;
    ensurePublicGroup().then((id) => setPublicGroupId(id)).catch((err) => {
      console.error('Error ensuring public group:', err);
    });
  }, [currentUser]);

  // Set up real-time listener for recipes from Firestore.
  // Subscribes once per signed-in user: the query reads the whole collection,
  // so every re-subscription can cost a full read. Visibility is applied in
  // the `recipes` memo above.
  useEffect(() => {
    if (!currentUserId) return;

    // Anonymous guests may not read /recipes directly (firestore.rules); the
    // server hands them only the recipes they may see. No live updates.
    if (isGuestUser) {
      return loadGuestRecipes((recipesForGuest) => {
        setAllRecipes(recipesForGuest);
        setRecipesLoaded(true);
      });
    }

    const unsubscribe = subscribeToRecipes((recipesFromFirestore) => {
      setAllRecipes(recipesFromFirestore);
      setRecipesLoaded(true);
    });

    return () => unsubscribe();
  }, [currentUserId, isGuestUser]);

  // Set up real-time listener for tutorials (linked technique videos) -
  // a flat, app-wide collection like faqs, not scoped per group.
  useEffect(() => {
    if (!currentUser) return;

    const unsubscribe = subscribeToTutorials(setTutorials);

    return () => unsubscribe();
  }, [currentUser]);

  // Migrate old global favorites to user-specific favorites (one-time migration).
  // Once per user and session: the check reads the user document, and
  // `recipes` changes on every recipe update and favorite toggle.
  useEffect(() => {
    if (currentUserId && recipesLoaded && recipes.length > 0
        && favoritesMigrationCheckedFor.current !== currentUserId) {
      favoritesMigrationCheckedFor.current = currentUserId;
      migrateGlobalFavorites(currentUserId, recipes);
    }
  }, [currentUserId, recipesLoaded, recipes]);

  // Keep selectedRecipe in sync with Firestore updates (e.g. background nutrition calculation)
  // selectedRecipe is intentionally omitted from deps to avoid infinite loops:
  // the effect reads selectedRecipe only to compare IDs and is driven by recipes changes.
  useEffect(() => {
    if (selectedRecipe) {
      const updated = recipes.find(r => r.id === selectedRecipe.id);
      if (updated) {
        setSelectedRecipe(updated);
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipes]);

  // Set up real-time listener for menus from Firestore
  useEffect(() => {
    if (!currentUser) return;

    const unsubscribe = subscribeToMenus(
      currentUser.id,
      currentUser.role === 'admin',
      (menusFromFirestore) => {
        setMenus(menusFromFirestore);
      }
    );

    return () => unsubscribe();
  }, [currentUser]);

  // Set up real-time listener for groups from Firestore
  useEffect(() => {
    setGroupsLoading(true);
    if (!currentUser) return;

    const unsubscribe = subscribeToGroups(currentUser.id, (groupsFromFirestore) => {
      // "Für dich entdeckt" hängt an derselben Berechtigung wie die Startseiten-Kachel
      setGroups(filterFuerDichEntdecktGroups(groupsFromFirestore, currentUser.fuerDichEntdeckt));
      setGroupsLoading(false);
    });

    return () => unsubscribe();
  }, [currentUser]);

  // Persönliche Liste "Für dich entdeckt" anlegen bzw. ihre Zielliste mit der
  // Alltagsklassiker-Liste aus den Einstellungen abgleichen (nur mit Berechtigung).
  const fuerDichEntdecktSyncRef = useRef(false);
  useEffect(() => {
    if (groupsLoading || !currentUser?.fuerDichEntdeckt || fuerDichEntdecktSyncRef.current) return;
    if (planFuerDichEntdecktSync(groups, currentUser).action === 'none') return;
    fuerDichEntdecktSyncRef.current = true;
    syncFuerDichEntdecktList(groups, currentUser)
      .catch((error) => console.error('Fehler beim Anlegen der Liste "Für dich entdeckt":', error))
      .finally(() => { fuerDichEntdecktSyncRef.current = false; });
  }, [groups, groupsLoading, currentUser]);

  // Set up real-time listener for the current user's events from Firestore.
  useEffect(() => {
    if (!currentUser) return undefined;
    const unsubscribe = subscribeToEvents(currentUser.id, (eventsFromFirestore) => {
      setEvents(eventsFromFirestore);
      setEventsLoaded(true);
    });
    return () => unsubscribe();
  }, [currentUser]);

  // Admins additionally see every user's events (see EventsPage's admin view).
  useEffect(() => {
    if (currentUser?.role !== 'admin') return undefined;
    const unsubscribe = subscribeToAllEvents((eventsFromFirestore) => {
      setAllEvents(eventsFromFirestore);
      setAllEventsLoaded(true);
    });
    return () => unsubscribe();
  }, [currentUser?.role]);

  // Set up real-time listener for the current user's guest profiles from Firestore.
  useEffect(() => {
    if (!currentUser) return undefined;
    const unsubscribe = subscribeToGuestProfiles(currentUser.id, (profilesFromFirestore) => {
      setGuestProfiles(profilesFromFirestore);
      setGuestProfilesLoaded(true);
    });
    return () => unsubscribe();
  }, [currentUser]);

  // Admins additionally see every user's guest profiles.
  useEffect(() => {
    if (currentUser?.role !== 'admin') return undefined;
    const unsubscribe = subscribeToAllGuestProfiles((profilesFromFirestore) => {
      setAllGuestProfiles(profilesFromFirestore);
      setAllGuestProfilesLoaded(true);
    });
    return () => unsubscribe();
  }, [currentUser?.role]);

  // Set up real-time listener for the shared custom-drinks library (every user's
  // drinks, merged), used across the Events module (EventForm, GuestManagementPage,
  // DrinkManagementPage, MenuForm's Drinks section).
  useEffect(() => {
    if (!currentUser) return undefined;
    const unsubscribe = subscribeToAllCustomDrinks((drinksFromFirestore) => {
      setCustomDrinks(drinksFromFirestore);
      setCustomDrinksLoaded(true);
    });
    return () => unsubscribe();
  }, [currentUser]);

  const handleStartseiteCarouselsLoadedChange = useCallback((ready) => {
    setStartseiteCarouselsLoaded(ready);
  }, []);

  // Latch initialStartseiteReady once, the first time everything the initial
  // "startseite" landing view needs has finished loading. Users who don't
  // land on the start page (currentUser.startseite is off), and cases where
  // something else (a deep link into the recipe form, an event reminder,
  // settings, ...) takes over before Startseite ever finishes loading, latch
  // it immediately instead — there's nothing left to wait for in that case.
  useEffect(() => {
    if (initialStartseiteReady || !currentUser) return;
    const startseiteVisible = currentView === 'startseite'
      && !isSettingsOpen && !selectedRecipe && !isFormOpen && !selectedMenu && !isMenuFormOpen;
    if (!currentUser.startseite || !startseiteVisible) {
      setInitialStartseiteReady(true);
      return;
    }
    if (!groupsLoading && recipesLoaded && startseiteCarouselsLoaded) {
      setInitialStartseiteReady(true);
    }
  }, [
    currentUser, currentView, isSettingsOpen, selectedRecipe, isFormOpen, selectedMenu, isMenuFormOpen,
    groupsLoading, recipesLoaded, startseiteCarouselsLoaded, initialStartseiteReady,
  ]);

  // Keep the splash screen mounted just long enough to play its exit
  // transition (fade + slight scale-out) once initialStartseiteReady latches,
  // instead of cutting it away instantly. Duration matches the CSS transition
  // on .splash-screen in SplashScreen.css.
  useEffect(() => {
    if (!initialStartseiteReady || splashDismissed) return undefined;
    const SPLASH_EXIT_DURATION_MS = 380;
    const timer = setTimeout(() => setSplashDismissed(true), SPLASH_EXIT_DURATION_MS);
    return () => clearTimeout(timer);
  }, [initialStartseiteReady, splashDismissed]);

  // Remembers which Kochatelier list/view a recipe was opened from (null for other origins)
  const [atelierRestoreState, setAtelierRestoreState] = useState(null);

  const handleSelectRecipe = (recipe, atelierOrigin) => {
    // Save scroll position when opening a recipe from the recipe list (not from a menu)
    if (!selectedMenu) {
      recipeListScrollPositionRef.current = window.scrollY;
      shouldRestoreRecipeListScrollRef.current = true;
    }
    // Opened from a card: its image morphs into the detail image (V3)
    openRecipeWithTransition(() => {
      setAtelierRestoreState(
        atelierOrigin && typeof atelierOrigin === 'object' && atelierOrigin.listId ? atelierOrigin : null
      );
      setSelectedRecipe(recipe);
    });
    if (recipe && currentUser) {
      logRecipeCall(currentUser, recipe);
    }
  };

  // Ein Tipp auf den Topf im Ablauf eines Menüs (MenueAblauf)
  const handleKochmodusAusAblauf = ({ rezept, ...ziel }) => {
    ablaufWeg.gehe({ ...ziel, rezeptId: rezept.id });
    setAtelierRestoreState(null);
    setSelectedRecipe(rezept);
    // Beim Kochen nach dem Ablauf öffnet man dasselbe Rezept viele Male, als Aufruf zählt das nur einmal
    if (currentUser && !ausAblaufGezaehltRef.current.has(rezept.id)) {
      ausAblaufGezaehltRef.current.add(rezept.id);
      logRecipeCall(currentUser, rezept);
    }
  };

  const handleBackFromRecipeDetail = () => {
    // Clear selected recipe to go back to either MenuDetail or RecipeList
    setSelectedRecipe(null);
    // selectedMenu state is preserved, so if it's set, we'll return to MenuDetail
  };

  // Restore recipe list scroll position after returning from recipe detail.
  // Skip restoration when isFormOpen is true: this happens when handleEditRecipe
  // calls setSelectedRecipe(null) while simultaneously opening the form, and we
  // must not clear the saved position in that case so it can still be restored
  // once the user fully returns to the recipe list.
  useLayoutEffect(() => {
    if (!selectedRecipe && !isFormOpen && shouldRestoreRecipeListScrollRef.current) {
      shouldRestoreRecipeListScrollRef.current = false;
      // Synchronous, before the browser paints: the overview stays mounted
      // behind the detail view (see isRecipeOverviewBase), so its full height
      // is already in the DOM and there is no intermediate frame at scroll 0.
      window.scrollTo(0, recipeListScrollPositionRef.current);
    }
  }, [selectedRecipe, isFormOpen]);

  const handleAddRecipe = (groupId = null) => {
    setActiveGroupId(groupId);
    setEditingRecipe(null);
    setIsCreatingVersion(false);
    setIsFormOpen(true);
  };

  const handleAddTutorial = () => {
    setEditingTutorial(null);
    setIsTutorialFormOpen(true);
  };

  // Longpress auf einer Tutorialkarte (TutorialCard.js) - öffnet dasselbe
  // Formular, nur mit den Daten des Tutorials und der Überschrift
  // "Tutorial bearbeiten".
  const handleEditTutorial = (tutorial) => {
    setEditingTutorial(tutorial);
    setIsTutorialFormOpen(true);
  };

  const handleCancelTutorialForm = () => {
    setIsTutorialFormOpen(false);
    setEditingTutorial(null);
  };

  const handleSaveTutorial = async (tutorialData) => {
    if (editingTutorial) {
      await updateTutorial(editingTutorial.id, tutorialData);
    } else {
      await addTutorial({ ...tutorialData, createdBy: currentUser?.id });
    }
    setIsTutorialFormOpen(false);
    setEditingTutorial(null);
  };

  const handleEditRecipe = (recipe) => {
    setActiveGroupId(null);
    setEditingRecipe(recipe);
    setIsCreatingVersion(false);
    setIsFormOpen(true);
    setSelectedRecipe(null);
    // Always start the edit form at the top of the page, regardless of the
    // previous scroll position in the recipe list or recipe detail view.
    window.scrollTo(0, 0);
  };

  const handleReviewTempRecipe = (tempRecipe) => {
    // Load a pending background import into the form for full review;
    // handleSaveRecipe/handleCancelForm branch on editingRecipe.isTemp to
    // confirm (clear the flag) or discard (delete the document) it.
    setActiveGroupId(null);
    setEditingRecipe(tempRecipe);
    setIsCreatingVersion(false);
    setIsFormOpen(true);
  };

  // Whenever the recipe overview is showing (no form/detail/menu/settings open)
  // and finished background imports are waiting for review, load them into the
  // "Neues Rezept hinzufügen" form one after another — the effect re-fires once
  // handleSaveRecipe/handleCancelForm close the form again, picking up the next
  // pending recipe until none are left.
  useEffect(() => {
    const handledIds = handledTempReviewIdsRef.current;
    // Confirming/discarding a temp review closes the form (isFormOpen: false)
    // before the Firestore listener has necessarily caught up, so the just-
    // handled recipe can still be sitting in pendingReviewRecipes for one more
    // render. Skip ids we already told Firestore to confirm/delete, and drop
    // them from the tracking set once the listener catches up and removes
    // them for real, so it doesn't grow unbounded.
    for (const id of handledIds) {
      if (!pendingReviewRecipes.some((r) => r.id === id)) {
        handledIds.delete(id);
      }
    }

    const isIdleRecipesOverview =
      currentView === 'recipes' &&
      !isFormOpen &&
      !isTutorialFormOpen &&
      !selectedRecipe &&
      !selectedMenu &&
      !isSettingsOpen;

    // Only act on the transition into the idle overview (navigating in, or
    // closing the form/detail/menu/settings), not merely on pendingReviewRecipes
    // changing while the user is already sitting there — otherwise a background
    // import finishing mid-browse would yank them into the add-recipe form.
    // The next time they actually (re-)enter the overview, this fires again
    // and picks up whatever is pending then.
    // While a tapped notification waits for its recipe, it decides what opens.
    if (isIdleRecipesOverview && !wasIdleRecipesOverviewRef.current && !pendingReviewImport) {
      const nextPending = pendingReviewRecipes.find((r) => !handledIds.has(r.id));
      if (nextPending) {
        handleReviewTempRecipe(nextPending);
      }
    }
    wasIdleRecipesOverviewRef.current = isIdleRecipesOverview;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentView, isFormOpen, isTutorialFormOpen, selectedRecipe, selectedMenu, isSettingsOpen, pendingReviewRecipes]);

  const handleCreateVersion = (recipe) => {
    setEditingRecipe(recipe);
    setIsCreatingVersion(true);
    setIsDescribingVersion(Boolean(currentUser?.versionDictation));
    setVersionChangeSummary('');
    setIsFormOpen(true);
    // Mit Beschreibungs-Vorschritt bleibt das Rezept als Hintergrund des
    // Overlays stehen; ohne ihn öffnet direkt das Formular.
    if (!currentUser?.versionDictation) {
      setSelectedRecipe(null);
      // Start the new-version form at the top of the page.
      window.scrollTo(0, 0);
    }
  };

  // Vorschritt verlassen und das Formular zeigen (Rezept-Detail verschwindet).
  const handleLeaveVersionDescribe = () => {
    setIsDescribingVersion(false);
    setSelectedRecipe(null);
    window.scrollTo(0, 0);
  };

  // Beschreibung per KI einarbeiten und das Formular mit dem Ergebnis öffnen.
  // Wirft bei Fehlern, damit RecipeVersionDescribe die Meldung anzeigen kann.
  const handleApplyVersionChanges = async (description) => {
    const original = editingRecipe;
    const [{ applyRecipeVersionChanges }, { buildVersionRequest, mergeVersionChanges }] = await Promise.all([
      import('./utils/aiOcrService'),
      import('./utils/versionChanges'),
    ]);
    // Zusammenfassung in der geltenden Sprache, das Rezept bleibt deutsch (Mehrsprachigkeit PR 6q)
    const result = await applyRecipeVersionChanges(buildVersionRequest(original), description, sprache);
    setEditingRecipe(mergeVersionChanges(original, result));
    setVersionChangeSummary(result.summary || '');
    handleLeaveVersionDescribe();
  };

  const handleSaveRecipe = async (recipe) => {
    if (!currentUser) return;

    try {
      if (editingRecipe && editingRecipe.id !== undefined && !isCreatingVersion) {
        // Update existing recipe (direct edit) — also covers confirming a
        // pending background import (isTemp), which just clears the flag.
        const wasTempReview = Boolean(editingRecipe.isTemp);
        if (wasTempReview) {
          handledTempReviewIdsRef.current.add(editingRecipe.id);
        }
        const { id, selectedGroupId, ...updates } = recipe;

        // Automatically clear WhatsApp thumbnail when the default image changes,
        // so it gets regenerated from the new default image on the next share.
        // Auch, wenn das Bild wegfällt (etwa ein gespeichertes Kategoriebild, Tech-Check P34):
        // Sonst zeigte das Teilen weiter das alte Vorschaubild.
        const shouldClearThumbnail = vorschaubildVeraltet(updates.image, editingRecipe);

        // Confirming a pending background import used to go through the "Add
        // new recipe" branch below (it had no id yet), which is where group
        // assignment and the share link were applied. Now that the temp doc
        // already carries an id, this branch runs instead — so re-apply the
        // same group resolution and auto-share here for a confirmed import.
        let importGroupType;
        let importGroupId;
        const importGroupUpdates = {};
        if (wasTempReview) {
          const resolved = resolveRecipeGroupContext({
            selectedGroupId, activeGroupId, groups, publicGroupId, isCreatingVersion: false,
          });
          importGroupId = resolved.groupId;
          importGroupType = resolved.groupType;
          if (importGroupId) {
            importGroupUpdates.groupId = importGroupId;
            importGroupUpdates.groupType = importGroupType;
            if (resolved.autoPublish) {
              importGroupUpdates.publishedToPublic = true;
            }
          }
        }

        // Im Formular geleerte Felder (portionen, kochdauer, sourceUrl, notizen) löschen,
        // sonst bliebe der alte Wert stehen - auch beim Bestätigen eines Imports.
        const geleerteFelder = geleerteFelderZumLoeschen(editingRecipe, updates);

        await updateRecipeInFirestore(
          id,
          {
            ...updates,
            ...importGroupUpdates,
            ...(shouldClearThumbnail ? { imageThumbnail: deleteField() } : {}),
            // isTemp, kulinarikVorschlag und importSource dienen nur dem Import
            ...importFelderZumLoeschen(editingRecipe),
            ...geleerteFelder,
          },
          editingRecipe.authorId
        );

        if (wasTempReview) {
          // Auto-share a confirmed import to generate the share link immediately,
          // mirroring "Add new recipe" — imports never go through the manual
          // sharing toggle.
          try {
            await enableRecipeSharing(id);
          } catch (shareError) {
            console.error('Error generating share link:', shareError);
          }
          if (importGroupType === 'private' && importGroupId) {
            notifyPrivateListMembers(importGroupId, id, currentUser.id, 'created');
          }
        } else {
          // Build local state: exclude Firestore sentinels so they don't end up in React state
          const nextSelectedRecipe = { ...editingRecipe, ...updates };
          if (shouldClearThumbnail) {
            delete nextSelectedRecipe.imageThumbnail;
          }
          delete nextSelectedRecipe.isTemp;
          delete nextSelectedRecipe.importSource;
          Object.keys(geleerteFelder).forEach((feld) => delete nextSelectedRecipe[feld]);
          // Navigate back to the recipe detail view after a successful update
          setSelectedRecipe(nextSelectedRecipe);
        }
        // Confirming a pending background import instead returns to the recipe
        // overview, so the next queued import (if any) loads straight into the
        // form — see the auto-review effect above.
      } else {
        // Add new recipe or new version; attach groupId if created from within a group,
        // otherwise fall back to the public group (from state or from the groups subscription)
        const { selectedGroupId, ...recipeWithoutMeta } = recipe;
        const { groupId: safeGroupId, groupType, autoPublish } = resolveRecipeGroupContext({
          selectedGroupId, activeGroupId, groups, publicGroupId, isCreatingVersion,
        });
        const recipeWithGroup = safeGroupId
          ? { ...recipeWithoutMeta, groupId: safeGroupId, groupType, ...(autoPublish ? { publishedToPublic: true } : {}) }
          : recipeWithoutMeta;
        const savedRecipe = await addRecipeToFirestore(recipeWithGroup, currentUser.id);

        // Auto-share the new recipe to generate the share link immediately
        let savedRecipeWithShare = savedRecipe;
        if (savedRecipe && savedRecipe.id) {
          try {
            const shareId = await enableRecipeSharing(savedRecipe.id);
            savedRecipeWithShare = { ...savedRecipe, shareId };
          } catch (shareError) {
            console.error('Error generating share link:', shareError);
          }
        }

        // Notify other members when the recipe was created directly in a private list
        if (savedRecipe?.id && groupType === 'private' && safeGroupId) {
          notifyPrivateListMembers(safeGroupId, savedRecipe.id, currentUser.id, 'created');
        }

        setSelectedRecipe(savedRecipeWithShare);
      }
      setIsFormOpen(false);
      setEditingRecipe(null);
      setIsCreatingVersion(false);
      setActiveGroupId(null);
      setWebimportDeeplink('');
    } catch (error) {
      console.error('Error saving recipe:', error);
      zeigeHinweis(tMeldungen('fehlerRezeptSpeichern'));
    }
  };

  const handleBulkImportRecipes = async (recipes) => {
    if (!currentUser) return;

    try {
      let successCount = 0;
      const errors = [];

      for (const recipe of recipes) {
        try {
          await addRecipeToFirestore(recipe, currentUser.id);
          successCount++;
        } catch (error) {
          console.error('Error importing recipe:', recipe.title, error);
          errors.push({ title: recipe.title, error: error.message });
        }
      }

      setIsFormOpen(false);
      setEditingRecipe(null);
      setIsCreatingVersion(false);

      // Show success message with details
      if (errors.length === 0) {
        zeigeHinweis(tMeldungen('rezepteImportiert', { anzahl: successCount }));
      } else {
        const failedRecipes = errors.map(e => `- ${e.title}: ${e.error}`).join('\n');
        // Bleibt stehen: Welche Rezepte fehlen, steht nur hier
        zeigeHinweis(
          `${tMeldungen('importAbgeschlossen')}\n` +
          `${tMeldungen('rezepteImportiertKurz', { anzahl: successCount })}\n` +
          `${tMeldungen('rezepteFehlgeschlagen', { anzahl: errors.length })}\n${failedRecipes}`,
          { bleibt: true }
        );
      }
    } catch (error) {
      console.error('Error bulk importing recipes:', error);
      zeigeHinweis(tMeldungen('fehlerRezepteImportieren'));
    }
  };

  const handleDeleteRecipe = async (recipeId) => {
    if (!currentUser) return;

    try {
      await deleteRecipeFromFirestore(recipeId);
      setSelectedRecipe(null);
    } catch (error) {
      console.error('Error deleting recipe:', error);
      zeigeHinweis(tMeldungen('fehlerRezeptLoeschen'));
    }
  };

  const handlePublishRecipe = async (recipeId) => {
    if (!currentUser) return;

    try {
      await updateRecipeInFirestore(recipeId, { publishedToPublic: true, publishedAt: serverTimestamp() });
      if (selectedRecipe && selectedRecipe.id === recipeId) {
        setSelectedRecipe({ ...selectedRecipe, publishedToPublic: true });
      }
    } catch (error) {
      console.error('Error publishing recipe:', error);
      zeigeHinweis(tMeldungen('fehlerRezeptVeroeffentlichen'));
    }
  };

  const discardTempImport = (recipe) => {
    handledTempReviewIdsRef.current.add(recipe.id);
    deleteRecipeFromFirestore(recipe.id).catch((error) => {
      console.error('Error discarding temp recipe:', error);
    });
  };

  const handleCancelForm = () => {
    if (editingRecipe?.isTemp) {
      // Discarding a pending background import deletes the recipe document
      // entirely (it only ever existed as a TEMP draft): same rule as deleting
      // any other recipe (AGENTS.md, Löschaktionen) - with content the app
      // dialog asks first (see importToDiscard), an empty one goes right away.
      if (recipeHasContent(editingRecipe)) {
        setImportToDiscard(editingRecipe);
        return;
      }
      discardTempImport(editingRecipe);
    }
    closeRecipeForm();
  };

  const handleDiscardImportConfirmed = () => {
    const recipe = importToDiscard;
    setImportToDiscard(null);
    if (!recipe) return;
    discardTempImport(recipe);
    closeRecipeForm();
  };

  const closeRecipeForm = () => {
    setIsFormOpen(false);
    if (!editingRecipe?.isTemp && editingRecipe && editingRecipe.id !== undefined && !isCreatingVersion) {
      // Return to recipe detail view when canceling an edit of an existing recipe
      const recipe = recipes.find(r => r.id === editingRecipe.id) || editingRecipe;
      setSelectedRecipe(recipe);
    }
    setEditingRecipe(null);
    setIsCreatingVersion(false);
    setActiveGroupId(null);
    setWebimportDeeplink('');
    setWebimportAuthorId('');
  };

  const handleOpenSettings = () => {
    setIsSettingsOpen(true);
    setSelectedRecipe(null);
    setIsFormOpen(false);
  };

  const handleCloseSettings = () => {
    setIsSettingsOpen(false);
  };

  const handleToggleFavorite = async (recipeId) => {
    if (!currentUser) return;
    
    try {
      // Toggle in user-specific favorites storage in Firestore
      await toggleFavorite(currentUser.id, recipeId);
      
      // Trigger a re-render by updating state
      setAllRecipes((prev) => [...prev]);
      
      // Update selectedRecipe to trigger re-render if it's the one being toggled
      if (selectedRecipe && selectedRecipe.id === recipeId) {
        setSelectedRecipe({ ...selectedRecipe });
      }
    } catch (error) {
      console.error('Error toggling favorite:', error);
    }
  };

  const handleViewChange = (view, options = {}) => {
    if (view === 'appCalls') {
      setAppCallsVisibleTabs(Array.isArray(options.visibleTabs) ? options.visibleTabs : null);
      setAppCallsActiveTab(options.activeTab || 'app');
    } else if (currentView === 'appCalls') {
      setAppCallsVisibleTabs(null);
      setAppCallsActiveTab('app');
    }
    if (view === 'groups') {
      setGroupsOpenedFromStartseite(currentView === 'startseite');
    } else {
      setGroupsOpenedFromStartseite(false);
    }
    setCurrentView(view);
    setSelectedRecipe(null);
    setSelectedMenu(null);
    setSelectedGroup(null);
    setIsFormOpen(false);
    setIsMenuFormOpen(false);
    setIsSettingsOpen(false);
    setIsPrivateListSettingsTabOpen(false);
    setIsKuechePersonalDataOpen(false);
    // Reset filters when switching views
    setCategoryFilter('');
  };

  // Used specifically by the bottom nav "Kochbuch" tab and the hamburger
  // menu's "Kochbuch" item: if the user has finished background imports
  // waiting for review, jump straight into the add-recipe form (which
  // surfaces that pending-imports list) instead of the plain recipe list.
  // pendingReviewRecipes only contains imports that have finished
  // processing (see AppReviewRecipesSync / RecipeImportQueueContext's
  // reviewRecipes) — imports still queued/processing/erroring don't count,
  // since there's nothing to review yet. Other paths that navigate to the
  // recipe view (private-list links, "back" buttons) keep calling
  // handleViewChange directly and are unaffected.
  const handleNavigateToRecipesOverview = () => {
    handleViewChange('recipes');
    if (pendingReviewRecipes.length > 0) {
      // Load the pending review recipe directly instead of handleAddRecipe():
      // isFormOpen is set false (by handleViewChange above) and true (below)
      // within the same batched update, so it never actually renders as
      // false in between — the effect that swaps an empty add-form for the
      // next pending review (triggered by isFormOpen going false) would
      // never fire, leaving an empty "Rezept hinzufügen" form open until the
      // user cancels it.
      handleReviewTempRecipe(pendingReviewRecipes[0]);
    }
  };

  const handleChefkochClick = () => {
    handleViewChange('kueche');
    setKuecheOpenPersonalData(true);
  };

  useEffect(() => {
    if (!showBottomNav) return;
    setIsBottomNavVisible(bottomNavBehavior !== 'hidden');
  }, [bottomNavBehavior, showBottomNav]);

  const handleBottomNavSelect = (tab) => {
    if (!tab) return;

    const onboardingSeen = localStorage.getItem(ATELIER_ONBOARDING_KEY);
    if (
      tab.key === 'atelier'
      && (onboardingTestmodeActive || !onboardingSeen)
      && shouldShowOnboardingOverlay(currentUser, onboardingTestmodeActive)
    ) {
      setShowAtelierOnboarding(true);
      return;
    }

    if (tab.key === bottomNavActiveKey) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setIsBottomNavVisible(true);
      return;
    }

    setIsBottomNavVisible(getBottomNavBehavior(tab.view) !== 'hidden');
    if (tab.view === 'recipes') {
      handleNavigateToRecipesOverview();
    } else {
      handleViewChange(tab.view);
    }
    window.scrollTo(0, 0);
  };

  const handleAtelierOnboardingConfirm = () => {
    setShowAtelierOnboarding(false);
    handleOpenAtelierCategorySelection();
  };

  const handleAtelierCategorySelectionContinue = () => {
    setShowAtelierSwipeTrainer(true);
  };

  const handleOpenAtelier = () => {
    const atelierTab = BOTTOM_NAV_TABS.find((t) => t.key === 'atelier');
    const atelierView = atelierTab?.view || 'tagesmenu';
    setIsBottomNavVisible(getBottomNavBehavior(atelierView) !== 'hidden');
    handleViewChange(atelierView);
    window.scrollTo(0, 0);
  };

  const handleOpenInteractiveList = (listId) => {
    setAtelierRestoreState(listId ? { listId } : null);
    handleOpenAtelier();
  };

  const handleOpenAtelierCategorySelection = () => {
    const atelierSelectionView = 'atelierCategorySelection';
    setIsBottomNavVisible(getBottomNavBehavior(atelierSelectionView) !== 'hidden');
    handleViewChange(atelierSelectionView);
    window.scrollTo(0, 0);
  };

  const handleAtelierSwipeTrainerComplete = (direction) => {
    localStorage.setItem(ATELIER_ONBOARDING_KEY, 'true');
    setShowAtelierSwipeTrainer(false);
    handleOpenAtelier();
    if (direction === 'u') {
      setShowAtelierTasteIntro(true);
    }
  };

  const handleAtelierTasteIntroContinue = () => {
    setShowAtelierTasteIntro(false);
  };

  const handleOpenPrivateListRecipes = (groupId) => {
    handleViewChange('recipes');
    setRecipeFilters({
      showDrafts: 'all',
      selectedCuisines: [],
      selectedCategories: [],
      selectedAuthors: [],
      selectedPrivateLists: [],
      selectedGroup: groupId || ''
    });
  };

  const handleOpenSeasonalRecipes = () => {
    handleViewChange('seasonalRecipes');
    setRecipeFilters({
      showDrafts: 'all',
      selectedCuisines: [],
      selectedCategories: [],
      selectedAuthors: [],
      selectedPrivateLists: [],
      selectedGroup: ''
    });
    setShowFavoritesOnly(false);
    setShowSeasonalOnly(false);
    setShowRecipes(true);
    setShowTutorials(true);
    handleClearSearch();
  };

  const handleCategoryFilterChange = (category) => {
    setCategoryFilter(category);
  };

  // Menu handlers
  const handleSelectMenu = (menu) => {
    setSelectedMenu(menu);
    // Always open the menu detail view at the top, regardless of how far
    // the menu overview had been scrolled.
    window.scrollTo(0, 0);
  };

  const handleBackToMenuList = () => {
    setSelectedMenu(null);
  };

  const handleOpenMenuEvent = (eventOwnerId, eventId) => {
    if (!eventId) return;
    setMenuBeforeEventDetail(selectedMenu);
    setPendingEventDetailRequest({ ownerId: eventOwnerId, eventId });
    handleViewChange('events');
  };

  // Closing the event card that was opened from a menu's Drinks section should
  // return to that menu instead of the events overview.
  const handleCloseLinkedEventDetail = () => {
    if (!menuBeforeEventDetail) return;
    setSelectedMenu(menuBeforeEventDetail);
    setMenuBeforeEventDetail(null);
  };

  const handleAddMenu = () => {
    setEditingMenu(null);
    setIsMenuFormOpen(true);
  };

  const handleEditMenu = (menu) => {
    if (!canEditMenu(currentUser, menu)) {
      zeigeHinweis(tMeldungen('keineBerechtigungMenueBearbeiten'));
      return;
    }
    setEditingMenu(menu);
    setIsMenuFormOpen(true);
    setSelectedMenu(null);
  };

  const handleSaveMenu = async (menu) => {
    if (!currentUser) return;

    try {
      if (editingMenu) {
        // Update existing menu
        const { id, ...updates } = menu;
        await updateMenuInFirestore(id, updates);
      } else {
        // Add new menu
        await addMenuToFirestore(menu, currentUser.id);
      }
      setIsMenuFormOpen(false);
      setEditingMenu(null);
    } catch (error) {
      console.error('Error saving menu:', error);
      zeigeHinweis(tMeldungen('fehlerMenueSpeichern'));
    }
  };

  const handleDeleteMenu = async (menuId) => {
    if (!currentUser) return;

    const menu = menus.find(m => m.id === menuId);
    if (!canDeleteMenu(currentUser, menu)) {
      zeigeHinweis(tMeldungen('keineBerechtigungMenueLoeschen'));
      return;
    }

    try {
      await deleteMenuFromFirestore(menuId);
      setSelectedMenu(null);
    } catch (error) {
      console.error('Error deleting menu:', error);
      zeigeHinweis(tMeldungen('fehlerMenueLoeschen'));
    }
  };

  const handlePublishMenu = async (menuId) => {
    if (!currentUser) return;

    const menu = menus.find(m => m.id === menuId);
    if (!canEditMenu(currentUser, menu)) {
      zeigeHinweis(tMeldungen('keineBerechtigungMenueVeroeffentlichen'));
      return;
    }

    try {
      await updateMenuInFirestore(menuId, { privat: false });
      if (selectedMenu && selectedMenu.id === menuId) {
        setSelectedMenu({ ...selectedMenu, privat: false });
      }
    } catch (error) {
      console.error('Error publishing menu:', error);
      zeigeHinweis(tMeldungen('fehlerMenueVeroeffentlichen'));
    }
  };

  const handleCancelMenuForm = () => {
    setIsMenuFormOpen(false);
    setEditingMenu(null);
  };

  const handleToggleMenuFavorite = async (menuId) => {
    if (!currentUser) return;
    
    try {
      // Toggle in menu-specific favorites storage in Firestore
      await toggleMenuFavorite(currentUser.id, menuId);
      
      // Force re-render by updating state
      setMenus(prevMenus => [...prevMenus]);
      
      // Update selectedMenu if it's the one being toggled
      if (selectedMenu && selectedMenu.id === menuId) {
        setSelectedMenu({ ...selectedMenu });
      }
    } catch (error) {
      console.error('Error toggling menu favorite:', error);
    }
  };

  const handleMenuPortionCountChange = async (recipeId, portionCount) => {
    if (!selectedMenu) return;
    try {
      await updateMenuPortionCount(selectedMenu.id, recipeId, portionCount); // kommt mit `menus` zurück, auch ohne Netz (offenesMenue)
    } catch (error) {
      console.error('Error updating menu portion count:', error);
    }
  };

  // Group handlers
  const handleSelectGroup = (group) => {
    setSelectedGroup(group);
  };

  const handleBackToGroupList = () => {
    setSelectedGroup(null);
    setIsPrivateListSettingsTabOpen(false);
  };

  const handleCreateGroup = async (groupData) => {
    if (!currentUser) return;
    try {
      let targetListId = groupData.targetListId;

      // When creating an interactive list with a new target list, first create the target list
      if (groupData.listKind === 'interactive' && groupData.newTargetListName) {
        const newTargetList = await addGroupToFirestore(
          {
            name: groupData.newTargetListName,
            memberIds: groupData.memberIds,
            memberRoles: {},
            listKind: 'classic',
          },
          currentUser.id
        );
        targetListId = newTargetList.id;
      }

      // Build the interactive list data, linking it to the target list
      const interactiveListData = { ...groupData };
      delete interactiveListData.newTargetListName;
      delete interactiveListData.selfTargetList;
      if (targetListId) {
        interactiveListData.targetListId = targetListId;
      }

      const newGroup = await addGroupToFirestore(interactiveListData, currentUser.id);

      // When the list itself is chosen as its own target, update targetListId after creation
      if (groupData.listKind === 'interactive' && groupData.selfTargetList) {
        await updateGroupInFirestore(newGroup.id, { targetListId: newGroup.id });
      }
    } catch (error) {
      console.error('Error creating group:', error);
      zeigeHinweis(tMeldungen('fehlerGruppeErstellen'));
    }
  };

  const handleCreateInspirationList = async () => {
    if (!currentUser) return;
    try {
      // Load configurable names from settings
      const inspirationSettings = await getInspirationListSettings();
      const targetListName = inspirationSettings.inspirationTargetListName;
      const targetListDescription = inspirationSettings.inspirationTargetListDescription;
      const inspirationListName = inspirationSettings.inspirationListName;
      const inspirationListDescription = inspirationSettings.inspirationListDescription;

      // 1. Create classic target list
      const targetList = await addGroupToFirestore(
        {
          name: targetListName,
          ...(targetListDescription ? { description: targetListDescription } : {}),
          memberIds: [currentUser.id],
          memberRoles: {},
          listKind: 'classic',
        },
        currentUser.id
      );

      // 2. Create interactive list linked to target list
      const inspirationList = await addGroupToFirestore(
        {
          name: inspirationListName,
          ...(inspirationListDescription ? { description: inspirationListDescription } : {}),
          memberIds: [currentUser.id],
          memberRoles: {},
          listKind: 'interactive',
          targetListId: targetList.id,
        },
        currentUser.id
      );

      // 3. Set the new interactive list as the default web import list
      const result = await updateUserProfile(currentUser.id, {
        vorname: currentUser.vorname,
        nachname: currentUser.nachname,
        email: currentUser.email,
        signatureSatz: currentUser.signatureSatz || '',
        defaultWebImportListId: inspirationList.id,
        defaultEverydayClassicsListId: currentUser.defaultEverydayClassicsListId || '',
      });

      if (result.success) {
        setCurrentUser(prev => ({ ...prev, defaultWebImportListId: inspirationList.id }));
      }
    } catch (error) {
      console.error('Error creating inspiration list:', error);
      zeigeHinweis(tMeldungen('fehlerInspirationAnlegen'));
    }
  };

  const handleSelectExistingInspirationList = async (listId) => {
    if (!currentUser) return;
    try {
      // Find the selected interactive list
      const selectedList = groups.find((g) => g.id === listId);

      // Determine if the user is a member of the target list
      let everydayClassicsListId = currentUser.defaultEverydayClassicsListId || '';
      if (selectedList?.targetListId) {
        const targetList = groups.find((g) => g.id === selectedList.targetListId);
        if (targetList) {
          const targetMemberIds = Array.isArray(targetList.memberIds) ? targetList.memberIds : [];
          const allTargetMemberIds = targetList.ownerId
            ? [...new Set([targetList.ownerId, ...targetMemberIds])]
            : targetMemberIds;
          everydayClassicsListId = allTargetMemberIds.includes(currentUser.id)
            ? targetList.id
            : '';
        } else {
          everydayClassicsListId = '';
        }
      }

      const result = await updateUserProfile(currentUser.id, {
        vorname: currentUser.vorname,
        nachname: currentUser.nachname,
        email: currentUser.email,
        signatureSatz: currentUser.signatureSatz || '',
        defaultWebImportListId: listId,
        defaultEverydayClassicsListId: everydayClassicsListId,
      });

      if (result.success) {
        setCurrentUser(prev => ({
          ...prev,
          defaultWebImportListId: listId,
          defaultEverydayClassicsListId: everydayClassicsListId,
        }));
      }
    } catch (error) {
      console.error('Error selecting existing inspiration list:', error);
      zeigeHinweis(tMeldungen('fehlerInspirationHinterlegen'));
    }
  };

  const handleAssignEverydayClassicsList = async (listId) => {
    if (!currentUser) return false;
    try {
      const result = await updateUserProfile(currentUser.id, {
        vorname: currentUser.vorname,
        nachname: currentUser.nachname,
        email: currentUser.email,
        signatureSatz: currentUser.signatureSatz || '',
        defaultWebImportListId: currentUser.defaultWebImportListId || '',
        defaultEverydayClassicsListId: listId || '',
      });
      if (result.success) {
        setCurrentUser(prev => ({ ...prev, defaultEverydayClassicsListId: listId || '' }));
        return true;
      }
    } catch (error) {
      console.error('Error assigning everyday classics list:', error);
    }
    return false;
  };

  const handleUpdateGroup = async (groupId, updates) => {
    try {
      await updateGroupInFirestore(groupId, updates);
    } catch (error) {
      console.error('Error updating group:', error);
      zeigeHinweis(tMeldungen('fehlerGruppeAktualisieren'));
    }
  };

  // Läuft nach dem Undo-Fenster von GroupDetail, auch wenn die Ansicht schon verlassen wurde
  // (useUndoableDelete): darf deshalb nichts von GroupDetail voraussetzen.
  const handleRemoveGroupMember = async (groupId, userId) => {
    try {
      await removeGroupMemberInFirestore(groupId, userId);
    } catch (error) {
      console.error('Error removing group member:', error);
      zeigeHinweis(tMeldungen('fehlerGruppeAktualisieren'));
    }
  };

  const handleEditGroupProperties = async (groupId, editData) => {
    if (!currentUser) return;
    try {
      let targetListId = editData.targetListId;

      // When changing to interactive list with a new target list, first create the target list
      if (editData.listKind === 'interactive' && editData.newTargetListName) {
        const group = groups.find((g) => g.id === groupId);
        const newTargetList = await addGroupToFirestore(
          {
            name: editData.newTargetListName,
            memberIds: group ? group.memberIds : [currentUser.id],
            memberRoles: {},
            listKind: 'classic',
          },
          currentUser.id
        );
        targetListId = newTargetList.id;
      }

      const updates = { name: editData.name, listKind: editData.listKind };
      if (Object.prototype.hasOwnProperty.call(editData, 'description')) {
        updates.description = editData.description;
      }
      if (editData.listKind === 'interactive' && targetListId) {
        updates.targetListId = targetListId;
      } else {
        updates.targetListId = null;
      }
      await updateGroupInFirestore(groupId, updates);
      setSelectedGroup(prev => (prev?.id === groupId ? { ...prev, ...updates } : prev));
      setGroups(prev => prev.map(g => (g.id === groupId ? { ...g, ...updates } : g)));
    } catch (error) {
      console.error('Error editing group properties:', error);
      zeigeHinweis(tMeldungen('fehlerListeBearbeiten'));
    }
  };

  const handleDeleteGroup = async (groupId) => {
    try {
      await deleteGroupFromFirestore(groupId);
      setSelectedGroup(null);
    } catch (error) {
      console.error('Error deleting group:', error);
      zeigeHinweis(tMeldungen('fehlerGruppeLoeschen'));
    }
  };

  const handleAddRecipeToPrivateList = async (groupId, recipeId) => {
    try {
      await addRecipeToGroupInFirestore(groupId, recipeId);
      // Notify other members of the private list about the newly added recipe
      if (currentUser?.id) {
        notifyPrivateListMembers(groupId, recipeId, currentUser.id, 'added');
      }
    } catch (error) {
      console.error('Error adding recipe to private list:', error);
      zeigeHinweis(tMeldungen('fehlerListeBearbeiten'));
    }
  };

  const handleRemoveRecipeFromPrivateList = async (groupId, recipeId) => {
    try {
      await removeRecipeFromGroupInFirestore(groupId, recipeId);
    } catch (error) {
      console.error('Error removing recipe from private list:', error);
      zeigeHinweis(tMeldungen('fehlerListeBearbeiten'));
    }
  };

  // Rückfrage und Berechtigung (canMoveRecipeToPublic) prüft die Rezeptkarte, die Grenze zieht
  // darfListeWechseln in firestore.rules (Tech-Check S40)
  const handleMoveRecipeToPublic = async (recipeId) => {
    if (!currentUser || !publicGroupId) return;

    try {
      await updateRecipeInFirestore(recipeId, {
        groupId: publicGroupId,
        publishedToPublic: true,
        publishedAt: serverTimestamp(),
      });
    } catch (error) {
      console.error('Error moving recipe to public group:', error);
      zeigeHinweis(tMeldungen('fehlerListeBearbeiten'));
    }
  };

  // User authentication handlers
  const handleLogin = async (email, password) => {
    const result = await loginUser(email, password);
    if (result.success) {
      // User state will be updated by onAuthStateChange observer
      if (result.requiresPasswordChange) {
        setRequiresPasswordChange(true);
      }
    }
    return result;
  };

  const handlePasswordChanged = () => {
    setRequiresPasswordChange(false);
    // User state will be updated by onAuthStateChange observer
  };

  const handleLogout = async () => {
    // Drop the "where the user was" snapshot: after a deliberate logout there
    // is nothing to return to, and the next person on this device shouldn't
    // be dropped into the previous one's recipe.
    clearSessionSnapshot();
    await logoutUser();
    // User state will be updated by onAuthStateChange observer
    setRequiresPasswordChange(false);
  };

  const handleRegister = async (userData) => {
    const result = await registerUser(userData);
    return result;
  };

  const handleSwitchToLogin = () => {
    setAuthView('login');
  };

  const handleSwitchToRegister = () => {
    setAuthView('register');
  };

  const handleGuestLogin = async () => {
    const result = await loginAsGuest();
    // User state will be updated by onAuthStateChange observer
    return result;
  };

  const handleResetPassword = async (email) => {
    return await sendPasswordResetEmail(email);
  };

  const handleHeaderVisibilityChange = (visible) => {
    setHeaderVisible(visible);
  };

  const handleSearchChange = (term) => {
    setSearchTerm(term);
  };

  const handleApplySearch = (term) => {
    setSearchTerm(term);
    setIsMobileSearchOpen(false);
  };

  const handleClearSearch = () => {
    setSearchTerm('');
  };

  const handleOpenSearch = () => {
    // On mobile (≤768px) open the fullscreen overlay; on desktop use the header search
    if (window.innerWidth <= 768) {
      setIsMobileSearchOpen(true);
    } else {
      headerRef.current?.openSearch();
    }
  };

  const handleClearAllFilters = () => {
    setRecipeFilters({
      showDrafts: 'all',
      selectedCuisines: [],
      selectedCategories: [],
      selectedAuthors: [],
      selectedPrivateLists: [],
      selectedGroup: ''
    });
    setShowFavoritesOnly(false);
    setShowSeasonalOnly(false);
    handleClearSearch();
  };

  const handleClearCuisineFilter = () => {
    setRecipeFilters(prev => ({ ...prev, selectedCuisines: [] }));
  };

  const handleCuisineFilterChangeFromSearch = (newSelectedCuisines) => {
    setRecipeFilters(prev => ({ ...prev, selectedCuisines: newSelectedCuisines }));
  };

  const handleMealCategoryFilterChangeFromSearch = (newSelectedCategories) => {
    setRecipeFilters(prev => ({ ...prev, selectedCategories: newSelectedCategories }));
  };

  const handleAuthorFilterChangeFromSearch = (newSelectedAuthors) => {
    setRecipeFilters(prev => ({ ...prev, selectedAuthors: newSelectedAuthors }));
  };

  const handlePrivateListFilterChangeFromSearch = (newSelectedPrivateLists) => {
    setRecipeFilters(prev => ({ ...prev, selectedPrivateLists: newSelectedPrivateLists }));
  };

  const privateListsForSearch = useMemo(
    () => groups.filter(
      (g) =>
        g.type === 'private' &&
        (g.ownerId === currentUser?.id ||
          (Array.isArray(g.memberIds) && g.memberIds.includes(currentUser?.id)))
    ),
    [groups, currentUser]
  );
  const isPrivateListSearchContext = currentView === 'groups' && selectedGroup?.type === 'private';
  const isSeasonalRecipesView = currentView === 'seasonalRecipes';
  const seasonalTaggedRecipes = useMemo(
    () => recipes.filter((recipe) => hasHauptsaisonIngredient(recipe, seasonMatrixEntries, undefined, nutritionReferenceRows)),
    [recipes, seasonMatrixEntries, nutritionReferenceRows]
  );
  const overlayRecipes = isPrivateListSearchContext
    ? selectedGroupUnfilteredRecipes
    : isSeasonalRecipesView
      ? seasonalTaggedRecipes
      : recipes;
  const overlayAvailableAuthors = useMemo(
    () => allUsers
      .filter((u) => !u.versteckt && overlayRecipes.some((r) => r.authorId === u.id))
      .map((u) => ({ id: u.id, name: u.vorname })),
    [allUsers, overlayRecipes]
  );
  const overlayCuisineTypes = useMemo(() => {
    if (!isPrivateListSearchContext) return cuisineTypes;

    const availableTypes = new Set();
    overlayRecipes.forEach((recipe) => {
      const kulinarik = Array.isArray(recipe.kulinarik)
        ? recipe.kulinarik
        : recipe.kulinarik
          ? [recipe.kulinarik]
          : [];
      kulinarik.forEach((type) => availableTypes.add(type));
    });

    return cuisineTypes.filter((type) => availableTypes.has(type));
  }, [isPrivateListSearchContext, cuisineTypes, overlayRecipes]);
  const overlayMealCategories = useMemo(() => {
    if (!isPrivateListSearchContext) return mealCategories;

    const availableCategories = new Set();
    overlayRecipes.forEach((recipe) => {
      const speisekategorie = Array.isArray(recipe.speisekategorie)
        ? recipe.speisekategorie
        : recipe.speisekategorie
          ? [recipe.speisekategorie]
          : [];
      speisekategorie.forEach((category) => availableCategories.add(category));
    });

    return mealCategories.filter((category) => availableCategories.has(category));
  }, [isPrivateListSearchContext, mealCategories, overlayRecipes]);
  const overlayCuisineGroups = useMemo(() => {
    if (!isPrivateListSearchContext) return cuisineGroups;

    const availableTypes = new Set(overlayCuisineTypes);
    return (cuisineGroups || [])
      .map((group) => {
        const children = (group.children || []).filter((child) => availableTypes.has(child));
        return { ...group, children };
      })
      .filter((group) => availableTypes.has(group.name) || group.children.length > 0);
  }, [isPrivateListSearchContext, cuisineGroups, overlayCuisineTypes]);

  // Interactive lists are private groups with listKind === 'interactive' that the
  // current user owns or is a member of.
  const interactiveLists = useMemo(
    () => groups.filter(
      (g) =>
        g.type === 'private' &&
        g.listKind === 'interactive' &&
        (g.ownerId === currentUser?.id ||
          (Array.isArray(g.memberIds) && g.memberIds.includes(currentUser?.id)))
    ),
    [groups, currentUser]
  );
  const atelierCategoryOptions = useMemo(
    () => getAtelierMealCategories(interactiveLists, recipes),
    [interactiveLists, recipes]
  );

  useEffect(() => {
    setAtelierSelectedCategories((previous) =>
      previous.filter((category) => atelierCategoryOptions.includes(category))
    );
  }, [atelierCategoryOptions]);

  const handleUniversalImportCancel = () => {
    setShowUniversalImport(false);
    setSharedData({ images: [], title: '', text: '', url: '' });
    clearSharedDataFromDB();
  };

  // Wichtel-Link: Teilnehmerseite, kein Login nötig (das Token im Link ist die Berechtigung).
  // Steht bewusst vor dem Splash Screen: Teilnehmer sehen ihn beim Aufruf ihres Links nicht,
  // die Seite wartet nicht auf die Anmeldeprüfung.
  if (wichtelLink) {
    const handleWichtelClose = () => {
      if (window.location.pathname.startsWith('/wichteln/')) {
        window.history.pushState({}, '', '/');
      } else {
        window.location.hash = '';
      }
      setWichtelLink(null);
    };
    return (
      <>
        {null}
        <div className="App" style={appBottomNavStyle}>
          <Header />
          <Suspense fallback={<ViewLoadingFallback />}>
            <WichtelTeilnahmePage
              key={`${wichtelLink.rundeId}/${wichtelLink.token}`}
              rundeId={wichtelLink.rundeId}
              token={wichtelLink.token}
              gueltig={wichtelLink.gueltig}
              currentUser={currentUser}
              onClose={handleWichtelClose}
            />
          </Suspense>
        </div>
      </>
    );
  }

  // Show splash screen while checking auth. It is always rendered as the
  // first child of the same top-level fragment across every branch below
  // (never as the entire return value on its own) so that React keeps
  // reconciling it at the same tree position instead of unmounting and
  // remounting it — and replaying its enter animations — when the branch
  // taken by the rest of the render changes (e.g. authLoading flips to
  // false right into the "still loading startseite data" branch further
  // down). See splash-screen-logo-in / splash-screen-fade-up in
  // SplashScreen.css for the animations this avoids re-triggering.
  // On a recovery navigation (see utils/navigationType.js), skip it
  // entirely instead - there's nothing to avoid re-triggering since it
  // never shows in the first place.
  if (authLoading) {
    return isRecoveryNavigation() ? <></> : (
      <>
        <SplashScreen />
      </>
    );
  }

  // If accessing a share URL, show SharePage (no login required)
  if (sharePageId) {
    const handleSharePageClose = () => {
      if (window.location.pathname.match(/^\/share\//)) {
        window.history.pushState({}, '', '/');
        setSharePageId(null);
      } else {
        window.location.hash = '';
      }
      setCurrentView('recipes');
    };
    return (
      <>
        {null}
        <NutritionReferenceProvider>
          <RecipeImportQueueProvider userId={currentUser?.id}>
            <div className="App" style={appBottomNavStyle}>
              <Header />
              <Suspense fallback={<ViewLoadingFallback />}>
                <SharePage
                  shareId={sharePageId}
                  currentUser={currentUser}
                  onClose={handleSharePageClose}
                />
              </Suspense>
            </div>
          </RecipeImportQueueProvider>
        </NutritionReferenceProvider>
      </>
    );
  }

  // If accessing a menu share URL, show MenuSharePage (no login required)
  if (menuSharePageId) {
    const handleMenuSharePageClose = () => {
      if (window.location.pathname.match(/^\/menu-share\//)) {
        window.history.pushState({}, '', '/');
        setMenuSharePageId(null);
      } else {
        window.location.hash = '';
      }
      setCurrentView('recipes');
    };
    return (
      <>
        {null}
        <NutritionReferenceProvider>
          <RecipeImportQueueProvider userId={currentUser?.id}>
            <div className="App" style={appBottomNavStyle}>
              <Header />
              <Suspense fallback={<ViewLoadingFallback />}>
                <MenuSharePage
                  shareId={menuSharePageId}
                  currentUser={currentUser}
                  onClose={handleMenuSharePageClose}
                />
              </Suspense>
            </div>
          </RecipeImportQueueProvider>
        </NutritionReferenceProvider>
      </>
    );
  }

  // If user is not logged in, show login/register view
  if (!currentUser) {
    return (
      <>
        {null}
        <div className="App">
          <Header />
        {pendingWebimportUrl && (
          <div style={{
            background: '#E3F2FD',
            borderLeft: '4px solid #2196F3',
            padding: '0.75rem 1rem',
            margin: '1rem',
            borderRadius: '4px',
            fontSize: '0.95rem',
            color: '#1565C0'
          }}>
            {tAnmeldung('anmeldenZumImport')}
          </div>
        )}
        {authView === 'login' ? (
          <Login
            onLogin={handleLogin}
            onSwitchToRegister={handleSwitchToRegister}
            onGuestLogin={handleGuestLogin}
            onResetPassword={handleResetPassword}
          />
        ) : (
          <Suspense fallback={<ViewLoadingFallback />}>
            <Register
              onRegister={handleRegister}
              onSwitchToLogin={handleSwitchToLogin}
            />
          </Suspense>
        )}
      </div>
      </>
    );
  }

  // Die Rezeptübersicht bleibt gemountet, solange ein Rezept darüber geöffnet
  // ist (dann nur per display:none ausgeblendet). Ein Neuaufbau beim Zurück-
  // navigieren ließ die Liste kurz oben starten, zur gemerkten Position springen
  // und alle Bilder neu laden (Zucken).
  const isRecipeOverviewBase = !isSettingsOpen && !isTutorialFormOpen && !isFormOpen
    && !selectedMenu && !isMenuFormOpen
    && !['appCalls', 'meineKuechenstars', 'eventplanung', 'events', 'tagesmenu', 'atelierCategorySelection',
      'kueche', 'groups', 'menus', 'startseite'].includes(currentView);
  const recipeOverviewElement = (
    <div className="recipe-overview-layout">
      <RecipeFilterSidebar
        recipes={overlayRecipes}
        currentUser={currentUser}
        searchTerm={searchTerm}
        onSearchChange={handleSearchChange}
        showFavoritesOnly={showFavoritesOnly}
        onFavoritesToggle={setShowFavoritesOnly}
        showSeasonalOnly={showSeasonalOnly}
        onSeasonalToggle={setShowSeasonalOnly}
        showRecipes={showRecipes}
        onRecipesToggle={setShowRecipes}
        showTutorials={showTutorials}
        onTutorialsToggle={setShowTutorials}
        cuisineTypes={overlayCuisineTypes}
        cuisineGroups={overlayCuisineGroups}
        selectedCuisines={recipeFilters.selectedCuisines}
        onCuisineFilterChange={handleCuisineFilterChangeFromSearch}
        mealCategories={overlayMealCategories}
        selectedCategories={recipeFilters.selectedCategories}
        onMealCategoryFilterChange={handleMealCategoryFilterChangeFromSearch}
        availableAuthors={overlayAvailableAuthors}
        selectedAuthors={recipeFilters.selectedAuthors}
        onAuthorFilterChange={handleAuthorFilterChangeFromSearch}
        privateLists={isPrivateListSearchContext ? [] : privateListsForSearch}
        selectedPrivateLists={isPrivateListSearchContext ? [] : recipeFilters.selectedPrivateLists}
        onPrivateListFilterChange={isPrivateListSearchContext ? emptyPrivateListFilterHandler : handlePrivateListFilterChangeFromSearch}
        showPrivateListFilters={!isPrivateListSearchContext}
        onClearAllFilters={handleClearAllFilters}
        onAddRecipe={handleAddRecipe}
        activePrivateListId={recipeFilters.selectedGroup || (recipeFilters.selectedPrivateLists.length === 1 ? recipeFilters.selectedPrivateLists[0] : null)}
      />
      <div className="recipe-overview-main">
        <RecipeList
          recipes={(isSeasonalRecipesView ? seasonalTaggedRecipes : recipes).filter(recipe =>
            matchesCategoryFilter(recipe, categoryFilter) &&
            matchesDraftFilter(recipe, recipeFilters.showDrafts) &&
            matchesCuisineFilter(recipe, recipeFilters.selectedCuisines, cuisineGroups) &&
            matchesMealCategoryFilter(recipe, recipeFilters.selectedCategories) &&
            matchesAuthorFilter(recipe, recipeFilters.selectedAuthors) &&
            matchesGroupFilter(recipe, recipeFilters.selectedGroup, groups) &&
            matchesPrivateListsFilter(recipe, recipeFilters.selectedPrivateLists, groups) &&
            matchesSeasonalFilter(recipe, showSeasonalOnly, seasonMatrixEntries, nutritionReferenceRows)
          )}
          onSelectRecipe={handleSelectRecipe}
          onAddRecipe={handleAddRecipe}
          onAddTutorial={handleAddTutorial}
          onEditTutorial={handleEditTutorial}
          tutorials={tutorials}
          categoryFilter={categoryFilter}
          onCategoryFilterChange={handleCategoryFilterChange}
          currentUser={currentUser}
          searchTerm={searchTerm}
          onOpenSearch={handleOpenSearch}
          onClearSearch={handleClearSearch}
          activePrivateListName={isSeasonalRecipesView ? tKochbuch('saisonaleRezepte') : activePrivateListName}
          activePrivateListId={recipeFilters.selectedGroup || (recipeFilters.selectedPrivateLists.length === 1 ? recipeFilters.selectedPrivateLists[0] : null)}
          activeFilters={recipeFilters}
          onClearCuisineFilter={handleClearCuisineFilter}
          onClearAllFilters={handleClearAllFilters}
          showFavoritesOnly={showFavoritesOnly}
          showSeasonalOnly={showSeasonalOnly}
          showRecipes={showRecipes}
          showTutorials={showTutorials}
          onShowFavoritesOnlyChange={setShowFavoritesOnly}
          privateLists={manuallyAssignableLists}
          onAddToPrivateList={handleAddRecipeToPrivateList}
          onRemoveFromPrivateList={handleRemoveRecipeFromPrivateList}
          publicGroupId={publicGroupId}
          onMoveRecipeToPublic={handleMoveRecipeToPublic}
          cookDatesMap={cookDatesMap}
          seasonMatrixEntries={seasonMatrixEntries}
          alleRezepte={recipes}
        />
      </div>
    </div>
  );

  return (
    <>
      {!splashDismissed && <SplashScreen exiting={initialStartseiteReady} />}
      <NutritionReferenceProvider enabled={!!currentUser}>
    <RecipeImportQueueProvider userId={currentUser?.id}>
    <FollowProvider userId={currentUser?.id} enabled={Boolean(currentUser?.follow) && !currentUser?.isGuest} onOpenProfile={(userId, options) => {
      setProfileUserId(userId);
      setProfileFromNetwork(Boolean(options?.fromNetwork));
    }}>
    <CookingSessionProvider
      persistForUserId={currentUser?.parallelKochen && !currentUser?.isGuest ? currentUser.id : null}
      syncForUserId={currentUser?.parallelKochen && !currentUser?.isGuest ? currentUser.id : null}
      pushForUserId={currentUser && !currentUser.isGuest ? currentUser.id : null}
      recipes={recipes}
      onOpenRecipe={(recipe, { isNew }) => {
        // Wechsel innerhalb der Kochsitzung: aktuelle Fassung des Rezepts, kein Kartenübergang
        setSelectedRecipe(recipes.find((r) => r.id === recipe.id) || recipe);
        if (isNew && currentUser) logRecipeCall(currentUser, recipe);
      }}
    >
      <AppNutritionRowsSync onRows={setNutritionReferenceRows} />
      <AppReviewRecipesSync onReviewRecipes={setPendingReviewRecipes} />
      {pendingReviewImport && currentUser && (
        // A tapped "Rezept bereit zur Prüfung" notification whose recipe is
        // still on its way (see the review-import effect).
        <div className="undo-snackbar" role="status">
          <span className="undo-snackbar-message">
            {isFormOpen && !editingRecipe?.isTemp
              ? tMeldungen('pruefRezeptNachFormular')
              : tMeldungen('rezeptWirdGeoeffnet')}
          </span>
        </div>
      )}
      <div className="App" style={appBottomNavStyle}>
        <Header
          ref={headerRef}
          onSettingsClick={handleOpenSettings}
          currentView={currentView}
          onViewChange={(view) => (view === 'recipes' ? handleNavigateToRecipesOverview() : handleViewChange(view))}
          categoryFilter={categoryFilter}
          onCategoryFilterChange={handleCategoryFilterChange}
          currentUser={currentUser}
          onLogout={handleLogout}
          visible={headerVisible}
          onSearchChange={handleSearchChange}
          interactiveLists={interactiveLists}
          startseiteEnabled={!!currentUser?.startseite}
          onChefkochClick={currentUser ? handleChefkochClick : undefined}
          onProfileUpdated={(updatedUser) => setCurrentUser(prev => ({ ...prev, ...updatedUser }))}
        />
        {/* Kochsitzung: Rezepte im Hintergrund direkt unter dem Header (Rollen-Flag parallelKochen).
            Nur auf der Startseite – nicht in Kochbuch, Festtafel, Atelier oder Chefkoch. */}
        {showBottomNav && isBottomNavVisible && currentView === 'startseite' && currentUser?.parallelKochen && !currentUser?.isGuest && (
          <CookingSessionDock placement="top" />
        )}
        <Suspense fallback={<ViewLoadingFallback />}>
        {isRecipeOverviewBase && (
          <div style={{ display: selectedRecipe ? 'none' : 'contents' }}>
            {recipeOverviewElement}
          </div>
        )}
        {isSettingsOpen ? (
          <Settings onBack={handleCloseSettings} currentUser={currentUser} allUsers={allUsers} allRecipes={recipes} onUpdateRecipe={(id, updates) => updateRecipeInFirestore(id, updates)} />
        ) : profileUserId ? (
          <MemberProfilePage
            userId={profileUserId}
            name={allUsers.find((u) => u.id === profileUserId)?.vorname || 'Mitglied'}
            recipes={recipes}
            onBack={() => {
              setProfileUserId(null);
              if (profileFromNetwork) setOpenNetworkRequested(true);
              setProfileFromNetwork(false);
            }}
            onSelectRecipe={(recipe) => {
              setProfileUserId(null);
              setProfileFromNetwork(false);
              handleSelectRecipe(recipe);
            }}
          />
        ) : selectedRecipe ? (
        // Recipe detail view - shown regardless of currentView
        <>
        <RecipeDetail
          recipe={selectedRecipe}
          onBack={handleBackFromRecipeDetail}
          onEdit={handleEditRecipe}
          onDelete={handleDeleteRecipe}
          onPublish={handlePublishRecipe}
          onToggleFavorite={handleToggleFavorite}
          onCreateVersion={handleCreateVersion}
          currentUser={currentUser}
          allRecipes={recipes}
          allUsers={allUsers}
          onHeaderVisibilityChange={handleHeaderVisibilityChange}
          publicGroupId={publicGroupId}
          menuPortionCount={offenesMenue?.portionCounts?.[selectedRecipe.id]
            ?? (ablaufWeg.weg?.rezeptId === selectedRecipe.id ? ablaufWeg.weg.portionen : null)}
          // Am Menü speichert sie nur, wer es bearbeiten darf; für andere gelten eigene Portionen nur in dieser Ansicht
          onPortionCountChange={canEditMenu(currentUser, offenesMenue) ? handleMenuPortionCountChange : undefined}
          menu={offenesMenue}
          ausAblauf={Boolean(ablaufWeg.weg)}
          startSchritt={ablaufWeg.weg?.rezeptId === selectedRecipe.id ? ablaufWeg.weg.stepIndex : null}
          onGestartet={ablaufWeg.angekommen}
          versionDescribeHasText={versionDescribeHasText}
          onVersionDescribeContinue={isFormOpen && isCreatingVersion && isDescribingVersion ? () => versionContinueRef.current?.() : undefined}
        />
        {isFormOpen && isCreatingVersion && isDescribingVersion && (
          <RecipeVersionDescribe
            recipe={editingRecipe}
            onApply={handleApplyVersionChanges}
            onSkip={handleLeaveVersionDescribe}
            onCancel={handleCancelForm}
            continueRef={versionContinueRef}
            onHasTextChange={setVersionDescribeHasText}
          />
        )}
        </>
        ) : isTutorialFormOpen ? (
        // Tutorial form - opened via longpress on the "Rezept hinzufügen"
        // button (see RecipeList.js) for a new tutorial, or via longpress on
        // a TutorialCard to edit an existing one; shown with priority just
        // like the recipe form it mirrors.
        <TutorialForm
          key={editingTutorial?.id || 'new'}
          tutorial={editingTutorial}
          nutritionReferenceRows={nutritionReferenceRows}
          mealCategories={mealCategories}
          onSave={handleSaveTutorial}
          onCancel={handleCancelTutorialForm}
        />
        ) : isFormOpen ? (
        // Recipe form - shown with priority over menu/recipe detail
        <RecipeForm
          recipe={editingRecipe}
          onSave={handleSaveRecipe}
          onBulkImport={handleBulkImportRecipes}
          onCancel={handleCancelForm}
          currentUser={currentUser}
          isCreatingVersion={isCreatingVersion}
          versionChangeSummary={isCreatingVersion ? versionChangeSummary : ''}
          allRecipes={recipes}
          activeGroupId={activeGroupId}
          groups={groups}
          publicGroupId={publicGroupId}
          privateLists={manuallyAssignableLists}
          initialWebImportUrl={webimportDeeplink}
          initialWebImportAuthorId={webimportAuthorId}
          onSelectTempRecipe={handleReviewTempRecipe}
        />
        ) : selectedMenu ? (
        // Menu detail view - shown regardless of currentView
        <MenuDetail
          menu={offenesMenue}
          recipes={recipes}
          onBack={handleBackToMenuList}
          onEdit={handleEditMenu}
          onDelete={handleDeleteMenu}
          onPublish={handlePublishMenu}
          onSelectRecipe={handleSelectRecipe}
          onToggleMenuFavorite={handleToggleMenuFavorite}
          onOpenEvent={handleOpenMenuEvent}
          onKochmodus={handleKochmodusAusAblauf}
          ablaufStand={ablaufWeg.weg?.stand}
          onAblaufGeschlossen={ablaufWeg.beende}
          currentUser={currentUser}
          allUsers={allUsers}
        />
        ) : isMenuFormOpen ? (
        // Menu form - shown regardless of currentView (e.g. when editing from Kueche/Timeline)
        <MenuForm
          menu={editingMenu}
          recipes={recipes}
          onSave={handleSaveMenu}
          onCancel={handleCancelMenuForm}
          currentUser={currentUser}
          allUsers={allUsers}
          events={events}
          guestProfiles={guestProfiles}
          allGuestProfiles={allGuestProfiles}
          allGuestProfilesLoaded={allGuestProfilesLoaded}
          customDrinks={customDrinks}
          customDrinksLoaded={customDrinksLoaded}
        />
        ) : currentView === 'appCalls' ? (
        <AppCallsPage
          onBack={() => handleViewChange('kueche')}
          currentUser={currentUser}
          recipes={recipes}
          onUpdateRecipe={(id, updates) => updateRecipeInFirestore(id, updates)}
          onSelectRecipe={handleSelectRecipe}
          activeTab={appCallsActiveTab}
          onActiveTabChange={setAppCallsActiveTab}
          visibleTabs={appCallsVisibleTabs}
          allUsers={allUsers}
        />
        ) : currentView === 'meineKuechenstars' ? (
        <MeineKuechenstarsPage
          onBack={() => handleViewChange('kueche')}
          currentUser={currentUser}
          recipes={recipes}
        />
        ) : currentView === 'eventplanung' ? (
        <EventplanungPage
          onBack={() => handleViewChange('kueche')}
          currentUser={currentUser}
        />
        ) : currentView === 'events' ? (
        <EventsPage
          onBack={() => handleViewChange('recipes')}
          currentUser={currentUser}
          recipes={recipes}
          events={events}
          eventsLoaded={eventsLoaded}
          allEvents={allEvents}
          allEventsLoaded={allEventsLoaded}
          guestProfiles={guestProfiles}
          guestProfilesLoaded={guestProfilesLoaded}
          allGuestProfiles={allGuestProfiles}
          allGuestProfilesLoaded={allGuestProfilesLoaded}
          customDrinks={customDrinks}
          customDrinksLoaded={customDrinksLoaded}
          pendingEventReminderId={pendingEventReminderId}
          onPendingEventReminderHandled={() => {
            setPendingEventReminderId(null);
            try {
              sessionStorage.removeItem(PENDING_EVENT_REMINDER_STORAGE_KEY);
            } catch {
              // Ignore storage errors (e.g. restricted environments)
            }
          }}
          pendingEventDetailRequest={pendingEventDetailRequest}
          onPendingEventDetailRequestHandled={() => setPendingEventDetailRequest(null)}
          onCloseLinkedEventDetail={handleCloseLinkedEventDetail}
          pendingWichtelSeite={wichtelSeiteAngefragt}
          onPendingWichtelSeiteHandled={() => setWichtelSeiteAngefragt(false)}
        />
        ) : currentView === 'tagesmenu' ? (
        <Tagesmenu
          interactiveLists={interactiveLists}
          groups={groups}
          recipes={recipes}
          allUsers={allUsers}
          onSelectRecipe={handleSelectRecipe}
          currentUser={currentUser}
          selectedCategories={atelierSelectedCategories}
          onSelectedCategoriesChange={setAtelierSelectedCategories}
          restoreState={atelierRestoreState}
          onRestoreStateConsumed={() => setAtelierRestoreState(null)}
          cookDatesMap={cookDatesMap}
          seasonMatrixEntries={seasonMatrixEntries}
        />
        ) : currentView === 'atelierCategorySelection' ? (
        <AtelierCategorySelectionPage
          categoryOptions={atelierCategoryOptions}
          selectedCategories={atelierSelectedCategories}
          onSelectedCategoriesChange={setAtelierSelectedCategories}
          onContinue={handleAtelierCategorySelectionContinue}
        />
        ) : currentView === 'kueche' ? (
        <Kueche
          followRequestCount={followRequestCount}
          recipes={recipes}
          menus={menus}
          groups={groups}
          onSelectRecipe={handleSelectRecipe}
          onSelectMenu={handleSelectMenu}
          allUsers={allUsers}
          currentUser={currentUser}
          onProfileUpdated={(updatedUser) => setCurrentUser(prev => ({ ...prev, ...updatedUser }))}
          onViewChange={handleViewChange}
          openPersonalData={kuecheOpenPersonalData}
          onPersonalDataOpened={() => setKuecheOpenPersonalData(false)}
          openNetwork={openNetworkRequested}
          onNetworkOpened={() => setOpenNetworkRequested(false)}
          onPersonalDataVisibilityChange={setIsKuechePersonalDataOpen}
        />
        ) : currentView === 'groups' ? (
        selectedGroup ? (
          <GroupDetail
            group={selectedGroup}
            allUsers={allUsers}
            currentUser={currentUser}
            onBack={handleBackToGroupList}
            onUpdateGroup={handleUpdateGroup}
            onRemoveMember={handleRemoveGroupMember}
            onDeleteGroup={handleDeleteGroup}
            onAddRecipe={darfAnlegen ? handleAddRecipe : undefined}
            recipes={selectedGroupRecipes}
            allRecipes={recipes}
            onSelectRecipe={handleSelectRecipe}
            privateLists={privateListsForUser}
            assignableLists={manuallyAssignableLists}
            onEditGroupProperties={handleEditGroupProperties}
            searchTerm={searchTerm}
            onOpenSearch={handleOpenSearch}
            onClearAllFilters={handleClearAllFilters}
            activeFilters={recipeFilters}
            showFavoritesOnly={showFavoritesOnly}
            showSeasonalOnly={showSeasonalOnly}
            onActiveTabChange={(tab) => setIsPrivateListSettingsTabOpen(tab === 'einstellungen')}
            onAddToPrivateList={handleAddRecipeToPrivateList}
            onRemoveFromPrivateList={handleRemoveRecipeFromPrivateList}
            publicGroupId={publicGroupId}
            onMoveRecipeToPublic={handleMoveRecipeToPublic}
            cookDatesMap={cookDatesMap}
            seasonMatrixEntries={seasonMatrixEntries}
          />
        ) : (
          <GroupList
            groups={groups}
            allUsers={allUsers}
            currentUser={currentUser}
            onSelectGroup={handleSelectGroup}
            onCreateGroup={darfAnlegen ? handleCreateGroup : undefined}
            onBack={() => handleViewChange(groupsOpenedFromStartseite ? 'startseite' : 'kueche')}
            ausStartseite={groupsOpenedFromStartseite}
          />
        )
        ) : currentView === 'menus' ? (
        // Menu views
        <MenuList
          menus={menus}
          recipes={recipes}
          onSelectMenu={handleSelectMenu}
          onAddMenu={darfAnlegen ? handleAddMenu : undefined}
          onToggleMenuFavorite={handleToggleMenuFavorite}
          currentUser={currentUser}
          allUsers={allUsers}
        />
        ) : currentView === 'startseite' ? (
        <Startseite currentUser={currentUser} onViewChange={handleViewChange} onSelectRecipe={handleSelectRecipe} recipes={recipes} groups={groups} groupsLoading={groupsLoading} onCreateInspirationList={darfAnlegen ? handleCreateInspirationList : undefined} onSelectExistingInspirationList={handleSelectExistingInspirationList} onAssignEverydayClassicsList={handleAssignEverydayClassicsList} onOpenPrivateListRecipes={handleOpenPrivateListRecipes} onOpenSeasonalRecipes={handleOpenSeasonalRecipes} onOpenInteractiveList={handleOpenInteractiveList} onAddRecipe={darfAnlegen ? handleAddRecipe : undefined} onCarouselsLoadedChange={handleStartseiteCarouselsLoadedChange} cookDatesMap={cookDatesMap} cookDatesLoaded={cookDatesLoaded} seasonMatrixEntries={seasonMatrixEntries} seasonMatrixLoaded={seasonMatrixLoaded} />
        ) : null}
        </Suspense>
        {requiresPasswordChange && currentUser && (
          <Suspense fallback={null}>
            <PasswordChangeModal
              user={currentUser}
              onPasswordChanged={handlePasswordChanged}
            />
          </Suspense>
        )}
        {showUniversalImport && (
          <Suspense fallback={null}>
            <UniversalImportModal
              initialImages={sharedData.images}
              initialTitle={sharedData.title}
              initialText={sharedData.text}
              initialUrl={sharedData.url}
              onCancel={handleUniversalImportCancel}
              userId={currentUser?.id}
              importContext={resolveImportGroupContext({ activeGroupId, groups, publicGroupId })}
            />
          </Suspense>
        )}
        <MobileSearchOverlay
          isOpen={isMobileSearchOpen}
          onClose={() => setIsMobileSearchOpen(false)}
          recipes={overlayRecipes}
          currentUser={currentUser}
          onSelectRecipe={(recipe) => {
            setIsMobileSearchOpen(false);
            handleSelectRecipe(recipe);
          }}
          onSearch={handleApplySearch}
          onClearSearch={handleClearSearch}
          searchTerm={searchTerm}
          showFavoritesOnly={showFavoritesOnly}
          showSeasonalOnly={showSeasonalOnly}
          onFavoritesToggle={setShowFavoritesOnly}
          onSeasonalToggle={setShowSeasonalOnly}
          showRecipes={showRecipes}
          showTutorials={showTutorials}
          onRecipesToggle={setShowRecipes}
          onTutorialsToggle={setShowTutorials}
          seasonMatrixEntries={seasonMatrixEntries}
          cuisineTypes={overlayCuisineTypes}
          cuisineGroups={overlayCuisineGroups}
          onCuisineFilterChange={handleCuisineFilterChangeFromSearch}
          selectedCuisines={recipeFilters.selectedCuisines}
          mealCategories={overlayMealCategories}
          onMealCategoryFilterChange={handleMealCategoryFilterChangeFromSearch}
          selectedCategories={recipeFilters.selectedCategories}
          availableAuthors={overlayAvailableAuthors}
          onAuthorFilterChange={handleAuthorFilterChangeFromSearch}
          selectedAuthors={recipeFilters.selectedAuthors}
          privateLists={isPrivateListSearchContext ? [] : privateListsForSearch}
          onPrivateListFilterChange={isPrivateListSearchContext ? emptyPrivateListFilterHandler : handlePrivateListFilterChangeFromSearch}
          selectedPrivateLists={isPrivateListSearchContext ? [] : recipeFilters.selectedPrivateLists}
          showPrivateListFilters={!isPrivateListSearchContext}
        />
        {showBottomNav && (
          <BottomNavigation
            tabs={bottomNavTabs}
            activeKey={bottomNavActiveKey}
            isVisible={isBottomNavVisible}
            onSelect={handleBottomNavSelect}
            badgeCounts={bottomNavBadgeCounts}
          />
        )}
        {showAtelierOnboarding && (
          <Suspense fallback={null}>
            <AtelierOnboardingOverlay onConfirm={handleAtelierOnboardingConfirm} />
          </Suspense>
        )}
        {showAtelierSwipeTrainer && (
          <Suspense fallback={null}>
            <AtelierSwipeTrainerOverlay onComplete={handleAtelierSwipeTrainerComplete} />
          </Suspense>
        )}
        {showAtelierTasteIntro && (
          <Suspense fallback={null}>
            <AtelierTasteIntroOverlay onContinue={handleAtelierTasteIntroContinue} />
          </Suspense>
        )}
        {importToDiscard && (
          <ConfirmDialog
            title={tMeldungen('importVerwerfen')}
            message={tMeldungen('importVerwerfenFrage', { titel: importToDiscard.title || tMeldungen('unbenanntesRezept') })}
            confirmLabel={tMeldungen('verwerfen')}
            onConfirm={handleDiscardImportConfirmed}
            onCancel={() => setImportToDiscard(null)}
          />
        )}
      </div>
    </CookingSessionProvider>
    </FollowProvider>
    </RecipeImportQueueProvider>
    </NutritionReferenceProvider>
    </>
  );
}

export default App;
