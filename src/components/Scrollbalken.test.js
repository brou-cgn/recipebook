import React from 'react';
import fs from 'fs';
import path from 'path';
import { act, fireEvent } from '@testing-library/react';
import { renderWithProviders } from '../test-utils';
import Scrollbalken, {
  leistenKanten,
  OHNE_NATIV,
  AUSBLENDEN_NACH_MS,
  HALTEN_MS,
} from './Scrollbalken';
import { SPUR_RAND } from '../utils/scrollbalkenGeometrie';

// jsdom rechnet kein Layout: Viewport, Inhaltshöhe und Lage der Leisten vorgeben
const VIEWPORT = 800;
const INHALT = 3200;

let originalMatchMedia;
let originalCSS;
let originalScrollTo;
let originalElementFromPoint;
let scrollY;

function setzeTouchGeraet(touch) {
  window.matchMedia = jest.fn().mockImplementation((query) => ({
    matches: touch && query.includes('pointer: coarse'),
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  }));
}

function leiste(position, art, rect) {
  const el = document.createElement(art === 'oben' ? 'header' : 'nav');
  el.setAttribute('data-scrollbalken-leiste', art);
  el.style.position = position;
  el.getBoundingClientRect = () => ({ top: rect.top, bottom: rect.bottom, left: 0, right: 390, width: 390, height: rect.bottom - rect.top });
  document.body.appendChild(el);
  return el;
}

function daumen() {
  return document.querySelector('.scrollbalken__daumen');
}

function balken() {
  return document.querySelector('.scrollbalken');
}

function scrolle(neu) {
  scrollY = neu;
  fireEvent.scroll(window);
  act(() => { jest.advanceTimersByTime(20); });
}

// Finger auf dem Inhalt und gezogen, wie beim normalen Scrollen
function fingerScrollt(neu) {
  fireEvent.touchStart(window, { touches: [{ clientX: 200, clientY: 500 }] });
  fireEvent.touchMove(window, { touches: [{ clientX: 200, clientY: 440 }] });
  scrolle(neu);
}

beforeEach(() => {
  jest.useFakeTimers();
  originalMatchMedia = window.matchMedia;
  originalCSS = global.CSS;
  originalScrollTo = window.scrollTo;
  originalElementFromPoint = document.elementFromPoint;
  setzeTouchGeraet(true);
  global.CSS = { supports: (prop, wert) => prop === 'scrollbar-width' && wert === 'none' };
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: VIEWPORT });
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, get: () => INHALT });
  scrollY = 0;
  Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollY });
  window.scrollTo = jest.fn((x, y) => { scrollY = y; });
});

afterEach(() => {
  jest.useRealTimers();
  window.matchMedia = originalMatchMedia;
  global.CSS = originalCSS;
  window.scrollTo = originalScrollTo;
  document.elementFromPoint = originalElementFromPoint;
  document.body.innerHTML = '';
  document.documentElement.removeAttribute(OHNE_NATIV);
});

