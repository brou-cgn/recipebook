import { istWach } from '../hooks/useBildschirmWach';
import { ladeSeiteNeu } from './seiteNeuLaden';
import { markSwUpdateReload } from './swUpdateReloadFlag';

const PRUEFE_ALLE_MS = 2000;

// Felder, in die jemand etwas eingegeben hat. Nicht jedes steht in einem Formular, in den Einstellungen etwa keines.
const felder = new Set();
const merkeFeld = ({ target }) => {
  felder.forEach((feld) => !feld.isConnected && felder.delete(feld));
  felder.add(target);
};
const stehtNochDa = (feld) => feld.isConnected && Boolean(feld.value);

/**
 * Unterbräche ein Neuladen gerade jemanden: beim Kochen, in einem Fenster, in der Einführung einer Seite
 * (components/einfuehrung/SeitenEinfuehrung.js), vor einem „Rückgängig“ oder bei einer Eingabe?
 */
const stoert = () => istWach()
  || Boolean(document.querySelector('[aria-modal="true"], [data-einfuehrung-laeuft], .undo-snackbar'))
  || [...document.forms].some(({ elements }) => [...elements].some(stehtNochDa))
  || [...felder].some(stehtNochDa);

const sobaldNichtsOffenIst = (fn) => {
  if (!stoert()) {
    fn();
    return;
  }
  const uhr = setInterval(() => {
    if (stoert()) return;
    clearInterval(uhr);
    fn();
  }, PRUEFE_ALLE_MS);
};

/**
 * Eine neue Version der App gilt erst, wenn ihr Service Worker übernommen und die Seite neu geladen hat. Beides wartet, bis nichts mehr
 * offen ist: Die App sucht nach jedem Wechsel zurück zu ihr nach einer neuen Version und lud früher mitten in einer Eingabe neu
 * (Tech-Check P72).
 *
 * @returns {function(ServiceWorkerRegistration): void} für `onUpdate` (serviceWorkerRegistration.js): Eine neue Version ist geladen und wartet
 */
export default function beobachteNeueVersion() {
  document.addEventListener('input', merkeFeld, { capture: true, passive: true });

  // Beim ersten Besuch übernimmt der Service Worker eine Seite, die schon die neueste Version zeigt
  let hatVersion = Boolean(navigator.serviceWorker?.controller);
  let laedtNeu = false;
  navigator.serviceWorker?.addEventListener('controllerchange', () => {
    if (!hatVersion) {
      hatVersion = true;
      return;
    }
    if (laedtNeu) return;
    laedtNeu = true;
    // Auch hier warten: Übernommen hat vielleicht ein anderer Tab
    sobaldNichtsOffenIst(() => {
      markSwUpdateReload(); // ohne die Bewegung des Startbilds, es ist ja kein neuer Start
      ladeSeiteNeu();
    });
  });

  return (registration) => sobaldNichtsOffenIst(() => registration?.waiting?.postMessage({ type: 'SKIP_WAITING' }));
}
