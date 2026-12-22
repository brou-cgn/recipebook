import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { defaultIcon, defaultButtonIcon } from '../utils/defaultButtonIcons';
import StarIcon from './icons/StarIcon';
import TrashIcon from './icons/TrashIcon';
import { useLongPress } from '../utils/useLongPress';
import './DeleteFabButton.css';
import './PortionSelector.css';
import './MenuDetail.css';
import { getUserFavorites } from '../utils/userFavorites';
import { getUserMenuFavorites } from '../utils/menuFavorites';
import { groupRecipesBySections, applyItemOrder, DRINKS_SECTION_NAME, abschnittAnzeige } from '../utils/menuSections';
import { canEditMenu, canDeleteMenu, canEditRecipes } from '../utils/userManagement';
import { isBase64Image } from '../utils/imageUtils';
import { enableMenuSharing, disableMenuSharing, getSharedMenuWeine, saveMenuGangZeiten } from '../utils/menuFirestore';
import { sammleZutaten, rechneZeilen } from '../utils/einkaufsliste';
import { verlinktSchluessel } from '../utils/einkaufPortionen';
import { decodeRecipeLink } from '../utils/recipeLinks';
import { getDarkModePreference, getEffectiveIcon, getButtonIcons, getCustomLists, addMissingConversionEntries } from '../utils/customLists';
import { subscribeToEvent, subscribeToCustomDrinks, getAllCustomDrinks, subscribeToGuestProfiles } from '../utils/eventsFirestore';
import { darfEventLesen } from '../utils/eventLeserecht';
import { mergePredefinedDrinks } from '../utils/drinkCategories';
import { resolveDrinkDisplay } from '../utils/drinkDisplay';
import { formatMenuGuestsFliesstext } from '../utils/guestPreferences';
import { getImageForCategory } from '../utils/categoryImages';
import { rezeptHauptbildUrl } from '../utils/rezeptBilder';
import useKategorieBilder from '../hooks/useKategorieBilder';
import ShoppingListModal from './ShoppingListModal';
import RecipeCard from './RecipeCard';
import ConfirmDialog from './ConfirmDialog';
import Button from './Button';
import useModalScrollLock from '../hooks/useModalScrollLock';
import useFadeOutClose from '../hooks/useFadeOutClose';
import useGemerktePortionen from '../hooks/useGemerktePortionen';
import useMenueWeinbegleitung from '../hooks/useMenueWeinbegleitung';
import { WeinbegleitungUebersicht, WeinbegleitungGang } from './Weinbegleitung';
import { weinIconsAus } from '../utils/weinbegleitung/anzeige';
import { GangZeit, GangZeitenFestlegen, GangZeitenSheet } from './GangZeiten';
import MenueAblauf, { MenueAblaufKnopf } from './MenueAblauf';
import useMenueAblauf from '../hooks/useMenueAblauf';
import { gaengeMitUhrzeit, hatAlleUhrzeiten } from '../utils/ablauf/gangZeiten';
import { useRezeptTitel, useSprache, useTexte } from '../contexts/SpracheContext';
import { formatiereDatum, formatiereZahl } from '../i18n/format';
import { STANDARD_SPRACHE } from '../i18n/sprachen';
import festtafelTexte from '../i18n/texte/festtafel';
import rezeptansichtTexte from '../i18n/texte/rezeptansicht';
import allgemeinTexte from '../i18n/texte/allgemein';
import getraenkeTexte from '../i18n/texte/getraenke';
import menueAblaufTexte from '../i18n/texte/menueAblauf';
import { useMenueText } from '../hooks/useMenueEventText';

const formatEventLiter = (value, sprache = STANDARD_SPRACHE) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return value;
  return formatiereZahl(num, sprache, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
};

// Ersatzabschnitt für Menüs im alten Format (ohne Sektionen); angezeigt in der geltenden Sprache (abschnittAnzeige)
const ALLE_REZEPTE = 'Alle Rezepte';
const DATUM_ZAHLEN = { day: 'numeric', month: 'numeric', year: 'numeric' };

const getDrinkImageUrl = (recipe, kategorieBilder) => (recipe ? rezeptHauptbildUrl(recipe, kategorieBilder) : null);

const DRINKS_MEAL_CATEGORY_NAME = 'Drinks';

// Angaben, aus denen die Weinbegleitung den Stil eines Weins bestimmt (getraenkStil.js)
const weinAngabenVon = (drink, display) => ({
  name: display.displayName || '',
  kategorie: drink?.kategorie || null,
  rebsorten: Array.isArray(drink?.rebsorten) ? drink.rebsorten : [],
  geschmacksprofil: Array.isArray(drink?.geschmacksprofil) ? drink.geschmacksprofil : [],
});

// Ein Wein von getSharedMenuWeine (Freigabe-Seite) in der Form eines Getränks aus der Bibliothek
const getraenkAusFreigabe = (wein) => ({
  id: wein.id,
  name: wein.name,
  kategorie: wein.kategorie,
  rebsorten: wein.rebsorten,
  geschmacksprofil: wein.geschmacksprofil,
  image: wein.photoUrl ? { url: wein.photoUrl } : null,
});

const MOBILE_TABLET_BREAKPOINT = 768;

