const BERUEHRUNG = ['touchstart', 'touchmove', 'touchend', 'touchcancel'];
const ZEIGER = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu', 'dragstart'];
// Tab und Escape gehören dem Dialog der Einführung (hooks/useDialog.js)
const IMMER_ERLAUBT = new Set(['Tab', 'Escape']);

/** Antwort von `darf`: Die Seite bekommt das Ereignis nicht, der Browser macht trotzdem weiter (aus der Berührung wird ein Klick) */
export const STUMM = 'stumm';

/** Hält ein Ereignis an, bevor die Seite es sieht; `antwort` STUMM lässt dem Browser, was er daraus macht */
function halte(ereignis, antwort) {
  if (antwort !== STUMM && ereignis.cancelable) ereignis.preventDefault();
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
 * Mit der Antwort STUMM sieht die Seite das Ereignis nicht, aber der Browser behält es: Eine Berührung, die so beginnt, endet
 * trotzdem in einem Klick. Den kann `darf` dann zählen und anhalten (ein Tipp, der nur zählt, SeitenEinfuehrung.js).
 *
 * @param {function(Event): (boolean|'stumm')} darf - ob die Seite dieses Ereignis bekommen soll
 * @returns {function(): void} hebt die Sperre auf
 */
export default function sperreSeite(darf) {
  let beruehrung = false;

  const entscheide = (ereignis, antwort) => {
    if (antwort !== true) halte(ereignis, antwort);
  };
  const beiBeruehrung = (ereignis) => {
    if (ereignis.type === 'touchstart') beruehrung = ereignis.touches.length === 1 && darf(ereignis);
    entscheide(ereignis, beruehrung);
  };
  const beiZeiger = (ereignis) => entscheide(ereignis, darf(ereignis));
  const beiTaste = (ereignis) => {
    if (!IMMER_ERLAUBT.has(ereignis.key)) entscheide(ereignis, darf(ereignis));
  };
  const beiRad = (ereignis) => halte(ereignis);

  // Nicht passiv: Sonst ließe sich eine Berührung nicht anhalten, und die Seite scrollte mit
  const optionen = { capture: true, passive: false };
  BERUEHRUNG.forEach((art) => window.addEventListener(art, beiBeruehrung, optionen));
  ZEIGER.forEach((art) => window.addEventListener(art, beiZeiger, optionen));
  window.addEventListener('keydown', beiTaste, optionen);
  window.addEventListener('wheel', beiRad, optionen);

  return () => {
    BERUEHRUNG.forEach((art) => window.removeEventListener(art, beiBeruehrung, optionen));
    ZEIGER.forEach((art) => window.removeEventListener(art, beiZeiger, optionen));
    window.removeEventListener('keydown', beiTaste, optionen);
    window.removeEventListener('wheel', beiRad, optionen);
  };
}
