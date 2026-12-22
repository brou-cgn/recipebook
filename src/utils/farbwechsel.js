import { flushSync } from 'react-dom';
import './farbwechsel.css';
import { bewegungReduziert } from '../components/bottomNavMorph';

/**
 * Wechsel zwischen hellem und dunklem Farbschema per View Transitions API (Progressive Enhancement): Das neue
 * Schema wächst als Kreis von der Mitte des Schalters über die Seite. Den Kreis zeichnet farbwechsel.css, hier
 * entstehen Mittelpunkt und Radius. Ohne API und bei „Bewegung reduzieren“ wechselt das Schema direkt.
 */

const ATTRIBUT = 'data-farbwechsel';
const DUNKEL = '(prefers-color-scheme: dark)';
const FOKUSSIERBAR = 'a[href], button, input, select, textarea, [tabindex]';

let aktuell = null;
let wartend = 0;

const wirdDunkel = (modus) => modus === 'dark'
  || (modus === 'auto' && typeof window.matchMedia === 'function' && window.matchMedia(DUNKEL).matches);

const istDunkel = () => document.documentElement.getAttribute('data-theme') === 'dark';

/** Mitte des Schalters und Abstand zur entferntesten Ecke des Fensters. */
export function kreisFuer(schalter) {
  const rect = schalter.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  return { x, y, radius: Math.ceil(radius) };
}

/** Gibt einen Klick, der auf dem Übergang statt auf der Seite landete, an das Element darunter weiter. */
function klickNachreichen(event) {
  if (event.target !== document.documentElement) return;
  const ziel = document.elementFromPoint(event.clientX, event.clientY);
  if (!ziel || ziel === document.documentElement) return;
  ziel.closest(FOKUSSIERBAR)?.focus({ preventScroll: true });
  ziel.click();
}

// Ohne Kreis: alles in einem Bild, auch Flächen, die ihre Farbe sonst überblenden (farbwechsel.css)
function wechsleDirekt(wechsle) {
  const wurzel = document.documentElement;
  wurzel.setAttribute(ATTRIBUT, '');
  flushSync(wechsle);
  wurzel.getBoundingClientRect(); // rechnet die neuen Farben aus, solange das Überblenden aus ist
  wurzel.removeAttribute(ATTRIBUT);
}

/**
 * @param {'light'|'dark'|'auto'} modus - gewählter Modus; ändert er das sichtbare Schema nicht (etwa von „Dunkel“ zu
 *   „Automatisch“ bei dunklem System), gibt es keinen Kreis
 * @param {HTMLElement|null} schalter
 * @param {Function} wechsle - setzt State und data-theme
 */
export function wechsleFarbschema(modus, schalter, wechsle) {
  const wurzel = document.documentElement;
  // Steht ein Wechsel noch aus, ist data-theme veraltet: dann immer hinten anstellen, damit der letzte Tipp gilt.
  const sichtbar = wartend > 0 || wirdDunkel(modus) !== istDunkel();
  if (!sichtbar) {
    wechsle();
    return;
  }
  if (!schalter || typeof document.startViewTransition !== 'function' || bewegungReduziert()) {
    wechsleDirekt(wechsle);
    return;
  }

  const { x, y, radius } = kreisFuer(schalter);
  wurzel.style.setProperty('--farbwechsel-x', `${x}px`);
  wurzel.style.setProperty('--farbwechsel-y', `${y}px`);
  wurzel.style.setProperty('--farbwechsel-radius', `${radius}px`);
  wurzel.setAttribute(ATTRIBUT, '');

  wartend += 1;
  const uebergang = document.startViewTransition(() => {
    wartend -= 1;
    flushSync(wechsle);
  });
  aktuell = uebergang;
  // Solange der Kreis wächst, ist die Seite nur ein Bild und nimmt keine Klicks an (pointer-events hilft nicht, weil
  // die ganze Seite erfasst ist). Ein Tipp beendet deshalb den Kreis und wirkt trotzdem.
  const beiTipp = (event) => {
    if (event.target !== wurzel) return;
    uebergang.skipTransition();
    document.addEventListener('click', klickNachreichen, { capture: true, once: true });
  };
  document.addEventListener('pointerdown', beiTipp, true);
  const aufraeumen = () => {
    document.removeEventListener('pointerdown', beiTipp, true);
    if (aktuell !== uebergang) return; // ein neuerer Wechsel läuft schon
    aktuell = null;
    wurzel.removeAttribute(ATTRIBUT);
    ['x', 'y', 'radius'].forEach((name) => wurzel.style.removeProperty(`--farbwechsel-${name}`));
  };
  // ready lehnt ab, wenn der Übergang übersprungen wird – kein Fehlerfall.
  uebergang.ready.catch(() => {});
  uebergang.finished.then(aufraeumen, aufraeumen);
}
