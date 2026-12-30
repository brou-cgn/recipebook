import React, { useId, useMemo, useRef } from 'react';
import { useCookingSession } from '../contexts/CookingSessionContext';
import useSwipeToDelete from '../hooks/useSwipeToDelete';
import useUndoableDelete from '../hooks/useUndoableDelete';
import usePrefersReducedMotion from '../hooks/usePrefersReducedMotion';
import useOffscreenItems from '../hooks/useOffscreenItems';
import { getRecipeThumbnail } from '../utils/recipeThumbnail';
import useKategorieBilder from '../hooks/useKategorieBilder';
import { cookingStatus, currentStep, pickJumpTarget } from '../utils/cookingSessionStatus';
import { useRezeptTitel, useTexte } from '../contexts/SpracheContext';
import kochmodusTexte from '../i18n/texte/kochmodus';
import useRezeptInhalt from '../hooks/useRezeptInhalt';
import UndoSnackbar from './UndoSnackbar';
import TrashIcon from './icons/TrashIcon';
import ArrowVerticalIcon from './icons/ArrowVerticalIcon';
import './DeleteRowButton.css';
import './CookingSessionCarousel.css';

/**
 * Karussell der Kochsitzung auf dem Tablet (Vorhaben „Parallel kochen“, Entwürfe I4 quer und
 * T1 hochkant): die linke Spalte neben dem Kochmodus, der rechts wie im Hochformat läuft. Je weiteres
 * Rezept der Sitzung eine Karte mit Bild, Name, Schritt und Timer und dem Text des Schritts,
 * an dem das Rezept steht. Das Rezept vorn steht nicht darin.
 *
 * Das Karussell scrollt senkrecht und rastet je Karte ein. Bis zu zwei Karten teilen sich
 * die Höhe, ab drei werden sie kompakt. Quer teilen sich bis vier Karten die ganze Höhe, damit
 * alle Restzeiten ohne Scrollen zu sehen sind; erst ab fünf scrollt es (drei ganz, die vierte
 * schaut heraus). Die Reihenfolge ist die der Sitzung; Tippen tauscht an Ort und Stelle
 * (swapWith mit inPlace in rezeptansicht/Kochmodus.js), so bleiben die übrigen Karten stehen. Liegt ein
 * fälliges Rezept außerhalb des sichtbaren Bereichs, zeigt eine Pille, wo es ist; Tippen scrollt hin.
 *
 * Die Restzeit ist der wichtigste Wert einer Karte (Feinschliff Tablet, Punkt 5): groß, in der
 * zweiten Zeile neben dem Schritt, damit der Name die volle Breite behält. Mit Stunden kleiner,
 * sonst wird sie für die schmale Spalte zu breit.
 *
 * Hochkant (portrait) ist die Spalte hoch genug für alle weiteren Rezepte (höchstens fünf): Ab drei
 * Karten teilen sie sich die ganze Höhe (fill), nichts scrollt und keine schaut heraus; kompakt
 * werden sie erst ab vier.
 *
 * Linksswipe nimmt ein Rezept aus der Sitzung, mit „Rückgängig“ wie Leiste und Schiene.
 *
 * Ohne weitere Rezepte ist die Spalte weg (rezeptansicht/useKochlayout.js), quer wie hochkant (Feinschliff Tablet,
 * Punkt 7; quer stand sie bis dahin mit einem Hinweis schon beim ersten Rezept da). Den Hinweis mit
 * „Rezept dazunehmen“ (onAdd, Sheet „Was kochst du dazu?“) sieht man nur noch, solange die letzte
 * Karte nach dem Linksswipe auf „Rückgängig“ wartet.
 */

// Ab so vielen Karten kompakt (quer)
const COMPACT_FROM = 3;
// Quer: bis so viele Karten teilen sich die ganze Höhe, darüber scrollt das Karussell
const LANDSCAPE_FILL_MAX = 4;
// Hochkant: ab so vielen Karten teilen sie sich die ganze Höhe, ab so vielen werden sie kompakt
const PORTRAIT_FILL_FROM = 3;
const PORTRAIT_COMPACT_FROM = 4;
// Ab diesem Anteil gilt eine Karte als sichtbar
const VISIBLE_RATIO = 0.5;

function ClockIcon() {
  return (
    <svg className="cooking-carousel-clock" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true" focusable="false">
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4l2.5 2M9 2h6" />
    </svg>
  );
}

