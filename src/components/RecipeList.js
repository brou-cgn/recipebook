import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import './RecipeList.css';
import { canEditRecipes, getUsers } from '../utils/userManagement';
import { groupRecipesByParent, sortRecipeVersions } from '../utils/recipeVersioning';
import { getUserFavorites } from '../utils/userFavorites';
import { getButtonIcons, DEFAULT_BUTTON_ICONS, getEffectiveIcon, getDarkModePreference, getSortSettings, DEFAULT_TRENDING_DAYS, DEFAULT_TRENDING_MIN_VIEWS, DEFAULT_NEW_RECIPE_DAYS, DEFAULT_RATING_MIN_VOTES } from '../utils/customLists';
import { isBase64Image } from '../utils/imageUtils';
import SortCarousel from './SortCarousel';
import { getRecentRecipeViewCounts } from '../utils/recipeCallsFirestore';
import { calculateRecipeSortIndex } from '../utils/recipeSortIndex';
import { useOptionalNutritionReference } from '../contexts/NutritionReferenceContext';
import { useListenwerte, useSprache, useTexte } from '../contexts/SpracheContext';
import kochbuchTexte from '../i18n/texte/kochbuch';
import bereicheTexte from '../i18n/texte/bereiche';
import { rezeptTitel, titelFassungen } from '../i18n/rezeptTitel';
import RecipeCard from './RecipeCard';
import TutorialCard from './TutorialCard';
import Buchstabenleiste from './Buchstabenleiste';
import { buchstabenAnker } from '../utils/buchstabenleiste';
import RezeptVorschau from './RezeptVorschau';
import ChevronRightIcon from './icons/ChevronRightIcon';
import useLangerDruck from '../hooks/useLangerDruck';
import useRezeptHinweis from '../hooks/useRezeptHinweis';
import rezeptvorschauTexte from '../i18n/texte/rezeptvorschau';
import { suchText } from '../utils/suchText';

const TUTORIAL_WEAVE_INTERVAL = 4;
// Ab so vielen Rezepten zeigt die alphabetische Übersicht die Buchstabenleiste (bei wenigen lohnt kein Index)
export const BUCHSTABENLEISTE_AB = 10;

// Mixes tutorial rows into the recipe feed - one every TUTORIAL_WEAVE_INTERVAL
// recipes, cycling through whatever tutorials are available. Exported so the
// interspersing rule itself is unit-testable independent of the component.
export function weaveTutorialsIntoGroups(recipeGroups, tutorials) {
  if (!tutorials || tutorials.length === 0) {
    return recipeGroups.map((group) => ({ type: 'recipe', group }));
  }
  const entries = [];
  let tutorialIndex = 0;
  recipeGroups.forEach((group, i) => {
    entries.push({ type: 'recipe', group });
    if ((i + 1) % TUTORIAL_WEAVE_INTERVAL === 0) {
      // slot is this insertion's position in the weave, not the tutorial's
      // own id - with a small tutorial pool the same document gets reused
      // across many slots, and a key built only from tutorial.id would then
      // collide across all of them, letting React misattribute which DOM
      // node belongs to which slot while data streams in across renders.
      entries.push({ type: 'tutorial', tutorial: tutorials[tutorialIndex % tutorials.length], slot: tutorialIndex });
      tutorialIndex += 1;
    }
  });
  return entries;
}

// Der Speisekategorie-Filter gilt auch fuer die eingewobenen Tutorials: ein
// Tutorial mit zugeordneter Speisekategorie erscheint nur, solange gar kein
// Speisekategorie-Filter aktiv ist oder mindestens eine seiner Kategorien im
// Filter steckt. Tutorials ohne Zuordnung bleiben immer sichtbar - sie sind
// generisches Technikwissen und gehoeren zu keiner Kategorie.
// Beide Filterquellen (die einzelne Kategorie der Kochbuch-Ansicht und die
// Mehrfachauswahl aus der Suche) wirken wie bei den Rezepten additiv: sind
// beide gesetzt, muss das Tutorial zu jeder von ihnen passen.
export function filterTutorialsByMealCategory(tutorials, categoryFilter, selectedCategories) {
  const activeSelections = [];
  if (categoryFilter) {
    activeSelections.push([categoryFilter]);
  }
  if (selectedCategories && selectedCategories.length > 0) {
    activeSelections.push(selectedCategories);
  }
  if (activeSelections.length === 0) {
    return tutorials || [];
  }
  return (tutorials || []).filter((tutorial) => {
    const assigned = Array.isArray(tutorial?.speisekategorie)
      ? tutorial.speisekategorie
      : tutorial?.speisekategorie
        ? [tutorial.speisekategorie]
        : [];
    if (assigned.length === 0) return true;
    return activeSelections.every((selection) => selection.some((category) => assigned.includes(category)));
  });
}

