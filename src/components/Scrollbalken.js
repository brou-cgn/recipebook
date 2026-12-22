import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './Scrollbalken.css';
import { daumenGeometrie, scrollTopFuerDaumen, SPUR_RAND } from '../utils/scrollbalkenGeometrie';
import { gummibandVersatz, GUMMIBAND_EREIGNIS } from '../utils/gummiband';

/**
 * Eigener Scrollbalken auf Touch-Geräten, wie in der Fotos-App (Rückmeldung 16.12.2026).
 *
 * Den nativen Balken zeichnet iOS über die volle Höhe des Scrollbereichs. Gescrollt wird meist das ganze
 * Dokument, der Balken lief also über die Kopfzeile und die Bottom-Bar. Dieser Balken läuft nur zwischen den
 * Leisten: Elemente mit `data-scrollbalken-leiste="oben"` (Kopfzeile) bzw. `"unten"` (Bottom-Bar, Pille)
 * begrenzen die Spur, solange sie fixiert oder klebend und zu sehen sind. Eine neue feste Leiste über dem
 * Seiteninhalt bekommt dasselbe Attribut. Mit `data-scrollbalken-reservieren` zählt eine Leiste auch, solange sie
 * ausgeblendet ist: Erscheint sie erst beim Scrollen (Kurztitel der Rezeptansicht), springt die Spur dann nicht.
 *
 * Ohne `bereichRef` gilt der Balken dem Dokument (einmal neben der App, index.js). Mit `bereichRef` einem
 * eigenen Scrollbereich, der wie eine Seite unter Kopfzeile und Bottom-Bar liegt (Atelier-Ergebnisse); die Spur
 * bleibt dann zusätzlich innerhalb dieses Bereichs. Liegt der Bereich in einem Overlay, hebt `className` den Balken
 * darüber (z-index).
 *
 * Verhalten wie der native Balken: erscheint nur beim Scrollen mit dem Finger (samt Nachlauf), nicht wenn die
 * App selbst scrollt (Seitenwechsel, Wiederherstellen); blendet kurz nach dem Scrollen aus; nach kurzem Halten
 * lässt er sich ziehen (wie der native seit iOS 13). Ein kurzer Tipp auf den sichtbaren Balken geht an das
 * Element darunter.
 *
 * Nur wo der native Balken sich abschalten lässt (`scrollbar-width`, auf iOS seit Safari 18.2) und nur auf
 * Geräten ohne Maus. Am Desktop bleibt der Browserbalken. Das Attribut `data-eigener-scrollbalken` (an `<html>`
 * bzw. am Bereich) schaltet den nativen erst ab, wenn dieser hier läuft.
 */

const MEDIA = '(hover: none) and (pointer: coarse)';
// Attribut statt Klasse: Am Bereich überschriebe React eine Klasse beim nächsten Rendern von className
export const OHNE_NATIV = 'data-eigener-scrollbalken';
const SICHTBAR = 'scrollbalken--sichtbar';
const ZIEHT = 'scrollbalken--zieht';

// Ausblenden nach dem letzten Scroll-Ereignis (iOS: rund eine halbe Sekunde)
export const AUSBLENDEN_NACH_MS = 600;
// So lange den sichtbaren Balken halten, bis er sich ziehen lässt
export const HALTEN_MS = 250;
// Ab dieser Fingerbewegung ist es kein Tipp mehr
const BEWEGUNG_PX = 10;
// Kommt nach dem Loslassen so lange kein Scroll-Ereignis, ist der Nachlauf vorbei
const NACHLAUF_MS = 150;

function kannAktivieren() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  if (typeof CSS === 'undefined' || typeof CSS.supports !== 'function') return false;
  return window.matchMedia(MEDIA).matches && CSS.supports('scrollbar-width', 'none');
}

/**
 * Unterkante der oberen und Oberkante der unteren Leisten im Viewport. Zählen nur fixierte oder klebende
 * Leisten, die zu sehen sind: Eine weggeschobene Kopfzeile (Kochmodus) oder ausgeblendete Bottom-Bar liegt
 * außerhalb des Bildschirms und begrenzt nichts.
 */
