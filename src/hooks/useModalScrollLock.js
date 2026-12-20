import { useEffect } from 'react';

// Ab dieser Fingerbewegung steht die Richtung der Geste fest (wie useSwipeToDelete und Gummiband)
export const RICHTUNG_PX = 6;

// Ist `el` (oder ein Vorfahre bis `boundary`, exklusiv) in der Achse scrollbar? 'y' senkrecht, 'x' waagerecht.
const hasScrollableAncestor = (el, boundary, achse) => {
  for (let node = el; node && node !== boundary && node.nodeType === 1; node = node.parentElement) {
    const style = window.getComputedStyle(node);
    const overflow = achse === 'x' ? style.overflowX : style.overflowY;
    const ueberlaeuft = achse === 'x'
      ? node.scrollWidth > node.clientWidth
      : node.scrollHeight > node.clientHeight;
    if ((overflow === 'auto' || overflow === 'scroll') && ueberlaeuft) {
      return true;
    }
  }
  return false;
};

/**
 * Sperrt das Scrollen der Seite hinter einem Overlay – gemeinsames Verhalten aller Dialoge
 * (Einkaufsliste, Portionsauswahl, „Was kochst du dazu?“ …).
 *
 * Bewusst layout-neutral (siehe TutorialVideoModal): nur `body { overflow: hidden }` für
 * Mausrad und Tastatur, dazu ein nicht-passiver `touchmove`-Handler, der das Wegscrollen
 * per Geste unterbindet (iOS ignoriert overflow:hidden auf dem body). Scrollbare Bereiche
 * im Dialog selbst bleiben bedienbar: senkrechte (z. B. die Rezeptliste) wie bisher immer,
 * waagerechte Karussells (Suchergebnisse und Pillenreihen der mobilen Suche) dann, wenn die
 * Geste nicht senkrecht ist. Senkrecht liefe sie dort sonst auf die Seite dahinter weiter.
 * Bis der Finger RICHTUNG_PX weit gezogen hat, ist die Richtung offen; so lange darf das
 * Karussell die Geste haben, sonst bliebe es auf iOS schon beim ersten Zucken stehen
 * (Rückmeldung 19.12.2026: Rezeptkarussell der Suche ließ sich nicht wischen).
 * Der Handler hängt am document, weil React touchmove passiv am Root registriert und
 * preventDefault() dort wirkungslos wäre.
 *
 * @param {boolean} [active=true] Sperre nur aktiv, solange das Overlay offen ist.
 */
export default function useModalScrollLock(active = true) {
  useEffect(() => {
    if (!active) return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Startpunkt und Richtung der laufenden Geste ('x', 'y' oder null, solange offen)
    let start = null;
    let richtung = null;

    const merkeStart = (e) => {
      const finger = e.touches && e.touches[0];
      start = finger ? { x: finger.clientX, y: finger.clientY } : null;
      richtung = null;
    };

    const blockTouchScroll = (e) => {
      const finger = e.touches && e.touches[0];
      if (finger && !start) start = { x: finger.clientX, y: finger.clientY };
      if (finger && !richtung) {
        const dx = Math.abs(finger.clientX - start.x);
        const dy = Math.abs(finger.clientY - start.y);
        if (dx >= RICHTUNG_PX || dy >= RICHTUNG_PX) richtung = dx > dy ? 'x' : 'y';
      }

      // Nur Bereiche innerhalb des Dialogs dürfen scrollen – nie Vorfahren des Overlays
      // (die Seite dahinter) und nie der Hintergrund selbst.
      const dialog = e.target.closest ? e.target.closest('[aria-modal="true"]') : null;
      if (dialog) {
        if (hasScrollableAncestor(e.target, dialog, 'y')) return;
        if (richtung !== 'y' && hasScrollableAncestor(e.target, dialog, 'x')) return;
      }
      if (e.cancelable) e.preventDefault();
    };
    document.addEventListener('touchstart', merkeStart, { passive: true });
    document.addEventListener('touchmove', blockTouchScroll, { passive: false });

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('touchstart', merkeStart);
      document.removeEventListener('touchmove', blockTouchScroll);
    };
  }, [active]);
}