function MenuDetail({ menu: initialMenu, recipes, onBack, onEdit, onDelete, onPublish, onSelectRecipe, onToggleMenuFavorite, onOpenEvent, currentUser, allUsers, isSharedView }) {
  const [menu, setMenu] = useState(initialMenu);
  // Texte der Festtafel; Gemeinsames mit der Rezeptansicht aus rezeptansicht.js (Mehrsprachigkeit PR 6f)
  const t = useTexte(festtafelTexte);
  const tAnsicht = useTexte(rezeptansichtTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  // Namen vordefinierter Getränke in der geltenden Sprache (Mehrsprachigkeit PR 6k)
  const tGetraenke = useTexte(getraenkeTexte);
  const tAblauf = useTexte(menueAblaufTexte);
  const { sprache } = useSprache();
  const zeigeTitel = useRezeptTitel();
  // Name und Beschreibung übersetzt (Mehrsprachigkeit PR 6u); auf Freigabe-Seiten ohne Anmeldung das Original
  const menueText = useMenueText();
  const menuName = menueText.name(menu);
  const menuBeschreibung = menueText.beschreibung(menu);
  const [menuGuests, setMenuGuests] = useState([]);
  const [favoriteMenuIds, setFavoriteMenuIds] = useState([]);
  const [favoriteRecipeIds, setFavoriteRecipeIds] = useState([]);
  const [closeButtonIcon, setCloseButtonIcon] = useState('×');
  const [copyLinkIcon, setCopyLinkIcon] = useState(() => defaultButtonIcon('copyLink', getDarkModePreference()));
  const [openEventIcon, setOpenEventIcon] = useState(defaultIcon('calendar'));
  const [shoppingListIcon, setShoppingListIcon] = useState(() => defaultButtonIcon('shoppingList', getDarkModePreference()));
  const [bringButtonIcon, setBringButtonIcon] = useState(() => defaultButtonIcon('bringButton', getDarkModePreference()));
  const [favoritesButtonIcon, setFavoritesButtonIcon] = useState(() => defaultButtonIcon('menuFavoritesButton', getDarkModePreference()));
  const [favoritesButtonActiveIcon, setFavoritesButtonActiveIcon] = useState('');
  const [privateButtonIcon, setPrivateButtonIcon] = useState(() => defaultButtonIcon('privateButton', getDarkModePreference()));
  const [editMenuIcon, setEditMenuIcon] = useState(() => defaultButtonIcon('editRecipe', getDarkModePreference()));
  const [editFabPressed, setEditFabPressed] = useState(false);
  const [deleteMenuIcon, setDeleteMenuIcon] = useState('');
  const [deleteFabPressed, setDeleteFabPressed] = useState(false);
  const [publishLoading, setPublishLoading] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isMobileOrTablet, setIsMobileOrTablet] = useState(() => window.innerWidth <= MOBILE_TABLET_BREAKPOINT);
  const [allButtonIcons, setAllButtonIcons] = useState(null);
  const [isDarkMode, setIsDarkMode] = useState(getDarkModePreference);
  const [shareLoading, setShareLoading] = useState(false);
  const [shareUrlCopied, setShareUrlCopied] = useState(false);
  const [showShoppingListModal, setShowShoppingListModal] = useState(false);
  const [showPortionSelector, setShowPortionSelector] = useState(false);
  // Wie die Einkaufsliste: Seite dahinter gesperrt, Overlay blendet ein und aus
  useModalScrollLock(showPortionSelector);
  const [portionSelectorClosing, closePortionSelector] = useFadeOutClose(() => setShowPortionSelector(false));
  const [menuePortionen] = useState(initialMenu.portionCounts || {});
  const [portionCounts, setPortionCounts] = useState(menuePortionen);
  const [zeigeGangZeiten, setZeigeGangZeiten] = useState(false);
  const [gangZeitenFehler, setGangZeitenFehler] = useState(null);
  const [zeigeAblauf, setZeigeAblauf] = useState(false);
  // „Ablauf planen“ ohne Uhrzeiten fragt erst nach ihnen und plant nach dem Speichern weiter
  const planenNachZeitenRef = useRef(false);
  const [linkedPortionCounts, setLinkedPortionCounts] = useState({});
  const [conversionTable, setConversionTable] = useState([]);
  const missingSavedRef = useRef(false);
  const [linkedEvent, setLinkedEvent] = useState(null);
  const [linkedEventLoading, setLinkedEventLoading] = useState(false);
  const [linkedEventCustomDrinks, setLinkedEventCustomDrinks] = useState([]);
  const [expandedDrinkId, setExpandedDrinkId] = useState(null);
  const [drinksCategoryImage, setDrinksCategoryImage] = useState(null);
  // Getränke-Rezepte ohne eigenes Bild zeigen ihr Kategoriebild (rezeptBilder.js), sonst das Drinks-Bild
  const kategorieBilder = useKategorieBilder(recipes);
  const [manualDrinkCatalog, setManualDrinkCatalog] = useState([]);
  // Weine des Menüs von getSharedMenuWeine (nur Freigabe-Seite, siehe unten), sonst null
  const [freigabeWeine, setFreigabeWeine] = useState(null);
  const {
    activeId: portionMinusLongPressActiveId,
    triggeredRef: portionMinusLongPressTriggeredRef,
    start: handlePortionMinusPressStart,
    end: handlePortionMinusPressEnd,
  } = useLongPress();

  // Uhrzeiten vom anderen Gerät: Das Menü liegt hier als Kopie, App.js reicht den laufenden Stand herein
  const gangZeitenKey = JSON.stringify(initialMenu.gangZeiten ?? null);
  useEffect(() => {
    setMenu((bisher) => (JSON.stringify(bisher.gangZeiten ?? null) === gangZeitenKey
      ? bisher
      : { ...bisher, gangZeiten: JSON.parse(gangZeitenKey) ?? undefined }));
  }, [gangZeitenKey]);

  // Load close button icon from settings
  useEffect(() => {
    const loadButtonIcons = async () => {
      const [icons, lists] = await Promise.all([getButtonIcons(), getCustomLists()]);
      setAllButtonIcons(icons);
      setConversionTable(lists.conversionTable || []);
    };
    loadButtonIcons();
  }, []);

  // Re-compute icon states when icons or dark mode changes
  useEffect(() => {
    if (!allButtonIcons) return;
    const eff = (key) => getEffectiveIcon(allButtonIcons, key, isDarkMode);
    setCloseButtonIcon(eff('closeButtonDefaultImg') || eff('closeButton') || '×');
    setCopyLinkIcon(eff('copyLink') || defaultButtonIcon('copyLink', isDarkMode));
    setOpenEventIcon(eff('nutritionEmpty') || defaultIcon('calendar'));
    setShoppingListIcon(eff('shoppingList') || defaultButtonIcon('shoppingList', isDarkMode));
    setBringButtonIcon(eff('bringButton') || defaultButtonIcon('bringButton', isDarkMode));
    setFavoritesButtonIcon(eff('menuFavoritesButton') || defaultButtonIcon('menuFavoritesButton', isDarkMode));
    setFavoritesButtonActiveIcon(eff('menuFavoritesButtonActive'));
    setPrivateButtonIcon(eff('privateButton') || defaultButtonIcon('privateButton', isDarkMode));
    setEditMenuIcon(eff('editRecipe') || defaultButtonIcon('editRecipe', isDarkMode));
    setDeleteMenuIcon(eff('deleteRecipe'));
  }, [allButtonIcons, isDarkMode]);

  // Listen for dark mode changes
  useEffect(() => {
    const handler = (e) => setIsDarkMode(e.detail.isDark);
    window.addEventListener('darkModeChange', handler);
    return () => window.removeEventListener('darkModeChange', handler);
  }, []);

  useEffect(() => {
    const handleResize = () => setIsMobileOrTablet(window.innerWidth <= MOBILE_TABLET_BREAKPOINT);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Load favorite IDs when user changes
  useEffect(() => {
    const loadFavorites = async () => {
      if (currentUser?.id) {
        const [menuFavorites, recipeFavorites] = await Promise.all([
          getUserMenuFavorites(currentUser.id),
          getUserFavorites(currentUser.id)
        ]);
        setFavoriteMenuIds(menuFavorites);
        setFavoriteRecipeIds(recipeFavorites);
      } else {
        setFavoriteMenuIds([]);
        setFavoriteRecipeIds([]);
      }
    };
    loadFavorites();
  }, [currentUser?.id]);

  // Das verknüpfte Event dürfen nur sein Besitzer und Admins lesen (firestore.rules). Alle anderen
  // abonnieren es gar nicht erst: Sie bekämen nur „permission-denied“, der Abschnitt „Drinks“ bliebe
  // beim Laden stehen, und eine Fehlermeldung zum Event wäre für sie irreführend.
  const eventLesbar = darfEventLesen(currentUser, menu.eventOwnerId);
  // Fehlermeldung zum Event nur für den, der es lesen darf, und nie auf Freigabe-Seiten
  const eventFehlerZeigen = Boolean(menu.eventId) && eventLesbar && !isSharedView;

  // Live-track the linked event's drinks, so changes made on the event side
  // (or synced back from another menu edit) show up immediately here too.
  useEffect(() => {
    if (!menu.eventId || !menu.eventOwnerId || !eventLesbar) {
      setLinkedEvent(null);
      setLinkedEventCustomDrinks([]);
      setLinkedEventLoading(false);
      return undefined;
    }
    setLinkedEventLoading(true);
    let firstEventSnapshot = true;
    let firstDrinksSnapshot = true;
    // Lehnen die Regeln trotzdem endgültig ab (z. B. Rolle entzogen), endet das Laden ohne Getränke
    const zugriffVerweigert = () => setLinkedEventLoading(false);
    const unsubEvent = subscribeToEvent(menu.eventOwnerId, menu.eventId, (event) => {
      setLinkedEvent(event);
      if (firstEventSnapshot) {
        firstEventSnapshot = false;
        if (!firstDrinksSnapshot) setLinkedEventLoading(false);
      }
    }, { onPermissionDenied: zugriffVerweigert });
    const unsubDrinks = subscribeToCustomDrinks(menu.eventOwnerId, (drinks) => {
      setLinkedEventCustomDrinks(drinks);
      if (firstDrinksSnapshot) {
        firstDrinksSnapshot = false;
        if (!firstEventSnapshot) setLinkedEventLoading(false);
      }
    }, { onPermissionDenied: zugriffVerweigert });
    return () => {
      unsubEvent();
      unsubDrinks();
    };
  }, [menu.eventId, menu.eventOwnerId, eventLesbar]);

  // Guests selected for this menu, used to show a "Gäste: ..." Fließtext on
  // the menu's recipe cards. Only resolvable when the viewer is the menu's
  // author (guest profiles are private per-user data).
  const menuGuestIdsKey = (menu.descriptionGuestIds || []).join(',');

  useEffect(() => {
    if (!menuGuestIdsKey || !menu.authorId) {
      setMenuGuests([]);
      return undefined;
    }
    const unsubGuests = subscribeToGuestProfiles(menu.authorId, setMenuGuests);
    return () => unsubGuests();
    // descriptionGuestIds is an array, so depending on it directly re-ran this
    // effect on every new `menu` object identity — tearing the guest listener
    // down and building a new one that has to load from scratch each time.
    // Only the ids themselves matter here, so depend on their serialised form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menuGuestIdsKey, menu.authorId]);

  // Load the default category image for the "Drinks" meal category once, used
  // as a fallback picture for drink cards that have no image of their own.
  useEffect(() => {
    let cancelled = false;
    getImageForCategory(DRINKS_MEAL_CATEGORY_NAME).then((image) => {
      if (!cancelled) setDrinksCategoryImage(image);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Whether any section carries manually added drink-catalog IDs (see MenuForm's
  // "Drinks" section), independent of whether an event is linked.
  const hasManualDrinks = useMemo(
    () => (menu.sections || []).some((section) => Array.isArray(section.drinkIds) && section.drinkIds.length > 0),
    [menu.sections]
  );

  // Load the drink catalog needed to resolve manually added drinks, once, only
  // when the menu actually has any (no live sync, matching the event drinks load).
  useEffect(() => {
    if (!hasManualDrinks || !currentUser?.id) {
      setManualDrinkCatalog([]);
      return undefined;
    }
    let cancelled = false;
    getAllCustomDrinks().then((drinks) => {
      if (!cancelled) setManualDrinkCatalog(drinks);
    });
    return () => {
      cancelled = true;
    };
  }, [hasManualDrinks, currentUser?.id]);

  // Freigabe-Seite: Wer das verknüpfte Event nicht lesen darf (Gäste, andere Mitglieder) oder ohne
  // Anmeldung keine Getränke-Bibliothek, bekommt die Weine des Menüs vom Server (nur Weine und Sekt,
  // ohne Mengen). Schlägt das fehl, bleiben die Listen leer und die Weinbegleitung zeigt die Weinstile.
  const brauchtFreigabeWeine = Boolean(isSharedView && menu.shareId) && (
    (Boolean(menu.eventId) && !eventLesbar) || (hasManualDrinks && !currentUser?.id)
  );
  useEffect(() => {
    if (!brauchtFreigabeWeine) {
      setFreigabeWeine(null);
      return undefined;
    }
    let cancelled = false;
    getSharedMenuWeine(menu.shareId).then((weine) => {
      if (!cancelled) setFreigabeWeine(weine);
    });
    return () => {
      cancelled = true;
    };
  }, [brauchtFreigabeWeine, menu.shareId]);

  const resolveManualDrinks = useCallback((drinkIds) => {
    if (!Array.isArray(drinkIds) || drinkIds.length === 0) return [];
    const freigabeKatalog = [...(freigabeWeine?.event || []), ...(freigabeWeine?.menue || [])].map(getraenkAusFreigabe);
    const allDrinks = mergePredefinedDrinks([...freigabeKatalog, ...manualDrinkCatalog], currentUser?.id);
    return drinkIds.map((drinkId) => {
      const drink = allDrinks.find((d) => d.id === drinkId);
      // Auf der Freigabe-Seite kein Getränk, das sich nicht auflösen lässt: sonst stünde die interne ID als Name da
      if (!drink && isSharedView) return null;
      const display = resolveDrinkDisplay(drink || drinkId, recipes, tGetraenke);
      return {
        id: drinkId,
        displayName: display.displayName || drinkId,
        photoUrl: drink?.image?.url || null,
        imageUrl: getDrinkImageUrl(display.recipe, kategorieBilder) || drinksCategoryImage,
        literMitPuffer: null,
        recipeId: display.recipeId,
        ...weinAngabenVon(drink, display),
      };
    }).filter(Boolean);
  }, [freigabeWeine, manualDrinkCatalog, currentUser?.id, isSharedView, recipes, tGetraenke, kategorieBilder, drinksCategoryImage]);

  // Weine des verknüpften Events von getSharedMenuWeine: nur für die Weinbegleitung, nicht als Karten unter
  // „Drinks“ (dort stünden ohne Mengen und ohne die übrigen Getränke des Events nur die Weine)
  const freigabeEventWeine = useMemo(
    () => resolveManualDrinks((freigabeWeine?.event || []).map((wein) => wein.id)),
    [freigabeWeine, resolveManualDrinks]
  );

  const eventDrinks = useMemo(() => {
    if (!linkedEvent) return [];
    const allDrinks = mergePredefinedDrinks(linkedEventCustomDrinks);
    const ids = Array.isArray(linkedEvent.customDrinkIds) ? linkedEvent.customDrinkIds : [];
    return ids.map((drinkId) => {
      const drink = allDrinks.find((d) => d.id === drinkId);
      const display = resolveDrinkDisplay(drink || drinkId, recipes, tGetraenke);
      const ergebnisRow = (linkedEvent.berechnung?.ergebnis || []).find((row) => row.drinkId === drinkId);
      return {
        id: drinkId,
        displayName: display.displayName || drinkId,
        photoUrl: drink?.image?.url || null,
        imageUrl: getDrinkImageUrl(display.recipe, kategorieBilder) || drinksCategoryImage,
        literMitPuffer: ergebnisRow?.literMitPuffer ?? null,
        recipeId: display.recipeId,
        ...weinAngabenVon(drink, display),
      };
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkedEvent, linkedEventCustomDrinks, recipes, drinksCategoryImage, kategorieBilder, tGetraenke]);

  const authorName = useMemo(() => {
    if (!menu.authorId || !allUsers || allUsers.length === 0) return null;
    const author = allUsers.find(u => u.id === menu.authorId);
    if (!author) return null;
    return author.vorname;
  }, [menu.authorId, allUsers]);

  const menuGuestsText = useMemo(
    () => formatMenuGuestsFliesstext(menu.descriptionGuestIds, menuGuests, t),
    [menu.descriptionGuestIds, menuGuests, t]
  );

  const getRecipeAuthorName = (recipe) => {
    if (!recipe.authorId || !allUsers || allUsers.length === 0) return null;
    const author = allUsers.find(u => u.id === recipe.authorId);
    return author ? author.vorname : null;
  };

  const formattedMenuDate = useMemo(() => {
    if (menu.menuDate) {
      try {
        return formatiereDatum(new Date(menu.menuDate), sprache, DATUM_ZAHLEN) || null;
      } catch (e) {
        return null;
      }
    }
    if (menu.createdAt) {
      try {
        let date;
        if (menu.createdAt?.toDate) {
          date = menu.createdAt.toDate();
        } else if (typeof menu.createdAt === 'string') {
          date = new Date(menu.createdAt);
        } else if (menu.createdAt instanceof Date) {
          date = menu.createdAt;
        }
        return date ? (formatiereDatum(date, sprache, DATUM_ZAHLEN) || null) : null;
      } catch (e) {
        return null;
      }
    }
    return null;
  }, [menu.menuDate, menu.createdAt, sprache]);

  const handleDelete = () => setShowDeleteConfirm(true);

  const handleDeleteConfirmed = () => {
    setShowDeleteConfirm(false);
    onDelete(menu.id);
  };

  // Edit FAB press handlers
  const handleEditFabPressStart = () => {
    setEditFabPressed(true);
  };

  const handleEditFabPressEnd = () => {
    setEditFabPressed(false);
  };

  const handleEditFabClick = () => {
    onEdit && onEdit(menu);
  };

  // Delete FAB press handlers
  const handleDeleteFabPressStart = () => {
    setDeleteFabPressed(true);
  };

  const handleDeleteFabPressEnd = () => {
    setDeleteFabPressed(false);
  };

  const handlePublish = async () => {
    if (!onPublish) return;
    if (window.confirm(tAnsicht('veroeffentlichenFrage', { titel: menuName }))) {
      setPublishLoading(true);
      setMenu(prev => ({ ...prev, privat: false }));
      try {
        await onPublish(menu.id);
      } finally {
        setPublishLoading(false);
      }
    }
  };

  // Sofort anzeigen und nicht auf den Server warten: Ohne Netz bliebe das Speichern sonst hängen
  const handleGangZeitenSpeichern = (gangZeiten) => {
    const vorher = menu.gangZeiten;
    const geaendert = JSON.stringify(vorher ?? null) !== JSON.stringify(gangZeiten ?? null);
    if ((planenNachZeitenRef.current || (zeigeAblauf && geaendert)) && hatAlleUhrzeiten({ ...menu, gangZeiten })) {
      setZeigeAblauf(true);
      rechner.planen({ menue: { ...menueFuerAblauf, gangZeiten } });
    }
    schliesseGangZeiten();
    setGangZeitenFehler(null);
    setMenu((bisher) => ({ ...bisher, gangZeiten: gangZeiten ?? undefined }));
    saveMenuGangZeiten(menu.id, gangZeiten).catch((error) => {
      console.error('Error saving course times:', error);
      setMenu((bisher) => ({ ...bisher, gangZeiten: vorher }));
      setGangZeitenFehler(tAblauf('fehlerSpeichern'));
    });
  };

  // Derive favorite status from favoriteMenuIds
  const isFavorite = favoriteMenuIds.includes(menu?.id);

  const handleToggleFavorite = async () => {
    await onToggleMenuFavorite(menu.id);
    // Update local state immediately for responsive UI
    if (isFavorite) {
      setFavoriteMenuIds(favoriteMenuIds.filter(id => id !== menu.id));
    } else {
      setFavoriteMenuIds([...favoriteMenuIds, menu.id]);
    }
  };

  const getShareUrl = () => {
    const base = window.location.href.split('#')[0];
    return `${base}#menu-share/${menu.shareId}`;
  };

  const handleToggleShare = async () => {
    setShareLoading(true);
    try {
      if (menu.shareId) {
        await disableMenuSharing(menu.id);
        setMenu({ ...menu, shareId: undefined });
      } else {
        const shareId = await enableMenuSharing(menu.id);
        setMenu({ ...menu, shareId });
      }
    } catch (error) {
      console.error('Error toggling share:', error);
      alert(tAnsicht('fehlerTeilen'));
    }
    setShareLoading(false);
  };

  const handleCopyShareUrl = async () => {
    const url = getShareUrl();
    if (navigator.share) {
      try {
        await navigator.share({ url, title: menuName });
        return;
      } catch (err) {
        if (err.name === 'AbortError') return;
        // Fall through to clipboard copy on other errors
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setShareUrlCopied(true);
      setTimeout(() => setShareUrlCopied(false), 2000);
    } catch {
      // Legacy fallback for older browsers that don't support the Clipboard API
      const input = document.createElement('input');
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setShareUrlCopied(true);
      setTimeout(() => setShareUrlCopied(false), 2000);
    }
  };

  // Get recipes grouped by sections
  const recipeSections = useMemo(() => {
    if (menu.sections && menu.sections.length > 0) {
      return groupRecipesBySections(menu.sections, recipes);
    }
    // Fallback for old menu format
    const menuRecipes = (menu.recipeIds || [])
      .map(id => recipes.find(r => r.id === id))
      .filter(Boolean);
    return [{
      name: ALLE_REZEPTE,
      recipes: menuRecipes
    }];
  }, [menu, recipes]);

  // Ensure a "Drinks" section is always available so the linked event's drinks
  // (and the event-linking controls) have somewhere to appear.
  const displaySections = useMemo(() => {
    const hasDrinksSection = recipeSections.some(
      (section) => section.name?.toLowerCase() === DRINKS_SECTION_NAME.toLowerCase()
    );
    if (hasDrinksSection) return recipeSections;
    return [...recipeSections, { name: DRINKS_SECTION_NAME, recipes: [] }];
  }, [recipeSections]);

  // Getränke des Menüs (verknüpftes Event und Abschnitt „Drinks“): Sind Weine darunter, zeigt die
  // Weinbegleitung deren Getränkekacheln statt der allgemeinen Weinstile
  const menuGetraenke = useMemo(() => [
    ...eventDrinks,
    ...freigabeEventWeine,
    ...displaySections
      .filter((section) => section.name?.toLowerCase() === DRINKS_SECTION_NAME.toLowerCase())
      .flatMap((section) => resolveManualDrinks(section.drinkIds)),
  ], [eventDrinks, freigabeEventWeine, displaySections, resolveManualDrinks]);

  // Ablauf des Abends (Abendplaner Paket 10): Gäste und die Freigabe-Seite sehen nur die Uhrzeiten. Portionen und Plan
  // kommen aus dem laufenden Stand, das Menü hier ist eine Kopie (siehe gangZeitenKey).
  const canEdit = canEditMenu(currentUser, menu);
  const darfZeitenAendern = canEdit && !isSharedView && canEditRecipes(currentUser);
  const ablaufSichtbar = !isSharedView && Boolean(currentUser) && !currentUser.isGuest;
  const menueFuerAblauf = useMemo(
    () => ({ ...menu, portionCounts: initialMenu.portionCounts, ablauf: ablaufSichtbar ? initialMenu.ablauf : undefined }),
    [menu, initialMenu.portionCounts, initialMenu.ablauf, ablaufSichtbar]
  );
  const darfPlanen = ablaufSichtbar && darfZeitenAendern && gaengeMitUhrzeit(menu).length > 0;
  const rechner = useMenueAblauf({ menu: menueFuerAblauf, recipes, darfPlanen, offenAnsicht: zeigeAblauf });
  // Ohne Uhrzeit für jeden Gang geht es nicht: erst danach fragen, nach dem Speichern wird gerechnet
  const planeOderFrageZeiten = (optionen) => {
    if (hatAlleUhrzeiten(menu)) {
      rechner.planen(optionen);
      return true;
    }
    planenNachZeitenRef.current = true;
    setZeigeGangZeiten(true);
    return false;
  };
  const ablauf = { ...rechner, planen: planeOderFrageZeiten };

  const oeffneAblauf = () => {
    if (ablauf.plan || planeOderFrageZeiten()) setZeigeAblauf(true);
  };

  const schliesseGangZeiten = () => {
    planenNachZeitenRef.current = false;
    setZeigeGangZeiten(false);
  };

  // Weinbegleitung (Variante B): Zusammenfassung vor den Gängen, Weinzeile je Gang
  const wein = useMenueWeinbegleitung({ menu, recipes, currentUser, isSharedView, getraenke: menuGetraenke });
  // Eingerichtete Icons wie im Rezept-Sheet (weinRot, weinWeiss, weinSuess, weinKeinStil), leer = Glas
  const weinIcons = useMemo(
    () => (allButtonIcons ? weinIconsAus((schluessel) => getEffectiveIcon(allButtonIcons, schluessel, isDarkMode)) : null),
    [allButtonIcons, isDarkMode]
  );

  // Collect all unique linked (sub-)recipes referenced in menu recipe ingredients
  const allLinkedRecipes = useMemo(() => {
    const seenIds = new Set();
    const result = [];
    for (const section of recipeSections) {
      for (const recipe of section.recipes) {
        for (const ing of (recipe.ingredients || [])) {
          const text = typeof ing === 'string' ? ing : ing?.text;
          const link = decodeRecipeLink(text);
          if (link && !seenIds.has(link.recipeId)) {
            const linked = recipes.find(r => r.id === link.recipeId);
            if (linked) {
              seenIds.add(link.recipeId);
              result.push(linked);
            }
          }
        }
      }
    }
    return result;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipeSections, recipes]);

  // Extract a numeric quantity from a prefix string like "1 Teil", "0.5 Stück", "1/2"
  const extractQuantityFromPrefix = (prefix) => {
    if (!prefix) return null;
    const match = prefix.match(/^(\d+(?:[.,]\d+)?|\d+\/\d+)/);
    if (match) {
      const num = match[1];
      if (num.includes('/')) {
        const [numerator, denominator] = num.split('/');
        return parseFloat(numerator) / parseFloat(denominator);
      }
      return parseFloat(num.replace(',', '.'));
    }
    return null;
  };

  // Calculate total parts needed per linked recipe based on the given portionCounts
  const calculateLinkedRecipeRequirements = (counts) => {
    const requirements = {};
    for (const section of recipeSections) {
      for (const recipe of section.recipes) {
        const targetPortions = counts[recipe.id] ?? (recipe.portionen || 4);
        if (targetPortions === 0) continue;
        const recipePortions = recipe.portionen || 4;
        const multiplier = targetPortions / recipePortions;
        for (const ing of (recipe.ingredients || [])) {
          const item = typeof ing === 'string' ? { type: 'ingredient', text: ing } : ing;
          if (item.type === 'heading') continue;
          const text = typeof ing === 'string' ? ing : ing.text;
          const recipeLink = decodeRecipeLink(text);
          if (recipeLink) {
            const quantityFromLink = extractQuantityFromPrefix(recipeLink.quantityPrefix) || 1;
            const partsNeeded = quantityFromLink * multiplier;
            requirements[recipeLink.recipeId] = (requirements[recipeLink.recipeId] || 0) + partsNeeded;
          }
        }
      }
    }
    return requirements;
  };

  const einkaufPerson = isSharedView || currentUser?.isGuest ? null : currentUser?.id;
  const einkaufListeId = `menue_${menu.id}`;
  const holeGemerktePortionen = useGemerktePortionen({ uid: einkaufPerson, listeId: einkaufListeId });
  const portionenGezeigtRef = useRef(false);

  const hauptPortionen = (counts) => Object.fromEntries(recipeSections.flatMap((section) => section.recipes)
    .map((recipe) => [recipe.id, counts[recipe.id] ?? (recipe.portionen || 4)]));
  const allePortionen = (counts, linkedCounts) => ({
    ...hauptPortionen(counts),
    ...Object.fromEntries(allLinkedRecipes.map((linked) => [
      verlinktSchluessel(linked.id), linkedCounts[linked.id] ?? (linked.portionen || 4),
    ])),
  });
  const portionenVorgabe = () => allePortionen(menuePortionen, calculateLinkedRecipeRequirements(menuePortionen));

  const handleShoppingListClick = () => {
    // Beim ersten Öffnen zählt die angefangene Liste, danach geht vor, was hier ausgewählt wurde
    const gewaehlt = portionenGezeigtRef.current ? hauptPortionen(portionCounts) : null;
    holeGemerktePortionen(portionenVorgabe(), gewaehlt, (gemerkt) => {
      portionenGezeigtRef.current = true;
      if (gemerkt) setPortionCounts((prev) => ({ ...prev, ...hauptPortionen(gemerkt) }));
      setLinkedPortionCounts(gemerkt
        ? Object.fromEntries(allLinkedRecipes.map((linked) => [linked.id, gemerkt[verlinktSchluessel(linked.id)]]))
        : calculateLinkedRecipeRequirements(portionCounts));
      setShowPortionSelector(true);
    });
  };

  const getMenuShoppingListIngredients = () => {
    const zutaten = [];

    // Collect normal ingredients from all recipes
    for (const section of recipeSections) {
      for (const recipe of section.recipes) {
        const recipePortions = recipe.portionen || 4;
        const targetPortions = portionCounts[recipe.id] ?? recipePortions;
        if (targetPortions === 0) continue;
        zutaten.push(...sammleZutaten(recipe, { faktor: targetPortions / recipePortions }));
      }
    }

    // Add each linked recipe's ingredients exactly once using the portion slider value
    for (const linkedRecipe of allLinkedRecipes) {
      const portionen = linkedRecipe.portionen || 4;
      const linkedTarget = linkedPortionCounts[linkedRecipe.id] ?? portionen;
      if (linkedTarget === 0) continue;
      zutaten.push(...sammleZutaten(linkedRecipe, { faktor: linkedTarget / portionen }));
    }

    const { zeilen, missing } = rechneZeilen(zutaten, conversionTable);
    if (missing.length > 0 && !missingSavedRef.current) {
      missingSavedRef.current = true;
      addMissingConversionEntries(missing, conversionTable).catch(console.error);
    }
    return zeilen;
  };

  const showHeaderButtons = !isMobileOrTablet && (
    (canEdit && onEdit) ||
    (menu.privat && canEdit && onPublish) ||
    (canDeleteMenu(currentUser, menu) && onDelete)
  );

  return (
    <div className="menu-detail-container">
      {showHeaderButtons && (
        <div className="menu-detail-header">
          <div className="action-buttons">
            {canEdit && onEdit && !showShoppingListModal && !showPortionSelector && (
              <Button
                className="menu-edit-button"
                onClick={() => onEdit(menu)}
                title={t('menueBearbeiten')}
              >
                {tAllgemein('bearbeiten')}
              </Button>
            )}
            {menu.privat && canEdit && onPublish && (
              <Button
                onClick={handlePublish}
                loading={publishLoading}
                title={t('menueVeroeffentlichen')}
              >
                {publishLoading ? tAnsicht('veroeffentlichenLaeuft') : tAnsicht('veroeffentlichen')}
              </Button>
            )}
            {canDeleteMenu(currentUser, menu) && onDelete && (
              <Button
                variant="danger-quiet"
                className="menu-delete-button"
                onClick={handleDelete}
                title={t('menueLoeschen')}
              >
                {tAllgemein('loeschen')}
              </Button>
            )}
          </div>
        </div>
      )}

      <div className="menu-detail-content">
        {menu.image && (
          <div className="menu-detail-image">
            <img src={menu.image} alt={menuName} />
          </div>
        )}

        <div className="mobile-action-buttons">
          {menu.privat && (() => {
            const badgeIcon = isBase64Image(privateButtonIcon) ? (
              <img src={privateButtonIcon} alt={tAnsicht('privat')} className="button-icon-image" draggable="false" />
            ) : (
              privateButtonIcon
            );
            return canEdit && onPublish ? (
              <button
                type="button"
                className="private-badge-button"
                onClick={handlePublish}
                disabled={publishLoading}
                title={t('menueVeroeffentlichen')}
                aria-label={t('menueVeroeffentlichen')}
              >
                {badgeIcon}
              </button>
            ) : (
              <div className="private-badge-button" title={t('privatesMenue')} aria-label={t('privatesMenue')}>
                {badgeIcon}
              </div>
            );
          })()}
          <button
            className={`favorite-button ${isFavorite ? 'favorite-active' : ''}`}
            onClick={handleToggleFavorite}
            title={isFavorite ? tAnsicht('favoritEntfernen') : tAnsicht('favoritHinzufuegen')}
          >
            {isFavorite ? (
              isBase64Image(favoritesButtonActiveIcon) ? (
                <img src={favoritesButtonActiveIcon} alt={tAnsicht('favoritAktiv')} className="button-icon-image" draggable="false" />
              ) : (
                favoritesButtonActiveIcon || <StarIcon />
              )
            ) : (
              isBase64Image(favoritesButtonIcon) ? (
                <img src={favoritesButtonIcon} alt={tAnsicht('favorit')} className="button-icon-image" draggable="false" />
              ) : (
                favoritesButtonIcon
              )
            )}
          </button>
          <button
            className="shopping-list-trigger-button"
            onClick={handleShoppingListClick}
            title={tAnsicht('einkaufslisteAnzeigen')}
            aria-label={tAnsicht('einkaufslisteOeffnen')}
          >
            {isBase64Image(shoppingListIcon) ? (
              <img src={shoppingListIcon} alt={tAnsicht('einkaufsliste')} className="shopping-list-icon-img" />
            ) : (
              shoppingListIcon
            )}
          </button>
          {canEdit && !menu.shareId && (
            <Button
              className="menu-share-button"
              onClick={handleToggleShare}
              loading={shareLoading}
              title={t('menueTeilen')}
            >
              {shareLoading ? tAnsicht('teilenLaeuft') : tAnsicht('teilen')}
            </Button>
          )}
          {canEdit && menu.shareId && (
            <button
              className="share-copy-url-button"
              onClick={handleCopyShareUrl}
              title={tAnsicht('linkKopierenTitel')}
            >
              {shareUrlCopied ? '✓' : (
                isBase64Image(copyLinkIcon) ? (
                  <img src={copyLinkIcon} alt={tAnsicht('linkKopieren')} className="copy-link-icon-img" />
                ) : (
                  copyLinkIcon
                )
              )}
            </button>
          )}
          {isSharedView && !canEdit && (
            <button
              className="share-copy-url-button"
              onClick={handleCopyShareUrl}
              title={tAnsicht('linkKopierenTitel')}
            >
              {shareUrlCopied ? '✓' : (
                isBase64Image(copyLinkIcon) ? (
                  <img src={copyLinkIcon} alt={tAnsicht('linkKopieren')} className="copy-link-icon-img" />
                ) : (
                  copyLinkIcon
                )
              )}
            </button>
          )}
        </div>

        <div className="menu-detail-body">
        <div className="menu-title-row">
          <h1 className="menu-title">{menuName}</h1>
          <button className="app-close-button" onClick={onBack} aria-label={t('schliessenAnsicht')} title={t('schliessenAnsicht')}>
            {isBase64Image(closeButtonIcon) ? (
              <img src={closeButtonIcon} alt={t('schliessenAnsicht')} className="app-close-button-icon-img" />
            ) : (
              closeButtonIcon
            )}
          </button>
        </div>

        {(formattedMenuDate || authorName) && (
          <div className="menu-author-date">
            {authorName && <span className="menu-author"><span className="menu-author-label">{t('autor')}</span> {authorName}</span>}
            {formattedMenuDate && <span className="menu-date"><span className="menu-date-label">{t('datum')}</span> {formattedMenuDate}</span>}
          </div>
        )}

        {menuBeschreibung && (
          <p className="menu-description">{menuBeschreibung}</p>
        )}

        {menuGuestsText && (
          <p className="menu-description menu-guests-text">{menuGuestsText}</p>
        )}

        <div className="menue-ablauf-leiste">
          {ablaufSichtbar && <MenueAblaufKnopf ablauf={ablauf} darfPlanen={darfPlanen} onOeffnen={oeffneAblauf} />}
          <GangZeitenFestlegen menu={menu} darfBearbeiten={darfZeitenAendern} onOeffnen={() => setZeigeGangZeiten(true)} />
        </div>
        {gangZeitenFehler && <p className="gang-zeiten-fehler" role="alert">{gangZeitenFehler}</p>}

        <WeinbegleitungUebersicht wein={wein} icons={weinIcons} />

        {displaySections.map((section, index) => {
          const isDrinksSection = section.name?.toLowerCase() === DRINKS_SECTION_NAME.toLowerCase();
          // Drinks (event-linked or manual) that resolve to a recipe already shown
          // as its own recipe card in this section are hidden here, so the same
          // recipe doesn't appear twice (once as a recipe card, once as a drink card).
          const sectionRecipeIds = new Set(section.recipes.map((recipe) => recipe.id));
          const manualDrinks = isDrinksSection ? resolveManualDrinks(section.drinkIds) : [];
          const dedupedEventDrinks = isDrinksSection
            ? eventDrinks.filter((drink) => !drink.recipeId || !sectionRecipeIds.has(drink.recipeId))
            : [];
          const eventDrinkIds = new Set(dedupedEventDrinks.map((drink) => drink.id));
          const dedupedManualDrinks = manualDrinks.filter((drink) =>
            !eventDrinkIds.has(drink.id) && (!drink.recipeId || !sectionRecipeIds.has(drink.recipeId))
          );
          const sectionDrinks = isDrinksSection ? [...dedupedEventDrinks, ...dedupedManualDrinks] : [];
          const isLoadingDrinks = isDrinksSection && linkedEventLoading;
          const hasCards = section.recipes.length > 0 || sectionDrinks.length > 0;

          // Recipes and drinks are shown in the free-sort order saved from
          // the menu editor (section.itemOrder), interleaved rather than
          // recipes always rendering above drinks; sections without a saved
          // order (or non-"Drinks" sections) fall back to recipes only.
          const sectionCards = isDrinksSection
            ? applyItemOrder(
                section.itemOrder,
                [
                  ...section.recipes.map((recipe) => ({ compositeId: `recipe:${recipe.id}`, type: 'recipe', recipe })),
                  ...dedupedEventDrinks.map((drink) => ({ compositeId: `event:${drink.id}`, type: 'drink', drink })),
                  ...dedupedManualDrinks.map((drink) => ({ compositeId: `manual:${drink.id}`, type: 'drink', drink })),
                ],
                (card) => card.compositeId
              )
            : section.recipes.map((recipe) => ({ compositeId: `recipe:${recipe.id}`, type: 'recipe', recipe }));

          // A Drinks section with nothing in it has no content to show and no action
          // to offer a viewer, so it's suppressed entirely rather than rendering an
          // empty heading with a placeholder message underneath. Only someone who may
          // read the linked event (and not on a share page) still sees it, with the
          // note that the event could not be loaded.
          if (isDrinksSection && !hasCards && !isLoadingDrinks && !eventFehlerZeigen) {
            return null;
          }

          let emptyText = t('keineRezepte');
          if (isDrinksSection && eventFehlerZeigen && !linkedEventLoading && !linkedEvent) {
            emptyText = t('eventFehlt');
          }
          // Standardnamen (auch „Drinks“ und „Alle Rezepte“) in der geltenden Sprache, eigene Namen bleiben
          const abschnittName = abschnittAnzeige(section.name, t);

          return (
            <section key={index} className="menu-section">
              <div className="section-title-row">
                <h2 className="section-title">{abschnittName}</h2>
                <GangZeit
                  menu={menu}
                  sektionName={section.name}
                  anzeigeName={abschnittName}
                  darfBearbeiten={darfZeitenAendern}
                  onOeffnen={() => setZeigeGangZeiten(true)}
                />
                {isDrinksSection && menu.eventId && menu.eventOwnerId === currentUser?.id && onOpenEvent && (
                  <button
                    className="open-event-button"
                    onClick={() => onOpenEvent(menu.eventOwnerId, menu.eventId)}
                    title={t('eventOeffnenTitel')}
                  >
                    {isBase64Image(openEventIcon) ? (
                      <img src={openEventIcon} alt={t('eventOeffnen')} className="open-event-icon-img" />
                    ) : (
                      openEventIcon
                    )}
                  </button>
                )}
              </div>
              <WeinbegleitungGang wein={wein} sektionIndex={index} sektionName={section.name} icons={weinIcons} />
              {isLoadingDrinks ? (
                <p className="no-recipes">{t('getraenkeLaden')}</p>
              ) : hasCards ? (
                <div className="recipes-grid">
                  {sectionCards.map((card) => {
                    if (card.type === 'recipe') {
                      const recipe = card.recipe;
                      const isRecipeFav = favoriteRecipeIds.includes(recipe.id);
                      return (
                        <RecipeCard
                          key={card.compositeId}
                          recipe={recipe}
                          onClick={() => onSelectRecipe(recipe)}
                          isFavorite={isRecipeFav}
                          favoriteActiveIcon={favoritesButtonActiveIcon}
                          authorName={getRecipeAuthorName(recipe)}
                          currentUser={currentUser}
                        />
                      );
                    }
                    const drink = card.drink;
                    const isExpanded = expandedDrinkId === drink.id;
                    return (
                      <div
                        key={card.compositeId}
                        className={`recipe-card drink-card${isExpanded ? ' drink-card-expanded' : ''}`}
                        onClick={() => setExpandedDrinkId(isExpanded ? null : drink.id)}
                      >
                        {drink.photoUrl ? (
                          <div className="recipe-image drink-card-photo">
                            <img src={drink.photoUrl} alt={drink.displayName} />
                          </div>
                        ) : drink.imageUrl && (
                          <div className="recipe-image">
                            <img src={drink.imageUrl} alt={drink.displayName} />
                          </div>
                        )}
                        <div className="recipe-card-content">
                          <h3>{drink.displayName}</h3>
                          {isExpanded && (
                            <p className="drink-card-amount">
                              {drink.literMitPuffer != null
                                ? t('liter', { menge: formatEventLiter(drink.literMitPuffer, sprache) })
                                : t('nochNichtBerechnet')}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="no-recipes">{emptyText}</p>
              )}
            </section>
          );
        })}
        </div>
      </div>
      {isMobileOrTablet && canDeleteMenu(currentUser, menu) && onDelete && (
        <button
          className={`delete-fab-button${deleteFabPressed ? ' pressed' : ''}`}
          onClick={handleDelete}
          onTouchStart={handleDeleteFabPressStart}
          onTouchEnd={handleDeleteFabPressEnd}
          onTouchCancel={handleDeleteFabPressEnd}
          onMouseDown={handleDeleteFabPressStart}
          onMouseUp={handleDeleteFabPressEnd}
          onMouseLeave={handleDeleteFabPressEnd}
          title={t('menueLoeschen')}
          aria-label={t('menueLoeschen')}
        >
          {isBase64Image(deleteMenuIcon) ? (
            <img src={deleteMenuIcon} alt={tAllgemein('loeschen')} className="button-icon-image" draggable="false" />
          ) : (
            deleteMenuIcon || <TrashIcon />
          )}
        </button>
      )}
      {showDeleteConfirm && (
        <ConfirmDialog
          title={t('menueLoeschen')}
          message={tAnsicht('loeschenFrage', { titel: menuName })}
          onConfirm={handleDeleteConfirmed}
          onCancel={() => setShowDeleteConfirm(false)}
        />
      )}
      {zeigeAblauf && (
        <MenueAblauf
          menu={menu}
          recipes={recipes}
          ablauf={ablauf}
          darfPlanen={darfPlanen}
          schmal={isMobileOrTablet}
          verdeckt={zeigeGangZeiten}
          onZeiten={() => setZeigeGangZeiten(true)}
          onClose={() => setZeigeAblauf(false)}
        />
      )}
      {zeigeGangZeiten && (
        <GangZeitenSheet
          menu={menu}
          event={linkedEvent}
          onSpeichern={handleGangZeitenSpeichern}
          onClose={schliesseGangZeiten}
        />
      )}
      {showShoppingListModal && (
        <ShoppingListModal
          items={getMenuShoppingListIngredients()}
          title={menuName}
          onClose={() => setShowShoppingListModal(false)}
          person={einkaufPerson}
          listeId={einkaufListeId}
          portionen={{ vorgabe: portionenVorgabe(), gewaehlt: allePortionen(portionCounts, linkedPortionCounts) }}
          shareId={menu.shareId}
          bringButtonIcon={bringButtonIcon}
          onEnableSharing={async () => {
            const sid = await enableMenuSharing(menu.id);
            setMenu({ ...menu, shareId: sid });
            return sid;
          }}
        />
      )}
      {showPortionSelector && (
        <div className={`portion-selector-overlay${portionSelectorClosing ? ' portion-selector-overlay--closing' : ''}`} onClick={closePortionSelector}>
          <div
            className="portion-selector-modal"
            role="dialog"
            aria-modal="true"
            aria-label={tAnsicht('portionenAuswaehlen')}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="portion-selector-header">
              <h2 className="portion-selector-title">{tAnsicht('portionenFuerEinkaufsliste')}</h2>
              <button
                className="portion-selector-close"
                onClick={closePortionSelector}
                aria-label={tAnsicht('portionsauswahlSchliessen')}
              >
                ×
              </button>
            </div>
            <div className="portion-selector-body">
              {recipeSections.flatMap(s => s.recipes).map(recipe => {
                const current = portionCounts[recipe.id] ?? (recipe.portionen || 4);
                const portionMinusId = `main-${recipe.id}`;
                return (
                  <div key={recipe.id} className="portion-selector-item">
                    <span className="portion-selector-recipe-name">{zeigeTitel(recipe)}</span>
                    <div className="portion-selector-controls">
                      <button
                        className={`portion-selector-btn${portionMinusLongPressActiveId === portionMinusId ? ' longpress-active' : ''}`}
                        onClick={() => {
                          if (portionMinusLongPressTriggeredRef.current) {
                            portionMinusLongPressTriggeredRef.current = false;
                            return;
                          }
                          setPortionCounts(prev => ({
                            ...prev,
                            [recipe.id]: Math.max(0, current - 1)
                          }));
                        }}
                        onMouseDown={() => handlePortionMinusPressStart(portionMinusId, () => setPortionCounts(prev => ({ ...prev, [recipe.id]: 0 })))}
                        onMouseUp={handlePortionMinusPressEnd}
                        onMouseLeave={handlePortionMinusPressEnd}
                        onTouchStart={() => handlePortionMinusPressStart(portionMinusId, () => setPortionCounts(prev => ({ ...prev, [recipe.id]: 0 })))}
                        onTouchEnd={handlePortionMinusPressEnd}
                        onTouchCancel={handlePortionMinusPressEnd}
                        aria-label={tAnsicht('portionenVerringern')}
                        disabled={current === 0}
                      >
                        −
                      </button>
                      <span className="portion-selector-count">{current}</span>
                      <button
                        className="portion-selector-btn"
                        onClick={() => setPortionCounts(prev => ({
                          ...prev,
                          [recipe.id]: current + 1
                        }))}
                        aria-label={tAnsicht('portionenErhoehen')}
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
              {allLinkedRecipes.length > 0 && (
                <>
                  <div className="portion-selector-section-label">{tAnsicht('verlinkteRezepte')}</div>
                  {allLinkedRecipes.map(linkedRecipe => {
                    const current = linkedPortionCounts[linkedRecipe.id] ?? (linkedRecipe.portionen || 4);
                    const linkedPortionMinusId = `linked-${linkedRecipe.id}`;
                    return (
                      <div key={linkedRecipe.id} className="portion-selector-item">
                        <span className="portion-selector-recipe-name">{zeigeTitel(linkedRecipe)}</span>
                        <div className="portion-selector-controls">
                          <button
                            className={`portion-selector-btn${portionMinusLongPressActiveId === linkedPortionMinusId ? ' longpress-active' : ''}`}
                            onClick={() => {
                              if (portionMinusLongPressTriggeredRef.current) {
                                portionMinusLongPressTriggeredRef.current = false;
                                return;
                              }
                              setLinkedPortionCounts(prev => ({
                                ...prev,
                                [linkedRecipe.id]: Math.max(0, current - 1)
                              }));
                            }}
                            onMouseDown={() => handlePortionMinusPressStart(linkedPortionMinusId, () => setLinkedPortionCounts(prev => ({ ...prev, [linkedRecipe.id]: 0 })))}
                            onMouseUp={handlePortionMinusPressEnd}
                            onMouseLeave={handlePortionMinusPressEnd}
                            onTouchStart={() => handlePortionMinusPressStart(linkedPortionMinusId, () => setLinkedPortionCounts(prev => ({ ...prev, [linkedRecipe.id]: 0 })))}
                            onTouchEnd={handlePortionMinusPressEnd}
                            onTouchCancel={handlePortionMinusPressEnd}
                            aria-label={tAnsicht('portionenVerringern')}
                            disabled={current === 0}
                          >
                            −
                          </button>
                          <span className="portion-selector-count">{current}</span>
                          <button
                            className="portion-selector-btn"
                            onClick={() => setLinkedPortionCounts(prev => ({
                              ...prev,
                              [linkedRecipe.id]: current + 1
                            }))}
                            aria-label={tAnsicht('portionenErhoehen')}
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </>
              )}
            </div>
            <div className="portion-selector-footer">
              <Button
                variant="primary"
                onClick={() => {
                  setShowPortionSelector(false);
                  missingSavedRef.current = false;
                  setShowShoppingListModal(true);
                }}
              >
                {tAnsicht('einkaufslisteErstellen')}
              </Button>
            </div>
          </div>
        </div>
      )}
      {isMobileOrTablet && canEditMenu(currentUser, menu) && onEdit && !showShoppingListModal && !showPortionSelector && (
        <button
          className={`edit-fab-button${editFabPressed ? ' pressed' : ''}`}
          onClick={handleEditFabClick}
          onTouchStart={handleEditFabPressStart}
          onTouchEnd={handleEditFabPressEnd}
          onTouchCancel={handleEditFabPressEnd}
          onMouseDown={handleEditFabPressStart}
          onMouseUp={handleEditFabPressEnd}
          onMouseLeave={handleEditFabPressEnd}
          title={t('menueBearbeiten')}
          aria-label={t('menueBearbeiten')}
        >
          {isBase64Image(editMenuIcon) ? (
            <img src={editMenuIcon} alt={tAllgemein('bearbeiten')} className="button-icon-image" draggable="false" />
          ) : (
            editMenuIcon
          )}
        </button>
      )}
    </div>
  );
}

export default MenuDetail;
