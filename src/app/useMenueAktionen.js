import { useRef, useState } from 'react';
import { addMenu, deleteMenu, updateMenu, updateMenuPortionCount } from '../utils/menuFirestore';
import { toggleMenuFavorite } from '../utils/menuFavorites';
import { canDeleteMenu, canEditMenu } from '../utils/userManagement';
import { zeigeHinweis } from '../utils/hinweis';
import { useTexte } from '../contexts/SpracheContext';
import appMeldungenTexte from '../i18n/texte/appMeldungen';
import useVersuch from './useVersuch';

/**
 * Menüs öffnen, anlegen, bearbeiten und löschen, dazu der Weg zum Event hinter den Getränken eines Menüs und zurück.
 *
 * @param {object} currentUser
 * @param {object} daten - aus useAppDaten
 * @param {object} nav - aus useNavigation
 */
export default function useMenueAktionen(currentUser, { menus, zeichneMenuesNeu }, nav) {
  const { selectedMenu, menueFormular, oeffne, wechsle } = nav;
  const t = useTexte(appMeldungenTexte);
  const versuche = useVersuch();

  // Laufender Stand statt der Kopie vom Öffnen: Sonst fehlt nach dem Weg über ein Rezept, was die Menüansicht selbst gespeichert hat
  // (Uhrzeiten, Weinbegleitung), und im Rezept, was ein anderes Gerät an den Portionen ändert
  const offenesMenue = menus.find((menu) => menu.id === selectedMenu?.id) || selectedMenu;
  const darfPortionen = canEditMenu(currentUser, offenesMenue);

  // Event, das aus einem Menü heraus geöffnet wird, und das Menü, zu dem seine Karte zurückführt
  const [eventAnfrage, setEventAnfrage] = useState(null);
  const menueVorEvent = useRef(null);

  /** Mit Meldung, wenn die Berechtigung fehlt */
  const darf = (erlaubt, meldung) => {
    if (!erlaubt) zeigeHinweis(t(meldung));
    return erlaubt;
  };
  const menueMitId = (menuId) => menus.find((menu) => menu.id === menuId);

  return {
    offenesMenue,
    eventAnfrage,
    erledigeEventAnfrage: () => setEventAnfrage(null),

    zeige: (menu) => {
      oeffne({ selectedMenu: menu });
      window.scrollTo(0, 0);
    },
    schliesse: () => oeffne({ selectedMenu: null }),
    legeAn: () => oeffne({ menueFormular: { menu: null } }),
    bearbeite: (menu) => {
      if (darf(canEditMenu(currentUser, menu), 'keineBerechtigungMenueBearbeiten')) oeffne({ menueFormular: { menu }, selectedMenu: null });
    },
    brichAb: () => oeffne({ menueFormular: null }),
    speichere: (menu) => versuche('fehlerMenueSpeichern', async () => {
      if (menueFormular.menu) {
        const { id, ...felder } = menu;
        await updateMenu(id, felder);
      } else {
        await addMenu(menu, currentUser.id);
      }
      oeffne({ menueFormular: null });
    }),
    loesche: async (menuId) => {
      const menu = menueMitId(menuId);
      if (!darf(canDeleteMenu(currentUser, menu), 'keineBerechtigungMenueLoeschen')) return;
      const geloescht = await versuche('fehlerMenueLoeschen', async () => {
        await deleteMenu(menuId);
        oeffne({ selectedMenu: null });
      });
      // Die Rasterbilder in Storage gehören nur zu diesem Menü
      if (geloescht && menu.gridImage) {
        const { deleteMenuGridImage } = await import('../utils/storageUtils');
        await Promise.all([menu.gridImage, menu.gridImageDark].map((url) => deleteMenuGridImage(url)));
      }
    },
    veroeffentliche: async (menuId) => {
      if (!darf(canEditMenu(currentUser, menueMitId(menuId)), 'keineBerechtigungMenueVeroeffentlichen')) return;
      await versuche('fehlerMenueVeroeffentlichen', () => updateMenu(menuId, { privat: false }));
    },
    schalteFavorit: async (menuId) => {
      try {
        await toggleMenuFavorite(currentUser.id, menuId);
        zeichneMenuesNeu();
      } catch (error) {
        console.error('Error toggling menu favorite:', error);
      }
    },
    // Am Menü speichert Portionen nur, wer es bearbeiten darf; für andere gelten eigene Portionen nur in der Ansicht (Tech-Check P43)
    aenderePortionen: darfPortionen ? async (recipeId, portionen) => {
      try {
        await updateMenuPortionCount(offenesMenue.id, recipeId, portionen); // kommt mit `menus` zurück, auch ohne Netz
      } catch (error) {
        console.error('Error updating menu portion count:', error);
      }
    } : undefined,

    zeigeEvent: (ownerId, eventId) => {
      if (!eventId) return;
      menueVorEvent.current = selectedMenu;
      setEventAnfrage({ ownerId, eventId });
      wechsle('events');
    },
    zurueckVomEvent: () => {
      if (menueVorEvent.current) oeffne({ selectedMenu: menueVorEvent.current });
      menueVorEvent.current = null;
    },
  };
}
