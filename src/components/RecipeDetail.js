import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { defaultIcon, defaultButtonIcon } from '../utils/defaultButtonIcons';
import StarIcon from './icons/StarIcon';
import TrashIcon from './icons/TrashIcon';
import { useLongPress } from '../utils/useLongPress';
import { useAcceleratingLongPress, stepToNextMultiple } from '../hooks/useAcceleratingLongPress';
import './DeleteFabButton.css';
import './PortionSelector.css';
import './RecipeDetail.css';
import { speichereZutatenIdsFremd } from '../utils/zutatenIdsZuordnen';
import { canAssignIngredientIDs, canDirectlyEditRecipe, canCreateNewVersion, canDeleteRecipe, canDeleteRecipes, canViewRecipeIndex, isCurrentUserAdmin } from '../utils/userManagement';
import { recipeHasContent } from '../utils/recipeContent';
import { isSignatureStep } from '../utils/signatureStep';
import ConfirmDialog from './ConfirmDialog';
import { isRecipeVersion, getVersionNumber, getRecipeVersions, getParentRecipe, sortRecipeVersions } from '../utils/recipeVersioning';
import { getUserFavorites } from '../utils/userFavorites';
import useCookingModeTabPosition from '../hooks/useCookingModeTabPosition';
import usePrefersReducedMotion from '../hooks/usePrefersReducedMotion';
import { isBase64Image } from '../utils/imageUtils';
import { decodeRecipeLink } from '../utils/recipeLinks';
import { updateRecipe, enableRecipeSharing, disableRecipeSharing, resetRecipeThumbnail } from '../utils/recipeFirestore';
import { scaleIngredient as scaleIngredientUtil, formatIngredientAsFraction } from '../utils/ingredientUtils';
import { sammleZutaten, rechneZeilen } from '../utils/einkaufsliste';
import { verlinktSchluessel } from '../utils/einkaufPortionen';
import { faktorAusVerweis, verweisMengen } from '../utils/einkaufVerweise';
import { buildIngredientMatchLearningPlan, buildPendingNutritionReferenceDraft, classifyIngredientWords } from '../utils/ingredientIdMatching';
import { normalizeNutritionEmptyIcon } from '../utils/nutritionIconUtils';
import {
  NUTRITION_REFERENCE_NEW_STATUS,
  getNormalizedNutritionReferenceSynonyms,
  normalizeNutritionReferenceId,
} from '../utils/nutritionReferenceUtils';
import { berechneNaehrwerte, referenzZeilenMitEntwuerfen } from '../utils/nutritionCalculation';
import { db, functions } from '../firebase';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import NutritionModal from './NutritionModal';
import IngredientIDSelect from './IngredientIDSelect';
import Button from './Button';
import ShoppingListModal from './ShoppingListModal';
import RatingModal from './RatingModal';
import { getRecipeImages } from '../utils/print/printRecipe';
import { DEFAULT_PRINT_FORMATS, selectPrintFormat } from '../utils/print/printFormats';
import { getPrintFormats } from '../utils/printFormatsFirestore';
import { printRecipe } from './print/printRunner';
import { DEFAULT_BUTTON_ICONS, getEffectiveIcon, getEffectiveCuisineIcon, getDarkModePreference, getAlarmSoundPreference, getCustomLists, getButtonIcons, getTimelineBubbleIcon, getTimelineCookEventBubbleIcon, getTimelineCookEventDefaultImage, addMissingConversionEntries } from '../utils/customLists';
import { ladeKategorieBilder, rezeptBilderGeordnet, rezeptHauptbildUrl } from '../utils/rezeptBilder';
import useKategorieBilder from '../hooks/useKategorieBilder';
import { useCookingSession } from '../contexts/CookingSessionContext';
import CookingAlarmModal from './CookingAlarmModal';
import CookingModeTitleBar, { CookingTimerChips } from './CookingModeTitleBar';
import { stepTimerChips } from '../utils/cookingSessionStatus';
import CookingAddRecipeSheet from './CookingAddRecipeSheet';
import CookingSessionDock from './CookingSessionDock';
import CookingSessionRail from './CookingSessionRail';
import CookingSessionCarousel from './CookingSessionCarousel';
import useTabletOrientation, { useHasCookingMode } from '../hooks/useTabletOrientation';
import useStepCardFit from '../hooks/useStepCardFit';
import StepCardScroll from './StepCardScroll';
import useLandscapeCameraSide from '../hooks/useLandscapeCameraSide';
import useViewportFitCover from '../hooks/useViewportFitCover';
import { getMenuRecipeIds } from '../utils/menuSections';
import RecipeRating from './RecipeRating';
import CookDateModal from './CookDateModal';
import FollowButton from './FollowButton';
import FollowName from './FollowName';
import WeinDazu from './WeinDazu';
import AblaufPruefen from './AblaufPruefen';
import { weinIconsAus } from '../utils/weinbegleitung/anzeige';
import { getAllCookDates } from '../utils/recipeCookDates';
import { subscribeToSeasonMatrix } from '../utils/seasonMatrix';
import { calculateRecipeSortIndexBreakdown } from '../utils/recipeSortIndex';
import { evaluateLowCarbTag } from '../utils/lowCarb';
import { istGegliedert, schrittNummern, schrittZeichen } from '../utils/schrittNummern';
import { useNutritionReference } from '../contexts/NutritionReferenceContext';
import { useListenwerte, useRezeptTitel, useSprache, useTexte } from '../contexts/SpracheContext';
import rezeptansichtTexte from '../i18n/texte/rezeptansicht';
import kochmodusTexte from '../i18n/texte/kochmodus';
import naehrwerteTexte from '../i18n/texte/naehrwerte';
import allgemeinTexte from '../i18n/texte/allgemein';
import { formatiereDatum } from '../i18n/format';
import useRezeptInhalt from '../hooks/useRezeptInhalt';
import useModalScrollLock from '../hooks/useModalScrollLock';
import useFadeOutClose from '../hooks/useFadeOutClose';
import useGemerktePortionen from '../hooks/useGemerktePortionen';
import Scrollbalken from './Scrollbalken';
import {
  INGREDIENT_MATCH_CREATE_NEW_OPTION,
  INGREDIENT_MATCH_IGNORE_OPTION,
  useIngredientIDMatching,
} from '../hooks/useIngredientIDMatching';


// Mobile breakpoint constant
const MOBILE_BREAKPOINT = 480;
const TABLET_BREAKPOINT = 768;

const mergeUniqueNormalizedValues = (existingValues = [], valuesToAdd = []) => {
  const merged = [];
  const seen = new Set();

  [...existingValues, ...valuesToAdd].forEach((value) => {
    const trimmed = String(value || '').trim();
    if (!trimmed) return;
    const normalized = normalizeNutritionReferenceId(trimmed);
    if (!normalized || seen.has(normalized)) return;
    seen.add(normalized);
    merged.push(trimmed);
  });

  return merged;
};

// Regex to detect German time expressions: "10 Minuten", "2 Stunden", "45 Sek"
const TIME_REGEX_SOURCE = String.raw`(\d+(?:[.,]\d+)?)\s*(Stunden?|h\b|Minuten?|Min\.?|Sekunden?|Sek\.?)`;

// Dauer eines Schritt-Timers in der geltenden Sprache (Mehrsprachigkeit PR 6a; erkannt wird sie im
// deutschen Original): lang für Beschriftung und Alarm, kurz für den Knopf der Schrittkarte
// (Feinschliff Tablet, Punkt 4), z. B. „90 Minuten“ → „90 Min.“, „1,5 Stunden“ → „1,5 Std.“
function timerDauer(value, unit, t) {
  const anzahl = parseFloat(String(value).replace(',', '.'));
  const u = unit.toLowerCase();
  let art = 'Sekunden';
  if (u === 'h' || u.startsWith('stund')) art = 'Stunden';
  else if (u.startsWith('min')) art = 'Minuten';
  return { lang: t(`dauer${art}`, { anzahl }), kurz: t(`dauer${art}Kurz`, { anzahl }) };
}

// Oberes Padding des Sticky-Titels (0.4rem), muss zu .recipe-sticky-title passen
const STICKY_TITLE_TOP_PADDING_PX = 6.4;

/** Beim Öffnen die Portionen aus dem Menü, sonst die des Rezepts */
const multiplierFromMenu = (recipe, menuPortionCount) => (menuPortionCount != null && recipe.portionen ? menuPortionCount / recipe.portionen : 1);

function ZurueckKnopf({ text, onClick }) {
  return (
    <button type="button" className="cooking-mode-zurueck" onClick={onClick}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
      <span className="cooking-mode-zurueck-text">{text}</span>
    </button>
  );
}

/**
 * Rezeptansicht und Kochmodus. Aus dem Ablauf eines Menüs geöffnet (useAblaufWeg.js, App.js), zeigt sie gleich den Kochmodus:
 * `startSchritt` ist die Stelle darin (ab 0), `onGestartet` meldet, dass sie offen ist und `startSchritt` nicht mehr gilt; mit
 * `ausAblauf` steht im Kochmodus „Zurück zum Ablauf“, in einem Rezept, das eine verlinkte Zutat geöffnet hat, „Zurück zu …“.
 */
