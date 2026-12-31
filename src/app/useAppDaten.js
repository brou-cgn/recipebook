import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { canEditRecipes, ensurePublicProfiles, getUsers } from '../utils/userManagement';
import { filterVisibleRecipes, loadGuestRecipes, subscribeToRecipes } from '../utils/recipeFirestore';
import { subscribeToMenus } from '../utils/menuFirestore';
import { ensurePublicGroup, subscribeToGroups } from '../utils/groupFirestore';
import { subscribeToTutorials } from '../utils/tutorialsFirestore';
import {
  subscribeToAllCustomDrinks, subscribeToAllEvents, subscribeToAllGuestProfiles, subscribeToEvents, subscribeToGuestProfiles,
} from '../utils/eventsFirestore';
import { filterFuerDichEntdecktGroups, isFuerDichEntdecktList, planFuerDichEntdecktSync, syncFuerDichEntdecktList } from '../utils/fuerDichEntdeckt';
import { migrateGlobalFavorites } from '../utils/userFavorites';
import { applyFaviconSettings } from '../utils/faviconUtils';
import useEigeneKochdaten from '../hooks/useEigeneKochdaten';
import useSaisonmatrix from '../hooks/useSaisonmatrix';
import { useNutritionReference } from '../contexts/NutritionReferenceContext';
import useAbo from './useAbo';

/** Alle Mitglieder. Neu geladen wird, wenn sich der eigene Name oder die Rolle ändert. */
function useMitglieder({ id, role, vorname, nachname }) {
  const [allUsers, setAllUsers] = useState([]);
  useEffect(() => {
    let aktuell = true;
    const lade = async () => {
      const users = await getUsers();
      if (!aktuell) return;
      setAllUsers(users);
      // Admins sehen die vollständigen Profile und legen fehlende öffentliche an (Konten von vor der Function syncPublicProfile), damit
      // auch andere die Namen sehen
      if (role === 'admin') ensurePublicProfiles(users);
    };
    lade();
    return () => { aktuell = false; };
  }, [id, role, vorname, nachname]);
  return allUsers;
}

/**
 * Alles, was die App nach der Anmeldung lädt und an ihre Ansichten weiterreicht. Jedes Abo beginnt einmal und bleibt, bis sich jemand
 * abmeldet: Beim Wechsel zwischen den Bereichen wird nichts neu geladen.
 *
 * @param {object} currentUser
 */
