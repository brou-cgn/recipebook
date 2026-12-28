import React, { useState, useEffect, useRef, useMemo } from 'react';
import { defaultIcon, defaultButtonIcon } from '../utils/defaultButtonIcons';
import StarIcon from './icons/StarIcon';
import TrashIcon from './icons/TrashIcon';
import './RecipeForm.css';
import Button from './Button';
import { removeEmojis, containsEmojis } from '../utils/emojiUtils';
import { fileToBase64, isBase64Image, analyzeImageBrightness, generateThumbnailBlob } from '../utils/imageUtils';
import { uploadRecipeImage, uploadRecipeThumbnail } from '../utils/storageUtils';
import { useUngespeicherteFotos } from '../hooks/useUngespeicherteFotos';
import { getCustomLists, saveCustomLists, DEFAULT_BUTTON_ICONS, getEffectiveIcon, getDarkModePreference } from '../utils/customLists';
import { addCuisineProposal } from '../utils/cuisineProposalsFirestore';
import { getUsers, isCurrentUserAdmin, getUserAiOcrScanCount } from '../utils/userManagement';
import { eigeneRezeptBilder, hatEigenesBild, istKategoriebildUrl, kategorieBilderVollstaendig, ladeKategorieBilder, ohneGespeicherteKategoriebilder } from '../utils/rezeptBilder';
import useKategorieBilder from '../hooks/useKategorieBilder';
import { formatIngredientSpacing, expandSaltAndPepperIngredients } from '../utils/ingredientUtils';
import { rephraseRecipeSteps, applyRecipeVersionChanges } from '../utils/aiOcrService';
import { buildVersionRequest, mergeVersionChanges } from '../utils/versionChanges';
import { encodeRecipeLink, decodeRecipeLink, containsHashForTypeahead } from '../utils/recipeLinks';
import { getAutoAssignedIngredients } from '../utils/ingredientIdMatching';
import { useNutritionReference } from '../contexts/NutritionReferenceContext';
import { resolveImportGroupContext } from '../utils/recipeGroupContext';
import { useRecipeImportQueue } from '../contexts/RecipeImportQueueContext';
import RecipeImportModal from './RecipeImportModal';
import OcrScanModal from './OcrScanModal';
import WebImportModal from './WebImportModal';
import { quellenLinkAusImport } from '../utils/webImportService';
import RecipeTypeahead from './RecipeTypeahead';
import DeleteRowButton from './DeleteRowButton';
import SavingOverlay from './SavingOverlay';
import ConfirmDialog from './ConfirmDialog';
import RecipeVersionDescribe from './RecipeVersionDescribe';
import useUndoableDelete from '../hooks/useUndoableDelete';
import { withSignatureStep } from '../utils/signatureStep';
import { schrittNummern } from '../utils/schrittNummern';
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
import useSwipeToDelete, { SWIPE_DIRECTION_LOCK_THRESHOLD } from '../hooks/useSwipeToDelete';
import { useListenwerte, useRezeptTitel, useSprache, useTexte } from '../contexts/SpracheContext';
import { ergebnisText } from '../i18n/texte';
import { STANDARD_SPRACHE } from '../i18n/sprachen';
import rezeptformularTexte from '../i18n/texte/rezeptformular';
import allgemeinTexte from '../i18n/texte/allgemein';
import useListenName from '../hooks/useListenName';

// Max. parallel recipe photo uploads when several photos are picked at once.
const IMAGE_UPLOAD_CONCURRENCY = 3;

// Die runden Buttons unten (Abbrechen, Speichern) gibt es nur bis 768 px Breite
// (RecipeForm.css); darüber stehen Abbrechen und Aktualisieren im Kopf.
const hasFormFab = () => window.innerWidth <= 768;

/**
 * Vergleichbarer Stand der Formularfelder, die gespeichert werden. Leere Zutaten- und
 * Schrittzeilen zählen nicht (sie werden beim Speichern verworfen), Zahlen und Texte
 * werden gleich behandelt (Eingabefelder liefern Text, das Rezept Zahlen).
 * Dient der Frage, ob im Formular "Rezept bearbeiten" schon etwas geändert wurde.
 * @param {Object} values - Werte der Formularfelder
 * @returns {string}
 */
function formSnapshot(values) {
  const scalar = (value) => (value === undefined || value === null ? '' : String(value));
  const rows = (list) => (list || []).filter((item) => (item?.text || '').trim() !== '');
  return JSON.stringify({
    title: values.title,
    image: values.image,
    images: values.images,
    portionen: scalar(values.portionen),
    portionUnitId: values.portionUnitId,
    kulinarik: values.kulinarik,
    schwierigkeit: scalar(values.schwierigkeit),
    kochdauer: scalar(values.kochdauer),
    speisekategorie: values.speisekategorie,
    ingredients: rows(values.ingredients),
    steps: rows(values.steps),
    isPrivate: Boolean(values.isPrivate),
    sourceUrl: values.sourceUrl,
    authorId: values.authorId,
    notizen: (values.notizen || '').trim(),
  });
}

// Ganze Zahl aus einem Eingabefeld (Zahl oder Text), sonst null.
const toInteger = (value) => {
  const parsed = parseInt(value, 10);
  return Number.isInteger(parsed) ? parsed : null;
};

