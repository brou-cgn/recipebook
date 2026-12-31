const BERUEHRUNG = ['touchstart', 'touchmove', 'touchend', 'touchcancel'];
const ZEIGER = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu', 'dragstart'];
// Tab und Escape gehören dem Dialog der Einführung (hooks/useDialog.js)
const IMMER_ERLAUBT = new Set(['Tab', 'Escape']);

/** Hält ein Ereignis an, bevor die Seite es sieht */
function halte(ereignis) {
  if (ereignis.cancelable) ereignis.preventDefault();
  ereignis.stopImmediatePropagation();
}

/**
 * Sperrt die Seite, solange eine Einführung läuft: Bei der Seite kommt nur an, was `darf` durchlässt.
 *
 * Die Sperre hängt am Fenster und greift, bevor das Ereignis hinabsteigt. React hört an der Wurzel der App, bekommt ein angehaltenes
 * Ereignis also nie zu sehen. Eine Berührung wird an ihrem Anfang entschieden: Was dort erlaubt war, darf sich auch bewegen und enden
 * (ein Wisch verlässt die Stelle, an der er begann), was dort nicht erlaubt war, löst auch keinen Klick aus. Das Mausrad ist immer
 * gesperrt, die Seite soll unter der Einführung nicht wegscrollen.
 *
 * @param {function(Event): boolean} darf - ob die Seite dieses Ereignis bekommen soll
 * @returns {function(): void} hebt die Sperre auf
 */
export default function sperreSeite(darf) {
  let beruehrungErlaubt = false;

  const beiBeruehrung = (ereignis) => {
    if (ereignis.type === 'touchstart') beruehrungErlaubt = ereignis.touches.length === 1 && darf(ereignis);
    if (!beruehrungErlaubt) halte(ereignis);
  };
  const beiZeiger = (ereignis) => {
    if (!darf(ereignis)) halte(ereignis);
  };
  const beiTaste = (ereignis) => {
    if (!IMMER_ERLAUBT.has(ereignis.key) && !darf(ereignis)) halte(ereignis);
  };

  // Nicht passiv: Sonst ließe sich eine Berührung nicht anhalten, und die Seite scrollte mit
  const optionen = { capture: true, passive: false };
  BERUEHRUNG.forEach((art) => window.addEventListener(art, beiBeruehrung, optionen));
  ZEIGER.forEach((art) => window.addEventListener(art, beiZeiger, optionen));
  window.addEventListener('keydown', beiTaste, optionen);
  window.addEventListener('wheel', halte, optionen);

  return () => {
    BERUEHRUNG.forEach((art) => window.removeEventListener(art, beiBeruehrung, optionen));
    ZEIGER.forEach((art) => window.removeEventListener(art, beiZeiger, optionen));
    window.removeEventListener('keydown', beiTaste, optionen);
    window.removeEventListener('wheel', halte, optionen);
  };
}