// Name und Status stehen im Knopf, das Bild ist Schmuck
function CarouselThumb({ recipe }) {
  const kategorieBilder = useKategorieBilder(recipe);
  const thumbnail = getRecipeThumbnail(recipe, kategorieBilder);
  if (thumbnail) return <img className="cooking-carousel-thumb" src={thumbnail} alt="" />;
  // Ohne Bild sähen alle Kreise gleich aus: dann der Anfangsbuchstabe des Rezepts
  const initial = (recipe.title || '').trim().charAt(0).toUpperCase();
  return <span className="cooking-carousel-thumb cooking-carousel-thumb--initial" aria-hidden="true">{initial}</span>;
}

// Wie der Balken der Schrittkarte: zeigt die Restzeit; abgelaufen ganz gefüllt (orange)
function timerProgress(status) {
  if (status.kind === 'finished') return 100;
  const { timer } = status;
  if (status.kind !== 'timer' || !timer || !(timer.totalSeconds > 0)) return null;
  return Math.max(0, Math.min(100, (timer.remainingSeconds / timer.totalSeconds) * 100));
}

// Text eines Schritts ohne Zwischenüberschriften gezählt, wie currentStep (cookingSessionStatus.js)
function schrittText(schritte, nummer) {
  const ohneUeberschriften = (schritte || []).filter((schritt) => typeof schritt === 'string' || schritt?.type !== 'heading');
  const schritt = ohneUeberschriften[nummer - 1];
  return typeof schritt === 'string' ? schritt : schritt?.text;
}

function CarouselCard({ entry, status, onSelect, onRemove }) {
  const { offset, isDeleteVisible, reset, handlers } = useSwipeToDelete();
  const stepId = useId();
  const { recipe } = entry;
  const step = currentStep(entry);
  const t = useTexte(kochmodusTexte);
  // Titel und Schritt in der geltenden Sprache (Mehrsprachigkeit PR 6a), sonst das Original
  const titel = useRezeptTitel()(recipe);
  const inhalt = useRezeptInhalt(recipe);
  const stepText = useMemo(
    () => (inhalt?.schritte && schrittText(inhalt.schritte, step.number)) || step.text,
    [inhalt, step.number, step.text]
  );
  const progress = timerProgress(status);

  const handleRemove = (e) => {
    e.stopPropagation();
    reset();
    onRemove(entry);
  };

  const itemClass = `cooking-carousel-item${status.urgent ? ' cooking-carousel-item--urgent' : ''}${isDeleteVisible ? ' swipe-delete-active' : ''}`;
  const withHours = status.kind === 'timer' && status.timer?.remainingSeconds >= 3600;
  const statusClass = `cooking-carousel-status cooking-carousel-status--${status.kind}${withHours ? ' cooking-carousel-status--hours' : ''}`;
  const showMeta = step.total > 0 || status.kind !== 'step';
  return (
    <li className={itemClass} data-recipe-id={recipe.id}>
      <div className="swipe-delete-background" aria-hidden={!isDeleteVisible && offset === 0}>
        <button
          type="button"
          className="swipe-delete-action"
          onClick={handleRemove}
          aria-label={t('rezeptEntfernen', { titel })}
          tabIndex={isDeleteVisible ? 0 : -1}
        >
          <span className="swipe-delete-icon-text"><TrashIcon /></span>
        </button>
      </div>
      <button
        type="button"
        className="cooking-carousel-card"
        style={{ transform: `translateX(${offset}px)`, transition: 'transform 0.15s ease' }}
        onClick={() => { if (isDeleteVisible) reset(); else onSelect(entry); }}
        aria-label={t('nachVornHolen', { titel, status: status.label })}
        aria-describedby={stepText ? stepId : undefined}
        {...handlers}
      >
        <span className="cooking-carousel-head">
          <CarouselThumb recipe={recipe} />
          <span className="cooking-carousel-titles">
            <span className="cooking-carousel-name">{titel}</span>
            {showMeta && (
              <span className="cooking-carousel-meta">
                {step.total > 0 && (
                  <span className="cooking-carousel-step-number">{t('schrittVon', { schritt: step.number, gesamt: step.total })}</span>
                )}
                {status.kind !== 'step' && (
                  <span className={statusClass}>
                    {status.kind === 'timer' && <ClockIcon />}
                    {status.text}
                  </span>
                )}
              </span>
            )}
          </span>
        </span>
        {step.total > 1 && (
          <span className="cooking-carousel-steps" aria-hidden="true">
            {Array.from({ length: step.total }, (_, index) => (
              <span
                key={index}
                className={`cooking-carousel-steps-dot${index === step.number - 1 ? ' cooking-carousel-steps-dot--active' : ''}`}
              />
            ))}
          </span>
        )}
        {stepText && <span className="cooking-carousel-step" id={stepId}>{stepText}</span>}
        {progress !== null && (
          <span className="cooking-carousel-timer-bar" aria-hidden="true">
            <span className="cooking-carousel-timer-fill" style={{ width: `${progress}%` }} />
          </span>
        )}
      </button>
    </li>
  );
}

