import { useEffect } from 'react';
import {
  feder,
  geschwindigkeit,
  gummibandVersatz,
  setzeGummibandVersatz,
  versatzFuerWeg,
  wegFuerVersatz,
  GUMMIBAND_EREIGNIS,
  SCHWUNG_MAX,
  SCHWUNG_MIN,
} from '../utils/gummiband';

/**
 * Gummiband am Anfang und Ende der Seite wie in iOS (Rückmeldung 17.12.2026): Wer über den Inhalt hinaus zieht,
 * zieht die Seite ein Stück weiter, immer schwerer; beim Loslassen federt sie zurück. Kommt ein Wisch mit Schwung
 * an der Kante an, schießt der Inhalt kurz darüber hinaus und federt zurück. Der Scrollbalken staucht sich dabei
 * (Scrollbalken.js liest den Versatz).
 *
 * Warum nicht das Federn von iOS selbst: Das ist seit 24.08.2026 mit `overscroll-behavior-y: none` (index.css)
 * abgeschaltet, weil WebKit dabei die fixierte Bottom-Bar falsch zeichnet (Symbole flackern oder verschwinden).
 * Hier bewegt sich deshalb nur der Inhalt (`.App`) über `position: relative; top`, nicht über `transform`: Ein
 * transform am Inhalt machte alles `position: fixed` darin (Bottom-Bar, FABs, Dialoge) relativ zum Inhalt.
 * Fixierte Leisten bleiben so von selbst stehen; die klebende Kopfzeile (`data-scrollbalken-leiste="oben"`,
 * angeheftet) wird beim Ziehen nach unten gegengehalten, wie die Titelleiste in iOS.
 *
 * Alle Touch-Handler sind passiv: Ein nicht-passiver Handler am Fenster ließe jedes Scrollen erst auf JavaScript
 * warten. Kein Gummiband, wo die Geste jemand anderem gehört: in eigenen Scrollbereichen (Sheets, Listen), bei
 * `touch-action` ohne senkrechtes Schwenken (Ziehgriffe), bei waagerechten Wischern, bei gesperrter Seite
 * (offener Dialog) und wenn ein Handler die Geste schon abgefangen hat (`preventDefault`). Nur auf Geräten ohne
 * Maus, nur wo die Seite scrollt und nicht bei „Bewegung reduzieren“.
 */

const MEDIA = '(hover: none) and (pointer: coarse)';
const WENIGER_BEWEGUNG = '(prefers-reduced-motion: reduce)';
// Ab dieser Fingerbewegung steht die Richtung fest (wie useSwipeToDelete)
const RICHTUNG_PX = 6;
// Kommt nach dem Loslassen so lange kein Scroll-Ereignis, ist der Schwung vorbei (wie Scrollbalken)
const NACHLAUF_MS = 150;
// Mehr in einem Schritt ist kein Schwung, sondern ein Sprung der App (scrollTo beim Seitenwechsel)
const SPRUNG_PX = 400;
// Toleranz an der Kante (Bruchteile von Pixeln auf Retina-Displays)
const KANTE_PX = 1;
// Was sich bewegt: der Inhalt der App; fixierte Kinder bleiben stehen
export const INHALT = '.App';
const LEISTEN_OBEN = '[data-scrollbalken-leiste="oben"]';

function passt(query) {
  return typeof window.matchMedia === 'function' && window.matchMedia(query).matches;
}

function jetzt() {
  return typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now();
}

// touch-action, die senkrechtes Schwenken nicht erlaubt (Ziehgriffe, Wisch-Decks): die Geste gehört dem Element
function ohneSenkrecht(touchAction) {
  if (!touchAction || touchAction === 'auto' || touchAction === 'manipulation') return false;
  return !/pan-y|pan-up|pan-down/.test(touchAction);
}