export function isNewRecipe(recipe, sortSettings) {
  if (!recipe?.createdAt && !recipe?.publishedAt) return false;
  const days = sortSettings?.newRecipeDays ?? DEFAULT_NEW_RECIPE_DAYS;
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  const ts = recipe.publishedAt || recipe.createdAt;
  const ms = typeof ts?.toDate === 'function' ? ts.toDate().getTime() : new Date(ts).getTime();
  return ms >= cutoff;
}

export function sortRecipeGroups(groups, sortType, sortSettings, viewCounts, indexSortOptions = {}) {
  // Titel für die alphabetische Reihenfolge: der angezeigte (Mehrsprachigkeit), sonst das Original
  const titelVon = indexSortOptions.titelVon || ((recipe) => recipe?.title || '');
  const toMs = (ts) => {
    if (!ts) return 0;
    if (typeof ts.toDate === 'function') return ts.toDate().getTime();
    return new Date(ts).getTime();
  };

  const sorted = [...groups];

  if (sortType === 'alphabetical') {
    sorted.sort((a, b) => {
      const titleA = titelVon(a.primaryRecipe).toLowerCase();
      const titleB = titelVon(b.primaryRecipe).toLowerCase();
      const cmp = titleA.localeCompare(titleB);
      if (cmp !== 0) return cmp;
      return toMs(a.primaryRecipe?.createdAt) - toMs(b.primaryRecipe?.createdAt);
    });
    return sorted;
  } else if (sortType === 'newest') {
    const days = sortSettings?.newRecipeDays ?? DEFAULT_NEW_RECIPE_DAYS;
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    const effectiveMs = (recipe) => toMs(recipe?.publishedAt || recipe?.createdAt);
    const filtered = sorted.filter(g => effectiveMs(g.primaryRecipe) >= cutoff);
    filtered.sort((a, b) => {
      const dateDiff = effectiveMs(b.primaryRecipe) - effectiveMs(a.primaryRecipe);
      if (dateDiff !== 0) return dateDiff;
      const titleA = titelVon(a.primaryRecipe).toLowerCase();
      const titleB = titelVon(b.primaryRecipe).toLowerCase();
      return titleA.localeCompare(titleB);
    });
    return filtered;
  } else if (sortType === 'rating') {
    const m = sortSettings?.ratingMinVotes ?? DEFAULT_RATING_MIN_VOTES;
    const recipesWithRatings = groups.filter(g => (g.primaryRecipe?.ratingCount || 0) > 0);
    const C = recipesWithRatings.length > 0
      ? recipesWithRatings.reduce((sum, g) => sum + (g.primaryRecipe?.ratingAvg || 0), 0) / recipesWithRatings.length
      : 0;
    const score = (recipe) => {
      const v = recipe?.ratingCount || 0;
      const R = recipe?.ratingAvg || 0;
      return (v / (v + m)) * R + (m / (v + m)) * C;
    };
    sorted.sort((a, b) => score(b.primaryRecipe) - score(a.primaryRecipe));
    return sorted;
  } else if (sortType === 'trending') {
    const minViews = sortSettings?.trendingMinViews ?? DEFAULT_TRENDING_MIN_VIEWS;
    const getViewCount = (g) => viewCounts?.get(g.primaryRecipe?.id) || 0;
    const filtered = sorted.filter(g => getViewCount(g) >= minViews);
    filtered.sort((a, b) => {
      const countDiff = getViewCount(b) - getViewCount(a);
      if (countDiff !== 0) return countDiff;
      const titleA = titelVon(a.primaryRecipe).toLowerCase();
      const titleB = titelVon(b.primaryRecipe).toLowerCase();
      const cmp = titleA.localeCompare(titleB);
      if (cmp !== 0) return cmp;
      return toMs(a.primaryRecipe?.createdAt) - toMs(b.primaryRecipe?.createdAt);
    });
    return filtered;
  } else if (sortType === 'index') {
    const { favoriteIds = [], cookDatesMap = new Map(), seasonMatrixEntries = [], nutritionReferenceRows = [] } = indexSortOptions;
    const currentMonth = new Date().getMonth() + 1;
    // Pre-calculate each recipe's score once to avoid repeated work in the comparator
    const scoreCache = new Map();
    for (const group of sorted) {
      const recipe = group.primaryRecipe;
      if (!recipe?.id) continue;
      scoreCache.set(recipe.id, calculateRecipeSortIndex({
        isFavorite: favoriteIds.includes(recipe.id),
        lastCookDateMs: cookDatesMap.get(recipe.id) ?? null,
        seasonMatrixEntries,
        nutritionReferenceRows,
        recipe,
        currentMonth,
      }));
    }
    sorted.sort((a, b) => {
      const diff = (scoreCache.get(b.primaryRecipe?.id) ?? 0) - (scoreCache.get(a.primaryRecipe?.id) ?? 0);
      if (diff !== 0) return diff;
      return (a.primaryRecipe?.title || '').localeCompare((b.primaryRecipe?.title || ''), undefined, { sensitivity: 'base' });
    });
    return sorted;
  }
  return sorted;
}

