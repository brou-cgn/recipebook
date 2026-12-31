import React, { lazy } from 'react';
import { updateRecipe } from '../utils/recipeFirestore';
import { ANONYMOUS_NAME } from '../utils/followFirestore';
import RezeptAnsicht from './RezeptAnsicht';
import { formularSchluessel } from './useNavigation';

// Erst geladen, wenn sie gebraucht werden: Beim Start zählt nur, womit die App beginnt (startBundlePolicy.test.js)
const Settings = lazy(() => import('../components/Settings'));
const MemberProfilePage = lazy(() => import('../components/MemberProfilePage'));
const TutorialForm = lazy(() => import('../components/TutorialForm'));
const RecipeForm = lazy(() => import('../components/RecipeForm'));
const MenuDetail = lazy(() => import('../components/MenuDetail'));
const MenuForm = lazy(() => import('../components/MenuForm'));
const Startseite = lazy(() => import('../components/Startseite'));
const MenuList = lazy(() => import('../components/MenuList'));
const GroupList = lazy(() => import('../components/GroupList'));
const GroupDetail = lazy(() => import('../components/GroupDetail'));
const Tagesmenu = lazy(() => import('../components/Tagesmenu'));
const AtelierCategorySelectionPage = lazy(() => import('../components/AtelierCategorySelectionPage'));
const EventsPage = lazy(() => import('../components/EventsPage'));
const Kueche = lazy(() => import('../components/Kueche'));
const AppCallsPage = lazy(() => import('../components/AppCallsPage'));
const MeineKuechenstarsPage = lazy(() => import('../components/MeineKuechenstarsPage'));
const EventplanungPage = lazy(() => import('../components/EventplanungPage'));

/**
 * Was unter der Kopfzeile zu sehen ist. Ist mehreres offen, gilt die Reihenfolge hier; ist nichts offen, kommt der Bereich.
 *
 * @param {object} props
 * @param {object} props.currentUser
 * @param {function(object): void} props.aendereNutzer - aus useAnmeldung
 * @param {object} props.startlinks - aus useStartlinks
 * @param {object} props.daten - aus useAppDaten
 * @param {object} props.nav - aus useNavigation
 * @param {object} props.filter - aus useKochbuchFilter
 * @param {object} props.rezepte - aus useRezeptAktionen
 * @param {object} props.rezeptformular - aus useRezeptformular
 * @param {object} props.tutorialformular - aus useTutorialFormular
 * @param {object} props.menues - aus useMenueAktionen
 * @param {object} props.eingaben - aus useUngespeicherteEingaben
 * @param {object} props.listen - aus useListenAktionen
 * @param {object} props.atelier - aus useAtelier
 * @param {function(): void} props.onOpenSearch
 * @param {function(boolean): void} props.onHeaderVisibilityChange
 * @param {function(boolean): void} props.onCarouselsLoadedChange - die Karussells der Startseite haben ihre Daten
 * @param {number} props.followRequestCount
 */
