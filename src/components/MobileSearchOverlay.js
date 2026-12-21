import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import StarIcon from './icons/StarIcon';
import './MobileSearchOverlay.css';
import { fuzzyFilter } from '../utils/fuzzySearch';
import { getUserFavorites } from '../utils/userFavorites';
import { expandCuisineSelection } from '../utils/customLists';
import { hasHauptsaisonIngredient } from '../utils/recipeSortIndex';
import { useNutritionReference } from '../contexts/NutritionReferenceContext';
import { useListenwerte, useRezeptTitel, useSprache, useTexte } from '../contexts/SpracheContext';
import kochbuchTexte from '../i18n/texte/kochbuch';
import { titelFassungen } from '../i18n/rezeptTitel';
import { splitIntoTwoRows, reorderActiveFirst } from '../utils/pillCarousel';
import useFadeOutClose from '../hooks/useFadeOutClose';
import useModalScrollLock from '../hooks/useModalScrollLock';
import useListenName, { useListenNamenSuche, passtZurSuche } from '../hooks/useListenName';
import { rezeptHauptbildUrl } from '../utils/rezeptBilder';
import useKategorieBilder from '../hooks/useKategorieBilder';
import { suchText } from '../utils/suchText';

const DEBOUNCE_DELAY_MS = 200;
// Delay in ms before auto-focusing the input – gives the slide-up animation
// a head-start before the keyboard appears, preventing a jarring layout jump.
const FOCUS_DELAY_MS = 120;

const MAX_CUISINE_TYPE_PILLS = 5;
const CUISINE_USAGE_STORAGE_KEY = 'mobileSearch_cuisineUsage';

function getCuisineUsageCounts() {
  try {
    const stored = localStorage.getItem(CUISINE_USAGE_STORAGE_KEY);
    return stored ? JSON.parse(stored) : {};
  } catch {
    return {};
  }
}

function incrementCuisineUsage(cuisineName) {
  const counts = getCuisineUsageCounts();
  counts[cuisineName] = (counts[cuisineName] || 0) + 1;
  try {
    localStorage.setItem(CUISINE_USAGE_STORAGE_KEY, JSON.stringify(counts));
  } catch (e) {
    // ignore storage errors
  }
}

/**
 * Compute all cuisine types sorted by usage frequency (localStorage) desc,
 * then recipe count desc. Only includes types that have at least one recipe.
 */
function computeAllSortedCuisineTypes(recipes, cuisineTypes) {
  if (!cuisineTypes || cuisineTypes.length === 0) return [];
  const recipeList = recipes || [];
  const recipeCounts = {};
  recipeList.forEach((recipe) => {
    const kulinarik = Array.isArray(recipe.kulinarik) ? recipe.kulinarik : [];
    kulinarik.forEach((k) => {
      recipeCounts[k] = (recipeCounts[k] || 0) + 1;
    });
  });
  const usageCounts = getCuisineUsageCounts();
  return cuisineTypes
    .filter((type) => recipeCounts[type] > 0)
    .sort((a, b) => {
      const usageDiff = (usageCounts[b] || 0) - (usageCounts[a] || 0);
      if (usageDiff !== 0) return usageDiff;
      return (recipeCounts[b] || 0) - (recipeCounts[a] || 0);
    });
}

/**
 * Compute the top cuisine type pills from the given recipes.
 * Sorts by: usage frequency (localStorage) desc, then recipe count desc.
 * Returns at most MAX_CUISINE_TYPE_PILLS entries.
 */
function computeTopCuisineTypes(recipes, cuisineTypes) {
  return computeAllSortedCuisineTypes(recipes, cuisineTypes).slice(0, MAX_CUISINE_TYPE_PILLS);
}