describe('Scrollbalken (Scrollbalken der Seite wie in der Fotos-App, Rückmeldung 16.12.2026)', () => {
  test('am Desktop (Maus) bleibt der Browserbalken: nichts gerendert, nativer Balken an', () => {
    setzeTouchGeraet(false);
    renderWithProviders(<Scrollbalken />);
    expect(balken()).toBeNull();
    expect(document.documentElement.hasAttribute(OHNE_NATIV)).toBe(false);
  });

  test('ohne scrollbar-width (älteres iOS) bleibt der native Balken', () => {
    global.CSS = { supports: () => false };
    renderWithProviders(<Scrollbalken />);
    expect(balken()).toBeNull();
    expect(document.documentElement.hasAttribute(OHNE_NATIV)).toBe(false);
  });

  test('auf dem Handy schaltet er den nativen Balken ab, solange er läuft', () => {
    const { unmount } = renderWithProviders(<Scrollbalken />);
    expect(document.documentElement.hasAttribute(OHNE_NATIV)).toBe(true);
    expect(balken()).toHaveAttribute('aria-hidden', 'true');
    unmount();
    expect(document.documentElement.hasAttribute(OHNE_NATIV)).toBe(false);
  });

  test('die Spur läuft von der Kopfzeile bis zur Bottom-Bar, nicht darüber', () => {
    leiste('sticky', 'oben', { top: 0, bottom: 70 });
    leiste('fixed', 'unten', { top: 700, bottom: 800 });
    renderWithProviders(<Scrollbalken />);
    // ganz oben: Daumen an der Unterkante der Kopfzeile
    expect(daumen().style.transform).toBe(`translateY(${70 + SPUR_RAND}px)`);
    // ganz unten: Daumen endet über der Bottom-Bar
    fingerScrollt(INHALT - VIEWPORT);
    const oben = parseFloat(daumen().style.transform.match(/translateY\(([-\d.]+)px\)/)[1]);
    const hoehe = parseFloat(daumen().style.height);
    expect(oben + hoehe).toBe(700 - SPUR_RAND);
  });

  test('erscheint beim Scrollen mit dem Finger und blendet danach aus', () => {
    renderWithProviders(<Scrollbalken />);
    expect(balken()).not.toHaveClass('scrollbalken--sichtbar');
    fingerScrollt(400);
    expect(balken()).toHaveClass('scrollbalken--sichtbar');
    act(() => { jest.advanceTimersByTime(AUSBLENDEN_NACH_MS); });
    expect(balken()).not.toHaveClass('scrollbalken--sichtbar');
  });

  test('bleibt beim Nachlauf nach dem Loslassen sichtbar und blendet erst danach aus', () => {
    renderWithProviders(<Scrollbalken />);
    fingerScrollt(400);
    fireEvent.touchEnd(window, { touches: [] });
    // Schwung: Scroll-Ereignisse laufen nach dem Loslassen weiter, länger als die Ausblendzeit
    for (let i = 1; i <= 10; i += 1) {
      act(() => { jest.advanceTimersByTime(80); });
      scrolle(400 + i * 30);
    }
    expect(balken()).toHaveClass('scrollbalken--sichtbar');
    act(() => { jest.advanceTimersByTime(AUSBLENDEN_NACH_MS); });
    expect(balken()).not.toHaveClass('scrollbalken--sichtbar');
    // Schwung vorbei: ein späteres Scrollen der App zeigt ihn nicht wieder
    scrolle(0);
    expect(balken()).not.toHaveClass('scrollbalken--sichtbar');
  });

  test('scrollt die App selbst (Seitenwechsel, Tipp auf einen Reiter), bleibt er unsichtbar', () => {
    renderWithProviders(<Scrollbalken />);
    scrolle(900);
    expect(balken()).not.toHaveClass('scrollbalken--sichtbar');
    // Tipp ohne Bewegung, danach scrollt der Klick-Handler nach oben
    fireEvent.touchStart(window, { touches: [{ clientX: 200, clientY: 760 }] });
    fireEvent.touchEnd(window, { touches: [] });
    scrolle(0);
    expect(balken()).not.toHaveClass('scrollbalken--sichtbar');
  });

  test('nichts zu scrollen: kein Daumen', () => {
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, get: () => VIEWPORT });
    renderWithProviders(<Scrollbalken />);
    expect(daumen().hidden).toBe(true);
  });

  test('nach kurzem Halten lässt sich der Daumen ziehen und scrollt die Seite', () => {
    leiste('sticky', 'oben', { top: 0, bottom: 70 });
    renderWithProviders(<Scrollbalken />);
    fingerScrollt(0);
    fireEvent.touchStart(daumen(), { touches: [{ clientX: 385, clientY: 100 }] });
    act(() => { jest.advanceTimersByTime(HALTEN_MS); });
    expect(balken()).toHaveClass('scrollbalken--zieht');
    const bewegt = fireEvent.touchMove(daumen(), { touches: [{ clientX: 385, clientY: 5000 }] });
    // Das Ziehen gehört dem Balken: kein natives Scrollen dazu
    expect(bewegt).toBe(false);
    expect(window.scrollTo).toHaveBeenLastCalledWith(0, INHALT - VIEWPORT);
    fireEvent.touchEnd(daumen(), { touches: [] });
    expect(balken()).not.toHaveClass('scrollbalken--zieht');
    // Losgelassen: blendet wie sonst aus
    act(() => { jest.advanceTimersByTime(AUSBLENDEN_NACH_MS); });
    expect(balken()).not.toHaveClass('scrollbalken--sichtbar');
  });

  test('vor dem Greifen bewegt: normales Scrollen, kein Ziehen', () => {
    renderWithProviders(<Scrollbalken />);
    fingerScrollt(400);
    fireEvent.touchStart(daumen(), { touches: [{ clientX: 385, clientY: 300 }] });
    const bewegt = fireEvent.touchMove(daumen(), { touches: [{ clientX: 385, clientY: 250 }] });
    act(() => { jest.advanceTimersByTime(HALTEN_MS); });
    expect(bewegt).toBe(true);
    expect(balken()).not.toHaveClass('scrollbalken--zieht');
  });

  test('ein kurzer Tipp auf den sichtbaren Daumen geht an das Element darunter', () => {
    const knopf = document.createElement('button');
    const klick = jest.fn();
    knopf.addEventListener('click', klick);
    document.body.appendChild(knopf);
    document.elementFromPoint = jest.fn(() => knopf);
    renderWithProviders(<Scrollbalken />);
    fingerScrollt(400);
    fireEvent.touchStart(daumen(), { touches: [{ clientX: 380, clientY: 300 }] });
    fireEvent.touchEnd(daumen(), { touches: [] });
    expect(document.elementFromPoint).toHaveBeenCalledWith(380, 300);
    expect(klick).toHaveBeenCalledTimes(1);
  });
});