export default function Ansicht(props) {
  const { currentUser, aendereNutzer, startlinks, daten, nav, filter, rezepte, rezeptformular, tutorialformular, menues, eingaben } = props;
  const { recipes, allUsers, eventDaten } = daten;
  const { isSettingsOpen, profil, selectedRecipe, tutorialFormular, rezeptFormular, selectedMenu, menueFormular, oeffne } = nav;

  if (isSettingsOpen) {
    return (
      <Settings
        onBack={() => oeffne({ isSettingsOpen: false })}
        currentUser={currentUser}
        aendereNutzer={aendereNutzer}
        allUsers={allUsers}
        allRecipes={recipes}
      />
    );
  }

  if (profil) {
    return (
      <MemberProfilePage
        userId={profil.userId}
        name={allUsers.find((u) => u.id === profil.userId)?.vorname || ANONYMOUS_NAME}
        recipes={recipes}
        onBack={() => {
          oeffne({ profil: null });
          if (profil.ausNetzwerk) startlinks.setze('netzwerk', true);
        }}
        onSelectRecipe={rezepte.zeige}
      />
    );
  }

  if (selectedRecipe) return <RezeptAnsicht {...props} />;

  if (tutorialFormular) {
    return (
      <TutorialForm
        key={tutorialFormular.tutorial?.id || 'new'}
        tutorial={tutorialFormular.tutorial}
        nutritionReferenceRows={daten.nutritionReferenceRows}
        mealCategories={filter.mealCategories}
        onSave={tutorialformular.speichere}
        onCancel={tutorialformular.schliesse}
      />
    );
  }

  if (rezeptFormular) {
    const { recipe, neueVersion, webimportUrl } = rezeptFormular;
    return (
      <RecipeForm
        // Ein anderes Rezept ist ein neues Formular: Eingaben, „Rückgängig“ und Fotos, die noch hochladen, gehören zum vorigen
        key={formularSchluessel.rezeptFormular(rezeptFormular)}
        eingaben={eingaben.rezeptFormular}
        recipe={recipe}
        onSave={rezeptformular.speichere}
        onBulkImport={rezeptformular.speichereViele}
        onCancel={rezeptformular.brichAb}
        currentUser={currentUser}
        allUsers={allUsers}
        isCreatingVersion={neueVersion}
        versionChangeSummary={rezeptFormular.aenderungen}
        allRecipes={recipes}
        activeGroupId={rezeptFormular.groupId}
        groups={daten.groups}
        publicGroupId={daten.publicGroupId}
        privateLists={daten.assignableLists}
        initialWebImportUrl={webimportUrl}
        initialWebImportAuthorId={rezeptFormular.webimportAutorId}
        onSelectTempRecipe={rezeptformular.pruefe}
      />
    );
  }

  if (selectedMenu) {
    return (
      <MenuDetail
        menu={menues.offenesMenue}
        recipes={recipes}
        onBack={menues.schliesse}
        onEdit={menues.bearbeite}
        onDelete={menues.loesche}
        onPublish={menues.veroeffentliche}
        onSelectRecipe={rezepte.zeige}
        onToggleMenuFavorite={menues.schalteFavorit}
        onOpenEvent={menues.zeigeEvent}
        onKochmodus={rezepte.zeigeAusAblauf}
        ablaufStand={rezepte.ablaufWeg.weg?.stand}
        onAblaufGeschlossen={rezepte.ablaufWeg.beende}
        customDrinks={eventDaten.customDrinks}
        customDrinksLoaded={eventDaten.customDrinksLoaded}
        currentUser={currentUser}
        allUsers={allUsers}
      />
    );
  }

  if (menueFormular) {
    return (
      <MenuForm
        key={formularSchluessel.menueFormular(menueFormular)}
        eingaben={eingaben.menueFormular}
        menu={menueFormular.menu}
        recipes={recipes}
        onSave={menues.speichere}
        onCancel={menues.brichAb}
        currentUser={currentUser}
        allUsers={allUsers}
        events={eventDaten.events}
        guestProfiles={eventDaten.guestProfiles}
        allGuestProfiles={eventDaten.allGuestProfiles}
        allGuestProfilesLoaded={eventDaten.allGuestProfilesLoaded}
        customDrinks={eventDaten.customDrinks}
        customDrinksLoaded={eventDaten.customDrinksLoaded}
      />
    );
  }

  return <Bereich {...props} />;
}

