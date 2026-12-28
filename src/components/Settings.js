import React, { useState, useEffect, useRef, useCallback } from 'react';
import StarIcon from './icons/StarIcon';
import { defaultIcon } from '../utils/defaultButtonIcons';
import PencilIcon from './icons/PencilIcon';
import ArrowVerticalIcon from './icons/ArrowVerticalIcon';
import RowIconButton from './RowIconButton';
import TrashIcon from './icons/TrashIcon';
import './Settings.css';
import useInlineRename from '../hooks/useInlineRename';
import { addCuisineType, removeCuisineType, renameCuisineType, addCuisineGroup, removeCuisineGroup, addChildToGroup, removeChildFromGroup } from '../utils/cuisineListOps';
import { getCustomLists, saveCustomLists, clearSettingsCache, resetCustomLists, renameCuisineTypeIcon, deleteCuisineTypeIcon, getHeaderSlogan, saveHeaderSlogan, getSloganUebersetzungen, saveSloganUebersetzungen, DEFAULT_SLOGAN, getFaviconImage, saveFaviconImage, getFaviconText, saveFaviconText, getAppLogoImage, saveAppLogoImage, getAppLogoImageUrl, saveAppLogoImageUrl, getButtonIcons, saveButtonIcon, DEFAULT_BUTTON_ICONS, getTimelineCookEventDefaultImage, saveTimelineCookEventDefaultImage, getAIRecipePrompt, saveAIRecipePrompt, resetAIRecipePrompt, getAIRecipePromptHistory, DEFAULT_AI_RECIPE_PROMPT, getTileSizePreference, saveTileSizePreference, applyTileSizePreference, TILE_SIZE_SMALL, TILE_SIZE_MEDIUM, TILE_SIZE_LARGE, getDarkModeMode, saveDarkModePreference, applyDarkModePreference, getSortSettings, saveSortSettings, DEFAULT_TRENDING_DAYS, DEFAULT_TRENDING_MIN_VIEWS, DEFAULT_NEW_RECIPE_DAYS, DEFAULT_RATING_MIN_VOTES, getStatusValiditySettings, saveStatusValiditySettings, getGroupStatusThresholds, saveGroupStatusThresholds, DEFAULT_GROUP_THRESHOLD_KANDIDAT_MIN_KANDIDAT, DEFAULT_GROUP_THRESHOLD_KANDIDAT_MAX_ARCHIV, DEFAULT_GROUP_THRESHOLD_ARCHIV_MIN_ARCHIV, DEFAULT_GROUP_THRESHOLD_ARCHIV_MAX_KANDIDAT, getMaxKandidatenSchwelle, saveMaxKandidatenSchwelle, getStartseitenKandidatenLeertext, saveStartseitenKandidatenLeertext, DEFAULT_STARTSEITEN_KANDIDATEN_LEERTEXT, getAlltagsklassikerLeertext, saveAlltagsklassikerLeertext, DEFAULT_ALLTAGSKLASSIKER_LEERTEXT, getInspirationListSettings, saveInspirationListSettings, DEFAULT_INSPIRATION_LIST_NAME, DEFAULT_INSPIRATION_LIST_DESCRIPTION, DEFAULT_INSPIRATION_TARGET_LIST_NAME, DEFAULT_INSPIRATION_TARGET_LIST_DESCRIPTION } from '../utils/customLists';
import { getOnboardingTestmodeActive, saveOnboardingTestmodeActive } from '../utils/onboardingSettings';
import { renameMealCategoryInImages, removeMealCategoryFromImages } from '../utils/categoryImages';
import PrintFormatsSettings from './print/PrintFormatsSettings';
import { invalidateUnitsCache } from '../utils/ingredientUtils';
import { isCurrentUserAdmin, ROLES, getRolePermissions, canManageSeasonMatrix, canManageDrinkWeights } from '../utils/userManagement';
import UserManagement from './UserManagement';
import { fileToBase64, compressImage } from '../utils/imageUtils';
import { applyFaviconSettings } from '../utils/faviconUtils';
import { uploadAppLogoToStorage, deleteAppLogoFromStorage } from '../utils/storageUtils';
import { addFaq, updateFaq, deleteFaq, subscribeToFaqs, importFaqsFromMarkdown } from '../utils/faqFirestore';
import SeasonMatrixTab from './SeasonMatrixTab';
import NutritionReferenceTab from './NutritionReferenceTab';
import DrinkWeightsTab from './DrinkWeightsTab';
import ButtonIconsAdminTab from './ButtonIconsAdminTab';
import DiscoverTopicsTab from './DiscoverTopicsTab';
import { downloadRecipesKeywordCsv } from '../utils/recipeKeywordsCsv';
import DeleteRowButton from './DeleteRowButton';
import LoeschZeile, { LOESCH_KNOPF } from './LoeschZeile';
import Button from './Button';
import UebersetzungBackfill from './UebersetzungBackfill';
import ListenUebersetzungen from './ListenUebersetzungen';
import { sloganUebersetzungenZumSpeichern } from '../i18n/slogan';
import kopfzeileTexte from '../i18n/texte/kopfzeile';
import { trageInhaltUebersetzungenNach, trageTextUebersetzungenNach, trageTitelUebersetzungenNach } from '../utils/uebersetzungCallables';
import { trageAblaufprofileNach } from '../utils/ablaufprofil/callables';
import UndoSnackbar from './UndoSnackbar';
import useUndoableDelete from '../hooks/useUndoableDelete';
import useSwipeToDelete from '../hooks/useSwipeToDelete';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  TouchSensor,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

const DRAGGING_OPACITY = 0.5;

function getSortableItemStyle(transform, transition, isDragging) {
  return {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? DRAGGING_OPACITY : 1,
  };
}

function SortableListItem({
  id,
  label,
  onRemove,
  onRename,
  placeholderColumn,
  placeholderColumnTitle = 'Bild – folgt in Kürze',
}) {
  const { isEditing, editValue, setEditValue, start, confirm, onKeyDown } = useInlineRename(label, onRename);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = getSortableItemStyle(transform, transition, isDragging);

  return (
    <LoeschZeile ref={setNodeRef} style={style} name={label} onRemove={onRemove} gesperrt={isEditing || isDragging} className={isDragging ? 'dragging' : ''}>
      <button
        type="button"
        className="drag-handle"
        {...attributes}
        {...listeners}
        aria-label="Verschieben"
      >
        ⋮⋮
      </button>
      {isEditing ? (
        <input
          type="text"
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onBlur={confirm}
          onKeyDown={onKeyDown}
          autoFocus
          className="list-item-edit-input"
        />
      ) : (
        <span>{label}</span>
      )}
      {placeholderColumn && !isEditing && (
        <div className="list-item-icon-group">
          <span className="list-item-column-placeholder" title={placeholderColumnTitle} aria-label={`${placeholderColumnTitle} (${label})`}><img src={defaultIcon('image')} alt="" width="16" height="16" /></span>
        </div>
      )}
      {onRename && !isEditing && (
        <RowIconButton label={`${label} umbenennen`} onClick={start}><PencilIcon /></RowIconButton>
      )}
    </LoeschZeile>
  );
}

// Unified "Einheiten" table (Maßeinheiten, Portionseinheiten, Gebindeeinheiten,
// Getränkeeinheiten) - see UnitTableRow/NewUnitRow below. Storage stays split
// across lists.units (flat strings) and lists.{portion,package,drink}Units
// ({id, singular, plural}) so every other part of the app that already reads
// those four lists keeps working unchanged; only the Settings UI merges them
// into one table with a per-row "Art" column.
const UNIT_ROW_TYPE_OPTIONS = [
  { value: 'unit', label: 'Maßeinheit' },
  { value: 'portion', label: 'Portionseinheit' },
  { value: 'package', label: 'Gebindeeinheit' },
  { value: 'drink', label: 'Getränkeeinheit' },
];

function slugifyUnitId(value) {
  return value.toLowerCase().replace(/\s+/g, '-');
}

function UnitTableRow({ row, isDeleteVisible, onDeleteVisibleChange, onFieldChange, onTypeChange, onDelete }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: row.key });
  const { offset, isDeleteVisible: swipeVisible, reset, handlers } = useSwipeToDelete({
    isDeleteVisible,
    onDeleteVisibleChange,
  });

  const style = getSortableItemStyle(transform, transition, isDragging);
  const contentStyle = {
    transform: `translateX(${offset}px)`,
    transition: isDragging ? transition : 'transform 0.15s ease',
  };
  const rowLabel = row.singular || 'Einheit';

  const handleSwipeDeleteClick = () => {
    onDelete();
    reset();
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`ut-row${isDragging ? ' ut-dragging' : ''}${offset < 0 ? ' ut-swipe-active' : ''}`}
    >
      <div className="swipe-delete-background" aria-hidden={!swipeVisible}>
        {swipeVisible && (
          <button
            type="button"
            className="swipe-delete-action"
            onClick={handleSwipeDeleteClick}
            aria-label={`${rowLabel} entfernen`}
          >
            <span className="swipe-delete-icon-text"><TrashIcon /></span>
          </button>
        )}
      </div>
      <div className="ut-row-content delete-row-hover-target" style={contentStyle} {...handlers}>
        <button type="button" className="ut-drag-handle" {...attributes} {...listeners} aria-label={`${rowLabel} verschieben`}>⠿</button>
        <input
          type="text"
          className="ut-cell-input"
          value={row.singular}
          onChange={(e) => onFieldChange(row, 'singular', e.target.value)}
          aria-label={`Name (Singular) – ${rowLabel}`}
        />
        <input
          type="text"
          className="ut-cell-input"
          value={row.plural}
          onChange={(e) => onFieldChange(row, 'plural', e.target.value)}
          disabled={row.type === 'unit'}
          placeholder={row.type === 'unit' ? '–' : ''}
          aria-label={`Name (Plural) – ${rowLabel}`}
        />
        <select
          className="ut-cell-select"
          value={row.type}
          onChange={(e) => onTypeChange(row, e.target.value)}
          aria-label={`Art – ${rowLabel}`}
        >
          {UNIT_ROW_TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
        <DeleteRowButton itemName={rowLabel} onClick={onDelete} className="ut-row-delete-btn" />
      </div>
    </div>
  );
}