describe('Scrollbalken für einen eigenen Scrollbereich (Atelier-Ergebnisse)', () => {
  function Bereich({ kasten, scrollHeight = 2000, clientHeight = 600 }) {
    const ref = React.useRef(null);
    const [bereit, setBereit] = React.useState(false);
    React.useLayoutEffect(() => {
      const el = ref.current;
      Object.defineProperty(el, 'scrollHeight', { configurable: true, get: () => scrollHeight });
      Object.defineProperty(el, 'clientHeight', { configurable: true, get: () => clientHeight });
      el.getBoundingClientRect = () => ({ top: kasten.top, bottom: kasten.bottom, left: 0, right: 390, width: 390, height: kasten.bottom - kasten.top });
      setBereit(true);
    }, []);
    return (
      <div className="bereich" ref={ref}>
        {bereit && <Scrollbalken bereichRef={ref} />}
      </div>
    );
  }

  test('nativer Balken nur am Bereich aus, nicht an der Seite', () => {
    renderWithProviders(<Bereich kasten={{ top: 70, bottom: 800 }} />);
    expect(document.querySelector('.bereich')).toHaveAttribute(OHNE_NATIV);
    expect(document.documentElement.hasAttribute(OHNE_NATIV)).toBe(false);
  });

  test('Spur innerhalb des Bereichs und über der Pille; erscheint beim Scrollen des Bereichs', () => {
    leiste('fixed', 'unten', { top: 720, bottom: 784 });
    renderWithProviders(<Bereich kasten={{ top: 70, bottom: 800 }} />);
    expect(daumen().style.transform).toBe(`translateY(${70 + SPUR_RAND}px)`);
    const el = document.querySelector('.bereich');
    fireEvent.touchStart(window, { touches: [{ clientX: 200, clientY: 500 }] });
    fireEvent.touchMove(window, { touches: [{ clientX: 200, clientY: 440 }] });
    el.scrollTop = 1400;
    fireEvent.scroll(el);
    act(() => { jest.advanceTimersByTime(20); });
    expect(balken()).toHaveClass('scrollbalken--sichtbar');
    const oben = parseFloat(daumen().style.transform.match(/translateY\(([-\d.]+)px\)/)[1]);
    expect(oben + parseFloat(daumen().style.height)).toBe(720 - SPUR_RAND);
  });
});

describe('leistenKanten', () => {
  test('zählt nur fixierte oder klebende, sichtbare Leisten', () => {
    leiste('sticky', 'oben', { top: 0, bottom: 64 });
    leiste('relative', 'oben', { top: 0, bottom: 300 }); // scrollt mit (Desktop-Kopfzeile)
    leiste('fixed', 'unten', { top: 720, bottom: 800 });
    const unsichtbar = leiste('fixed', 'unten', { top: 600, bottom: 680 });
    unsichtbar.style.opacity = '0'; // Leiste während der Pille ausgeblendet
    expect(leistenKanten(800)).toEqual({ oben: 64, unten: 720 });
  });

  test('reservierte Leiste (Kurztitel der Rezeptansicht) zählt auch ausgeblendet: die Spur springt nicht', () => {
    leiste('sticky', 'oben', { top: 0, bottom: 64 });
    const kurztitel = leiste('fixed', 'oben', { top: 64, bottom: 140 });
    kurztitel.style.visibility = 'hidden';
    kurztitel.style.opacity = '0';
    expect(leistenKanten(800).oben).toBe(64);
    kurztitel.setAttribute('data-scrollbalken-reservieren', '');
    expect(leistenKanten(800).oben).toBe(140);
  });

  test('weggeschobene Kopfzeile (Kochmodus) und ausgeblendete Bottom-Bar begrenzen nichts', () => {
    leiste('sticky', 'oben', { top: -64, bottom: 0 });
    leiste('fixed', 'unten', { top: 800, bottom: 900 });
    expect(leistenKanten(800)).toEqual({ oben: 0, unten: 800 });
  });
});

describe('Leisten der App sind als Grenze markiert', () => {
  const quelle = (datei) => fs.readFileSync(path.join(__dirname, datei), 'utf8');

  test('Kopfzeile begrenzt oben', () => {
    expect(quelle('Header.js')).toMatch(/<header[^>]*data-scrollbalken-leiste="oben"/s);
  });

  test('Bottom-Bar und Pille begrenzen unten', () => {
    const nav = quelle('BottomNavigation.js');
    expect(nav).toMatch(/className=\{`bottom-navigation\$\{navStateClass\}`\}[^>]*data-scrollbalken-leiste="unten"/s);
    expect(nav).toMatch(/className=\{`bottom-navigation-pill\$\{pillStateClass\}`\}[^>]*data-scrollbalken-leiste="unten"/s);
  });
});