export function leistenKanten(viewportHeight, root = document) {
  let oben = 0;
  let unten = viewportHeight;
  root.querySelectorAll('[data-scrollbalken-leiste]').forEach((leiste) => {
    const stil = window.getComputedStyle(leiste);
    if (stil.position !== 'fixed' && stil.position !== 'sticky') return;
    if (stil.display === 'none') return;
    const reserviert = leiste.hasAttribute('data-scrollbalken-reservieren');
    if (!reserviert && (stil.visibility === 'hidden' || stil.opacity === '0')) return;
    const rect = leiste.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    if (leiste.getAttribute('data-scrollbalken-leiste') === 'oben') {
      oben = Math.max(oben, Math.min(rect.bottom, viewportHeight));
    } else {
      unten = Math.min(unten, Math.max(rect.top, 0));
    }
  });
  return { oben, unten };
}

export default function Scrollbalken({ bereichRef = null, className = '' }) {
  const [aktiv, setAktiv] = useState(kannAktivieren);
  const balkenRef = useRef(null);
  const daumenRef = useRef(null);

  // iPad mit Trackpad oder Maus: dann gilt der Browserbalken
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mql = window.matchMedia(MEDIA);
    if (typeof mql.addEventListener !== 'function') return undefined;
    const aendern = () => setAktiv(kannAktivieren());
    mql.addEventListener('change', aendern);
    return () => mql.removeEventListener('change', aendern);
  }, []);

  useEffect(() => {
    const balken = balkenRef.current;
    const daumen = daumenRef.current;
    const bereich = bereichRef ? bereichRef.current : null;
    if (!aktiv || !balken || !daumen || (bereichRef && !bereich)) return undefined;

    const html = document.documentElement;
    const ohneNativ = bereich || html;
    ohneNativ.setAttribute(OHNE_NATIV, '');

    // Was gescrollt wird: der Bereich oder das Dokument
    const quelle = bereich
      ? {
        ziel: bereich,
        scrollTop: () => bereich.scrollTop,
        scrollHeight: () => bereich.scrollHeight,
        sichtHoehe: () => bereich.clientHeight,
        kasten: () => bereich.getBoundingClientRect(),
        scrollen: (y) => { bereich.scrollTop = y; },
      }
      : {
        ziel: window,
        // Gummiband (Gummiband.js): über den Anfang gezogen zählt wie scrollTop < 0, über das Ende wie > Maximum –
        // so staucht sich der Daumen wie in iOS
        scrollTop: () => (typeof window.scrollY === 'number' ? window.scrollY : html.scrollTop) - gummibandVersatz(),
        // Der nach unten gezogene Inhalt verlängert die Seite um den Versatz: solange die Höhe von davor
        scrollHeight: () => {
          const hoehe = (document.scrollingElement || html).scrollHeight;
          if (gummibandVersatz() === 0 || ruheHoehe === null) ruheHoehe = hoehe;
          return ruheHoehe;
        },
        sichtHoehe: () => window.innerHeight,
        kasten: () => ({ top: 0, bottom: window.innerHeight }),
        scrollen: (y) => window.scrollTo(0, y),
      };

    let geometrie = null;
    let ruheHoehe = null;
    let frame = 0;
    let ausblendTimer = 0;
    let nachlaufTimer = 0;
    let halteTimer = 0;
    // Finger auf dem Bildschirm (und ob schon gezogen); danach Nachlauf (Schwung) bis zum Stillstand
    let finger = null;
    let nachlauf = false;
    // Tipp oder Halten auf dem Daumen; `ziehen` ist gesetzt, sobald er gegriffen ist
    let griff = null;
    let ziehen = null;

    const messen = () => {
      const viewportHeight = window.innerHeight;
      // Abstände von Statusleiste und Home-Indikator: Innenabstand aus env(safe-area-inset-*) im CSS
      const stil = window.getComputedStyle(balken);
      const sicherOben = parseFloat(stil.paddingTop) || 0;
      const sicherUnten = parseFloat(stil.paddingBottom) || 0;
      const kanten = leistenKanten(viewportHeight);
      const kasten = quelle.kasten();
      geometrie = daumenGeometrie({
        scrollTop: quelle.scrollTop(),
        scrollHeight: quelle.scrollHeight(),
        viewportHeight: quelle.sichtHoehe(),
        spurOben: Math.max(kasten.top, kanten.oben, sicherOben) + SPUR_RAND,
        spurUnten: Math.min(kasten.bottom, kanten.unten, viewportHeight - sicherUnten) - SPUR_RAND,
      });
      daumen.hidden = !geometrie;
      if (!geometrie) return;
      daumen.style.height = `${geometrie.hoehe}px`;
      daumen.style.transform = `translateY(${geometrie.oben}px)`;
    };

    const planeMessen = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        messen();
      });
    };

    const verbergen = () => {
      if (ziehen || griff) return;
      balken.classList.remove(SICHTBAR);
    };

    const zeigen = () => {
      balken.classList.add(SICHTBAR);
      window.clearTimeout(ausblendTimer);
      ausblendTimer = window.setTimeout(verbergen, AUSBLENDEN_NACH_MS);
    };

    const beimScrollen = () => {
      planeMessen();
      const vomFinger = (finger && finger.bewegt) || nachlauf || ziehen;
      if (!vomFinger) return;
      zeigen();
      if (nachlauf) {
        window.clearTimeout(nachlaufTimer);
        nachlaufTimer = window.setTimeout(() => { nachlauf = false; }, NACHLAUF_MS);
      }
    };

    // Gummiband: Der Inhalt steht über, der Daumen staucht sich; das ist Scrollen mit dem Finger oder Schwung
    const beimGummiband = () => {
      messen();
      zeigen();
    };

    // Finger auf der ganzen Seite verfolgen: nur damit gescrollt zeigt den Balken
    const fingerStart = (e) => {
      const t = e.touches[0];
      if (!t) return;
      finger = { x: t.clientX, y: t.clientY, bewegt: false };
      nachlauf = false;
    };
    const fingerBewegt = (e) => {
      const t = e.touches[0];
      if (!finger || !t || finger.bewegt) return;
      if (Math.abs(t.clientY - finger.y) > BEWEGUNG_PX || Math.abs(t.clientX - finger.x) > BEWEGUNG_PX) {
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

    // Daumen: Halten zum Greifen, dann ziehen; kurzer Tipp geht an das Element darunter
    const griffStart = (e) => {
      const t = e.touches[0];
      if (!t || !geometrie) return;
      griff = { x: t.clientX, y: t.clientY, bewegt: false };
      window.clearTimeout(ausblendTimer);
      window.clearTimeout(halteTimer);
      halteTimer = window.setTimeout(() => {
        if (!griff || griff.bewegt || !geometrie) return;
        ziehen = { y: griff.y, oben: geometrie.oben };
        balken.classList.add(ZIEHT);
      }, HALTEN_MS);
    };
    const griffBewegt = (e) => {
      const t = e.touches[0];
      if (!griff || !t) return;
      if (ziehen) {
        if (e.cancelable) e.preventDefault();
        if (!geometrie) return;
        quelle.scrollen(scrollTopFuerDaumen(geometrie, ziehen.oben + (t.clientY - ziehen.y)));
        return;
      }
      // Vor dem Greifen bewegt: normales Scrollen, der Browser hat übernommen
      if (Math.abs(t.clientY - griff.y) > BEWEGUNG_PX || Math.abs(t.clientX - griff.x) > BEWEGUNG_PX) {
        griff.bewegt = true;
        window.clearTimeout(halteTimer);
      }
    };
    const tippWeitergeben = (x, y) => {
      daumen.style.pointerEvents = 'none';
      const ziel = document.elementFromPoint(x, y);
      daumen.style.pointerEvents = '';
      if (!ziel || ziel === daumen) return;
      if (ziel.matches && ziel.matches('input, textarea, select, [contenteditable="true"]') && ziel.focus) {
        ziel.focus();
      }
      if (typeof ziel.click === 'function') ziel.click();
    };
    const griffEnde = (e) => {
      window.clearTimeout(halteTimer);
      const warGriff = griff;
      const warZiehen = ziehen;
      griff = null;
      ziehen = null;
      balken.classList.remove(ZIEHT);
      zeigen();
      if (!warGriff) return;
      if (warZiehen) {
        if (e.cancelable) e.preventDefault();
        return;
      }
      if (!warGriff.bewegt && e.type === 'touchend') {
        // Der Daumen liegt über dem Inhalt; ohne Weitergabe schluckte er den Tipp
        if (e.cancelable) e.preventDefault();
        tippWeitergeben(warGriff.x, warGriff.y);
      }
    };

    messen();
    quelle.ziel.addEventListener('scroll', beimScrollen, { passive: true });
    if (!bereich) window.addEventListener(GUMMIBAND_EREIGNIS, beimGummiband);
    window.addEventListener('resize', planeMessen);
    window.addEventListener('orientationchange', planeMessen);
    window.addEventListener('touchstart', fingerStart, { passive: true, capture: true });
    window.addEventListener('touchmove', fingerBewegt, { passive: true, capture: true });
    window.addEventListener('touchend', fingerEnde, { passive: true, capture: true });
    window.addEventListener('touchcancel', fingerEnde, { passive: true, capture: true });
    daumen.addEventListener('touchstart', griffStart, { passive: true });
    daumen.addEventListener('touchmove', griffBewegt, { passive: false });
    daumen.addEventListener('touchend', griffEnde, { passive: false });
    daumen.addEventListener('touchcancel', griffEnde, { passive: false });

    // Inhalt wächst oder schrumpft (Nachladen, Bilder): Länge des Daumens nachziehen, ohne ihn zu zeigen
    let resize = null;
    let mutation = null;
    if (typeof ResizeObserver === 'function') {
      resize = new ResizeObserver(planeMessen);
      if (bereich) {
        // Wie useScrollIndicator: den Bereich und seine Kinder; wechseln die Kinder (Auswahl → Listen), neu
        const beobachte = () => {
          resize.disconnect();
          resize.observe(bereich);
          Array.from(bereich.children).forEach((kind) => resize.observe(kind));
        };
        beobachte();
        if (typeof MutationObserver === 'function') {
          mutation = new MutationObserver(() => {
            beobachte();
            planeMessen();
          });
          mutation.observe(bereich, { childList: true });
        }
      } else if (document.body) {
        resize.observe(document.body);
      }
    }

    return () => {
      ohneNativ.removeAttribute(OHNE_NATIV);
      balken.classList.remove(SICHTBAR, ZIEHT);
      if (frame) window.cancelAnimationFrame(frame);
      window.clearTimeout(ausblendTimer);
      window.clearTimeout(nachlaufTimer);
      window.clearTimeout(halteTimer);
      quelle.ziel.removeEventListener('scroll', beimScrollen);
      window.removeEventListener(GUMMIBAND_EREIGNIS, beimGummiband);
      window.removeEventListener('resize', planeMessen);
      window.removeEventListener('orientationchange', planeMessen);
      window.removeEventListener('touchstart', fingerStart, { capture: true });
      window.removeEventListener('touchmove', fingerBewegt, { capture: true });
      window.removeEventListener('touchend', fingerEnde, { capture: true });
      window.removeEventListener('touchcancel', fingerEnde, { capture: true });
      daumen.removeEventListener('touchstart', griffStart);
      daumen.removeEventListener('touchmove', griffBewegt);
      daumen.removeEventListener('touchend', griffEnde);
      daumen.removeEventListener('touchcancel', griffEnde);
      if (resize) resize.disconnect();
      if (mutation) mutation.disconnect();
    };
  }, [aktiv, bereichRef]);

  if (!aktiv || typeof document === 'undefined') return null;
  // Am body statt an Ort und Stelle: ein Vorfahr mit transform (Einblend-Animation) machte `fixed` sonst relativ
  return createPortal(
    <div className={`scrollbalken${bereichRef ? '' : ' scrollbalken--seite'}${className ? ` ${className}` : ''}`} ref={balkenRef} aria-hidden="true">
      <div className="scrollbalken__daumen" ref={daumenRef} hidden />
    </div>,
    document.body,
  );
}