function CookingSessionCarousel({ currentRecipeId, onSelect, onAdd, portrait = false }) {
  const session = useCookingSession();
  const t = useTexte(kochmodusTexte);
  const zeigeTitel = useRezeptTitel();
  const reducedMotion = usePrefersReducedMotion();
  const { banners, pendingKeys, scheduleDelete, undoDelete } = useUndoableDelete();
  const listRef = useRef(null);

  const items = session.sessionRecipes.filter(
    (entry) => entry.recipe.id !== currentRecipeId && !pendingKeys.has(entry.recipe.id)
  );
  const statuses = items.map((entry) => cookingStatus(entry, session.allTimers, t));
  const compact = items.length >= (portrait ? PORTRAIT_COMPACT_FROM : COMPACT_FROM);
  const fill = portrait
    ? items.length >= PORTRAIT_FILL_FROM
    : items.length >= COMPACT_FROM && items.length <= LANDSCAPE_FILL_MAX;
  // Quer ab vier Karten wird es eng: ohne Fortschrittsbalken (CookingSessionCarousel.css)
  const dense = !portrait && items.length > COMPACT_FROM;
  const idsKey = items.map((entry) => entry.recipe.id).join('|');
  // Rezept-ID -> 'up' | 'down' für Karten, die gerade nicht (genug) zu sehen sind
  const offscreen = useOffscreenItems(listRef, idsKey, VISIBLE_RATIO);

  const jumpIndex = pickJumpTarget(items, statuses, offscreen);
  const jump = jumpIndex >= 0
    ? { entry: items[jumpIndex], status: statuses[jumpIndex], up: offscreen[items[jumpIndex].recipe.id] === 'up' }
    : null;

  const scrollToCard = (recipeId) => {
    const card = Array.from(listRef.current?.children || []).find((el) => el.dataset.recipeId === recipeId);
    if (card && typeof card.scrollIntoView === 'function') {
      card.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'nearest' });
    }
  };

  const handleRemove = (entry) => scheduleDelete({
    key: entry.recipe.id,
    message: zeigeTitel(entry.recipe),
    onConfirm: () => session.removeFromSession(entry.recipe.id),
    onUndo: () => {},
  });
  const lastBanner = banners[banners.length - 1];

  const heading = items.length > 0 ? t('amHerdWeitere', { anzahl: items.length }) : t('amHerd');

  return (
    <>
      <nav className={`cooking-carousel${compact ? ' cooking-carousel--compact' : ''}${fill ? ' cooking-carousel--fill' : ''}${dense ? ' cooking-carousel--dense' : ''}`} aria-label={t('weitereAmHerd')}>
        <h2 className="cooking-carousel-heading">{heading}</h2>
        {items.length === 0 && (
          <div className="cooking-carousel-empty">
            <p className="cooking-carousel-empty-title">{t('keinWeiteres')}</p>
            <p className="cooking-carousel-empty-text">{t('keinWeiteresText')}</p>
            {onAdd && (
              <button type="button" className="cooking-carousel-empty-add" onClick={onAdd}>
                {t('rezeptDazunehmen')}
              </button>
            )}
          </div>
        )}
        <ul className="cooking-carousel-list" ref={listRef}>
          {items.map((entry, index) => (
            <CarouselCard
              key={entry.recipe.id}
              entry={entry}
              status={statuses[index]}
              onSelect={onSelect}
              onRemove={handleRemove}
            />
          ))}
        </ul>
        {jump && (
          <button
            type="button"
            className={`cooking-carousel-jump${jump.up ? ' cooking-carousel-jump--up' : ''}`}
            onClick={() => scrollToCard(jump.entry.recipe.id)}
            aria-label={t('zuRezeptScrollen', { titel: zeigeTitel(jump.entry.recipe), status: jump.status.label })}
          >
            <CarouselThumb recipe={jump.entry.recipe} />
            <span className="cooking-carousel-jump-label">{zeigeTitel(jump.entry.recipe)} · {jump.status.text}</span>
            <ArrowVerticalIcon up={jump.up} />
          </button>
        )}
      </nav>
      <UndoSnackbar
        itemName={lastBanner?.message}
        seit={lastBanner?.seit}
        onUndo={() => lastBanner && undoDelete(lastBanner.id)}
      />
    </>
  );
}

export default CookingSessionCarousel;