export default function useAppDaten(currentUser) {
  const { id, isGuest = false, fuerDichEntdeckt } = currentUser;
  const istAdmin = currentUser.role === 'admin';

  // Gäste dürfen /recipes nicht lesen (firestore.rules): Der Server gibt ihnen einmal die Rezepte, die sie sehen dürfen
  const rezepte = useAbo(isGuest ? loadGuestRecipes : subscribeToRecipes);
  const tutorials = useAbo(subscribeToTutorials);
  const menus = useAbo(useCallback((melde) => subscribeToMenus(id, istAdmin, melde), [id, istAdmin]));
  const listen = useAbo(useCallback((melde) => subscribeToGroups(id, melde), [id]));
  const events = useAbo(useCallback((melde) => subscribeToEvents(id, melde), [id]));
  const guestProfiles = useAbo(useCallback((melde) => subscribeToGuestProfiles(id, melde), [id]));
  // Getränke aller Mitglieder, gemeinsam genutzt
  const customDrinks = useAbo(subscribeToAllCustomDrinks);
  // Admins sehen außerdem Events und Gästeprofile aller
  const allEvents = useAbo(subscribeToAllEvents, istAdmin);
  const allGuestProfiles = useAbo(subscribeToAllGuestProfiles, istAdmin);

  const allUsers = useMitglieder(currentUser);
  // Saisonmatrix und eigene Kochdaten für Kochbuch, Atelier und Startseite (Tech-Check P32)
  const { eintraege: seasonMatrixEntries, geladen: seasonMatrixLoaded } = useSaisonmatrix(id);
  const { kochdaten: cookDatesMap, geladen: cookDatesLoaded } = useEigeneKochdaten(id);
  const { rows: nutritionReferenceRows } = useNutritionReference();

  // „Für dich entdeckt“ hängt an derselben Berechtigung wie die Kachel auf der Startseite
  const groups = useMemo(() => filterFuerDichEntdecktGroups(listen.daten, fuerDichEntdeckt), [listen.daten, fuerDichEntdeckt]);

  // Was jemand sehen darf, wird hier gefiltert und nicht im Abo: Andere Listen oder eine andere Rolle filtern so die geladenen Rezepte
  // neu, statt die ganze Sammlung noch einmal zu lesen (Tech-Check K1). Bei Gästen hat das der Server getan.
  const recipes = useMemo(() => (isGuest
    ? rezepte.daten
    : filterVisibleRecipes(rezepte.daten, { userId: id, isAdmin: istAdmin, userGroupIds: groups.map((g) => g.id) })
  ), [rezepte.daten, isGuest, id, istAdmin, groups]);

  // Private Listen, zu denen man gehört
  const privateLists = useMemo(
    () => groups.filter((g) => g.type === 'private' && (g.ownerId === id || (Array.isArray(g.memberIds) && g.memberIds.includes(id)))),
    [groups, id]
  );
  const interactiveLists = useMemo(() => privateLists.filter((g) => g.listKind === 'interactive'), [privateLists]);
  // Rezepte, Menüs und Listen schreibt erst die Rolle „Bearbeiten“ (isEditOrAdmin in firestore.rules). Wer nur lesen darf, bekommt die
  // Knöpfe dafür gar nicht erst, das Speichern scheiterte sonst (Tech-Check P55).
  const darfAnlegen = canEditRecipes(currentUser);
  // Listen, in die jemand selbst Rezepte legen darf (Rechtswisch, Rezeptformular). „Für dich entdeckt“ füllt nur das System.
  const assignableLists = useMemo(
    () => (darfAnlegen ? privateLists.filter((g) => !isFuerDichEntdecktList(g)) : []),
    [privateLists, darfAnlegen]
  );

  const [publicGroupId, setPublicGroupId] = useState(null);
  useEffect(() => {
    ensurePublicGroup().then(setPublicGroupId).catch((error) => {
      console.error('Error ensuring public group:', error);
    });
    applyFaviconSettings();
  }, []);

  // Persönliche Liste „Für dich entdeckt“ anlegen oder ihre Zielliste an die Einstellungen angleichen (nur mit Berechtigung)
  const gleichtAb = useRef(false);
  useEffect(() => {
    if (!listen.geladen || !fuerDichEntdeckt || gleichtAb.current) return;
    if (planFuerDichEntdecktSync(groups, currentUser).action === 'none') return;
    gleichtAb.current = true;
    syncFuerDichEntdecktList(groups, currentUser)
      .catch((error) => console.error('Fehler beim Anlegen der Liste "Für dich entdeckt":', error))
      .finally(() => { gleichtAb.current = false; });
  }, [groups, listen.geladen, fuerDichEntdeckt, currentUser]);

  // Favoriten, die noch am Rezept stehen, einmal ans Profil übernehmen. Die Prüfung liest das Profil, `recipes` ändert sich oft.
  const favoritenGeprueft = useRef(false);
  useEffect(() => {
    if (favoritenGeprueft.current || !rezepte.geladen || recipes.length === 0) return;
    favoritenGeprueft.current = true;
    migrateGlobalFavorites(id, recipes);
  }, [id, rezepte.geladen, recipes]);

  const { setDaten: setAllRecipes } = rezepte;
  const { setDaten: setMenus } = menus;
  return {
    recipes,
    recipesLoaded: rezepte.geladen,
    tutorials: tutorials.daten,
    menus: menus.daten,
    menusLoaded: menus.geladen,
    groups,
    setGroups: listen.setDaten,
    groupsLoading: !listen.geladen,
    privateLists,
    interactiveLists,
    assignableLists,
    darfAnlegen,
    publicGroupId,
    allUsers,
    seasonMatrixEntries,
    seasonMatrixLoaded,
    cookDatesMap,
    cookDatesLoaded,
    nutritionReferenceRows,
    // Favoriten stehen nicht am Rezept oder Menü: Nach dem Umschalten zeichnen die Listen mit einer neuen Kopie neu
    zeichneRezepteNeu: useCallback(() => setAllRecipes((bisher) => [...bisher]), [setAllRecipes]),
    zeichneMenuesNeu: useCallback(() => setMenus((bisher) => [...bisher]), [setMenus]),
    // Props für Events und das Menüformular
    eventDaten: {
      events: events.daten,
      eventsLoaded: events.geladen,
      allEvents: allEvents.daten,
      allEventsLoaded: allEvents.geladen,
      guestProfiles: guestProfiles.daten,
      guestProfilesLoaded: guestProfiles.geladen,
      allGuestProfiles: allGuestProfiles.daten,
      allGuestProfilesLoaded: allGuestProfiles.geladen,
      customDrinks: customDrinks.daten,
      customDrinksLoaded: customDrinks.geladen,
    },
  };
}
