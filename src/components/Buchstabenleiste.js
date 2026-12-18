import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import './Buchstabenleiste.css';
import { leistenKanten } from './Scrollbalken';
import { useTexte } from '../contexts/SpracheContext';
import kochbuchTexte from '../i18n/texte/kochbuch';
import {
  SONSTIGE,
  leistenZeichen,
  sichtbareZeichen,
  zeichenAnPosition,
  zielZeichen,
} from '../utils/buchstabenleiste';

/**
 * Buchstabenleiste am rechten Rand der alphabetisch sortierten Rezeptübersicht, wie in der Kontakte-App von iOS
 * (Rückmeldung 18.12.2026). Tippen auf einen Buchstaben oder mit dem Finger darüberfahren springt zum ersten
 * Rezept mit diesem Anfangsbuchstaben; gibt es keins, zum nächsten folgenden. Neben dem Finger zeigt eine Blase
 * den Buchstaben, den der Finger verdeckt.
 *
 * Wie ein Scrollbalken erscheint sie erst, wenn mit dem Finger gescrollt wird (samt Schwung), und blendet
 * AUSBLENDEN_NACH_MS nach dem letzten Scrollen wieder aus (Rückmeldung 18.12.2026); solange der Finger auf ihr
 * liegt, bleibt sie. Scrollt die App selbst (Zurück aus einem Rezept), erscheint sie nicht. Ausgeblendet nimmt sie
 * keine Berührung an: Wer am rechten Rand wischt, scrollt die Seite. Mit der Tastatur erscheint sie, sobald ein
 * Buchstabe den Fokus hat.
 *
 * Die Karte, zu der gesprungen wird, trägt `data-buchstabenanker="<Buchstabe>"` (RecipeList); gesucht wird nur
 * in `bereichRef`. Die Leiste steht zwischen Kopfzeile und Bottom-Bar (dieselben Kanten wie Scrollbalken.js) und
 * mittig darin. Solange die Übersicht mit Leiste zu sehen ist (auch ausgeblendet), trägt `<html>` das Attribut
 * `data-buchstabenleiste`: Der eigene Scrollbalken tritt dann zurück, beide erschienen sonst beim Scrollen
 * übereinander am rechten Rand (Scrollbalken.css).
 *
 * Nur auf Geräten ohne Maus: Am Desktop bleibt der Browserbalken, und dort gibt es kein Wischen über den Rand.
 */

const MEDIA = '(hover: none) and (pointer: coarse)';
// Höhe einer Zeile; reicht die Höhe nicht für alle, werden Buchstaben zu Punkten (sichtbareZeichen)
export const ZEILE_PX = 14;
// Abstand der Leiste zu Kopfzeile und Bottom-Bar
const RAND_PX = 8;
// Abstand der angesprungenen Karte unter der Kopfzeile
const KARTEN_ABSTAND_PX = 8;
// Größe der Blase neben dem Finger
const BLASE_PX = 56;
// Ausblenden nach dem letzten Scrollen: länger als beim Scrollbalken (600 ms), damit der Daumen die Leiste
// nach einem Wisch noch erreicht
export const AUSBLENDEN_NACH_MS = 1500;
// Ab dieser Fingerbewegung ist es Scrollen, kein Tipp (wie Scrollbalken.js)
const BEWEGUNG_PX = 10;
// Kommt nach dem Loslassen so lange kein Scroll-Ereignis, ist der Schwung vorbei (wie Scrollbalken.js)
const NACHLAUF_MS = 150;
export const ANKER_ATTRIBUT = 'data-buchstabenanker';
export const SICHTBAR_ATTRIBUT = 'data-buchstabenleiste';

function istTouchGeraet() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia(MEDIA).matches;
}

function messeKanten() {
  const { oben, unten } = leistenKanten(window.innerHeight);
  return { oben, unten };
}

