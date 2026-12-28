import { useEffect, useMemo, useState } from 'react';
import { getCustomLists } from '../utils/customLists';
import { filtereRezepte } from '../utils/rezeptFilter';
import { hasHauptsaisonIngredient } from '../utils/recipeSortIndex';
import { resolveSelectedGroup } from '../utils/selectedGroup';

const KEINE_FILTER = {
  showDrafts: 'all',
  selectedCuisines: [],
  selectedCategories: [],
  selectedAuthors: [],
  selectedPrivateLists: [],
  selectedGroup: '',
};
const KEINE_ARTEN = { cuisineGroups: [], cuisineTypes: [], mealCategories: [] };
const KEINE_REZEPTE = [];

const alsListe = (wert) => (Array.isArray(wert) ? wert : [wert].filter(Boolean));

/** Rezepte einer Liste: Die öffentliche zeigt auch Rezepte ohne Liste und alle, die für sie veröffentlicht sind */
function rezepteDerListe(liste, recipes) {
  if (liste.type === 'public') return recipes.filter((r) => r.groupId === liste.id || !r.groupId || r.publishedToPublic);
  const eigene = new Set(Array.isArray(liste.recipeIds) ? liste.recipeIds : []);
  return recipes.filter((r) => r.groupId === liste.id || eigene.has(r.id));
}

/** Kulinarik und Speisekategorien, die in diesen Rezepten vorkommen: In einer Liste bieten die Filter nichts an, was sie leer ließe */
function nurVorhandene({ cuisineGroups, cuisineTypes, mealCategories }, recipes) {
  const kulinarik = new Set(recipes.flatMap((r) => alsListe(r.kulinarik)));
  const kategorien = new Set(recipes.flatMap((r) => alsListe(r.speisekategorie)));
  const typen = cuisineTypes.filter((typ) => kulinarik.has(typ));
  return {
    cuisineTypes: typen,
    cuisineGroups: cuisineGroups
      .map((gruppe) => ({ ...gruppe, children: (gruppe.children || []).filter((kind) => typen.includes(kind)) }))
      .filter((gruppe) => typen.includes(gruppe.name) || gruppe.children.length > 0),
    mealCategories: mealCategories.filter((kategorie) => kategorien.has(kategorie)),
  };
}

/**
 * Suche und Filter des Kochbuchs. Sie gelten auch in einer geöffneten Liste und bleiben beim Wechsel des Bereichs stehen.
 *
 * @param {object} daten - aus useAppDaten
 * @param {object} nav - aus useNavigation
 */