const SORT_STORAGE_KEY = 'recipebook_active_sort';
const LONG_PRESS_DELAY_MS = 500;
const LONG_PRESS_CLICK_SUPPRESSION_MS = 500;

const EMPTY_ROWS = [];

function RecipeList({ recipes, onSelectRecipe, onAddRecipe, onAddTutorial, onEditTutorial, tutorials = [], categoryFilter, currentUser, onCategoryFilterChange, searchTerm, onOpenSearch, onClearSearch, activePrivateListName, activePrivateListId, activeFilters, onClearCuisineFilter, onClearAllFilters, showFavoritesOnly: showFavoritesOnlyProp, showSeasonalOnly = false, showRecipes = true, showTutorials = true, onShowFavoritesOnlyChange, privateLists, onAddToPrivateList, onRemoveFromPrivateList, publicGroupId, onMoveRecipeToPublic, cookDatesMap = new Map(), seasonMatrixEntries = [], alleRezepte = null }) {
  const nutritionReferenceRows = useOptionalNutritionReference()?.rows ?? EMPTY_ROWS;
  const { sprache, inhalteUebersetzen } = useSprache();
  // Texte des Kochbuchs (Mehrsprachigkeit PR 6d)
  const t = useTexte(kochbuchTexte);
  const tB = useTexte(bereicheTexte);
  const listenwerte = useListenwerte();
  const hasActiveFilters = !!(searchTerm?.trim() || showFavoritesOnlyProp || showSeasonalOnly || !showRecipes || !showTutorials || (activeFilters && (
    activeFilters.selectedGroup ||
    activeFilters.selectedCuisines?.length > 0 ||
    activeFilters.selectedCategories?.length > 0 ||
    activeFilters.selectedAuthors?.length > 0 ||
    activeFilters.selectedPrivateLists?.length > 0
  )));
  const showFavoritesOnly = showFavoritesOnlyProp ?? false;
  const [addPressed, setAddPressed] = useState(false);
  const [filterPressed, setFilterPressed] = useState(false);
  const filterLongPressTimer = useRef(null);
  const filterLongPressed = useRef(false);
  const filterLongPressJustFired = useRef(false);
  const filterButtonRef = useRef(null);
  const addLongPressTimer = useRef(null);
  const addLongPressed = useRef(false);
  const addLongPressJustFired = useRef(false);
  const [activeSort, setActiveSort] = useState(
    () => sessionStorage.getItem(SORT_STORAGE_KEY) || 'alphabetical'
  );
  const handleSortChange = useCallback((sort) => setActiveSort(sort), []);
  const [allUsers, setAllUsers] = useState([]);
  const [favoriteIds, setFavoriteIds] = useState([]);
  const [buttonIcons, setButtonIcons] = useState({ ...DEFAULT_BUTTON_ICONS });
  const [isDarkMode, setIsDarkMode] = useState(getDarkModePreference);
  const [sortSettings, setSortSettings] = useState(null);
  const [viewCounts, setViewCounts] = useState(null);
  // Langer Druck (Handy) bzw. Rechtsklick (Desktop) auf eine Kachel zeigt eine Vorschau des Rezepts,
  // wie die Rezeptauswahl in der Menü-Form. Versionen zählen über alle Rezepte (nicht nur die gefilterten),
  // damit die Nummer der in der Rezeptansicht entspricht.
  const tVorschau = useTexte(rezeptvorschauTexte);
  const rezeptHinweis = useRezeptHinweis(alleRezepte || recipes, allUsers);
  const [vorschau, setVorschau] = useState(null);
  const langerDruck = useLangerDruck((rezept, { rect }) => setVorschau({ rezept, ursprung: rect }));
  
  // Load button icons on mount (first to minimize icon-switch delay)
  useEffect(() => {
    const loadButtonIcons = async () => {
      try {
        const icons = await getButtonIcons();
        setButtonIcons(icons);
      } catch (error) {
        console.error('Error loading button icons:', error);
        // Keep default values if loading fails
      }
    };
    loadButtonIcons();
  }, []);

  // Listen for dark mode changes
  useEffect(() => {
    const handler = (e) => setIsDarkMode(e.detail.isDark);
    window.addEventListener('darkModeChange', handler);
    return () => window.removeEventListener('darkModeChange', handler);
  }, []);

  // Persist carousel sort selection
  useEffect(() => {
    sessionStorage.setItem(SORT_STORAGE_KEY, activeSort);
  }, [activeSort]);

  // Load all users once on mount
  useEffect(() => {
    const loadUsers = async () => {
      const users = await getUsers();
      setAllUsers(users);
    };
    loadUsers();
  }, []);

  // Load sort settings on mount
  useEffect(() => {
    const loadSortSettings = async () => {
      try {
        const settings = await getSortSettings();
        setSortSettings(settings);
      } catch (error) {
        console.error('Error loading sort settings:', error);
      }
    };
    loadSortSettings();
  }, []);

  // Load recent view counts when trending sort is active and settings are loaded
  useEffect(() => {
    if (activeSort !== 'trending' || sortSettings === null) return;
    let cancelled = false;
    const days = sortSettings.trendingDays ?? DEFAULT_TRENDING_DAYS;
    const loadViewCounts = async () => {
      try {
        // Tech-Check K2: Einzelaufrufe plus Tagesdokumente (älter als 14 Tage).
        const counts = await getRecentRecipeViewCounts(days);
        if (cancelled) return;
        setViewCounts(counts);
      } catch (error) {
        if (!cancelled) {
          console.error('Error loading view counts:', error);
          setViewCounts(new Map());
        }
      }
    };
    loadViewCounts();
    return () => { cancelled = true; };
  }, [activeSort, sortSettings]);

  // Load favorite IDs when user changes or recipes change
  useEffect(() => {
    const loadFavorites = async () => {
      if (currentUser?.id) {
        const favorites = await getUserFavorites(currentUser.id);
        setFavoriteIds(favorites);
      } else {
        setFavoriteIds([]);
      }
    };
    loadFavorites();
  }, [currentUser?.id]);

  const handleFilterTouchStart = () => {
    setFilterPressed(true);
    filterLongPressed.current = false;
    filterLongPressTimer.current = setTimeout(() => {
      filterLongPressed.current = true;
    }, LONG_PRESS_DELAY_MS);
  };

  const handleFilterTouchEnd = (e) => {
    setFilterPressed(false);
    if (filterLongPressTimer.current) {
      clearTimeout(filterLongPressTimer.current);
      filterLongPressTimer.current = null;
    }
    e.preventDefault();
    if (filterLongPressed.current) {
      filterLongPressed.current = false;
      filterLongPressJustFired.current = true;
      setTimeout(() => { filterLongPressJustFired.current = false; }, LONG_PRESS_CLICK_SUPPRESSION_MS);
      onClearAllFilters?.();
    } else {
      onOpenSearch?.();
    }
  };

  const handleFilterTouchCancel = () => {
    setFilterPressed(false);
    if (filterLongPressTimer.current) {
      clearTimeout(filterLongPressTimer.current);
      filterLongPressTimer.current = null;
    }
    filterLongPressed.current = false;
  };

  const handleFilterClick = () => {
    if (filterLongPressJustFired.current) {
      filterLongPressJustFired.current = false;
      return;
    }
    onOpenSearch?.();
  };

  // Longpress on the main "Rezept hinzufügen" button opens the Tutorial
  // form instead - same touchstart/touchend/click pattern as the filter
  // button above (touchend handles both press lengths and preventDefault()s
  // to suppress the click that would otherwise follow; the click handler is
  // the fallback for non-touch input).
  //
  // Der Longpress-Einstieg haengt an der Rollenberechtigung "Tutorial
  // anlegen" (UserManagement.js, "Funktionen nach Berechtigung"). Fehlt sie,
  // bleibt der Button ein reiner "Rezept hinzufügen"-Button: langes Druecken
  // legt dann genauso ein Rezept an wie kurzes.
  const canAddTutorial = !!currentUser?.addTutorial;
  const canEditTutorial = !!currentUser?.editTutorial;

  const handleAddTouchStart = () => {
    setAddPressed(true);
    addLongPressed.current = false;
    addLongPressTimer.current = setTimeout(() => {
      addLongPressed.current = true;
    }, LONG_PRESS_DELAY_MS);
  };

  const handleAddTouchEnd = (e) => {
    setAddPressed(false);
    if (addLongPressTimer.current) {
      clearTimeout(addLongPressTimer.current);
      addLongPressTimer.current = null;
    }
    e.preventDefault();
    if (addLongPressed.current && canAddTutorial) {
      addLongPressed.current = false;
      addLongPressJustFired.current = true;
      setTimeout(() => { addLongPressJustFired.current = false; }, LONG_PRESS_CLICK_SUPPRESSION_MS);
      onAddTutorial?.();
    } else {
      addLongPressed.current = false;
      onAddRecipe();
    }
  };

  const handleAddTouchCancel = () => {
    setAddPressed(false);
    if (addLongPressTimer.current) {
      clearTimeout(addLongPressTimer.current);
      addLongPressTimer.current = null;
    }
    addLongPressed.current = false;
  };

  const handleAddClick = () => {
    if (addLongPressJustFired.current) {
      addLongPressJustFired.current = false;
      return;
    }
    onAddRecipe();
  };

  // Generate dynamic heading based on filters
  const getHeading = () => {
    if (activePrivateListName) {
      return activePrivateListName;
    }
    if (!categoryFilter) {
      return showFavoritesOnly ? t('meinKochbuch') : tB('kochbuch');
    }
    // Speisekategorie als Listenwert (Mehrsprachigkeit PR 5), gespeichert bleibt der deutsche Wert
    const kategorie = listenwerte.text('mealCategories', categoryFilter);
    return showFavoritesOnly ? t('meineKategorie', { kategorie }) : kategorie;
  };

  const userCanEdit = canEditRecipes(currentUser);

  // Group recipes by parent first
  const allRecipeGroups = groupRecipesByParent(recipes);

  // Filter and sort recipe groups with memoization for performance
  const recipeGroups = useMemo(() => {
    // Filter groups based on favorites if enabled
    let filteredGroups = showFavoritesOnly
      ? allRecipeGroups.filter(group => group.allRecipes.some(r => favoriteIds.includes(r.id)))
      : allRecipeGroups;

    // Filter by search term
    if (searchTerm && searchTerm.trim()) {
      // Akzente zählen nicht: „creme“ findet „Crème Brûlée“ (suchText.js)
      const suche = suchText(searchTerm.trim());
      filteredGroups = filteredGroups.filter(group => {
        // Search in any recipe title within the group
        return group.allRecipes.some(recipe =>
          titelFassungen(recipe, inhalteUebersetzen).some(titel => suchText(titel).includes(suche))
        );
      });
    }

    // Sort groups based on active sort option
    const titelVon = (recipe) => rezeptTitel(recipe, sprache, inhalteUebersetzen);
    return sortRecipeGroups(filteredGroups, activeSort, sortSettings, viewCounts, { favoriteIds, cookDatesMap, seasonMatrixEntries, nutritionReferenceRows, titelVon });
  }, [allRecipeGroups, showFavoritesOnly, favoriteIds, searchTerm, activeSort, sortSettings, viewCounts, cookDatesMap, seasonMatrixEntries, nutritionReferenceRows, sprache, inhalteUebersetzen]);

  // Buchstabenleiste (Rückmeldung 18.12.2026): nur in der alphabetischen Sortierung, sonst stimmen die Buchstaben
  // nicht mit der Reihenfolge überein. Erster Rezept-Stapel je Anfangsbuchstabe, nach demselben Titel wie die
  // Sortierung; seine Karte ist das Sprungziel.
  const gridRef = useRef(null);
  const buchstabenAnkerMap = useMemo(() => {
    if (activeSort !== 'alphabetical' || !showRecipes || recipeGroups.length < BUCHSTABENLEISTE_AB) return null;
    return buchstabenAnker(recipeGroups.map((group) => ({
      schluessel: group.primaryRecipe.id,
      titel: rezeptTitel(group.primaryRecipe, sprache, inhalteUebersetzen),
    })));
  }, [activeSort, showRecipes, recipeGroups, sprache, inhalteUebersetzen]);
  const buchstabeJeStapel = useMemo(() => (buchstabenAnkerMap
    ? new Map(Array.from(buchstabenAnkerMap, ([buchstabe, schluessel]) => [schluessel, buchstabe]))
    : null), [buchstabenAnkerMap]);

  const handleRecipeClick = (group) => {
    // Select the recipe that is at the top according to current sorting order
    // This ensures consistency between the overview and detail view
    const sortedVersions = sortRecipeVersions(group.allRecipes, currentUser?.id, (userId, recipeId) => favoriteIds.includes(recipeId), recipes);
    const topRecipe = sortedVersions[0] || group.primaryRecipe;
    onSelectRecipe(topRecipe);
  };

  const selectedMealCategories = activeFilters?.selectedCategories;
  const visibleTutorials = useMemo(
    () => filterTutorialsByMealCategory(tutorials, categoryFilter, selectedMealCategories),
    [tutorials, categoryFilter, selectedMealCategories]
  );

  // Die Pillen "Rezepte" und "Tutorials" (Suchoverlay bzw. Filter-Sidebar)
  // schalten die beiden Inhaltsarten des Feeds einzeln ab. Beide sind
  // standardmaessig aktiv, der Feed sieht dann aus wie bisher.
  // Tutorials are woven into the "Kochbuch" view whether or not filters are
  // active, so they stay discoverable in a filtered result too - only private
  // lists exclude them, since they're global content that doesn't belong to
  // any one private list.
  const feedEntries = useMemo(() => {
    const tutorialEntries = (showTutorials && !activePrivateListId) ? visibleTutorials : [];
    if (!showRecipes) {
      // Ohne Rezepte gibt es nichts, worin die Tutorials eingewoben werden
      // koennten - sie bilden den Feed dann allein.
      return tutorialEntries.map((tutorial, index) => ({ type: 'tutorial', tutorial, slot: index }));
    }
    return weaveTutorialsIntoGroups(recipeGroups, tutorialEntries);
  }, [recipeGroups, visibleTutorials, showRecipes, showTutorials, activePrivateListId]);

  // Helper function to get author name
  const getAuthorName = (authorId) => {
    if (!authorId) return null;
    const author = allUsers.find(u => u.id === authorId);
    if (!author) return null;
    return author.vorname;
  };

  return (
    <div className="recipe-list-container">
      <div className="recipe-list-header">
        <div className="recipe-list-header-top">
          <div className="recipe-list-title-area">
            <h2 className={currentUser?.sortCarousel ? 'recipe-list-heading--replaced-on-mobile' : ''}>{getHeading()}</h2>
            {currentUser?.sortCarousel && (
              <SortCarousel activeSort={activeSort} onSortChange={handleSortChange} />
            )}
          </div>
          <div className="recipe-list-actions">
            <div className="filter-group">
              <button 
                  ref={filterButtonRef}
                  className={`filter-button ${hasActiveFilters ? 'has-active-filters' : ''} ${filterPressed ? 'pressed' : ''}`}
                  onTouchStart={handleFilterTouchStart}
                  onTouchEnd={handleFilterTouchEnd}
                  onTouchCancel={handleFilterTouchCancel}
                  onClick={handleFilterClick}
                  onMouseDown={() => setFilterPressed(true)}
                  onMouseUp={() => setFilterPressed(false)}
                  onMouseLeave={() => setFilterPressed(false)}
                  title={t('weitereFilter')}
                >
                  {hasActiveFilters ? (
                    isBase64Image(getEffectiveIcon(buttonIcons, 'filterButtonActive', isDarkMode)) ? (
                      <img src={getEffectiveIcon(buttonIcons, 'filterButtonActive', isDarkMode)} alt={t('filterAktiv')} className="button-icon-image" draggable="false" />
                    ) : (
                      getEffectiveIcon(buttonIcons, 'filterButtonActive', isDarkMode)
                    )
                  ) : (
                    isBase64Image(getEffectiveIcon(buttonIcons, 'filterButton', isDarkMode)) ? (
                      <img src={getEffectiveIcon(buttonIcons, 'filterButton', isDarkMode)} alt={t('filter')} className="button-icon-image" draggable="false" />
                    ) : (
                      getEffectiveIcon(buttonIcons, 'filterButton', isDarkMode)
                    )
                  )}
                </button>
              {userCanEdit && (
                <>
                  {!activePrivateListId && (
                    <button
                      className={`add-icon-button ${addPressed ? 'pressed' : ''}`}
                      onClick={handleAddClick}
                      onTouchStart={handleAddTouchStart}
                      onTouchEnd={handleAddTouchEnd}
                      onTouchCancel={handleAddTouchCancel}
                      onMouseDown={() => setAddPressed(true)}
                      onMouseUp={() => setAddPressed(false)}
                      onMouseLeave={() => setAddPressed(false)}
                      title={canAddTutorial ? t('rezeptHinzufuegenTutorial') : t('rezeptHinzufuegen')}
                      aria-label={canAddTutorial ? t('rezeptHinzufuegenTutorial') : t('rezeptHinzufuegen')}
                    >
                      {isBase64Image(getEffectiveIcon(buttonIcons, 'addRecipe', isDarkMode)) ? (
                        <img src={getEffectiveIcon(buttonIcons, 'addRecipe', isDarkMode)} alt={t('rezeptHinzufuegen')} className="button-icon-image" draggable="false" />
                      ) : (
                        getEffectiveIcon(buttonIcons, 'addRecipe', isDarkMode)
                      )}
                    </button>
                  )}
                  {activePrivateListId && (
                    <button
                      className={`add-icon-button ${addPressed ? 'pressed' : ''}`}
                      onClick={() => onAddRecipe(activePrivateListId)}
                      onTouchStart={() => setAddPressed(true)}
                      onTouchEnd={() => setAddPressed(false)}
                      onTouchCancel={() => setAddPressed(false)}
                      onMouseDown={() => setAddPressed(true)}
                      onMouseUp={() => setAddPressed(false)}
                      onMouseLeave={() => setAddPressed(false)}
                      title={t('privatesRezeptHinzufuegen')}
                      aria-label={t('privatesRezeptHinzufuegen')}
                    >
                      {isBase64Image(getEffectiveIcon(buttonIcons, 'addPrivateRecipe', isDarkMode)) ? (
                        <img src={getEffectiveIcon(buttonIcons, 'addPrivateRecipe', isDarkMode)} alt={t('privatesRezeptHinzufuegen')} className="button-icon-image" draggable="false" />
                      ) : (
                        getEffectiveIcon(buttonIcons, 'addPrivateRecipe', isDarkMode)
                      )}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
      
      {feedEntries.length === 0 ? (
        <div className="empty-state">
          <p>
            {!showRecipes && !showTutorials
              ? t('leerNichts')
              : !showRecipes
                ? t('leerKeineTutorials')
                : searchTerm && searchTerm.trim() ? t('leerKeineTreffer') : showFavoritesOnly ? t('leerKeineFavoriten') : t('leerNochKeine')}
          </p>
          <p className="empty-hint">
            {!showRecipes && !showTutorials
              ? t('hinweisPillen')
              : !showRecipes
                ? t('hinweisPilleRezepte')
                : searchTerm && searchTerm.trim()
                  ? t('hinweisSuche', { suche: searchTerm.trim() })
                  : showFavoritesOnly
                    ? t('hinweisFavoriten')
                    : t('hinweisAnlegen')}
          </p>
        </div>
      ) : (
        <div className="recipe-grid" ref={gridRef}>
          {/* Ausnahme beim Weave ist der Speisekategorie-Filter: passt ein
              Tutorial mit zugeordneter Kategorie nicht dazu, faellt es raus. */}
          {feedEntries.map((entry) => {
            if (entry.type === 'tutorial') {
              return (
                <TutorialCard
                  key={`tutorial-slot-${entry.slot}`}
                  tutorial={entry.tutorial}
                  onEdit={canEditTutorial ? onEditTutorial : undefined}
                />
              );
            }
            const group = entry.group;
            // Sort versions to get the one that should be displayed first
            const sortedVersions = sortRecipeVersions(group.allRecipes, currentUser?.id, (userId, recipeId) => favoriteIds.includes(recipeId), recipes);
            const recipe = sortedVersions[0] || group.primaryRecipe;
            const isFavorite = favoriteIds.includes(recipe.id);
            const authorName = getAuthorName(recipe.authorId);
            return (
              <RecipeCard
                key={recipe.id}
                recipe={recipe}
                onClick={() => handleRecipeClick(group)}
                isFavorite={isFavorite}
                favoriteActiveIcon={getEffectiveIcon(buttonIcons, 'menuFavoritesButtonActive', isDarkMode)}
                isNew={isNewRecipe(recipe, sortSettings)}
                authorName={authorName}
                versionCount={group.versionCount}
                currentUser={currentUser}
                privateLists={privateLists}
                onAddToPrivateList={onAddToPrivateList}
                onRemoveFromPrivateList={onRemoveFromPrivateList}
                swipeRightIcon={getEffectiveIcon(buttonIcons, 'recipeCardSwipeRight', isDarkMode)}
                publicGroupId={publicGroupId}
                onMoveRecipeToPublic={onMoveRecipeToPublic}
                buchstabenAnker={buchstabeJeStapel?.get(group.primaryRecipe.id)}
                langerDruck={langerDruck}
              />
            );
          })}
        </div>
      )}
      {feedEntries.length > 0 && buchstabenAnkerMap && (
        <Buchstabenleiste anker={buchstabenAnkerMap} bereichRef={gridRef} />
      )}
      {vorschau && (
        <RezeptVorschau
          rezept={vorschau.rezept}
          hinweis={rezeptHinweis(vorschau.rezept, { autorImmer: true })}
          ursprung={vorschau.ursprung}
          onSchliessen={() => setVorschau(null)}
          aktionen={[{
            id: 'oeffnen',
            label: tVorschau('rezeptOeffnen'),
            // Die Kachel zeigt die oberste Version ihres Stapels; dieselbe öffnet auch ein Tipp
            onClick: () => onSelectRecipe(vorschau.rezept),
            symbol: <span className="rezept-vorschau-symbol" aria-hidden="true"><ChevronRightIcon size={20} /></span>,
          }]}
        />
      )}
    </div>
  );
}

export default RecipeList;
