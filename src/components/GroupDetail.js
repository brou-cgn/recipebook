import React, { useState, useEffect, useMemo, useRef } from 'react';
import { defaultIcon, defaultButtonIcon } from '../utils/defaultButtonIcons';
import TrashIcon from './icons/TrashIcon';
import { useLongPress } from '../utils/useLongPress';
import './DeleteFabButton.css';
import Button from './Button';
import DeleteRowButton from './DeleteRowButton';
import UndoSnackbar from './UndoSnackbar';
import useUndoableDelete from '../hooks/useUndoableDelete';
import useSwipeToDelete from '../hooks/useSwipeToDelete';
import './PortionSelector.css';
import './GroupDetail.css';
import { getButtonIcons, DEFAULT_BUTTON_ICONS, getEffectiveIcon, getDarkModePreference, getSortSettings, DEFAULT_TRENDING_DAYS } from '../utils/customLists';
import { isBase64Image } from '../utils/imageUtils';
import { sammleZutaten, zeilenJeZutat } from '../utils/einkaufsliste';
import { sendGroupInvitation, invitationStored } from '../utils/groupFirestore';
import { listenArtText } from '../utils/listenArt';
import { getCallableErrorDetails } from '../utils/callableErrors';
import { getUserFavorites } from '../utils/userFavorites';
import { getRecentRecipeViewCounts } from '../utils/recipeCallsFirestore';
import { getAllCookDates } from '../utils/recipeCookDates';
import { subscribeToSeasonMatrix } from '../utils/seasonMatrix';
import { sortRecipeGroups } from './RecipeList';
import ShoppingListModal from './ShoppingListModal';
import { isFuerDichEntdecktList } from '../utils/fuerDichEntdeckt';
import GroupEditDialog from './GroupEditDialog';
import ConfirmDialog from './ConfirmDialog';
import RecipeCard from './RecipeCard';
import { UnterseiteKopf } from './Unterseite';
import SortCarousel from './SortCarousel';
import useModalScrollLock from '../hooks/useModalScrollLock';
import useFadeOutClose from '../hooks/useFadeOutClose';
import useGemerktePortionen from '../hooks/useGemerktePortionen';
import { useRezeptTitel, useSprache, useTexte } from '../contexts/SpracheContext';
import { titelFassungen } from '../i18n/rezeptTitel';
import { erkannterText } from '../i18n/texte';
import gruppenTexte, { EINLADUNG_MELDUNGEN } from '../i18n/texte/gruppen';
import kochbuchTexte from '../i18n/texte/kochbuch';
import rezeptansichtTexte from '../i18n/texte/rezeptansicht';
import chefkochTexte from '../i18n/texte/chefkochUndMehr';
import allgemeinTexte from '../i18n/texte/allgemein';
import useListenName, { useListenBeschreibung } from '../hooks/useListenName';

const DEFAULT_PORTIONS = 4;
const TAB_RECIPES = 'rezepte';
const TAB_SETTINGS = 'einstellungen';
const DEFAULT_LIST_SETTINGS_ICON = defaultIcon('gear');
const PRIVATE_LIST_SORT_STORAGE_KEY_PREFIX = 'recipebook_private_list';
const resolveListSettingsActiveIcon = (icons, isDarkMode) => (
  getEffectiveIcon(icons, 'listSettingsActive', isDarkMode)
  || DEFAULT_BUTTON_ICONS.listSettingsActive
  || DEFAULT_BUTTON_ICONS.listSettings
  || DEFAULT_LIST_SETTINGS_ICON
);
const LONG_PRESS_DELAY_MS = 500;
const LONG_PRESS_CLICK_SUPPRESSION_MS = 500;

// Mitglied, das der Besitzer entfernen kann: Desktop zeigt den DeleteRowButton, mobil gilt die
// Linksswipe-Geste (CLAUDE.md, Löschaktionen). Beide lösen dieselbe Entfernung aus.
function GroupMemberRemovableRow({ name, onRemove }) {
  const { offset, isDeleteVisible, reset, handlers } = useSwipeToDelete();
  const tAllgemein = useTexte(allgemeinTexte);

  const handleSwipeRemove = (e) => {
    e.stopPropagation();
    onRemove();
    reset();
  };

  return (
    <li className={`group-member-row group-member-row--swipe${isDeleteVisible ? ' swipe-delete-active' : ''}`}>
      <div className="swipe-delete-background" aria-hidden={!isDeleteVisible && offset === 0}>
        <button
          type="button"
          className="swipe-delete-action"
          onClick={handleSwipeRemove}
          aria-label={tAllgemein('nameEntfernen', { name })}
          tabIndex={isDeleteVisible ? 0 : -1}
        >
          <span className="swipe-delete-icon-text"><TrashIcon /></span>
        </button>
      </div>
      <div
        className="group-member-row-content delete-row-hover-target"
        style={{ transform: `translateX(${offset}px)`, transition: 'transform 0.15s ease' }}
        onClick={() => { if (isDeleteVisible) reset(); }}
        {...handlers}
      >
        <span className="group-member-name">{name}</span>
        <DeleteRowButton className="group-member-delete" itemName={name} onClick={onRemove} />
      </div>
    </li>
  );
}