/** Die Ansicht des Bereichs. Das Kochbuch steht nicht hier, sondern in Hauptapp.js: Es bleibt stehen, solange darüber ein Rezept offen ist. */
function Bereich({
  currentUser, aendereNutzer, startlinks: { links, erledige }, daten, nav, filter, rezepte, rezeptformular, menues, listen, atelier,
  onOpenSearch, onCarouselsLoadedChange, followRequestCount,
}) {
  const { recipes, groups, menus, allUsers, darfAnlegen, cookDatesMap, seasonMatrixEntries } = daten;
  const { currentView, oeffne, wechsle } = nav;
  const zurKueche = () => wechsle('kueche');

  switch (currentView) {
    case 'startseite':
      return (
        <Startseite
          currentUser={currentUser}
          onViewChange={wechsle}
          onSelectRecipe={rezepte.zeige}
          recipes={recipes}
          groups={groups}
          groupsLoading={daten.groupsLoading}
          onCreateInspirationList={darfAnlegen ? listen.legeInspirationAn : undefined}
          onSelectExistingInspirationList={listen.nimmAlsInspiration}
          onAssignEverydayClassicsList={listen.nimmAlsAlltagsklassiker}
          onOpenPrivateListRecipes={(groupId) => {
            wechsle('recipes');
            filter.zeigeListe(groupId);
          }}
          onOpenSeasonalRecipes={() => {
            wechsle('seasonalRecipes');
            filter.zeigeAlles();
          }}
          onOpenInteractiveList={atelier.oeffneListe}
          onAddRecipe={darfAnlegen ? rezeptformular.neu : undefined}
          onCarouselsLoadedChange={onCarouselsLoadedChange}
          cookDatesMap={cookDatesMap}
          cookDatesLoaded={daten.cookDatesLoaded}
          seasonMatrixEntries={seasonMatrixEntries}
          seasonMatrixLoaded={daten.seasonMatrixLoaded}
        />
      );

    case 'menus':
      return (
        <MenuList
          menus={menus}
          recipes={recipes}
          onSelectMenu={menues.zeige}
          onAddMenu={darfAnlegen ? menues.legeAn : undefined}
          currentUser={currentUser}
          allUsers={allUsers}
        />
      );

    case 'groups':
      return filter.selectedGroup ? (
        <GroupDetail
          group={filter.selectedGroup}
          allUsers={allUsers}
          currentUser={currentUser}
          onBack={listen.schliesse}
          onUpdateGroup={listen.aendere}
          onRemoveMember={listen.entferneMitglied}
          onDeleteGroup={listen.loesche}
          onAddRecipe={darfAnlegen ? rezeptformular.neu : undefined}
          recipes={filter.selectedGroupRecipes}
          allRecipes={recipes}
          onSelectRecipe={rezepte.zeige}
          privateLists={daten.privateLists}
          assignableLists={daten.assignableLists}
          darfVerwalten={darfAnlegen}
          onEditGroupProperties={listen.aendereEigenschaften}
          searchTerm={filter.searchTerm}
          onOpenSearch={onOpenSearch}
          onClearAllFilters={filter.setzeZurueck}
          activeFilters={filter.recipeFilters}
          showFavoritesOnly={filter.showFavoritesOnly}
          showSeasonalOnly={filter.showSeasonalOnly}
          onActiveTabChange={(tab) => oeffne({ isPrivateListSettingsTabOpen: tab === 'einstellungen' })}
          onAddToPrivateList={rezepte.legeInListe}
          onRemoveFromPrivateList={rezepte.nimmAusListe}
          publicGroupId={daten.publicGroupId}
          onMoveRecipeToPublic={rezepte.macheOeffentlich}
          cookDatesMap={cookDatesMap}
          seasonMatrixEntries={seasonMatrixEntries}
        />
      ) : (
        <GroupList
          groups={groups}
          allUsers={allUsers}
          currentUser={currentUser}
          onSelectGroup={listen.zeige}
          onCreateGroup={darfAnlegen ? listen.legeAn : undefined}
          onBack={() => wechsle(nav.groupsOpenedFromStartseite ? 'startseite' : 'kueche')}
          ausStartseite={nav.groupsOpenedFromStartseite}
        />
      );

    case 'tagesmenu':
      return (
        <Tagesmenu
          interactiveLists={daten.interactiveLists}
          groups={groups}
          recipes={recipes}
          allUsers={allUsers}
          onSelectRecipe={rezepte.zeige}
          currentUser={currentUser}
          selectedCategories={atelier.gewaehlt}
          onSelectedCategoriesChange={atelier.setAuswahl}
          restoreState={nav.atelierStand}
          onRestoreStateConsumed={() => nav.setAtelierStand(null)}
          cookDatesMap={cookDatesMap}
          seasonMatrixEntries={seasonMatrixEntries}
        />
      );

    case 'atelierCategorySelection':
      return (
        <AtelierCategorySelectionPage
          categoryOptions={atelier.kategorien}
          selectedCategories={atelier.gewaehlt}
          onSelectedCategoriesChange={atelier.setAuswahl}
          onContinue={atelier.nachKategorien}
        />
      );

    case 'events':
      return (
        <EventsPage
          onBack={() => wechsle('recipes')}
          currentUser={currentUser}
          recipes={recipes}
          {...daten.eventDaten}
          pendingEventReminderId={links.eventErinnerung}
          onPendingEventReminderHandled={() => erledige('eventErinnerung')}
          pendingEventDetailRequest={menues.eventAnfrage}
          onPendingEventDetailRequestHandled={menues.erledigeEventAnfrage}
          onCloseLinkedEventDetail={menues.zurueckVomEvent}
          pendingWichtelSeite={Boolean(links.wichtelSeite)}
          onPendingWichtelSeiteHandled={() => erledige('wichtelSeite')}
        />
      );

    case 'kueche':
      return (
        <Kueche
          followRequestCount={followRequestCount}
          recipes={recipes}
          menus={menus}
          groups={groups}
          onSelectRecipe={rezepte.zeige}
          onSelectMenu={menues.zeige}
          allUsers={allUsers}
          currentUser={currentUser}
          onProfileUpdated={aendereNutzer}
          onViewChange={wechsle}
          openPersonalData={nav.oeffnePersonalData}
          onPersonalDataOpened={() => nav.setOeffnePersonalData(false)}
          openNetwork={Boolean(links.netzwerk)}
          onNetworkOpened={() => erledige('netzwerk')}
          onPersonalDataVisibilityChange={(offen) => oeffne({ isKuechePersonalDataOpen: offen })}
        />
      );

    case 'appCalls':
      return (
        <AppCallsPage
          onBack={zurKueche}
          currentUser={currentUser}
          recipes={recipes}
          onUpdateRecipe={updateRecipe}
          onSelectRecipe={rezepte.zeige}
          activeTab={nav.kuechenbetrieb.activeTab}
          onActiveTabChange={nav.setKuechenbetriebTab}
          visibleTabs={nav.kuechenbetrieb.visibleTabs}
          allUsers={allUsers}
        />
      );

    case 'meineKuechenstars':
      return <MeineKuechenstarsPage onBack={zurKueche} currentUser={currentUser} recipes={recipes} />;

    case 'eventplanung':
      return <EventplanungPage onBack={zurKueche} currentUser={currentUser} />;

    default:
      return null;
  }
}