export default function useKochbuchFilter(daten, { currentView, selectedGroup: gemerkteListe }) {
  const { recipes, groups, privateLists, allUsers, seasonMatrixEntries, nutritionReferenceRows } = daten;
  const [searchTerm, setSearchTerm] = useState('');
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [showSeasonalOnly, setShowSeasonalOnly] = useState(false);
  // Inhaltsart der Kacheln: Rezepte und dazwischen Tutorials, beide abschaltbar
  const [showRecipes, setShowRecipes] = useState(true);
  const [showTutorials, setShowTutorials] = useState(true);
  const [recipeFilters, setRecipeFilters] = useState(KEINE_FILTER);
  // Kulinarik und Speisekategorien aus den Einstellungen; ohne sie fehlen nur diese Filter
  const [arten, setArten] = useState(KEINE_ARTEN);

  useEffect(() => {
    getCustomLists().then(({ cuisineGroups, cuisineTypes, mealCategories }) => setArten({
      cuisineGroups: cuisineGroups || [], cuisineTypes: cuisineTypes || [], mealCategories: mealCategories || [],
    })).catch(() => setArten(KEINE_ARTEN));
  }, []);

  const filtere = (teil) => setRecipeFilters((bisher) => ({ ...bisher, ...teil }));
  const setzeZurueck = () => {
    setRecipeFilters(KEINE_FILTER);
    setShowFavoritesOnly(false);
    setShowSeasonalOnly(false);
    setSearchTerm('');
  };

  // Die geöffnete Liste immer aus dem laufenden Abo: Der beim Öffnen gemerkte Stand veraltet, etwa wenn ein Mitglied geht. Er gilt nur,
  // solange das Abo die Liste nicht (mehr) führt.
  const selectedGroup = useMemo(() => resolveSelectedGroup(groups, gemerkteListe), [groups, gemerkteListe]);
  const inPrivaterListe = currentView === 'groups' && selectedGroup?.type === 'private';
  const saisonAnsicht = currentView === 'seasonalRecipes';

  // Vor allen Filtern: die Rezepte der geöffneten Liste und die des Kochbuchs, in der saisonalen Ansicht nur mit einer Zutat in Hauptsaison
  const listenRezepte = useMemo(() => {
    if (!selectedGroup) return KEINE_REZEPTE;
    const alle = rezepteDerListe(selectedGroup, recipes);
    return selectedGroup.type === 'public' ? alle : filtereRezepte(alle, { entwuerfe: recipeFilters.showDrafts });
  }, [selectedGroup, recipes, recipeFilters.showDrafts]);
  const kochbuchVorrat = useMemo(() => (saisonAnsicht
    ? recipes.filter((recipe) => hasHauptsaisonIngredient(recipe, seasonMatrixEntries, undefined, nutritionReferenceRows))
    : recipes
  ), [saisonAnsicht, recipes, seasonMatrixEntries, nutritionReferenceRows]);

  const filter = useMemo(() => ({
    kulinarik: recipeFilters.selectedCuisines,
    kulinarikGruppen: arten.cuisineGroups,
    kategorien: recipeFilters.selectedCategories,
    autoren: recipeFilters.selectedAuthors,
    listen: recipeFilters.selectedPrivateLists,
    gruppen: groups,
    nurSaison: showSeasonalOnly,
    saisonmatrix: seasonMatrixEntries,
    naehrwertZeilen: nutritionReferenceRows,
  }), [recipeFilters, arten.cuisineGroups, groups, showSeasonalOnly, seasonMatrixEntries, nutritionReferenceRows]);

  // Gemerkt, damit die Liste nur bei neuen Daten oder Filtern neu gruppiert und sortiert (Tech-Check P3)
  const kochbuchRezepte = useMemo(
    () => filtereRezepte(kochbuchVorrat, { ...filter, entwuerfe: recipeFilters.showDrafts, liste: recipeFilters.selectedGroup }),
    [kochbuchVorrat, filter, recipeFilters.showDrafts, recipeFilters.selectedGroup]
  );
  const selectedGroupRecipes = useMemo(
    () => filtereRezepte(listenRezepte, selectedGroup?.type === 'private' ? { ...filter, listen: [] } : filter),
    [listenRezepte, filter, selectedGroup?.type]
  );

  // Was die Filter zur Auswahl stellen
  const vorrat = inPrivaterListe ? listenRezepte : kochbuchVorrat;
  const auswahl = useMemo(() => (inPrivaterListe ? nurVorhandene(arten, vorrat) : arten), [inPrivaterListe, arten, vorrat]);
  const availableAuthors = useMemo(() => {
    const autoren = new Set(vorrat.map((r) => r.authorId));
    return allUsers.filter((u) => !u.versteckt && autoren.has(u.id)).map((u) => ({ id: u.id, name: u.vorname }));
  }, [allUsers, vorrat]);

  return {
    searchTerm,
    setSearchTerm,
    recipeFilters,
    showFavoritesOnly,
    setShowFavoritesOnly,
    showSeasonalOnly,
    showRecipes,
    showTutorials,
    mealCategories: arten.mealCategories,
    selectedGroup,
    selectedGroupRecipes,
    kochbuchRezepte,
    saisonAnsicht,
    // Ist genau eine private Liste gewählt, legt „Rezept hinzufügen“ das neue Rezept dort ab
    activePrivateListId: recipeFilters.selectedGroup
      || (recipeFilters.selectedPrivateLists.length === 1 ? recipeFilters.selectedPrivateLists[0] : null),
    setzeZurueck,
    leereKulinarik: () => filtere({ selectedCuisines: [] }),
    /** Nur die Rezepte einer Liste; Suche und Favoriten bleiben */
    zeigeListe: (groupId) => setRecipeFilters({ ...KEINE_FILTER, selectedGroup: groupId || '' }),
    /** Alles wieder wie beim Öffnen der App */
    zeigeAlles: () => {
      setzeZurueck();
      setShowRecipes(true);
      setShowTutorials(true);
    },
    // Dieselben Filter am Rechner neben dem Kochbuch (RecipeFilterSidebar) und auf dem Handy in der Suche (MobileSearchOverlay)
    filterProps: {
      recipes: vorrat,
      searchTerm,
      showFavoritesOnly,
      onFavoritesToggle: setShowFavoritesOnly,
      showSeasonalOnly,
      onSeasonalToggle: setShowSeasonalOnly,
      showRecipes,
      onRecipesToggle: setShowRecipes,
      showTutorials,
      onTutorialsToggle: setShowTutorials,
      cuisineTypes: auswahl.cuisineTypes,
      cuisineGroups: auswahl.cuisineGroups,
      selectedCuisines: recipeFilters.selectedCuisines,
      onCuisineFilterChange: (selectedCuisines) => filtere({ selectedCuisines }),
      mealCategories: auswahl.mealCategories,
      selectedCategories: recipeFilters.selectedCategories,
      onMealCategoryFilterChange: (selectedCategories) => filtere({ selectedCategories }),
      availableAuthors,
      selectedAuthors: recipeFilters.selectedAuthors,
      onAuthorFilterChange: (selectedAuthors) => filtere({ selectedAuthors }),
      showPrivateListFilters: !inPrivaterListe,
      privateLists: inPrivaterListe ? [] : privateLists,
      selectedPrivateLists: inPrivaterListe ? [] : recipeFilters.selectedPrivateLists,
      onPrivateListFilterChange: (selectedPrivateLists) => filtere({ selectedPrivateLists }),
    },
  };
}