/**
 * Displays details of a single group including members and associated recipes.
 * Owners and members can add new members; only owners can remove members or delete the group.
 *
 * @param {Object} props
 * @param {Object} props.group - The group object
 * @param {Array}  props.allUsers - All users (for resolving names)
 * @param {Object} props.currentUser - The current authenticated user
 * @param {Function} props.onBack - Navigate back to GroupList
 * @param {Function} props.onUpdateGroup - Called with (groupId, updates) to persist changes
 * @param {Function} [props.onRemoveMember] - Called with (groupId, userId) once the undo window of a
 *   member removal has passed; may run after this view has been left (useUndoableDelete)
 * @param {Function} props.onDeleteGroup - Called with groupId to delete the group
 * @param {Function} [props.onAddRecipe] - Called with groupId to open the recipe form
 * @param {Array}  [props.recipes] - All recipes (filtered to this group's recipes)
 * @param {Function} [props.onSelectRecipe] - Called with a recipe when a tile is clicked
 * @param {Array}  [props.privateLists] - Private lists available as target lists when editing an interactive list
 * @param {Function} [props.onEditGroupProperties] - Called with (groupId, editData) to save list property changes
 */
function GroupDetail({
  group,
  allUsers,
  currentUser,
  onBack,
  onUpdateGroup,
  onRemoveMember,
  onDeleteGroup,
  onAddRecipe,
  recipes,
  onSelectRecipe,
  privateLists = [],
  onEditGroupProperties,
  searchTerm,
  onOpenSearch,
  onClearAllFilters,
  activeFilters,
  showFavoritesOnly = false,
  showSeasonalOnly = false,
  onActiveTabChange,
  onAddToPrivateList,
  onRemoveFromPrivateList,
  publicGroupId,
  onMoveRecipeToPublic
}) {
  // Mehrsprachigkeit PR 3: die Suche findet Original und Übersetzung des Titels
  const { inhalteUebersetzen } = useSprache();
  // Texte der Liste (Mehrsprachigkeit PR 6s): eigene, dazu Knöpfe aus Kochbuch und Rezeptansicht
  const t = useTexte(gruppenTexte);
  const tKochbuch = useTexte(kochbuchTexte);
  const tAnsicht = useTexte(rezeptansichtTexte);
  const tChefkoch = useTexte(chefkochTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const listenName = useListenName();
  const listenBeschreibung = useListenBeschreibung();
  const zeigeTitel = useRezeptTitel();
  const [saving, setSaving] = useState(false);
  // Mitglied entfernen: sofort ausgeblendet, geschrieben erst nach dem Undo-Fenster (CLAUDE.md)
  const { banners: memberRemovalBanners, pendingKeys: pendingMemberIds, scheduleDelete, undoDelete } = useUndoableDelete();
  const [activeTab, setActiveTab] = useState(TAB_RECIPES);
  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (onActiveTabChange) onActiveTabChange(tab);
  };
  const [shoppingListIcon, setShoppingListIcon] = useState(() => defaultButtonIcon('shoppingList', getDarkModePreference()));
  const [listSettingsIcon, setListSettingsIcon] = useState(DEFAULT_BUTTON_ICONS.listSettings || DEFAULT_LIST_SETTINGS_ICON);
  const [listSettingsActiveIcon, setListSettingsActiveIcon] = useState(resolveListSettingsActiveIcon(DEFAULT_BUTTON_ICONS, getDarkModePreference()));
  const [addMemberIcon, setAddMemberIcon] = useState(DEFAULT_BUTTON_ICONS.addGroupMember || defaultIcon('userPlus'));
  const [allButtonIcons, setAllButtonIcons] = useState({ ...DEFAULT_BUTTON_ICONS });
  const [isDarkMode, setIsDarkMode] = useState(getDarkModePreference);
  const [addPressed, setAddPressed] = useState(false);
  const [showShoppingListModal, setShowShoppingListModal] = useState(false);
  const [showPortionSelector, setShowPortionSelector] = useState(false);
  // Wie die Einkaufsliste: Seite dahinter gesperrt, Overlay blendet ein und aus
  useModalScrollLock(showPortionSelector);
  const [portionSelectorClosing, closePortionSelector] = useFadeOutClose(() => setShowPortionSelector(false));
  const [portionCounts, setPortionCounts] = useState({});
  const portionenGezeigtRef = useRef(false);
  const einkaufPerson = currentUser?.isGuest ? null : currentUser?.id;
  const einkaufListeId = `liste_${group?.id}`;
  const holeGemerktePortionen = useGemerktePortionen({ uid: einkaufPerson, listeId: einkaufListeId });
  const [showAddMember, setShowAddMember] = useState(false);
  const [addMemberIds, setAddMemberIds] = useState([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [addMemberError, setAddMemberError] = useState('');
  const [addMemberSuccess, setAddMemberSuccess] = useState('');
  const [favoriteIds, setFavoriteIds] = useState([]);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [editFabPressed, setEditFabPressed] = useState(false);
  const [deleteFabPressed, setDeleteFabPressed] = useState(false);
  const privateListSortStorageKey = group?.id
    ? `${PRIVATE_LIST_SORT_STORAGE_KEY_PREFIX}_${group.id}_active_sort`
    : null;
  const [activeSort, setActiveSort] = useState('alphabetical');
  const [sortSettings, setSortSettings] = useState(null);
  const [viewCounts, setViewCounts] = useState(null);
  const [cookDatesMap, setCookDatesMap] = useState(new Map());
  const [seasonMatrixEntries, setSeasonMatrixEntries] = useState([]);
  const [filterPressed, setFilterPressed] = useState(false);
  const filterLongPressTimer = useRef(null);
  const filterLongPressed = useRef(false);
  const filterLongPressJustFired = useRef(false);
  const {
    activeId: portionMinusLongPressActiveId,
    triggeredRef: portionMinusLongPressTriggeredRef,
    start: handlePortionMinusPressStart,
    end: handlePortionMinusPressEnd,
  } = useLongPress();

  useEffect(() => {
    const loadIcons = async () => {
      const icons = await getButtonIcons();
      setAllButtonIcons(icons);
    };
    loadIcons();
  }, []);

  useEffect(() => {
    setShoppingListIcon(getEffectiveIcon(allButtonIcons, 'shoppingList', isDarkMode) || defaultButtonIcon('shoppingList', isDarkMode));
    setListSettingsIcon(getEffectiveIcon(allButtonIcons, 'listSettings', isDarkMode) || DEFAULT_BUTTON_ICONS.listSettings || DEFAULT_LIST_SETTINGS_ICON);
    setListSettingsActiveIcon(resolveListSettingsActiveIcon(allButtonIcons, isDarkMode));
    setAddMemberIcon(getEffectiveIcon(allButtonIcons, 'addGroupMember', isDarkMode) || DEFAULT_BUTTON_ICONS.addGroupMember || defaultIcon('userPlus'));
  }, [allButtonIcons, isDarkMode]);

  useEffect(() => {
    const handler = (e) => setIsDarkMode(e.detail.isDark);
    window.addEventListener('darkModeChange', handler);
    return () => window.removeEventListener('darkModeChange', handler);
  }, []);

  useEffect(() => {
    const loadFavorites = async () => {
      if (currentUser?.id) {
        try {
          const favorites = await getUserFavorites(currentUser.id);
          setFavoriteIds(Array.isArray(favorites) ? favorites : []);
        } catch {
          setFavoriteIds([]);
        }
      } else {
        setFavoriteIds([]);
      }
    };
    loadFavorites();
  }, [currentUser?.id]);

  useEffect(() => {
    if (!privateListSortStorageKey) {
      setActiveSort('alphabetical');
      return;
    }
    setActiveSort(sessionStorage.getItem(privateListSortStorageKey) || 'alphabetical');
  }, [privateListSortStorageKey]);

  useEffect(() => {
    if (!privateListSortStorageKey) return;
    sessionStorage.setItem(privateListSortStorageKey, activeSort);
  }, [activeSort, privateListSortStorageKey]);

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

  useEffect(() => {
    if (activeSort !== 'trending') return;
    let cancelled = false;
    const days = sortSettings?.trendingDays ?? DEFAULT_TRENDING_DAYS;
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

  // Subscribe to season matrix when index sort is active
  useEffect(() => {
    if (activeSort !== 'index') return;
    const unsubscribe = subscribeToSeasonMatrix((entries) => {
      setSeasonMatrixEntries(entries);
    });
    return () => unsubscribe();
  }, [activeSort]);

  // Load cook dates for all displayed recipes when index sort is active
  useEffect(() => {
    if (activeSort !== 'index' || !currentUser?.id || !recipes || recipes.length === 0) return;
    let cancelled = false;
    Promise.all(recipes.map((recipe) => getAllCookDates(recipe.id)))
      .then((cookDateLists) => {
        if (cancelled) return;
        const nextMap = new Map();
        recipes.forEach((recipe, idx) => {
          const ownDates = (cookDateLists[idx] || []).filter((cd) => cd.userId === currentUser.id);
          const latest = ownDates.reduce((best, cd) => {
            const ms = cd.date instanceof Date ? cd.date.getTime() : new Date(cd.date).getTime();
            return (best === null || ms > best) ? ms : best;
          }, null);
          if (latest !== null) nextMap.set(recipe.id, latest);
        });
        setCookDatesMap(nextMap);
      })
      .catch(() => { if (!cancelled) setCookDatesMap(new Map()); });
    return () => { cancelled = true; };
  }, [activeSort, currentUser?.id, recipes]);

  useEffect(() => () => {
    if (filterLongPressTimer.current) {
      clearTimeout(filterLongPressTimer.current);
      filterLongPressTimer.current = null;
    }
  }, []);

  useEffect(() => {
    if (!showPortionSelector) return;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setShowPortionSelector(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showPortionSelector]);

  const groupRecipes = recipes || [];
  const hasSelectedGroup = typeof activeFilters?.selectedGroup === 'string'
    ? activeFilters.selectedGroup.trim().length > 0
    : !!activeFilters?.selectedGroup;
  const hasActiveFilters = !!(searchTerm?.trim() || showFavoritesOnly || showSeasonalOnly || (activeFilters && (
    hasSelectedGroup ||
    activeFilters.selectedCuisines?.length > 0 ||
    activeFilters.selectedCategories?.length > 0 ||
    activeFilters.selectedAuthors?.length > 0
  )));

  // searchTerm/showFavoritesOnly are filtered locally here; the remaining overlay
  // filters (draft/cuisine/author/private-list) are applied in App before `recipes`
  // are passed to this component.
  const filteredGroupRecipes = useMemo(() => {
    if (!group) return [];
    let filtered = recipes || [];

    if (showFavoritesOnly) {
      filtered = filtered.filter(recipe => favoriteIds.includes(recipe.id));
    }

    if (searchTerm?.trim()) {
      const lowerSearchTerm = searchTerm.toLowerCase();
      filtered = filtered.filter(recipe =>
        titelFassungen(recipe, inhalteUebersetzen).some(titel => titel.toLowerCase().includes(lowerSearchTerm))
      );
    }

    return filtered;
  }, [group, recipes, showFavoritesOnly, favoriteIds, searchTerm, inhalteUebersetzen]);

  const sortedGroupRecipes = useMemo(() => {
    const recipeGroups = filteredGroupRecipes.map((recipe) => ({ primaryRecipe: recipe }));
    return sortRecipeGroups(recipeGroups, activeSort, sortSettings, viewCounts, { favoriteIds, cookDatesMap, seasonMatrixEntries })
      .map((recipeGroup) => recipeGroup.primaryRecipe);
  }, [filteredGroupRecipes, activeSort, sortSettings, viewCounts, favoriteIds, cookDatesMap, seasonMatrixEntries]);

  if (!group) return null;

  const isOwner = group.ownerId === currentUser?.id;
  // Systemliste "Für dich entdeckt": weder manuell befüllbar noch konfigurierbar
  const isSystemList = isFuerDichEntdecktList(group);
  const isPublic = group.type === 'public';
  const isMember = (group.memberIds || []).includes(currentUser?.id);

  const addRecipeLabel = tKochbuch(isPublic ? 'rezeptHinzufuegen' : 'privatesRezeptHinzufuegen');
  // Name der Liste: Systemnamen („Öffentlich“, „Für dich entdeckt“) übersetzt, eigene Namen über ihre
  // Übersetzung (Mehrsprachigkeit PR 6u), ebenso die Beschreibung
  const gruppenName = listenName(group);
  const gruppenBeschreibung = listenBeschreibung(group);
  const addRecipeIcon = getEffectiveIcon(allButtonIcons, isPublic ? 'addRecipe' : 'addPrivateRecipe', isDarkMode);
  const editGroupIcon = getEffectiveIcon(allButtonIcons, 'editRecipe', isDarkMode);
  const deleteGroupIcon = getEffectiveIcon(allButtonIcons, 'deleteRecipe', isDarkMode);
  const activeListSettingsIcon = activeTab === TAB_SETTINGS ? listSettingsActiveIcon : listSettingsIcon;
  const filterIcon = hasActiveFilters
    ? getEffectiveIcon(allButtonIcons, 'filterButtonActive', isDarkMode)
    : getEffectiveIcon(allButtonIcons, 'filterButton', isDarkMode);

  const getMemberName = (userId) => {
    const user = (allUsers || []).find((u) => u.id === userId);
    if (!user) return userId;
    return `${user.vorname} ${user.nachname}`.trim();
  };

  // Die Zeile verschwindet sofort; entfernt wird erst nach dem Undo-Fenster, auch wenn die Ansicht
  // vorher verlassen wird. Rückgängig blendet sie am alten Platz wieder ein.
  const handleRemoveMember = (userId) => {
    if (!isOwner || userId === group.ownerId || !onRemoveMember) return;
    const groupId = group.id;
    scheduleDelete({
      key: userId,
      message: getMemberName(userId),
      onConfirm: () => {
        Promise.resolve()
          .then(() => onRemoveMember(groupId, userId))
          .catch((err) => console.error('Mitglied entfernen fehlgeschlagen:', err));
      },
      onUndo: () => {},
    });
  };

  const visibleMemberIds = (group.memberIds || []).filter((id) => !pendingMemberIds.has(id));
  const lastMemberRemovalBanner = memberRemovalBanners[memberRemovalBanners.length - 1];

  const handleDelete = () => setShowDeleteConfirm(true);

  const handleDeleteConfirmed = async () => {
    setShowDeleteConfirm(false);
    await onDeleteGroup(group.id);
  };

  const handleEditSave = async (editData) => {
    if (onEditGroupProperties) {
      await onEditGroupProperties(group.id, editData);
    }
    setShowEditDialog(false);
  };

  const handleLeaveGroup = async () => {
    if (!window.confirm(t('wirklichVerlassen', { name: gruppenName }))) return;
    const updatedIds = (group.memberIds || []).filter((id) => id !== currentUser?.id);
    const updatedRoles = { ...(group.memberRoles || {}) };
    delete updatedRoles[currentUser?.id];
    setSaving(true);
    try {
      await onUpdateGroup(group.id, { memberIds: updatedIds, memberRoles: updatedRoles });
      onBack();
    } finally {
      setSaving(false);
    }
  };

  // Users that are not yet members of this group (excluding hidden users)
  const nonMembers = (allUsers || []).filter(
    (u) => !(group.memberIds || []).includes(u.id) && u.id !== currentUser?.id && !u.versteckt
  );

  const toggleAddMemberId = (userId) => {
    setAddMemberIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleAddMembers = async () => {
    setAddMemberError('');
    setAddMemberSuccess('');

    const emailTrimmed = inviteEmail.trim().toLowerCase();
    const hasSelections = addMemberIds.length > 0;
    const hasEmail = emailTrimmed.length > 0;

    if (!hasSelections && !hasEmail) {
      setAddMemberError(t('fehlerMitgliedWaehlen'));
      return;
    }

    if (hasEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      setAddMemberError(t('fehlerEmail'));
      return;
    }

    // Für die Meldung danach: so viele Mitglieder kommen dazu (Einzahl oder Mehrzahl)
    const anzahlNeu = addMemberIds.length;
    setSaving(true);
    try {
      if (hasSelections) {
        const updatedMemberIds = [
          ...(group.memberIds || []),
          ...addMemberIds.filter((id) => !(group.memberIds || []).includes(id)),
        ];
        try {
          await onUpdateGroup(group.id, { memberIds: updatedMemberIds });
        } catch (err) {
          setAddMemberError(t('fehlerHinzufuegen'));
          return;
        }
        setAddMemberIds([]);
      }

      if (!hasEmail) {
        setShowAddMember(false);
        setAddMemberSuccess(t('hinzugefuegt', { anzahl: anzahlNeu }));
        return;
      }

      // Die Einladung speichert die Cloud Function (groupInvitations), nicht das Listendokument:
      // dort konnte jedes Mitglied der Liste die Adresse lesen (Tech-Check S16).
      try {
        await sendGroupInvitation(group.id, emailTrimmed);
        setInviteEmail('');
        setShowAddMember(false);
        setAddMemberSuccess(t('einladungGespeichert', { email: emailTrimmed }));
      } catch (inviteErr) {
        console.error('Error sending invitation:', inviteErr);
        if (invitationStored(inviteErr)) {
          setInviteEmail('');
          setShowAddMember(false);
          setAddMemberSuccess(t('einladungOhneMail', { email: emailTrimmed }));
        } else {
          // Nicht gespeichert: Feld bleibt offen, damit man es erneut versuchen kann.
          if (hasSelections) setAddMemberSuccess(t('hinzugefuegt', { anzahl: anzahlNeu }));
          const { code, message } = getCallableErrorDetails(inviteErr);
          // Deutsche Meldung der Function über ihren Schlüssel (EINLADUNG_MELDUNGEN), sonst, wie sie kommt
          setAddMemberError(['permission-denied', 'resource-exhausted'].includes(code) && message
            ? t('einladungNichtGespeichertGrund', { grund: erkannterText(gruppenTexte, message, EINLADUNG_MELDUNGEN, t) })
            : t('einladungNichtGespeichert'));
        }
      }
    } finally {
      setSaving(false);
    }
  };

  const allePortionen = (counts) => Object.fromEntries(
    groupRecipes.map((recipe) => [recipe.id, counts[recipe.id] ?? (recipe.portionen || DEFAULT_PORTIONS)])
  );

  const handleShoppingListClick = () => {
    // Beim ersten Öffnen zählt die angefangene Liste, danach geht vor, was hier ausgewählt wurde
    const gewaehlt = portionenGezeigtRef.current ? allePortionen(portionCounts) : null;
    holeGemerktePortionen(allePortionen({}), gewaehlt, (gemerkt) => {
      portionenGezeigtRef.current = true;
      if (gemerkt) setPortionCounts(gemerkt);
      setShowPortionSelector(true);
    });
  };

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

  const getGroupShoppingListIngredients = () => {
    const zutaten = [];
    for (const recipe of groupRecipes) {
      const recipePortions = recipe.portionen || DEFAULT_PORTIONS;
      const targetPortions = portionCounts[recipe.id] ?? recipePortions;
      if (targetPortions === 0) continue;
      zutaten.push(...sammleZutaten(recipe, {
        faktor: targetPortions / recipePortions,
        // Verweise auf andere Rezepte löst dieser Weg nicht auf, sie stehen als Text in der Liste
        beiVerweis: (_, zutat) => [zutat],
      }));
    }
    return zeilenJeZutat(zutaten);
  };

  return (
    <div className="group-detail-container">
      <UnterseiteKopf
        onZurueck={onBack}
        zurueckText={tChefkoch('miseEnPlace')}
        aktionen={(
          <div className="group-header-actions">
            {groupRecipes.length > 0 && (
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
            )}
            {!isPublic && !isSystemList && (
              <button
                className="list-settings-trigger-button"
                onClick={() => handleTabChange(activeTab === TAB_SETTINGS ? TAB_RECIPES : TAB_SETTINGS)}
                title={t('einstellungenAnzeigen')}
                aria-label={t('einstellungenOeffnen')}
              >
                {isBase64Image(activeListSettingsIcon) ? (
                  <img src={activeListSettingsIcon} alt={t('einstellungen')} className="list-settings-icon-img" />
                ) : (
                  activeListSettingsIcon
                )}
              </button>
            )}
          </div>
        )}
      >
        <h2>{gruppenName}</h2>
        {isPublic && (
          <span className="group-type-badge public">{t('oeffentlich')}</span>
        )}
      </UnterseiteKopf>

      {activeTab === TAB_RECIPES && (
        <div className="group-toolbar-row">
          {!isPublic && (
            <button
              className={`filter-button ${hasActiveFilters ? 'has-active-filters' : ''} ${filterPressed ? 'pressed' : ''}`}
              onTouchStart={handleFilterTouchStart}
              onTouchEnd={handleFilterTouchEnd}
              onTouchCancel={handleFilterTouchCancel}
              onClick={handleFilterClick}
              onMouseDown={() => setFilterPressed(true)}
              onMouseUp={() => setFilterPressed(false)}
              onMouseLeave={() => setFilterPressed(false)}
              title={tKochbuch('weitereFilter')}
              aria-label={tKochbuch('weitereFilter')}
            >
              {isBase64Image(filterIcon) ? (
                <img src={filterIcon} alt={tKochbuch(hasActiveFilters ? 'filterAktiv' : 'filter')} className="button-icon-image" draggable="false" />
              ) : (
                filterIcon
              )}
            </button>
          )}
          {!isPublic && currentUser?.sortCarousel && (
            <SortCarousel activeSort={activeSort} onSortChange={setActiveSort} />
          )}
          {onAddRecipe && !isSystemList && (isOwner || isMember) && !showPortionSelector && !showShoppingListModal && (
            <button
              className={`add-icon-button ${addPressed ? 'pressed' : ''}`}
              onClick={() => onAddRecipe(group.id)}
              onTouchStart={() => setAddPressed(true)}
              onTouchEnd={() => setAddPressed(false)}
              onTouchCancel={() => setAddPressed(false)}
              onMouseDown={() => setAddPressed(true)}
              onMouseUp={() => setAddPressed(false)}
              onMouseLeave={() => setAddPressed(false)}
              title={addRecipeLabel}
              aria-label={addRecipeLabel}
            >
              {isBase64Image(addRecipeIcon) ? (
                <img src={addRecipeIcon} alt={addRecipeLabel} className="button-icon-image" draggable="false" />
              ) : (
                addRecipeIcon
              )}
            </button>
          )}
        </div>
      )}

      {(isPublic || activeTab === TAB_RECIPES) && (
        <div className="group-detail-section group-recipes-section">
          {isPublic && <h3>{t('rezepteAnzahl', { anzahl: groupRecipes.length })}</h3>}
          {sortedGroupRecipes.length === 0 ? (
            <p className="group-empty-hint">{t('keineRezepte')}</p>
          ) : (
            <div className="recipe-grid group-recipe-grid">
              {sortedGroupRecipes.map((recipe) => (
                <RecipeCard
                  key={recipe.id}
                  recipe={recipe}
                  onClick={() => onSelectRecipe && onSelectRecipe(recipe)}
                  currentUser={currentUser}
                  isFavorite={favoriteIds.includes(recipe.id)}
                  favoriteActiveIcon={getEffectiveIcon(allButtonIcons, 'menuFavoritesButtonActive', isDarkMode)}
                  privateLists={privateLists}
                  onAddToPrivateList={onAddToPrivateList}
                  onRemoveFromPrivateList={onRemoveFromPrivateList}
                  swipeRightIcon={getEffectiveIcon(allButtonIcons, 'recipeCardSwipeRight', isDarkMode)}
                  publicGroupId={publicGroupId}
                  onMoveRecipeToPublic={onMoveRecipeToPublic}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {!isPublic && !isSystemList && activeTab === TAB_SETTINGS && (
        <>
          <div className="group-detail-section group-info-section">
            <h3>{t('listeneinstellungen')}</h3>
            {gruppenBeschreibung && (
              <p className="group-info-description">{gruppenBeschreibung}</p>
            )}
            <dl className="group-info-list">
              <div className="group-info-row">
                <dt>{t('typ')}</dt>
                <dd>{t('privat')}</dd>
              </div>
              {group.listKind && (
                <div className="group-info-row">
                  <dt>{t('artLabel')}</dt>
                  <dd>{listenArtText(group.listKind, t)}</dd>
                </div>
              )}
              {group.targetListId && (
                <div className="group-info-row">
                  <dt>{t('zielListeLabel')}</dt>
                  <dd>{(() => {
                    const ziel = privateLists.find((l) => l.id === group.targetListId);
                    return ziel ? listenName(ziel) : group.targetListId;
                  })()}</dd>
                </div>
              )}
            </dl>
          </div>

          <div className="group-detail-section">
            <div className="group-section-header">
              <h3>{t('mitgliederAnzahl', { anzahl: visibleMemberIds.length })}</h3>
              {isOwner && (
                <button
                  className="group-add-member-icon-btn"
                  onClick={() => { setShowAddMember((v) => !v); setAddMemberError(''); setAddMemberSuccess(''); setAddMemberIds([]); setInviteEmail(''); }}
                  aria-label={t('mitgliedHinzufuegen')}
                  title={t('mitgliedHinzufuegen')}
                >
                  {isBase64Image(addMemberIcon) ? (
                    <img src={addMemberIcon} alt={t('mitgliedHinzufuegen')} className="button-icon-image" draggable="false" />
                  ) : (
                    <span>{addMemberIcon}</span>
                  )}
                </button>
              )}
            </div>
            {addMemberSuccess && (
              <p className="group-add-member-success" role="status">{addMemberSuccess}</p>
            )}
            {showAddMember && (
              <div className="group-add-member-panel">
                {nonMembers.length > 0 && (
                  <div className="group-dialog-field">
                    <label>{t('bestehendeNutzer')}</label>
                    <div className="group-add-member-list">
                      {nonMembers.map((user) => (
                        <label key={user.id} className="group-member-item">
                          <input
                            type="checkbox"
                            checked={addMemberIds.includes(user.id)}
                            onChange={() => toggleAddMemberId(user.id)}
                          />
                          <span className="group-member-name">
                            {user.vorname} {user.nachname}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
                <div className="group-dialog-field">
                  <label htmlFor="invite-email">{t('einladungPerEmail')}</label>
                  <input
                    id="invite-email"
                    type="email"
                    className="group-invite-email-input"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder={t('emailPlatzhalter')}
                  />
                </div>
                {addMemberError && (
                  <p className="group-dialog-error" role="alert">{addMemberError}</p>
                )}
                <div className="group-add-member-actions">
                  <Button
                    variant="secondary"
                    onClick={() => { setShowAddMember(false); setAddMemberError(''); setAddMemberIds([]); setInviteEmail(''); }}
                    disabled={saving}
                  >
                    {tAllgemein('abbrechen')}
                  </Button>
                  <Button
                    variant="primary"
                    onClick={handleAddMembers}
                    disabled={saving}
                  >
                    {saving ? t('speichernLaeuft') : tAllgemein('hinzufuegen')}
                  </Button>
                </div>
              </div>
            )}
            {visibleMemberIds.length === 0 ? (
              <p className="group-empty-hint">{t('keineMitglieder')}</p>
            ) : (
              <ul className="group-member-list">
                {visibleMemberIds.map((userId) => (isOwner && userId !== group.ownerId && onRemoveMember ? (
                  <GroupMemberRemovableRow
                    key={userId}
                    name={getMemberName(userId)}
                    onRemove={() => handleRemoveMember(userId)}
                  />
                ) : (
                  <li key={userId} className="group-member-row">
                    <span className="group-member-name">
                      {getMemberName(userId)}
                      {userId === group.ownerId && (
                        <span className="group-owner-badge">{' '}{t('besitzer')}</span>
                      )}
                    </span>
                    {!isOwner && userId === currentUser?.id && (
                      <button
                        className="group-leave-btn"
                        onClick={handleLeaveGroup}
                        disabled={saving}
                        aria-label={t('listeVerlassen')}
                      >
                        {t('austreten')}
                      </button>
                    )}
                  </li>
                )))}
              </ul>
            )}
          </div>

          {isOwner && (
            <div className="group-recipes-footer">
              <button
                className="group-edit-btn"
                onClick={() => setShowEditDialog(true)}
                disabled={saving}
                aria-label={t('listeBearbeiten')}
              >
                {t('listeBearbeiten')}
              </button>
            </div>
          )}
        </>
      )}

      {isPublic && (
        <div className="group-detail-section">
          <div className="group-section-header">
            <h3>{t('mitgliederAnzahl', { anzahl: (group.memberIds || []).length })}</h3>
          </div>
          {(group.memberIds || []).length === 0 ? (
            <p className="group-empty-hint">{t('keineMitglieder')}</p>
          ) : (
            <ul className="group-member-list">
              {(group.memberIds || []).map((userId) => (
                <li key={userId} className="group-member-row">
                  <span className="group-member-name">
                    {getMemberName(userId)}
                    {userId === group.ownerId && (
                      <span className="group-owner-badge">{' '}{t('besitzer')}</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {isOwner && !isPublic && !isSystemList && activeTab === TAB_SETTINGS && !showPortionSelector && !showShoppingListModal && (
        <>
          <button
            className={`delete-fab-button at-publish-position${deleteFabPressed ? ' pressed' : ''}`}
            onClick={handleDelete}
            onTouchStart={() => setDeleteFabPressed(true)}
            onTouchEnd={() => setDeleteFabPressed(false)}
            onTouchCancel={() => setDeleteFabPressed(false)}
            onMouseDown={() => setDeleteFabPressed(true)}
            onMouseUp={() => setDeleteFabPressed(false)}
            onMouseLeave={() => setDeleteFabPressed(false)}
            title={t('listeLoeschen')}
            aria-label={t('listeLoeschen')}
            type="button"
            disabled={saving}
          >
            {isBase64Image(deleteGroupIcon) ? (
              <img src={deleteGroupIcon} alt={tAllgemein('loeschen')} className="button-icon-image" draggable="false" />
            ) : (
              deleteGroupIcon || <TrashIcon />
            )}
          </button>
          <button
            className={`group-edit-fab-button${editFabPressed ? ' pressed' : ''}`}
            onClick={() => setShowEditDialog(true)}
            onTouchStart={() => setEditFabPressed(true)}
            onTouchEnd={() => setEditFabPressed(false)}
            onTouchCancel={() => setEditFabPressed(false)}
            onMouseDown={() => setEditFabPressed(true)}
            onMouseUp={() => setEditFabPressed(false)}
            onMouseLeave={() => setEditFabPressed(false)}
            title={t('listeBearbeiten')}
            aria-label={t('listeBearbeiten')}
            type="button"
          >
            {isBase64Image(editGroupIcon) ? (
              <img src={editGroupIcon} alt={tAllgemein('bearbeiten')} className="button-icon-image" draggable="false" />
            ) : (
              editGroupIcon
            )}
          </button>
        </>
      )}
      {showDeleteConfirm && (
        <ConfirmDialog
          title={t('listeLoeschen')}
          message={t('wirklichLoeschen', { name: gruppenName })}
          onConfirm={handleDeleteConfirmed}
          onCancel={() => setShowDeleteConfirm(false)}
        />
      )}
      {showEditDialog && (
        <GroupEditDialog
          group={group}
          privateLists={privateLists}
          onSave={handleEditSave}
          onCancel={() => setShowEditDialog(false)}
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
              {groupRecipes.map((recipe) => {
                const current = portionCounts[recipe.id] ?? (recipe.portionen || DEFAULT_PORTIONS);
                return (
                  <div key={recipe.id} className="portion-selector-item">
                    <span className="portion-selector-recipe-name">{zeigeTitel(recipe)}</span>
                    <div className="portion-selector-controls">
                      <button
                        className={`portion-selector-btn${portionMinusLongPressActiveId === recipe.id ? ' longpress-active' : ''}`}
                        onClick={() => {
                          if (portionMinusLongPressTriggeredRef.current) {
                            portionMinusLongPressTriggeredRef.current = false;
                            return;
                          }
                          setPortionCounts((prev) => ({
                            ...prev,
                            [recipe.id]: Math.max(0, current - 1)
                          }));
                        }}
                        onMouseDown={() => handlePortionMinusPressStart(recipe.id, () => setPortionCounts((prev) => ({ ...prev, [recipe.id]: 0 })))}
                        onMouseUp={handlePortionMinusPressEnd}
                        onMouseLeave={handlePortionMinusPressEnd}
                        onTouchStart={() => handlePortionMinusPressStart(recipe.id, () => setPortionCounts((prev) => ({ ...prev, [recipe.id]: 0 })))}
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
                        onClick={() => setPortionCounts((prev) => ({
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
            </div>
            <div className="portion-selector-footer">
              <button
                className="portion-selector-generate-btn"
                onClick={() => {
                  setShowPortionSelector(false);
                  setShowShoppingListModal(true);
                }}
              >
                {tAnsicht('einkaufslisteErstellen')}
              </button>
            </div>
          </div>
        </div>
      )}
      {showShoppingListModal && (
        <ShoppingListModal
          items={getGroupShoppingListIngredients()}
          title={gruppenName}
          onClose={() => setShowShoppingListModal(false)}
          person={einkaufPerson}
          listeId={einkaufListeId}
          portionen={{ vorgabe: allePortionen({}), gewaehlt: allePortionen(portionCounts) }}
          hideBringButton={true}
        />
      )}
      <UndoSnackbar
        itemName={lastMemberRemovalBanner?.message}
        onUndo={() => lastMemberRemovalBanner && undoDelete(lastMemberRemovalBanner.id)}
      />
    </div>
  );
}

export default GroupDetail;
