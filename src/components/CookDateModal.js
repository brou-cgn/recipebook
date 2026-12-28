import React, { useState, useEffect, useRef } from 'react';
import FollowButton from './FollowButton';
import FollowName from './FollowName';
import PencilIcon from './icons/PencilIcon';
import SteamIcon from './icons/SteamIcon';
import './CookDateModal.css';
import Button from './Button';
import DeleteRowButton from './DeleteRowButton';
import UndoSnackbar from './UndoSnackbar';
import TrashIcon from './icons/TrashIcon';
import useSwipeToDelete from '../hooks/useSwipeToDelete';
import useUndoableDelete from '../hooks/useUndoableDelete';
import { setCookDate, deleteCookDate, subscribeCookDates } from '../utils/recipeCookDates';
import { isBase64Image } from '../utils/imageUtils';
import useFadeOutClose from '../hooks/useFadeOutClose';
import useModalScrollLock from '../hooks/useModalScrollLock';
import { ortsTag } from '../utils/ortsTag';
import { zeigeHinweis } from '../utils/hinweis';
import { useSprache, useTexte } from '../contexts/SpracheContext';
import { formatiereDatum } from '../i18n/format';
import kochtagebuchTexte from '../i18n/texte/kochtagebuch';
import allgemeinTexte from '../i18n/texte/allgemein';

/**
 * Karte eines „Gekocht am“-Eintrags mit Löschen nach CLAUDE.md: am Desktop DeleteRowButton am rechten
 * Rand, auf dem Handy Linksswipe (useSwipeToDelete). Gelöscht wird erst nach dem Rückgängig-Fenster.
 */
function CookDateCard({ canDelete, itemName, swipeLabel, onDelete, children }) {
  const { offset, isDeleteVisible, reset, handlers } = useSwipeToDelete({ disabled: !canDelete });
  return (
    <div className={`cook-date-timeline-swipe${offset < 0 ? ' swipe-delete-active' : ''}`}>
      {canDelete && (
        <div className="cook-date-timeline-swipe-background" aria-hidden={!isDeleteVisible}>
          {isDeleteVisible && (
            <button
              type="button"
              className="cook-date-timeline-swipe-action"
              onClick={() => { onDelete(); reset(); }}
              aria-label={swipeLabel}
            >
              <TrashIcon />
            </button>
          )}
        </div>
      )}
      <div
        className="cook-date-timeline-card delete-row-hover-target"
        style={offset ? { transform: `translateX(${offset}px)` } : undefined}
        {...handlers}
      >
        {children}
        {canDelete && (
          <DeleteRowButton itemName={itemName} className="cook-date-timeline-delete" onClick={onDelete} />
        )}
      </div>
    </div>
  );
}

/**
 * CookDateModal component
 *
 * Opens as a modal dialog to let the user record when they cooked a recipe.
 * Displays a timeline of all cook dates across all users for this recipe.
 *
 * @param {Object}   props
 * @param {string}   props.recipeId                    - Recipe document ID
 * @param {Object}   props.currentUser                 - Current user object
 * @param {Array}    [props.allUsers]                  - Array of all user objects { id, name, ... }
 * @param {string}   [props.recipeAuthorId]            - Author user ID for the "Erstellt am" entry
 * @param {*}        props.recipeCreatedAt             - Recipe creation date (Date, Firestore Timestamp, or ISO string)
 * @param {string}   [props.recipeImage]               - Recipe image URL for display in the timeline tiles
 * @param {string}   [props.timelineBubbleIcon]        - Bubble icon for the "Erstellt am" marker
 * @param {string}   [props.timelineCookEventBubbleIcon] - Bubble icon for the "Gekocht am" marker
 * @param {string}   [props.timelineCookEventDefaultImage] - Default image for cooking events when no recipe image is available
 * @param {boolean}  [props.canDeleteCookDates]          - Whether the current user may delete "Gekocht am" entries
 * @param {boolean}  [props.prefillToday]               - Whether to pre-fill the date input with today's date
 * @param {Function} [props.onSaved]                    - Optionally called with the new Date when saved
 * @param {Function} props.onClose                     - Called when the modal should close
 */
