import React from 'react';
import RecipeFilterSidebar from '../components/RecipeFilterSidebar';
import RecipeList from '../components/RecipeList';
import useListenName from '../hooks/useListenName';
import { useTexte } from '../contexts/SpracheContext';
import kochbuchTexte from '../i18n/texte/kochbuch';

/**
 * Das Kochbuch: links die Filter (am Rechner), daneben die Rezepte. Dieselbe Ansicht zeigt die saisonalen Rezepte und die Rezepte einer
 * Liste, dann mit deren Namen als Überschrift.
 *
 * @param {object} props
 * @param {object} props.currentUser
 * @param {object} props.daten - aus useAppDaten
 * @param {object} props.filter - aus useKochbuchFilter
 * @param {object} props.rezepte - aus useRezeptAktionen
 * @param {object} props.rezeptformular - aus useRezeptformular
 * @param {object} props.tutorialformular - aus useTutorialFormular
 * @param {function(): void} props.onOpenSearch
 */
export default function KochbuchAnsicht({ currentUser, daten, filter, rezepte, rezeptformular, tutorialformular, onOpenSearch }) {
  const t = useTexte(kochbuchTexte);
  const listenName = useListenName();
  const { activePrivateListId, setSearchTerm, setzeZurueck } = filter;
  const liste = daten.groups.find((g) => g.id === activePrivateListId);

  return (
    <div className="recipe-overview-layout">
      <RecipeFilterSidebar
        {...filter.filterProps}
        currentUser={currentUser}
        onSearchChange={setSearchTerm}
        onClearAllFilters={setzeZurueck}
        onAddRecipe={rezeptformular.neu}
        activePrivateListId={activePrivateListId}
      />
      <div className="recipe-overview-main">
        <RecipeList
          recipes={filter.kochbuchRezepte}
          onSelectRecipe={rezepte.zeige}
          onAddRecipe={rezeptformular.neu}
          onAddTutorial={tutorialformular.neu}
          onEditTutorial={tutorialformular.bearbeite}
          tutorials={daten.tutorials}
          currentUser={currentUser}
          searchTerm={filter.searchTerm}
          onOpenSearch={onOpenSearch}
          onClearSearch={() => setSearchTerm('')}
          activePrivateListName={filter.saisonAnsicht ? t('saisonaleRezepte') : liste && listenName(liste)}
          activePrivateListId={activePrivateListId}
          activeFilters={filter.recipeFilters}
          onClearCuisineFilter={filter.leereKulinarik}
          onClearAllFilters={setzeZurueck}
          showFavoritesOnly={filter.showFavoritesOnly}
          showSeasonalOnly={filter.showSeasonalOnly}
          showRecipes={filter.showRecipes}
          showTutorials={filter.showTutorials}
          onShowFavoritesOnlyChange={filter.setShowFavoritesOnly}
          privateLists={daten.assignableLists}
          onAddToPrivateList={rezepte.legeInListe}
          onRemoveFromPrivateList={rezepte.nimmAusListe}
          publicGroupId={daten.publicGroupId}
          onMoveRecipeToPublic={rezepte.macheOeffentlich}
          cookDatesMap={daten.cookDatesMap}
          seasonMatrixEntries={daten.seasonMatrixEntries}
          alleRezepte={daten.recipes}
        />
      </div>
    </div>
  );
}
