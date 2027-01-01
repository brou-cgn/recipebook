import React, { memo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { defaultIcon } from '../utils/defaultButtonIcons';
import StarIcon from './icons/StarIcon';
import './RecipeList.css';
import RecipeImageCarousel from './RecipeImageCarousel';
import RecipeRating from './RecipeRating';
import ConfirmDialog from './ConfirmDialog';
import { isBase64Image } from '../utils/bildArt';
import { useListenwerte, useRezeptTitel, useTexte } from '../contexts/SpracheContext';
import kochbuchTexte from '../i18n/texte/kochbuch';
import useListenName from '../hooks/useListenName';
import useKategorieBilder from '../hooks/useKategorieBilder';
import { rezeptBilderGeordnet } from '../utils/rezeptBilder';
import { bildkarussellKannZurueck } from '../utils/bildkarussell';
import { liegtInListe } from '../utils/listenRezepte';
import { canMoveRecipeToPublic } from '../utils/userManagement';
import { zeigeHinweis } from '../utils/hinweis';
import { istUebung, meldeUebung } from './einfuehrung/uebung';

const MAX_KULINARIK_TAGS = 5;

const SWIPE_HORIZONTAL_THRESHOLD = 10;
const MAX_SWIPE_OFFSET = 80;
const SWIPE_REVEAL_THRESHOLD = 50;
const isRemoteUrl = (url) => url?.startsWith('https://') || url?.startsWith('http://');

// anzeige: Name in der geltenden Sprache (Mehrsprachigkeit PR 5); gespeichert bleibt der deutsche Wert
function renderKulinarikTags(kulinarik, anzeige, t) {
  if (!Array.isArray(kulinarik)) {
    return <span className="kulinarik-tag">{anzeige(kulinarik)}</span>;
  }
  const displayed = kulinarik.slice(0, MAX_KULINARIK_TAGS);
  const remaining = kulinarik.length - MAX_KULINARIK_TAGS;
  return (
    <>
      {displayed.map((k) => (
        <span key={k} className="kulinarik-tag">{anzeige(k)}</span>
      ))}
      {remaining > 0 && (
        <span className="kulinarik-tag kulinarik-tag-more">{t('weitereKulinarik', { anzahl: remaining })}</span>
      )}
    </>
  );
}

// Gemerkt (memo): Bei mehreren hundert Karten zeichnet nur, wessen Rezept oder Angaben sich ändern (Tech-Check P3). Dafür müssen
// Callbacks über die Zeichnungen gleich bleiben (useStabilerCallback). onClick bekommt das Rezept.
// langerDruck: useLangerDruck der Liste. Langer Druck (Handy) bzw. Rechtsklick (Desktop) irgendwo auf
// der Karte, auch auf dem Bild, meldet das Rezept, z. B. für die Vorschau in der Rezeptübersicht (RecipeList)
const RecipeCard = memo(function RecipeCard({ recipe, onClick, isFavorite, favoriteActiveIcon, isNew, authorName, versionCount, currentUser, privateLists, onAddToPrivateList, onRemoveFromPrivateList, swipeRightIcon, publicGroupId, onMoveRecipeToPublic, buchstabenAnker, langerDruck = null }) {
  // Titel in der geltenden Sprache (Mehrsprachigkeit PR 3), sonst das Original
  const titel = useRezeptTitel()(recipe);
  const listen = useListenwerte();
  const t = useTexte(kochbuchTexte);
  const listenName = useListenName();
  const kategorieBilder = useKategorieBilder(recipe);
  const touchStartX = useRef(null);
  const touchStartY = useRef(null);
  const isSwiping = useRef(false);
  const swipeDirectionLocked = useRef(null);
  // Die Berührung gehört dem Bildkarussell (zurück zum vorigen Bild), die Kachel bleibt stehen
  const karussellGehoertGeste = useRef(false);

  const [swipeOffset, setSwipeOffset] = useState(0);
  const [swipeRevealed, setSwipeRevealed] = useState(false);
  // Liste, aus der das Rezept nach der Rückfrage in die öffentliche wechselt
  const [herausnehmenAus, setHerausnehmenAus] = useState(null);

  const hasSwipeAction = Boolean(privateLists && privateLists.length > 0);
  // Für die Einführung des Kochbuchs (components/einfuehrung/kochbuch.js): eine Kachel, bei der jede Liste der Auswahl das Rezept
  // einfach aufnimmt. Ein privates Rezept bleibt in seiner Liste, und liegt es schon in einer Liste, nähme die Auswahl es dort wieder
  // heraus (mit Rückfrage, wenn es fest zu ihr gehört): Das soll in einer Einführung nicht geschehen.
  const freiWaehlbar = hasSwipeAction && recipe.isPrivate !== true && !privateLists.some((list) => liegtInListe(recipe, list));
  // Langer Druck und Wischen teilen sich die Berührung: Wischen oder Scrollen bewegt den Finger um mehr
  // als 10 px, das bricht den langen Druck ab (useLangerDruck)
  const druck = langerDruck ? langerDruck.binden(recipe) : null;

  const handleTouchStart = (e) => {
    druck?.onTouchStart(e);
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
    isSwiping.current = false;
    swipeDirectionLocked.current = null;
    // Karussell und Kachel wischen beide mit dem Finger nach rechts: Steht das Karussell nicht auf dem
    // ersten Bild, blättert es zurück, sonst schiebt sich die Kachel (utils/bildkarussell.js).
    // Ist die Kachel schon verschoben, nimmt das Karussell keine Berührung an, das Zuklappen bleibt.
    karussellGehoertGeste.current = !swipeRevealed && bildkarussellKannZurueck(e.target);
  };

  const handleTouchMove = (e) => {
    druck?.onTouchMove(e);
    if (karussellGehoertGeste.current) return;
    if (touchStartX.current === null || touchStartY.current === null) return;
    const deltaX = e.touches[0].clientX - touchStartX.current;
    const deltaY = e.touches[0].clientY - touchStartY.current;

    if (swipeDirectionLocked.current === null) {
      if (Math.abs(deltaX) > 5 || Math.abs(deltaY) > 5) {
        if (Math.abs(deltaX) > Math.abs(deltaY)) {
          swipeDirectionLocked.current = 'horizontal';
        } else {
          swipeDirectionLocked.current = 'vertical';
        }
      }
    }

    if (swipeDirectionLocked.current !== 'horizontal') return;

    if (swipeRevealed) {
      if (deltaX < -SWIPE_HORIZONTAL_THRESHOLD) {
        isSwiping.current = true;
        e.preventDefault();
        const offset = Math.min(Math.max(MAX_SWIPE_OFFSET + deltaX, 0), MAX_SWIPE_OFFSET);
        setSwipeOffset(offset);
      }
    } else if (hasSwipeAction && deltaX > SWIPE_HORIZONTAL_THRESHOLD) {
      isSwiping.current = true;
      e.preventDefault();
      const offset = Math.min(deltaX, MAX_SWIPE_OFFSET);
      setSwipeOffset(offset);
    }
  };

  const handleTouchEnd = (e) => {
    druck?.onTouchEnd(e);
    if (isSwiping.current) {
      if (swipeRevealed) {
        if (swipeOffset <= MAX_SWIPE_OFFSET - SWIPE_REVEAL_THRESHOLD) {
          setSwipeRevealed(false);
          setSwipeOffset(0);
        } else {
          setSwipeRevealed(true);
          setSwipeOffset(MAX_SWIPE_OFFSET);
        }
      } else if (swipeOffset >= SWIPE_REVEAL_THRESHOLD) {
        setSwipeRevealed(true);
        setSwipeOffset(MAX_SWIPE_OFFSET);
      } else {
        setSwipeRevealed(false);
        setSwipeOffset(0);
      }
    }
    isSwiping.current = false;
    swipeDirectionLocked.current = null;
    karussellGehoertGeste.current = false;
    touchStartX.current = null;
    touchStartY.current = null;
  };

  const handleTouchCancel = (e) => {
    druck?.onTouchCancel(e);
    isSwiping.current = false;
    swipeDirectionLocked.current = null;
    karussellGehoertGeste.current = false;
    touchStartX.current = null;
    touchStartY.current = null;
    setSwipeOffset(0);
    setSwipeRevealed(false);
  };

  const handleCardClick = () => {
    // Der Klick, den der Browser nach einem langen Druck noch schickt, öffnet das Rezept nicht
    if (langerDruck && langerDruck.klickVerbraucht()) return;
    if (swipeRevealed) {
      setSwipeRevealed(false);
      setSwipeOffset(0);
      return;
    }
    onClick?.(recipe);
  };

  // Das Bild fängt seinen Klick selbst ab (Karussell), deshalb hier dieselbe Prüfung
  const handleImageClick = () => {
    if (langerDruck && langerDruck.klickVerbraucht()) return;
    onClick?.(recipe);
  };

  const handleNativeSelectChange = (e) => {
    const listId = e.target.value;
    e.target.value = '';

    if (!listId) return;

    // In der Einführung des Kochbuchs ist die Wahl eine Übung (einfuehrung/kochbuch.js, einfuehrung/uebung.js): Die Auswahl ging auf
    // wie immer, in die Liste kommt nichts
    if (istUebung(e.target)) {
      meldeUebung(e.target, listId);
      return;
    }

    const list = privateLists.find((l) => l.id === listId);
    if (!list) return;

    // Private recipes cannot be moved from their original list
    if (recipe.isPrivate === true) {
      zeigeHinweis(t('privatNichtEntfernen'));
      return;
    }

    const isInListViaGroupId = recipe.groupId === list.id;
    const isInListViaRecipeIds = list.recipeIds?.includes(recipe.id);

    if (isInListViaGroupId) {
      // Über groupId gehört das Rezept fest zu dieser Liste. Herausnehmen heißt: in die öffentliche
      // Liste, also für alle sichtbar. Das dürfen nur Autor, Listenbesitzer und Admins (Tech-Check S40).
      // Ist es schon veröffentlicht, sehen es längst alle: Dann gibt es nichts zu fragen.
      if (!canMoveRecipeToPublic(currentUser, recipe, list)) {
        zeigeHinweis(t(recipe.publishedToPublic ? 'herausnehmenNurAutorVeroeffentlicht' : 'herausnehmenNurAutor'));
      } else if (recipe.publishedToPublic) {
        onMoveRecipeToPublic?.(recipe.id);
      } else {
        setHerausnehmenAus(list);
      }
    } else if (isInListViaRecipeIds) {
      // Recipe is in recipeIds array - remove it
      onRemoveFromPrivateList?.(listId, recipe.id);
    } else {
      // Recipe not in list - add to recipeIds array
      onAddToPrivateList?.(listId, recipe.id);
    }
  };

  const handleHerausnehmenBestaetigt = () => {
    setHerausnehmenAus(null);
    onMoveRecipeToPublic?.(recipe.id);
  };

  const orderedImages = rezeptBilderGeordnet(recipe, kategorieBilder);
  const defaultImageUrl = orderedImages[0]?.url || '';
  const isDefaultImageRemoteUrl = isRemoteUrl(defaultImageUrl);
  // Ohne eigenes Vorschaubild springt das zum Teilen ein. Es gehört zu einem eigenen Bild, nie zum abgeleiteten Kategoriebild
  const hasValidImageThumbnail =
    !orderedImages[0]?.thumbnailUrl &&
    recipe.imageThumbnail &&
    isRemoteUrl(recipe.imageThumbnail) &&
    isDefaultImageRemoteUrl &&
    !orderedImages[0]?.kategoriebild;
  if (hasValidImageThumbnail && orderedImages.length > 0) {
    orderedImages[0] = { ...orderedImages[0], thumbnailUrl: recipe.imageThumbnail };
  }
  const hasImages = orderedImages.length > 0;

  return (
    // data-buchstabenanker: erste Karte ihres Anfangsbuchstabens, Sprungziel der Buchstabenleiste (Buchstabenleiste.js)
    // data-einfuehrung, data-aufgedeckt: Daran erkennt die Einführung des Kochbuchs die Kachel und dass ihr Symbol freiliegt
    <div
      className={`recipe-card-swipe-wrapper${swipeOffset > 0 ? ' recipe-card-swipe-wrapper--verschoben' : ''}${langerDruck ? ' recipe-card-swipe-wrapper--vorschau' : ''}`}
      data-buchstabenanker={buchstabenAnker}
      data-einfuehrung={freiWaehlbar ? 'kachel' : undefined}
      data-aufgedeckt={swipeRevealed ? '' : undefined}
    >
      {privateLists && privateLists.length > 0 && (
        <div className="recipe-card-list-reveal-button" aria-label={t('zuListe')}>
          <span className="recipe-card-list-reveal-icon" aria-hidden="true">
            {(() => {
              const icon = swipeRightIcon || defaultIcon('clipboard');
              return isBase64Image(icon)
                ? <img src={icon} alt="" className="button-icon-image" draggable="false" />
                : icon;
            })()}
          </span>
          <select
            onChange={handleNativeSelectChange}
            onClick={(e) => e.stopPropagation()}
            value=""
            className="recipe-card-list-reveal-select"
          >
            <option value="" disabled>{t('zuListeAuswahl')}</option>
            {privateLists.map((list) => (
              <option key={list.id} value={list.id}>
                {liegtInListe(recipe, list) ? `✓ ${listenName(list)}` : listenName(list)}
              </option>
            ))}
          </select>
        </div>
      )}
      <div
        className="recipe-card"
        style={{
          transform: `translateX(${swipeOffset}px)`,
          transition: isSwiping.current ? 'none' : 'transform 0.2s ease',
        }}
        onClick={handleCardClick}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchCancel}
        onTouchMove={handleTouchMove}
        onMouseDown={druck ? druck.onMouseDown : undefined}
        onContextMenu={druck ? druck.onContextMenu : undefined}
      >
        {isFavorite && (
          <div className="recipe-favorite-badge">
            {favoriteActiveIcon ? (
              isBase64Image(favoriteActiveIcon) ? (
                <img src={favoriteActiveIcon} alt={t('favorit')} className="button-icon-image" draggable="false" />
              ) : (
                favoriteActiveIcon
              )
            ) : (
              <StarIcon />
            )}
          </div>
        )}
        {isNew && (
          <div className="new-badge">{t('neu')}</div>
        )}
        {hasImages && (
          <div
            className="recipe-image"
            onClick={(e) => e.stopPropagation()}
            style={swipeRevealed ? { pointerEvents: 'none' } : undefined}
          >
            <RecipeImageCarousel
              key={recipe.id}
              images={orderedImages}
              altText={titel}
              onImageClick={handleImageClick}
              useThumbnails={true}
            />
          </div>
        )}
        <div className="recipe-card-content">
          <h3>{titel}</h3>
          {recipe.kulinarik && (Array.isArray(recipe.kulinarik) ? recipe.kulinarik.length > 0 : recipe.kulinarik.trim().length > 0) && (
            <div className="recipe-kulinarik">
              {Array.isArray(recipe.kulinarik)
                ? renderKulinarikTags(recipe.kulinarik, listen.kulinarik, t)
                : <span className="kulinarik-tag">{listen.kulinarik(recipe.kulinarik)}</span>
              }
            </div>
          )}
          <div className="recipe-footer">
            {authorName && (
              <div className="recipe-author">{authorName}</div>
            )}
            {versionCount && versionCount > 1 && (
              <div className="version-count">
                {t('versionen', { anzahl: versionCount })}
              </div>
            )}
            <RecipeRating
              recipeId={recipe.id}
              ratingAvg={recipe.ratingAvg}
              ratingCount={recipe.ratingCount}
              currentUser={currentUser}
            />
          </div>
        </div>
      </div>
      {/* Außerhalb der Karte: Ihr transform hielte ein fixiertes Fenster in der Kachel fest */}
      {herausnehmenAus && createPortal(
        <ConfirmDialog
          title={t('herausnehmenFrage', { liste: listenName(herausnehmenAus) })}
          message={t('herausnehmenFolge', { titel })}
          confirmLabel={t('herausnehmenBestaetigen')}
          confirmVariant="primary"
          onConfirm={handleHerausnehmenBestaetigt}
          onCancel={() => setHerausnehmenAus(null)}
        />,
        document.body
      )}
    </div>
  );
});

export default RecipeCard;
