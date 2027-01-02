const BERUEHRUNG = ['touchstart', 'touchmove', 'touchend', 'touchcancel'];
const ZEIGER = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu', 'dragstart'];
// Tab und Escape gehören dem Dialog der Einführung (hooks/useDialog.js)
const IMMER_ERLAUBT = new Set(['Tab', 'Escape']);

/** Antwort von `darf`: Die Seite bekommt das Ereignis nicht, der Browser macht trotzdem weiter (aus der Berührung wird ein Klick) */
export const STUMM = 'stumm';
/** Antwort von `darf` auf den Anfang einer Berührung: Sie kommt an, zählt aber nur gehalten (ein Schritt mit langem Drücken) */
export const NUR_GEHALTEN = 'gehalten';
// So lange. Etwas mehr als die halbe Sekunde, nach der die App langes Drücken erkennt (RecipeList.js, utils/useLongPress.js): Was hier
// als gehalten gilt, gilt es auch dort
const HALTEN_MS = 600;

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
 * trotzdem in einem Klick. Den kann `darf` dann zählen und anhalten (ein Tipp, der nur zählt, SeitenEinfuehrung.js). Bewegt sich
 * der Finger dabei, scrollt nichts: Die Scroll-Sperre der Dialoge (hooks/useModalScrollLock.js) sieht eine stumme Berührung nicht,
 * und unter einem Timer im Kochmodus rollte sonst die Schrittkarte weg, an der er steht.
 *
 * Mit der Antwort NUR_GEHALTEN auf den Anfang einer Berührung bekommt die Seite sie, aber nicht als Tipp: Endet sie zu früh, sieht die
 * Seite statt des Endes einen Abbruch (`touchcancel`) und lässt den Knopf los, ohne etwas zu tun. Bewegt sich der Finger dabei, scrollt
 * nichts, der Browser bräche das Halten sonst ab.
 *
 * @param {function(Event): (boolean|'stumm'|'gehalten')} darf - ob die Seite dieses Ereignis bekommen soll
 * @returns {function(): void} hebt die Sperre auf
 */
export default function sperreSeite(darf) {
  let beruehrung = false;
  let beginn = 0;

  const entscheide = (ereignis, antwort) => {
    if (antwort !== true) halte(ereignis, antwort);
  };
  const beiBeruehrung = (ereignis) => {
    if (ereignis.type === 'touchstart') {
      beruehrung = ereignis.touches.length === 1 && darf(ereignis);
      beginn = performance.now();
    }
    if (beruehrung !== NUR_GEHALTEN) {
      entscheide(ereignis, beruehrung === STUMM && ereignis.type === 'touchmove' ? false : beruehrung);
      return;
    }
    const zuKurz = ereignis.type === 'touchend' && performance.now() - beginn < HALTEN_MS;
    if (zuKurz || ereignis.type === 'touchmove') halte(ereignis);
    if (zuKurz) ereignis.target.dispatchEvent(new Event('touchcancel', { bubbles: true }));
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