function RecipeDetail({ recipe: initialRecipe, onBack, onEdit, onDelete, onPublish, onToggleFavorite, onCreateVersion, currentUser, allRecipes = [], allUsers = [], onHeaderVisibilityChange, onAddToMyRecipes, isAddToMyRecipesLoading, isAddToMyRecipesSuccess, isSharedView, publicGroupId, menuPortionCount, onPortionCountChange, menu = null, ausAblauf = false, startSchritt = null, onGestartet, onVersionDescribeContinue, versionDescribeHasText = false }) {
  const [servingMultiplier, setServingMultiplier] = useState(() => multiplierFromMenu(initialRecipe, menuPortionCount));
  // Hat jemand hier selbst Portionen eingestellt? Dann gehen sie der angefangenen Einkaufsliste vor
  const portionenGewaehltRef = useRef(false);
  // Und dem Menü, solange es sie noch nicht kennt; wer sie dort nicht speichern darf, behält sie, bis das Rezept zu ist
  const eigenePortionenRef = useRef(null);
  const [selectedRecipe, setSelectedRecipe] = useState(initialRecipe);
  // Kategoriebilder für ein Rezept ohne eigenes Bild (rezeptBilder.js)
  const kategorieBilder = useKategorieBilder(selectedRecipe);
  // Titel in der geltenden Sprache (Mehrsprachigkeit PR 3); bearbeitet wird immer recipe.title
  const zeigeTitel = useRezeptTitel();
  const tAnsicht = useTexte(rezeptansichtTexte);
  // Kochmodus und allgemeine Texte (Mehrsprachigkeit PR 6a)
  const tKoch = useTexte(kochmodusTexte);
  // ingredientID-Abgleich vor dem Berechnen der Nährwerte (Mehrsprachigkeit PR 6b)
  const tNaehr = useTexte(naehrwerteTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const { sprache } = useSprache();
  // Listenwerte (Kulinarik, Portionseinheit) in der geltenden Sprache (Mehrsprachigkeit PR 5)
  const listen = useListenwerte();
  // „Original anzeigen“ (Mehrsprachigkeit PR 4): Titel und Inhalt wieder im Original
  const [zeigeOriginal, setZeigeOriginal] = useState(false);
  const { rows: nutritionReferenceRows, loading: nutritionReferenceLoading, reload: reloadNutritionReferences } = useNutritionReference();
  const [favoriteIds, setFavoriteIds] = useState([]);
  const [lastOwnCookDateMs, setLastOwnCookDateMs] = useState(undefined);
  const [seasonMatrixEntries, setSeasonMatrixEntries] = useState([]);
  const [cookingMode, setCookingMode] = useState(startSchritt !== null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= MOBILE_BREAKPOINT);
  const [isTablet, setIsTablet] = useState(
    window.innerWidth > MOBILE_BREAKPOINT && window.innerWidth <= TABLET_BREAKPOINT
  );
  const [isMobileLandscape, setIsMobileLandscape] = useState(
    window.innerHeight <= MOBILE_BREAKPOINT && window.innerWidth > MOBILE_BREAKPOINT
  );
  // Rezepte, von denen eine verlinkte Zutat weitergeführt hat, je mit dem Stand, zu dem „Schließen“ zurückkehrt:
  // { recipe, servingMultiplier, stepIndex, cookingMode }
  const [recipeNavigationStack, setRecipeNavigationStack] = useState([]);
  const [currentStepIndex, setCurrentStepIndex] = useState(startSchritt ?? 0);
  const reducedMotion = usePrefersReducedMotion();
  const [shareUrlCopied, setShareUrlCopied] = useState(false);
  const [shareLoading, setShareLoading] = useState(false);
  const [publishLoading, setPublishLoading] = useState(false);
  const wakeLockRef = useRef(null);
  const contentRef = useRef(null);
  const titleRef = useRef(null);
  const [showStickyTitle, setShowStickyTitle] = useState(false);
  const [stickyTitleTop, setStickyTitleTop] = useState(0);
  const stepsContainerRef = useRef(null);
  const cookingIngredientsRef = useRef(null);
  // Tracks whether cooking mode was auto-activated by a landscape rotation
  const landscapeAutoActivatedRef = useRef(false);
  // Carousel refs
  const carouselImagesRef = useRef([]);
  const carouselTrackRef = useRef(null);
  const carouselScrollTimeoutRef = useRef(null);
  const carouselLengthRef = useRef(0);

  // Get portion units from custom lists
  const [portionUnits, setPortionUnits] = useState([]);
  const [cuisineIcons, setCuisineIcons] = useState({});
  const [allButtonIcons, setAllButtonIcons] = useState({ ...DEFAULT_BUTTON_ICONS });
  const [isDarkMode, setIsDarkMode] = useState(getDarkModePreference);
  const { top: cookingTabTop, tabRef: cookingTabRef, handleProps: cookingTabHandleProps } = useCookingModeTabPosition(currentUser?.id);
  const [cookingModeIcon, setCookingModeIcon] = useState(defaultIcon('steam'));
  const [cookingModeExitIcon, setCookingModeExitIcon] = useState('');
  const [cookingModeDefaultImgIcon, setCookingModeDefaultImgIcon] = useState(defaultIcon('steam'));
  // Light-mode variant of the default-category-image icon, forced regardless of the
  // app's current dark mode setting - bright recipe images always show this one.
  const [cookingModeDefaultImgLightIcon, setCookingModeDefaultImgLightIcon] = useState(defaultIcon('steam'));
  const [closeButtonIcon, setCloseButtonIcon] = useState('×');
  // Icon used for the close button over bright recipe images: always the
  // light-mode default-image close icon (like the cooking mode button),
  // regardless of app dark/light mode.
  const [closeButtonBrightImgIcon, setCloseButtonBrightImgIcon] = useState('×');
  const [closeButtonDefaultImgIcon, setCloseButtonDefaultImgIcon] = useState('×');
  // Whether to use alt icons due to bright image corners
  const [useCookingModeAlt, setUseCookingModeAlt] = useState(false);
  const [useCloseButtonAlt, setUseCloseButtonAlt] = useState(false);
  // Whether the current carousel image is a default category image
  const [isDefaultCategoryImage, setIsDefaultCategoryImage] = useState(false);
  // Kategoriebild-URLs aus dem Zwischenspeicher (rezeptBilder.js): Gelingt das Laden erst bei
  // einem späteren Versuch, erkennt die Ansicht gespeicherte Kategoriebilder dann auch (PR 2b)
  const categoryImageSet = useMemo(
    () => new Set(kategorieBilder.map((ci) => ci.image).filter(Boolean)),
    [kategorieBilder]
  );
  // Track whether category images have been loaded to avoid flashing wrong icons
  const [categoryImageSetLoaded, setCategoryImageSetLoaded] = useState(false);
  // Track whether button icons have been loaded to avoid flashing text defaults
  const [buttonIconsLoaded, setButtonIconsLoaded] = useState(false);
  // Image carousel state
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [copyLinkIcon, setCopyLinkIcon] = useState(() => defaultButtonIcon('copyLink', getDarkModePreference()));
  const [nutritionEmptyIcon, setNutritionEmptyIcon] = useState(normalizeNutritionEmptyIcon());
  const [nutritionFilledIcon, setNutritionFilledIcon] = useState(() => defaultButtonIcon('nutritionFilled', getDarkModePreference()));
  const [nutritionRecalcIcon, setNutritionRecalcIcon] = useState(() => defaultButtonIcon('nutritionRecalc', getDarkModePreference()));
  const [nutritionManualSaveIcon, setNutritionManualSaveIcon] = useState(defaultIcon('save'));
  const [showNutritionModal, setShowNutritionModal] = useState(false);
  // Startet die Berechnung im offenen Nährwert-Dialog neu (nach der ingredientID-Zuordnung aus dem Dialog)
  const [retryAutoCalculateToken, setRetryAutoCalculateToken] = useState(0);
  const [showShoppingListModal, setShowShoppingListModal] = useState(false);
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [showIndexDialog, setShowIndexDialog] = useState(false);
  const [showPortionSelector, setShowPortionSelector] = useState(false);
  // Wie die Einkaufsliste: Seite dahinter gesperrt, Overlay blendet ein und aus
  useModalScrollLock(showPortionSelector);
  const [portionSelectorClosing, closePortionSelector] = useFadeOutClose(() => setShowPortionSelector(false));
  const [linkedPortionCounts, setLinkedPortionCounts] = useState({});
  // Die Einkaufsliste hat die Portionen der angefangenen Liste übernommen, die Anzeige im Rezept ist mitgesprungen
  const [portionenWieZuletzt, setPortionenWieZuletzt] = useState(false);
  const [shoppingListIcon, setShoppingListIcon] = useState(() => defaultButtonIcon('shoppingList', getDarkModePreference()));
  const [bringButtonIcon, setBringButtonIcon] = useState(() => defaultButtonIcon('bringButton', getDarkModePreference()));
  const [timerStartIcon, setTimerStartIcon] = useState(defaultIcon('play'));
  const [timerStopIcon, setTimerStopIcon] = useState(() => defaultButtonIcon('timerStop', getDarkModePreference()));
  const [cookDateIcon, setCookDateIcon] = useState(() => defaultButtonIcon('cookDate', getDarkModePreference()));
  const [followButtonIcon, setFollowButtonIcon] = useState(defaultIcon('follow'));
  const [printRecipeIcon, setPrintRecipeIcon] = useState(() => defaultButtonIcon('printRecipe', getDarkModePreference()));
  const [editRecipeIcon, setEditRecipeIcon] = useState(() => defaultButtonIcon('editRecipe', getDarkModePreference()));
  const [editFabPressed, setEditFabPressed] = useState(false);
  const [newVersionIcon, setNewVersionIcon] = useState(() => defaultButtonIcon('newVersion', getDarkModePreference()));
  const [newVersionDescribingIcon, setNewVersionDescribingIcon] = useState(defaultIcon('pencil'));
  const [newVersionWithTextIcon, setNewVersionWithTextIcon] = useState(defaultIcon('check'));
  const [favoritesButtonIcon, setFavoritesButtonIcon] = useState(() => defaultButtonIcon('menuFavoritesButton', getDarkModePreference()));
  const [favoritesButtonActiveIcon, setFavoritesButtonActiveIcon] = useState('');
  const [privateButtonIcon, setPrivateButtonIcon] = useState(() => defaultButtonIcon('privateButton', getDarkModePreference()));
  // Drei Zustände des Versions-FAB: Start → Beschreibung offen (noch ohne Text) → Text erfasst.
  const versionFabState = !onVersionDescribeContinue ? 'start' : versionDescribeHasText ? 'text' : 'describing';
  const versionFabIcons = [
    { state: 'start', icon: newVersionIcon },
    { state: 'describing', icon: newVersionDescribingIcon },
    { state: 'text', icon: newVersionWithTextIcon },
  ];
  const [newVersionFabPressed, setNewVersionFabPressed] = useState(false);
  const [deleteRecipeIcon, setDeleteRecipeIcon] = useState('');
  const [deleteFabPressed, setDeleteFabPressed] = useState(false);
  const [resetThumbnailIcon, setResetThumbnailIcon] = useState(defaultIcon('camera'));
  const [sourceUrlIcon, setSourceUrlIcon] = useState(defaultIcon('link'));
  const [resetThumbnailFabPressed, setResetThumbnailFabPressed] = useState(false);
  const [resetThumbnailLoading, setResetThumbnailLoading] = useState(false);
  const [conversionTable, setConversionTable] = useState([]);
  const [showCookDateModal, setShowCookDateModal] = useState(false);
  const [cookDateModalPrefillToday, setCookDateModalPrefillToday] = useState(false);
  const [timelineBubbleIcon, setTimelineBubbleIcon] = useState(null);
  const [timelineCookEventBubbleIcon, setTimelineCookEventBubbleIcon] = useState(null);
  const [timelineCookEventDefaultImage, setTimelineCookEventDefaultImage] = useState(null);
  const [printFormats, setPrintFormats] = useState(DEFAULT_PRINT_FORMATS);
  const missingSavedRef = useRef(false);
  const editLongPressTimerRef = useRef(null);
  const editLongPressTriggeredRef = useRef(false);
  const {
    activeId: portionMinusLongPressActiveId,
    triggeredRef: portionMinusLongPressTriggeredRef,
    start: handlePortionMinusPressStart,
    end: handlePortionMinusPressEnd,
  } = useLongPress();
  // Schritt-Timer und Alarm liegen in der Kochsitzung, damit sie das Verlassen des Rezepts überleben
  const cookingSession = useCookingSession();
  const timerRecipeId = selectedRecipe?.id || 'rezept';
  const activeTimers = cookingSession.getTimers(timerRecipeId);
  // Mehrere Rezepte parallel kochen (Rollen-Flag parallelKochen): nur mit einer Sitzung, die Rezepte öffnen kann
  const parallelCookingEnabled = Boolean(currentUser?.parallelKochen) && !isSharedView && cookingSession.canOpenRecipes;
  // Läuft ein anderes Rezept der Sitzung im Hintergrund? Dann die Leiste (Hochformat; auf dem Tablet das Karussell)
  const hasParkedRecipes = parallelCookingEnabled
    && cookingSession.sessionRecipes.some((entry) => entry.recipe.id !== selectedRecipe?.id);
  // Tablet (iPad), für alle (Tech-Check M12): Kochmodus über den ganzen Bildschirm, Einstieg über das Rezeptbild;
  // ohne das gäbe es dort keinen Kochmodus (Desktop-Ansicht ab 769 px Breite). Ohne Flag immer volle Breite.
  // Mit dem Flag links das Karussell mit den weiteren Rezepten, rechts der Kochmodus wie im Hochformat auf dem iPhone.
  // Erst ab dem zweiten Rezept, quer wie hochkant (Feinschliff Tablet, Punkt 7; quer bis dahin schon ab dem ersten):
  // Eine leere Spalte kostete quer 31 bis 43 % der Breite, und mit dem Flag ist ein Rezept allein der Normalfall.
  // Bis zum zweiten läuft der Kochmodus über die volle Breite; das Layout wechselt nur, wenn man selbst ein Rezept
  // dazunimmt oder das letzte herausnimmt (dann nach den 6 s für „Rückgängig“).
  const hasCookingMode = useHasCookingMode();
  const tabletOrientation = useTabletOrientation();
  const tabletCookingLayout = tabletOrientation !== null && !isMobileLandscape;
  const showCookingCarousel = parallelCookingEnabled && tabletCookingLayout && hasParkedRecipes;
  const showTabletFullWidth = tabletCookingLayout && !showCookingCarousel;
  // Mit Flag steht auf dem Tablet „Schritt x von y“ in der Titelzeile (Feinschliff Tablet, Punkt 2); der Zähler
  // unten in der Schrittkarte entfällt dort, nur „Heute gekocht“ bleibt (Punkt 6)
  const stepInTitlebar = parallelCookingEnabled && tabletCookingLayout;
  // Handy quer: die Rezept-Schiene steht gegenüber der Kamera (Dynamic Island, Notch); ist die Drehrichtung
  // unbekannt, bleibt sie links. Ohne Abstand zum Displayrand: Beim Drehen ins Querformat reicht die Seite
  // bis an den Rand (viewport-fit=cover, nur beim Drehen umgeschaltet, siehe useViewportFitCover).
  const cameraSide = useLandscapeCameraSide();
  const cookingRailRight = cameraSide === 'left';
  const isPhoneScreen = Math.min(window.screen?.width || 0, window.screen?.height || 0) <= MOBILE_BREAKPOINT;
  useViewportFitCover(parallelCookingEnabled && isPhoneScreen);
  const [showAddRecipeSheet, setShowAddRecipeSheet] = useState(false);
  // Einrichtbares Icon des Knopfs „Rezept dazunehmen“ (Button-Icon cookingAddRecipe), abgeleitet statt eigener State
  const cookingAddRecipeIcon = getEffectiveIcon(allButtonIcons, 'cookingAddRecipe', isDarkMode) || defaultIcon('potPlus', isDarkMode);
  // Icons der Weinbegleitung (weinRot, weinWeiss, weinSuess, weinKeinStil), leer = eingebautes Glas
  const weinIcons = useMemo(
    () => weinIconsAus((schluessel) => getEffectiveIcon(allButtonIcons, schluessel, isDarkMode)),
    [allButtonIcons, isDarkMode]
  );
  const ingredientMatchFromModalRef = useRef(false);
  const [alarmSoundKey] = useState(() => getAlarmSoundPreference());
  const [openIngredientInfoIndex, setOpenIngredientInfoIndex] = useState(null);

  useEffect(() => {
    const loadSettings = async () => {
      const [lists, icons] = await Promise.all([
        getCustomLists(),
        getButtonIcons(),
        // Skip category image load in shared view – anonymous users lack Firestore access;
        // their category images come with the recipes (rezeptBilder.js)
        isSharedView ? Promise.resolve([]) : ladeKategorieBilder().catch((err) => { console.error('Error loading category images:', err); return []; }),
      ]);
      // Pre-compute individual icon states using the current dark mode preference so
      // that all icon state updates land in the same React batch as setButtonIconsLoaded(true).
      // Without this, buttons become visible (buttonIconsLoaded=true) one render cycle before
      // the dependent useEffect updates the individual icon states, causing a brief flash of
      // the initial text/emoji placeholders.
      const currentDarkMode = getDarkModePreference();
      const eff = (key) => getEffectiveIcon(icons, key, currentDarkMode);
      const effLight = (key) => getEffectiveIcon(icons, key, false);
      setCookingModeIcon(eff('cookingMode') || defaultIcon('steam'));
      setCookingModeExitIcon(eff('cookingModeExit') || '');
      setCookingModeDefaultImgIcon(eff('cookingModeDefaultImg') || eff('cookingMode') || defaultIcon('steam'));
      setCookingModeDefaultImgLightIcon(effLight('cookingModeDefaultImg') || effLight('cookingMode') || defaultIcon('steam'));
      setCloseButtonIcon(eff('closeButton') || '×');
      setCloseButtonBrightImgIcon(effLight('closeButtonDefaultImg') || effLight('closeButton') || '×');
      setCloseButtonDefaultImgIcon(eff('closeButtonDefaultImg') || eff('closeButton') || '×');
      setCopyLinkIcon(eff('copyLink') || defaultButtonIcon('copyLink', currentDarkMode));
      setNutritionEmptyIcon(normalizeNutritionEmptyIcon(eff('nutritionEmpty')));
      setNutritionFilledIcon(eff('nutritionFilled') || defaultButtonIcon('nutritionFilled', currentDarkMode));
      setNutritionRecalcIcon(eff('nutritionRecalc') || defaultButtonIcon('nutritionRecalc', currentDarkMode));
      setNutritionManualSaveIcon(eff('saveRecipe') || defaultIcon('save'));
      setShoppingListIcon(eff('shoppingList') || defaultButtonIcon('shoppingList', currentDarkMode));
      setBringButtonIcon(eff('bringButton') || defaultButtonIcon('bringButton', currentDarkMode));
      setTimerStartIcon(eff('timerStart') || defaultIcon('play'));
      setTimerStopIcon(eff('timerStop') || defaultButtonIcon('timerStop', currentDarkMode));
      setCookDateIcon(eff('cookDate') || defaultButtonIcon('cookDate', currentDarkMode));
      setFollowButtonIcon(eff('followButton') || defaultIcon('follow'));
      setPrintRecipeIcon(eff('printRecipe') || defaultButtonIcon('printRecipe', currentDarkMode));
      setEditRecipeIcon(eff('editRecipe') || defaultButtonIcon('editRecipe', currentDarkMode));
      setNewVersionIcon(eff('newVersion') || defaultButtonIcon('newVersion', currentDarkMode));
      setNewVersionDescribingIcon(eff('newVersionDescribing') || defaultIcon('pencil'));
      setNewVersionWithTextIcon(eff('newVersionWithText') || defaultIcon('check'));
      setFavoritesButtonIcon(eff('menuFavoritesButton') || defaultButtonIcon('menuFavoritesButton', currentDarkMode));
      setFavoritesButtonActiveIcon(eff('menuFavoritesButtonActive'));
      setPrivateButtonIcon(eff('privateButton') || defaultButtonIcon('privateButton', currentDarkMode));
      setDeleteRecipeIcon(eff('deleteRecipe'));
      setResetThumbnailIcon(eff('resetThumbnail') || defaultIcon('camera'));
      setSourceUrlIcon(eff('recipeSourceLink') || defaultIcon('link'));
      setAllButtonIcons(icons);
      setPortionUnits(lists.portionUnits || []);
      setCuisineIcons(lists.cuisineIcons || {});
      setButtonIconsLoaded(true);
      setConversionTable(lists.conversionTable || []);
      setCategoryImageSetLoaded(true);
      const [bubbleIcon, cookEventBubbleIcon, cookEventDefaultImg, formats] = await Promise.all([
        getTimelineBubbleIcon(),
        getTimelineCookEventBubbleIcon(),
        getTimelineCookEventDefaultImage(),
        getPrintFormats(),
      ]);
      setTimelineBubbleIcon(bubbleIcon);
      setTimelineCookEventBubbleIcon(cookEventBubbleIcon);
      setTimelineCookEventDefaultImage(cookEventDefaultImg);
      setPrintFormats(formats && formats.length > 0 ? formats : DEFAULT_PRINT_FORMATS);
    };
    loadSettings().catch(() => setButtonIconsLoaded(true));
  }, []);

  // Re-compute individual icon states when icons or dark mode changes
  useEffect(() => {
    const eff = (key) => getEffectiveIcon(allButtonIcons, key, isDarkMode);
    const effLight = (key) => getEffectiveIcon(allButtonIcons, key, false);
    setCookingModeIcon(eff('cookingMode') || defaultIcon('steam'));
    setCookingModeExitIcon(eff('cookingModeExit') || '');
    setCookingModeDefaultImgIcon(eff('cookingModeDefaultImg') || eff('cookingMode') || defaultIcon('steam'));
    setCookingModeDefaultImgLightIcon(effLight('cookingModeDefaultImg') || effLight('cookingMode') || defaultIcon('steam'));
    setCloseButtonIcon(eff('closeButton') || '×');
    setCloseButtonBrightImgIcon(effLight('closeButtonDefaultImg') || effLight('closeButton') || '×');
    setCloseButtonDefaultImgIcon(eff('closeButtonDefaultImg') || eff('closeButton') || '×');
    setCopyLinkIcon(eff('copyLink') || defaultButtonIcon('copyLink', isDarkMode));
    setNutritionEmptyIcon(normalizeNutritionEmptyIcon(eff('nutritionEmpty')));
    setNutritionFilledIcon(eff('nutritionFilled') || defaultButtonIcon('nutritionFilled', isDarkMode));
    setNutritionRecalcIcon(eff('nutritionRecalc') || defaultButtonIcon('nutritionRecalc', isDarkMode));
    setNutritionManualSaveIcon(eff('saveRecipe') || defaultIcon('save'));
    setShoppingListIcon(eff('shoppingList') || defaultButtonIcon('shoppingList', isDarkMode));
    setBringButtonIcon(eff('bringButton') || defaultButtonIcon('bringButton', isDarkMode));
    setTimerStartIcon(eff('timerStart') || defaultIcon('play'));
    setTimerStopIcon(eff('timerStop') || defaultButtonIcon('timerStop', isDarkMode));
    setCookDateIcon(eff('cookDate') || defaultButtonIcon('cookDate', isDarkMode));
    setFollowButtonIcon(eff('followButton') || defaultIcon('follow'));
    setPrintRecipeIcon(eff('printRecipe') || defaultButtonIcon('printRecipe', isDarkMode));
    setEditRecipeIcon(eff('editRecipe') || defaultButtonIcon('editRecipe', isDarkMode));
    setNewVersionIcon(eff('newVersion') || defaultButtonIcon('newVersion', isDarkMode));
      setNewVersionDescribingIcon(eff('newVersionDescribing') || defaultIcon('pencil'));
      setNewVersionWithTextIcon(eff('newVersionWithText') || defaultIcon('check'));
    setFavoritesButtonIcon(eff('menuFavoritesButton') || defaultButtonIcon('menuFavoritesButton', isDarkMode));
    setFavoritesButtonActiveIcon(eff('menuFavoritesButtonActive'));
    setPrivateButtonIcon(eff('privateButton') || defaultButtonIcon('privateButton', isDarkMode));
    setDeleteRecipeIcon(eff('deleteRecipe'));
    setResetThumbnailIcon(eff('resetThumbnail') || defaultIcon('camera'));
    setSourceUrlIcon(eff('recipeSourceLink') || defaultIcon('link'));
  }, [allButtonIcons, isDarkMode]);

  // Listen for dark mode changes
  useEffect(() => {
    const handler = (e) => setIsDarkMode(e.detail.isDark);
    window.addEventListener('darkModeChange', handler);
    return () => window.removeEventListener('darkModeChange', handler);
  }, []);

  useEffect(() => {
    return () => {
      if (editLongPressTimerRef.current) {
        clearTimeout(editLongPressTimerRef.current);
      }
    };
  }, []);

  // Track window size for responsive design with debouncing
  useEffect(() => {
    let timeoutId = null;
    
    const handleResize = () => {
      // Debounce resize events to avoid excessive re-renders
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      timeoutId = setTimeout(() => {
        setIsMobile(window.innerWidth <= MOBILE_BREAKPOINT);
        setIsTablet(window.innerWidth > MOBILE_BREAKPOINT && window.innerWidth <= TABLET_BREAKPOINT);
        setIsMobileLandscape(window.innerHeight <= MOBILE_BREAKPOINT && window.innerWidth > MOBILE_BREAKPOINT);
      }, 150);
    };
    
    window.addEventListener('resize', handleResize);
    return () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  // Auto-activate cooking mode when rotating to mobile landscape, deactivate on rotation back.
  // Aus dem Ablauf geöffnet, bleibt der Kochmodus beim Zurückdrehen, es sei denn, erst das Drehen hat ihn geöffnet
  useEffect(() => {
    if (isMobileLandscape) {
      if (!ausAblauf || !cookingMode) landscapeAutoActivatedRef.current = true;
      if (!cookingMode) {
        setCookingMode(true);
        setCurrentStepIndex(0);
      }
    } else {
      if (landscapeAutoActivatedRef.current) {
        landscapeAutoActivatedRef.current = false;
        if (cookingMode) {
          setCookingMode(false);
        }
      }
    }
  }, [isMobileLandscape, cookingMode, ausAblauf]); // cookingMode needed to prevent stale closure when user manually activates before rotating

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

  // Load last own cook date for the current recipe (needed for sort index calculation)
  useEffect(() => {
    const recipeId = selectedRecipe?.id;
    if (!recipeId || !currentUser?.id) {
      setLastOwnCookDateMs(null);
      return;
    }
    let cancelled = false;
    getAllCookDates(recipeId)
      .then((cookDates) => {
        if (cancelled) return;
        const ownDates = cookDates.filter((cd) => cd.userId === currentUser.id);
        const latest = ownDates.reduce((best, cd) => {
          const ms = cd.date instanceof Date ? cd.date.getTime() : new Date(cd.date).getTime();
          return (best === null || ms > best) ? ms : best;
        }, null);
        setLastOwnCookDateMs(latest);
      })
      .catch(() => { if (!cancelled) setLastOwnCookDateMs(null); });
    return () => { cancelled = true; };
  }, [selectedRecipe?.id, currentUser?.id]);

  // Subscribe to season matrix for sort index calculation (skip in shared view – anonymous users lack access).
  // isSharedView is intentionally omitted from deps: it is a stable mount-time prop that never changes
  // during the component's lifetime, so re-subscribing on change is not needed.
  useEffect(() => {
    if (isSharedView) return;
    const unsubscribe = subscribeToSeasonMatrix((entries) => {
      setSeasonMatrixEntries(entries);
    });
    return () => unsubscribe();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Update selected recipe when initial recipe changes.
  // Firestore's onSnapshot hands the parent a brand-new object for every
  // recipe on every snapshot (even when nothing changed), so `initialRecipe`
  // gets a new identity whenever anyone (or a background job) changes any
  // recipe. Only a genuinely different recipe (different id) counts as opening
  // one. A new state of the same recipe refreshes its content and leaves alone
  // what the user has set here: servings, image, scroll position, the chosen
  // version (Tech-Check P47) and the way into a linked sub-recipe
  // (see handleRecipeLinkClick).
  const initialRecipeIdRef = useRef(null);

  // Holt die Kochsitzung (Leiste, Schiene, Karussell, „läuft im Hintergrund“) das Rezept zurück, das nur ein verlinktes verdeckt,
  // bleibt `initialRecipe` dasselbe, und der Effekt darunter tut nichts
  const { lastOpened } = cookingSession;
  useEffect(() => {
    const isCovered = recipeNavigationStack.length > 0 && initialRecipe.id === initialRecipeIdRef.current;
    if (!isCovered || lastOpened?.recipeId !== initialRecipe.id) return;
    setRecipeNavigationStack([]);
    showRecipe(initialRecipe, recipeNavigationStack[0]);
  }, [lastOpened]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const isGenuinelyDifferentRecipe = initialRecipe.id !== initialRecipeIdRef.current;
    initialRecipeIdRef.current = initialRecipe.id;

    if (!isGenuinelyDifferentRecipe) {
      setSelectedRecipe((shown) => (shown.id === initialRecipe.id
        ? initialRecipe
        : allRecipes.find((r) => r.id === shown.id) || shown));
      return;
    }

    setSelectedRecipe(initialRecipe);
    setRecipeNavigationStack([]);
    setCarouselIndex(0);
    setServingMultiplier(multiplierFromMenu(initialRecipe, menuPortionCount));
    // Scroll carousel track back to the first image
    if (carouselTrackRef.current) {
      carouselTrackRef.current.scrollLeft = 0;
    }
    // Scroll to top when opening recipe detail
    window.scrollTo(0, 0);
    if (contentRef.current) {
      contentRef.current.scrollTop = 0;
    }
  }, [initialRecipe]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ändern sich die Portionen im Menü oder ist es erst nach dem Rezept geladen, gelten sie auch hier.
  // Die eigenen, eben eingestellten gehen vor, und in der Kochsitzung gelten deren Portionen
  const menuPortionCountRef = useRef(menuPortionCount);
  useEffect(() => {
    if (menuPortionCountRef.current === menuPortionCount) return;
    menuPortionCountRef.current = menuPortionCount;
    if (eigenePortionenRef.current !== null) {
      if (eigenePortionenRef.current === menuPortionCount) eigenePortionenRef.current = null;
      return;
    }
    if (recipeNavigationStack.length > 0 || selectedRecipe.id !== initialRecipe.id) return;
    if (parallelCookingEnabled && cookingSession.getCookingState(initialRecipe.id)) return;
    setServingMultiplier(multiplierFromMenu(initialRecipe, menuPortionCount));
  }, [menuPortionCount]); // eslint-disable-line react-hooks/exhaustive-deps

  // Kochsitzung: Ein Rezept aus der Sitzung öffnet im Kochmodus, mit seinem Schritt und seinen Portionen.
  // Aus dem Ablauf geöffnet, gelten dessen Schritt und Portionen, auch in der Sitzung
  useEffect(() => {
    if (!parallelCookingEnabled || startSchritt !== null) return;
    const state = cookingSession.getCookingState(initialRecipe.id);
    if (!state) return;
    setCookingMode(true);
    setCurrentStepIndex(state.stepIndex || 0);
    if (state.servingMultiplier != null) setServingMultiplier(state.servingMultiplier);
    setShowAddRecipeSheet(false);
  }, [initialRecipe.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Titel unterhalb des Headers fixieren, sobald er aus dem Bild gescrollt ist
  useEffect(() => {
    const el = titleRef.current;
    if (!el) return undefined;
    const update = () => {
      const header = document.querySelector('header.header');
      const headerBottom = header ? Math.max(0, header.getBoundingClientRect().bottom) : 0;
      setStickyTitleTop(headerBottom);
      const titleRect = el.getBoundingClientRect();
      // Ganz oben liegt der Titel immer unter dem Bild, nie hinter dem Header; ohne Layout
      // (Breite und Höhe 0) gibt es nichts zu messen. Beides zählt nie als „gescrollt“: Fiel
      // die Messung in einen Zwischenzustand, blieb der Titel sonst unsichtbar (opacity 0)
      // oder der Sticky-Titel stand schon oben auf der Seite unter dem Header.
      const amSeitenanfang = window.scrollY <= 0;
      const ohneLayout = titleRect.width === 0 && titleRect.height === 0;
      // Übergang, sobald der Titel die Textposition des Sticky-Titels erreicht (Oberkante + Padding)
      setShowStickyTitle(!amSeitenanfang && !ohneLayout
        && titleRect.top <= headerBottom + STICKY_TITLE_TOP_PADDING_PX);
    };
    update();
    // Auch auf den sichtbaren Ausschnitt hören: Öffnet man ein Rezept aus der Suche, ist die
    // iOS-Tastatur beim Messen noch offen. Schließt sie, ändert sich nur der sichtbare
    // Ausschnitt – ohne scroll/resize am window, die Messung bliebe sonst auf dem Stand mit
    // Tastatur stehen.
    const viewport = window.visualViewport;
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    viewport?.addEventListener('resize', update);
    viewport?.addEventListener('scroll', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      viewport?.removeEventListener('resize', update);
      viewport?.removeEventListener('scroll', update);
    };
  }, [selectedRecipe?.id, cookingMode]);

  // Also reset carousel index whenever the selected recipe changes (e.g. version navigation)
  useEffect(() => {
    setCarouselIndex(0);
    if (carouselTrackRef.current) {
      carouselTrackRef.current.scrollLeft = 0;
    }
  }, [selectedRecipe.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Both useCookingModeAlt and useCloseButtonAlt always share the same value so
  // there is never a mixed icon state.
  // Also detects whether the current image is a default category image.
  useEffect(() => {
    const orderedImages = rezeptBilderGeordnet(selectedRecipe, kategorieBilder);
    const safeIdx = Math.min(carouselIndex, Math.max(0, orderedImages.length - 1));
    const currentImage = orderedImages[safeIdx];
    const isBright = currentImage?.imageBrightness?.isBright || false;
    setUseCookingModeAlt(isBright);
    setUseCloseButtonAlt(isBright);
    // Abgeleitetes Kategoriebild (Rezept ohne eigenes Bild) oder gespeichertes Kategoriebild
    const isCatImage = Boolean(currentImage?.url) && (Boolean(currentImage.kategoriebild) || categoryImageSet.has(currentImage.url));
    setIsDefaultCategoryImage(isCatImage);
  }, [selectedRecipe, carouselIndex, categoryImageSet, kategorieBilder]); // eslint-disable-line react-hooks/exhaustive-deps

  // Hide the app header in mobile landscape and in cooking mode on phones/tablets to maximize cooking space
  // (auch auf dem iPad mit dem Flag, quer wie hochkant: der Kochmodus füllt den ganzen Bildschirm)
  useEffect(() => {
    if (!onHeaderVisibilityChange) return;

    onHeaderVisibilityChange(!(isMobileLandscape || (cookingMode && (isMobile || isTablet || tabletCookingLayout))));

    return () => {
      // Show header again when leaving detail view
      onHeaderVisibilityChange(true);
    };
  }, [isMobileLandscape, cookingMode, isMobile, isTablet, tabletCookingLayout, onHeaderVisibilityChange]);

  // Cooking mode: Wake Lock API integration
  useEffect(() => {
    let wakeLock = null;
    
    const handleVisibilityChange = async () => {
      if (wakeLock !== null && document.visibilityState === 'visible' && cookingMode) {
        try {
          if ('wakeLock' in navigator) {
            wakeLock = await navigator.wakeLock.request('screen');
            wakeLockRef.current = wakeLock;
          }
        } catch (err) {
          console.error('Error re-acquiring wake lock:', err);
        }
      }
    };

    const requestWakeLock = async () => {
      if (!cookingMode) {
        // Release wake lock if it exists
        if (wakeLockRef.current) {
          try {
            await wakeLockRef.current.release();
            wakeLockRef.current = null;
          } catch (err) {
            console.error('Error releasing wake lock:', err);
          }
        }
        // Remove visibility change listener
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        return;
      }

      // Request wake lock
      try {
        if ('wakeLock' in navigator) {
          wakeLock = await navigator.wakeLock.request('screen');
          wakeLockRef.current = wakeLock;
          
          // Re-acquire wake lock if page becomes visible again
          document.addEventListener('visibilitychange', handleVisibilityChange);
        }
      } catch (err) {
        console.error('Error requesting wake lock:', err);
      }
    };

    requestWakeLock();

    // Cleanup on unmount or when cookingMode changes
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(err => {
          console.error('Error releasing wake lock on unmount:', err);
        });
      }
    };
  }, [cookingMode]);

  // Get all versions for this recipe
  const parentRecipe = getParentRecipe(allRecipes, selectedRecipe) || (!isRecipeVersion(selectedRecipe) ? selectedRecipe : null);
  const unsortedVersions = parentRecipe ? [parentRecipe, ...getRecipeVersions(allRecipes, parentRecipe.id)] : [selectedRecipe];
  
  // Sort versions according to priority: favorite > own > version number
  const allVersions = sortRecipeVersions(unsortedVersions, currentUser?.id, (userId, recipeId) => favoriteIds.includes(recipeId), allRecipes);
  const hasMultipleVersions = allVersions.length > 1;

  const recipe = selectedRecipe;
  const titelAnzeige = zeigeTitel(recipe);
  // Übersetzte Zutaten und Schritte (Mehrsprachigkeit PR 4). Nur Anzeige: Portionsumrechnung,
  // Timer, Nährwerte und Einkaufsliste arbeiten weiter mit recipe.ingredients und recipe.steps.
  const inhaltUebersetzung = useRezeptInhalt(recipe);
  const uebersetzungVorhanden = Boolean(inhaltUebersetzung) || titelAnzeige !== (recipe?.title || '');
  const titel = zeigeOriginal ? (recipe?.title || '') : titelAnzeige;
  const titelUebersetzt = titel !== (recipe?.title || '');
  const originalSprache = recipe?.titelUebersetzung?.originalSprache;
  const inhaltAnzeige = zeigeOriginal ? null : inhaltUebersetzung;
  const anzeigeZutaten = inhaltAnzeige ? inhaltAnzeige.zutaten : recipe.ingredients;
  const anzeigeSchritte = inhaltAnzeige ? inhaltAnzeige.schritte : recipe.steps;
  // Der Signature-Satz (src/utils/signatureStep.js) steht ohne Nummer in der Schrittliste.
  // Erkannt wird er am Original: die Übersetzung tauscht nur den Text an derselben Position,
  // und ein unmarkierter Satz aus der Zeit vor isAuthorSignature ist nur am Originaltext zu
  // erkennen — und nur bei eigenen Rezepten, denn nur deren Signature-Satz ist hier bekannt.
  const eigenerSignaturSatz = currentUser?.id && currentUser.id === recipe.authorId
    ? currentUser.signatureSatz
    : '';
  const signaturSchrittIndizes = new Set(
    (recipe.steps || []).flatMap((step, index) => (isSignatureStep(step, eigenerSignaturSatz) ? [index] : []))
  );
  const nummernDerSchritte = schrittNummern(anzeigeSchritte, (_, index) => signaturSchrittIndizes.has(index));
  useEffect(() => {
    setZeigeOriginal(false);
  }, [recipe?.id]);

  // Schritt und Portionen eines Rezepts der Sitzung mitschreiben, damit ein Wechsel sie wiederherstellt.
  // Nur auf Änderungen der Werte: Beim Wechsel selbst zeigt der erste Render noch die alten Werte.
  useEffect(() => {
    if (!parallelCookingEnabled || !cookingMode) return;
    cookingSession.saveCookingState(recipe.id, { stepIndex: currentStepIndex, servingMultiplier });
  }, [currentStepIndex, servingMultiplier]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ein anderes Gerät hat den Schritt dieses Rezepts weitergeschaltet: hier nachziehen.
  // Läuft nur, wenn sich der Schritt in der Sitzung ändert; eigene Änderungen sind dort schon gleich.
  const sessionStepIndex = parallelCookingEnabled ? cookingSession.getCookingState(recipe.id)?.stepIndex : undefined;
  useEffect(() => {
    if (startSchritt !== null || !cookingMode || sessionStepIndex === undefined || sessionStepIndex === currentStepIndex) return;
    setCurrentStepIndex(sessionStepIndex);
  }, [sessionStepIndex]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ein anderes Rezept zeigt seine Zutaten im Kochmodus von oben, nicht ab der Stelle, bis zu der im vorigen gescrollt war
  useEffect(() => {
    if (cookingIngredientsRef.current) cookingIngredientsRef.current.scrollTop = 0;
  }, [recipe.id]);

  // Das Rezept vorn im Kochmodus gilt als aktiv und wird mit den anderen Geräten abgeglichen
  useEffect(() => {
    if (!parallelCookingEnabled || !cookingMode) return undefined;
    const recipeId = recipe.id;
    const { setActiveRecipe, clearActiveRecipe } = cookingSession;
    setActiveRecipe(recipeId);
    return () => clearActiveRecipe(recipeId);
  }, [recipe.id, cookingMode, parallelCookingEnabled]); // eslint-disable-line react-hooks/exhaustive-deps

  // Wer ein Rezept mit laufendem Timer verlässt (schließen, zurück, anderes Rezept), parkt es in der
  // Sitzung. Der letzte Zustand je Rezept steht im Ref, weil der Cleanup erst nach dem neuen Render läuft.
  const lastCookingStateRef = useRef({});
  lastCookingStateRef.current[recipe.id] = { recipe, stepIndex: currentStepIndex, servingMultiplier };
  useEffect(() => {
    if (!parallelCookingEnabled) return undefined;
    const recipeId = recipe.id;
    const { parkIfTimerRunning } = cookingSession;
    return () => {
      const last = lastCookingStateRef.current[recipeId];
      if (last) parkIfTimerRunning(last);
    };
  }, [recipe.id, parallelCookingEnabled]); // eslint-disable-line react-hooks/exhaustive-deps
  const {
    ingredientMatchDialog,
    setIngredientMatchDialog,
    persistIngredientIDs,
    ensureIngredientIDsForNutrition,
    handleEnsureIngredientIDsForModal,
  } = useIngredientIDMatching({
    recipe,
    nutritionReferenceRows,
    currentUserId: currentUser?.id || null,
    ingredientMatchFromModalRef,
    persistIngredientIDs: async ({ recipe: targetRecipe, fieldName, updatedIngredients }) => {
      if (!fieldName) return;
      const recipeId = targetRecipe?.id || recipe.id;
      // Zuordnen dürfen Autor, Moderatoren und Admins (Tech-Check S37). Für alle anderen gilt die
      // Zuordnung nur in dieser Ansicht; die Nährwerte rechnen trotzdem. Autor und Admin speichern
      // direkt, Moderatoren an fremden Rezepten über die Cloud Function, die nur die IDs setzt (S43).
      const zielRezept = targetRecipe || recipe;
      if (!canAssignIngredientIDs(currentUser, zielRezept)) {
        setSelectedRecipe(prev => ({ ...prev, [fieldName]: updatedIngredients }));
        return;
      }
      try {
        if (canDirectlyEditRecipe(currentUser, zielRezept)) {
          await updateRecipe(recipeId, { [fieldName]: updatedIngredients });
        } else {
          await speichereZutatenIdsFremd({ ...zielRezept, id: recipeId }, fieldName, updatedIngredients);
        }
        setSelectedRecipe(prev => ({ ...prev, [fieldName]: updatedIngredients }));
      } catch (err) {
        console.error('Could not persist ingredientIDs:', err);
      }
    },
  });
  useModalScrollLock(!!ingredientMatchDialog);
  
  const hasNutritionValues = Boolean(
    recipe.naehrwerte?.kalorien != null || recipe.naehrwerte?.calcError || recipe.naehrwerte?.calcNotIncluded
  );
  const recalcIngredientMap = useMemo(() => {
    const toMs = (rd) => {
      if (rd == null) return null;
      if (rd?.toMillis) return rd.toMillis();
      if (rd instanceof Date) return rd.getTime();
      if (typeof rd === 'number') return rd;
      return null;
    };
    return new Map(
      (nutritionReferenceRows || [])
        .filter((row) => row?.recalc === true)
        .map((row) => {
          const ingredientID = String(row?.ingredientID || '').trim();
          if (!ingredientID) return null;
          return [ingredientID, toMs(row?.recalcDate)];
        })
        .filter(Boolean)
    );
  }, [nutritionReferenceRows]);
  const hasNutritionRecalcIngredient = useMemo(() => {
    if (recalcIngredientMap.size === 0) return false;
    const calcCompletedAt = recipe.naehrwerte?.calcCompletedAt ?? null;
    return (
      Array.isArray(recipe.ingredients) &&
      recipe.ingredients.some((item) => {
        if (!item || typeof item !== 'object' || item.type === 'heading') return false;
        const ingredientID = String(item.ingredientID || '').trim();
        if (!ingredientID || !recalcIngredientMap.has(ingredientID)) return false;
        const recalcDateMs = recalcIngredientMap.get(ingredientID);
        if (recalcDateMs == null) return true;
        if (calcCompletedAt == null) return true;
        return recalcDateMs > calcCompletedAt;
      })
    );
  }, [recipe.ingredients, recipe.naehrwerte?.calcCompletedAt, recalcIngredientMap]);
  const showNutritionRecalcIcon = hasNutritionValues && hasNutritionRecalcIngredient;
  const nutritionButtonTitle = showNutritionRecalcIcon
    ? tAnsicht('naehrwerteNachkalkulieren')
    : (hasNutritionValues ? tAnsicht('naehrwerteAnzeigen') : tAnsicht('naehrwerteBerechnen'));

  // Derive favorite status from favoriteIds
  const isFavorite = favoriteIds.includes(recipe?.id);

  // Collect unique linked (sub-)recipes referenced in this recipe's ingredients
  const linkedRecipes = useMemo(() => {
    const seenIds = new Set();
    const result = [];
    for (const ing of (recipe.ingredients || [])) {
      const text = typeof ing === 'string' ? ing : ing?.text;
      const link = decodeRecipeLink(text);
      if (link && !seenIds.has(link.recipeId)) {
        const linked = allRecipes.find(r => r.id === link.recipeId);
        if (linked) {
          seenIds.add(link.recipeId);
          result.push(linked);
        }
      }
    }
    return result;
  }, [recipe.ingredients, allRecipes]);

  const userCanDirectlyEdit = canDirectlyEditRecipe(currentUser, recipe);
  const userCanCreateVersion = canCreateNewVersion(currentUser);
  const isRecipePublic = !recipe.groupId || recipe.groupId === publicGroupId || !!recipe.publishedToPublic;
  const userCanDelete = canDeleteRecipe(currentUser, recipe, isRecipePublic);
  const userCanPublish = !isRecipePublic && userCanDirectlyEdit;
  const userCanResetThumbnail = canDeleteRecipes(currentUser);
  const hasRecipeIndexViewPermission = canViewRecipeIndex(currentUser);

  // Calculate the sort index breakdown for display in the recipe detail (pure calculation, no Firestore reads)
  const sortIndexBreakdown = useMemo(() => {
    if (!hasRecipeIndexViewPermission) return null;
    return calculateRecipeSortIndexBreakdown({
      isFavorite: favoriteIds.includes(recipe?.id),
      lastCookDateMs: lastOwnCookDateMs,
      seasonMatrixEntries,
      recipe: recipe || {},
      currentMonth: new Date().getMonth() + 1,
    });
  }, [hasRecipeIndexViewPermission, favoriteIds, recipe, lastOwnCookDateMs, seasonMatrixEntries]);
  const computedSortIndex = sortIndexBreakdown?.totalIndex ?? null;

  const cookDistanceExplanation = useMemo(() => {
    if (!sortIndexBreakdown) return '';
    if (lastOwnCookDateMs === null || lastOwnCookDateMs === undefined) {
      return tAnsicht('kochabstandNie');
    }
    const daysSince = Math.max(0, Math.floor((Date.now() - lastOwnCookDateMs) / (1000 * 60 * 60 * 24)));
    const bonusText = sortIndexBreakdown.kochabstandsBonus >= 0
      ? `+${sortIndexBreakdown.kochabstandsBonus}`
      : `${sortIndexBreakdown.kochabstandsBonus}`;
    return tAnsicht('kochabstandTage', { anzahl: daysSince, bonus: bonusText });
  }, [sortIndexBreakdown, lastOwnCookDateMs, tAnsicht]);

  const formatIndexValue = (value) => parseFloat(Number(value || 0).toFixed(2));
  const formatSignedIndexValue = (value) => {
    const rounded = formatIndexValue(value);
    return `${rounded >= 0 ? '+' : ''}${rounded}`;
  };

  // Get current version index
  const currentVersionIndex = allVersions.findIndex(v => v.id === recipe.id);
  
  // Navigation handlers
  const handlePreviousVersion = () => {
    if (currentVersionIndex > 0) {
      setSelectedRecipe(allVersions[currentVersionIndex - 1]);
      setServingMultiplier(1);
    }
  };

  const handleNextVersion = () => {
    if (currentVersionIndex < allVersions.length - 1) {
      setSelectedRecipe(allVersions[currentVersionIndex + 1]);
      setServingMultiplier(1);
    }
  };

  // Edit FAB long press handlers
  const handleEditFabPressStart = () => {
    setEditFabPressed(true);
    if (userCanCreateVersion && onCreateVersion && !onVersionDescribeContinue) {
      editLongPressTimerRef.current = setTimeout(() => {
        editLongPressTriggeredRef.current = true;
        onCreateVersion(recipe);
      }, 500);
    }
  };

  const handleEditFabPressEnd = () => {
    setEditFabPressed(false);
    if (editLongPressTimerRef.current) {
      clearTimeout(editLongPressTimerRef.current);
      editLongPressTimerRef.current = null;
    }
  };

  const handleEditFabClick = () => {
    if (editLongPressTriggeredRef.current) {
      editLongPressTriggeredRef.current = false;
      return;
    }
    if (onVersionDescribeContinue) {
      onVersionDescribeContinue();
      return;
    }
    onEdit && onEdit(recipe);
  };

  // Get author name
  const authorName = useMemo(() => {
    if (!recipe.authorId || !allUsers || allUsers.length === 0) return null;
    const author = allUsers.find(u => u.id === recipe.authorId);
    if (!author) return null;
    return author.vorname;
  }, [recipe.authorId, allUsers]);

  // Format creation date
  const formattedCreatedAt = useMemo(() => {
    if (!recipe.createdAt) return null;
    try {
      // Handle Firestore Timestamp objects or ISO strings
      let date;
      if (recipe.createdAt?.toDate) {
        // Firestore Timestamp object
        date = recipe.createdAt.toDate();
      } else if (typeof recipe.createdAt === 'string') {
        // ISO string
        date = new Date(recipe.createdAt);
      } else if (recipe.createdAt instanceof Date) {
        // Already a Date object
        date = recipe.createdAt;
      } else {
        return null;
      }
      return formatiereDatum(date, sprache, { day: 'numeric', month: 'numeric', year: 'numeric' }) || null;
    } catch (error) {
      console.error('Error formatting creation date:', error);
      return null;
    }
  }, [recipe.createdAt, sprache]);

  const versionNumber = useMemo(() => 
    hasMultipleVersions ? getVersionNumber(allRecipes, recipe) : 0, 
    [hasMultipleVersions, allRecipes, recipe]
  );

  // Löschregel (AGENTS.md, Löschaktionen): Ein Rezept mit Inhalt fragt im App-Dialog nach,
  // ein leeres (nur Titel) wird ohne Rückfrage gelöscht.
  const handleDelete = () => {
    if (recipeHasContent(recipe)) {
      setShowDeleteConfirm(true);
    } else {
      onDelete(recipe.id);
    }
  };

  const handleDeleteConfirmed = () => {
    setShowDeleteConfirm(false);
    onDelete(recipe.id);
  };

  const handlePublish = async () => {
    if (!onPublish) return;
    if (window.confirm(tAnsicht('veroeffentlichenFrage', { titel }))) {
      setPublishLoading(true);
      setSelectedRecipe(prev => ({ ...prev, publishedToPublic: true }));
      try {
        await onPublish(recipe.id);
      } finally {
        setPublishLoading(false);
      }
    }
  };

  const handleResetThumbnail = async () => {
    if (!window.confirm(tAnsicht('thumbnailFrage', { titel }))) return;
    setResetThumbnailLoading(true);
    try {
      await resetRecipeThumbnail(recipe.id);
      setSelectedRecipe(prev => { const updated = { ...prev }; delete updated.imageThumbnail; return updated; });
    } catch (error) {
      console.error('Error resetting thumbnail:', error);
      alert(tAnsicht('fehlerThumbnail'));
    } finally {
      setResetThumbnailLoading(false);
    }
  };

  const handleToggleDraftStatus = async () => {
    try {
      const newStatus = !recipe.isPrivate;
      await updateRecipe(recipe.id, { isPrivate: newStatus });
      // Update the local recipe state to reflect the change
      setSelectedRecipe({ ...recipe, isPrivate: newStatus });
    } catch (error) {
      console.error('Error updating draft status:', error);
      alert(tAnsicht('fehlerStatus'));
    }
  };

  /**
   * Works out whether the low-carb tag has to be added or removed now that the
   * nutrition figures have changed, and returns the fields to persist. Returns
   * only { naehrwerte } when the tag stays as it is, so recipes that are
   * unaffected are not rewritten.
   */
  const withLowCarbTag = (naehrwerte) => {
    const lowCarb = evaluateLowCarbTag({ ...recipe, naehrwerte });
    return lowCarb.changed
      ? { naehrwerte, kulinarik: lowCarb.kulinarik }
      : { naehrwerte };
  };

  const handleSaveNutrition = async (naehrwerte) => {
    const updates = withLowCarbTag(naehrwerte);
    await updateRecipe(recipe.id, updates);
    setSelectedRecipe(prev => ({ ...prev, ...updates }));
  };

  // Rechnet im Hintergrund (ohne offenen Nährwert-Dialog) mit derselben Berechnung wie der Dialog.
  // referenceRows: nach dem Anlegen neuer Referenzen die frisch geladenen Zeilen – die aus diesem
  // Render kennen die neuen ingredientIDs noch nicht.
  const runAutoCalculateAndSave = async (ingredientsInput, ingredientIDMatchingLog = [], referenceRows = nutritionReferenceRows) => {
    const vorherigeNaehrwerte = recipe.naehrwerte || {};
    const berechnung = await berechneNaehrwerte({
      zutaten: ingredientsInput,
      vorherigeNaehrwerte,
      nutritionReferenceRows: referenceRows,
      allRecipes,
      portionUnits,
      dienste: { httpsCallable, functions, db },
      vorDemStart: async () => {
        const pending = { ...vorherigeNaehrwerte, calcPending: true, calcPendingAt: Date.now(), calcError: null };
        try {
          await updateRecipe(recipe.id, { naehrwerte: pending });
        } catch (persistErr) {
          console.error('Could not persist calcPending state:', persistErr);
        }
        setSelectedRecipe(prev => ({ ...prev, naehrwerte: pending }));
      },
    });
    if (berechnung.status !== 'fertig') return;

    if (ingredientIDMatchingLog.length > 0) {
      console.info('IngredientID matching results for nutrition calculation', ingredientIDMatchingLog);
    }
    // Eine zurückgeschriebene Referenz neu laden, wie der Dialog es tut
    if (berechnung.referenzGeaendert) {
      Promise.resolve(reloadNutritionReferences()).catch((err) => {
        console.error('Could not refresh nutritionReferences after nutrition calculation:', err);
      });
    }

    const final = {
      ...berechnung.naehrwerte,
      ingredientIDMatchingLog: ingredientIDMatchingLog.length > 0 ? ingredientIDMatchingLog : null,
      ingredientIDMatchingLoggedAt: ingredientIDMatchingLog.length > 0 ? Date.now() : null,
    };
    try {
      const updates = withLowCarbTag(final);
      await updateRecipe(recipe.id, updates);
      setSelectedRecipe(prev => ({ ...prev, ...updates }));
    } catch (err) {
      console.error('Could not persist nutrition data:', err);
    }
  };

  const handleAutoCalculateAndSave = async () => {
    if (nutritionReferenceLoading) {
      alert(tNaehr('referenzLaedt'));
      return;
    }
    if (nutritionReferenceRows.length === 0) {
      console.error('Nährwert-Referenzdaten konnten nicht geladen werden.');
      alert(tNaehr('referenzNichtGeladen'));
      return;
    }
    const matchingResult = await ensureIngredientIDsForNutrition();
    if (!matchingResult) return;
    await runAutoCalculateAndSave(matchingResult.updatedIngredients, matchingResult.matchingLog);
  };

  const handleIngredientMatchSelectionChange = (index, ingredientID) => {
    setIngredientMatchDialog((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        errorMessage: '',
        selections: {
          ...prev.selections,
          [index]: ingredientID,
        },
      };
    });
  };

  const handleIngredientMatchLearnChange = (index, value) => {
    setIngredientMatchDialog((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        learnSynonyms: {
          ...prev.learnSynonyms,
          [index]: value,
        },
      };
    });
  };

  const handleIngredientMatchConfirm = async () => {
    if (!ingredientMatchDialog) return;
    const { fieldName, updatedIngredients, unresolved, matchingLog, selections } = ingredientMatchDialog;
    const nextIngredients = [...updatedIngredients];
    const nextLog = [...matchingLog];
    const resolvedEntries = [];
    const createdReferenceDrafts = new Map();
    const referencesToCreate = [];

    for (const entry of unresolved) {
      const selectedOption = String(selections?.[entry.index] || '').trim();
      if (!selectedOption) {
        setIngredientMatchDialog((prev) => prev ? {
          ...prev,
          errorMessage: tNaehr('zuordnungFehlt'),
        } : prev);
        return;
      }

      if (selectedOption === INGREDIENT_MATCH_IGNORE_OPTION) {
        const original = nextIngredients[entry.index];
        nextIngredients[entry.index] = typeof original === 'string'
          ? { type: 'ingredient', text: original, ingredientID: '', ignoreNutritionCalculation: true }
          : { ...original, ingredientID: '', ignoreNutritionCalculation: true };
        nextLog.push({
          ingredient: entry.ingredient,
          status: 'ignored',
        });
        continue;
      }

      let selectedIngredientID = selectedOption;
      if (selectedOption === INGREDIENT_MATCH_CREATE_NEW_OPTION) {
        const draftKey = buildPendingNutritionReferenceDraft(entry.ingredient, nutritionReferenceRows);
        const createdDraft = draftKey?.canonicalKey
          ? createdReferenceDrafts.get(draftKey.canonicalKey)
          : null;
        const nextDraft = createdDraft || buildPendingNutritionReferenceDraft(
          entry.ingredient,
          [...nutritionReferenceRows, ...Array.from(createdReferenceDrafts.values())]
        );

        if (!nextDraft) {
          setIngredientMatchDialog((prev) => prev ? {
            ...prev,
            errorMessage: tNaehr('zuordnungNeuFehler', { zutat: entry.ingredient }),
          } : prev);
          return;
        }

        if (!createdDraft) {
          createdReferenceDrafts.set(nextDraft.canonicalKey, nextDraft);
          referencesToCreate.push(nextDraft);
        }
        selectedIngredientID = nextDraft.ingredientID;
      }

      const original = nextIngredients[entry.index];
      const originalObject = (original && typeof original === 'object') ? original : null;
      const { ignoreNutritionCalculation: _ignoredFlag, ...restOriginal } = originalObject || {};
      nextIngredients[entry.index] = typeof original === 'string'
        ? { type: 'ingredient', text: original, ingredientID: selectedIngredientID }
        : { ...restOriginal, ingredientID: selectedIngredientID };

      const selectedSuggestion = entry.suggestions.find((suggestion) => suggestion.ingredientID === selectedIngredientID);
      resolvedEntries.push({
        index: entry.index,
        ingredient: entry.ingredient,
        suggestions: entry.suggestions,
        selectedIngredientID,
      });
      nextLog.push({
        ingredient: entry.ingredient,
        status: selectedOption === INGREDIENT_MATCH_CREATE_NEW_OPTION ? 'created' : 'manual',
        selectedIngredientID,
        ...(selectedOption === INGREDIENT_MATCH_CREATE_NEW_OPTION ? { createdReference: true } : {}),
        confidencePercent: selectedSuggestion?.confidencePercent || null,
      });
    }

    const { additions: ingredientLearningData, removals: ingredientLearningRemovals } = buildIngredientMatchLearningPlan({
      resolvedEntries,
      learnSynonyms: ingredientMatchDialog.learnSynonyms,
      nutritionReferenceRows,
    });

    if (referencesToCreate.length > 0) {
      await Promise.all(referencesToCreate.map(async (draft) => {
        try {
          await setDoc(
            doc(db, 'nutritionReferences', draft.ingredientID),
            {
              ingredientID: draft.ingredientID,
              displayName: draft.displayName,
              synonyms: draft.synonyms,
              normalizedSynonyms: [...new Set(draft.synonyms.map((value) => normalizeNutritionReferenceId(value)).filter(Boolean))],
              name: draft.synonyms[0] || draft.displayName || draft.ingredientID,
              possibleUnits: draft.possibleUnits,
              status: NUTRITION_REFERENCE_NEW_STATUS,
              source: null,
              nutritionRelevant: true,
              updatedAt: serverTimestamp(),
              updatedBy: currentUser?.id || null,
            },
            { merge: true }
          );
        } catch (err) {
          console.error('Could not create pending nutrition reference:', err);
        }
      }));
    }

    for (const [ingredientID, additions] of ingredientLearningData.entries()) {
      const existingRow = nutritionReferenceRows.find((row) => String(row?.ingredientID || '').trim() === ingredientID);
      const existingSynonyms = Array.isArray(existingRow?.synonyms) ? existingRow.synonyms : [];
      const existingPossibleUnits = Array.isArray(existingRow?.possibleUnits) ? existingRow.possibleUnits : [];
      const existingSynonymIds = new Set(existingSynonyms.map((value) => normalizeNutritionReferenceId(value)).filter(Boolean));
      const existingUnitIds = new Set(existingPossibleUnits.map((value) => normalizeNutritionReferenceId(value)).filter(Boolean));
      const newSynonyms = [...additions.synonyms].filter((value) => {
        const normalized = normalizeNutritionReferenceId(value);
        return Boolean(normalized) && !existingSynonymIds.has(normalized);
      });
      const newPossibleUnits = [...additions.possibleUnits].filter((value) => {
        const normalized = normalizeNutritionReferenceId(value);
        return Boolean(normalized) && !existingUnitIds.has(normalized);
      });

      if (newSynonyms.length === 0 && newPossibleUnits.length === 0) continue;

      const mergedSynonyms = mergeUniqueNormalizedValues(existingSynonyms, newSynonyms);
      const mergedPossibleUnits = mergeUniqueNormalizedValues(existingPossibleUnits, newPossibleUnits);
      const normalizedSynonyms = getNormalizedNutritionReferenceSynonyms({ synonyms: mergedSynonyms });

      try {
        await setDoc(
          doc(db, 'nutritionReferences', ingredientID),
          {
            ingredientID,
            synonyms: mergedSynonyms,
            normalizedSynonyms,
            possibleUnits: mergedPossibleUnits,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (err) {
        console.error('Could not persist manual ingredient synonym/unit updates:', err);
      }
    }

    for (const [ingredientID, tokensToRemove] of ingredientLearningRemovals.entries()) {
      const existingRow = nutritionReferenceRows.find((row) => String(row?.ingredientID || '').trim() === ingredientID);
      const existingSynonyms = Array.isArray(existingRow?.synonyms) ? existingRow.synonyms : [];
      const nextSynonyms = existingSynonyms.filter((synonym) => !tokensToRemove.has(synonym));
      if (nextSynonyms.length === existingSynonyms.length || nextSynonyms.length === 0) continue;

      const normalizedSynonyms = getNormalizedNutritionReferenceSynonyms({ synonyms: nextSynonyms });
      try {
        await setDoc(
          doc(db, 'nutritionReferences', ingredientID),
          {
            ingredientID,
            synonyms: nextSynonyms,
            normalizedSynonyms,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (err) {
        console.error('Could not prune ambiguous ingredient synonym:', err);
      }
    }

    // Gerechnet wird mit den frisch geladenen Referenzen: Die Zeilen dieses Renders kennen die eben
    // angelegten ingredientIDs noch nicht (sonst „Keine ingredientID zugeordnet“ bis zum zweiten Lauf).
    let referenceRowsForCalc = nutritionReferenceRows;
    let referenceRowsReloaded = true;
    if (referencesToCreate.length > 0 || ingredientLearningData.size > 0 || ingredientLearningRemovals.size > 0) {
      try {
        const reloadedRows = await reloadNutritionReferences({ throwOnError: true });
        referenceRowsReloaded = Array.isArray(reloadedRows);
        referenceRowsForCalc = referenceRowsReloaded
          ? reloadedRows
          : referenzZeilenMitEntwuerfen(nutritionReferenceRows, referencesToCreate);
      } catch (err) {
        console.error('Could not refresh nutritionReferences cache after ingredientID match:', err);
        referenceRowsReloaded = false;
        referenceRowsForCalc = referenzZeilenMitEntwuerfen(nutritionReferenceRows, referencesToCreate);
      }
    }

    await persistIngredientIDs(fieldName, nextIngredients);
    // Kam die Zuordnung aus dem offenen Nährwert-Dialog, rechnet der Dialog selbst neu (mit Fortschritt
    // und Ergebnis). Er liest die Referenzen aus dem nächsten Render; das geht nur, wenn sie neu
    // geladen sind – sonst rechnet die Rezeptansicht mit den ergänzten Zeilen.
    const recalculateInModal = ingredientMatchFromModalRef.current && showNutritionModal && referenceRowsReloaded;
    setIngredientMatchDialog(null);
    setOpenIngredientInfoIndex(null);
    ingredientMatchFromModalRef.current = false;
    if (recalculateInModal) {
      setRetryAutoCalculateToken((prev) => prev + 1);
      return;
    }
    await runAutoCalculateAndSave(nextIngredients, nextLog, referenceRowsForCalc);
  };

  const handleNutritionButtonClick = () => {
    if (recipe.naehrwerte?.kalorien != null || recipe.naehrwerte?.calcError || recipe.naehrwerte?.calcNotIncluded) {
      setShowNutritionModal(true);
    } else if (!recipe.naehrwerte?.calcPending) {
      handleAutoCalculateAndSave();
    }
  };

  const getShoppingListIngredients = () => {
    const zutaten = sammleZutaten(recipe, {
      skaliere: scaleIngredient,
      // Verlinkte Rezepte an der Stelle des Verweises auflösen, Verweise darin nicht mehr
      beiVerweis: ({ recipeId }) => {
        const linkedRecipe = allRecipes.find(r => r.id === recipeId);
        if (!linkedRecipe) return null;
        const targetPortions = linkedPortionCounts[recipeId] ?? (linkedRecipe.portionen || 4);
        if (targetPortions === 0) return [];
        return sammleZutaten(linkedRecipe, { faktor: targetPortions / (linkedRecipe.portionen || 4) });
      },
    });
    const { zeilen, missing } = rechneZeilen(zutaten, conversionTable);
    if (missing.length > 0 && !missingSavedRef.current) {
      missingSavedRef.current = true;
      addMissingConversionEntries(missing, conversionTable).catch(console.error);
    }
    return zeilen;
  };

  const getShareUrl = () => {
    const projectId = process.env.REACT_APP_FIREBASE_PROJECT_ID;
    if (projectId) {
      return `https://${projectId}.web.app/share/${recipe.shareId}`;
    }
    // Fallback when project ID is not configured
    const base = window.location.href.split('#')[0];
    return `${base}#share/${recipe.shareId}`;
  };

  const handleToggleShare = async () => {
    setShareLoading(true);
    try {
      if (recipe.shareId) {
        await disableRecipeSharing(recipe.id);
        setSelectedRecipe({ ...recipe, shareId: undefined });
      } else {
        const shareId = await enableRecipeSharing(recipe.id);
        setSelectedRecipe({ ...recipe, shareId });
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
        await navigator.share({ url, title: recipe.title });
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

  const handlePrint = () => {
    const format = selectPrintFormat(printFormats, getRecipeImages(recipe, kategorieBilder).length);
    const servings = Math.max(1, Math.round(currentServings)); // gedruckt wird für ganze Portionen
    printRecipe({
      recipe,
      format,
      servings,
      authorName,
      portionLabel: portionLabelFor(servings),
      popupHinweis: tAnsicht('popupsErlauben'),
    });
  };

  const scaleIngredient = (ingredient) => {
    const scaled = scaleIngredientUtil(ingredient, servingMultiplier);
    return formatIngredientAsFraction(scaled);
  };

  // Rounded because servingMultiplier is a fraction (newServings / basePortions);
  // for a basePortions that doesn't divide evenly, the round trip through
  // that fraction can leave floating-point noise like 9.999999999999998.
  // Verlinkte Rezepte öffnen auch mit Bruchteilen. Sie bleiben genau, sonst fände die Einkaufsliste ihre Haken nicht wieder.
  const currentServings = Math.round((recipe.portionen || 4) * servingMultiplier * 1e6) / 1e6;
  // Angezeigt werden sie wie in der Zutat („3 1/3 Portionen“), ab 10 als ganze („169 ml“); von dort zählen Plus und Minus weiter
  const shownServings = currentServings < 10 ? currentServings : Math.round(currentServings);
  const servingsText = currentServings < 10 ? scaleIngredient(String(recipe.portionen || 4)) : String(shownServings);

  const shownServingsRef = useRef(shownServings);
  useEffect(() => {
    shownServingsRef.current = shownServings;
  }, [shownServings]);

  useEffect(() => {
    portionenGewaehltRef.current = false;
    eigenePortionenRef.current = null;
  }, [recipe.id]);

  const applyServingStep = useCallback((direction, stepSize) => {
    const basePortions = recipe.portionen || 4;
    const newServings = Math.max(1, stepToNextMultiple(shownServingsRef.current, direction, stepSize));
    portionenGewaehltRef.current = true;
    eigenePortionenRef.current = newServings;
    setServingMultiplier(newServings / basePortions);
    // Nur Rezepte der offenen Festtafel schreiben ihre Portionen dorthin, dazugenommene nicht
    if (onPortionCountChange && (!menu || getMenuRecipeIds(menu).includes(recipe.id))) {
      onPortionCountChange(recipe.id, newServings);
    }
  }, [recipe.portionen, recipe.id, onPortionCountChange, menu]);

  const servingLongPress = useAcceleratingLongPress(applyServingStep);

  const einkaufPerson = isSharedView || currentUser?.isGuest ? null : currentUser?.id;
  const einkaufListeId = `rezept_${recipe.id}`;
  const holeGemerktePortionen = useGemerktePortionen({ uid: einkaufPerson, listeId: einkaufListeId });
  const allePortionen = (servings, linkedCounts) => ({
    [recipe.id]: servings,
    ...Object.fromEntries(linkedRecipes.map((linked) => [
      verlinktSchluessel(linked.id), linkedCounts[linked.id] ?? (linked.portionen || 4),
    ])),
  });

  const handleShoppingListClick = () => {
    const basePortions = recipe.portionen || 4;
    const gewaehlt = portionenGewaehltRef.current || currentServings !== basePortions
      ? { [recipe.id]: currentServings }
      : null;
    holeGemerktePortionen(allePortionen(basePortions, {}), gewaehlt, (gemerkt) => {
      setPortionenWieZuletzt(Boolean(gemerkt) && gemerkt[recipe.id] !== currentServings);
      if (gemerkt) setServingMultiplier(gemerkt[recipe.id] / basePortions);
      if (linkedRecipes.length > 0) {
        setLinkedPortionCounts(gemerkt
          ? Object.fromEntries(linkedRecipes.map((linked) => [linked.id, gemerkt[verlinktSchluessel(linked.id)]]))
          : {});
        setShowPortionSelector(true);
      } else {
        missingSavedRef.current = false;
        setShowShoppingListModal(true);
      }
    });
  };

  // Get the portion unit for the recipe
  const portionUnitId = recipe.portionUnitId || 'portion';
  const portionUnit = portionUnits.find(u => u.id === portionUnitId) || { id: 'portion', singular: 'Portion', plural: 'Portionen' };
  const portionLabelFor = (servings) => listen.einheit('portionUnits', portionUnit, Math.max(1, servings)); // „2/3 Portion“
  const portionLabel = portionLabelFor(currentServings);

  // Handle both array and string formats for kulinarik
  const cuisineList = (Array.isArray(recipe.kulinarik) ? recipe.kulinarik : [recipe.kulinarik]).filter(Boolean);
  const cuisineDisplay = cuisineList.join(', ');
  // Kulinariktypen mit Icon werden ans Ende sortiert, Reihenfolge sonst stabil
  const cuisineListSorted = [
    ...cuisineList.filter((cuisine) => !getEffectiveCuisineIcon(cuisineIcons, cuisine, isDarkMode)),
    ...cuisineList.filter((cuisine) => getEffectiveCuisineIcon(cuisineIcons, cuisine, isDarkMode)),
  ];

  // The webimport URL lands in `sourceUrl` once an import finishes
  // successfully; a job that is still queued/processing or ended in error
  // only has it on the persisted `importSource` restart snapshot.
  const recipeSourceUrl = recipe.sourceUrl || recipe.importSource?.url;

  const toggleCookingMode = () => {
    // Kochsitzung: Beenden nimmt nur dieses Rezept heraus; gibt es weitere, rückt das nächste fällige nach
    if (cookingMode && parallelCookingEnabled && cookingSession.isInSession(recipe.id)) {
      if (cookingSession.leaveSession(recipe.id)) return;
    }
    setCookingMode(prev => !prev);
    // Reset to first step when entering cooking mode
    if (!cookingMode) {
      setCurrentStepIndex(0);
    }
  };

  // Weiteres Rezept dazunehmen: dieses parkt mit Schritt und Portionen, das gewählte öffnet im Kochmodus
  // Rezept-Leiste unten im Kochmodus, sobald ein anderes Rezept der Sitzung im Hintergrund läuft
  // (auf dem Tablet übernimmt das Karussell ihre Aufgabe, quer wie hochkant)
  const showCookingDock = hasParkedRecipes && !isMobileLandscape && !showCookingCarousel;
  // Im Querformat statt Leiste und Titelzeile: die Rezept-Schiene am Rand gegenüber der Kamera (Entwurf Q2), immer mit „+“
  const showCookingRail = parallelCookingEnabled && isMobileLandscape;
  // Timer anderer Schritte des Rezepts vorn (Tech-Check P9): mit Flag in der Titelzeile bzw. auf der Schiene,
  // ohne Flag allein über dem Fortschritt, sobald einer läuft oder abgelaufen ist
  const timerChips = cookingMode ? stepTimerChips(activeTimers, currentStepIndex, tKoch) : [];
  const showAloneTimerChips = cookingMode && !parallelCookingEnabled && timerChips.length > 0;
  const swapWithSessionRecipe = (entry) => cookingSession.swapWith(
    { recipe, stepIndex: currentStepIndex, servingMultiplier },
    entry.recipe.id
  );
  // Karussell: Dieses Rezept übernimmt den Platz des gewählten, die übrigen Karten bleiben stehen
  const swapInPlaceWithSessionRecipe = (entry) => cookingSession.swapWith(
    { recipe, stepIndex: currentStepIndex, servingMultiplier },
    entry.recipe.id,
    { inPlace: true }
  );

  const handleAddRecipeToSession = (nextRecipe) => {
    setShowAddRecipeSheet(false);
    // Ein verlinktes Rezept kommt in der Menge dazu, die dieses braucht. Steht es selbst im Menü, gelten dessen Portionen
    const mengen = getMenuRecipeIds(menu).includes(nextRecipe.id) ? [] : verweisMengen(recipe, nextRecipe.id);
    cookingSession.addRecipe(
      { recipe, stepIndex: currentStepIndex, servingMultiplier },
      nextRecipe,
      mengen.length > 0 ? faktorAusVerweis(nextRecipe, mengen, servingMultiplier) : null
    );
  };

  // ── Timer helpers ──────────────────────────────────────────────────────────

  function parseTimeToSeconds(value, unit) {
    const num = parseFloat(value.replace(',', '.'));
    const u = unit.toLowerCase();
    if (u === 'h' || u.startsWith('stund')) return Math.round(num * 3600);
    if (u.startsWith('min')) return Math.round(num * 60);
    // seconds: 'sek', 'sekunde', 'sekunden'
    return Math.round(num);
  }

  function formatTime(seconds) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function startTimer(stepKey, timerIndex, totalSeconds, label) {
    cookingSession.startTimer({
      recipeId: timerRecipeId,
      recipeTitle: titel,
      stepKey,
      timerIndex,
      totalSeconds,
      label,
      soundKey: alarmSoundKey,
    });
  }

  function stopTimer(stepKey, timerIndex) {
    cookingSession.stopTimer(timerRecipeId, stepKey, timerIndex);
  }

  // Get actual step items (filter out headings) - moved before useEffect
  const stepItems = useMemo(() => {
    const steps = recipe.steps || [];
    return steps.filter(step => {
      const item = typeof step === 'string' ? { type: 'step', text: step } : step;
      return item.type !== 'heading';
    });
  }, [recipe.steps]);

  // Angezeigter Text je Schritt im Kochmodus (übersetzt oder Original, gleiche Reihenfolge wie
  // stepItems). Die Timer lesen ihre Zeiten weiter aus dem Original.
  const stepTexteAnzeige = useMemo(() => (anzeigeSchritte || [])
    .filter((step) => (typeof step === 'string' ? true : step?.type !== 'heading'))
    .map((step) => (typeof step === 'string' ? step : step?.text)), [anzeigeSchritte]);

  const totalSteps = stepItems.length;

  // Keyboard navigation for cooking mode
  useEffect(() => {
    if (!cookingMode) return;

    const handleKeyDown = (e) => {
      if (e.key === 'ArrowLeft' || (isMobileLandscape && e.key === 'ArrowUp')) {
        e.preventDefault();
        setCurrentStepIndex(prev => Math.max(0, prev - 1));
      } else if (e.key === 'ArrowRight' || (isMobileLandscape && e.key === 'ArrowDown')) {
        e.preventDefault();
        setCurrentStepIndex(prev => Math.min(stepItems.length - 1, prev + 1));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cookingMode, stepItems, isMobileLandscape]);

  // Scroll to current step card. Auch wenn sich auf dem Tablet die Breite der Schrittkarten ändert
  // (gedreht, Karussell kommt dazu oder geht): Die Karte steht danach wieder mittig.
  // Weich fährt der Kochmodus nur zum Schritt daneben. Beim Öffnen, Drehen, Rezeptwechsel und zu einem entfernten Schritt springt er:
  // Stockt die Fahrt durch die Schritte dazwischen, hält der Scroll-Handler unten einen davon für gewischt und bleibt dort stehen
  const stepsStandRef = useRef({ layout: null, stepIndex: 0 });
  useEffect(() => {
    const layout = cookingMode ? [selectedRecipe.id, isMobileLandscape, tabletOrientation, showCookingCarousel].join() : null;
    const vorher = stepsStandRef.current;
    const jump = vorher.layout !== layout || Math.abs(currentStepIndex - vorher.stepIndex) > 1;
    stepsStandRef.current = { layout, stepIndex: currentStepIndex };
    if (!cookingMode || !stepsContainerRef.current) return;

    const container = stepsContainerRef.current;
    const cards = container.querySelectorAll('.step-card');
    const currentCard = cards[currentStepIndex];

    if (currentCard && currentCard.scrollIntoView) {
      const behavior = reducedMotion || jump ? 'auto' : 'smooth';
      if (jump) container.style.scrollBehavior = 'auto'; // sonst gälte bei 'auto' das weiche Scrollen aus dem CSS
      if (isMobileLandscape) {
        // Vertical carousel in landscape: scroll to the card vertically
        currentCard.scrollIntoView({ behavior, block: 'start', inline: 'nearest' });
      } else {
        currentCard.scrollIntoView({ behavior, block: 'nearest', inline: 'center' });
      }
      container.style.scrollBehavior = '';
    }
  }, [currentStepIndex, cookingMode, isMobileLandscape, reducedMotion, tabletOrientation, showCookingCarousel, selectedRecipe.id]);

  // Die Effekte oben haben `startSchritt` im selben Durchgang gesehen, danach gilt er nicht mehr
  useEffect(() => {
    if (startSchritt !== null) onGestartet?.();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Lange Schritte auf dem Tablet: Schrift eine bzw. zwei Stufen kleiner, wenn der Text sonst nicht in die Karte
  // passt (Feinschliff Tablet, Punkt 6). Neu gemessen, wenn sich der Inhalt ändert: Rezept, Zähler, Timer-Knöpfe
  // (Start-Knopf und laufende Zeit sind verschieden breit); Größenänderungen meldet ein ResizeObserver im Hook.
  const timerShapeKey = Object.entries(activeTimers)
    .map(([key, byIndex]) => `${key}:${byIndex?.[0] ? (byIndex[0].finished ? 'f' : 'r') : ''}`)
    .join(',');
  useStepCardFit(
    stepsContainerRef,
    cookingMode && tabletCookingLayout,
    `${selectedRecipe?.id}|${totalSteps}|${stepInTitlebar}|${timerShapeKey}`
  );

  // Auto-activate card on swipe/scroll
  useEffect(() => {
    if (!cookingMode || !stepsContainerRef.current) return;

    const container = stepsContainerRef.current;
    let scrollTimeout = null;

    const handleScroll = () => {
      // Clear existing timeout
      if (scrollTimeout) {
        clearTimeout(scrollTimeout);
      }

      // Debounce scroll events to avoid excessive updates
      scrollTimeout = setTimeout(() => {
        const cards = container.querySelectorAll('.step-card');
        if (cards.length === 0) return;

        // Calculate which card is most centered in the viewport
        const containerRect = container.getBoundingClientRect();

        // In landscape the carousel scrolls vertically; use vertical centre detection
        const containerCenter = isMobileLandscape
          ? containerRect.top + containerRect.height / 2
          : containerRect.left + containerRect.width / 2;

        let closestIndex = 0;
        let closestDistance = Infinity;

        cards.forEach((card, index) => {
          const cardRect = card.getBoundingClientRect();
          const cardCenter = isMobileLandscape
            ? cardRect.top + cardRect.height / 2
            : cardRect.left + cardRect.width / 2;
          const distance = Math.abs(containerCenter - cardCenter);

          if (distance < closestDistance) {
            closestDistance = distance;
            closestIndex = index;
          }
        });

        // Update currentStepIndex only if it changed
        setCurrentStepIndex(prevIndex => {
          if (prevIndex !== closestIndex) {
            return closestIndex;
          }
          return prevIndex;
        });
      }, 100); // 100ms debounce
    };

    container.addEventListener('scroll', handleScroll);
    
    return () => {
      container.removeEventListener('scroll', handleScroll);
      if (scrollTimeout) {
        clearTimeout(scrollTimeout);
      }
    };
  }, [cookingMode, isMobileLandscape]);

  // --- Carousel scroll handlers ---

  const scrollToCarouselIndex = (index) => {
    const track = carouselTrackRef.current;
    if (!track) return;
    track.scrollTo({ left: index * track.offsetWidth, behavior: 'smooth' });
    setCarouselIndex(index);
  };

  const handleCarouselScroll = () => {
    const track = carouselTrackRef.current;
    if (!track) return;

    if (carouselScrollTimeoutRef.current) {
      clearTimeout(carouselScrollTimeoutRef.current);
    }

    carouselScrollTimeoutRef.current = setTimeout(() => {
      const newIndex = Math.round(track.scrollLeft / track.offsetWidth);
      const len = carouselLengthRef.current;
      if (newIndex >= 0 && newIndex < len) {
        setCarouselIndex(newIndex);
      }
    }, 30);
  };

  const handleToggleFavorite = async () => {
    if (!onToggleFavorite) return;
    
    await onToggleFavorite(recipe.id);
    // Update local state immediately for responsive UI
    if (isFavorite) {
      setFavoriteIds(favoriteIds.filter(id => id !== recipe.id));
    } else {
      setFavoriteIds([...favoriteIds, recipe.id]);
    }
    // Preserve local recipe state (e.g. shareId) in case the parent re-render
    // resets selectedRecipe via the useEffect([initialRecipe]) before this resumes
    setSelectedRecipe({ ...recipe });
  };

  // Wechselt das Rezept innerhalb der Ansicht, in ein verlinktes hinein oder zurück. Kocht es in der Kochsitzung schon mit, gelten
  // deren Schritt und Portionen, wie bei jedem Öffnen; mit anderen schrieben sich Ansicht und Sitzung endlos gegenseitig um
  const showRecipe = (nextRecipe, state) => {
    const sessionState = parallelCookingEnabled ? cookingSession.getCookingState(nextRecipe.id) : null;
    setSelectedRecipe(nextRecipe);
    setServingMultiplier(sessionState?.servingMultiplier ?? state.servingMultiplier);
    setCurrentStepIndex(sessionState?.stepIndex ?? state.stepIndex);
    setCookingMode(Boolean(sessionState) || state.cookingMode || isMobileLandscape);
    // Reset brightness flags for the new recipe image
    setUseCookingModeAlt(false);
    setUseCloseButtonAlt(false);
    // Scroll to top (on phones the window scrolls, not the content)
    window.scrollTo(0, 0);
    if (contentRef.current) {
      contentRef.current.scrollTop = 0;
    }
  };

  // quantityPrefix: Menge in der angetippten Zutat, sie bestimmt die Portionen des verlinkten Rezepts
  const handleRecipeLinkClick = (recipeId, displayName, quantityPrefix) => {
    const linkedRecipe = allRecipes.find(r => r.id === recipeId);
    if (linkedRecipe) {
      setRecipeNavigationStack([...recipeNavigationStack, {
        recipe: selectedRecipe,
        servingMultiplier,
        stepIndex: currentStepIndex,
        // Hat ihn nur das Querformat geöffnet, ist er nach dem Zurückdrehen auch hier vorbei
        cookingMode: cookingMode && !landscapeAutoActivatedRef.current,
      }]);
      showRecipe(linkedRecipe, {
        servingMultiplier: faktorAusVerweis(linkedRecipe, [quantityPrefix], servingMultiplier),
        stepIndex: 0,
        cookingMode,
      });
    } else {
      // The button still shows the name stored at link-creation time (see
      // renderIngredient's displayName fallback), so a stale reference - e.g.
      // the linked recipe was deleted and re-created under a new ID - looks
      // exactly like a working link but silently did nothing on click.
      // Surface that instead of leaving the tap unexplained.
      alert(tAnsicht('verlinktNichtGefunden', { name: displayName }));
    }
  };

  const handleBackFromLinkedRecipe = () => {
    if (recipeNavigationStack.length > 0) {
      // Pop from navigation stack and go back
      const previous = recipeNavigationStack[recipeNavigationStack.length - 1];
      setRecipeNavigationStack(recipeNavigationStack.slice(0, -1));
      showRecipe(previous.recipe, previous);
    } else {
      // No navigation stack, use normal back handler
      onBack();
    }
  };

  // Oben links im Kochmodus geht es einen Schritt zurück: ins Rezept mit der verlinkten Zutat (Tech-Check P49), sonst in den Ablauf
  const vorigesRezept = recipeNavigationStack[recipeNavigationStack.length - 1]?.recipe;
  const zurueckText = vorigesRezept ? tKoch('zurueckZuRezept', { titel: zeigeTitel(vorigesRezept) }) : ausAblauf && tKoch('zurueckZumAblauf');
  const zurueckKnopf = zurueckText && <ZurueckKnopf text={zurueckText} onClick={handleBackFromLinkedRecipe} />;

  const renderIngredient = (ingredient, index) => {
    // Handle both old string format and new object format
    const item = typeof ingredient === 'string' 
      ? { type: 'ingredient', text: ingredient }
      : ingredient;

    // Render heading
    if (item.type === 'heading') {
      return (
        <li key={index} className="ingredient-heading">
          {item.text}
        </li>
      );
    }

    // Check if it's a recipe link
    const recipeLink = decodeRecipeLink(item.text);
    
    if (recipeLink) {
      // This is a recipe link
      const linkedRecipe = allRecipes.find(r => r.id === recipeLink.recipeId);
      const displayName = linkedRecipe ? linkedRecipe.title : recipeLink.recipeName;
      
      // Scale the quantity prefix if present
      const scaledQuantity = recipeLink.quantityPrefix 
        ? scaleIngredient(recipeLink.quantityPrefix)
        : '';
      
      // Freigabe-Link: Ein verlinktes Rezept, das der Link nicht mitliefert (Entwurf,
      // fremde Liste, gelöscht), ist für den Gast eine normale Zutat. Als Knopf führte
      // es nur zum Hinweis, die Zutat neu zu verlinken – das kann er nicht.
      if (isSharedView && !linkedRecipe) {
        return <li key={index}>{scaledQuantity ? `${scaledQuantity} ${displayName}` : displayName}</li>;
      }

      return (
        <li key={index} className="ingredient-with-link">
          {scaledQuantity && <span>{scaledQuantity} </span>}
          <button
            className="recipe-link-button"
            onClick={() => handleRecipeLinkClick(recipeLink.recipeId, displayName, recipeLink.quantityPrefix)}
            title={tAnsicht('oeffneRezept', { titel: displayName })}
          >
            {displayName}
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M7 17 17 7" />
              <path d="M9 7h8v8" />
            </svg>
          </button>
        </li>
      );
    }
    
    // Regular ingredient
    return <li key={index}>{scaleIngredient(item.text)}</li>;
  };

  return (
    <div className={`recipe-detail-container${cookingMode ? ' cooking-mode-container' : ''}`}>
      {cookingMode && !isMobileLandscape && (
        <div
          className="cooking-mode-indicator"
          ref={cookingTabRef}
          style={{ top: `${cookingTabTop * 100}%` }}
          role="group"
          aria-label={tKoch('kochmodusVerschieben')}
          tabIndex={0}
          {...cookingTabHandleProps}
        >
          <div className="cooking-mode-content">
            <button
              className="cooking-mode-exit"
              onClick={toggleCookingMode}
              title={tKoch('kochmodusBeenden')}
              aria-label={tKoch('kochmodusBeenden')}
            >
              {isBase64Image(cookingModeExitIcon) ? (
                <img src={cookingModeExitIcon} alt="" className="cooking-mode-exit-img" />
              ) : cookingModeExitIcon ? (
                <span className="cooking-mode-exit-text">{cookingModeExitIcon}</span>
              ) : (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3" />
                  <path d="M16 8l4 4-4 4" />
                  <path d="M20 12H9" />
                </svg>
              )}
            </button>
            <span className="cooking-mode-text">{tKoch('kochmodus')}</span>
          </div>
        </div>
      )}
      
      {!isMobile && !isTablet && !isMobileLandscape && !cookingMode && (
        <div className="recipe-detail-header">
          <div className="action-buttons" style={{ visibility: buttonIconsLoaded ? 'visible' : 'hidden' }}>
            {userCanDirectlyEdit && !showShoppingListModal && !showPortionSelector && (
              <Button
                onClick={() => onEdit(recipe)}
                title={tAnsicht('rezeptBearbeiten')}
                aria-label={tAnsicht('rezeptBearbeiten')}
              >
                {tAllgemein('bearbeiten')}
              </Button>
            )}
            {userCanCreateVersion && !userCanDirectlyEdit && (
              <Button onClick={() => onCreateVersion(recipe)}>
                {tAnsicht('eigeneVersion')}
              </Button>
            )}
            {/* Teilen steht nur in der Aktionszeile unter dem Bild, die es auf allen Breiten gibt (Tech-Check P11) */}
            {userCanPublish && onPublish && (
              <Button
                onClick={handlePublish}
                loading={publishLoading}
                title={tAnsicht('rezeptVeroeffentlichen')}
              >
                {publishLoading ? tAnsicht('veroeffentlichenLaeuft') : tAnsicht('veroeffentlichen')}
              </Button>
            )}
            {userCanDelete && onDelete && (
              <Button
                variant="danger-quiet"
                onClick={handleDelete}
                title={tAnsicht('rezeptLoeschen')}
              >
                {tAllgemein('loeschen')}
              </Button>
            )}
            {userCanResetThumbnail && (
              <Button
                variant="ghost"
                onClick={handleResetThumbnail}
                loading={resetThumbnailLoading}
                title={tAnsicht('thumbnailZuruecksetzenTitel')}
              >
                {resetThumbnailLoading ? tAnsicht('thumbnailLaeuft') : tAnsicht('thumbnailZuruecksetzen')}
              </Button>
            )}
            {onAddToMyRecipes && (
              isAddToMyRecipesSuccess ? (
                <span className="share-add-success">{tAnsicht('hinzugefuegt')}</span>
              ) : (
                <Button
                  variant="primary"
                  onClick={onAddToMyRecipes}
                  loading={isAddToMyRecipesLoading}
                >
                  {isAddToMyRecipesLoading ? tAnsicht('hinzufuegenLaeuft') : currentUser ? tAnsicht('zuMeinenRezepten') : tAnsicht('anmeldenHinzufuegen')}
                </Button>
              )
            )}
          </div>
          <button
            className="recipe-detail__close"
            onClick={handleBackFromLinkedRecipe}
            aria-label={tAllgemein('schliessen')}
            title={tAllgemein('schliessen')}
          >
            {isBase64Image(closeButtonDefaultImgIcon)
              ? <img src={closeButtonDefaultImgIcon} alt={tAllgemein('schliessen')} className="close-button-icon-img" />
              : closeButtonDefaultImgIcon}
          </button>
        </div>
      )}

      <div className={`recipe-detail-content ${cookingMode ? 'cooking-mode-active' : ''} ${cookingMode && isMobileLandscape ? 'cooking-mode-landscape' : ''}${cookingMode && showCookingDock ? ' cooking-mode-has-dock' : ''}${cookingMode && showCookingRail ? ' cooking-mode-has-rail' : ''}${cookingMode && showCookingRail && cookingRailRight ? ' cooking-mode-rail-right' : ''}${cookingMode && showCookingCarousel ? ' cooking-mode-split' : ''}${cookingMode && showTabletFullWidth ? ' cooking-mode-tablet-full' : ''}${cookingMode && stepInTitlebar ? ' cooking-mode-step-in-titlebar' : ''}${showAloneTimerChips ? ' cooking-mode-has-timer-chips' : ''}`} ref={contentRef}>
        {cookingMode ? (
          // Cooking mode layout
          <>
            {!isMobileLandscape && zurueckKnopf}
            {/* Kochsitzung: Rezeptname, Timer anderer Schritte und Icon-Knopf „Rezept dazunehmen“ (Rollen-Flag
                parallelKochen, nicht im Handy-Querformat); auf dem Tablet mit Bild und Schritt (Feinschliff Tablet) */}
            {parallelCookingEnabled && !isMobileLandscape && (
              <CookingModeTitleBar
                recipe={recipe}
                title={titel}
                tablet={tabletCookingLayout}
                stepNumber={Math.min(currentStepIndex + 1, totalSteps)}
                totalSteps={totalSteps}
                timerChips={timerChips}
                onJumpToStep={setCurrentStepIndex}
                addIcon={cookingAddRecipeIcon}
                addIconLoaded={buttonIconsLoaded}
                onAdd={() => setShowAddRecipeSheet(true)}
              />
            )}

            {/* Kochsitzung im Querformat: alle Rezepte am Rand gegenüber der Kamera; Tippen tauscht, dieses Rezept parkt dabei */}
            {showCookingRail && (
              <CookingSessionRail
                currentRecipe={recipe}
                currentStepIndex={currentStepIndex}
                side={cookingRailRight ? 'right' : 'left'}
                onSelect={swapWithSessionRecipe}
                onAdd={() => setShowAddRecipeSheet(true)}
                addIcon={cookingAddRecipeIcon}
                addIconLoaded={buttonIconsLoaded}
              />
            )}

            {/* Tablet (Entwürfe I4 quer, T1 hochkant): weitere Rezepte als Karussell in der linken Spalte, mit ihrem aktuellen Schritt */}
            {showCookingCarousel && (
              <CookingSessionCarousel
                currentRecipeId={recipe.id}
                onSelect={swapInPlaceWithSessionRecipe}
                onAdd={() => setShowAddRecipeSheet(true)}
                portrait={tabletOrientation === 'portrait'}
              />
            )}

            {/* Ingredients list */}
            <section className="cooking-mode-ingredients" ref={cookingIngredientsRef}>
              {/* Eigener Balken: Hochkant klebt die Kopfzeile „Zutaten für … / Portionen“ oben im Sheet, und unten
                  liegt der Home-Indikator im Innenabstand; der native liefe über beides (Scrollbalken.js) */}
              <Scrollbalken bereichRef={cookingIngredientsRef} />
              {isMobileLandscape && zurueckKnopf}
              {(showCookingRail || (zurueckKnopf && isMobileLandscape)) && <h2 className="cooking-mode-landscape-title">{titel}</h2>}
              <div className="section-header" data-scrollbalken-leiste="oben">
                <h2>{tAnsicht('zutatenFuer')}</h2>
                {recipe.portionen && (
                  <div className="serving-control">
                    <button
                      className="serving-btn"
                      onClick={() => {
                        if (servingLongPress.triggeredRef.current) {
                          servingLongPress.triggeredRef.current = false;
                          return;
                        }
                        applyServingStep(-1, 1);
                      }}
                      onMouseDown={() => servingLongPress.start(-1)}
                      onMouseUp={servingLongPress.end}
                      onMouseLeave={servingLongPress.end}
                      onTouchStart={() => servingLongPress.start(-1)}
                      onTouchEnd={servingLongPress.end}
                      onTouchCancel={servingLongPress.end}
                      disabled={currentServings <= 1}
                    >
                      -
                    </button>
                    <span className="serving-display">
                      {servingsText} {portionLabel}
                    </span>
                    <button
                      className="serving-btn"
                      onClick={() => {
                        if (servingLongPress.triggeredRef.current) {
                          servingLongPress.triggeredRef.current = false;
                          return;
                        }
                        applyServingStep(1, 1);
                      }}
                      onMouseDown={() => servingLongPress.start(1)}
                      onMouseUp={servingLongPress.end}
                      onMouseLeave={servingLongPress.end}
                      onTouchStart={() => servingLongPress.start(1)}
                      onTouchEnd={servingLongPress.end}
                      onTouchCancel={servingLongPress.end}
                    >
                      +
                    </button>
                  </div>
                )}
              </div>
              <ul className="ingredients-list">
                {anzeigeZutaten?.map((ingredient, index) =>
                  renderIngredient(ingredient, index)
                ) || <li>{tAnsicht('keineZutaten')}</li>}
              </ul>
            </section>

            {/* Horizontal step cards with swipe support */}
            <section className="cooking-mode-steps">
              {showAloneTimerChips && (
                <CookingTimerChips chips={timerChips} onJumpToStep={setCurrentStepIndex} className="cooking-mode-timer-chips--alone" />
              )}
              <div className="step-carousel" ref={stepsContainerRef}>
                {stepItems.map((step, index) => {
                  const stepText = typeof step === 'string' ? step : step.text;
                  const stepKey = `step_${index}`;

                  // Detect first time mention for the per-step timer
                  const re = new RegExp(TIME_REGEX_SOURCE, 'gi');
                  const firstMatch = re.exec(stepText);
                  const dauer = firstMatch ? timerDauer(firstMatch[1], firstMatch[2], tKoch) : null;
                  const timerLabel = dauer ? dauer.lang : null;
                  const timerSeconds = firstMatch ? parseTimeToSeconds(firstMatch[1], firstMatch[2]) : 0;
                  const timer = timerLabel ? activeTimers[stepKey]?.[0] : null;
                  const showCookedButton = index === totalSteps - 1 && currentUser;
                  const showStepCounter = !stepInTitlebar || showCookedButton;

                  return (
                    <div
                      key={index}
                      className={`step-card ${index === currentStepIndex ? 'active' : ''}${showStepCounter ? '' : ' step-card--no-counter'}`}
                      onClick={() => setCurrentStepIndex(index)}
                    >
                      {/* Nur Timer-Knopf und Text scrollen, wenn der Schritt nicht in die Karte passt. Zähler und
                          Fortschrittsbalken liegen außerhalb und bleiben am unteren Kartenrand stehen; der
                          Scrollbalken steht am rechten Kartenrand (StepCardScroll). */}
                      <StepCardScroll>
                        {/* Timer header: start/stop button at top right */}
                        {timerLabel && (
                          <div className="step-timer-header">
                            {timer ? (
                              <div className="step-timer-top-area">
                                <span className={`step-timer-time${timer.finished ? ' finished' : ''}`}>
                                  {timer.finished ? '✓' : formatTime(timer.remainingSeconds)}
                                </span>
                                <button
                                  className="step-timer-btn stop"
                                  onClick={e => { e.stopPropagation(); stopTimer(stepKey, 0); }}
                                  aria-label={tKoch('timerStoppen')}
                                  title={tKoch('stoppen')}
                                >
                                  {isBase64Image(timerStopIcon)
                                    ? <img src={timerStopIcon} alt={tKoch('timerStoppen')} className="timer-stop-icon-img" />
                                    : timerStopIcon}
                                </button>
                              </div>
                            ) : (
                              <button
                                className="step-timer-start-btn"
                                onClick={e => { e.stopPropagation(); startTimer(stepKey, 0, timerSeconds, timerLabel); }}
                                aria-label={tKoch('timerFuerStarten', { dauer: timerLabel })}
                                title={tKoch('timerFuerStarten', { dauer: timerLabel })}
                              >
                                {isBase64Image(timerStartIcon)
                                  ? <img src={timerStartIcon} alt={tKoch('timerStarten')} className="timer-start-icon-img" />
                                  : timerStartIcon}
                                <span className="step-timer-start-label">{dauer.kurz}</span>
                              </button>
                            )}
                          </div>
                        )}
                        <div className="step-content">
                          {stepTexteAnzeige[index] ?? stepText}
                        </div>
                      </StepCardScroll>
                      {showStepCounter && (
                        <div className="step-counter">
                          {showCookedButton && (
                            <Button
                              variant="primary"
                              className="step-heute-gekocht-btn"
                              onClick={e => { e.stopPropagation(); setCookDateModalPrefillToday(true); setShowCookDateModal(true); }}
                            >
                              {tKoch('heuteGekocht')}
                            </Button>
                          )}
                          {!stepInTitlebar && tKoch('schrittVon', { schritt: index + 1, gesamt: totalSteps })}
                        </div>
                      )}
                      {/* Progress bar at bottom – spans full card width */}
                      {timer && (
                        <div className="step-timer-progress-bar" aria-hidden="true">
                          <div
                            className={`step-timer-progress-fill${timer.finished ? ' finished' : ''}`}
                            style={{ width: `${(timer.remainingSeconds / timer.totalSeconds) * 100}%` }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              
              {/* Progress indicator dots */}
              <div className="step-dots">
                {stepItems.map((_, index) => (
                  <button
                    key={index}
                    className={`step-dot ${index === currentStepIndex ? 'active' : ''}`}
                    onClick={() => setCurrentStepIndex(index)}
                    aria-label={tKoch('zuSchritt', { schritt: index + 1 })}
                  />
                ))}
              </div>
            </section>

            {/* Kochsitzung: Rezepte im Hintergrund; Tippen tauscht, dieses Rezept parkt dabei */}
            {showCookingDock && (
              <CookingSessionDock
                placement="inline"
                currentRecipeId={recipe.id}
                onSelect={swapWithSessionRecipe}
              />
            )}
          </>
        ) : (
          // Normal mode layout
          <>
            {rezeptBilderGeordnet(recipe, kategorieBilder).length > 0 && (() => {
              // Bilder in Anzeige-Reihenfolge (Standardbild zuerst); ohne eigenes Bild das
              // Kategoriebild (rezeptBilder.js)
              const orderedImages = rezeptBilderGeordnet(recipe, kategorieBilder);
              const safeIndex = Math.min(carouselIndex, orderedImages.length - 1);
              const hasMultiple = orderedImages.length > 1;
              carouselLengthRef.current = orderedImages.length;
              return (
                <>
                <div
                  className="recipe-detail-image recipe-section--images"
                >
                  <div
                    className="carousel-track"
                    data-image-count={orderedImages.length}
                    ref={carouselTrackRef}
                    onScroll={hasMultiple ? handleCarouselScroll : undefined}
                  >
                    {orderedImages.map((img, idx) => (
                      <div key={idx} className="carousel-slide">
                        <img
                          src={img.url}
                          alt={titel}
                          ref={el => { carouselImagesRef.current[idx] = el; }}
                        />
                      </div>
                    ))}
                  </div>
                  {hasMultiple && (
                    <>
                      <button
                        className="carousel-arrow carousel-arrow--prev"
                        onClick={() => scrollToCarouselIndex((safeIndex - 1 + orderedImages.length) % orderedImages.length)}
                        aria-label={tAllgemein('vorherigesBild')}
                      >
                        ‹
                      </button>
                      <button
                        className="carousel-arrow carousel-arrow--next"
                        onClick={() => scrollToCarouselIndex((safeIndex + 1) % orderedImages.length)}
                        aria-label={tAllgemein('naechstesBild')}
                      >
                        ›
                      </button>
                      <div className="carousel-dots">
                        {orderedImages.map((_, dotIdx) => (
                          <button
                            key={dotIdx}
                            className={`carousel-dot${dotIdx === safeIndex ? ' carousel-dot--active' : ''}`}
                            onClick={() => scrollToCarouselIndex(dotIdx)}
                            aria-label={tAllgemein('bildNummer', { nummer: dotIdx + 1 })}
                          />
                        ))}
                      </div>
                    </>
                  )}
                  {/* Auf dem iPad gibt es sonst keinen Einstieg in den Kochmodus (Desktop-Ansicht ab 769 px Breite, quer wie
                      hochkant); dort nur der Kochmodus-Knopf, Schließen steht in der Kopfzeile */}
                  {hasCookingMode && (
                    <div className={`image-overlay-actions${categoryImageSetLoaded ? '' : ' image-overlay-actions--hidden'}`}>
                      <div 
                        className="overlay-cooking-mode-static" 
                        onClick={toggleCookingMode} 
                        role="button" 
                        tabIndex="0" 
                        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && toggleCookingMode()}
                        onContextMenu={(e) => e.preventDefault()}
                        aria-label={tKoch('kochmodusAktivieren')}
                      >
                        {/* Use the default-category-image icon when the displayed image is a
                            category image (respects dark mode); for bright image corners always
                            use its light-mode variant, regardless of the app's dark mode setting;
                            otherwise the normal icon */}
                        {(() => {
                          const icon = isDefaultCategoryImage
                            ? cookingModeDefaultImgIcon
                            : (useCookingModeAlt ? cookingModeDefaultImgLightIcon : cookingModeIcon);
                          return isBase64Image(icon)
                            ? <img src={icon} alt={tKoch('kochmodus')} className="overlay-cooking-mode-icon-img" />
                            : <span>{icon}</span>;
                        })()}
                      </div>
                      {(isMobile || isTablet || isMobileLandscape) && (
                      <button
                        className="overlay-back-button"
                        onClick={handleBackFromLinkedRecipe}
                        title={tAllgemein('zurueck')}
                      >
                        {/* Use default-category-image icon when the displayed image is a category image,
                            otherwise use the light-mode default-image icon for bright corners
                            (regardless of app dark/light mode), or the normal icon */}
                        {(() => {
                          const icon = isDefaultCategoryImage
                            ? closeButtonDefaultImgIcon
                            : (useCloseButtonAlt ? closeButtonBrightImgIcon : closeButtonIcon);
                          return isBase64Image(icon)
                            ? <img src={icon} alt={tAllgemein('schliessen')} className="close-button-icon-img" />
                            : icon;
                        })()}
                      </button>
                      )}
                    </div>
                  )}
                </div>
                </>
              );
            })()}

            <div className="mobile-action-buttons" style={{ visibility: buttonIconsLoaded ? 'visible' : 'hidden' }}>
                {(recipe.isPrivate || !isRecipePublic) && currentUser?.id === recipe.authorId && (() => {
                  const badgeIcon = isBase64Image(privateButtonIcon) ? (
                    <img src={privateButtonIcon} alt={tAnsicht('privat')} className="button-icon-image" draggable="false" />
                  ) : (
                    privateButtonIcon
                  );
                  return userCanPublish && onPublish ? (
                    <button
                      type="button"
                      className="private-badge-button"
                      onClick={handlePublish}
                      disabled={publishLoading}
                      title={tAnsicht('rezeptVeroeffentlichen')}
                      aria-label={tAnsicht('rezeptVeroeffentlichen')}
                    >
                      {badgeIcon}
                    </button>
                  ) : (
                    <div className="private-badge-button" title={tAnsicht('unveroeffentlicht')} aria-label={tAnsicht('unveroeffentlicht')}>
                      {badgeIcon}
                    </div>
                  );
                })()}
                {onToggleFavorite && (
                <button
                  className={`favorite-button ${isFavorite ? 'favorite-button--active' : ''}`}
                  onClick={handleToggleFavorite}
                  title={isFavorite ? tAnsicht('favoritEntfernen') : tAnsicht('favoritHinzufuegen')}
                  aria-label={isFavorite ? tAnsicht('favoritEntfernen') : tAnsicht('favoritHinzufuegen')}
                  aria-pressed={isFavorite}
                  type="button"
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
                )}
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
                {currentUser && !currentUser.isGuest && (
                  <button
                    className="cook-date-button"
                    onClick={() => { setCookDateModalPrefillToday(false); setShowCookDateModal(true); }}
                    title={tAnsicht('kochdatumErfassen')}
                    aria-label={tAnsicht('kochdatumErfassen')}
                  >
                    {isBase64Image(cookDateIcon) ? (
                      <img src={cookDateIcon} alt={tAnsicht('kochdatum')} className="cook-date-icon-img" />
                    ) : (
                      cookDateIcon
                    )}
                  </button>
                )}
                {currentUser?.printRecipe !== false && (
                  <button
                    className="cook-date-button print-recipe-button"
                    onClick={() => handlePrint()}
                    title={tAnsicht('rezeptDrucken')}
                    aria-label={tAnsicht('rezeptDrucken')}
                  >
                    {isBase64Image(printRecipeIcon) ? (
                      <img src={printRecipeIcon} alt={tAnsicht('drucken')} className="cook-date-icon-img" />
                    ) : (
                      printRecipeIcon
                    )}
                  </button>
                )}
                <FollowButton userId={recipe.authorId} name={authorName} icon={followButtonIcon} />
                <RecipeRating
                  recipeId={recipe.id}
                  ratingAvg={recipe.ratingAvg}
                  ratingCount={recipe.ratingCount}
                  currentUser={currentUser}
                  onOpenModal={() => setShowRatingModal(true)}
                />
                {isRecipePublic && !recipe.shareId && (
                  <Button
                    onClick={handleToggleShare}
                    loading={shareLoading}
                    title={tAnsicht('rezeptTeilen')}
                  >
                    {shareLoading ? tAnsicht('teilenLaeuft') : tAnsicht('teilen')}
                  </Button>
                )}
                {recipe.shareId && (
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
                {isSharedView && !isRecipePublic && (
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
                {onAddToMyRecipes && (
                  isAddToMyRecipesSuccess ? (
                    <span className="share-add-success">{tAnsicht('hinzugefuegt')}</span>
                  ) : (
                    <Button
                      variant="primary"
                      onClick={onAddToMyRecipes}
                      loading={isAddToMyRecipesLoading}
                    >
                      {isAddToMyRecipesLoading ? tAnsicht('hinzufuegenLaeuft') : currentUser ? tAnsicht('zuMeinenRezepten') : tAnsicht('anmeldenHinzufuegen')}
                    </Button>
                  )
                )}
              </div>

            <div className="recipe-title-row">
              <h1 className={`recipe-title${showStickyTitle && !cookingMode ? ' recipe-title--stuck' : ''}`} ref={titleRef}>{titel}</h1>
            </div>
            {titelUebersetzt && (
              <p className="recipe-title-original">
                <span lang={['de', 'en', 'fr'].includes(originalSprache) ? originalSprache : undefined}>
                  {tAnsicht('originalTitel', { titel: recipe.title })}
                </span>
              </p>
            )}
            {/* Hinweis „Automatisch übersetzt · Original anzeigen“: nur für Admins (Mehrsprachigkeit, 23.11.2026).
                Alle anderen sehen die Übersetzung ohne Hinweis und ohne Umschalter; „Original: …“ unter dem Titel bleibt. */}
            {uebersetzungVorhanden && isCurrentUserAdmin() && (
              <p className="recipe-translation-note">
                {zeigeOriginal ? tAnsicht('originalAngezeigt') : tAnsicht('automatischUebersetzt')}
                {' · '}
                <button type="button" className="recipe-translation-toggle" onClick={() => setZeigeOriginal((wert) => !wert)}>
                  {zeigeOriginal ? tAnsicht('uebersetzungAnzeigen') : tAnsicht('originalAnzeigen')}
                </button>
              </p>
            )}
            {!cookingMode && (
              <div
                className={`recipe-sticky-title${showStickyTitle ? ' recipe-sticky-title--visible' : ''}`}
                style={{ top: stickyTitleTop }}
                aria-hidden="true"
                title={titel}
                // Gehört zur Kopfzeile: Der Scrollbalken beginnt darunter, auch solange er noch ausgeblendet ist
                // (sonst spränge die Spur, wenn er beim Scrollen erscheint; Scrollbalken.js)
                data-scrollbalken-leiste="oben"
                data-scrollbalken-reservieren=""
              >
                <span className="recipe-sticky-title__text" data-title={titel} />
              </div>
            )}

            {hasMultipleVersions && (
              <div className="version-caption-row">
                <button
                  className="version-arrow"
                  onClick={handlePreviousVersion}
                  disabled={currentVersionIndex === 0}
                  title={tAnsicht('vorherigeVersion')}
                  aria-label={tAnsicht('vorherigeVersion')}
                >
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
                </button>
                <span className="version-caption">
                  {isRecipeVersion(recipe) ? tAnsicht('versionNummer', { nummer: versionNumber }) : tAnsicht('originalAngezeigt')}
                </span>
                <button
                  className="version-arrow"
                  onClick={handleNextVersion}
                  disabled={currentVersionIndex === allVersions.length - 1}
                  title={tAnsicht('naechsteVersion')}
                  aria-label={tAnsicht('naechsteVersion')}
                >
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
                </button>
              </div>
            )}

            {(authorName || formattedCreatedAt) && (
              <div className="author-date-caption">
                {authorName && tAnsicht('von', {
                  name: <FollowName key="autor" className="author-name" userId={recipe.authorId} name={authorName} />,
                })}
                {formattedCreatedAt && (
                  <span className="creation-date">
                    {authorName
                      ? ` ${tAnsicht('erstelltAmNachAutor', { datum: formattedCreatedAt })}`
                      : tAnsicht('erstelltAm', { datum: formattedCreatedAt })}
                  </span>
                )}
              </div>
            )}

            {cuisineDisplay && (
              <div className="recipe-cuisine-line">
                <span className="metadata-label metadata-label--hidden">{tAnsicht('kulinarik')}</span>
                <span className="metadata-value cuisine-badge">
                  {cuisineListSorted.map((cuisine, index) => {
                    const icon = getEffectiveCuisineIcon(cuisineIcons, cuisine, isDarkMode);
                    const isLast = index === cuisineListSorted.length - 1;
                    const nextHasIcon = !isLast && Boolean(
                      getEffectiveCuisineIcon(cuisineIcons, cuisineListSorted[index + 1], isDarkMode)
                    );
                    return (
                      <span key={`${cuisine}-${index}`} className="cuisine-badge-item">
                        {icon ? (
                          isBase64Image(icon)
                            ? <img src={icon} alt={listen.kulinarik(cuisine)} title={listen.kulinarik(cuisine)} className="cuisine-badge-icon-img" />
                            : <span title={listen.kulinarik(cuisine)} aria-label={listen.kulinarik(cuisine)}>{icon}</span>
                        ) : listen.kulinarik(cuisine)}
                        {!isLast && (nextHasIcon ? '  ' : ', ')}
                      </span>
                    );
                  })}
                </span>
              </div>
            )}

            <div className="recipe-metadata">
              {recipe.kochdauer && (
                <div className="metadata-item">
                  <span className="metadata-label metadata-label--hidden">{tAnsicht('zeit')}</span>
                  <span className="metadata-value">{tAnsicht('minuten', { anzahl: recipe.kochdauer })}</span>
                </div>
              )}

              {recipe.schwierigkeit && (
                <div className="metadata-item">
                  <span className="metadata-label metadata-label--hidden">{tAnsicht('schwierigkeit')}</span>
                  <span className="metadata-value difficulty-stars">
                    {[1, 2, 3, 4, 5].map((level) => (
                      <span
                        key={level}
                        className={`star ${recipe.schwierigkeit >= level ? 'filled' : 'empty'}`}
                      >
                        <StarIcon filled={recipe.schwierigkeit >= level} />
                      </span>
                    ))}
                  </span>
                </div>
              )}

              {hasRecipeIndexViewPermission && (
                <div className="metadata-item">
                  <span className="metadata-label">{tAnsicht('index')}</span>
                  <button
                    type="button"
                    className="metadata-value metadata-index-button"
                    onClick={() => setShowIndexDialog(true)}
                    aria-label={tAnsicht('indexDetails')}
                    disabled={computedSortIndex === null}
                  >
                    {computedSortIndex !== null ? Math.round(computedSortIndex) : '—'}
                  </button>
                </div>
              )}
              
              {/* Draft status - only visible to admins when activated */}
              {recipe.isPrivate && isCurrentUserAdmin() && (
                <div className="metadata-item draft-checkbox-container">
                  <span className="metadata-label">{tAnsicht('entwurf')}</span>
                  <label className="draft-checkbox-wrapper">
                    <input
                      type="checkbox"
                      checked={recipe.isPrivate}
                      onChange={handleToggleDraftStatus}
                      className="draft-checkbox"
                      aria-label={tAnsicht('alsEntwurf')}
                    />
                  </label>
                </div>
              )}

              {/* Nutrition icon */}
              {!isSharedView && (
                <div className="metadata-item">
                  <button
                    className="nutrition-metadata-btn"
                    style={{ visibility: buttonIconsLoaded ? 'visible' : 'hidden' }}
                    onClick={handleNutritionButtonClick}
                    disabled={recipe.naehrwerte?.calcPending}
                    title={nutritionButtonTitle}
                    aria-label={nutritionButtonTitle}
                  >
                    <span className="nutrition-icon">
                      {showNutritionRecalcIcon ? (
                        isBase64Image(nutritionRecalcIcon) ? (
                          <img src={nutritionRecalcIcon} alt={tAnsicht('naehrwerteNachkalkulieren')} />
                        ) : (
                          nutritionRecalcIcon
                        )
                      ) : hasNutritionValues ? (
                        isBase64Image(nutritionFilledIcon) ? (
                          <img src={nutritionFilledIcon} alt={tAnsicht('naehrwerte')} />
                        ) : (
                          nutritionFilledIcon
                        )
                      ) : (
                        isBase64Image(nutritionEmptyIcon) ? (
                          <img src={nutritionEmptyIcon} alt={tAnsicht('naehrwerteHinzufuegen')} />
                        ) : (
                          nutritionEmptyIcon
                        )
                      )}
                    </span>
                    {recipe.naehrwerte?.kalorien != null && (
                      <span className="nutrition-kcal-badge">{tAnsicht('kcal', { anzahl: Math.round(recipe.naehrwerte.kalorien / (recipe.portionen || 4)) })}</span>
                    )}
                    <span className="nutrition-label">
                      {recipe.naehrwerte?.calcPending ? tAnsicht('naehrwerteBerechnenLaeuft') : (hasNutritionValues ? null : tAnsicht('naehrwerteBerechnen'))}
                    </span>
                  </button>
                </div>
              )}

              {/* Source URL icon - shown when the recipe was imported via webimport and a source URL was saved */}
              {recipeSourceUrl && (
                <div className="metadata-item">
                  <a
                    className="source-url-metadata-btn"
                    style={{ visibility: buttonIconsLoaded ? 'visible' : 'hidden' }}
                    href={recipeSourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={tAnsicht('quelleOeffnen')}
                    aria-label={tAnsicht('quelleOeffnen')}
                  >
                    <span className="source-url-icon">
                      {isBase64Image(sourceUrlIcon) ? (
                        <img src={sourceUrlIcon} alt="" />
                      ) : (
                        sourceUrlIcon
                      )}
                    </span>
                    <span className="source-url-text">{tAnsicht('quelle')}</span>
                  </a>
                </div>
              )}
            </div>

            <WeinDazu
              recipe={recipe}
              currentUser={currentUser}
              isSharedView={isSharedView}
              icons={weinIcons}
            />

            <AblaufPruefen
              recipe={recipe}
              currentUser={currentUser}
              isSharedView={isSharedView}
            />

            <section className="recipe-section recipe-section--ingredients">
              <div className="section-header">
                <h2>{tAnsicht('zutatenFuer')}</h2>
                {recipe.portionen && (
                  <div className="serving-control">
                    <button
                      className="serving-btn"
                      onClick={() => {
                        if (servingLongPress.triggeredRef.current) {
                          servingLongPress.triggeredRef.current = false;
                          return;
                        }
                        applyServingStep(-1, 1);
                      }}
                      onMouseDown={() => servingLongPress.start(-1)}
                      onMouseUp={servingLongPress.end}
                      onMouseLeave={servingLongPress.end}
                      onTouchStart={() => servingLongPress.start(-1)}
                      onTouchEnd={servingLongPress.end}
                      onTouchCancel={servingLongPress.end}
                      disabled={currentServings <= 1}
                    >
                      -
                    </button>
                    <span className="serving-display">
                      {servingsText} {portionLabel}
                    </span>
                    <button
                      className="serving-btn"
                      onClick={() => {
                        if (servingLongPress.triggeredRef.current) {
                          servingLongPress.triggeredRef.current = false;
                          return;
                        }
                        applyServingStep(1, 1);
                      }}
                      onMouseDown={() => servingLongPress.start(1)}
                      onMouseUp={servingLongPress.end}
                      onMouseLeave={servingLongPress.end}
                      onTouchStart={() => servingLongPress.start(1)}
                      onTouchEnd={servingLongPress.end}
                      onTouchCancel={servingLongPress.end}
                    >
                      +
                    </button>
                  </div>
                )}
              </div>
              <ul className="ingredients-list">
                {anzeigeZutaten?.map((ingredient, index) =>
                  renderIngredient(ingredient, index)
                ) || <li>{tAnsicht('keineZutaten')}</li>}
              </ul>
            </section>

            <section className="recipe-section recipe-section--steps">
              <h2>{tAnsicht('zubereitungsschritte')}</h2>
              <ol className={`steps-list${istGegliedert(nummernDerSchritte) ? ' steps-list--gegliedert' : ''}`}>
                {anzeigeSchritte?.map((step, index) => {
                  // Handle both old string format and new object format
                  const item = typeof step === 'string'
                    ? { type: 'step', text: step }
                    : step;

                  // Render heading as non-numbered item (not counted in step sequence)
                  if (item.type === 'heading') {
                    return <li key={index} className="step-heading">{item.text}</li>;
                  }

                  // Signature-Satz: ohne Nummer, aber eingerückt wie die Schritte
                  // (zählt nicht mit)
                  if (signaturSchrittIndizes.has(index)) {
                    return <li key={index} className="step-signature">{item.text}</li>;
                  }

                  // Nummer steht am Schritt, damit Überschriften nicht mitzählen; ab zwei Überschriften 1.1, 1.2, 2.1
                  return <li key={index} {...schrittZeichen(nummernDerSchritte[index])}>{item.text}</li>;
                }) || <li>{tAnsicht('keineSchritte')}</li>}
              </ol>
            </section>

          </>
        )}
      </div>

      {showIndexDialog && sortIndexBreakdown && (
        <div className="index-dialog-overlay" onClick={() => setShowIndexDialog(false)}>
          <div
            className="index-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={tAnsicht('indexBerechnung')}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="index-dialog-header">
              <h2 className="index-dialog-title">{tAnsicht('indexBerechnung')}</h2>
              <button
                type="button"
                className="index-dialog-close"
                onClick={() => setShowIndexDialog(false)}
                aria-label={tAnsicht('indexDialogSchliessen')}
              >
                ×
              </button>
            </div>
            <ul className="index-dialog-list">
              <li><span>{tAnsicht('basiswert')}</span><strong>{formatSignedIndexValue(sortIndexBreakdown.baseValue)}</strong></li>
              <li><span>{tAnsicht('favoritenbonus')}</span><strong>{formatSignedIndexValue(sortIndexBreakdown.favoritenBonus)}</strong></li>
              <li><span>{tAnsicht('kochabstandsbonus')}</span><strong>{formatSignedIndexValue(sortIndexBreakdown.kochabstandsBonus)}</strong></li>
              <li><span>{tAnsicht('saisonbonus')}</span><strong>{formatSignedIndexValue(sortIndexBreakdown.saisonBonus)}</strong></li>
              <li><span>{tAnsicht('saisonbonusZutat')}</span><strong>{sortIndexBreakdown.saisonBonusIngredient || tAnsicht('keinePassendeZutat')}</strong></li>
              <li className="index-dialog-total"><span>{tAnsicht('gesamtindex')}</span><strong>{Math.round(formatIndexValue(sortIndexBreakdown.totalIndex))}</strong></li>
            </ul>
            <p className="index-dialog-note">{cookDistanceExplanation}</p>
            <p className="index-dialog-note">{tAnsicht('saisonHinweis')}</p>
          </div>
        </div>
      )}

      {showNutritionModal && (
        <NutritionModal
          recipe={recipe}
          allRecipes={allRecipes}
          onOpenLinkedRecipe={handleRecipeLinkClick}
          onClose={() => setShowNutritionModal(false)}
          onSave={handleSaveNutrition}
          currentUser={currentUser}
          onEnsureIngredientIDs={handleEnsureIngredientIDsForModal}
          nutritionReferenceRows={nutritionReferenceRows}
          onReloadNutritionReferences={reloadNutritionReferences}
          retryAutoCalculateToken={retryAutoCalculateToken}
          autoCalcIcon={nutritionEmptyIcon}
          manualSaveIcon={nutritionManualSaveIcon}
          portionUnits={portionUnits}
        />
      )}

      {ingredientMatchDialog && (
        <div className="ingredient-match-dialog-overlay" onClick={() => { setIngredientMatchDialog(null); setOpenIngredientInfoIndex(null); }}>
          <div
            className="ingredient-match-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={tNaehr('zuordnung')}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ingredient-match-dialog-header">
              <h2 className="ingredient-match-dialog-title">{tNaehr('zuordnungPruefen')}</h2>
              <button
                type="button"
                className="ingredient-match-dialog-close"
                onClick={() => { setIngredientMatchDialog(null); setOpenIngredientInfoIndex(null); }}
                aria-label={tNaehr('zuordnungSchliessen')}
              >
                ×
              </button>
            </div>
            <p className="ingredient-match-dialog-note">{tNaehr('zuordnungHinweis')}</p>
            {ingredientMatchDialog.errorMessage ? (
              <p className="ingredient-match-dialog-error">{ingredientMatchDialog.errorMessage}</p>
            ) : null}
            <ul className="ingredient-match-dialog-list">
              {ingredientMatchDialog.unresolved.map((entry) => {
                const isInfoOpen = openIngredientInfoIndex === entry.index;
                const wordInfo = isInfoOpen ? classifyIngredientWords(entry.ingredient) : null;
                return (
                  <li key={entry.index}>
                    <span className="ingredient-match-dialog-ingredient-text">
                      <span>{entry.ingredient}</span>
                      <button
                        type="button"
                        className="ingredient-info-trigger"
                        aria-label={tNaehr('erkennungDetails', { zutat: entry.ingredient })}
                        aria-expanded={isInfoOpen}
                        onClick={() => setOpenIngredientInfoIndex(isInfoOpen ? null : entry.index)}
                      >
                        ⓘ
                      </button>
                    </span>
                    {isInfoOpen && wordInfo && (
                      <dl className="ingredient-info-panel">
                        <div className="ingredient-info-row">
                          <dt>{tNaehr('menge')}</dt>
                          <dd>{wordInfo.amount ?? <span className="ingredient-info-none">—</span>}</dd>
                        </div>
                        <div className="ingredient-info-row">
                          <dt>{tNaehr('einheit')}</dt>
                          <dd>{wordInfo.unit ?? <span className="ingredient-info-none">—</span>}</dd>
                        </div>
                        <div className="ingredient-info-row">
                          <dt>{tNaehr('zutat')}</dt>
                          <dd>
                            {wordInfo.ingredientWords.length > 0
                              ? wordInfo.ingredientWords.join(' ')
                              : <span className="ingredient-info-none">—</span>}
                          </dd>
                        </div>
                        <div className="ingredient-info-row">
                          <dt>{tNaehr('ignoriert')}</dt>
                          <dd>
                            {wordInfo.ignoredWords.length > 0
                              ? wordInfo.ignoredWords.join(' ')
                              : <span className="ingredient-info-none">—</span>}
                          </dd>
                        </div>
                      </dl>
                    )}
                    <IngredientIDSelect
                      entry={entry}
                      value={ingredientMatchDialog.selections?.[entry.index]}
                      onChange={handleIngredientMatchSelectionChange}
                      nutritionReferenceRows={nutritionReferenceRows}
                      learnSynonymChecked={ingredientMatchDialog.learnSynonyms?.[entry.index]}
                      onLearnSynonymChange={handleIngredientMatchLearnChange}
                    />
                  </li>
                );
              })}
            </ul>
            <div className="ingredient-match-dialog-actions">
              <Button variant="secondary" onClick={() => { setIngredientMatchDialog(null); setOpenIngredientInfoIndex(null); }}>
                {tAllgemein('abbrechen')}
              </Button>
              <Button variant="primary" onClick={handleIngredientMatchConfirm}>
                {tNaehr('uebernehmenBerechnen')}
              </Button>
            </div>
          </div>
        </div>
      )}
      {showDeleteConfirm && (
        <ConfirmDialog
          title={tAnsicht('rezeptLoeschen')}
          message={tAnsicht('loeschenFrage', { titel })}
          onConfirm={handleDeleteConfirmed}
          onCancel={() => setShowDeleteConfirm(false)}
        />
      )}
      {showShoppingListModal && (
        <ShoppingListModal
          items={getShoppingListIngredients()}
          title={titel}
          onClose={() => setShowShoppingListModal(false)}
          person={einkaufPerson}
          listeId={einkaufListeId}
          portionen={{ vorgabe: allePortionen(recipe.portionen || 4, {}), gewaehlt: allePortionen(currentServings, linkedPortionCounts) }}
          wieZuletzt={portionenWieZuletzt ? `${servingsText} ${portionLabel}` : null}
          shareId={recipe.shareId}
          bringButtonIcon={bringButtonIcon}
          onEnableSharing={async () => {
            const sid = await enableRecipeSharing(recipe.id);
            setSelectedRecipe({ ...recipe, shareId: sid });
            return sid;
          }}
        />
      )}
      {showRatingModal && (
        <RatingModal
          recipeId={recipe.id}
          currentUser={currentUser}
          canDeleteRatings={currentUser?.deleteRating === true}
          onClose={() => setShowRatingModal(false)}
        />
      )}
      {showCookDateModal && currentUser && (
        <CookDateModal
          recipeId={recipe.id}
          currentUser={currentUser}
          allUsers={allUsers}
          recipeAuthorId={recipe.authorId}
          recipeCreatedAt={recipe.createdAt}
          recipeImage={rezeptHauptbildUrl(recipe, kategorieBilder)}
          timelineBubbleIcon={timelineBubbleIcon}
          timelineCookEventBubbleIcon={timelineCookEventBubbleIcon}
          timelineCookEventDefaultImage={timelineCookEventDefaultImage}
          followButtonIcon={followButtonIcon}
          canDeleteCookDates={currentUser?.deleteRating === true}
          prefillToday={cookDateModalPrefillToday}
          onClose={() => setShowCookDateModal(false)}
        />
      )}
      {showPortionSelector && linkedRecipes.length > 0 && (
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
              <div className="portion-selector-section-label">{tAnsicht('verlinkteRezepte')}</div>
              {linkedRecipes.map(linkedRecipe => {
                const current = linkedPortionCounts[linkedRecipe.id] ?? (linkedRecipe.portionen || 4);
                return (
                  <div key={linkedRecipe.id} className="portion-selector-item">
                    <span className="portion-selector-recipe-name">{zeigeTitel(linkedRecipe)}</span>
                    <div className="portion-selector-controls">
                      <button
                        className={`portion-selector-btn${portionMinusLongPressActiveId === linkedRecipe.id ? ' longpress-active' : ''}`}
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
                        onMouseDown={() => handlePortionMinusPressStart(linkedRecipe.id, () => setLinkedPortionCounts(prev => ({ ...prev, [linkedRecipe.id]: 0 })))}
                        onMouseUp={handlePortionMinusPressEnd}
                        onMouseLeave={handlePortionMinusPressEnd}
                        onTouchStart={() => handlePortionMinusPressStart(linkedRecipe.id, () => setLinkedPortionCounts(prev => ({ ...prev, [linkedRecipe.id]: 0 })))}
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
      {showAddRecipeSheet && (
        <CookingAddRecipeSheet
          currentRecipe={recipe}
          allRecipes={allRecipes}
          menu={menu}
          linkedRecipes={linkedRecipes}
          excludedIds={cookingSession.sessionRecipeIds}
          userId={currentUser?.id}
          isFull={!cookingSession.canAddRecipe(recipe.id)}
          onSelect={handleAddRecipeToSession}
          onClose={() => setShowAddRecipeSheet(false)}
        />
      )}
      {!cookingSession.isShared && (
        <CookingAlarmModal alarm={cookingSession.alarm} onStop={cookingSession.stopAlarm} />
      )}
      {(isMobile || isTablet || isMobileLandscape) && userCanDirectlyEdit && onEdit && !cookingMode && !showShoppingListModal && !showPortionSelector && (
        <button
          className={`edit-fab-button${editFabPressed ? ' pressed' : ''}${onVersionDescribeContinue ? ' version-describing' : ''}`}
          style={{ visibility: buttonIconsLoaded ? 'visible' : 'hidden' }}
          onClick={handleEditFabClick}
          onTouchStart={handleEditFabPressStart}
          onTouchEnd={handleEditFabPressEnd}
          onTouchCancel={handleEditFabPressEnd}
          onMouseDown={handleEditFabPressStart}
          onMouseUp={handleEditFabPressEnd}
          onMouseLeave={handleEditFabPressEnd}
          title={onVersionDescribeContinue ? tAnsicht('eigeneVersion') : tAnsicht('rezeptBearbeiten')}
          aria-label={onVersionDescribeContinue ? tAnsicht('eigeneVersion') : tAnsicht('rezeptBearbeiten')}
        >
          {onVersionDescribeContinue ? (
            // Versions-Beschreibung offen: gleiche Icon-Zustände wie der Versions-FAB bei fremden Rezepten.
            <span className="new-version-fab-icons">
              {versionFabIcons.map(({ state, icon }) => (
                <span
                  key={state}
                  className={`new-version-fab-icon${versionFabState === state ? ' active' : ''}`}
                  aria-hidden="true"
                >
                  {isBase64Image(icon) ? (
                    <img src={icon} alt="" className="button-icon-image" draggable="false" />
                  ) : (
                    icon
                  )}
                </span>
              ))}
            </span>
          ) : isBase64Image(editRecipeIcon) ? (
            <img src={editRecipeIcon} alt={tAllgemein('bearbeiten')} className="button-icon-image" draggable="false" />
          ) : (
            editRecipeIcon
          )}
        </button>
      )}
      {(isMobile || isTablet || isMobileLandscape) && userCanCreateVersion && !userCanDirectlyEdit && onCreateVersion && !cookingMode && (
        <button
          className={`new-version-fab-button${newVersionFabPressed ? ' pressed' : ''}${onVersionDescribeContinue ? ' version-describing' : ''}`}
          style={{ visibility: buttonIconsLoaded ? 'visible' : 'hidden' }}
          onClick={() => (onVersionDescribeContinue ? onVersionDescribeContinue() : onCreateVersion(recipe))}
          onTouchStart={() => setNewVersionFabPressed(true)}
          onTouchEnd={() => setNewVersionFabPressed(false)}
          onTouchCancel={() => setNewVersionFabPressed(false)}
          onMouseDown={() => setNewVersionFabPressed(true)}
          onMouseUp={() => setNewVersionFabPressed(false)}
          onMouseLeave={() => setNewVersionFabPressed(false)}
          title={tAnsicht('eigeneVersion')}
          aria-label={tAnsicht('eigeneVersion')}
        >
          <span className="new-version-fab-icons">
            {versionFabIcons.map(({ state, icon }) => (
              <span
                key={state}
                className={`new-version-fab-icon${versionFabState === state ? ' active' : ''}`}
                aria-hidden="true"
              >
                {isBase64Image(icon) ? (
                  <img src={icon} alt="" className="button-icon-image" draggable="false" />
                ) : (
                  icon
                )}
              </span>
            ))}
          </span>
        </button>
      )}
      {(isMobile || isTablet || isMobileLandscape) && userCanDelete && onDelete && !cookingMode && (
        <button
          className={`delete-fab-button${deleteFabPressed ? ' pressed' : ''}`}
          style={{ visibility: buttonIconsLoaded ? 'visible' : 'hidden' }}
          onClick={handleDelete}
          onTouchStart={() => setDeleteFabPressed(true)}
          onTouchEnd={() => setDeleteFabPressed(false)}
          onTouchCancel={() => setDeleteFabPressed(false)}
          onMouseDown={() => setDeleteFabPressed(true)}
          onMouseUp={() => setDeleteFabPressed(false)}
          onMouseLeave={() => setDeleteFabPressed(false)}
          title={tAnsicht('rezeptLoeschen')}
          aria-label={tAnsicht('rezeptLoeschen')}
        >
          {isBase64Image(deleteRecipeIcon) ? (
            <img src={deleteRecipeIcon} alt={tAllgemein('loeschen')} className="button-icon-image" draggable="false" />
          ) : (
            deleteRecipeIcon || <TrashIcon />
          )}
        </button>
      )}
      {(isMobile || isTablet || isMobileLandscape) && userCanResetThumbnail && !cookingMode && (
        <button
          className={`reset-thumbnail-fab-button${resetThumbnailFabPressed ? ' pressed' : ''}`}
          style={{ visibility: buttonIconsLoaded ? 'visible' : 'hidden' }}
          onClick={handleResetThumbnail}
          onTouchStart={() => setResetThumbnailFabPressed(true)}
          onTouchEnd={() => setResetThumbnailFabPressed(false)}
          onTouchCancel={() => setResetThumbnailFabPressed(false)}
          onMouseDown={() => setResetThumbnailFabPressed(true)}
          onMouseUp={() => setResetThumbnailFabPressed(false)}
          onMouseLeave={() => setResetThumbnailFabPressed(false)}
          disabled={resetThumbnailLoading}
          title={tAnsicht('thumbnailZuruecksetzenTitel')}
          aria-label={tAnsicht('thumbnailZuruecksetzenTitel')}
        >
          {resetThumbnailLoading ? '…' : (
            isBase64Image(resetThumbnailIcon) ? (
              <img src={resetThumbnailIcon} alt={tAnsicht('thumbnailLoeschen')} className="button-icon-image" draggable="false" />
            ) : (
              resetThumbnailIcon
            )
          )}
        </button>
      )}
    </div>
  );
}

export default RecipeDetail;
