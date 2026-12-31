import React, { useRef, useEffect, useCallback } from 'react';
import './SortCarousel.css';
import { useTexte } from '../contexts/SpracheContext';
import kochbuchTexte from '../i18n/texte/kochbuch';

// label: deutsch wie bisher; angezeigt wird `schluessel` aus kochbuch.js (Mehrsprachigkeit PR 6d)
export const SORT_OPTIONS = [
  { id: 'alphabetical', label: 'Alphabetisch', schluessel: 'sortAlphabetisch' },
  { id: 'trending', label: 'Im Trend', schluessel: 'sortTrend' },
  { id: 'newest', label: 'Neue Rezepte', schluessel: 'sortNeu' },
  { id: 'rating', label: 'Nach Bewertung', schluessel: 'sortBewertung' },
  { id: 'index', label: 'Nach Relevanz', schluessel: 'sortRelevanz' },
];

// Simple tap-to-select pill bar with native horizontal scrolling/snapping.
// Replaces the previous long-press + drag gesture carousel, whose custom
// touch-velocity math reacted unpredictably.
// `leer`: Sortierungen, die gerade kein Rezept zeigen. Die Einführung des Kochbuchs hebt eine solche nicht hervor.
function SortCarousel({ activeSort = 'alphabetical', onSortChange, leer }) {
  const t = useTexte(kochbuchTexte);
  const leisteRef = useRef(null);
  const itemRefs = useRef([]);
  const aufgebaut = useRef(false);

  const activeIndex = SORT_OPTIONS.findIndex((o) => o.id === activeSort);
  const safeIndex = activeIndex >= 0 ? activeIndex : 0;

  // Nur die Leiste bewegen: scrollIntoView zöge auch die Seite zu ihr nach oben, wenn man weiter unten im Kochbuch steht (Tech-Check P77)
  useEffect(() => {
    const leiste = leisteRef.current;
    const pille = itemRefs.current[safeIndex];
    const mitte = pille.offsetLeft - leiste.offsetLeft - (leiste.clientWidth - pille.offsetWidth) / 2;
    leiste.scrollTo?.({ left: Math.max(0, mitte), behavior: aufgebaut.current ? 'smooth' : 'auto' });
    aufgebaut.current = true;
  }, [safeIndex]);

  const handleSelect = useCallback(
    (id) => {
      if (id !== activeSort) onSortChange?.(id);
    },
    [activeSort, onSortChange]
  );

  const onKeyDown = useCallback(
    (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const delta = e.key === 'ArrowRight' ? 1 : -1;
      const nextIndex = (safeIndex + delta + SORT_OPTIONS.length) % SORT_OPTIONS.length;
      handleSelect(SORT_OPTIONS[nextIndex].id);
      itemRefs.current[nextIndex]?.focus();
    },
    [safeIndex, handleSelect]
  );

  return (
    <div ref={leisteRef} className="sort-carousel" role="tablist" aria-label={t('sortierung')}>
      {SORT_OPTIONS.map((option, idx) => (
        <button
          key={option.id}
          ref={(el) => {
            itemRefs.current[idx] = el;
          }}
          type="button"
          role="tab"
          aria-selected={idx === safeIndex}
          tabIndex={idx === safeIndex ? 0 : -1}
          className={`sort-carousel-item${idx === safeIndex ? ' sort-carousel-item--active' : ''}`}
          // Daran findet die Einführung des Kochbuchs die Pille (components/einfuehrung/kochbuch.js)
          data-sortierung={option.id}
          data-leer={leer?.includes(option.id) ? '' : undefined}
          onClick={() => handleSelect(option.id)}
          onKeyDown={onKeyDown}
        >
          {t(option.schluessel)}
        </button>
      ))}
    </div>
  );
}

export default React.memo(SortCarousel);
