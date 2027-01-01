import { useEffect, useRef } from 'react';
import { serverTimestamp } from 'firebase/firestore';
import { deleteRecipe, updateRecipe } from '../utils/recipeFirestore';
import { addRecipeToGroup, removeRecipeFromGroup } from '../utils/groupFirestore';
import { notifyPrivateListMembers } from '../utils/pushNotifications';
import { logRecipeCall } from '../utils/recipeCallsFirestore';
import { setzeFavorit } from '../utils/userFavorites';
import { openRecipeWithTransition } from '../utils/recipeViewTransition';
import useAblaufWeg from '../hooks/useAblaufWeg';
import useStabilerCallback from '../hooks/useStabilerCallback';
import { ohneRezept } from './useNavigation';
import useVersuch from './useVersuch';

/**
 * Rezepte öffnen und schließen und was man an einem fertigen Rezept tut; das Formular steht in useRezeptformular.
 *
 * @param {object} currentUser
 * @param {object} daten - aus useAppDaten
 * @param {object} nav - aus useNavigation
 */
export default function useRezeptAktionen(currentUser, daten, nav) {
  const { recipes, publicGroupId, zeichneRezepteNeu } = daten;
  const { selectedMenu, oeffne, setAtelierStand } = nav;
  const versuche = useVersuch();
  // Vom Ablauf eines Menüs in den Kochmodus und zurück
  const ablaufWeg = useAblaufWeg(selectedMenu?.id);
  const ausAblaufGezaehlt = useRef(new Set());

  // Das offene Rezept folgt dem Abo, etwa wenn der Server die Nährwerte nachträgt
  useEffect(() => {
    oeffne(({ selectedRecipe: offen }) => {
      const neuerStand = offen && recipes.find((r) => r.id === offen.id);
      return neuerStand ? { selectedRecipe: neuerStand } : {};
    });
  }, [recipes, oeffne]);

  /** Ändert das offene Rezept, wenn es dieses ist; gespeichert ist die Änderung da schon */
  const aendereOffenes = (recipeId, felder = {}) => oeffne(({ selectedRecipe: offen }) => (
    offen?.id === recipeId ? { selectedRecipe: { ...offen, ...felder } } : {}
  ));

  return {
    ablaufWeg,
    schliesse: () => oeffne(ohneRezept),

    // Die Callbacks der Rezeptkarten bleiben über alle Zeichnungen dieselben, sonst zeichnete jede Kleinigkeit alle Karten neu (Tech-Check P3)
    zeige: useStabilerCallback((recipe, atelierListe) => {
      // Von einer Karte aus wird ihr Bild zum Bild des Rezepts (V3)
      openRecipeWithTransition(() => {
        setAtelierStand(atelierListe?.listId ? atelierListe : null);
        oeffne({ selectedRecipe: recipe, profil: null });
      });
      logRecipeCall(currentUser, recipe);
    }),

    /** Aus der Kochsitzung: aktuelle Fassung, ohne Übergang von einer Karte, auch über Einstellungen und Profil hinweg */
    zeigeAusKochsitzung: (recipe, { isNew }) => {
      oeffne({ selectedRecipe: recipes.find((r) => r.id === recipe.id) || recipe, isSettingsOpen: false, profil: null });
      if (isNew) logRecipeCall(currentUser, recipe);
    },

    /** Tipp auf den Topf im Ablauf eines Menüs (MenueAblauf) */
    zeigeAusAblauf: ({ rezept, ...ziel }) => {
      ablaufWeg.gehe({ ...ziel, rezeptId: rezept.id });
      setAtelierStand(null);
      oeffne({ selectedRecipe: rezept });
      // Beim Kochen nach dem Ablauf öffnet man dasselbe Rezept viele Male, als Aufruf zählt das nur einmal
      if (ausAblaufGezaehlt.current.has(rezept.id)) return;
      ausAblaufGezaehlt.current.add(rezept.id);
      logRecipeCall(currentUser, rezept);
    },

    schalteFavorit: (recipeId, favorit) => versuche('fehlerFavorit', async () => {
      await setzeFavorit(currentUser.id, recipeId, favorit);
      zeichneRezepteNeu();
      aendereOffenes(recipeId);
    }),

    veroeffentliche: (recipeId) => versuche('fehlerRezeptVeroeffentlichen', async () => {
      await updateRecipe(recipeId, { publishedToPublic: true, publishedAt: serverTimestamp() });
      aendereOffenes(recipeId, { publishedToPublic: true });
    }),

    loesche: (recipeId) => versuche('fehlerRezeptLoeschen', async () => {
      await deleteRecipe(recipeId);
      oeffne({ selectedRecipe: null });
    }),

    legeInListe: useStabilerCallback((groupId, recipeId) => versuche('fehlerListeBearbeiten', async () => {
      await addRecipeToGroup(groupId, recipeId);
      notifyPrivateListMembers(groupId, recipeId, currentUser.id, 'added');
    })),

    nimmAusListe: useStabilerCallback(
      (groupId, recipeId) => versuche('fehlerListeBearbeiten', () => removeRecipeFromGroup(groupId, recipeId))
    ),

    // Rückfrage und Berechtigung (canMoveRecipeToPublic) prüft die Rezeptkarte, die Grenze zieht darfListeWechseln in firestore.rules
    // (Tech-Check S40). Ein schon veröffentlichtes Rezept wechselt nur die Liste: Mit neuem publishedAt gälte es wieder als neu.
    macheOeffentlich: useStabilerCallback((recipeId) => publicGroupId && versuche('fehlerListeBearbeiten', () => {
      const veroeffentlicht = recipes.find((r) => r.id === recipeId)?.publishedToPublic;
      return updateRecipe(recipeId, {
        groupId: publicGroupId,
        ...(veroeffentlicht ? {} : { publishedToPublic: true, publishedAt: serverTimestamp() }),
      });
    })),
  };
}