function CookDateModal({ recipeId, currentUser, allUsers = [], recipeAuthorId, recipeCreatedAt, recipeImage, timelineBubbleIcon = null, timelineCookEventBubbleIcon = null, timelineCookEventDefaultImage = null, followButtonIcon, canDeleteCookDates = false, prefillToday = false, onSaved, onClose: onCloseProp }) {
  const [closing, onClose] = useFadeOutClose(onCloseProp);
  const t = useTexte(kochtagebuchTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const { sprache } = useSprache();
  const todayStr = ortsTag();
  const [selectedDate, setSelectedDate] = useState(prefillToday ? todayStr : '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saved, setSaved] = useState(false);
  const [cookDates, setCookDates] = useState([]);
  const resetTimerRef = useRef(null);
  // Löschen wirkt sofort in der Ansicht, die Mutation erst nach dem Rückgängig-Fenster (CLAUDE.md)
  const { banners: deleteBanners, pendingKeys: pendingDeleteKeys, scheduleDelete, undoDelete } = useUndoableDelete();
  // Wie die Einkaufsliste: Seite dahinter gesperrt
  useModalScrollLock();

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!recipeId) return;
    const unsubscribe = subscribeCookDates(recipeId, setCookDates);
    return () => unsubscribe();
  }, [recipeId]);

  const getUserName = (userId) => {
    if (!userId) return t('unbekannt');
    const user = allUsers.find((u) => u.id === userId);
    return user?.vorname || t('unbekannt');
  };

  const formatDate = (date) => {
    if (!date) return null;
    let d = date;
    if (typeof date.toDate === 'function') d = date.toDate();
    else if (typeof date === 'string') d = new Date(date);
    return formatiereDatum(d, sprache, { day: '2-digit', month: '2-digit', year: 'numeric' });
  };

  const handleSave = async () => {
    if (!selectedDate || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const tag = new Date(selectedDate); // Mitternacht in UTC, in Deutschland ein oder zwei Uhr
      const jetzt = new Date();
      // Kurz nach Mitternacht läge „heute“ damit in der Zukunft, und die lehnen die Firestore-Regeln ab
      const date = tag > jetzt ? jetzt : tag;
      if (!(await setCookDate(currentUser.id, recipeId, date))) {
        zeigeHinweis(tAllgemein('fehlerAllgemein'));
        setIsSubmitting(false);
        return;
      }
      // No manual reload needed – onSnapshot updates automatically
      setSaved(true);
      if (onSaved) onSaved(date);
      resetTimerRef.current = setTimeout(() => {
        setSaved(false);
        setIsSubmitting(false);
        setSelectedDate('');
      }, 1500);
    } catch (error) {
      console.error('Error saving cook date:', error);
      setIsSubmitting(false);
    }
  };

  const handleDeleteCookDate = (cookDate, itemName) => {
    scheduleDelete({
      key: `cookdate-${cookDate.id}`,
      message: itemName,
      onConfirm: () => {
        // Erst lokal entfernen, damit der Eintrag nach dem Fenster nicht kurz zurückkommt, bis das Abo nachzieht
        setCookDates((prev) => prev.filter((cd) => cd.id !== cookDate.id));
        deleteCookDate(cookDate.id).catch((error) => console.error('Error deleting cook date:', error));
      },
      onUndo: () => {},
    });
  };

  return (
    <div className={`cook-date-modal-overlay${closing ? ' cook-date-modal-overlay--closing' : ''}`} onClick={onClose}>
      <div className="cook-date-modal" role="dialog" aria-modal="true" aria-label={t('kochtagebuch')} onClick={(e) => e.stopPropagation()}>
        <div className="cook-date-modal-header">
          <h2 className="cook-date-modal-title">{t('kochtagebuch')}</h2>
          <button className="cook-date-modal-close" onClick={onClose} aria-label={tAllgemein('schliessen')}>×</button>
        </div>
        <div className="cook-date-modal-body">
          <div className="cook-date-input-wrapper">
            <label className="cook-date-label" htmlFor="cook-date-input">
              {t('wannGekocht')}
            </label>
            <input
              id="cook-date-input"
              className="cook-date-input"
              type="date"
              value={selectedDate}
              max={todayStr}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
          </div>
          <div className="cook-date-timeline">
            <div className="cook-date-timeline-line" />
            {cookDates.filter((cd) => !pendingDeleteKeys.has(`cookdate-${cd.id}`)).map((cd) => {
              const eintragName = t('eintragVom', { datum: formatDate(cd.date) });
              return (
              <div key={cd.id} className="cook-date-timeline-item">
                <div className="cook-date-timeline-marker cook-date-timeline-marker--cook">
                  {timelineCookEventBubbleIcon ? (
                    isBase64Image(timelineCookEventBubbleIcon) ? (
                      <img src={timelineCookEventBubbleIcon} alt="" className="cook-date-timeline-marker-icon" />
                    ) : (
                      <span className="cook-date-timeline-marker-emoji">{timelineCookEventBubbleIcon}</span>
                    )
                  ) : (
                    <span className="cook-date-timeline-marker-emoji"><SteamIcon /></span>
                  )}
                </div>
                <CookDateCard
                  canDelete={canDeleteCookDates}
                  itemName={eintragName}
                  swipeLabel={t('eintragLoeschenAria')}
                  onDelete={() => handleDeleteCookDate(cd, eintragName)}
                >
                  {(recipeImage || timelineCookEventDefaultImage) && (
                    <div className="cook-date-timeline-card-image">
                      <img src={recipeImage || timelineCookEventDefaultImage} alt={t('rezept')} />
                    </div>
                  )}
                  <div className="cook-date-timeline-card-info">
                    <span className="cook-date-timeline-label">{t('gekochtAm')}</span>
                    <span className="cook-date-timeline-date">{formatDate(cd.date)}</span>
                    <span className="cook-date-timeline-recipe-title">
                      <FollowName userId={cd.userId} name={getUserName(cd.userId)} />
                    </span>
                  </div>
                  {allUsers.some((u) => u.id === cd.userId) && (
                    <FollowButton userId={cd.userId} name={getUserName(cd.userId)} variant="round" icon={followButtonIcon} />
                  )}
                </CookDateCard>
              </div>
              );
            })}
            {recipeCreatedAt && (
              <div className="cook-date-timeline-item">
                <div className="cook-date-timeline-marker">
                  {timelineBubbleIcon ? (
                    isBase64Image(timelineBubbleIcon) ? (
                      <img src={timelineBubbleIcon} alt="" className="cook-date-timeline-marker-icon" />
                    ) : (
                      <span className="cook-date-timeline-marker-emoji">{timelineBubbleIcon}</span>
                    )
                  ) : (
                    <span className="cook-date-timeline-marker-emoji"><PencilIcon /></span>
                  )}
                </div>
                <div className="cook-date-timeline-card">
                  {recipeImage && (
                    <div className="cook-date-timeline-card-image">
                      <img src={recipeImage} alt={t('rezept')} />
                    </div>
                  )}
                  <div className="cook-date-timeline-card-info">
                    <span className="cook-date-timeline-label">{t('erstelltAm')}</span>
                    <span className="cook-date-timeline-date">{formatDate(recipeCreatedAt)}</span>
                    <span className="cook-date-timeline-recipe-title">
                      <FollowName userId={recipeAuthorId} name={getUserName(recipeAuthorId)} />
                    </span>
                  </div>
                  {allUsers.some((u) => u.id === recipeAuthorId) && (
                    <FollowButton userId={recipeAuthorId} name={getUserName(recipeAuthorId)} variant="round" icon={followButtonIcon} />
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="cook-date-modal-footer">
          <Button variant="secondary" onClick={onClose}>{tAllgemein('abbrechen')}</Button>
          <Button
            variant="primary"
            onClick={handleSave}
            disabled={!selectedDate || isSubmitting || saved}
          >
            {saved ? tAllgemein('gespeichert') : isSubmitting ? tAllgemein('speichernKurz') : tAllgemein('speichern')}
          </Button>
        </div>
      </div>
      {/* Im Overlay, damit sie über dem Dialog liegt; ein Klick darauf schließt den Dialog nicht */}
      {deleteBanners.length > 0 && (
        <div className="cook-date-undo" onClick={(e) => e.stopPropagation()}>
          <UndoSnackbar
            itemName={deleteBanners[deleteBanners.length - 1].message}
            onUndo={() => undoDelete(deleteBanners[deleteBanners.length - 1].id)}
          />
        </div>
      )}
    </div>
  );
}

export default CookDateModal;