export default function Gummiband() {
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return undefined;
    const html = document.documentElement;

    let finger = null;
    let verlauf = [];
    let nachlauf = false;
    let nachlaufTimer = 0;
    let scrollProben = [];
    let federLauf = null;
    let frame = 0;
    // Während des Versatzes: der bewegte Inhalt, seine vorherigen Inline-Werte, gegengehaltene Leisten
    let inhalt = null;
    let inhaltVorher = null;
    let leisten = [];

    const scrollPos = () => (typeof window.scrollY === 'number' ? window.scrollY : html.scrollTop);
    const scrollMax = () => Math.max(0, (document.scrollingElement || html).scrollHeight - window.innerHeight);

    // Offener Dialog: useModalScrollLock setzt overflow: hidden am body
    const gesperrt = () => {
      const b = window.getComputedStyle(document.body);
      const h = window.getComputedStyle(html);
      return [b.overflow, b.overflowY, h.overflow, h.overflowY].includes('hidden');
    };

    const erlaubt = (ziel) => {
      if (!passt(MEDIA) || passt(WENIGER_BEWEGUNG)) return false;
      if (scrollMax() <= 1 || gesperrt()) return false;
      for (let node = ziel; node && node.nodeType === 1 && node !== document.body && node !== html; node = node.parentElement) {
        const stil = window.getComputedStyle(node);
        if (ohneSenkrecht(stil.touchAction)) return false;
        // Eigener Scrollbereich: dort scrollt der Bereich, nicht die Seite
        if ((stil.overflowY === 'auto' || stil.overflowY === 'scroll') && node.scrollHeight > node.clientHeight + 1) {
          return false;
        }
      }
      return true;
    };

    const melden = () => {
      window.dispatchEvent(new CustomEvent(GUMMIBAND_EREIGNIS, { detail: { versatz: gummibandVersatz() } }));
    };

    // Klebende Kopfzeilen, die gerade angeheftet sind: Sie bleiben stehen, wenn der Inhalt nach unten federt
    const leistenSammeln = () => {
      const liste = [];
      document.querySelectorAll(LEISTEN_OBEN).forEach((el) => {
        const stil = window.getComputedStyle(el);
        if (stil.position !== 'sticky') return;
        const oben = parseFloat(stil.top);
        if (!Number.isFinite(oben)) return;
        if (Math.abs(el.getBoundingClientRect().top - oben) > 1) return;
        liste.push({ el, oben, verschoben: 0, vorher: el.style.translate || '' });
      });
      return liste;
    };

    const zuruecksetzen = () => {
      if (inhalt && inhaltVorher) {
        inhalt.style.top = inhaltVorher.top;
        inhalt.style.position = inhaltVorher.position;
      }
      leisten.forEach((l) => { l.el.style.translate = l.vorher; });
      inhalt = null;
      inhaltVorher = null;
      leisten = [];
    };

    const anwenden = () => {
      const versatz = gummibandVersatz();
      if (versatz === 0) {
        zuruecksetzen();
        melden();
        return;
      }
      if (!inhalt) {
        const el = document.querySelector(INHALT);
        if (!el) return;
        inhalt = el;
        inhaltVorher = { position: el.style.position, top: el.style.top };
        leisten = leistenSammeln();
        const position = window.getComputedStyle(el).position;
        if (!position || position === 'static') el.style.position = 'relative';
      }
      inhalt.style.top = `${versatz}px`;
      leisten.forEach((l) => {
        let neu = 0;
        if (versatz > 0) {
          // Lage ohne unser Gegenhalten; die Leiste soll an ihrer Klebekante bleiben
          const lage = l.el.getBoundingClientRect().top - l.verschoben;
          neu = Math.min(0, l.oben - lage);
        }
        if (neu === l.verschoben) return;
        l.verschoben = neu;
        l.el.style.translate = neu ? `0 ${neu}px` : l.vorher;
      });
      melden();
    };

    const setzen = (wert, sofort = false) => {
      const neu = Math.abs(wert) < 0.25 ? 0 : wert;
      if (neu === gummibandVersatz()) return;
      setzeGummibandVersatz(neu);
      if (sofort) {
        anwenden();
        return;
      }
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        anwenden();
      });
    };

    const federStopp = () => {
      if (!federLauf) return;
      window.cancelAnimationFrame(federLauf.frame);
      federLauf = null;
    };

    // Zurück zur Kante: kritisch gedämpfte Feder; sie bleibt auf ihrer Seite der Kante
    const federStart = (x0, v0) => {
      federStopp();
      const seite = Math.sign(x0) || Math.sign(v0);
      if (!seite) {
        setzen(0, true);
        return;
      }
      const lauf = { x0, v0, start: jetzt(), frame: 0 };
      const schritt = () => {
        if (federLauf !== lauf) return;
        const t = Math.max(0, (jetzt() - lauf.start) / 1000);
        const { x, v } = feder(lauf.x0, lauf.v0, t);
        const fertig = t > 0 && Math.abs(x) < 0.5 && Math.abs(v) < 20;
        if (fertig || x * seite <= 0 || t > 2) {
          federLauf = null;
          setzen(0, true);
          return;
        }
        setzen(x, true);
        lauf.frame = window.requestAnimationFrame(schritt);
      };
      federLauf = lauf;
      lauf.frame = window.requestAnimationFrame(schritt);
    };

    const loslassen = () => {
      const versatz = gummibandVersatz();
      if (versatz === 0) return;
      verlauf.push({ t: jetzt(), wert: versatz });
      const tempo = geschwindigkeit(verlauf);
      verlauf = [];
      federStart(versatz, Math.max(-SCHWUNG_MAX, Math.min(SCHWUNG_MAX, tempo)));
    };

    const nachlaufVerlaengern = () => {
      window.clearTimeout(nachlaufTimer);
      nachlaufTimer = window.setTimeout(() => { nachlauf = false; }, NACHLAUF_MS);
    };

    const beginnen = (e) => {
      nachlauf = false;
      window.clearTimeout(nachlaufTimer);
      if (!e.touches || e.touches.length !== 1) {
        // Zweiter Finger (Zoomen): loslassen
        if (finger) {
          finger = null;
          loslassen();
        }
        return;
      }
      const t = e.touches[0];
      if (!erlaubt(e.target)) {
        finger = null;
        return;
      }
      const versatz = gummibandVersatz();
      federStopp();
      finger = { x: t.clientX, y: t.clientY, letztesY: t.clientY, richtung: null, anker: null, rand: 0 };
      if (versatz !== 0) {
        // Laufende Feder gegriffen: an der Stelle weiterziehen, wo sie gerade ist
        finger.richtung = 'v';
        finger.rand = Math.sign(versatz);
        finger.anker = t.clientY - wegFuerVersatz(versatz, window.innerHeight);
      }
      verlauf = [{ t: jetzt(), wert: versatz }];
    };

    const bewegen = (e) => {
      if (!finger) return;
      if (e.defaultPrevented || !e.touches || e.touches.length !== 1) {
        finger = null;
        loslassen();
        return;
      }
      const t = e.touches[0];
      const y = t.clientY;
      if (!finger.richtung) {
        const dx = t.clientX - finger.x;
        const dy = y - finger.y;
        if (Math.abs(dx) < RICHTUNG_PX && Math.abs(dy) < RICHTUNG_PX) return;
        finger.richtung = Math.abs(dy) >= Math.abs(dx) ? 'v' : 'h';
        if (finger.richtung === 'h') {
          finger = null;
          return;
        }
      }
      const schritt = y - finger.letztesY;
      finger.letztesY = y;
      if (finger.anker === null) {
        // Erst an der Kante beginnt das Gummiband; bis dahin scrollt der Browser
        if (schritt === 0) return;
        const pos = scrollPos();
        if (schritt > 0 && pos <= KANTE_PX) finger.rand = 1;
        else if (schritt < 0 && pos >= scrollMax() - KANTE_PX) finger.rand = -1;
        else return;
        finger.anker = y - schritt;
      }
      const weg = y - finger.anker;
      if (weg * finger.rand <= 0) {
        // Zurück über die Kante: ab hier scrollt wieder der Browser
        finger.anker = null;
        finger.rand = 0;
        verlauf = [];
        setzen(0);
        return;
      }
      setzen(versatzFuerWeg(weg, window.innerHeight));
      verlauf.push({ t: jetzt(), wert: gummibandVersatz() });
      if (verlauf.length > 12) verlauf.shift();
    };

    const enden = (e) => {
      if (!finger) return;
      if (e.touches && e.touches.length > 0) return;
      const warSenkrecht = finger.richtung === 'v';
      finger = null;
      if (gummibandVersatz() !== 0) {
        loslassen();
        return;
      }
      if (warSenkrecht) {
        nachlauf = true;
        nachlaufVerlaengern();
      }
    };

    // Schwung nach dem Loslassen, der an der Kante ankommt: kurz darüber hinaus und zurück
    const beimScrollen = () => {
      const pos = scrollPos();
      const zeit = jetzt();
      scrollProben.push({ t: zeit, wert: pos });
      if (scrollProben.length > 6) scrollProben.shift();
      if (!nachlauf) return;
      nachlaufVerlaengern();
      if (finger || federLauf || gummibandVersatz() !== 0) return;
      const max = scrollMax();
      let rand = 0;
      if (pos <= KANTE_PX) rand = 1;
      else if (pos >= max - KANTE_PX) rand = -1;
      if (!rand || max <= 1) return;
      const vorher = scrollProben[scrollProben.length - 2];
      if (!vorher || zeit - vorher.t > 100) return;
      const schonDa = rand === 1 ? vorher.wert <= KANTE_PX : vorher.wert >= max - KANTE_PX;
      if (schonDa || Math.abs(pos - vorher.wert) > SPRUNG_PX) return;
      // Tempo vor der Kante: Den letzten Schritt hat die Kante abgeschnitten
      const tempo = geschwindigkeit(scrollProben.slice(0, -1)) || geschwindigkeit(scrollProben);
      if (rand * tempo >= 0 || Math.abs(tempo) < SCHWUNG_MIN) return;
      if (!passt(MEDIA) || passt(WENIGER_BEWEGUNG) || gesperrt()) return;
      nachlauf = false;
      federStart(0, Math.max(-SCHWUNG_MAX, Math.min(SCHWUNG_MAX, -tempo)));
    };

    window.addEventListener('touchstart', beginnen, { passive: true });
    window.addEventListener('touchmove', bewegen, { passive: true });
    window.addEventListener('touchend', enden, { passive: true });
    window.addEventListener('touchcancel', enden, { passive: true });
    window.addEventListener('scroll', beimScrollen, { passive: true });

    return () => {
      window.removeEventListener('touchstart', beginnen);
      window.removeEventListener('touchmove', bewegen);
      window.removeEventListener('touchend', enden);
      window.removeEventListener('touchcancel', enden);
      window.removeEventListener('scroll', beimScrollen);
      window.clearTimeout(nachlaufTimer);
      if (frame) window.cancelAnimationFrame(frame);
      federStopp();
      setzeGummibandVersatz(0);
      zuruecksetzen();
    };
  }, []);

  return null;
}