// Sortable Ingredient Item Component
function SortableIngredient({ id, item, index, onChange, onRemove, canRemove, onToggleType, swipeDeleteIcon }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });
  // Texte des Rezeptformulars (Mehrsprachigkeit PR 6h)
  const t = useTexte(rezeptformularTexte);

  const [showContextMenu, setShowContextMenu] = useState(false);
  const [contextMenuPos, setContextMenuPos] = useState({ top: 0, right: 0 });
  const longPressTimerRef = useRef(null);
  const inputRef = useRef(null);

  const startLongPress = () => {
    longPressTimerRef.current = setTimeout(() => {
      if (inputRef.current) {
        const rect = inputRef.current.getBoundingClientRect();
        setContextMenuPos({ top: rect.top, right: window.innerWidth - rect.right });
      }
      setShowContextMenu(true);
    }, 500);
  };

  const cancelLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const { offset, isDeleteVisible, reset, handlers } = useSwipeToDelete({
    disabled: !canRemove,
    onMove: (info) => {
      if (!info || (info.direction === 'horizontal' && info.deltaX < 0) || info.absY > SWIPE_DIRECTION_LOCK_THRESHOLD) {
        cancelLongPress();
      }
    },
  });

  const baseTransform = CSS.Transform.toString(transform);

  const style = {
    transform: baseTransform,
    transition,
    opacity: isDragging ? 0.5 : 1,
  };
  const swipeContentStyle = {
    transform: `translateX(${offset}px)`,
    transition: isDragging ? transition : 'transform 0.15s ease',
  };

  // Handle both old string format and new object format
  const isHeading = typeof item === 'object' && item.type === 'heading';
  const text = typeof item === 'object' ? item.text : item;

  // Decode recipe links to show a human-readable name in the edit view
  const recipeLink = !isHeading ? decodeRecipeLink(text) : null;
  const displayValue = recipeLink
    ? recipeLink.quantityPrefix
      ? `${recipeLink.quantityPrefix} ${recipeLink.recipeName}`
      : recipeLink.recipeName
    : text;

  const handleContextMenu = (e) => {
    e.preventDefault();
    if (inputRef.current) {
      const rect = inputRef.current.getBoundingClientRect();
      setContextMenuPos({ top: rect.top, right: window.innerWidth - rect.right });
    }
    setShowContextMenu(true);
  };

  const handleTouchStart = (e) => {
    startLongPress();
    handlers.onTouchStart(e);
  };

  const handleTouchEnd = (e) => {
    cancelLongPress();
    handlers.onTouchEnd(e);
  };

  const handleTouchCancel = (e) => {
    cancelLongPress();
    handlers.onTouchCancel(e);
  };

  const handleSwipeDeleteClick = () => {
    onRemove(index, { fromSwipe: true });
    reset();
  };

  useEffect(() => () => cancelLongPress(), []);

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`form-list-item ${isDragging ? 'dragging' : ''} ${isHeading ? 'heading-item' : ''}${offset < 0 ? ' swipe-delete-active' : ''}`}
    >
      {canRemove && (
        <div className="swipe-delete-background" aria-hidden={!isDeleteVisible}>
          {isDeleteVisible && (
            <button
              type="button"
              className="swipe-delete-action"
              onClick={handleSwipeDeleteClick}
              aria-label={isHeading ? t('ueberschriftLoeschen') : t('zutatLoeschen')}
            >
              {isBase64Image(swipeDeleteIcon) ? (
                <img src={swipeDeleteIcon} alt="" className="swipe-delete-icon-image" draggable="false" />
              ) : (
                <span className="swipe-delete-icon-text">{swipeDeleteIcon || <TrashIcon />}</span>
              )}
            </button>
          )}
        </div>
      )}
      <div className="input-wrapper has-drag-handle" style={swipeContentStyle}>
        <input
          ref={inputRef}
          type="text"
          value={displayValue}
          readOnly={!!recipeLink}
          onChange={(e) => onChange(index, e.target.value)}
          placeholder={isHeading ? t('zwischenueberschrift') : t('zutatNummer', { nummer: index + 1 })}
          className={`${isHeading ? 'heading-input' : ''} ${recipeLink ? 'recipe-link-input' : ''}`}
          title={recipeLink ? t('verlinktesRezept', { name: recipeLink.recipeName }) : undefined}
          onContextMenu={handleContextMenu}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchCancel}
          onTouchMove={handlers.onTouchMove}
        />
        <button
          type="button"
          className="drag-handle"
          {...attributes}
          {...listeners}
          aria-label={t('zutatVerschieben')}
        >
          ⋮⋮
        </button>
      </div>
      <div className="form-list-item-delete-col">
        {canRemove && (
          <DeleteRowButton
            itemName={isHeading ? (text || t('ueberschrift')) : (text || t('zutat'))}
            onClick={() => onRemove(index)}
          />
        )}
      </div>
      {showContextMenu && (
        <>
          <div
            className="context-menu-backdrop"
            onClick={() => setShowContextMenu(false)}
          />
          <div
            className="ingredient-context-menu"
            style={{ top: contextMenuPos.top, right: contextMenuPos.right }}
          >
            <button
              type="button"
              onClick={() => { onToggleType(index); setShowContextMenu(false); }}
            >
              {isHeading ? t('alsZutat') : t('alsUeberschrift')}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

// Sortable Step Item Component
function SortableStep({ id, item, index, stepNumber, onChange, onRemove, canRemove, onToggleType, swipeDeleteIcon }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });
  const t = useTexte(rezeptformularTexte);

  const [showContextMenu, setShowContextMenu] = useState(false);
  const [contextMenuPos, setContextMenuPos] = useState({ top: 0, right: 0 });
  const longPressTimerRef = useRef(null);

  const startLongPress = () => {
    longPressTimerRef.current = setTimeout(() => {
      if (textareaRef.current) {
        const rect = textareaRef.current.getBoundingClientRect();
        setContextMenuPos({ top: rect.top, right: window.innerWidth - rect.right });
      }
      setShowContextMenu(true);
    }, 500);
  };

  const cancelLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const { offset, isDeleteVisible, reset, handlers } = useSwipeToDelete({
    disabled: !canRemove,
    onMove: (info) => {
      if (!info || (info.direction === 'horizontal' && info.deltaX < 0) || info.absY > SWIPE_DIRECTION_LOCK_THRESHOLD) {
        cancelLongPress();
      }
    },
  });

  const baseTransform = CSS.Transform.toString(transform);

  const style = {
    transform: baseTransform,
    transition,
    opacity: isDragging ? 0.5 : 1,
  };
  const swipeContentStyle = {
    transform: `translateX(${offset}px)`,
    transition: isDragging ? transition : 'transform 0.15s ease',
  };

  // Handle both old string format and new object format
  const isHeading = typeof item === 'object' && item.type === 'heading';
  const text = typeof item === 'object' ? item.text : item;

  const textareaRef = useRef(null);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${textarea.scrollHeight}px`;
    }
  }, [text]);

  const handleContextMenu = (e) => {
    e.preventDefault();
    if (textareaRef.current) {
      const rect = textareaRef.current.getBoundingClientRect();
      setContextMenuPos({ top: rect.top, right: window.innerWidth - rect.right });
    }
    setShowContextMenu(true);
  };

  const handleTouchStart = (e) => {
    startLongPress();
    handlers.onTouchStart(e);
  };

  const handleTouchEnd = (e) => {
    cancelLongPress();
    handlers.onTouchEnd(e);
  };

  const handleTouchCancel = (e) => {
    cancelLongPress();
    handlers.onTouchCancel(e);
  };

  const handleSwipeDeleteClick = () => {
    onRemove(index, { fromSwipe: true });
    reset();
  };

  useEffect(() => () => cancelLongPress(), []);

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`form-list-item ${isDragging ? 'dragging' : ''} ${isHeading ? 'heading-item' : ''}${offset < 0 ? ' swipe-delete-active' : ''}`}
    >
      {canRemove && (
        <div className="swipe-delete-background" aria-hidden={!isDeleteVisible}>
          {isDeleteVisible && (
            <button
              type="button"
              className="swipe-delete-action"
              onClick={handleSwipeDeleteClick}
              aria-label={isHeading ? t('ueberschriftLoeschen') : t('schrittLoeschen')}
            >
              {isBase64Image(swipeDeleteIcon) ? (
                <img src={swipeDeleteIcon} alt="" className="swipe-delete-icon-image" draggable="false" />
              ) : (
                <span className="swipe-delete-icon-text">{swipeDeleteIcon || <TrashIcon />}</span>
              )}
            </button>
          )}
        </div>
      )}
      <div className="input-wrapper has-drag-handle" style={swipeContentStyle}>
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => onChange(index, e.target.value)}
          placeholder={isHeading ? t('zwischenueberschrift') : t('schrittNummer', { nummer: stepNumber })}
          rows={isHeading ? '1' : '2'}
          className={isHeading ? 'heading-input' : ''}
          onContextMenu={handleContextMenu}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchCancel}
          onTouchMove={handlers.onTouchMove}
        />
        <button
          type="button"
          className="drag-handle"
          {...attributes}
          {...listeners}
          aria-label={t('schrittVerschieben')}
        >
          ⋮⋮
        </button>
      </div>
      <div className="form-list-item-delete-col">
        {canRemove && (
          <DeleteRowButton
            itemName={isHeading ? (text || t('ueberschrift')) : (text || t('schritt'))}
            onClick={() => onRemove(index)}
          />
        )}
      </div>
      {showContextMenu && (
        <>
          <div
            className="context-menu-backdrop"
            onClick={() => setShowContextMenu(false)}
          />
          <div
            className="ingredient-context-menu"
            style={{ top: contextMenuPos.top, right: contextMenuPos.right }}
          >
            <button
              type="button"
              onClick={() => { onToggleType(index); setShowContextMenu(false); }}
            >
              {isHeading ? t('alsSchritt') : t('alsUeberschrift')}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function RecipeForm({ recipe, onSave, onBulkImport, onCancel, currentUser, isCreatingVersion = false, versionChangeSummary = '', allRecipes = [], activeGroupId = null, groups = [], publicGroupId, privateLists = [], initialWebImportUrl = '', initialWebImportAuthorId = '', onSelectTempRecipe }) {
  const [title, setTitle] = useState('');
  const [image, setImage] = useState('');
  // Array of { url: string, isDefault: boolean } for multi-image support
  const [images, setImages] = useState([]);
  // Kategoriebilder, um ein noch im Rezept gespeichertes zu erkennen (Tech-Check P34, PR 2b):
  // Es wird beim Speichern entfernt und in der Bildliste als Kategoriebild gekennzeichnet.
  const kategorieBilder = useKategorieBilder();
  const ungespeicherteFotos = useUngespeicherteFotos();
  const istGespeichertesKategoriebild = (url) => kategorieBilderVollstaendig() && istKategoriebildUrl(url, kategorieBilder);
  const [portionen, setPortionen] = useState('');
  const [portionUnitId, setPortionUnitId] = useState('portion');
  const [kulinarik, setKulinarik] = useState([]);
  const [schwierigkeit, setSchwierigkeit] = useState(0);
  const [kochdauer, setKochdauer] = useState('');
  const [speisekategorie, setSpeisekategorie] = useState([]);
  // Set by a failed save attempt; the message disappears as soon as a category is picked.
  const [categoryMissing, setCategoryMissing] = useState(false);
  const categoryGroupRef = useRef(null);
  const [sourceUrl, setSourceUrl] = useState('');
  // Notizen (Tech-Check P39): Arbeitsnotiz, nur hier im Formular, nicht in der Rezeptansicht
  const [notizen, setNotizen] = useState('');
  const [ingredients, setIngredients] = useState([{ type: 'ingredient', text: '' }]);
  const [steps, setSteps] = useState([{ type: 'step', text: '' }]);
  const [rephrasingSteps, setRephrasingSteps] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageUploadProgress, setImageUploadProgress] = useState(null); // { done, total } while uploading
  const [wartetAufFotos, setWartetAufFotos] = useState(false); // Speichern gewünscht, Fotos laden noch hoch
  const [authorId, setAuthorId] = useState('');
  const [parentRecipeId, setParentRecipeId] = useState('');
  const [showImportModal, setShowImportModal] = useState(false);
  const [showOcrModal, setShowOcrModal] = useState(false);
  const [showWebImportModal, setShowWebImportModal] = useState(false);
  const [ocrImagesBase64, setOcrImagesBase64] = useState([]);
  const [customLists, setCustomLists] = useState({
    cuisineTypes: [],
    mealCategories: [],
    units: [],
    portionUnits: []
  });
  const [newCuisineInput, setNewCuisineInput] = useState('');
  const [newCuisineLoading, setNewCuisineLoading] = useState(false);
  const [newCuisineDuplicateHint, setNewCuisineDuplicateHint] = useState(false);
  // Cuisines the import recognized but the list doesn't have yet - offered as
  // "Neu: …?" pills; a click creates the type via handleNewCuisinePillClick.
  const [kulinarikVorschlag, setKulinarikVorschlag] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [buttonIcons, setButtonIcons] = useState({ ...DEFAULT_BUTTON_ICONS });
  const [isDarkMode, setIsDarkMode] = useState(getDarkModePreference);
  const [showTypeahead, setShowTypeahead] = useState(false);
  const [typeaheadIngredientIndex, setTypeaheadIngredientIndex] = useState(null);
  // Private checkbox state - only visible to admins
  const [isPrivate, setIsPrivate] = useState(false);
  // Selected private list for new recipes
  const [selectedPrivateListId, setSelectedPrivateListId] = useState('');
  // AI OCR daily limit state
  const [aiOcrLimitReached, setAiOcrLimitReached] = useState(false);
  const [aiOcrDailyLimit, setAiOcrDailyLimit] = useState(20);
  // Tracks whether the web import default list pre-selection has been applied
  const webImportListPreselected = useRef(false);
  // Tracks which pending-import id the review-list pre-selection was already
  // applied for (RecipeForm isn't remounted between reviewed imports, so a
  // plain boolean ref would only fire for the first one).
  const tempReviewListPreselected = useRef(null);
  // FAB button pressed state for animation
  const [fabPressed, setFabPressed] = useState(false);
  // Saving state to show loading overlay and disable FAB button
  const [isSaving, setIsSaving] = useState(false);
  // Form ref for FAB button
  const formRef = useRef(null);
  // Cancel button press state
  const [cancelPressed, setCancelPressed] = useState(false);
  const ingredientUndo = useUndoableDelete();
  const stepUndo = useUndoableDelete();
  // Bearbeiten mit KI (Berechtigung versionDictation, wie "Eigene Version erstellen"):
  // Stand der Felder beim Laden des Rezepts; solange das Formular ihm entspricht,
  // zeigt der runde Button unten rechts "Bearbeiten" statt "Speichern".
  const [formBaseline, setFormBaseline] = useState(null);
  const [isDescribingEdit, setIsDescribingEdit] = useState(false);
  const [aiEditHasText, setAiEditHasText] = useState(false);
  const [aiEditSummary, setAiEditSummary] = useState('');
  // Weiter-Aktion des Beschreibungs-Overlays; wird vom runden Button ausgelöst.
  const aiEditContinueRef = useRef(null);

  // Nutrition reference rows for auto-assigning ingredient IDs
  const { rows: nutritionReferenceRows } = useNutritionReference();

  // Texte des Rezeptformulars (Mehrsprachigkeit PR 6h). Kulinarik, Speisekategorien und Portionseinheiten
  // erscheinen übersetzt und werden auch unter ihrer Übersetzung gefunden; gespeichert bleiben die deutschen Werte.
  const t = useTexte(rezeptformularTexte);
  const listenName = useListenName();
  const tAllgemein = useTexte(allgemeinTexte);
  const { sprache } = useSprache();
  const listen = useListenwerte();
  const zeigeTitel = useRezeptTitel();
  const kulinarikGleich = (name, begriff) => name.toLowerCase() === begriff || listen.kulinarik(name).toLowerCase() === begriff;

  // Derived cuisine pill lists for the pill-based cuisine selector
  const visibleCuisinePills = useMemo(() => {
    const allTypes = customLists.cuisineTypes || [];
    const term = newCuisineInput.trim().toLowerCase();
    if (!term) return allTypes;
    return allTypes.filter((name) => name.toLowerCase().includes(term) || listen.kulinarik(name).toLowerCase().includes(term));
  }, [customLists.cuisineTypes, newCuisineInput, listen]);

  const visibleCuisineSuggestions = useMemo(() => {
    const known = (customLists.cuisineTypes || []).flatMap((typ) => [typ.toLowerCase(), listen.kulinarik(typ).toLowerCase()]);
    return kulinarikVorschlag.filter((name) => !known.includes(name.toLowerCase()));
  }, [kulinarikVorschlag, customLists.cuisineTypes, listen]);

  const orderedCuisinePills = useMemo(() => {
    const active = visibleCuisinePills.filter((name) => kulinarik.includes(name));
    const inactive = visibleCuisinePills.filter((name) => !kulinarik.includes(name));
    return [...active, ...inactive];
  }, [visibleCuisinePills, kulinarik]);

  const visibleMealCategoryPills = useMemo(() => {
    const allCategories = customLists.mealCategories || [];
    const term = newCuisineInput.trim().toLowerCase();
    if (!term) return allCategories;
    return allCategories.filter((name) => name.toLowerCase().includes(term) || listen.text('mealCategories', name).toLowerCase().includes(term));
  }, [customLists.mealCategories, newCuisineInput, listen]);

  const orderedMealCategoryPills = useMemo(() => {
    const active = visibleMealCategoryPills.filter((name) => speisekategorie.includes(name));
    const inactive = visibleMealCategoryPills.filter((name) => !speisekategorie.includes(name));
    return [...active, ...inactive];
  }, [visibleMealCategoryPills, speisekategorie]);

  // Auto-open WebImportModal when initialWebImportUrl is provided on mount
  useEffect(() => {
    if (initialWebImportUrl && !recipe) {
      setShowWebImportModal(true);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialWebImportUrl]);

  // Pre-select the user's default private list when opening via deeplink web import
  useEffect(() => {
    if (!initialWebImportUrl || recipe || webImportListPreselected.current) return;
    if (privateLists.length === 0 || !currentUser) return;
    webImportListPreselected.current = true;
    const defaultId = currentUser.defaultWebImportListId;
    const listExists = defaultId && privateLists.some(l => l.id === defaultId);
    setSelectedPrivateListId(listExists ? defaultId : privateLists[0].id);
  }, [initialWebImportUrl, privateLists, currentUser, recipe]);

  // Pre-select a private list when reviewing a finished background import
  // (Webimport/Foto-Scan/Universal-Import all land here, not just the
  // deeplink case above): keep the list the import already carries, if any,
  // otherwise default to the user's configured Inspirationssammlung list.
  useEffect(() => {
    if (!recipe?.isTemp || isCreatingVersion) return;
    if (tempReviewListPreselected.current === recipe.id) return;
    if (privateLists.length === 0) return;
    tempReviewListPreselected.current = recipe.id;
    const importListId = recipe.groupType === 'private' ? recipe.groupId : null;
    if (importListId && privateLists.some(l => l.id === importListId)) {
      setSelectedPrivateListId(importListId);
      return;
    }
    const defaultId = currentUser?.defaultWebImportListId;
    const listExists = defaultId && privateLists.some(l => l.id === defaultId);
    setSelectedPrivateListId(listExists ? defaultId : '');
  }, [recipe, privateLists, currentUser, isCreatingVersion]);

  // Drag and drop sensors with touch support
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 200,
        tolerance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Helper function to normalize items (convert strings to objects if needed)
  const normalizeIngredients = (items) => {
    if (!items || items.length === 0) return [{ type: 'ingredient', text: '' }];
    return items.map(item => {
      if (typeof item === 'string') {
        return { type: 'ingredient', text: item };
      }
      return item;
    });
  };

  // Helper function to normalize steps (convert strings to objects if needed)
  const normalizeSteps = (items) => {
    if (!items || items.length === 0) return [{ type: 'step', text: '' }];
    return items.map(item => {
      if (typeof item === 'string') {
        return { type: 'step', text: item };
      }
      return item;
    });
  };

  // Nur ein Rezept mit gespeichertem Bild kann ein Kategoriebild enthalten
  useEffect(() => {
    if (recipe && hatEigenesBild(recipe)) ladeKategorieBilder();
  }, [recipe]);

  useEffect(() => {
    if (recipe) {
      const loaded = {
        title: recipe.title || '',
        image: recipe.image || '',
        // Load images array: prefer stored images array, fall back to single image field
        images: eigeneRezeptBilder(recipe),
        portionen: recipe.portionen ?? '',
        portionUnitId: recipe.portionUnitId || 'portion',
        // Handle both old string format and new array format for kulinarik
        kulinarik: Array.isArray(recipe.kulinarik) ? recipe.kulinarik : (recipe.kulinarik ? [recipe.kulinarik] : []),
        schwierigkeit: recipe.schwierigkeit || 3,
        kochdauer: recipe.kochdauer ?? '',
        // Handle both old string format and new array format for speisekategorie
        speisekategorie: Array.isArray(recipe.speisekategorie)
          ? recipe.speisekategorie
          : (recipe.speisekategorie ? [recipe.speisekategorie] : []),
        ingredients: recipe.ingredients?.length > 0 ? normalizeIngredients(recipe.ingredients) : [{ type: 'ingredient', text: '' }],
        steps: recipe.steps?.length > 0 ? normalizeSteps(recipe.steps) : [{ type: 'step', text: '' }],
        isPrivate: recipe.isPrivate || false,
        // Fehlt sourceUrl, den Link aus der Importquelle übernehmen: Das Speichern
        // entfernt importSource (importFelderZumLoeschen in recipeFirestore.js).
        sourceUrl: recipe.sourceUrl || quellenLinkAusImport(recipe.importSource),
        // If creating a version, set current user as author
        authorId: isCreatingVersion ? (currentUser?.id || '') : (recipe.authorId || currentUser?.id || ''),
        notizen: typeof recipe.notizen === 'string' ? recipe.notizen : '',
      };
      setTitle(loaded.title);
      setImage(loaded.image);
      setImages(loaded.images);
      setPortionen(loaded.portionen);
      setPortionUnitId(loaded.portionUnitId);
      setKulinarik(loaded.kulinarik);
      setKulinarikVorschlag(Array.isArray(recipe.kulinarikVorschlag) ? recipe.kulinarikVorschlag : []);
      setSchwierigkeit(loaded.schwierigkeit);
      setKochdauer(loaded.kochdauer);
      setSpeisekategorie(loaded.speisekategorie);
      setIngredients(loaded.ingredients);
      setSteps(loaded.steps);
      setIsPrivate(loaded.isPrivate);
      setSourceUrl(loaded.sourceUrl);
      setNotizen(loaded.notizen);
      setAuthorId(loaded.authorId);
      // A version tracks its parent
      setParentRecipeId(isCreatingVersion ? (recipe.id || '') : (recipe.parentRecipeId || ''));
      setFormBaseline(formSnapshot(loaded));
      setAiEditSummary('');
    } else {
      setFormBaseline(null);
      setAiEditSummary('');
      // New recipe - set current user as author
      setAuthorId(currentUser?.id || '');
      setParentRecipeId('');
      setIsPrivate(false);
      setSourceUrl('');
      setNotizen('');
      if (!initialWebImportUrl) {
        setSelectedPrivateListId('');
      }
    }
  }, [recipe, currentUser, isCreatingVersion, initialWebImportUrl]);

  // Pre-select the private list matching activeGroupId when creating a new recipe.
  // This runs after the recipe loading effect so it can override the reset to ''.
  useEffect(() => {
    if (recipe || isCreatingVersion || initialWebImportUrl) return;
    if (!activeGroupId || !privateLists.length) return;
    const matchingList = privateLists.find(l => l.id === activeGroupId);
    if (matchingList) {
      setSelectedPrivateListId(activeGroupId);
    }
  }, [activeGroupId, privateLists, recipe, isCreatingVersion, initialWebImportUrl]);

  useEffect(() => {
    const loadCustomLists = async () => {
      const lists = await getCustomLists();
      setCustomLists(lists);
    };
    const loadUsers = async () => {
      const users = await getUsers();
      setAllUsers(users);
    };
    const loadButtonIcons = async () => {
      const { getButtonIcons } = await import('../utils/customLists');
      const icons = await getButtonIcons();
      setButtonIcons(icons);
    };
    loadCustomLists();
    loadUsers();
    loadButtonIcons();
  }, []);

  // Listen for dark mode changes
  useEffect(() => {
    const handler = (e) => setIsDarkMode(e.detail.isDark);
    window.addEventListener('darkModeChange', handler);
    return () => window.removeEventListener('darkModeChange', handler);
  }, []);

  useEffect(() => {
    const checkAiOcrLimit = async () => {
      if (currentUser?.id) {
        // Mirrors the server-side RATE_LIMITS tiers in functions/index.js
        const limit = currentUser.role === 'admin' ? 1000 : currentUser.role === 'moderator' ? 50 : 20;
        const count = await getUserAiOcrScanCount(currentUser.id);
        setAiOcrDailyLimit(limit);
        setAiOcrLimitReached(count >= limit);
      }
    };
    checkAiOcrLimit();
  }, [currentUser?.id, currentUser?.role]);

  useEffect(() => {
    setImageError(false);
  }, [image]);

  // Group/publish context applied to background-imported recipes (Web-Import,
  // Foto-Scan), mirroring the same rules App.js uses when saving a new recipe.
  const importContext = useMemo(
    () => resolveImportGroupContext({ selectedGroupId: selectedPrivateListId, activeGroupId, groups, publicGroupId }),
    [selectedPrivateListId, activeGroupId, groups, publicGroupId]
  );

  // Pending background imports (finished isTemp recipes) awaiting review —
  // only relevant on the plain "Neues Rezept hinzufügen" page. Sourced from
  // the shared import queue context, which already subscribes to the same
  // isTemp recipes for the header's progress indicator.
  const { reviewRecipes } = useRecipeImportQueue();
  const tempRecipes = (!recipe && !isCreatingVersion) ? reviewRecipes : [];

  const handleCuisinePillToggle = (name) => {
    setKulinarik((prev) =>
      prev.includes(name) ? prev.filter((c) => c !== name) : [...prev, name]
    );
  };

  const handleCuisineInputChange = (e) => {
    setNewCuisineInput(e.target.value);
    setNewCuisineDuplicateHint(false);
  };

  const handleNewCuisinePillClick = async (name) => {
    if (!name) return;
    // Vorhanden ist ein Typ auch unter seiner Übersetzung („Italian“ für Italienisch), sonst entstünden Dubletten
    const vorhandener = customLists.cuisineTypes.find((typ) => kulinarikGleich(typ, name.toLowerCase()));
    if (vorhandener) {
      handleCuisinePillToggle(vorhandener);
      setNewCuisineInput('');
      setNewCuisineDuplicateHint(true);
      return;
    }
    setNewCuisineDuplicateHint(false);
    // Optimistically update local state so the new type is immediately active on the recipe
    setCustomLists((prev) => ({ ...prev, cuisineTypes: [...prev.cuisineTypes, name] }));
    setKulinarik((prev) => (prev.includes(name) ? prev : [...prev, name]));
    setNewCuisineInput('');
    // Save directly to the main cuisineTypes list and create a proposal for Küchenbetrieb
    setNewCuisineLoading(true);
    try {
      await saveCustomLists({ cuisineTypes: [...customLists.cuisineTypes, name] });
      await addCuisineProposal({ name, groupName: null, createdBy: currentUser?.id || '', source: 'recipe_form' });
    } catch (err) {
      console.error('Error adding new cuisine type:', err);
    } finally {
      setNewCuisineLoading(false);
    }
  };

  const handleCuisineSuggestionClick = (name) => {
    setKulinarikVorschlag((prev) => prev.filter((s) => s !== name));
    handleNewCuisinePillClick(name);
  };

  const handleMealCategoryPillToggle = (name) => {
    setSpeisekategorie((prev) =>
      prev.includes(name) ? prev.filter((category) => category !== name) : [...prev, name]
    );
  };

  const handleAddIngredient = () => {
    setIngredients([...ingredients, { type: 'ingredient', text: '' }]);
  };

  const handleRemoveIngredient = (index, options = {}) => {
    const removedItem = ingredients[index];
    if (!removedItem) return;
    const wasOnlyItem = ingredients.length === 1;
    if (!wasOnlyItem) {
      setIngredients(ingredients.filter((_, i) => i !== index));
    } else {
      setIngredients([{ type: 'ingredient', text: '' }]);
    }
    if (options.fromSwipe) {
      ingredientUndo.scheduleDelete({
        key: `ingredient-${index}`,
        message: t('zutatGeloescht'),
        onConfirm: () => {},
        onUndo: () => {
          setIngredients((current) => {
            if (wasOnlyItem) return [removedItem];
            const next = [...current];
            next.splice(index, 0, removedItem);
            return next;
          });
        },
      });
    }
  };

  const handleIngredientChange = (index, value) => {
    const newIngredients = [...ingredients];
    const currentItem = newIngredients[index];
    // Preserve the type, only update text
    newIngredients[index] = { ...currentItem, text: value };
    setIngredients(newIngredients);
    
    // Check if user is typing # to trigger recipe typeahead (only for ingredient type)
    if (currentItem.type === 'ingredient' && containsHashForTypeahead(value)) {
      setTypeaheadIngredientIndex(index);
      setShowTypeahead(true);
    } else {
      // Hide typeahead if # is removed
      if (typeaheadIngredientIndex === index) {
        setShowTypeahead(false);
        setTypeaheadIngredientIndex(null);
      }
    }
  };

  const handleToggleIngredientType = (index) => {
    const newIngredients = [...ingredients];
    const currentItem = newIngredients[index];
    // Toggle between 'ingredient' and 'heading'
    newIngredients[index] = {
      ...currentItem,
      type: currentItem.type === 'heading' ? 'ingredient' : 'heading'
    };
    setIngredients(newIngredients);
    
    // Hide typeahead if switching to heading
    if (newIngredients[index].type === 'heading' && typeaheadIngredientIndex === index) {
      setShowTypeahead(false);
      setTypeaheadIngredientIndex(null);
    }
  };

  const handleAddStep = () => {
    setSteps([...steps, { type: 'step', text: '' }]);
  };

  const handleRemoveStep = (index, options = {}) => {
    const removedItem = steps[index];
    if (!removedItem) return;
    const wasOnlyItem = steps.length === 1;
    if (!wasOnlyItem) {
      setSteps(steps.filter((_, i) => i !== index));
    } else {
      setSteps([{ type: 'step', text: '' }]);
    }
    if (options.fromSwipe) {
      stepUndo.scheduleDelete({
        key: `step-${index}`,
        message: t('schrittGeloescht'),
        onConfirm: () => {},
        onUndo: () => {
          setSteps((current) => {
            if (wasOnlyItem) return [removedItem];
            const next = [...current];
            next.splice(index, 0, removedItem);
            return next;
          });
        },
      });
    }
  };

  const handleStepChange = (index, value) => {
    const newSteps = [...steps];
    const currentItem = newSteps[index];
    // Preserve the type, only update text
    newSteps[index] = { ...currentItem, text: value };
    setSteps(newSteps);
  };

  const handleToggleStepType = (index) => {
    const newSteps = [...steps];
    const currentItem = newSteps[index];
    // Toggle between 'step' and 'heading'
    newSteps[index] = {
      ...currentItem,
      type: currentItem.type === 'heading' ? 'step' : 'heading'
    };
    setSteps(newSteps);
  };

  // Drag and drop handlers
  const handleDragEndIngredients = (event) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setIngredients((items) => {
        const oldIndex = items.findIndex((_, idx) => `ingredient-${idx}` === active.id);
        const newIndex = items.findIndex((_, idx) => `ingredient-${idx}` === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  const handleDragEndSteps = (event) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setSteps((items) => {
        const oldIndex = items.findIndex((_, idx) => `step-${idx}` === active.id);
        const newIndex = items.findIndex((_, idx) => `step-${idx}` === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  const handleRemoveEmojisFromTitle = () => {
    if (containsEmojis(title)) {
      setTitle(removeEmojis(title));
    }
  };

  const handleRemoveEmojisFromIngredients = () => {
    const cleaned = ingredients.map(item => ({
      ...item,
      text: removeEmojis(item.text)
    }));
    setIngredients(cleaned);
  };

  const handleRemoveEmojisFromSteps = () => {
    const cleaned = steps.map(item => ({
      ...item,
      text: removeEmojis(item.text)
    }));
    setSteps(cleaned);
  };

  // Indices of steps eligible for AI rephrasing: actual step rows with text,
  // excluding headings and the author's flagged signature sentence (see
  // src/utils/signatureStep.js) - that sentence is the author's own
  // words and must not be rewritten.
  const rephrasableStepIndices = steps
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => item.type === 'step' && item.text.trim() !== '' && !item.isAuthorSignature)
    .map(({ index }) => index);

  const handleRephraseSteps = async () => {
    if (rephrasableStepIndices.length === 0 || rephrasingSteps) return;

    setRephrasingSteps(true);
    try {
      const originalTexts = rephrasableStepIndices.map((index) => steps[index].text);
      const rephrasedTexts = await rephraseRecipeSteps(originalTexts);

      if (!Array.isArray(rephrasedTexts) || rephrasedTexts.length !== rephrasableStepIndices.length) {
        throw new Error(t('kiAnzahlFalsch'));
      }

      const newSteps = [...steps];
      rephrasableStepIndices.forEach((stepIndex, i) => {
        newSteps[stepIndex] = { ...newSteps[stepIndex], text: rephrasedTexts[i] };
      });
      setSteps(newSteps);
    } catch (error) {
      const code = error?.code?.replace(/^functions\//, '');
      if (code === 'resource-exhausted') {
        // Die Meldung des Servers ist deutsch (mit dem Limit); in anderen Sprachen der eigene Text
        alert(sprache === STANDARD_SPRACHE && error.message ? error.message : t('limitUmformulieren'));
      } else if (code === 'unauthenticated') {
        alert(t('anmeldenUmformulieren'));
      } else {
        alert(t('fehlerUmformulieren', { fehler: error.message }));
      }
    } finally {
      setRephrasingSteps(false);
    }
  };

  // Uploads one image (original + thumbnail + brightness) and returns the image entry.
  const uploadSingleRecipeImage = async (file) => {
    // Upload original image and generate thumbnail in parallel
    const [downloadURL, thumbnailBlob] = await Promise.all([
      uploadRecipeImage(file),
      generateThumbnailBlob(file).catch((err) => {
        console.warn('Thumbnail generation failed (non-critical):', err);
        return null;
      }),
    ]);

    // Upload thumbnail if generated successfully
    let thumbnailUrl = null;
    if (thumbnailBlob) {
      try {
        thumbnailUrl = await uploadRecipeThumbnail(thumbnailBlob);
      } catch (thumbUploadErr) {
        // Thumbnail upload is non-critical – continue without it
        console.warn('Thumbnail upload failed (non-critical):', thumbUploadErr);
      }
    }
    ungespeicherteFotos.merke(downloadURL, thumbnailUrl);

    // Analyze brightness using a local object URL (avoids CORS restrictions)
    let imageBrightness = null;
    try {
      const objectUrl = URL.createObjectURL(file);
      imageBrightness = await analyzeImageBrightness(objectUrl);
      URL.revokeObjectURL(objectUrl);
    } catch (_e) {
      // Brightness analysis is non-critical – ignore errors
    }

    return { url: downloadURL, thumbnailUrl, imageBrightness };
  };

  // Several photos can be picked at once in the device's native photo picker
  // (input `multiple`). At most IMAGE_UPLOAD_CONCURRENCY uploads run at the same
  // time so large phone photos don't exhaust memory on mobile devices.
  const handleImageUpload = async (e) => {
    const input = e.target;
    const files = Array.from(input.files || []);
    if (files.length === 0) return;

    setUploadingImage(true);
    setImageError(false);
    setImageUploadProgress({ done: 0, total: files.length });

    const results = new Array(files.length);
    let nextIndex = 0;
    let doneCount = 0;
    const worker = async () => {
      while (nextIndex < files.length) {
        const idx = nextIndex++;
        try {
          results[idx] = { ok: true, value: await uploadSingleRecipeImage(files[idx]) };
        } catch (error) {
          results[idx] = { ok: false, error };
        }
        doneCount += 1;
        setImageUploadProgress({ done: doneCount, total: files.length });
      }
    };

    try {
      await Promise.all(
        Array.from({ length: Math.min(IMAGE_UPLOAD_CONCURRENCY, files.length) }, worker)
      );

      // Append in the order the photos were selected; first image overall is default
      const uploaded = results.filter(r => r.ok).map(r => r.value);
      if (uploaded.length > 0) {
        setImages(prev => {
          const hasDefault = prev.some(img => img.isDefault);
          return [
            ...prev,
            ...uploaded.map((img, i) => ({ ...img, isDefault: !hasDefault && i === 0 })),
          ];
        });
        // Keep legacy image field in sync with default image
        setImage(prev => prev || uploaded[0].url);
      }

      const failed = results.filter(r => !r.ok);
      if (failed.length > 0) {
        setImageError(true);
        // Meldungen der Prüfung und des Hochladens über ihren Schlüssel (Mehrsprachigkeit PR 6o)
        const reason = ergebnisText(failed[0].error, tAllgemein) || t('unbekannterFehler');
        alert(
          files.length === 1
            ? reason
            : t('bilderFehlgeschlagen', { anzahl: failed.length, gesamt: files.length, grund: reason })
        );
      }
    } finally {
      setUploadingImage(false);
      setImageUploadProgress(null);
      // Reset file input so the same file can be selected again
      input.value = '';
    }
  };

  const handleRemoveImageFromList = (urlToRemove) => {
    setImages(prev => {
      const remaining = prev.filter(img => img.url !== urlToRemove);
      // If the removed image was the default, make the first remaining one default
      const removedWasDefault = prev.find(img => img.url === urlToRemove)?.isDefault;
      if (removedWasDefault && remaining.length > 0) {
        remaining[0] = { ...remaining[0], isDefault: true };
      }
      return remaining;
    });
    // Keep legacy image field in sync
    setImage(prev => {
      if (prev === urlToRemove) {
        // Will be set correctly from images state on next render; use '' as fallback
        return '';
      }
      return prev;
    });
    ungespeicherteFotos.verwerfe(urlToRemove);
  };

  const handleSetDefaultImage = (urlToDefault) => {
    setImages(prev =>
      prev.map(img => ({ ...img, isDefault: img.url === urlToDefault }))
    );
    setImage(urlToDefault);
  };

  const showCategoryError = categoryMissing && speisekategorie.length === 0;

  // Das Speichern wartete auf die Fotos (Tech-Check P57): Sind alle da, geht es weiter. Scheiterte eines,
  // bleibt das Formular offen, die Meldung dazu steht schon da.
  useEffect(() => {
    if (!wartetAufFotos || uploadingImage) return;
    setWartetAufFotos(false);
    if (!imageError) formRef.current?.requestSubmit();
  }, [wartetAufFotos, uploadingImage, imageError]);

  const handleSubmit = async (e, { ohneFotos = false } = {}) => {
    e.preventDefault();

    if (isSaving) return;

    if (!title.trim()) {
      alert(t('alertTitel'));
      return;
    }

    if (speisekategorie.length === 0) {
      setCategoryMissing(true);
      categoryGroupRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      return;
    }

    if (ingredients.filter(i => i.text.trim() !== '').length === 0) {
      alert(t('alertZutat'));
      return;
    }

    if (steps.filter(s => s.text.trim() !== '').length === 0) {
      alert(t('alertSchritt'));
      return;
    }

    if (uploadingImage && !ohneFotos) {
      setWartetAufFotos(true);
      return;
    }

    // Kein Kategoriebild ins Rezept schreiben (Tech-Check P34, PR 2b): Die Anzeige leitet es aus der
    // Speisekategorie ab. Ein noch gespeichertes Kategoriebild fällt hier weg, nur bei exakter
    // Übereinstimmung und nur mit geladenen Kategoriebildern; eigene Fotos bleiben, wie sie sind.
    // Ohne eigenes Bild bleiben image und images leer.
    const { bild, bilder } = ohneGespeicherteKategoriebilder({ image, images });
    // Derive the default image from the images array (first isDefault, or first overall)
    const defaultImg = bilder.find(img => img.isDefault) || bilder[0];
    const finalImage = (defaultImg?.url || bild || '').trim();

    setIsSaving(true);
    try {
      // Build final images array, ensuring default is correct
      const finalImages = bilder.length > 0
        ? bilder.map(img => ({ url: img.url, thumbnailUrl: img.thumbnailUrl || null, isDefault: img.url === finalImage, imageBrightness: img.imageBrightness || null }))
        : (finalImage ? [{ url: finalImage, thumbnailUrl: null, isDefault: true }] : []);

      // Filter out empty items and convert to storage format
      const filteredIngredients = ingredients.filter(i => i.text.trim() !== '');
      
      // Format ingredients but preserve type information
      const formattedIngredients = filteredIngredients.map(item => {
        if (item.type === 'heading') {
          // Don't format headings, keep them as-is
          return item;
        }
        // Format ingredient text to ensure proper spacing
        return {
          ...item,
          text: formatIngredientSpacing(item.text)
        };
      });

      // Keep object format when headings or ingredient IDs are present
      const hasIngredientHeadings = formattedIngredients.some(item => item.type === 'heading');
      const hasIngredientIds = formattedIngredients.some(item => item?.ingredientID !== undefined);

      // Split "Salz und Pfeffer" combined entries into two separate entries
      const expandedIngredients = expandSaltAndPepperIngredients(formattedIngredients);

      // Auto-assign ingredientIDs for ingredients with a unique 100% match
      const { updatedIngredients: autoAssignedIngredients, autoAssigned } = nutritionReferenceRows.length > 0
        ? getAutoAssignedIngredients(expandedIngredients, nutritionReferenceRows)
        : { updatedIngredients: expandedIngredients, autoAssigned: 0 };

      const finalIngredients = autoAssigned > 0 ? autoAssignedIngredients : expandedIngredients;
      const hasAutoAssignedIds = autoAssigned > 0;

      // Convert to string format if no headings (backward compatibility)
      const ingredientsToSave = hasIngredientHeadings || hasIngredientIds || hasAutoAssignedIds
        ? finalIngredients
        : finalIngredients.map(item => item.text);

      // Same for steps. The author's signature sentence (personal settings) is
      // appended as last step whenever the recipe has none yet - new recipes,
      // imports, versions and existing recipes alike - but only to the current
      // user's own recipes, never to one authored by someone else. A signature
      // removed while editing is not re-added (see withSignatureStep).
      const nonEmptySteps = steps.filter(s => s.text.trim() !== '');
      const filteredSteps = currentUser?.id && authorId === currentUser.id
        ? withSignatureStep(nonEmptySteps, {
          signatureSatz: currentUser.signatureSatz,
          storedSteps: recipe?.steps,
        })
        : nonEmptySteps;

      // Keep object format when headings OR a flagged signature step are present
      // (mirrors hasIngredientIds above) - otherwise mapping down to plain
      // strings for backward compatibility would silently drop isAuthorSignature.
      const hasStepHeadings = filteredSteps.some(item => item.type === 'heading');
      const hasAuthorSignatureStep = filteredSteps.some(item => item.isAuthorSignature === true);
      const stepsToSave = hasStepHeadings || hasAuthorSignatureStep
        ? filteredSteps
        : filteredSteps.map(item => item.text);

      const recipeData = {
        title: title.trim(),
        image: finalImage,
        images: finalImages,
        portionen: portionen !== '' && !isNaN(parseInt(portionen, 10)) ? parseInt(portionen, 10) : undefined,
        portionUnitId: portionUnitId,
        kulinarik: kulinarik,
        schwierigkeit: parseInt(schwierigkeit) || 3,
        kochdauer: kochdauer !== '' && !isNaN(parseInt(kochdauer, 10)) ? parseInt(kochdauer, 10) : undefined,
        speisekategorie: speisekategorie,
        ingredients: ingredientsToSave,
        steps: stepsToSave,
        authorId: authorId,
        parentRecipeId: parentRecipeId || null,
        isPrivate: isPrivate,
        // recipe?.createdAt can be missing here for a pending background
        // import (isTemp) created via one of the Apple-Shortcut endpoints —
        // those write the temp recipe doc server-side without createdAt
        // (see functions/index.js importRecipeShortcut/scanRecipePhotoShortcut/
        // getVideoUploadUrl/scrapeInstagramReelShortcut). Falling back to now
        // here, at the point the user confirms the review, ensures the saved
        // recipe always ends up with a createdAt instead of permanently
        // missing it (updateRecipe() never backfills it after the fact).
        createdAt: isCreatingVersion ? new Date().toISOString() : (recipe ? (recipe.createdAt || new Date().toISOString()) : undefined),
        versionCreatedFrom: isCreatingVersion ? recipe?.title : null,
        ...(sourceUrl ? { sourceUrl } : {}),
        // Leer: undefined, beim Bearbeiten löscht geleerteFelderZumLoeschen das Feld
        notizen: notizen.trim() || undefined,
        ...(((!recipe && !isCreatingVersion) || recipe?.isTemp) && selectedPrivateListId ? { selectedGroupId: selectedPrivateListId } : {}),
      };

      // Add id only if it exists (editing existing recipe)
      if (!isCreatingVersion && recipe?.id) {
        recipeData.id = recipe.id;
      }

      // Ab hier gehören die Fotos dem Rezept: Auch wenn das Speichern erst später ankommt (offline), bleiben sie
      ungespeicherteFotos.uebergib();
      await onSave(recipeData);
    } finally {
      setIsSaving(false);
    }
  };

  const handleFabClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    // Helper to create synthetic event for fallback
    const createSyntheticEvent = () => ({ 
      preventDefault: () => {}, 
      target: formRef.current 
    });
    
    // Trigger form submission using the form ref
    if (formRef.current) {
      try {
        // Use requestSubmit() to trigger validation
        if (typeof formRef.current.requestSubmit === 'function') {
          formRef.current.requestSubmit();
        } else {
          // Fallback for browsers that don't support requestSubmit
          // Call handleSubmit directly with synthetic event
          handleSubmit(createSyntheticEvent());
        }
      } catch (error) {
        console.error('Error submitting form:', error);
        // Fallback: call handleSubmit directly with synthetic event
        handleSubmit(createSyntheticEvent());
      }
    }
  };

  const handleFabMouseDown = () => {
    setFabPressed(true);
  };

  const handleFabMouseUp = () => {
    setFabPressed(false);
  };

  // Bearbeiten mit KI: nur beim direkten Bearbeiten eines gespeicherten Rezepts
  // (nicht bei neuer Version, neuem Rezept oder Import-Prüfung).
  const currentSnapshot = useMemo(
    () => formSnapshot({ title, image, images, portionen, portionUnitId, kulinarik, schwierigkeit, kochdauer, speisekategorie, ingredients, steps, isPrivate, sourceUrl, authorId, notizen }),
    [title, image, images, portionen, portionUnitId, kulinarik, schwierigkeit, kochdauer, speisekategorie, ingredients, steps, isPrivate, sourceUrl, authorId, notizen]
  );
  const canAiEdit = Boolean(recipe?.id) && !isCreatingVersion && !recipe?.isTemp && Boolean(currentUser?.versionDictation);
  const isUnchanged = formBaseline !== null && currentSnapshot === formBaseline;
  // Zustände des runden Buttons unten rechts: Speichern, oder solange nichts geändert
  // ist Bearbeiten → Beschreibung offen (noch ohne Text) → Text erfasst.
  const saveFabState = isDescribingEdit
    ? (aiEditHasText ? 'text' : 'describing')
    : (canAiEdit && isUnchanged ? 'edit' : 'save');

  const handleSaveFabClick = (e) => {
    if (saveFabState === 'save') {
      handleFabClick(e);
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    if (isDescribingEdit) {
      aiEditContinueRef.current?.();
    } else {
      setIsDescribingEdit(true);
    }
  };

  const closeAiEdit = () => setIsDescribingEdit(false);

  // Beschreibung per KI in das aktuelle Rezept einarbeiten (gleiche Cloud Function wie
  // bei "Eigene Version erstellen"); das Ergebnis steht danach zur Kontrolle im Formular.
  // Wirft bei Fehlern, damit RecipeVersionDescribe die Meldung anzeigen kann.
  const handleApplyAiEdit = async (description) => {
    const current = {
      title,
      portionen: toInteger(portionen),
      kochdauer: toInteger(kochdauer),
      ingredients,
      steps,
    };
    // Zusammenfassung in der geltenden Sprache, das Rezept bleibt deutsch (wie bei Versionen)
    const result = await applyRecipeVersionChanges(buildVersionRequest(current), description, sprache);
    const merged = mergeVersionChanges(current, result);
    setTitle(merged.title);
    // Unveränderte Angaben behalten ihren bisherigen Wert im Feld
    if (merged.portionen !== current.portionen) setPortionen(merged.portionen ?? '');
    if (merged.kochdauer !== current.kochdauer) setKochdauer(merged.kochdauer ?? '');
    setIngredients(normalizeIngredients(merged.ingredients));
    setSteps(normalizeSteps(merged.steps));
    setAiEditSummary(result.summary || '');
    setIsDescribingEdit(false);
    window.scrollTo(0, 0);
  };

  const handleImport = (importedRecipe) => {
    // Populate form with imported data
    setTitle(importedRecipe.title || '');
    setImage(importedRecipe.image || '');
    // Populate images array from imported data (images, sonst das Einzelfeld image)
    setImages(eigeneRezeptBilder(importedRecipe));
    setPortionen(importedRecipe.portionen ?? '');
    setPortionUnitId(importedRecipe.portionUnitId || 'portion');
    
    // Handle kulinarik as array
    if (Array.isArray(importedRecipe.kulinarik)) {
      setKulinarik(importedRecipe.kulinarik);
    } else if (importedRecipe.kulinarik) {
      setKulinarik([importedRecipe.kulinarik]);
    } else {
      setKulinarik([]);
    }
    setKulinarikVorschlag(Array.isArray(importedRecipe.kulinarikVorschlag) ? importedRecipe.kulinarikVorschlag : []);
    
    setSchwierigkeit(importedRecipe.schwierigkeit || 3);
    setKochdauer(importedRecipe.kochdauer ?? '');
    
    // Handle speisekategorie as array
    if (Array.isArray(importedRecipe.speisekategorie)) {
      setSpeisekategorie(importedRecipe.speisekategorie);
    } else if (importedRecipe.speisekategorie) {
      setSpeisekategorie([importedRecipe.speisekategorie]);
    } else {
      setSpeisekategorie([]);
    }
    
    // Import always provides non-empty arrays (validated by parseRecipeData)
    // Normalize to object format
    setIngredients(normalizeIngredients(importedRecipe.ingredients || []));
    setSteps(normalizeSteps(importedRecipe.steps || []));
    setNotizen(typeof importedRecipe.notizen === 'string' ? importedRecipe.notizen : '');
    
    // Close the import modal
    setShowImportModal(false);
  };

  const handleOcrImageUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    try {
      const base64s = await Promise.all(files.map(f => fileToBase64(f)));
      setOcrImagesBase64(base64s);
      setShowOcrModal(true);
    } catch (error) {
      alert(t('fehlerBildHochladen', { fehler: ergebnisText(error, tAllgemein) }));
    }
  };

  const handleOcrCancel = () => {
    setShowOcrModal(false);
    setOcrImagesBase64([]);
  };

  // Once a URL import or photo scan has actually been queued, leave the
  // empty "Neues Rezept hinzufügen" form entirely and return to whichever
  // page the user was on before starting it, instead of leaving them on
  // the now-pointless blank add-recipe form. These modals only ever open
  // from that blank form (the buttons that show them are gated on !recipe),
  // so it's always safe to close the whole form here.
  const handleOcrImported = () => {
    setShowOcrModal(false);
    setOcrImagesBase64([]);
    onCancel();
  };

  const handleWebImportImported = () => {
    setShowWebImportModal(false);
    onCancel();
  };

  const handleRecipeSelect = (selectedRecipe) => {
    if (typeaheadIngredientIndex !== null) {
      const newIngredients = [...ingredients];
      const currentIngredient = newIngredients[typeaheadIngredientIndex];
      
      // Check if there's a quantity prefix before the # symbol
      const hashIndex = currentIngredient.text.indexOf('#');
      const quantityPrefix = hashIndex > 0 ? currentIngredient.text.substring(0, hashIndex).trim() : '';
      
      // Create the recipe link with quantity prefix if it exists
      const recipeLink = encodeRecipeLink(selectedRecipe.id, selectedRecipe.title);
      newIngredients[typeaheadIngredientIndex] = {
        ...currentIngredient,
        text: quantityPrefix 
          ? `${quantityPrefix} ${recipeLink}`
          : recipeLink
      };
      
      setIngredients(newIngredients);
    }
    setShowTypeahead(false);
    setTypeaheadIngredientIndex(null);
  };

  const handleTypeaheadCancel = () => {
    setShowTypeahead(false);
    setTypeaheadIngredientIndex(null);
  };

  const addIngredientIcon = getEffectiveIcon(buttonIcons, 'addIngredient', isDarkMode) || defaultIcon('carrot');
  // Icons des runden Buttons unten rechts beim Bearbeiten mit KI; Beschreibung offen und
  // Text erfasst nutzen dieselben Icons wie der Versionsbutton im Rezept.
  const saveFabIcons = [
    { state: 'save', icon: getEffectiveIcon(buttonIcons, 'saveRecipe', isDarkMode) },
    { state: 'edit', icon: getEffectiveIcon(buttonIcons, 'editRecipe', isDarkMode) || defaultButtonIcon('editRecipe', isDarkMode) },
    { state: 'describing', icon: getEffectiveIcon(buttonIcons, 'newVersionDescribing', isDarkMode) || defaultButtonIcon('newVersionDescribing', isDarkMode) },
    { state: 'text', icon: getEffectiveIcon(buttonIcons, 'newVersionWithText', isDarkMode) || defaultButtonIcon('newVersionWithText', isDarkMode) },
  ];
  const saveFabLabel = {
    save: recipe ? t('rezeptAktualisieren') : t('rezeptSpeichern'),
    edit: t('mitKiBearbeiten'),
    describing: t('kiZurueckZumFormular'),
    text: t('kiEinarbeiten'),
  }[saveFabState];
  const addStepIcon = addIngredientIcon;
  const swipeDeleteIcon = getEffectiveIcon(buttonIcons, 'swipeDelete', isDarkMode);

  const nummernDerSchritte = schrittNummern(steps);

  return (
    <div className="recipe-form-container">
      <div className="recipe-form-header">
        <h2 className="recipe-form-header-title">
          {isCreatingVersion
            ? t('eigeneVersion')
            : recipe?.isTemp
              ? t('importPruefen')
              : (recipe ? t('rezeptBearbeiten') : t('neuesRezept'))}
        </h2>
        <div className="recipe-form-header-actions">
          <Button
            variant="secondary"
            onClick={onCancel}
            title={tAllgemein('abbrechen')}
            aria-label={t('bearbeitungAbbrechen')}
          >
            {tAllgemein('abbrechen')}
          </Button>
          <Button
            variant="primary"
            onClick={handleFabClick}
            loading={isSaving}
            title={recipe ? t('rezeptAktualisieren') : t('rezeptSpeichern')}
            aria-label={recipe ? t('rezeptAktualisieren') : t('rezeptSpeichern')}
          >
            {isSaving ? t('speichert') : (recipe ? t('aktualisieren') : tAllgemein('speichern'))}
          </Button>
        </div>
      </div>

      {isCreatingVersion && (
        <div className="version-info-banner">
          <div className="version-info-text">
            <p>{t('neueVersionVon', { titel: zeigeTitel(recipe) })}</p>
            {versionChangeSummary && (
              <p className="version-change-summary">
                {t('eingearbeitet', { zusammenfassung: versionChangeSummary })}
              </p>
            )}
          </div>
        </div>
      )}

      {aiEditSummary && !isCreatingVersion && (
        <div className="version-info-banner">
          <div className="version-info-text">
            <p className="version-change-summary">
              {t('eingearbeitet', { zusammenfassung: aiEditSummary })}
            </p>
          </div>
        </div>
      )}

      {recipe?.isTemp && (
        <div className="version-info-banner temp-import-banner">
          <div className="version-info-text">
            <p>{t('automatischImportiert')}</p>
            {reviewRecipes.length > 1 && (
              <p>
                {t('weitereImporte', { anzahl: reviewRecipes.length - 1 })}
              </p>
            )}
          </div>
        </div>
      )}

      {!recipe && !isCreatingVersion && tempRecipes.length > 0 && (
        <div className="pending-imports-section">
          <p className="pending-imports-title">
            {t('wartendeImporte', { anzahl: tempRecipes.length })}
          </p>
          <ul className="pending-imports-list">
            {tempRecipes.map((tempRecipe) => (
              <li key={tempRecipe.id}>
                <button
                  type="button"
                  className="pending-import-item"
                  onClick={() => onSelectTempRecipe?.(tempRecipe)}
                >
                  <span className="pending-import-item-title">{tempRecipe.title || t('unbenanntesRezept')}</span>
                  <span className="pending-import-item-arrow">›</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <form ref={formRef} className="recipe-form" onSubmit={handleSubmit}>
        {((!recipe && !isCreatingVersion) || recipe?.isTemp) && (
          <div className="recipe-form-toolbar">
            {privateLists.length > 0 && (
              <div className="toolbar-private-list">
                <label htmlFor="private-list-select">{t('privateListe')}</label>
                <select
                  id="private-list-select"
                  value={selectedPrivateListId}
                  onChange={(e) => setSelectedPrivateListId(e.target.value)}
                >
                  <option value="">{t('keineOeffentlich')}</option>
                  {privateLists.map((list) => (
                    <option key={list.id} value={list.id}>
                      {listenName(list)}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {!recipe && currentUser?.webimport && (
              <button
                type="button"
                className="webimport-button-header"
                onClick={() => !aiOcrLimitReached && setShowWebImportModal(true)}
                title={aiOcrLimitReached ? t('limitImport', { limit: aiOcrDailyLimit }) : t('webImportTitel')}
                aria-label={t('webimport')}
                disabled={aiOcrLimitReached}
              >
                {isBase64Image(getEffectiveIcon(buttonIcons, 'webImport', isDarkMode)) ? (
                  <img src={getEffectiveIcon(buttonIcons, 'webImport', isDarkMode)} alt={t('webimport')} className="button-icon-img" />
                ) : (
                  getEffectiveIcon(buttonIcons, 'webImport', isDarkMode)
                )}
              </button>
            )}
            {!recipe && currentUser?.fotoscan && (
              <>
                <label
                  htmlFor={aiOcrLimitReached ? undefined : 'ocrImageUpload'}
                  className={`ocr-scan-button-header${aiOcrLimitReached ? ' disabled' : ''}`}
                  title={aiOcrLimitReached ? t('limitScan', { limit: aiOcrDailyLimit }) : t('scanTitel')}
                  aria-label={t('scanTitel')}
                  aria-disabled={aiOcrLimitReached}
                  style={{ cursor: aiOcrLimitReached ? 'not-allowed' : 'pointer' }}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (!aiOcrLimitReached && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      document.getElementById('ocrImageUpload').click();
                    }
                  }}
                >
                  {isBase64Image(getEffectiveIcon(buttonIcons, 'scanImage', isDarkMode)) ? (
                    <img src={getEffectiveIcon(buttonIcons, 'scanImage', isDarkMode)} alt={t('scan')} className="button-icon-img" />
                  ) : (
                    getEffectiveIcon(buttonIcons, 'scanImage', isDarkMode)
                  )}
                </label>
                <input
                  type="file"
                  id="ocrImageUpload"
                  accept="image/jpeg,image/jpg,image/png"
                  multiple
                  onChange={handleOcrImageUpload}
                  disabled={aiOcrLimitReached}
                  style={{ display: 'none' }}
                />
              </>
            )}
            {!recipe && currentUser?.recipeImport && (
              <button
                type="button"
                className="import-button-header"
                onClick={() => setShowImportModal(true)}
                title={t('importTitel')}
                aria-label={t('rezeptImportieren')}
              >
                {isBase64Image(getEffectiveIcon(buttonIcons, 'importRecipe', isDarkMode)) ? (
                  <img src={getEffectiveIcon(buttonIcons, 'importRecipe', isDarkMode)} alt={t('import')} className="button-icon-img" />
                ) : (
                  getEffectiveIcon(buttonIcons, 'importRecipe', isDarkMode)
                )}
              </button>
            )}
          </div>
        )}

        <div className="form-group">
          <div className="form-group-header">
            <label htmlFor="title">{t('rezepttitel')}</label>
            {containsEmojis(title) && (
              <Button
                onClick={handleRemoveEmojisFromTitle}
                title={t('emojisEntfernen')}
              >
                {t('emojisEntfernen')}
              </Button>
            )}
          </div>
          <div className="title-image-row">
            <input
              type="text"
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('titelBeispiel')}
              required
            />
            <label
              htmlFor="imageFile"
              className="add-image-btn"
              title={uploadingImage
                ? (imageUploadProgress && imageUploadProgress.total > 1
                  ? t('hochladenFortschritt', { fertig: imageUploadProgress.done, gesamt: imageUploadProgress.total })
                  : t('hochladen'))
                : t('bilderHinzufuegen')}
              aria-label={uploadingImage ? t('bilderWerdenHochgeladen') : t('bilderHinzufuegen')}
              aria-busy={uploadingImage}
            >
              {isBase64Image(getEffectiveIcon(buttonIcons, 'addImage', isDarkMode)) ? (
                <img src={getEffectiveIcon(buttonIcons, 'addImage', isDarkMode)} alt={t('bildHinzufuegen')} className="button-icon-img add-image-icon-img" />
              ) : (
                getEffectiveIcon(buttonIcons, 'addImage', isDarkMode)
              )}
            </label>
            <input
              type="file"
              id="imageFile"
              accept="image/*"
              multiple
              onChange={handleImageUpload}
              style={{ display: 'none' }}
              disabled={uploadingImage}
            />
          </div>
        </div>

        {(images.length > 0 || uploadingImage) && (
          <div className="form-group">
            <label>{t('rezeptbilder')}</label>
            <div className="multi-image-grid">
              {images.map((img, idx) => {
                const kategoriebild = istGespeichertesKategoriebild(img.url);
                return (
                <div key={img.url} className={`multi-image-item${img.isDefault && !kategoriebild ? ' multi-image-item--default' : ''}`}>
                  <img src={img.url} alt={t('rezeptbild', { nummer: idx + 1 })} onError={(e) => { e.target.style.display = 'none'; }} />
                  <div className="multi-image-actions">
                    {kategoriebild && (
                      <span className="default-image-badge kategoriebild-badge" title={t('kategoriebildHinweis')}>{t('kategoriebild')}</span>
                    )}
                    {!kategoriebild && !img.isDefault && (
                      <button
                        type="button"
                        className="set-default-image-btn"
                        onClick={() => handleSetDefaultImage(img.url)}
                        title={t('alsStandardbild')}
                      >
                        <StarIcon /> {t('standard')}
                      </button>
                    )}
                    {!kategoriebild && img.isDefault && (
                      <span className="default-image-badge"><StarIcon /> {t('standard')}</span>
                    )}
                    <button
                      type="button"
                      className="remove-image-btn remove-image-btn--small"
                      onClick={() => handleRemoveImageFromList(img.url)}
                      title={t('bildEntfernen')}
                    >
                      ×
                    </button>
                  </div>
                </div>
                );
              })}
              {Array.from({ length: imageUploadProgress?.total || 0 }, (_, i) => (
                <div key={`laedt-${i}`} className="multi-image-item multi-image-item--laedt" aria-hidden="true" />
              ))}
            </div>
            {uploadingImage && (
              <p className="recipe-form-field-hint" role="status">
                {imageUploadProgress?.total > 1
                  ? t('hochladenFortschritt', { fertig: imageUploadProgress.done, gesamt: imageUploadProgress.total })
                  : t('hochladen')}
              </p>
            )}
            {images.some((img) => istGespeichertesKategoriebild(img.url)) && (
              <p className="form-hint kategoriebild-hinweis">{t('kategoriebildHinweis')}</p>
            )}
          </div>
        )}

        {currentUser?.role === 'admin' && (
          <div className="form-group">
            <label htmlFor="author">{t('autor')}</label>
            <select
              id="author"
              value={authorId}
              onChange={(e) => setAuthorId(e.target.value)}
            >
              {allUsers.filter((user) => !user.versteckt).map((user) => (
                <option key={user.id} value={user.id}>
                  {user.vorname} {user.nachname} ({user.email})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="portionen">{t('portionen')}</label>
            <div className="portionen-inline">
              <input
                type="number"
                id="portionen"
                value={portionen}
                onChange={(e) => setPortionen(e.target.value)}
                min="1"
                max="1000"
                placeholder="4"
              />
              <select
                id="portionUnit"
                value={portionUnitId}
                onChange={(e) => setPortionUnitId(e.target.value)}
              >
                {(customLists.portionUnits || []).map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {listen.einheit('portionUnits', unit, 1)} / {listen.einheit('portionUnits', unit, 2)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="kochdauer">{t('kochdauer')}</label>
            <input
              type="number"
              id="kochdauer"
              value={kochdauer}
              onChange={(e) => setKochdauer(e.target.value)}
              min="1"
              max="1000"
              aria-describedby="kochdauer-hinweis"
            />
            <p id="kochdauer-hinweis" className="recipe-form-field-hint">{t('kochdauerHinweis')}</p>
          </div>
        </div>

        <div className="form-group" ref={categoryGroupRef}>
          <label htmlFor="speisekategorie">{t('speisekategorie')}</label>
          <div className="recipe-form-mobile-only">
            {orderedMealCategoryPills.length > 0 && (
              <div className="recipe-form-cuisine-grid">
                {orderedMealCategoryPills.map((category) => (
                  <button
                    key={category}
                    type="button"
                    className={`recipe-form-cuisine-pill${speisekategorie.includes(category) ? ' active' : ''}`}
                    onClick={() => handleMealCategoryPillToggle(category)}
                    aria-pressed={speisekategorie.includes(category)}
                    title={speisekategorie.includes(category) ? t('auswahlAufheben') : t('auswaehlen', { name: listen.text('mealCategories', category) })}
                  >
                    {listen.text('mealCategories', category)}
                  </button>
                ))}
              </div>
            )}
          </div>
          <select
            id="speisekategorie"
            className="recipe-form-desktop-only"
            aria-required="true"
            aria-invalid={showCategoryError}
            aria-describedby={showCategoryError ? 'speisekategorie-error' : undefined}
            multiple
            value={speisekategorie}
            onChange={(e) => {
              const options = Array.from(e.target.selectedOptions, option => option.value);
              setSpeisekategorie(options);
            }}
            size={Math.min(customLists.mealCategories.length, 8)}
          >
            {customLists.mealCategories.map((category) => (
              <option key={category} value={category}>{listen.text('mealCategories', category)}</option>
            ))}
          </select>
          {showCategoryError && (
            <p id="speisekategorie-error" className="recipe-form-field-error" role="alert">
              {t('kategorieFehlt')}
            </p>
          )}
        </div>

        <div className="form-group">
          <label>{t('kulinarik')}</label>
          {(orderedCuisinePills.length > 0 || visibleCuisineSuggestions.length > 0 || newCuisineInput.trim()) && (
            <div className="recipe-form-cuisine-grid">
              {orderedCuisinePills.map((name) => (
                <button
                  key={name}
                  type="button"
                  className={`recipe-form-cuisine-pill${kulinarik.includes(name) ? ' active' : ''}`}
                  onClick={() => handleCuisinePillToggle(name)}
                  aria-pressed={kulinarik.includes(name)}
                  title={kulinarik.includes(name) ? t('auswahlAufheben') : t('auswaehlen', { name: listen.kulinarik(name) })}
                >
                  {listen.kulinarik(name)}
                </button>
              ))}
              {visibleCuisineSuggestions.map((name) => (
                <button
                  key={`suggestion-${name}`}
                  type="button"
                  className="recipe-form-cuisine-pill recipe-form-cuisine-pill--new"
                  onClick={() => handleCuisineSuggestionClick(name)}
                  disabled={newCuisineLoading}
                  title={t('kulinarikVorschlagTitel', { name })}
                >
                  {t('neuFrage', { name })}
                </button>
              ))}
              {newCuisineInput.trim() &&
                !visibleCuisinePills.some(
                  (p) => kulinarikGleich(p, newCuisineInput.trim().toLowerCase())
                ) && (
                  <button
                    key={`new-${newCuisineInput.trim()}`}
                    type="button"
                    className={`recipe-form-cuisine-pill recipe-form-cuisine-pill--new${kulinarik.includes(newCuisineInput.trim()) ? ' active' : ''}`}
                    onClick={() => handleNewCuisinePillClick(newCuisineInput.trim())}
                    disabled={newCuisineLoading}
                    aria-pressed={kulinarik.includes(newCuisineInput.trim())}
                    title={t('kulinarikNeuTitel', { name: newCuisineInput.trim() })}
                  >
                    {newCuisineLoading ? '…' : newCuisineInput.trim()}
                  </button>
                )}
            </div>
          )}
        </div>
            
        <div className="form-group">
          <input
            type="text"
            id="kulinarik-search"
            className="recipe-form-cuisine-search"
            value={newCuisineInput}
            onChange={handleCuisineInputChange}
            placeholder={t('kulinarikSuchen')}
            aria-label={t('kulinarikSuchenLabel')}
            autoComplete="off"
          />
          {newCuisineDuplicateHint && (
            <p className="recipe-form-cuisine-duplicate-hint">
              {t('kulinarikVorhanden')}
            </p>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="schwierigkeit">{t('schwierigkeitsgrad')}</label>
          <div className="difficulty-slider">
            {[1, 2, 3, 4, 5].map((level) => (
              <span
                key={level}
                className={`star ${schwierigkeit >= level ? 'filled' : 'empty'}`}
                onClick={() => setSchwierigkeit(level)}
              >
                <StarIcon filled={schwierigkeit >= level} />
              </span>
            ))}
          </div>
        </div>

        <div className="form-section">
          <div className="section-header">
            <h3>{t('zutaten')}</h3>
            {ingredients.some(i => containsEmojis(i.text)) && (
              <Button
                onClick={handleRemoveEmojisFromIngredients}
                title={t('emojisAusZutaten')}
              >
                {t('emojisEntfernen')}
              </Button>
            )}
          </div>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEndIngredients}
          >
            <SortableContext
              items={ingredients.map((_, index) => `ingredient-${index}`)}
              strategy={verticalListSortingStrategy}
            >
              {ingredients.map((item, index) => (
                <SortableIngredient
                  key={`ingredient-${index}`}
                  id={`ingredient-${index}`}
                  item={item}
                  index={index}
                  onChange={handleIngredientChange}
                  onRemove={handleRemoveIngredient}
                  onToggleType={handleToggleIngredientType}
                  canRemove
                  swipeDeleteIcon={swipeDeleteIcon}
                />
              ))}
            </SortableContext>
          </DndContext>
          {ingredientUndo.banners.map((banner) => (
            <div key={banner.id} className="undo-snackbar" role="status">
              <span>{banner.message}</span>
              <button type="button" className="undo-snackbar-btn" onClick={() => ingredientUndo.undoDelete(banner.id)}>
                {tAllgemein('rueckgaengig')}
              </button>
            </div>
          ))}
          <button
            type="button"
            className="add-item-button add-item-button--ingredient"
            onClick={handleAddIngredient}
            title={t('zutatHinzufuegen')}
            aria-label={t('zutatHinzufuegen')}
          >
            {isBase64Image(addIngredientIcon) ? (
              <img src={addIngredientIcon} alt={t('zutatHinzufuegen')} className="button-icon-image" draggable="false" />
            ) : (
              addIngredientIcon
            )}
          </button>
        </div>

        <div className="form-section">
          <div className="section-header">
            <h3>{t('zubereitungsschritte')}</h3>
            <div className="section-header-actions">
              {rephrasableStepIndices.length > 0 && (
                <Button
                  onClick={handleRephraseSteps}
                  loading={rephrasingSteps}
                  title={t('umformulierenTitel')}
                >
                  {rephrasingSteps ? t('formuliereUm') : t('umformulieren')}
                </Button>
              )}
              {steps.some(s => containsEmojis(s.text)) && (
                <Button
                  onClick={handleRemoveEmojisFromSteps}
                  title={t('emojisAusSchritten')}
                >
                  {t('emojisEntfernen')}
                </Button>
              )}
            </div>
          </div>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEndSteps}
          >
            <SortableContext
              items={steps.map((_, index) => `step-${index}`)}
              strategy={verticalListSortingStrategy}
            >
              {steps.map((item, index) => (
                <SortableStep
                  key={`step-${index}`}
                  id={`step-${index}`}
                  item={item}
                  index={index}
                  stepNumber={nummernDerSchritte[index]}
                  onChange={handleStepChange}
                  onRemove={handleRemoveStep}
                  onToggleType={handleToggleStepType}
                  canRemove
                  swipeDeleteIcon={swipeDeleteIcon}
                />
              ))}
            </SortableContext>
          </DndContext>
          {stepUndo.banners.map((banner) => (
            <div key={banner.id} className="undo-snackbar" role="status">
              <span>{banner.message}</span>
              <button type="button" className="undo-snackbar-btn" onClick={() => stepUndo.undoDelete(banner.id)}>
                {tAllgemein('rueckgaengig')}
              </button>
            </div>
          ))}
          <button
            type="button"
            className="add-item-button add-item-button--step"
            onClick={handleAddStep}
            title={t('schrittHinzufuegen')}
            aria-label={t('schrittHinzufuegen')}
          >
            {isBase64Image(addStepIcon) ? (
              <img src={addStepIcon} alt={t('schrittHinzufuegen')} className="button-icon-image" draggable="false" />
            ) : (
              addStepIcon
            )}
          </button>
        </div>

        {/* Notizen (Tech-Check P39): Arbeitsnotiz für Autor und Admins. Erscheint nur hier, nicht in
            Rezeptansicht, Kochmodus oder Druck, und wird nicht übersetzt (Entscheidung des Eigentümers, 21.12.2026). */}
        <div className="form-group">
          <label htmlFor="notizen">{t('notizen')}</label>
          <textarea
            id="notizen"
            className="recipe-form-notizen"
            value={notizen}
            onChange={(e) => setNotizen(e.target.value)}
            placeholder={t('notizenPlatzhalter')}
            rows={4}
            aria-describedby="notizen-hinweis"
          />
          <p id="notizen-hinweis" className="recipe-form-field-hint">{t('notizenHinweis')}</p>
        </div>

        {/* Draft checkbox - only visible to admins */}
        {isCurrentUserAdmin() && (
          <div className="form-group draft-checkbox-container">
            <span className="draft-label">{t('entwurf')}</span>
            <label className="draft-checkbox-wrapper">
              <input
                type="checkbox"
                checked={isPrivate}
                onChange={(e) => setIsPrivate(e.target.checked)}
                className="draft-checkbox"
                aria-label={t('alsEntwurf')}
              />
            </label>
          </div>
        )}
      </form>

      {/* Cancel FAB button - positioned at bottom-left */}
      <button
        className={`cancel-fab-button ${cancelPressed ? 'pressed' : ''}`}
        onClick={onCancel}
        onTouchStart={() => setCancelPressed(true)}
        onTouchEnd={() => setCancelPressed(false)}
        onTouchCancel={() => setCancelPressed(false)}
        onMouseDown={() => setCancelPressed(true)}
        onMouseUp={() => setCancelPressed(false)}
        onMouseLeave={() => setCancelPressed(false)}
        title={tAllgemein('abbrechen')}
        aria-label={t('bearbeitungAbbrechen')}
      >
        {isBase64Image(getEffectiveIcon(buttonIcons, 'closeButtonDefaultImg', isDarkMode)) ? (
          <img src={getEffectiveIcon(buttonIcons, 'closeButtonDefaultImg', isDarkMode)} alt={tAllgemein('abbrechen')} className="button-icon-image" draggable="false" />
        ) : (
          getEffectiveIcon(buttonIcons, 'closeButtonDefaultImg', isDarkMode)
        )}
      </button>

      {showImportModal && (
        <RecipeImportModal
          onImport={handleImport}
          onBulkImport={onBulkImport}
          onCancel={() => setShowImportModal(false)}
        />
      )}

      {showOcrModal && (
        <OcrScanModal
          onCancel={handleOcrCancel}
          onImported={handleOcrImported}
          initialImages={ocrImagesBase64}
          userId={currentUser?.id}
          importContext={importContext}
        />
      )}

      {showWebImportModal && (
        <WebImportModal
          initialUrl={initialWebImportUrl}
          onCancel={() => setShowWebImportModal(false)}
          onImported={handleWebImportImported}
          authorId={initialWebImportAuthorId}
          userId={currentUser?.id}
          importContext={importContext}
        />
      )}

      {showTypeahead && typeaheadIngredientIndex !== null && (
        <RecipeTypeahead
          recipes={allRecipes.filter(r => r.id !== recipe?.id)}
          onSelect={handleRecipeSelect}
          onCancel={handleTypeaheadCancel}
          inputValue={ingredients[typeaheadIngredientIndex]?.text || ''}
        />
      )}

      {/* Loading overlay with animated dots while saving */}
      {isSaving && <SavingOverlay label={t('rezeptWirdGespeichert')} />}

      {wartetAufFotos && (
        <ConfirmDialog
          title={t('fotosLadenTitel', { anzahl: imageUploadProgress?.total })}
          message={t('fotosLadenText', { anzahl: imageUploadProgress?.total })}
          confirmLabel={t('ohneFotosSpeichern', { anzahl: imageUploadProgress?.total })}
          confirmVariant="primary"
          onConfirm={(e) => {
            setWartetAufFotos(false);
            handleSubmit(e, { ohneFotos: true });
          }}
          onCancel={() => setWartetAufFotos(false)}
        />
      )}

      {isDescribingEdit && (
        <RecipeVersionDescribe
          modus="bearbeiten"
          onApply={handleApplyAiEdit}
          onSkip={closeAiEdit}
          onCancel={closeAiEdit}
          continueRef={aiEditContinueRef}
          onHasTextChange={setAiEditHasText}
          hasFab={hasFormFab}
        />
      )}

      {/* FAB Save Button – solange beim Bearbeiten nichts geändert ist, der Bearbeiten-Button (KI) */}
      <button
        type="button"
        className={`save-fab-button ${fabPressed ? 'pressed' : ''}${isDescribingEdit ? ' version-describing' : ''}`}
        onClick={handleSaveFabClick}
        onMouseDown={handleFabMouseDown}
        onMouseUp={handleFabMouseUp}
        onMouseLeave={handleFabMouseUp}
        onTouchStart={handleFabMouseDown}
        onTouchEnd={handleFabMouseUp}
        disabled={isSaving}
        aria-label={saveFabLabel}
        title={saveFabLabel}
      >
        {canAiEdit ? (
          // Alle Icons liegen übereinander, nur das aktive ist sichtbar (wie beim Versionsbutton im Rezept).
          <span className="save-fab-icons">
            {saveFabIcons.map(({ state, icon }) => (
              <span
                key={state}
                className={`save-fab-icon${state !== 'save' ? ' is-ki' : ''}${saveFabState === state ? ' active' : ''}`}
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
        ) : isBase64Image(getEffectiveIcon(buttonIcons, 'saveRecipe', isDarkMode)) ? (
          <img src={getEffectiveIcon(buttonIcons, 'saveRecipe', isDarkMode)} alt={tAllgemein('speichern')} className="button-icon-image" draggable="false" />
        ) : (
          getEffectiveIcon(buttonIcons, 'saveRecipe', isDarkMode)
        )}
      </button>
    </div>
  );
}

export default RecipeForm;
