import { useEffect } from 'react';

// Ab dieser Fingerbewegung steht die Richtung der Geste fest (wie useSwipeToDelete und Gummiband)
export const RICHTUNG_PX = 6;

// Ist `el` oder ein Vorfahre bis einschließlich `dialog` in der Achse scrollbar? 'y' senkrecht, 'x' waagerecht.
const istScrollbar = (el, dialog, achse) => {
  for (let node = el; node && node.nodeType === 1; node = node.parentElement) {
    const style = window.getComputedStyle(node);
    const overflow = achse === 'x' ? style.overflowX : style.overflowY;
    const ueberlaeuft = achse === 'x'
      ? node.scrollWidth > node.clientWidth
      : node.scrollHeight > node.clientHeight;
    if ((overflow === 'auto' || overflow === 'scroll') && ueberlaeuft) {
      return true;
    }
    if (node === dialog) break;
  }
  return false;
};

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

  // Nur der Dialog selbst und Bereiche darin dürfen scrollen – nie Vorfahren des Overlays
  // (die Seite dahinter) und nie der Hintergrund selbst. Zum Dialog gehört auch, was er auf der
  // Seite dahinter als seins markiert (data-zum-dialog, wie in useDialog): die Stelle, die eine
  // Einführung hervorhebt, etwa ein Karussell zum Wischen.
  const dialog = e.target.closest ? (e.target.closest('[aria-modal="true"]') || e.target.closest('[data-zum-dialog]')) : null;
  if (dialog) {
    if (istScrollbar(e.target, dialog, 'y')) return;
    if (richtung !== 'y' && istScrollbar(e.target, dialog, 'x')) return;
  }
  if (e.cancelable) e.preventDefault();
};

// Mehrere Dialoge übereinander teilen sich eine Sperre: Sie endet erst mit dem letzten, egal in welcher Reihenfolge sie
// schließen. Merkte sich jeder den Zustand selbst, bliebe die Seite gesperrt, wenn der untere zuerst zugeht.
let sperren = 0;
let vorherOverflow = '';

function sperre() {
  sperren += 1;
  if (sperren > 1) return;
  vorherOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  document.addEventListener('touchstart', merkeStart, { passive: true });
  document.addEventListener('touchmove', blockTouchScroll, { passive: false });
}

function gibFrei() {
  sperren -= 1;
  if (sperren > 0) return;
  document.body.style.overflow = vorherOverflow;
  document.removeEventListener('touchstart', merkeStart);
  document.removeEventListener('touchmove', blockTouchScroll);
  start = null;
  richtung = null;
}

/**
 * Sperrt das Scrollen der Seite hinter einem Overlay – gemeinsames Verhalten aller Dialoge
 * (Einkaufsliste, Portionsauswahl, „Was kochst du dazu?“ …). Neue Dialoge bekommen sie mit
 * `useDialog` bzw. `DialogHuelle` und rufen sie nicht selbst auf.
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
 * Dasselbe gilt für eine Stelle der Seite dahinter, die der Dialog mit `data-zum-dialog` als
 * seine markiert (Einführung einer Seite, components/einfuehrung/SeitenEinfuehrung.js).
 * Der Handler hängt am document, weil React touchmove passiv am Root registriert und
 * preventDefault() dort wirkungslos wäre.
 *
 * @param {boolean} [active=true] Sperre nur aktiv, solange das Overlay offen ist.
 */
export default function useModalScrollLock(active = true) {
  useEffect(() => {
    if (!active) return undefined;

    sperre();
    return gibFrei;
  }, [active]);
}