// Scrollt die Seite so, dass die erste Karte des Ziels unter der Kopfzeile steht
function springeZu(bereich, ziel, kopf) {
  const karte = ziel && bereich ? bereich.querySelector(`[${ANKER_ATTRIBUT}="${ziel}"]`) : null;
  if (!karte) return;
  const y = karte.getBoundingClientRect().top + window.scrollY - kopf - KARTEN_ABSTAND_PX;
  window.scrollTo(0, Math.max(0, y));
}

function vibrieren() {
  // Nur Android; Safari kennt navigator.vibrate nicht
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try { navigator.vibrate(5); } catch { /* ohne Vibration weiter */ }
  }
}

export default function Buchstabenleiste({ anker, bereichRef }) {
  const t = useTexte(kochbuchTexte);
  const [aktiv, setAktiv] = useState(istTouchGeraet);
  const [kanten, setKanten] = useState(null);
  const [blase, setBlase] = useState(null);
  const [sichtbar, setSichtbar] = useState(false);
  const navRef = useRef(null);
  // Finger liegt auf der Leiste: dann steht sie still (kein Neumessen) und bleibt eingeblendet
  const fingerRef = useRef(false);
  const ausblendTimerRef = useRef(0);

  const planeAusblenden = useCallback(() => {
    window.clearTimeout(ausblendTimerRef.current);
    ausblendTimerRef.current = window.setTimeout(() => {
      if (!fingerRef.current) setSichtbar(false);
    }, AUSBLENDEN_NACH_MS);
  }, []);

  const zeichen = useMemo(() => leistenZeichen(anker), [anker]);
  const verfuegbar = kanten ? Math.max(0, kanten.unten - kanten.oben - 2 * RAND_PX) : 0;
  const zeilen = useMemo(
    () => sichtbareZeichen(zeichen, Math.floor(verfuegbar / ZEILE_PX)),
    [zeichen, verfuegbar],
  );
  const hoehe = zeilen.length * ZEILE_PX;
  const oben = kanten ? kanten.oben + RAND_PX + Math.max(0, (verfuegbar - hoehe) / 2) : 0;

  // Für die Touch-Handler, die nur einmal angemeldet werden
  const stand = useRef({});
  stand.current = { zeichen, zeilen: zeilen.length, anker, kanten, bereichRef };

  // iPad mit Trackpad oder Maus: dann keine Leiste
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mql = window.matchMedia(MEDIA);
    if (typeof mql.addEventListener !== 'function') return undefined;
    const aendern = () => setAktiv(istTouchGeraet());
    mql.addEventListener('change', aendern);
    return () => mql.removeEventListener('change', aendern);
  }, []);

  // Kanten von Kopfzeile und Bottom-Bar: vor dem ersten Zeichnen, danach bei Größenänderung und beim Scrollen
  // (die Bottom-Bar wechselt zwischen Leiste und Pille). Während der Finger auf der Leiste liegt, steht sie still.
  useLayoutEffect(() => {
    if (!aktiv) return undefined;
    let frame = 0;
    const messen = () => {
      if (fingerRef.current) return;
      const neu = messeKanten();
      setKanten((alt) => (alt && alt.oben === neu.oben && alt.unten === neu.unten ? alt : neu));
    };
    const planeMessen = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        messen();
      });
    };
    messen();
    window.addEventListener('resize', planeMessen);
    window.addEventListener('orientationchange', planeMessen);
    window.addEventListener('scroll', planeMessen, { passive: true });
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', planeMessen);
      window.removeEventListener('orientationchange', planeMessen);
      window.removeEventListener('scroll', planeMessen);
    };
  }, [aktiv]);

  // Einblenden beim Scrollen mit dem Finger, wie der Scrollbalken: Finger auf der Seite verfolgen; nach dem Loslassen
  // zählt der Schwung mit, bis NACHLAUF_MS lang kein Scroll-Ereignis mehr kommt.
  useEffect(() => {
    if (!aktiv) return undefined;
    let finger = null;
    let nachlauf = false;
    let nachlaufTimer = 0;

    const beimScrollen = () => {
      const vomFinger = (finger && finger.bewegt) || nachlauf || fingerRef.current;
      if (!vomFinger) return;
      setSichtbar(true);
      if (!fingerRef.current) planeAusblenden();
      if (nachlauf) {
        window.clearTimeout(nachlaufTimer);
        nachlaufTimer = window.setTimeout(() => { nachlauf = false; }, NACHLAUF_MS);
      }
    };
    const fingerStart = (e) => {
      const punkt = e.touches && e.touches[0];
      if (!punkt) return;
      finger = { x: punkt.clientX, y: punkt.clientY, bewegt: false };
      nachlauf = false;
    };
    const fingerBewegt = (e) => {
      const punkt = e.touches && e.touches[0];
      if (!finger || !punkt || finger.bewegt) return;
      if (Math.abs(punkt.clientY - finger.y) > BEWEGUNG_PX || Math.abs(punkt.clientX - finger.x) > BEWEGUNG_PX) {
        finger.bewegt = true;
      }
    };
    const fingerEnde = (e) => {
      if (e.touches && e.touches.length > 0) return;
      const warBewegt = finger && finger.bewegt;
      finger = null;
      if (!warBewegt) return;
      nachlauf = true;
      window.clearTimeout(nachlaufTimer);
      nachlaufTimer = window.setTimeout(() => { nachlauf = false; }, NACHLAUF_MS);
    };

    window.addEventListener('scroll', beimScrollen, { passive: true });
    window.addEventListener('touchstart', fingerStart, { passive: true, capture: true });
    window.addEventListener('touchmove', fingerBewegt, { passive: true, capture: true });
    window.addEventListener('touchend', fingerEnde, { passive: true, capture: true });
    window.addEventListener('touchcancel', fingerEnde, { passive: true, capture: true });
    return () => {
      window.clearTimeout(nachlaufTimer);
      window.clearTimeout(ausblendTimerRef.current);
      window.removeEventListener('scroll', beimScrollen);
      window.removeEventListener('touchstart', fingerStart, { capture: true });
      window.removeEventListener('touchmove', fingerBewegt, { capture: true });
      window.removeEventListener('touchend', fingerEnde, { capture: true });
      window.removeEventListener('touchcancel', fingerEnde, { capture: true });
    };
  }, [aktiv, planeAusblenden]);

  // Der eigene Scrollbalken tritt zurück, solange die Übersicht mit der Leiste zu sehen ist. Die Übersicht bleibt unter einem
  // geöffneten Rezept gemountet (nur display: none), deshalb zählt die Sichtbarkeit, nicht das Mounten.
  useEffect(() => {
    const nav = navRef.current;
    if (!aktiv || !nav) return undefined;
    const html = document.documentElement;
    const setzen = (sichtbar) => {
      if (sichtbar) html.setAttribute(SICHTBAR_ATTRIBUT, '');
      else html.removeAttribute(SICHTBAR_ATTRIBUT);
    };
    if (typeof IntersectionObserver !== 'function') {
      setzen(true);
      return () => setzen(false);
    }
    const beobachter = new IntersectionObserver((eintraege) => {
      setzen(eintraege[eintraege.length - 1].isIntersecting);
    });
    beobachter.observe(nav);
    return () => {
      beobachter.disconnect();
      setzen(false);
    };
  }, [aktiv]);

  // Finger auf der Leiste: Die Geste gehört ihr (touch-action: none im CSS, preventDefault hier), die Seite
  // scrollt nicht mit und das Gummiband bleibt still. Nicht passiv, sonst wirkte preventDefault nicht.
  useEffect(() => {
    const nav = navRef.current;
    if (!aktiv || !nav) return undefined;
    let letztes = null;

    const springen = (gewaehlt) => {
      const { zeichen: alle, anker: alleAnker, kanten: k, bereichRef: ref } = stand.current;
      springeZu(ref && ref.current, zielZeichen(alle, gewaehlt, alleAnker), k ? k.oben : 0);
    };

    const waehlen = (y) => {
      const rect = nav.getBoundingClientRect();
      const { zeichen: alle, zeilen: anzahlZeilen, kanten: k } = stand.current;
      const gewaehlt = zeichenAnPosition(alle, y, rect.top, rect.height, anzahlZeilen);
      if (!gewaehlt) return;
      const blasenOben = Math.min(
        Math.max(y - BLASE_PX / 2, k ? k.oben + RAND_PX : 0),
        (k ? k.unten - RAND_PX : window.innerHeight) - BLASE_PX,
      );
      setBlase({ zeichen: gewaehlt, oben: blasenOben });
      if (gewaehlt === letztes) return;
      letztes = gewaehlt;
      springen(gewaehlt);
      vibrieren();
    };

    const start = (e) => {
      const finger = e.touches[0];
      if (!finger) return;
      // Kein Klick hinterher (die Knöpfe sind für Tastatur und VoiceOver da) und kein Scrollen der Seite
      if (e.cancelable) e.preventDefault();
      fingerRef.current = true;
      window.clearTimeout(ausblendTimerRef.current);
      setSichtbar(true);
      letztes = null;
      waehlen(finger.clientY);
    };
    const bewegen = (e) => {
      const finger = e.touches[0];
      if (!finger || !fingerRef.current) return;
      if (e.cancelable) e.preventDefault();
      waehlen(finger.clientY);
    };
    const ende = (e) => {
      if (e.touches && e.touches.length > 0) return;
      if (e.cancelable) e.preventDefault();
      // Lief beim Antippen noch der Schwung eines Wischs, kann er die Seite nach dem Sprung weitergeschoben haben:
      // beim Loslassen noch einmal genau zum gewählten Buchstaben
      if (letztes) springen(letztes);
      fingerRef.current = false;
      letztes = null;
      setBlase(null);
      planeAusblenden();
    };

    nav.addEventListener('touchstart', start, { passive: false });
    nav.addEventListener('touchmove', bewegen, { passive: false });
    nav.addEventListener('touchend', ende, { passive: false });
    nav.addEventListener('touchcancel', ende, { passive: false });
    return () => {
      nav.removeEventListener('touchstart', start);
      nav.removeEventListener('touchmove', bewegen);
      nav.removeEventListener('touchend', ende);
      nav.removeEventListener('touchcancel', ende);
    };
  }, [aktiv, planeAusblenden]);

  if (!aktiv) return null;

  // Tastatur und VoiceOver: Die Buchstaben sind Knöpfe
  const klick = (gewaehlt) => {
    springeZu(bereichRef && bereichRef.current, zielZeichen(zeichen, gewaehlt, anker), kanten ? kanten.oben : 0);
  };

  return (
    <>
      <nav
        ref={navRef}
        className={`buchstabenleiste${sichtbar ? ' buchstabenleiste--sichtbar' : ''}`}
        aria-label={t('buchstabenleiste')}
        style={{ top: `${oben}px`, height: `${hoehe}px`, visibility: kanten ? undefined : 'hidden' }}
      >
        <ol className="buchstabenleiste__liste">
          {zeilen.map((zeile, index) => (zeile.punkt ? (
            <li key={`punkt-${index}`} className="buchstabenleiste__zeile" aria-hidden="true">
              <span className="buchstabenleiste__punkt" />
            </li>
          ) : (
            <li key={zeile.zeichen} className="buchstabenleiste__zeile">
              <button
                type="button"
                className="buchstabenleiste__zeichen"
                onClick={() => klick(zeile.zeichen)}
                aria-label={zeile.zeichen === SONSTIGE
                  ? t('zuSonstigen')
                  : t('zuBuchstabe', { buchstabe: zeile.zeichen })}
              >
                {zeile.zeichen}
              </button>
            </li>
          )))}
        </ol>
      </nav>
      {blase && (
        <div className="buchstabenleiste__blase" style={{ top: `${blase.oben}px` }} aria-hidden="true">
          {blase.zeichen}
        </div>
      )}
    </>
  );
}