function MobileSearchOverlay({ isOpen, onClose: onCloseProp, recipes, onSelectRecipe, onSearch, onClearSearch, currentUser, showFavoritesOnly: showFavoritesOnlyProp, showSeasonalOnly: showSeasonalOnlyProp, showRecipes: showRecipesProp, showTutorials: showTutorialsProp, onFavoritesToggle, onSeasonalToggle, onRecipesToggle, onTutorialsToggle, seasonMatrixEntries = [], cuisineTypes, cuisineGroups, onCuisineFilterChange, selectedCuisines: selectedCuisinesProp, mealCategories, onMealCategoryFilterChange, selectedCategories: selectedCategoriesProp, availableAuthors, onAuthorFilterChange, selectedAuthors: selectedAuthorsProp, privateLists, onPrivateListFilterChange, selectedPrivateLists: selectedPrivateListsProp, searchTerm: searchTermProp, showPrivateListFilters = true }) {
  const [closing, onClose] = useFadeOutClose(onCloseProp);
  // Seite hinter dem Filterdialog nicht mitscrollen lassen
  useModalScrollLock(!!isOpen);
  const { rows: nutritionReferenceRows } = useNutritionReference();
  // Mehrsprachigkeit PR 3: Titel in der geltenden Sprache, die Suche findet Original und Übersetzung
  const zeigeTitel = useRezeptTitel();
  const listen = useListenwerte();
  const t = useTexte(kochbuchTexte);
  // Systemliste „Für dich entdeckt“ in der geltenden Sprache, eigene Listennamen, wie sie sind (PR 6p)
  const listenName = useListenName();
  const listenNamenSuche = useListenNamenSuche();
  const { inhalteUebersetzen } = useSprache();
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedTerm, setDebouncedTerm] = useState('');
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [showSeasonalOnly, setShowSeasonalOnly] = useState(false);
  // Inhaltsart-Pillen: beide standardmaessig aktiv, also alles sichtbar.
  const [showRecipes, setShowRecipes] = useState(true);
  const [showTutorials, setShowTutorials] = useState(true);
  const [favoriteIds, setFavoriteIds] = useState([]);
  const [selectedCuisines, setSelectedCuisines] = useState([]);
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [selectedAuthors, setSelectedAuthors] = useState([]);
  const [selectedPrivateLists, setSelectedPrivateLists] = useState([]);
  // panelBottom tracks how far from the bottom of the screen the panel sits
  // (= 0 normally, > 0 when the software keyboard is visible on iOS)
  const [panelBottom, setPanelBottom] = useState(0);
  const inputRef = useRef(null);
  // Keep a ref to the latest selectedCuisinesProp so the open-effect can read
  // it without re-triggering every time the parent filter changes.
  const selectedCuisinesPropRef = useRef(selectedCuisinesProp);
  selectedCuisinesPropRef.current = selectedCuisinesProp;
  const selectedCategoriesPropRef = useRef(selectedCategoriesProp);
  selectedCategoriesPropRef.current = selectedCategoriesProp;
  const selectedAuthorsPropRef = useRef(selectedAuthorsProp);
  selectedAuthorsPropRef.current = selectedAuthorsProp;
  const selectedPrivateListsPropRef = useRef(selectedPrivateListsProp);
  selectedPrivateListsPropRef.current = selectedPrivateListsProp;

  // Load favorite IDs when currentUser changes
  useEffect(() => {
    const loadFavorites = async () => {
      if (currentUser?.id) {
        const ids = await getUserFavorites(currentUser.id);
        setFavoriteIds(ids);
      } else {
        setFavoriteIds([]);
      }
    };
    loadFavorites();
  }, [currentUser?.id]);

  // Reset search and favorites filter when overlay opens/closes
  useEffect(() => {
    if (isOpen) {
      const initial = searchTermProp ?? '';
      setSearchTerm(initial);
      setDebouncedTerm(initial);
      setShowFavoritesOnly(showFavoritesOnlyProp ?? false);
      setShowSeasonalOnly(showSeasonalOnlyProp ?? false);
      setShowRecipes(showRecipesProp ?? true);
      setShowTutorials(showTutorialsProp ?? true);
      setSelectedCuisines(selectedCuisinesPropRef.current ?? []);
      setSelectedCategories(selectedCategoriesPropRef.current ?? []);
      setSelectedAuthors(selectedAuthorsPropRef.current ?? []);
      setSelectedPrivateLists(showPrivateListFilters ? (selectedPrivateListsPropRef.current ?? []) : []);
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, FOCUS_DELAY_MS);
      return () => clearTimeout(timer);
    }
  }, [isOpen, showFavoritesOnlyProp, showSeasonalOnlyProp, showRecipesProp, showTutorialsProp, showPrivateListFilters, searchTermProp]);

  // Debounce search term
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedTerm(searchTerm);
    }, DEBOUNCE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Close on ESC key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Track keyboard height via visualViewport so the panel floats just above it
  useEffect(() => {
    if (!isOpen) return;
    const vp = window.visualViewport;
    if (!vp) return;

    const update = () => {
      // Distance from the bottom of the visual viewport to the bottom of the
      // layout viewport = how much of the screen is covered by the keyboard.
      const keyboardHeight = Math.max(
        0,
        window.innerHeight - vp.height - vp.offsetTop
      );
      setPanelBottom(keyboardHeight);
    };

    update();
    vp.addEventListener('resize', update);
    vp.addEventListener('scroll', update);
    return () => {
      vp.removeEventListener('resize', update);
      vp.removeEventListener('scroll', update);
    };
  }, [isOpen]);

  const baseRecipes = useMemo(() => {
    // Die Rezepte-Pille blendet die Rezept-Kacheln komplett aus - das
    // Overlay listet ohnehin nur Rezepte, keine Tutorials.
    if (!showRecipes) return [];
    let list = recipes || [];
    if (showFavoritesOnly) {
      list = list.filter((r) => favoriteIds.includes(r.id));
    }
    if (showSeasonalOnly) {
      list = list.filter((r) => hasHauptsaisonIngredient(r, seasonMatrixEntries, undefined, nutritionReferenceRows));
    }
    if (selectedCuisines.length > 0) {
      const expanded = expandCuisineSelection(selectedCuisines, cuisineGroups || []);
      list = list.filter((r) => {
        const kulinarik = Array.isArray(r.kulinarik) ? r.kulinarik : [];
        return expanded.some((c) => kulinarik.includes(c));
      });
    }
    if (selectedCategories.length > 0) {
      list = list.filter((r) => {
        const speisekategorie = Array.isArray(r.speisekategorie)
          ? r.speisekategorie
          : (r.speisekategorie ? [r.speisekategorie] : []);
        return selectedCategories.some((c) => speisekategorie.includes(c));
      });
    }
    if (selectedAuthors.length > 0) {
      list = list.filter((r) => selectedAuthors.includes(r.authorId));
    }
    if (showPrivateListFilters && selectedPrivateLists.length > 0) {
      list = list.filter((r) =>
        selectedPrivateLists.some((listId) => {
          if (r.groupId === listId) return true;
          const pl = (privateLists || []).find((g) => g.id === listId);
          return Array.isArray(pl?.recipeIds) && pl.recipeIds.includes(r.id);
        })
      );
    }
    return list;
  }, [recipes, showRecipes, showFavoritesOnly, showSeasonalOnly, favoriteIds, selectedCuisines, cuisineGroups, selectedCategories, selectedAuthors, selectedPrivateLists, privateLists, showPrivateListFilters, seasonMatrixEntries, nutritionReferenceRows]);

  const filteredRecipes = fuzzyFilter(
    baseRecipes,
    debouncedTerm,
    (recipe) => titelFassungen(recipe, inhalteUebersetzen).join(' · ')
  );
  // Kacheln ohne eigenes Bild zeigen das Kategoriebild (rezeptBilder.js); geladen erst bei offener Suche
  const kategorieBilder = useKategorieBilder(isOpen ? filteredRecipes : []);

  const handleSelect = useCallback((recipe) => {
    onClose();
    onSelectRecipe(recipe);
  }, [onClose, onSelectRecipe]);

  const handleInputKeyDown = (e) => {
    if (e.key === 'Enter') {
      const term = debouncedTerm || searchTerm;
      if (term && onSearch) {
        onSearch(term);
        onClose();
      } else if (filteredRecipes.length > 0) {
        handleSelect(filteredRecipes[0]);
      }
    }
  };

  const handleClear = () => {
    setSearchTerm('');
    setDebouncedTerm('');
    if (onClearSearch) onClearSearch();
    inputRef.current?.focus();
  };

  const topCuisineTypes = useMemo(
    () => computeTopCuisineTypes(recipes, cuisineTypes),
    [recipes, cuisineTypes]
    // Note: getCuisineUsageCounts() is read inside computeTopCuisineTypes from localStorage.
    // The sort order is intentionally computed once per overlay open (when recipes/cuisineTypes change),
    // and will reflect updated usage counts the next time the overlay opens.
  );

  // Full sorted list (without the MAX_CUISINE_TYPE_PILLS cap) used to dynamically
  // expand search results when the filtered count drops below the cap.
  const allSortedCuisineTypes = useMemo(
    () => computeAllSortedCuisineTypes(recipes, cuisineTypes),
    [recipes, cuisineTypes]
  );

  const handleCuisinePillClick = (cuisineName) => {
    setSelectedCuisines((prev) => {
      const isSelected = prev.includes(cuisineName);
      const newValue = isSelected
        ? prev.filter((c) => c !== cuisineName)
        : [...prev, cuisineName];
      if (!isSelected) {
        incrementCuisineUsage(cuisineName);
      }
      onCuisineFilterChange?.(newValue);
      return newValue;
    });
  };

  const handleCategoryPillClick = (categoryName) => {
    setSelectedCategories((prev) => {
      const isSelected = prev.includes(categoryName);
      const newValue = isSelected
        ? prev.filter((c) => c !== categoryName)
        : [...prev, categoryName];
      onMealCategoryFilterChange?.(newValue);
      return newValue;
    });
  };

  const handleAuthorPillClick = (authorId) => {
    setSelectedAuthors((prev) => {
      const isSelected = prev.includes(authorId);
      const newValue = isSelected
        ? prev.filter((a) => a !== authorId)
        : [...prev, authorId];
      onAuthorFilterChange?.(newValue);
      return newValue;
    });
  };

  const handlePrivateListPillClick = (listId) => {
    setSelectedPrivateLists((prev) => {
      const isSelected = prev.includes(listId);
      // Single-select: deselect if already active, otherwise select only this one
      const newValue = isSelected ? [] : [listId];
      onPrivateListFilterChange?.(newValue);
      return newValue;
    });
  };

  const allCuisinePills = useMemo(() => {
    const result = [...topCuisineTypes];
    const seen = new Set(topCuisineTypes);
    for (const g of cuisineGroups || []) {
      if (!seen.has(g.name)) {
        result.push(g.name);
        seen.add(g.name);
      }
    }
    return result;
  }, [topCuisineTypes, cuisineGroups]);

  const visibleCuisinePills = useMemo(() => {
    if (!debouncedTerm) return allCuisinePills;
    const lower = suchText(debouncedTerm);
    const result = [];
    const seen = new Set();
    const groupNames = new Set((cuisineGroups || []).map((g) => g.name));
    let cuisineTypeCount = 0;
    allCuisinePills.forEach((name) => {
      if ([name, listen.kulinarik(name)].some((text) => suchText(text).includes(lower))) {
        if (!seen.has(name)) {
          result.push(name);
          seen.add(name);
          if (!groupNames.has(name)) {
            cuisineTypeCount++;
          }
        }
        // If this is a cuisine group, also show its child types
        const group = (cuisineGroups || []).find((g) => g.name === name);
        if (group) {
          (group.children || []).forEach((child) => {
            if (!seen.has(child)) {
              result.push(child);
              seen.add(child);
              cuisineTypeCount++;
            }
          });
        }
      }
    });
    // If fewer than MAX_CUISINE_TYPE_PILLS cuisine type pills matched, dynamically
    // add further matching types from the full sorted list (sorted by usage frequency
    // and recipe count) to keep the list as helpful as possible.
    if (cuisineTypeCount < MAX_CUISINE_TYPE_PILLS) {
      for (const type of allSortedCuisineTypes) {
        if (cuisineTypeCount >= MAX_CUISINE_TYPE_PILLS) break;
        if (!seen.has(type) && suchText(type).includes(lower)) {
          result.push(type);
          seen.add(type);
          cuisineTypeCount++;
        }
      }
    }
    return result;
  }, [allCuisinePills, debouncedTerm, cuisineGroups, allSortedCuisineTypes, listen]);

  // Row membership stays stable regardless of selection; within each row,
  // active (selected) pills are always shown first (leftmost).
  const [cuisineRow1Base, cuisineRow2Base] = useMemo(
    () => splitIntoTwoRows(visibleCuisinePills),
    [visibleCuisinePills]
  );
  const cuisinePillsRow1 = useMemo(
    () => reorderActiveFirst(cuisineRow1Base, selectedCuisines),
    [cuisineRow1Base, selectedCuisines]
  );
  const cuisinePillsRow2 = useMemo(
    () => reorderActiveFirst(cuisineRow2Base, selectedCuisines),
    [cuisineRow2Base, selectedCuisines]
  );

  // Speisekategorien with at least one matching recipe
  const availableCategories = useMemo(() => {
    if (!mealCategories || mealCategories.length === 0) return [];
    const recipeList = recipes || [];
    const recipeCounts = {};
    recipeList.forEach((recipe) => {
      const speisekategorie = Array.isArray(recipe.speisekategorie)
        ? recipe.speisekategorie
        : (recipe.speisekategorie ? [recipe.speisekategorie] : []);
      speisekategorie.forEach((c) => {
        recipeCounts[c] = (recipeCounts[c] || 0) + 1;
      });
    });
    return mealCategories.filter((category) => recipeCounts[category] > 0);
  }, [recipes, mealCategories]);

  const visibleCategoryPills = useMemo(() => {
    if (!debouncedTerm) return availableCategories;
    const lower = suchText(debouncedTerm);
    return availableCategories.filter((name) => [name, listen.text('mealCategories', name)]
      .some((text) => suchText(text).includes(lower)));
  }, [availableCategories, debouncedTerm, listen]);

  // Row membership stays stable regardless of selection; within each row,
  // active (selected) pills are always shown first (leftmost).
  const [categoryRow1Base, categoryRow2Base] = useMemo(
    () => splitIntoTwoRows(visibleCategoryPills),
    [visibleCategoryPills]
  );
  const categoryPillsRow1 = useMemo(
    () => reorderActiveFirst(categoryRow1Base, selectedCategories),
    [categoryRow1Base, selectedCategories]
  );
  const categoryPillsRow2 = useMemo(
    () => reorderActiveFirst(categoryRow2Base, selectedCategories),
    [categoryRow2Base, selectedCategories]
  );

  // Author pills: filtered by search term, active (selected) authors shown first
  const orderedAuthorPills = useMemo(() => {
    let authors = availableAuthors || [];
    if (debouncedTerm) {
      const lower = suchText(debouncedTerm);
      authors = authors.filter((a) => suchText(a.name).includes(lower));
    }
    const active = authors.filter((a) => selectedAuthors.includes(a.id));
    const inactive = authors.filter((a) => !selectedAuthors.includes(a.id));
    return [...active, ...inactive];
  }, [availableAuthors, selectedAuthors, debouncedTerm]);

  // Private list pills: filtered by search term, active (selected) lists shown first
  const orderedPrivateListPills = useMemo(() => {
    let lists = privateLists || [];
    if (debouncedTerm) {
      const lower = suchText(debouncedTerm);
      lists = lists.filter((l) => passtZurSuche(listenNamenSuche(l), lower));
    }
    const active = lists.filter((l) => selectedPrivateLists.includes(l.id));
    const inactive = lists.filter((l) => !selectedPrivateLists.includes(l.id));
    return [...active, ...inactive];
  }, [privateLists, selectedPrivateLists, debouncedTerm, listenNamenSuche]);

  if (!isOpen) return null;

  return (
    <div
      className={`mobile-search-overlay${closing ? ' mobile-search-overlay--closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={t('rezepteSuchen')}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {/* Panel sits at the bottom of the visible viewport, above the keyboard */}
      <div
        className="mobile-search-panel"
        style={{ bottom: panelBottom }}
      >
        {/* Tiles carousel – displayed at the top of the panel */}
        <div className="mobile-search-results" role="listbox" aria-label={t('suchergebnisse')}>
          {!showRecipes && (
            <p className="mobile-search-no-results">{t('rezepteAusgeblendet')}</p>
          )}
          {showRecipes && debouncedTerm && filteredRecipes.length === 0 && (
            <p className="mobile-search-no-results">
              {showFavoritesOnly ? t('keinFavoritGefunden') : t('keineRezepteGefunden')}
            </p>
          )}
          {showRecipes && !debouncedTerm && filteredRecipes.length === 0 && showFavoritesOnly && (
            <p className="mobile-search-no-results">{t('keineFavorisierten')}</p>
          )}
          {showRecipes && !debouncedTerm && filteredRecipes.length === 0 && (selectedCuisines.length > 0 || selectedCategories.length > 0) && !showFavoritesOnly && (
            <p className="mobile-search-no-results">{t('keineFuerFilter')}</p>
          )}
          {filteredRecipes.length > 0 && (
            <div className="mobile-search-tiles-grid">
              {filteredRecipes.map((recipe) => (
                <button
                  key={recipe.id}
                  className="mobile-search-tile"
                  role="option"
                  aria-selected="false"
                  onClick={() => handleSelect(recipe)}
                >
                  <div className="mobile-search-tile-image">
                    {rezeptHauptbildUrl(recipe, kategorieBilder) ? (
                      <img src={rezeptHauptbildUrl(recipe, kategorieBilder)} alt="" aria-hidden="true" />
                    ) : (
                      <span className="mobile-search-tile-placeholder" aria-hidden="true">
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="3" y="3" width="18" height="18" rx="3" />
                          <circle cx="8.5" cy="8.5" r="1.5" />
                          <polyline points="21 15 16 10 5 21" />
                        </svg>
                      </span>
                    )}
                  </div>
                  <span className="mobile-search-tile-title">{zeigeTitel(recipe)}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Favorites filter – directly below the carousel */}
        <div className="mobile-search-favorites-row">
          <button
            className={`mobile-search-filter-pill${showFavoritesOnly ? ' active' : ''}`}
            onClick={() => {
              const newValue = !showFavoritesOnly;
              setShowFavoritesOnly(newValue);
              onFavoritesToggle?.(newValue);
            }}
            aria-pressed={showFavoritesOnly}
            title={showFavoritesOnly ? t('alleAnzeigen') : t('nurFavoriten')}
          >
            <StarIcon /> {t('favoriten')}
          </button>
          <button
            className={`mobile-search-filter-pill${showSeasonalOnly ? ' active' : ''}`}
            onClick={() => {
              const newValue = !showSeasonalOnly;
              setShowSeasonalOnly(newValue);
              onSeasonalToggle?.(newValue);
            }}
            aria-pressed={showSeasonalOnly}
            title={showSeasonalOnly ? t('alleAnzeigen') : t('nurSaisonal')}
          >
            {t('saisonal')}
          </button>
          <button
            className={`mobile-search-filter-pill${showRecipes ? ' active' : ''}`}
            onClick={() => {
              const newValue = !showRecipes;
              setShowRecipes(newValue);
              onRecipesToggle?.(newValue);
            }}
            aria-pressed={showRecipes}
            title={showRecipes ? t('rezepteAusblenden') : t('rezepteEinblenden')}
          >
            {t('rezepte')}
          </button>
          <button
            className={`mobile-search-filter-pill${showTutorials ? ' active' : ''}`}
            onClick={() => {
              const newValue = !showTutorials;
              setShowTutorials(newValue);
              onTutorialsToggle?.(newValue);
            }}
            aria-pressed={showTutorials}
            title={showTutorials ? t('tutorialsAusblenden') : t('tutorialsEinblenden')}
          >
            {t('tutorials')}
          </button>
        </div>

        {/* Speisekategorien – two-row horizontal carousel below the favorites filter */}
        {/* Active (selected) pills are always shown first (leftmost) in the carousel */}
        {visibleCategoryPills.length > 0 && (
          <div className="mobile-search-cuisine-grid mobile-search-category-grid">
            {[categoryPillsRow1, categoryPillsRow2].filter((row) => row.length > 0).map((row, rowIndex) => (
              <div className="mobile-search-cuisine-row" key={rowIndex}>
                {row.map((name) => (
                  <button
                    key={name}
                    className={`mobile-search-filter-pill mobile-search-cuisine-pill${selectedCategories.includes(name) ? ' active' : ''}`}
                    onClick={() => handleCategoryPillClick(name)}
                    aria-pressed={selectedCategories.includes(name)}
                    title={selectedCategories.includes(name) ? t('filterAufheben') : t('nachFiltern', { name: listen.text('mealCategories', name) })}
                  >
                    {listen.text('mealCategories', name)}
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}

        {/* Kulinariktypen – two-row horizontal carousel below the favorites filter */}
        {/* Active (selected) pills are always shown first (leftmost) in the carousel */}
        {visibleCuisinePills.length > 0 && (
          <div className="mobile-search-cuisine-grid">
            {[cuisinePillsRow1, cuisinePillsRow2].filter((row) => row.length > 0).map((row, rowIndex) => (
              <div className="mobile-search-cuisine-row" key={rowIndex}>
                {row.map((name) => (
                  <button
                    key={name}
                    className={`mobile-search-filter-pill mobile-search-cuisine-pill${selectedCuisines.includes(name) ? ' active' : ''}`}
                    onClick={() => handleCuisinePillClick(name)}
                    aria-pressed={selectedCuisines.includes(name)}
                    title={selectedCuisines.includes(name) ? t('filterAufheben') : t('nachFiltern', { name: listen.kulinarik(name) })}
                  >
                    {listen.kulinarik(name)}
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}

        {/* Autorenfilter – single-row horizontal carousel below the cuisine filter */}
        {/* Active (selected) pills are always shown first (leftmost) in the carousel */}
        {orderedAuthorPills.length > 0 && (
          <div className="mobile-search-author-grid">
            {orderedAuthorPills.map((author) => (
              <button
                key={author.id}
                className={`mobile-search-filter-pill mobile-search-cuisine-pill${selectedAuthors.includes(author.id) ? ' active' : ''}`}
                onClick={() => handleAuthorPillClick(author.id)}
                aria-pressed={selectedAuthors.includes(author.id)}
                title={selectedAuthors.includes(author.id) ? t('filterAufheben') : t('nachFiltern', { name: author.name })}
              >
                {author.name}
              </button>
            ))}
          </div>
        )}

        {/* Private Listen-Karussell – single-row horizontal carousel below the author filter */}
        {/* Only visible for logged-in users; active (selected) lists shown first */}
        {showPrivateListFilters && currentUser && orderedPrivateListPills.length > 0 && (
          <div className="mobile-search-private-list-grid">
            {orderedPrivateListPills.map((list) => (
              <button
                key={list.id}
                className={`mobile-search-filter-pill mobile-search-cuisine-pill${selectedPrivateLists.includes(list.id) ? ' active' : ''}`}
                onClick={() => handlePrivateListPillClick(list.id)}
                aria-pressed={selectedPrivateLists.includes(list.id)}
                title={selectedPrivateLists.includes(list.id) ? t('filterAufheben') : t('nachFiltern', { name: listenName(list) })}
              >
                {listenName(list)}
              </button>
            ))}
          </div>
        )}

        {/* Search bar – anchored to the bottom of the panel, just above keyboard */}
        <div className="mobile-search-bar-row">
          <div className="mobile-search-input-wrapper">
            <span className="mobile-search-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </span>
            <input
              ref={inputRef}
              type="search"
              className="mobile-search-input"
              placeholder={t('durchsuchenPlatzhalter')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={handleInputKeyDown}
              aria-label={t('durchsuchen')}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck="false"
              enterKeyHint="search"
            />
            {searchTerm && (
              <button
                className="mobile-search-clear-btn"
                onClick={handleClear}
                aria-label={t('sucheLoeschen')}
                tabIndex={0}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
                </svg>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default MobileSearchOverlay;