function NewUnitRow({ type, singular, plural, onTypeChange, onSingularChange, onPluralChange, onAdd }) {
  return (
    <div className="ut-new-row">
      <input
        type="text"
        className="ut-cell-input"
        value={singular}
        onChange={(e) => onSingularChange(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && onAdd()}
        placeholder="Singular (z.B. Flasche)"
        aria-label="Neue Einheit – Singular"
      />
      <input
        type="text"
        className="ut-cell-input"
        value={plural}
        onChange={(e) => onPluralChange(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && onAdd()}
        placeholder={type === 'unit' ? '– (nicht benötigt)' : 'Plural (z.B. Flaschen)'}
        disabled={type === 'unit'}
        aria-label="Neue Einheit – Plural"
      />
      <select
        className="ut-cell-select"
        value={type}
        onChange={(e) => onTypeChange(e.target.value)}
        aria-label="Neue Einheit – Art"
      >
        {UNIT_ROW_TYPE_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
      <Button onClick={onAdd}>Hinzufügen</Button>
    </div>
  );
}

const STATUS_VALIDITY_HINT = 'Nach X Tagen erscheint das Rezept wieder im Stack. Leer = kein Ablaufdatum.';

/**
 * Renders text with **bold** markdown syntax as <strong> elements.
 */
function renderBoldText(text) {
  if (!text) return null;
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    return part;
  });
}

// Titel eines Kochschule-Eintrags ohne Fett-Markierung (**…**), für Tooltip und Snackbar.
const faqDisplayName = (faq) => (faq.title || 'Kochschule-Eintrag').replace(/\*\*/g, '');

function Settings({ onBack, currentUser, allUsers = [], allRecipes = [], onUpdateRecipe }) {
  const [lists, setLists] = useState({
    cuisineTypes: [],
    cuisineGroups: [],
    cuisineIcons: {},
    mealCategories: [],
    units: [],
    portionUnits: [],
    packageUnits: [],
    drinkUnits: [],
    conversionTable: [],
    customUnits: []
  });
  const [newCuisine, setNewCuisine] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newCustomUnit, setNewCustomUnit] = useState('');
  const [newUnitRowType, setNewUnitRowType] = useState('unit');
  const [newUnitRowSingular, setNewUnitRowSingular] = useState('');
  const [newUnitRowPlural, setNewUnitRowPlural] = useState('');
  const [unitRowDeleteVisibleKey, setUnitRowDeleteVisibleKey] = useState(null);
  const unitRowUndo = useUndoableDelete();
  const listUndo = useUndoableDelete();
  const faqUndo = useUndoableDelete();
  const [newConversionIngredient, setNewConversionIngredient] = useState('');
  const [newConversionUnit, setNewConversionUnit] = useState('');
  const [newConversionGrams, setNewConversionGrams] = useState('');
  const [newConversionMl, setNewConversionMl] = useState('');
  const [headerSlogan, setHeaderSlogan] = useState('');
  // Übersetzungen des Slogans (Mehrsprachigkeit, src/i18n/slogan.js). sloganQuelle ist der deutsche
  // Slogan, zu dem sie gehören; wer eine Übersetzung bearbeitet, übersetzt den aktuellen Slogan.
  const [sloganEn, setSloganEn] = useState('');
  const [sloganFr, setSloganFr] = useState('');
  const [sloganQuelle, setSloganQuelle] = useState('');
  const [activeTab, setActiveTab] = useState(currentUser?.role === ROLES.MODERATOR ? 'lists' : 'general'); // 'general', 'lists', 'druck', or 'users'
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const isAdmin = isCurrentUserAdmin();
  const isModerator = currentUser?.role === ROLES.MODERATOR;

  // New cuisine group state (for adding a new parent group)
  const [newGroupName, setNewGroupName] = useState('');

  // Pending renames for cuisine types and meal categories (to propagate to recipes on save)
  const [pendingCuisineRenames, setPendingCuisineRenames] = useState([]);
  const [pendingCategoryRenames, setPendingCategoryRenames] = useState([]);
  // Pending deletes for cuisine types and meal categories (to propagate to recipes on save)
  const [pendingCuisineDeletes, setPendingCuisineDeletes] = useState([]);
  const [pendingCategoryDeletes, setPendingCategoryDeletes] = useState([]);
  
  // Favicon state
  const [faviconImage, setFaviconImage] = useState(null);
  const [faviconText, setFaviconText] = useState('');
  const [uploadingFavicon, setUploadingFavicon] = useState(false);

  // App logo state
  const [appLogoImage, setAppLogoImage] = useState(null);
  const [appLogoImageUrl, setAppLogoImageUrl] = useState(null);
  const [uploadingAppLogo, setUploadingAppLogo] = useState(false);

  // Timeline cook event default image state
  const [timelineCookEventDefaultImage, setTimelineCookEventDefaultImage] = useState(null);
  const [uploadingTimelineCookEventDefaultImage, setUploadingTimelineCookEventDefaultImage] = useState(false);

  // AI recipe prompt state
  const [aiPrompt, setAiPrompt] = useState(DEFAULT_AI_RECIPE_PROMPT);
  const [aiPromptHistory, setAiPromptHistory] = useState([]);

  // FAQ state
  const [faqs, setFaqs] = useState([]);
  const [faqForm, setFaqForm] = useState({ title: '', description: '', screenshot: null, level: 1, adminOnly: false, showOnDesktop: true, showOnMobile: true });
  const [editingFaqId, setEditingFaqId] = useState(null);
  const [uploadingFaqScreenshot, setUploadingFaqScreenshot] = useState(false);
  const [savingFaq, setSavingFaq] = useState(false);
  const [importingFaq, setImportingFaq] = useState(false);
  const [faqSelectedIds, setFaqSelectedIds] = useState([]);

  // Tile size state
  const [tileSize, setTileSize] = useState(getTileSizePreference);

  // Dark mode state ('light' | 'dark' | 'auto')
  const [darkMode, setDarkMode] = useState(getDarkModeMode);

  // Sort/filter settings state
  const [trendingDays, setTrendingDays] = useState(DEFAULT_TRENDING_DAYS);
  const [trendingMinViews, setTrendingMinViews] = useState(DEFAULT_TRENDING_MIN_VIEWS);
  const [newRecipeDays, setNewRecipeDays] = useState(DEFAULT_NEW_RECIPE_DAYS);
  const [ratingMinVotes, setRatingMinVotes] = useState(DEFAULT_RATING_MIN_VOTES);

  // Status validity settings for Tagesmenü swipe flags ('' = permanent, positive integer string = days)
  const [statusValidityDaysKandidat, setStatusValidityDaysKandidat] = useState('');
  const [statusValidityDaysGeparkt, setStatusValidityDaysGeparkt] = useState('');
  const [statusValidityDaysArchiv, setStatusValidityDaysArchiv] = useState('');

  // Group status thresholds for shared status determination in interactive lists (0–100)
  const [groupThresholdKandidatMinKandidat, setGroupThresholdKandidatMinKandidat] = useState(DEFAULT_GROUP_THRESHOLD_KANDIDAT_MIN_KANDIDAT);
  const [groupThresholdKandidatMaxArchiv, setGroupThresholdKandidatMaxArchiv] = useState(DEFAULT_GROUP_THRESHOLD_KANDIDAT_MAX_ARCHIV);
  const [groupThresholdArchivMinArchiv, setGroupThresholdArchivMinArchiv] = useState(DEFAULT_GROUP_THRESHOLD_ARCHIV_MIN_ARCHIV);
  const [groupThresholdArchivMaxKandidat, setGroupThresholdArchivMaxKandidat] = useState(DEFAULT_GROUP_THRESHOLD_ARCHIV_MAX_KANDIDAT);

  // Maximum candidate score threshold for ending the swipe stack early ('' = disabled)
  const [maxKandidatenSchwelle, setMaxKandidatenSchwelle] = useState('');

  // Configurable empty-state text for the Gemeinsame Kandidaten carousel on the Startseite
  const [startseitenKandidatenLeertext, setStartseitenKandidatenLeertext] = useState(DEFAULT_STARTSEITEN_KANDIDATEN_LEERTEXT);

  // Configurable empty-state text for the Alltagsklassiker carousel on the Startseite
  const [alltagsklassikerLeertext, setAlltagsklassikerLeertext] = useState(DEFAULT_ALLTAGSKLASSIKER_LEERTEXT);

  // Configurable names and descriptions for the lists created by "Inspirationssammlung anlegen"
  const [inspirationListName, setInspirationListName] = useState(DEFAULT_INSPIRATION_LIST_NAME);
  const [inspirationListDescription, setInspirationListDescription] = useState(DEFAULT_INSPIRATION_LIST_DESCRIPTION);
  const [inspirationTargetListName, setInspirationTargetListName] = useState(DEFAULT_INSPIRATION_TARGET_LIST_NAME);
  const [inspirationTargetListDescription, setInspirationTargetListDescription] = useState(DEFAULT_INSPIRATION_TARGET_LIST_DESCRIPTION);
  const inspirationListDescriptionRef = useRef(null);
  const inspirationTargetListDescriptionRef = useRef(null);

  // Role permissions state (for abortCalc and editLists permission checks)
  const [rolePermissions, setRolePermissions] = useState(null);
  const [onboardingTestmodeActive, setOnboardingTestmodeActive] = useState(false);

  // Whether the current user can rename cuisine types and meal categories
  const canEditLists = isAdmin || rolePermissions?.[currentUser?.role]?.editLists === true;
  const canAccessSeasonMatrix = canManageSeasonMatrix(currentUser);
  const canAccessDrinkWeights = canManageDrinkWeights(currentUser);

  const resizeInspirationTextarea = useCallback((textarea) => {
    if (!textarea) return;
    textarea.style.height = 'auto';
    textarea.style.height = `${textarea.scrollHeight}px`;
  }, []);

  // Cleanup timeout on unmount
  useEffect(() => {
    const loadSettings = async () => {
      const lists = await getCustomLists();
      const slogan = await getHeaderSlogan();
      const sloganUebersetzungen = await getSloganUebersetzungen();
      const faviconImg = await getFaviconImage();
      const faviconTxt = await getFaviconText();
      const appLogoImg = await getAppLogoImage();
      const appLogoUrl = await getAppLogoImageUrl();
      const timelineCookEventImg = await getTimelineCookEventDefaultImage();
      const aiRecipePrompt = await getAIRecipePrompt();
      const aiRecipePromptHistory = await getAIRecipePromptHistory();
      const sortSettings = await getSortSettings();
      const statusValidity = await getStatusValiditySettings();
      const groupThresholds = await getGroupStatusThresholds();
      const maxSchwelle = await getMaxKandidatenSchwelle();
      const kandidatenLeertext = await getStartseitenKandidatenLeertext();
      const alltagsklassikerLeertextValue = await getAlltagsklassikerLeertext();
      const inspirationSettings = await getInspirationListSettings();
      const onboardingTestmode = await getOnboardingTestmodeActive();
      
      setLists(lists);
      setHeaderSlogan(slogan);
      setSloganEn(sloganUebersetzungen?.en || '');
      setSloganFr(sloganUebersetzungen?.fr || '');
      setSloganQuelle(sloganUebersetzungen?.quelle || '');
      setFaviconImage(faviconImg);
      setFaviconText(faviconTxt);
      setAppLogoImage(appLogoImg);
      setAppLogoImageUrl(appLogoUrl);
      setTimelineCookEventDefaultImage(timelineCookEventImg);
      setAiPrompt(aiRecipePrompt);
      setAiPromptHistory(aiRecipePromptHistory);
      setTrendingDays(sortSettings.trendingDays);
      setTrendingMinViews(sortSettings.trendingMinViews);
      setNewRecipeDays(sortSettings.newRecipeDays);
      setRatingMinVotes(sortSettings.ratingMinVotes);
      setStatusValidityDaysKandidat(statusValidity.statusValidityDaysKandidat != null ? String(statusValidity.statusValidityDaysKandidat) : '');
      setStatusValidityDaysGeparkt(statusValidity.statusValidityDaysGeparkt != null ? String(statusValidity.statusValidityDaysGeparkt) : '');
      setStatusValidityDaysArchiv(statusValidity.statusValidityDaysArchiv != null ? String(statusValidity.statusValidityDaysArchiv) : '');
      setGroupThresholdKandidatMinKandidat(groupThresholds.groupThresholdKandidatMinKandidat);
      setGroupThresholdKandidatMaxArchiv(groupThresholds.groupThresholdKandidatMaxArchiv);
      setGroupThresholdArchivMinArchiv(groupThresholds.groupThresholdArchivMinArchiv);
      setGroupThresholdArchivMaxKandidat(groupThresholds.groupThresholdArchivMaxKandidat);
      setMaxKandidatenSchwelle(maxSchwelle != null ? String(maxSchwelle) : '');
      setStartseitenKandidatenLeertext(kandidatenLeertext);
      setAlltagsklassikerLeertext(alltagsklassikerLeertextValue);
      setInspirationListName(inspirationSettings.inspirationListName);
      setInspirationListDescription(inspirationSettings.inspirationListDescription);
      setInspirationTargetListName(inspirationSettings.inspirationTargetListName);
      setInspirationTargetListDescription(inspirationSettings.inspirationTargetListDescription);
      setOnboardingTestmodeActive(onboardingTestmode);
    };
    loadSettings();
  }, []);

  // Load role permissions for abortCalc check
  useEffect(() => {
    getRolePermissions().then(setRolePermissions);
  }, []);

  useEffect(() => {
    resizeInspirationTextarea(inspirationListDescriptionRef.current);
    resizeInspirationTextarea(inspirationTargetListDescriptionRef.current);
  }, [inspirationListDescription, inspirationTargetListDescription, resizeInspirationTextarea]);

  // Subscribe to FAQs for real-time updates
  useEffect(() => {
    const unsubscribe = subscribeToFaqs((faqList) => {
      setFaqs(faqList);
    });
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  // FAQ handlers
  const handleFaqScreenshotUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploadingFaqScreenshot(true);
    try {
      const base64 = await fileToBase64(file);
      const compressed = await compressImage(base64, 800, 600, 0.8);
      setFaqForm(prev => ({ ...prev, screenshot: compressed }));
    } catch (error) {
      alert(error.message);
    } finally {
      setUploadingFaqScreenshot(false);
    }
  };

  const handleSaveFaq = async () => {
    if (!faqForm.title.trim()) {
      alert('Bitte gib einen Titel für den Kochschule-Eintrag ein.');
      return;
    }
    setSavingFaq(true);
    try {
      if (editingFaqId) {
        await updateFaq(editingFaqId, {
          title: faqForm.title.trim(),
          description: faqForm.description.trim(),
          screenshot: faqForm.screenshot || null,
          level: faqForm.level ?? 1,
          adminOnly: faqForm.adminOnly ?? false,
          showOnDesktop: faqForm.showOnDesktop ?? true,
          showOnMobile: faqForm.showOnMobile ?? true
        });
      } else {
        await addFaq({
          title: faqForm.title.trim(),
          description: faqForm.description.trim(),
          screenshot: faqForm.screenshot || null,
          level: faqForm.level ?? 1,
          adminOnly: faqForm.adminOnly ?? false,
          showOnDesktop: faqForm.showOnDesktop ?? true,
          showOnMobile: faqForm.showOnMobile ?? true,
          order: faqs.length
        });
      }
      setFaqForm({ title: '', description: '', screenshot: null, level: 1, adminOnly: false, showOnDesktop: true, showOnMobile: true });
      setEditingFaqId(null);
    } catch (error) {
      alert('Fehler beim Speichern des Kochschule-Eintrags: ' + error.message);
    } finally {
      setSavingFaq(false);
    }
  };

  const handleEditFaq = (faq) => {
    setEditingFaqId(faq.id);
    setFaqForm({ title: faq.title || '', description: faq.description || '', screenshot: faq.screenshot || null, level: faq.level ?? 1, adminOnly: faq.adminOnly ?? false, showOnDesktop: faq.showOnDesktop ?? true, showOnMobile: faq.showOnMobile ?? true });
  };

  // Löschen wirkt sofort mit Rückgängig (AGENTS.md, Löschaktionen; Tech-Check D6): Der
  // Eintrag verschwindet aus der Liste, gelöscht wird in Firestore erst nach Ablauf des
  // Rückgängig-Fensters (useUndoableDelete; beim Verlassen der Ansicht sofort).
  const handleDeleteFaq = (faq) => {
    faqUndo.scheduleDelete({
      key: faq.id,
      message: `„${faqDisplayName(faq)}" entfernt`,
      onConfirm: async () => {
        try {
          await deleteFaq(faq.id);
        } catch (error) {
          alert('Fehler beim Löschen des Kochschule-Eintrags: ' + error.message);
        }
      },
      onUndo: () => {},
    });
    if (editingFaqId === faq.id) {
      setEditingFaqId(null);
      setFaqForm({ title: '', description: '', screenshot: null, level: 1, adminOnly: false, showOnDesktop: true, showOnMobile: true });
    }
    setFaqSelectedIds(prev => prev.filter(id => id !== faq.id));
  };

  const handleCancelFaqEdit = () => {
    setEditingFaqId(null);
    setFaqForm({ title: '', description: '', screenshot: null, level: 1, adminOnly: false, showOnDesktop: true, showOnMobile: true });
  };

  const handleFaqIndent = async (delta) => {
    const updates = faqSelectedIds.map(id => {
      const faq = faqs.find(f => f.id === id);
      if (!faq) return null;
      const newLevel = Math.max(0, (faq.level ?? 1) + delta);
      return updateFaq(id, { level: newLevel });
    }).filter(Boolean);
    await Promise.all(updates);
  };

  const handleFaqMoveUp = async (faqId) => {
    const index = faqs.findIndex(f => f.id === faqId);
    if (index <= 0) return;
    const faq = faqs[index];
    const prevFaq = faqs[index - 1];
    await Promise.all([
      updateFaq(faq.id, { order: prevFaq.order ?? (index - 1) }),
      updateFaq(prevFaq.id, { order: faq.order ?? index })
    ]);
  };

  const handleFaqMoveDown = async (faqId) => {
    const index = faqs.findIndex(f => f.id === faqId);
    if (index < 0 || index >= faqs.length - 1) return;
    const faq = faqs[index];
    const nextFaq = faqs[index + 1];
    await Promise.all([
      updateFaq(faq.id, { order: nextFaq.order ?? (index + 1) }),
      updateFaq(nextFaq.id, { order: faq.order ?? index })
    ]);
  };

  const handleImportFaqFromMd = async () => {
    if (!window.confirm('Möchtest du alle FAQ-Einträge aus der FAQ.md importieren? Bereits vorhandene Einträge bleiben erhalten.')) return;
    setImportingFaq(true);
    try {
      const response = await fetch(process.env.PUBLIC_URL + '/FAQ.md', { cache: 'no-cache' });
      if (!response.ok) throw new Error('FAQ.md konnte nicht geladen werden.');
      const text = await response.text();
      const count = await importFaqsFromMarkdown(text, faqs);
      alert(`${count} FAQ-Einträge erfolgreich importiert.`);
    } catch (error) {
      alert('Fehler beim Import: ' + error.message);
    } finally {
      setImportingFaq(false);
    }
  };

  /**
   * Propagate renames of a recipe field (kulinarik or speisekategorie) to all affected recipes.
   * @param {Array<{from: string, to: string}>} renames - Pending renames
   * @param {string} field - Recipe field name ('kulinarik' or 'speisekategorie')
   * @param {Function} clearRenames - State setter to clear the pending renames
   */
  const propagateRenames = async (renames, field, clearRenames) => {
    const effective = renames.filter(r => r.from !== r.to);
    if (effective.length === 0 || !onUpdateRecipe) return;
    const recipesToUpdate = allRecipes.filter(recipe => {
      const values = Array.isArray(recipe[field])
        ? recipe[field]
        : recipe[field] ? [recipe[field]] : [];
      return effective.some(({ from }) => values.includes(from));
    });
    for (const recipe of recipesToUpdate) {
      const values = Array.isArray(recipe[field])
        ? recipe[field]
        : recipe[field] ? [recipe[field]] : [];
      const updated = values.map(v => {
        const rename = effective.find(r => r.from === v);
        return rename ? rename.to : v;
      });
      await onUpdateRecipe(recipe.id, { [field]: updated });
    }
    clearRenames([]);
  };

  /**
   * Propagate deletions of a recipe field (kulinarik or speisekategorie) to all affected recipes.
   * @param {Array<string>} deletes - Names of items that were deleted
   * @param {string} field - Recipe field name ('kulinarik' or 'speisekategorie')
   * @param {Function} clearDeletes - State setter to clear the pending deletes
   */
  const propagateDeletes = async (deletes, field, clearDeletes) => {
    if (deletes.length === 0 || !onUpdateRecipe) return;
    const recipesToUpdate = allRecipes.filter(recipe => {
      const values = Array.isArray(recipe[field])
        ? recipe[field]
        : recipe[field] ? [recipe[field]] : [];
      return deletes.some(d => values.includes(d));
    });
    for (const recipe of recipesToUpdate) {
      const values = Array.isArray(recipe[field])
        ? recipe[field]
        : recipe[field] ? [recipe[field]] : [];
      const updated = values.filter(v => !deletes.includes(v));
      await onUpdateRecipe(recipe.id, { [field]: updated });
    }
    clearDeletes([]);
  };

  const sloganJetzt = (headerSlogan || '').trim();
  const sloganUebersetzungVeraltet = Boolean(
    (sloganEn.trim() || sloganFr.trim()) && sloganQuelle.trim() && sloganQuelle.trim() !== sloganJetzt
  );
  const istStandardSlogan = sloganJetzt === DEFAULT_SLOGAN;
  const aendereSloganUebersetzung = (setzen) => (event) => {
    setzen(event.target.value);
    setSloganQuelle(headerSlogan);
  };

  const handleSave = async () => {
    try {
      await saveCustomLists(lists);
      saveHeaderSlogan(headerSlogan);
      // Veraltete Übersetzungen behalten ihre alte Quelle und erscheinen erst nach Anpassen oder Bestätigen
      await saveSloganUebersetzungen(sloganUebersetzungenZumSpeichern({
        quelle: sloganUebersetzungVeraltet ? sloganQuelle : headerSlogan,
        en: sloganEn,
        fr: sloganFr,
      }));
      saveFaviconImage(faviconImage);
      saveFaviconText(faviconText);
      await saveAppLogoImage(appLogoImage);

      // Upload app logo to Firebase Storage so social-media crawlers can access it
      // via a public HTTPS URL, then persist that URL in Firestore.
      if (appLogoImage && appLogoImage.startsWith('data:')) {
        try {
          const url = await uploadAppLogoToStorage(appLogoImage);
          setAppLogoImageUrl(url);
          await saveAppLogoImageUrl(url);
        } catch (storageErr) {
          console.warn('Could not upload app logo to Storage:', storageErr);
          // Don't abort the overall save – the base64 is still saved to Firestore.
          // Clear the URL to avoid stale references from a previous successful upload.
          setAppLogoImageUrl(null);
          await saveAppLogoImageUrl(null).catch(e => console.warn('Could not clear app logo URL from Firestore. Manual cleanup may be required:', e));
        }
      } else if (!appLogoImage && appLogoImageUrl) {
        // Logo was removed – clean up Storage and clear the URL.
        try {
          await deleteAppLogoFromStorage();
          setAppLogoImageUrl(null);
          await saveAppLogoImageUrl(null);
        } catch (storageErr) {
          console.warn('Could not delete app logo from Storage:', storageErr);
        }
      }

      // Button icons are now saved incrementally (auto-save after each change)
      saveTimelineCookEventDefaultImage(timelineCookEventDefaultImage);
      saveTileSizePreference(tileSize);
      saveDarkModePreference(darkMode);
      await saveSortSettings({ trendingDays, trendingMinViews, newRecipeDays, ratingMinVotes });
      await saveStatusValiditySettings({
        statusValidityDaysKandidat: statusValidityDaysKandidat !== '' ? parseInt(statusValidityDaysKandidat, 10) : null,
        statusValidityDaysGeparkt: statusValidityDaysGeparkt !== '' ? parseInt(statusValidityDaysGeparkt, 10) : null,
        statusValidityDaysArchiv: statusValidityDaysArchiv !== '' ? parseInt(statusValidityDaysArchiv, 10) : null,
      });
      await saveGroupStatusThresholds({
        groupThresholdKandidatMinKandidat,
        groupThresholdKandidatMaxArchiv,
        groupThresholdArchivMinArchiv,
        groupThresholdArchivMaxKandidat,
      });
      await saveMaxKandidatenSchwelle(maxKandidatenSchwelle !== '' ? parseFloat(maxKandidatenSchwelle) : null);
      await saveStartseitenKandidatenLeertext(startseitenKandidatenLeertext);
      await saveAlltagsklassikerLeertext(alltagsklassikerLeertext);
      await saveInspirationListSettings({ inspirationListName, inspirationListDescription, inspirationTargetListName, inspirationTargetListDescription });
      await saveOnboardingTestmodeActive(onboardingTestmodeActive);

      // Carry cuisine type icons (managed in "Bilder & Icons") over renames, and
      // remove them for deleted cuisine types - mirrors the recipe propagation
      // below, deferred until Save just like every other list change here.
      await Promise.all(pendingCuisineRenames.map(({ from, to }) => renameCuisineTypeIcon(from, to)));
      await Promise.all(pendingCuisineDeletes.map((name) => deleteCuisineTypeIcon(name)));

      // Propagate cuisine type renames to all affected recipes
      await propagateRenames(pendingCuisineRenames, 'kulinarik', setPendingCuisineRenames);

      // Propagate cuisine type deletions to all affected recipes
      await propagateDeletes(pendingCuisineDeletes, 'kulinarik', setPendingCuisineDeletes);

      // Carry meal category images (managed in "Bilder & Icons") over renames, and
      // remove them for deleted meal categories - mirrors the cuisine type icon
      // propagation above, deferred until Save just like every other list change here.
      await Promise.all(pendingCategoryRenames.map(({ from, to }) => renameMealCategoryInImages(from, to)));
      await Promise.all(pendingCategoryDeletes.map((name) => removeMealCategoryFromImages(name)));

      // Propagate meal category renames to all affected recipes
      await propagateRenames(pendingCategoryRenames, 'speisekategorie', setPendingCategoryRenames);

      // Propagate meal category deletions to all affected recipes
      await propagateDeletes(pendingCategoryDeletes, 'speisekategorie', setPendingCategoryDeletes);

      // Apply favicon settings immediately (includes DOM updates, service worker notification, and manifest update)
      await applyFaviconSettings();

      // Apply tile size immediately
      applyTileSizePreference(tileSize);

      // Apply dark mode immediately
      applyDarkModePreference(darkMode);

      // Force a fresh Firestore fetch on the next getSettings() call (in-memory
      // and localStorage caches would otherwise keep serving stale lists, e.g.
      // newly added Getränke-/Gebindeeinheiten missing from the Getränke-bearbeiten-Karte).
      clearSettingsCache();

      alert('Einstellungen erfolgreich gespeichert!');
    } catch (error) {
      console.error('Fehler beim Speichern der Einstellungen:', error);
      alert('Fehler beim Speichern der Einstellungen. Bitte versuchen Sie es erneut.');
    }
  };

  const handleReset = async () => {
    if (window.confirm('Möchten Sie wirklich alle Listen auf die Standardwerte zurücksetzen?')) {
      try {
        const defaultLists = await resetCustomLists();
        clearSettingsCache();
        setLists(defaultLists);
        setPendingCuisineRenames([]);
        setPendingCategoryRenames([]);
        setPendingCuisineDeletes([]);
        setPendingCategoryDeletes([]);
        alert('Listen auf Standardwerte zurückgesetzt!');
      } catch (error) {
        console.error('Fehler beim Zurücksetzen der Listen:', error);
        alert('Fehler beim Zurücksetzen der Listen. Bitte versuchen Sie es erneut.');
      }
    }
  };

  // Cuisine list rules live in utils/cuisineListOps (shared with the App-Aufrufe page).
  const cuisineState = (l) => ({ types: l.cuisineTypes, groups: l.cuisineGroups || [] });
  const withCuisineState = (l, st) => ({ ...l, cuisineTypes: st.types, cuisineGroups: st.groups });
  const applyCuisineState = (st) => setLists(prev => withCuisineState(prev, st));
  const restoreCuisineState = (restore) => setLists(prev => withCuisineState(prev, restore(cuisineState(prev))));

  const addCuisine = () => {
    const next = addCuisineType(cuisineState(lists), newCuisine);
    if (!next) return;
    const trimmed = newCuisine.trim();
    applyCuisineState(next);
    setNewCuisine('');
    // Cancel a pending delete if this type was just re-added with the same name
    setPendingCuisineDeletes(prev => prev.filter(d => d !== trimmed));
  };

  const removeCuisine = (cuisine) => {
    const removal = removeCuisineType(cuisineState(lists), cuisine);
    if (!removal) return;
    const wasPendingDelete = pendingCuisineDeletes.includes(cuisine);
    applyCuisineState(removal.state);
    setPendingCuisineDeletes(prev => prev.includes(cuisine) ? prev : [...prev, cuisine]);
    listUndo.notifyDeleted({
      id: `cuisine:${cuisine}`,
      name: cuisine,
      undo: () => {
        restoreCuisineState(removal.restore);
        if (!wasPendingDelete) setPendingCuisineDeletes(prev => prev.filter(d => d !== cuisine));
      },
    });
  };

  const renameCuisine = (oldName, newName) => {
    const next = renameCuisineType(cuisineState(lists), oldName, newName);
    if (!next) return;
    const trimmed = newName.trim();
    applyCuisineState(next);
    setPendingCuisineRenames(prev => {
      const existingIdx = prev.findIndex(r => r.to === oldName);
      if (existingIdx >= 0) {
        const updated = [...prev];
        updated[existingIdx] = { from: updated[existingIdx].from, to: trimmed };
        return updated;
      }
      return [...prev, { from: oldName, to: trimmed }];
    });
  };

  const addCategory = () => {
    const trimmed = newCategory.trim();
    if (trimmed && !lists.mealCategories.includes(trimmed)) {
      setLists({
        ...lists,
        mealCategories: [...lists.mealCategories, trimmed]
      });
      setNewCategory('');
      // Cancel a pending delete if this category was just re-added with the same name
      setPendingCategoryDeletes(prev => prev.filter(d => d !== trimmed));
    }
  };

  // Cuisine groups management
  const addCuisineGroupFromInput = () => {
    const next = addCuisineGroup(cuisineState(lists), newGroupName);
    if (!next) return;
    applyCuisineState(next);
    setNewGroupName('');
  };

  const removeCuisineGroupByName = (groupName) => {
    const removal = removeCuisineGroup(cuisineState(lists), groupName);
    if (!removal) return;
    applyCuisineState(removal.state);
    listUndo.notifyDeleted({
      id: `group:${groupName}`,
      name: groupName,
      undo: () => restoreCuisineState(removal.restore),
    });
  };

  const addChildToGroupByName = (groupName, childName) => {
    const next = addChildToGroup(cuisineState(lists), groupName, childName);
    if (next) applyCuisineState(next);
  };

  const removeChildFromGroupByName = (groupName, childName) => {
    const removal = removeChildFromGroup(cuisineState(lists), groupName, childName);
    if (!removal) return;
    applyCuisineState(removal.state);
    listUndo.notifyDeleted({
      id: `group-child:${groupName}:${childName}`,
      name: childName,
      undo: () => restoreCuisineState(removal.restore),
    });
  };

  const removeCategory = (category) => {
    const index = lists.mealCategories.indexOf(category);
    const wasPendingDelete = pendingCategoryDeletes.includes(category);
    setLists({
      ...lists,
      mealCategories: lists.mealCategories.filter(c => c !== category)
    });
    setPendingCategoryDeletes(prev => prev.includes(category) ? prev : [...prev, category]);
    listUndo.notifyDeleted({
      id: `category:${category}`,
      name: category,
      undo: () => {
        setLists(prev => {
          const mealCategories = prev.mealCategories.slice();
          if (!mealCategories.includes(category)) mealCategories.splice(Math.min(index, mealCategories.length), 0, category);
          return { ...prev, mealCategories };
        });
        if (!wasPendingDelete) setPendingCategoryDeletes(prev => prev.filter(d => d !== category));
      },
    });
  };

  const renameCategory = (oldName, newName) => {
    const trimmed = newName.trim();
    if (!trimmed || oldName === trimmed) return;
    setLists(prev => ({
      ...prev,
      mealCategories: prev.mealCategories.map(c => c === oldName ? trimmed : c)
    }));
    setPendingCategoryRenames(prev => {
      const existingIdx = prev.findIndex(r => r.to === oldName);
      if (existingIdx >= 0) {
        const updated = [...prev];
        updated[existingIdx] = { from: updated[existingIdx].from, to: trimmed };
        return updated;
      }
      return [...prev, { from: oldName, to: trimmed }];
    });
  };

  // Unified "Einheiten" table rows - see UnitTableRow/NewUnitRow.
  const unitRows = [
    ...lists.units.map((value, index) => ({ key: `unit:${index}`, type: 'unit', singular: value, plural: '', index })),
    ...lists.portionUnits.map((u) => ({ key: `portion:${u.id}`, type: 'portion', singular: u.singular, plural: u.plural, id: u.id })),
    ...lists.packageUnits.map((u) => ({ key: `package:${u.id}`, type: 'package', singular: u.singular, plural: u.plural, id: u.id })),
    ...lists.drinkUnits.map((u) => ({ key: `drink:${u.id}`, type: 'drink', singular: u.singular, plural: u.plural, id: u.id })),
  ];

  const addUnitRow = () => {
    const singular = newUnitRowSingular.trim();
    if (!singular) return;

    if (newUnitRowType === 'unit') {
      if (lists.units.includes(singular)) return;
      setLists({ ...lists, units: [...lists.units, singular] });
      setNewUnitRowSingular('');
      setNewUnitRowPlural('');
      return;
    }

    const plural = newUnitRowPlural.trim();
    if (!plural) return;
    const key = `${newUnitRowType}Units`;
    const newId = slugifyUnitId(singular);
    if (lists[key].some(u => u.id === newId)) return;
    setLists({ ...lists, [key]: [...lists[key], { id: newId, singular, plural }] });
    setNewUnitRowSingular('');
    setNewUnitRowPlural('');
  };

  const updateUnitRowText = (row, field, value) => {
    if (row.type === 'unit') {
      if (field !== 'singular') return;
      setLists((prev) => {
        const units = prev.units.slice();
        units[row.index] = value;
        return { ...prev, units };
      });
      return;
    }
    const key = `${row.type}Units`;
    setLists((prev) => ({
      ...prev,
      [key]: prev[key].map(u => (u.id === row.id ? { ...u, [field]: value } : u))
    }));
  };

  const changeUnitRowType = (row, newType) => {
    if (newType === row.type) return;

    if (newType === 'unit') {
      if (lists.units.includes(row.singular)) return;
      setLists((prev) => {
        const sourceKey = `${row.type}Units`;
        return {
          ...prev,
          [sourceKey]: prev[sourceKey].filter(u => u.id !== row.id),
          units: [...prev.units, row.singular]
        };
      });
      return;
    }

    const targetKey = `${newType}Units`;
    const newId = slugifyUnitId(row.singular);
    if (lists[targetKey].some(u => u.id === newId)) return;
    const plural = row.plural || row.singular;

    setLists((prev) => {
      const next = { ...prev, [targetKey]: [...prev[targetKey], { id: newId, singular: row.singular, plural }] };
      if (row.type === 'unit') {
        next.units = prev.units.filter((_, i) => i !== row.index);
      } else {
        const sourceKey = `${row.type}Units`;
        next[sourceKey] = prev[sourceKey].filter(u => u.id !== row.id);
      }
      return next;
    });
  };

  const removeUnitRow = (row) => {
    const key = row.type === 'unit' ? 'units' : `${row.type}Units`;
    const removedIndex = row.type === 'unit' ? row.index : lists[key].findIndex(u => u.id === row.id);

    setLists((prev) => {
      if (row.type === 'unit') {
        return { ...prev, units: prev.units.filter((_, i) => i !== row.index) };
      }
      return { ...prev, [key]: prev[key].filter(u => u.id !== row.id) };
    });

    unitRowUndo.notifyDeleted({
      id: row.key,
      name: row.singular || 'Einheit',
      undo: () => {
        setLists((prev) => {
          if (row.type === 'unit') {
            const units = prev.units.slice();
            units.splice(Math.min(removedIndex, units.length), 0, row.singular);
            return { ...prev, units };
          }
          const arr = prev[key].slice();
          arr.splice(Math.min(removedIndex, arr.length), 0, { id: row.id, singular: row.singular, plural: row.plural });
          return { ...prev, [key]: arr };
        });
      }
    });
  };

  const addConversionEntry = () => {
    if (newConversionIngredient.trim() && newConversionUnit.trim()) {
      const slugify = (str) => str.toLowerCase()
        .replace(/[äÄ]/g, 'ae').replace(/[öÖ]/g, 'oe').replace(/[üÜ]/g, 'ue').replace(/ß/g, 'ss')
        .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const newId = `${slugify(newConversionIngredient)}-${slugify(newConversionUnit)}-${Date.now()}`;
      const entry = {
        id: newId,
        ingredient: newConversionIngredient.trim(),
        unit: newConversionUnit.trim(),
        grams: newConversionGrams.trim(),
        milliliters: newConversionMl.trim()
      };
      setLists({
        ...lists,
        conversionTable: [...(lists.conversionTable || []), entry]
      });
      setNewConversionIngredient('');
      setNewConversionUnit('');
      setNewConversionGrams('');
      setNewConversionMl('');
    }
  };

  const removeConversionEntry = (id) => {
    const index = lists.conversionTable.findIndex(e => e.id === id);
    const removed = lists.conversionTable[index];
    setLists({
      ...lists,
      conversionTable: lists.conversionTable.filter(e => e.id !== id)
    });
    if (!removed) return;
    listUndo.notifyDeleted({
      id: `conversion:${id}`,
      name: `${removed.ingredient} (${removed.unit})`,
      undo: () => {
        setLists(prev => {
          const conversionTable = (prev.conversionTable || []).slice();
          if (!conversionTable.some(e => e.id === id)) {
            conversionTable.splice(Math.min(index, conversionTable.length), 0, removed);
          }
          return { ...prev, conversionTable };
        });
      },
    });
  };

  const updateConversionEntry = (id, field, value) => {
    setLists({
      ...lists,
      conversionTable: lists.conversionTable.map(e => e.id === id ? { ...e, [field]: value } : e)
    });
  };

  const addCustomUnitHandler = () => {
    const trimmed = newCustomUnit.trim();
    const currentUnits = lists.customUnits || [];
    if (trimmed && !currentUnits.includes(trimmed)) {
      const updated = [...currentUnits, trimmed];
      const updatedLists = { ...lists, customUnits: updated };
      setLists(updatedLists);
      saveCustomLists(updatedLists);
      invalidateUnitsCache();
      setNewCustomUnit('');
    }
  };

  const removeCustomUnitHandler = (index) => {
    const updated = (lists.customUnits || []).filter((_, i) => i !== index);
    const updatedLists = { ...lists, customUnits: updated };
    setLists(updatedLists);
    saveCustomLists(updatedLists);
    invalidateUnitsCache();
  };

  const updateCustomUnitHandler = (index, value) => {
    const updated = [...(lists.customUnits || [])];
    updated[index] = value;
    setLists({ ...lists, customUnits: updated });
  };

  // Drag and drop sensors
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(TouchSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Drag and drop handlers
  const handleDragEndCuisineTypes = (event) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setLists((prevLists) => {
        const oldIndex = prevLists.cuisineTypes.indexOf(active.id);
        const newIndex = prevLists.cuisineTypes.indexOf(over.id);
        return {
          ...prevLists,
          cuisineTypes: arrayMove(prevLists.cuisineTypes, oldIndex, newIndex)
        };
      });
    }
  };

  const handleDragEndMealCategories = (event) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setLists((prevLists) => {
        const oldIndex = prevLists.mealCategories.indexOf(active.id);
        const newIndex = prevLists.mealCategories.indexOf(over.id);
        return {
          ...prevLists,
          mealCategories: arrayMove(prevLists.mealCategories, oldIndex, newIndex)
        };
      });
    }
  };

  // Rows can only be reordered within their own "Art" - the four lists remain
  // separate arrays under the hood, so a cross-type drag would have no sound
  // meaning (use the Art column to move a row between types instead).
  const handleDragEndUnitRows = (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const activeKey = String(active.id);
    const overKey = String(over.id);
    const activeType = activeKey.slice(0, activeKey.indexOf(':'));
    const overType = overKey.slice(0, overKey.indexOf(':'));
    if (activeType !== overType) return;

    setLists((prevLists) => {
      if (activeType === 'unit') {
        const oldIndex = parseInt(activeKey.slice(activeKey.indexOf(':') + 1), 10);
        const newIndex = parseInt(overKey.slice(overKey.indexOf(':') + 1), 10);
        return { ...prevLists, units: arrayMove(prevLists.units, oldIndex, newIndex) };
      }
      const listKey = `${activeType}Units`;
      const activeId = activeKey.slice(activeKey.indexOf(':') + 1);
      const overId = overKey.slice(overKey.indexOf(':') + 1);
      const oldIndex = prevLists[listKey].findIndex(u => u.id === activeId);
      const newIndex = prevLists[listKey].findIndex(u => u.id === overId);
      if (oldIndex === -1 || newIndex === -1) return prevLists;
      return { ...prevLists, [listKey]: arrayMove(prevLists[listKey], oldIndex, newIndex) };
    });
  };

  // Favicon handlers
  const handleFaviconUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingFavicon(true);

    try {
      const base64 = await fileToBase64(file);
      const compressedBase64 = await compressImage(base64);
      setFaviconImage(compressedBase64);
    } catch (error) {
      alert(error.message);
    } finally {
      setUploadingFavicon(false);
    }
  };

  const handleRemoveFavicon = () => {
    setFaviconImage(null);
  };

  // App logo handlers
  const handleAppLogoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingAppLogo(true);

    try {
      const base64 = await fileToBase64(file);
      // Use larger dimensions for PWA icons and preserve transparency for PNG
      const isPNG = file.type === 'image/png';
      const compressedBase64 = await compressImage(base64, 512, 512, 0.9, isPNG);
      setAppLogoImage(compressedBase64);
    } catch (error) {
      alert(error.message);
    } finally {
      setUploadingAppLogo(false);
    }
  };

  const handleRemoveAppLogo = () => {
    setAppLogoImage(null);
  };

  // Timeline cook event default image handlers
  const handleTimelineCookEventDefaultImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingTimelineCookEventDefaultImage(true);

    try {
      const base64 = await fileToBase64(file);
      const compressedBase64 = await compressImage(base64);
      setTimelineCookEventDefaultImage(compressedBase64);
    } catch (error) {
      alert(error.message);
    } finally {
      setUploadingTimelineCookEventDefaultImage(false);
    }
  };

  const handleRemoveTimelineCookEventDefaultImage = () => {
    setTimelineCookEventDefaultImage(null);
  };

  const handlePercentChange = (setter) => (e) => {
    const val = e.target.valueAsNumber;
    if (!isNaN(val) && val >= 0 && val <= 100) setter(val);
  };

  const isFullWidthTab = ['users', 'saisonmatrix', 'naehrwerte', 'getraenkegewichte', 'buttonIconsV2', 'entdeckt'].includes(activeTab);

  const visibleFaqs = faqs.filter((faq) => !faqUndo.pendingKeys.has(faq.id));
  const lastFaqBanner = faqUndo.banners[faqUndo.banners.length - 1];

  return (
    <div className="settings-container">
      <div className="settings-header">
        <Button onClick={onBack}>
          ← Zurück
        </Button>
        <h2>Einstellungen</h2>
      </div>

      <div className="settings-body">
        {(isAdmin || isModerator) && (
          <aside className={`settings-sidebar${sidebarOpen ? ' settings-sidebar--open' : ' settings-sidebar--collapsed'}`}>
            <button
              className="sidebar-toggle"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              title={sidebarOpen ? 'Menü einklappen' : 'Menü ausklappen'}
            >
              {sidebarOpen ? '‹' : '›'}
            </button>
            {sidebarOpen && (
              <nav className="settings-nav">
                {isAdmin && (
                  <button
                    className={`tab-button ${activeTab === 'general' ? 'active' : ''}`}
                    onClick={() => setActiveTab('general')}
                  >
                    Allgemein
                  </button>
                )}
                <button
                  className={`tab-button ${activeTab === 'lists' ? 'active' : ''}`}
                  onClick={() => setActiveTab('lists')}
                >
                  Listen & Kategorien
                </button>
                {isAdmin && (
                  <button
                    className={`tab-button ${activeTab === 'druck' ? 'active' : ''}`}
                    onClick={() => setActiveTab('druck')}
                  >
                    Drucklayout
                  </button>
                )}
                {isAdmin && (
                  <button
                    className={`tab-button ${activeTab === 'tagesmenu' ? 'active' : ''}`}
                    onClick={() => setActiveTab('tagesmenu')}
                  >
                    Kochatelier
                  </button>
                )}
                {isAdmin && (
                  <button
                    className={`tab-button ${activeTab === 'entdeckt' ? 'active' : ''}`}
                    onClick={() => setActiveTab('entdeckt')}
                  >
                    Für dich entdeckt
                  </button>
                )}
                {isAdmin && (
                  <button
                    className={`tab-button ${activeTab === 'users' ? 'active' : ''}`}
                    onClick={() => setActiveTab('users')}
                  >
                    Benutzerverwaltung
                  </button>
                )}
                {isAdmin && (
                  <button
                    className={`tab-button ${activeTab === 'buttonIconsV2' ? 'active' : ''}`}
                    onClick={() => setActiveTab('buttonIconsV2')}
                  >
                    Bilder & Icons
                  </button>
                )}
                {isAdmin && (
                  <button
                    className={`tab-button ${activeTab === 'ai' ? 'active' : ''}`}
                    onClick={() => setActiveTab('ai')}
                  >
                    KI-Einstellungen
                  </button>
                )}
                {isAdmin && (
                  <button
                    className={`tab-button ${activeTab === 'faq' ? 'active' : ''}`}
                    onClick={() => setActiveTab('faq')}
                  >
                    Kochschule
                  </button>
                )}
                {canAccessSeasonMatrix && (
                  <button
                    className={`tab-button ${activeTab === 'saisonmatrix' ? 'active' : ''}`}
                    onClick={() => setActiveTab('saisonmatrix')}
                  >
                    Saisonmatrix
                  </button>
                )}
                {canAccessSeasonMatrix && (
                  <button
                    className={`tab-button ${activeTab === 'naehrwerte' ? 'active' : ''}`}
                    onClick={() => setActiveTab('naehrwerte')}
                  >
                    Nährwerte
                  </button>
                )}
                {canAccessDrinkWeights && (
                  <button
                    className={`tab-button ${activeTab === 'getraenkegewichte' ? 'active' : ''}`}
                    onClick={() => setActiveTab('getraenkegewichte')}
                  >
                    Getränkegewichtung
                  </button>
                )}
              </nav>
            )}
          </aside>
        )}

        <div className={`settings-main${isFullWidthTab ? ' settings-main--full' : ''}`}>
          <div className={`settings-content${isFullWidthTab ? ' settings-content--full' : ''}`}>
        {activeTab === 'general' ? (
          <>
            <div className="settings-tab-header">
              <h2>Allgemein</h2>
            </div>
            <div className="settings-section">
              <h3>Header-Slogan</h3>
              <p className="section-description">
                Passe den Slogan an, der im Header unter „brouBook“ angezeigt wird. Englisch und Französisch
                erscheinen, wenn jemand die App in dieser Sprache nutzt; ohne Übersetzung bleibt der deutsche Slogan.
                {istStandardSlogan && ' Für den Standard-Slogan bringt die App eine Übersetzung mit, die Felder können leer bleiben.'}
              </p>
              <div className="list-input">
                <input
                  type="text"
                  value={headerSlogan}
                  onChange={(e) => setHeaderSlogan(e.target.value)}
                  placeholder="Header-Slogan eingeben..."
                  aria-label="Header-Slogan"
                />
              </div>
              <div className="slogan-uebersetzungen">
                <label className="slogan-uebersetzung">
                  <span className="slogan-uebersetzung__sprache">Englisch</span>
                  <input
                    type="text"
                    lang="en"
                    value={sloganEn}
                    onChange={aendereSloganUebersetzung(setSloganEn)}
                    placeholder={istStandardSlogan ? kopfzeileTexte.en.standardSlogan : 'Ohne Übersetzung bleibt der deutsche Slogan'}
                  />
                </label>
                <label className="slogan-uebersetzung">
                  <span className="slogan-uebersetzung__sprache">Französisch</span>
                  <input
                    type="text"
                    lang="fr"
                    value={sloganFr}
                    onChange={aendereSloganUebersetzung(setSloganFr)}
                    placeholder={istStandardSlogan ? kopfzeileTexte.fr.standardSlogan : 'Ohne Übersetzung bleibt der deutsche Slogan'}
                  />
                </label>
              </div>
              {sloganUebersetzungVeraltet && (
                <div className="slogan-uebersetzungen-hinweis" role="status">
                  <p>
                    Die Übersetzungen gehören zum bisherigen Slogan „{sloganQuelle}“. Bis du sie anpasst oder bestätigst,
                    erscheint in allen Sprachen der deutsche Slogan.
                  </p>
                  <Button variant="secondary" onClick={() => setSloganQuelle(headerSlogan)}>
                    Übersetzungen passen weiterhin
                  </Button>
                </div>
              )}
            </div>

            <div className="settings-section">
              <h3>Onboarding</h3>
              <p className="section-description">
                Aktiviert den generischen Onboarding-Testmodus. Onboarding-Overlays werden nur angezeigt, wenn dieser Schalter aktiv ist und die jeweilige Rolle zusätzlich die Berechtigung „Onboarding-Testmodus“ besitzt.
              </p>
              <label className="faq-admin-only-label">
                <input
                  type="checkbox"
                  checked={onboardingTestmodeActive}
                  onChange={(e) => setOnboardingTestmodeActive(e.target.checked)}
                />
                Onboarding-Testmodus aktiv
              </label>
            </div>

            <div className="settings-section">
              <h3>Favicon</h3>
              <p className="section-description">
                Personalisieren Sie das Favicon (Browser-Tab-Symbol) und den Titel Ihrer brouBook-Instanz.
              </p>
              
              {/* Favicon Text */}
              <div className="favicon-text-section">
                <label htmlFor="faviconText">Favicon-Text (Browser-Tab-Titel):</label>
                <div className="list-input">
                  <input
                    type="text"
                    id="faviconText"
                    value={faviconText}
                    onChange={(e) => setFaviconText(e.target.value)}
                    placeholder="z.B. brouBook"
                    maxLength={50}
                  />
                </div>
                <p className="input-hint">Maximale Länge: 50 Zeichen</p>
              </div>

              {/* Favicon Image */}
              <div className="favicon-image-section">
                <label>Logo für Browser-Tab und Social-Media:</label>
                {faviconImage ? (
                  <div className="favicon-preview">
                    <img src={faviconImage} alt="Favicon" style={{ width: '32px', height: '32px' }} />
                    <div className="favicon-actions">
                      <Button onClick={() => document.getElementById('faviconImageFile')?.click()} loading={uploadingFavicon}>
                        {uploadingFavicon ? 'Lädt hoch …' : 'Ändern'}
                      </Button>
                      <Button onClick={handleRemoveFavicon} disabled={uploadingFavicon}>
                        Entfernen
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="favicon-upload">
                    <label htmlFor="faviconImageFile" className="image-upload-label">
                      {uploadingFavicon ? 'Hochladen...' : 'Logo hochladen'}
                    </label>
                  </div>
                )}
                <input
                  type="file"
                  id="faviconImageFile"
                  accept="image/*"
                  onChange={handleFaviconUpload}
                  style={{ display: 'none' }}
                  disabled={uploadingFavicon}
                />
                <p className="input-hint">
                  Unterstützte Formate: JPEG, PNG, GIF, WebP. Maximale Größe: 5MB. 
                  Empfohlene Größe: 32x32, 64x64 oder 512x512 Pixel (quadratisch).
                  Wird verwendet für Browser-Favicon und Social-Media-Vorschauen (OpenGraph, Twitter).
                </p>
              </div>

              {/* App Logo Image */}
              <div className="favicon-image-section">
                <label>App-Logo für Header und Apple Touch Icon:</label>
                {appLogoImage ? (
                  <div className="favicon-preview">
                    <img src={appLogoImage} alt="App Logo" style={{ width: '64px', height: '64px' }} />
                    <div className="favicon-actions">
                      <Button onClick={() => document.getElementById('appLogoImageFile')?.click()} loading={uploadingAppLogo}>
                        {uploadingAppLogo ? 'Lädt hoch …' : 'Ändern'}
                      </Button>
                      <Button onClick={handleRemoveAppLogo} disabled={uploadingAppLogo}>
                        Entfernen
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="favicon-upload">
                    <label htmlFor="appLogoImageFile" className="image-upload-label">
                      {uploadingAppLogo ? 'Hochladen...' : 'App-Logo hochladen'}
                    </label>
                  </div>
                )}
                <input
                  type="file"
                  id="appLogoImageFile"
                  accept="image/*"
                  onChange={handleAppLogoUpload}
                  style={{ display: 'none' }}
                  disabled={uploadingAppLogo}
                />
                <p className="input-hint">
                  <strong>Empfohlen: PNG mit transparentem Hintergrund</strong> für optimale Darstellung auf allen Plattformen. 
                  Unterstützte Formate: JPEG, PNG, GIF, WebP. Maximale Größe: 5MB. 
                  Empfohlene Größe: 192x192 oder 512x512 Pixel (quadratisch).
                  Wird verwendet für App-Header-Logo, Apple Touch Icon und PWA-Installation.
                  <br />
                  <em>Hinweis: Bei PWA-Icons werden transparente Bereiche ggf. rund/abgerundet angezeigt. 
                  Vermeiden Sie zu große transparente Ränder für optimale Skalierung.</em>
                </p>
              </div>
            </div>

            <div className="settings-section">
              <h3>Sortier- und Filter-Einstellungen</h3>
              <p className="section-description">
                Konfigurieren Sie die Parameter für die Karussell-Sortieroptionen in der Rezeptübersicht.
              </p>
              <div className="sort-settings-grid">
                <div className="sort-settings-group">
                  <h4>Im Trend</h4>
                  <div className="sort-settings-field">
                    <label htmlFor="trendingDays">Zeitfenster in Tagen (X):</label>
                    <input
                      id="trendingDays"
                      type="number"
                      min="1"
                      max="365"
                      value={trendingDays}
                      onChange={(e) => {
                        const val = e.target.valueAsNumber;
                        if (!isNaN(val) && val >= 1) setTrendingDays(val);
                      }}
                    />
                    <span className="sort-settings-hint">Nur Aufrufe der letzten X Tage werden gezählt.</span>
                  </div>
                  <div className="sort-settings-field">
                    <label htmlFor="trendingMinViews">Mindestaufrufe (Y):</label>
                    <input
                      id="trendingMinViews"
                      type="number"
                      min="0"
                      value={trendingMinViews}
                      onChange={(e) => {
                        const val = e.target.valueAsNumber;
                        if (!isNaN(val) && val >= 0) setTrendingMinViews(val);
                      }}
                    />
                    <span className="sort-settings-hint">Rezepte mit weniger als Y Aufrufen werden ausgeblendet.</span>
                  </div>
                </div>
                <div className="sort-settings-group">
                  <h4>Neue Rezepte</h4>
                  <div className="sort-settings-field">
                    <label htmlFor="newRecipeDays">Zeitfenster in Tagen (X):</label>
                    <input
                      id="newRecipeDays"
                      type="number"
                      min="1"
                      max="365"
                      value={newRecipeDays}
                      onChange={(e) => {
                        const val = e.target.valueAsNumber;
                        if (!isNaN(val) && val >= 1) setNewRecipeDays(val);
                      }}
                    />
                    <span className="sort-settings-hint">Nur Rezepte, die in den letzten X Tagen erstellt wurden, werden angezeigt.</span>
                  </div>
                </div>
                <div className="sort-settings-group">
                  <h4>Nach Bewertung</h4>
                  <div className="sort-settings-field">
                    <label htmlFor="ratingMinVotes">Mindestanzahl Bewertungen (m):</label>
                    <input
                      id="ratingMinVotes"
                      type="number"
                      min="1"
                      value={ratingMinVotes}
                      onChange={(e) => {
                        const val = e.target.valueAsNumber;
                        if (!isNaN(val) && val >= 1) setRatingMinVotes(val);
                      }}
                    />
                    <span className="sort-settings-hint">Dämpfungsparameter für den Bewertungs-Score: Score = (v/(v+m))·R + (m/(v+m))·C</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="settings-section">
              <h3>Rezepte als CSV exportieren</h3>
              <p className="section-description">
                Exportiert alle Rezepte ({allRecipes.length}) als Excel-taugliche CSV (Semikolon, UTF-8)
                mit Vorschlägen für Themenschlagwörter in den Spalten Anlass, Saison, Aufwand,
                Ernährung und Hauptzutat. Die Spalte ID dient als Schlüssel für den späteren Reimport.
              </p>
              <Button
                variant="secondary"
                disabled={allRecipes.length === 0}
                onClick={() => downloadRecipesKeywordCsv(allRecipes)}
              >
                CSV exportieren
              </Button>
            </div>

            <div className="settings-actions">
              <Button variant="primary" onClick={handleSave}>
                Einstellungen speichern
              </Button>
            </div>
          </>
        ) : activeTab === 'druck' ? (
          <>
            <div className="settings-tab-header">
              <h2>Drucklayout</h2>
            </div>
            <PrintFormatsSettings allRecipes={allRecipes} allUsers={allUsers} />
          </>
        ) : activeTab === 'tagesmenu' ? (
          <>
            <div className="settings-tab-header">
              <h2>Kochatelier</h2>
            </div>
            <div className="settings-section">
              <h3>Kochatelier – Status-Gültigkeitsdauer</h3>
              <p className="section-description">
                Konfigurieren Sie, wie lange ein Rezept nach dem Swipen in einer privaten Liste den jeweiligen Status behält. Leeres Feld bedeutet: Status bleibt permanent erhalten.
              </p>
              <div className="sort-settings-grid">
                <div className="sort-settings-group">
                  <h4><StarIcon /> Kandidat</h4>
                  <div className="sort-settings-field">
                    <label htmlFor="statusValidityDaysKandidat">Gültigkeitsdauer (Tage):</label>
                    <input
                      id="statusValidityDaysKandidat"
                      type="number"
                      min="1"
                      placeholder="∞ permanent"
                      value={statusValidityDaysKandidat}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === '') {
                          setStatusValidityDaysKandidat('');
                        } else {
                          const val = parseInt(raw, 10);
                          if (!isNaN(val) && val >= 1) setStatusValidityDaysKandidat(String(val));
                        }
                      }}
                    />
                    <span className="sort-settings-hint">{STATUS_VALIDITY_HINT}</span>
                  </div>
                </div>
                <div className="sort-settings-group">
                  <h4>Geparkt</h4>
                  <div className="sort-settings-field">
                    <label htmlFor="statusValidityDaysGeparkt">Gültigkeitsdauer (Tage):</label>
                    <input
                      id="statusValidityDaysGeparkt"
                      type="number"
                      min="1"
                      placeholder="∞ permanent"
                      value={statusValidityDaysGeparkt}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === '') {
                          setStatusValidityDaysGeparkt('');
                        } else {
                          const val = parseInt(raw, 10);
                          if (!isNaN(val) && val >= 1) setStatusValidityDaysGeparkt(String(val));
                        }
                      }}
                    />
                    <span className="sort-settings-hint">{STATUS_VALIDITY_HINT}</span>
                  </div>
                </div>
                <div className="sort-settings-group">
                  <h4>Archiv</h4>
                  <div className="sort-settings-field">
                    <label htmlFor="statusValidityDaysArchiv">Gültigkeitsdauer (Tage):</label>
                    <input
                      id="statusValidityDaysArchiv"
                      type="number"
                      min="1"
                      placeholder="∞ permanent"
                      value={statusValidityDaysArchiv}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === '') {
                          setStatusValidityDaysArchiv('');
                        } else {
                          const val = parseInt(raw, 10);
                          if (!isNaN(val) && val >= 1) setStatusValidityDaysArchiv(String(val));
                        }
                      }}
                    />
                    <span className="sort-settings-hint">{STATUS_VALIDITY_HINT}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="settings-section">
              <h3>Kochatelier – Gemeinsame Statusermittlung</h3>
              <p className="section-description">
                Konfigurieren Sie die Grenzwerte für die gemeinsame Statusermittlung in interaktiven Listen mit mehreren Mitgliedern. Fehlt der Swipe eines Mitglieds, wird dieser als "Kandidaten"-Swipe gewertet.
              </p>
              <div className="sort-settings-grid">
                <div className="sort-settings-group">
                  <h4><StarIcon /> Kandidat</h4>
                  <div className="sort-settings-field">
                    <label htmlFor="groupThresholdKandidatMinKandidat">Minimum Kandidaten-Swipes (%):</label>
                    <input
                      id="groupThresholdKandidatMinKandidat"
                      type="number"
                      min="0"
                      max="100"
                      value={groupThresholdKandidatMinKandidat}
                      onChange={handlePercentChange(setGroupThresholdKandidatMinKandidat)}
                    />
                    <span className="sort-settings-hint">Ein Rezept gilt als gemeinsamer Kandidat, wenn mindestens X % der Mitglieder "Kandidat" geswipet haben.</span>
                  </div>
                  <div className="sort-settings-field">
                    <label htmlFor="groupThresholdKandidatMaxArchiv">Maximum Archiv-Swipes (%):</label>
                    <input
                      id="groupThresholdKandidatMaxArchiv"
                      type="number"
                      min="0"
                      max="100"
                      value={groupThresholdKandidatMaxArchiv}
                      onChange={handlePercentChange(setGroupThresholdKandidatMaxArchiv)}
                    />
                    <span className="sort-settings-hint">Ein Rezept gilt als gemeinsamer Kandidat, wenn höchstens Y % der Mitglieder "Archiv" geswipet haben.</span>
                  </div>
                </div>
                <div className="sort-settings-group">
                  <h4>Archiv</h4>
                  <div className="sort-settings-field">
                    <label htmlFor="groupThresholdArchivMinArchiv">Minimum Archiv-Swipes (%):</label>
                    <input
                      id="groupThresholdArchivMinArchiv"
                      type="number"
                      min="0"
                      max="100"
                      value={groupThresholdArchivMinArchiv}
                      onChange={handlePercentChange(setGroupThresholdArchivMinArchiv)}
                    />
                    <span className="sort-settings-hint">Ein Rezept wird gemeinsam archiviert, wenn mindestens X % der Mitglieder "Archiv" geswipet haben.</span>
                  </div>
                  <div className="sort-settings-field">
                    <label htmlFor="groupThresholdArchivMaxKandidat">Maximum Kandidaten-Swipes (%):</label>
                    <input
                      id="groupThresholdArchivMaxKandidat"
                      type="number"
                      min="0"
                      max="100"
                      value={groupThresholdArchivMaxKandidat}
                      onChange={handlePercentChange(setGroupThresholdArchivMaxKandidat)}
                    />
                    <span className="sort-settings-hint">Ein Rezept wird gemeinsam archiviert, wenn höchstens Y % der Mitglieder "Kandidat" geswipet haben.</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="settings-section">
              <h3>Kochatelier – Maximale Kandidaten-Schwelle</h3>
              <p className="section-description">
                Steuern Sie, wann der Swipe-Stapel automatisch beendet wird. Sobald der Kandidaten-Score S den Grenzwert erreicht oder überschreitet, wird der Stapel abgeschlossen.
                Der Score berechnet sich als S&nbsp;=&nbsp;∑&nbsp;1/(1+n<sub>i</sub>), wobei n<sub>i</sub> die Anzahl der offenen Votings des i-ten Rezepts ist.
                Leeres Feld bedeutet: kein automatischer Abbruch.
              </p>
              <div className="sort-settings-grid">
                <div className="sort-settings-group">
                  <div className="sort-settings-field">
                    <label htmlFor="maxKandidatenSchwelle">Maximaler Kandidaten-Grenzwert:</label>
                    <input
                      id="maxKandidatenSchwelle"
                      type="number"
                      min="0.1"
                      step="0.1"
                      placeholder="∞ kein Limit"
                      value={maxKandidatenSchwelle}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === '') {
                          setMaxKandidatenSchwelle('');
                        } else {
                          const val = parseFloat(raw);
                          if (!isNaN(val) && val >= 0.1) setMaxKandidatenSchwelle(String(val));
                        }
                      }}
                    />
                    <span className="sort-settings-hint">Sobald S ≥ Grenzwert, wird der Swipe-Stapel beendet. Leer = kein automatischer Abbruch.</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="settings-section">
              <h3>Inspirationssammlung anlegen – Listen-Namen</h3>
              <p className="section-description">
                Konfigurieren Sie die Namen und Beschreibungen der Listen, die beim Klick auf „Inspirationssammlung anlegen" automatisch erstellt werden.
              </p>
              <div className="sort-settings-grid">
                <div className="sort-settings-group">
                  <h4>Inspirationsliste (interaktiv)</h4>
                  <div className="sort-settings-field">
                    <label htmlFor="inspirationListName">Name:</label>
                    <input
                      id="inspirationListName"
                      type="text"
                      value={inspirationListName}
                      onChange={(e) => setInspirationListName(e.target.value)}
                    />
                  </div>
                  <div className="sort-settings-field">
                    <label htmlFor="inspirationListDescription">Beschreibung:</label>
                    <textarea
                      id="inspirationListDescription"
                      ref={inspirationListDescriptionRef}
                      rows={2}
                      value={inspirationListDescription}
                      onChange={(e) => setInspirationListDescription(e.target.value)}
                      onInput={(e) => resizeInspirationTextarea(e.target)}
                    />
                  </div>
                  <div className="sort-settings-field">
                    <label htmlFor="startseitenKandidatenLeertext">Hinweistext bei leerer Liste:</label>
                    <input
                      id="startseitenKandidatenLeertext"
                      type="text"
                      value={startseitenKandidatenLeertext}
                      onChange={(e) => setStartseitenKandidatenLeertext(e.target.value)}
                    />
                  </div>
                </div>
                <div className="sort-settings-group">
                  <h4>Zielliste (klassisch)</h4>
                  <div className="sort-settings-field">
                    <label htmlFor="inspirationTargetListName">Name:</label>
                    <input
                      id="inspirationTargetListName"
                      type="text"
                      value={inspirationTargetListName}
                      onChange={(e) => setInspirationTargetListName(e.target.value)}
                    />
                  </div>
                  <div className="sort-settings-field">
                    <label htmlFor="inspirationTargetListDescription">Beschreibung:</label>
                    <textarea
                      id="inspirationTargetListDescription"
                      ref={inspirationTargetListDescriptionRef}
                      rows={2}
                      value={inspirationTargetListDescription}
                      onChange={(e) => setInspirationTargetListDescription(e.target.value)}
                      onInput={(e) => resizeInspirationTextarea(e.target)}
                    />
                  </div>
                  <div className="sort-settings-field">
                    <label htmlFor="alltagsklassikerLeertext">Hinweistext bei leerer Liste:</label>
                    <input
                      id="alltagsklassikerLeertext"
                      type="text"
                      value={alltagsklassikerLeertext}
                      onChange={(e) => setAlltagsklassikerLeertext(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="settings-actions">
              <Button variant="primary" onClick={handleSave}>
                Einstellungen speichern
              </Button>
            </div>
          </>
        ) : activeTab === 'lists' ? (
          <>
            <div className="settings-tab-header">
              <h2>Listen &amp; Kategorien</h2>
            </div>
            <div className="settings-section">
          <h3>Kulinarik-Typen</h3>
          <div className="list-input">
            <input
              type="text"
              value={newCuisine}
              onChange={(e) => setNewCuisine(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && addCuisine()}
              placeholder="Neuen Kulinarik-Typ hinzufügen..."
            />
            <Button onClick={addCuisine}>Hinzufügen</Button>
          </div>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEndCuisineTypes}>
            <SortableContext items={lists.cuisineTypes} strategy={verticalListSortingStrategy}>
              <div className="list-items">
                {lists.cuisineTypes.map((cuisine) => (
                  <SortableListItem
                    key={cuisine}
                    id={cuisine}
                    label={cuisine}
                    placeholderColumn
                    placeholderColumnTitle="Icon – siehe „Bilder & Icons“"
                    onRemove={() => removeCuisine(cuisine)}
                    onRename={canEditLists ? renameCuisine : undefined}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        </div>

        <div className="settings-section">
          <h3>Kulinarik-Gruppen</h3>
          <p className="section-description">
            Übergeordnete Kulinariktypen für die Suchfilterung. Untergeordnete Typen müssen aus der Liste der Kulinarik-Typen ausgewählt werden. Übergeordnete Typen können nicht direkt Rezepten zugeordnet werden.
          </p>
          <div className="list-input">
            <input
              type="text"
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && addCuisineGroupFromInput()}
              placeholder="Neue Gruppe hinzufügen (z.B. Asiatische Küche)..."
            />
            <Button onClick={addCuisineGroupFromInput}>Hinzufügen</Button>
          </div>
          <div className="list-items">
            {(lists.cuisineGroups || []).map(group => (
              <div key={group.name} className="cuisine-group-item">
                <LoeschZeile name={group.name} onRemove={() => removeCuisineGroupByName(group.name)} inhaltClassName="cuisine-group-header">
                  <strong>{group.name}</strong>
                </LoeschZeile>
                <div className="cuisine-group-children">
                  {group.children.map(child => (
                    <span key={child} className="cuisine-group-child-tag">
                      {child}
                      <DeleteRowButton
                        itemName={`${child} aus ${group.name}`}
                        className="cuisine-group-child-delete"
                        onClick={() => removeChildFromGroupByName(group.name, child)}
                      />
                    </span>
                  ))}
                  <select
                    className="cuisine-group-add-child"
                    value=""
                    onChange={(e) => {
                      if (e.target.value) addChildToGroupByName(group.name, e.target.value);
                    }}
                    aria-label={`Untertyp zu ${group.name} hinzufügen`}
                  >
                    <option value="">+ Untertyp hinzufügen...</option>
                    {lists.cuisineTypes
                      .filter(c => !group.children.includes(c))
                      .map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="settings-section">
          <h3>Speisekategorien</h3>
          <div className="list-input">
            <input
              type="text"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && addCategory()}
              placeholder="Neue Speisekategorie hinzufügen..."
            />
            <Button onClick={addCategory}>Hinzufügen</Button>
          </div>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEndMealCategories}>
            <SortableContext items={lists.mealCategories} strategy={verticalListSortingStrategy}>
              <div className="list-items">
                {lists.mealCategories.map((category) => (
                  <SortableListItem key={category} id={category} label={category} onRemove={() => removeCategory(category)} onRename={canEditLists ? renameCategory : undefined} placeholderColumn />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        </div>

        <div className="settings-section">
          <h3>Einheiten</h3>
          <p className="section-description">
            Maßeinheiten, Portionseinheiten, Gebindeeinheiten und Getränkeeinheiten in einer Tabelle.
            Die Spalte „Art" legt fest, wofür eine Einheit zur Auswahl steht; eine bestehende Zeile lässt sich
            dort jederzeit einem anderen Typ zuordnen.
          </p>
          <div className="ut-card">
            <div className="ut-header-row">
              <span className="ut-header-handle" aria-hidden="true" />
              <span>Name (Singular)</span>
              <span>Name (Plural)</span>
              <span>Art</span>
              <span className="ut-header-spacer" aria-hidden="true" />
            </div>
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEndUnitRows}>
              <SortableContext items={unitRows.map(r => r.key)} strategy={verticalListSortingStrategy}>
                {unitRows.map((row) => (
                  <UnitTableRow
                    key={row.key}
                    row={row}
                    isDeleteVisible={unitRowDeleteVisibleKey === row.key}
                    onDeleteVisibleChange={(visible) => setUnitRowDeleteVisibleKey(visible ? row.key : null)}
                    onFieldChange={updateUnitRowText}
                    onTypeChange={changeUnitRowType}
                    onDelete={() => removeUnitRow(row)}
                  />
                ))}
              </SortableContext>
            </DndContext>
            <NewUnitRow
              type={newUnitRowType}
              singular={newUnitRowSingular}
              plural={newUnitRowPlural}
              onTypeChange={setNewUnitRowType}
              onSingularChange={setNewUnitRowSingular}
              onPluralChange={setNewUnitRowPlural}
              onAdd={addUnitRow}
            />
          </div>
          <UndoSnackbar itemName={unitRowUndo.pendingName} onUndo={unitRowUndo.undo} />
          <UndoSnackbar itemName={listUndo.pendingName} onUndo={listUndo.undo} />
        </div>

        <div className="settings-section">
          <h3>Umrechnungstabelle</h3>
          <p className="section-description">
            Definieren Sie Umrechnungswerte für Zutaten. Die Tabelle gibt an, wie viel Gramm (g) oder Milliliter (ml) eine Einheit einer Zutat entspricht.
          </p>
          <div className="conversion-table-container">
            <table className="conversion-table">
              <thead>
                <tr>
                  <th>Zutat</th>
                  <th>Einheit</th>
                  <th>In g</th>
                  <th>In ml</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {[...(lists.conversionTable || [])].sort((a, b) =>
                  (a.ingredient || '').localeCompare(b.ingredient || '', undefined, { sensitivity: 'base' })
                ).map((entry) => {
                  const missingValues = !entry.grams?.trim() && !entry.milliliters?.trim();
                  return (
                  <tr key={entry.id} className={missingValues ? 'conversion-row-no-values' : ''}>
                    <td>
                      <input
                        type="text"
                        value={entry.ingredient}
                        onChange={(e) => updateConversionEntry(entry.id, 'ingredient', e.target.value)}
                        className="conversion-table-input"
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        value={entry.unit}
                        onChange={(e) => updateConversionEntry(entry.id, 'unit', e.target.value)}
                        className="conversion-table-input"
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        value={entry.grams}
                        onChange={(e) => updateConversionEntry(entry.id, 'grams', e.target.value)}
                        className="conversion-table-input"
                        placeholder="–"
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        value={entry.milliliters}
                        onChange={(e) => updateConversionEntry(entry.id, 'milliliters', e.target.value)}
                        className="conversion-table-input"
                        placeholder="–"
                      />
                    </td>
                    <td>
                      <DeleteRowButton itemName={`${entry.ingredient} (${entry.unit})`} onClick={() => removeConversionEntry(entry.id)} />
                    </td>
                  </tr>
                  );
                })}
                <tr className="conversion-table-new-row">
                  <td>
                    <input
                      type="text"
                      value={newConversionIngredient}
                      onChange={(e) => setNewConversionIngredient(e.target.value)}
                      placeholder="Zutat..."
                      className="conversion-table-input"
                    />
                  </td>
                  <td>
                    <input
                      type="text"
                      value={newConversionUnit}
                      onChange={(e) => setNewConversionUnit(e.target.value)}
                      placeholder="Einheit..."
                      className="conversion-table-input"
                    />
                  </td>
                  <td>
                    <input
                      type="text"
                      value={newConversionGrams}
                      onChange={(e) => setNewConversionGrams(e.target.value)}
                      placeholder="–"
                      className="conversion-table-input"
                    />
                  </td>
                  <td>
                    <input
                      type="text"
                      value={newConversionMl}
                      onChange={(e) => setNewConversionMl(e.target.value)}
                      placeholder="–"
                      className="conversion-table-input"
                      onKeyDown={(e) => e.key === 'Enter' && addConversionEntry()}
                    />
                  </td>
                  <td>
                    <Button onClick={addConversionEntry} title="Hinzufügen" aria-label="Hinzufügen">+</Button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="settings-section">
          <h3>Verfügbare Maßeinheiten</h3>
          <p className="section-description">
            Definieren Sie zusätzliche Maßeinheiten, die bei der Zutatenerkennung verwendet werden.
            Standard-Einheiten wie g, kg, ml, l, TL, EL, Teelöffel, Esslöffel sind bereits vorinstalliert.
          </p>
          <div className="custom-units-container">
            <div className="custom-units-list">
              {(lists.customUnits || []).map((unit, index) => (
                <div key={index} className="custom-unit-item">
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => updateCustomUnitHandler(index, e.target.value)}
                    className="custom-unit-input"
                  />
                  <button
                    onClick={() => removeCustomUnitHandler(index)}
                    className="custom-unit-remove"
                    title="Einheit entfernen"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
            <div className="custom-unit-add-row">
              <input
                type="text"
                value={newCustomUnit}
                onChange={(e) => setNewCustomUnit(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addCustomUnitHandler()}
                placeholder="Neue Maßeinheit..."
                className="custom-unit-input"
              />
              <Button onClick={addCustomUnitHandler}>
                + Hinzufügen
              </Button>
            </div>
          </div>
        </div>

        <ListenUebersetzungen lists={lists} kiVorschlaege={isAdmin} />

        <div className="settings-actions">
          <Button variant="ghost" onClick={handleReset}>
            Auf Standard zurücksetzen
          </Button>
          <Button variant="primary" onClick={handleSave}>
            Einstellungen speichern
          </Button>
        </div>
      </>
        ) : activeTab === 'ai' ? (
          <>
            <div className="settings-tab-header">
              <h2>KI-Einstellungen</h2>
            </div>
            <div className="settings-section">
              <h3>Rezepttitel übersetzen</h3>
              <p className="section-description">
                Neue und geänderte Rezepttitel übersetzt die App automatisch vom deutschen Original ins Englische und
                Französische (Mehrsprachigkeit). Hier trägst du die Übersetzungen für die bestehenden Rezepte nach und
                erneuerst ältere, die noch nach den früheren Regeln entstanden sind; Rezepte mit passender Übersetzung
                werden übersprungen.
              </p>
              <UebersetzungBackfill
                aufruf={trageTitelUebersetzungenNach}
                textNurAdmins="Titelübersetzungen nachtragen dürfen nur Admins."
              />
            </div>
            <div className="settings-section">
              <h3>Rezeptinhalte übersetzen</h3>
              <p className="section-description">
                Zutaten und Zubereitungsschritte neuer und geänderter Rezepte übersetzt die App automatisch. Hier
                trägst du die Übersetzungen für die bestehenden Rezepte nach, zehn Rezepte je Schritt; das dauert
                länger und kostet mehr als bei den Titeln. Erneuert werden auch Übersetzungen, für die die KI ein
                deutsches Rezept noch für englisch oder französisch hielt. Rezepte mit passender Übersetzung werden
                übersprungen.
              </p>
              <UebersetzungBackfill
                aufruf={trageInhaltUebersetzungenNach}
                textNurAdmins="Inhaltsübersetzungen nachtragen dürfen nur Admins."
              />
            </div>
            <div className="settings-section">
              <h3>Listen, Menüs und Events übersetzen</h3>
              <p className="section-description">
                Namen und Beschreibungen neuer und geänderter privater Listen, Menüs und Events übersetzt die App
                automatisch. Hier trägst du die Übersetzungen für den Bestand aller Mitglieder nach, erst die Listen,
                dann die Menüs, dann die Events; Einträge mit passender Übersetzung und die öffentliche Liste werden
                übersprungen. Zählt zum Tageslimit der Titel.
              </p>
              <UebersetzungBackfill
                aufruf={trageTextUebersetzungenNach}
                textNurAdmins="Übersetzungen von Listen, Menüs und Events nachtragen dürfen nur Admins."
                einheit="Einträge"
              />
            </div>
            <div className="settings-section">
              <h3>Ablaufprofile nachtragen</h3>
              <p className="section-description">
                Für den Abendplaner zerlegt die KI jedes Rezept in Abschnitte mit Minuten, Händen und Gerät
                (Ablaufprofil). Autoren prüfen und bestätigen es am Rezept unter „Ablauf prüfen“. Hier trägst du
                die Profile für die bestehenden Rezepte nach, zwölf Rezepte je Schritt. Übersprungen werden Rezepte
                mit passendem Profil, ohne Zubereitungsschritte und solche, deren Schätzung für denselben Inhalt
                schon einmal verworfen wurde; hätte sie unter neuen Regeln eine Chance, gibt es genau einen neuen
                Versuch. Fehlen einem passenden Profil nur die Namen dessen, was nach jedem Schritt bereitsteht
                („Suppensud“ in der Mise en Place), kommen nur die dazu; Minuten und Bestätigung bleiben. Eine Schätzung bleibt gültig, bis sich das Rezept ändert; ein besserer Prompt ersetzt
                vorhandene Profile nicht. Zählt zum Tageslimit der Ablauf-Schätzungen.
              </p>
              <UebersetzungBackfill
                aufruf={trageAblaufprofileNach}
                textNurAdmins="Ablaufprofile nachtragen dürfen nur Admins."
                neuText="geschätzt oder benannt"
                startText="Ablaufprofile nachtragen"
              />
            </div>
            <div className="settings-section">
              <p className="prompt-help-text">
                Dieser Prompt wird für die KI-Rezepterkennung (Fotoscan &amp; Web-Import) verwendet. Änderungen werden sofort aktiv.
              </p>
              <textarea
                className="ai-prompt-textarea"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                rows={15}
              />
              <div className="prompt-actions">
                <Button
                  variant="ghost"
                  onClick={async () => {
                    if (window.confirm('Möchten Sie den KI-Prompt wirklich auf den Standard zurücksetzen?')) {
                      try {
                        const defaultPrompt = await resetAIRecipePrompt(currentUser?.id);
                        setAiPrompt(defaultPrompt);
                        setAiPromptHistory(await getAIRecipePromptHistory());
                        alert('KI-Prompt auf Standard zurückgesetzt!');
                      } catch (e) {
                        alert('Fehler beim Zurücksetzen: ' + e.message);
                      }
                    }
                  }}
                >
                  Auf Standard zurücksetzen
                </Button>
                <Button
                  variant="primary"
                  onClick={async () => {
                    try {
                      await saveAIRecipePrompt(aiPrompt, currentUser?.id);
                      setAiPromptHistory(await getAIRecipePromptHistory());
                      alert('KI-Prompt erfolgreich gespeichert!');
                    } catch (e) {
                      alert('Fehler beim Speichern: ' + e.message);
                    }
                  }}
                >
                  Speichern
                </Button>
              </div>
              {aiPromptHistory.length > 0 && (
                <div className="prompt-history">
                  <h3 className="prompt-history-title">Frühere Versionen</h3>
                  <p className="prompt-help-text">
                    Wiederhergestellte Versionen werden in das Textfeld oben geladen, aber erst mit „Speichern“ aktiv.
                  </p>
                  <ul className="prompt-history-list">
                    {aiPromptHistory.map((entry) => {
                      const changedByLabel = entry.archivedBy === 'system-migration'
                        ? 'Automatische Migration (Server)'
                        : allUsers.find((u) => u.id === entry.archivedBy)?.email || entry.archivedBy || 'Unbekannt';
                      const changedAtLabel = entry.archivedAt?.toDate
                        ? entry.archivedAt.toDate().toLocaleString('de-DE')
                        : 'Unbekanntes Datum';
                      return (
                        <li key={entry.id} className="prompt-history-entry">
                          <span className="prompt-history-meta">
                            {changedAtLabel} · {changedByLabel}
                          </span>
                          <Button variant="ghost" onClick={() => setAiPrompt(entry.prompt)}>
                            In Textfeld laden
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          </>
        ) : activeTab === 'faq' ? (
          <>
            <div className="settings-tab-header">
              <h2>Kochschule</h2>
            </div>
            <div className="settings-section">
              <p className="section-description">
                Hier kannst du Kochschule-Einträge anlegen und pflegen. Einträge können optional als „nur für Administratoren sichtbar" markiert werden.
              </p>

              {/* FAQ Import aus FAQ.md */}
              <div className="faq-import-section">
                <h4>FAQ aus FAQ.md importieren</h4>
                <p className="section-description">
                  Importiert alle Einträge aus der <code>FAQ.md</code>-Datei automatisch als FAQ-Einträge. Bereits vorhandene Einträge werden nicht gelöscht.
                </p>
                <Button
                  variant="secondary"
                  onClick={handleImportFaqFromMd}
                  loading={importingFaq}
                >
                  {importingFaq ? 'Importiere …' : 'FAQ.md importieren'}
                </Button>
              </div>

              {/* FAQ form */}
              <div className="faq-form">
                <h4>{editingFaqId ? 'Kochschule-Eintrag bearbeiten' : 'Neuen Kochschule-Eintrag hinzufügen'}</h4>
                <div className="list-input">
                  <input
                    type="text"
                    placeholder="Titel (z.B. Wie lege ich ein neues Rezept an?)"
                    value={faqForm.title}
                    onChange={(e) => setFaqForm(prev => ({ ...prev, title: e.target.value }))}
                  />
                </div>
                <div className="list-input">
                  <textarea
                    className="faq-description-input"
                    placeholder="Beschreibung – locker und verständlich formuliert (z.B. Klick auf das große Plus rechts unten und fülle die Felder aus. Fertig!)"
                    value={faqForm.description}
                    rows={4}
                    onChange={(e) => setFaqForm(prev => ({ ...prev, description: e.target.value }))}
                  />
                </div>
                <div className="faq-level-select">
                  <label htmlFor="faqLevelSelect">Ebene:</label>
                  <select
                    id="faqLevelSelect"
                    value={faqForm.level ?? 1}
                    onChange={(e) => setFaqForm(prev => ({ ...prev, level: Number(e.target.value) }))}
                  >
                    <option value={0}>0 – Abschnittsüberschrift</option>
                    <option value={1}>1 – Frage/Antwort</option>
                    <option value={2}>2 – Eingerückt</option>
                  </select>
                </div>
                <div className="faq-admin-only-section">
                  <label className="faq-admin-only-label">
                    <input
                      type="checkbox"
                      checked={faqForm.adminOnly ?? false}
                      onChange={(e) => setFaqForm(prev => ({ ...prev, adminOnly: e.target.checked }))}
                    />
                    Nur für Administratoren sichtbar
                  </label>
                </div>
                <div className="faq-visibility-section">
                  <span className="faq-visibility-title">Sichtbarkeit:</span>
                  <label className="faq-visibility-label">
                    <input
                      type="checkbox"
                      checked={faqForm.showOnDesktop ?? true}
                      onChange={(e) => setFaqForm(prev => ({ ...prev, showOnDesktop: e.target.checked }))}
                    />
                    Desktop
                  </label>
                  <label className="faq-visibility-label">
                    <input
                      type="checkbox"
                      checked={faqForm.showOnMobile ?? true}
                      onChange={(e) => setFaqForm(prev => ({ ...prev, showOnMobile: e.target.checked }))}
                    />
                    Mobil
                  </label>
                </div>
                <div className="faq-screenshot-section">
                  <label>Screenshot (optional):</label>
                  {faqForm.screenshot ? (
                    <div className="faq-screenshot-preview">
                      <img src={faqForm.screenshot} alt="Screenshot" className="faq-screenshot-img" />
                      <Button onClick={() => setFaqForm(prev => ({ ...prev, screenshot: null }))}>
                        Entfernen
                      </Button>
                    </div>
                  ) : (
                    <label htmlFor="faqScreenshotFile" className="image-upload-label">
                      {uploadingFaqScreenshot ? 'Hochladen...' : 'Screenshot hochladen'}
                    </label>
                  )}
                  <input
                    type="file"
                    id="faqScreenshotFile"
                    accept="image/*"
                    onChange={handleFaqScreenshotUpload}
                    style={{ display: 'none' }}
                    disabled={uploadingFaqScreenshot}
                  />
                </div>
                <div className="faq-form-actions">
                  {editingFaqId && (
                    <Button variant="secondary" onClick={handleCancelFaqEdit}>
                      Abbrechen
                    </Button>
                  )}
                  <Button
                    variant="primary"
                    onClick={handleSaveFaq}
                    loading={savingFaq}
                  >
                    {savingFaq ? 'Speichert …' : editingFaqId ? 'Kochschule-Eintrag aktualisieren' : 'Kochschule-Eintrag hinzufügen'}
                  </Button>
                </div>
              </div>

              {/* FAQ list */}
              {visibleFaqs.length === 0 ? (
                <p className="section-description">Noch keine Kochschule-Einträge vorhanden. Füge oben den ersten Eintrag hinzu!</p>
              ) : (
                <>
                  {faqSelectedIds.length > 0 && (
                    <div className="faq-indent-toolbar">
                      <span className="faq-indent-toolbar-label">{faqSelectedIds.length} ausgewählt:</span>
                      <Button onClick={() => handleFaqIndent(-1)} title="Ausrücken">
                        ← Ausrücken
                      </Button>
                      <Button onClick={() => handleFaqIndent(1)} title="Einrücken">
                        Einrücken →
                      </Button>
                    </div>
                  )}
                  <div className="faq-list">
                    {visibleFaqs.map((faq, faqIndex) => {
                      const isSelected = faqSelectedIds.includes(faq.id);
                      return (
                        <LoeschZeile
                          key={faq.id}
                          name={faqDisplayName(faq)}
                          onRemove={() => handleDeleteFaq(faq)}
                          knopf={false}
                          className={faq.level > 1 ? 'faq-list-item--indented' : ''}
                          inhaltClassName={`faq-list-item${faq.level === 0 ? ' faq-list-item--heading' : ''}${isSelected ? ' faq-list-item--selected' : ''}`}
                        >
                          <div className="faq-list-item-header">
                            <input
                              type="checkbox"
                              className="faq-list-item-checkbox"
                              checked={isSelected}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setFaqSelectedIds(prev => [...prev, faq.id]);
                                } else {
                                  setFaqSelectedIds(prev => prev.filter(id => id !== faq.id));
                                }
                              }}
                              aria-label="Auswählen"
                            />
                            <strong className="faq-list-item-title">{renderBoldText(faq.title)}</strong>
                            <span className="faq-list-item-level">Ebene {faq.level ?? 1}</span>
                            {faq.adminOnly && (
                              <span className="faq-admin-badge" title="Nur für Administratoren sichtbar">Admin</span>
                            )}
                            {(faq.showOnDesktop !== false) && (
                              <span className="faq-visibility-badge" title="Auf Desktop sichtbar">Desktop</span>
                            )}
                            {(faq.showOnMobile !== false) && (
                              <span className="faq-visibility-badge" title="Auf Mobilgeräten sichtbar">Mobil</span>
                            )}
                            <div className="faq-list-item-actions">
                              <RowIconButton
                                label={`${faqDisplayName(faq)} nach oben`}
                                onClick={() => handleFaqMoveUp(faq.id)}
                                disabled={faqIndex === 0}
                              >
                                <ArrowVerticalIcon up />
                              </RowIconButton>
                              <RowIconButton
                                label={`${faqDisplayName(faq)} nach unten`}
                                onClick={() => handleFaqMoveDown(faq.id)}
                                disabled={faqIndex === visibleFaqs.length - 1}
                              >
                                <ArrowVerticalIcon />
                              </RowIconButton>
                              <RowIconButton label={`${faqDisplayName(faq)} bearbeiten`} onClick={() => handleEditFaq(faq)}>
                                <PencilIcon />
                              </RowIconButton>
                              <DeleteRowButton className={LOESCH_KNOPF} itemName={faqDisplayName(faq)} onClick={() => handleDeleteFaq(faq)} />
                            </div>
                          </div>
                          {faq.description && (
                            <p className="faq-list-item-description">{renderBoldText(faq.description)}</p>
                          )}
                          {faq.screenshot && (
                            <img src={faq.screenshot} alt="Screenshot" className="faq-list-screenshot" />
                          )}
                        </LoeschZeile>
                      );
                    })}
                  </div>
                </>
              )}
              <UndoSnackbar message={lastFaqBanner?.message} onUndo={() => lastFaqBanner && faqUndo.undoDelete(lastFaqBanner.id)} />
            </div>
          </>
        ) : activeTab === 'buttonIconsV2' ? (
          <ButtonIconsAdminTab />
        ) : activeTab === 'entdeckt' ? (
          <DiscoverTopicsTab currentUser={currentUser} allRecipes={allRecipes} />
        ) : activeTab === 'saisonmatrix' ? (
          <SeasonMatrixTab currentUser={currentUser} />
        ) : activeTab === 'naehrwerte' ? (
          <NutritionReferenceTab currentUser={currentUser} allRecipes={allRecipes} />
        ) : activeTab === 'getraenkegewichte' ? (
          <DrinkWeightsTab currentUser={currentUser} />
        ) : (
          <UserManagement onBack={() => setActiveTab('general')} currentUser={currentUser} allUsers={allUsers} />
        )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Settings;
