import React from 'react';
import fs from 'fs';
import path from 'path';
import { act, fireEvent, render } from '@testing-library/react';
import Gummiband, { INHALT } from './Gummiband';
import Scrollbalken from './Scrollbalken';
import { gummibandVersatz } from '../utils/gummiband';

// jsdom rechnet kein Layout: Viewport, Seitenhöhe, Scrollstand und Lage der Kopfzeile vorgeben
const VIEWPORT = 800;
const SEITE = 3200;
const MAX = SEITE - VIEWPORT;

let originalMatchMedia;
let originalCSS;
let scrollY;
let reduziert;
let app;
let header;

function setzeGeraet({ touch = true } = {}) {
  window.matchMedia = jest.fn().mockImplementation((query) => ({
    matches: (touch && query.includes('pointer: coarse')) || (reduziert && query.includes('reduced-motion')),
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  }));
}

function versatzAmInhalt() {
  return parseFloat(app.style.top || '0');
}

function gegenhalten() {
  const m = (header.style.translate || '').match(/^0 (-?[\d.]+)px$/);
  return m ? parseFloat(m[1]) : 0;
}

function bild() {
  act(() => { jest.advanceTimersByTime(16); });
}

// Finger senkrecht von `von` nach `bis` (clientY), in Schritten, ohne loszulassen
function ziehen(von, bis, ziel = window, schritte = 6) {
  fireEvent.touchStart(ziel, { touches: [{ clientX: 200, clientY: von }] });
  for (let i = 1; i <= schritte; i += 1) {
    act(() => { jest.advanceTimersByTime(16); });
    fireEvent.touchMove(ziel, { touches: [{ clientX: 200, clientY: von + ((bis - von) * i) / schritte }] });
  }
  bild();
}

function loslassen(ziel = window) {
  fireEvent.touchEnd(ziel, { touches: [] });
}

function scrolle(neu) {
  scrollY = neu;
  fireEvent.scroll(window);
}

beforeEach(() => {
  jest.useFakeTimers();
  originalMatchMedia = window.matchMedia;
  originalCSS = global.CSS;
  reduziert = false;
  setzeGeraet();
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: VIEWPORT });
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, get: () => SEITE });
  scrollY = 0;
  Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollY });

  // Seite wie in der App: .App mit klebender Kopfzeile oben
  app = document.createElement('div');
  app.className = INHALT.slice(1);
  header = document.createElement('header');
  header.setAttribute('data-scrollbalken-leiste', 'oben');
  header.style.position = 'sticky';
  header.style.top = '0px';
  // Klebend: folgt dem Inhalt, bleibt aber mindestens an der Oberkante; dazu unser Gegenhalten
  header.getBoundingClientRect = () => {
    const top = Math.max(versatzAmInhalt() - scrollY, 0) + gegenhalten();
    return { top, bottom: top + 70, left: 0, right: 390, width: 390, height: 70 };
  };
  app.appendChild(header);
  document.body.appendChild(app);
});

afterEach(() => {
  jest.useRealTimers();
  window.matchMedia = originalMatchMedia;
  global.CSS = originalCSS;
  document.body.innerHTML = '';
  document.body.style.overflow = '';
});

describe('Gummiband (über den Anfang und das Ende hinaus ziehen, Rückmeldung 17.12.2026)', () => {
  test('ganz oben nach unten ziehen: Inhalt folgt mit Widerstand, Kopfzeile bleibt stehen', () => {
    render(<Gummiband />);
    ziehen(300, 420);
    const versatz = versatzAmInhalt();
    expect(app.style.position).toBe('relative');
    expect(versatz).toBeGreaterThan(30);
    expect(versatz).toBeLessThan(120);
    expect(gummibandVersatz()).toBeCloseTo(versatz, 6);
    // Kopfzeile wird um genau den Versatz gegengehalten und steht damit an der Oberkante
    expect(gegenhalten()).toBeCloseTo(-versatz, 6);
    expect(header.getBoundingClientRect().top).toBeCloseTo(0, 6);
  });

  test('beim Loslassen federt die Seite zurück und alles ist wie vorher', () => {
    render(<Gummiband />);
    ziehen(300, 420);
    expect(versatzAmInhalt()).toBeGreaterThan(0);
    loslassen();
    act(() => { jest.advanceTimersByTime(100); });
    const unterwegs = versatzAmInhalt();
    expect(unterwegs).toBeGreaterThan(0);
    act(() => { jest.advanceTimersByTime(1500); });
    expect(app.style.top).toBe('');
    expect(app.style.position).toBe('');
    expect(gegenhalten()).toBe(0);
    expect(gummibandVersatz()).toBe(0);
  });

  test('ganz unten nach oben schieben: Inhalt steht über das Ende hinaus, die Kopfzeile bleibt unberührt', () => {
    scrollY = MAX;
    render(<Gummiband />);
    ziehen(600, 450);
    expect(versatzAmInhalt()).toBeLessThan(-30);
    expect(gegenhalten()).toBe(0);
    loslassen();
    act(() => { jest.advanceTimersByTime(1600); });
    expect(app.style.top).toBe('');
  });

  test('zurück über die Kante: der Versatz geht auf null, ab da scrollt der Browser', () => {
    render(<Gummiband />);
    ziehen(300, 420);
    expect(versatzAmInhalt()).toBeGreaterThan(0);
    fireEvent.touchMove(window, { touches: [{ clientX: 200, clientY: 280 }] });
    bild();
    expect(app.style.top).toBe('');
  });

  test('mitten auf der Seite: kein Gummiband, nur Scrollen', () => {
    scrollY = 1000;
    render(<Gummiband />);
    ziehen(300, 420);
    expect(app.style.top).toBe('');
  });

  test('waagerecht wischen (Löschen, Karussell) löst nichts aus', () => {
    render(<Gummiband />);
    fireEvent.touchStart(window, { touches: [{ clientX: 100, clientY: 300 }] });
    fireEvent.touchMove(window, { touches: [{ clientX: 160, clientY: 310 }] });
    fireEvent.touchMove(window, { touches: [{ clientX: 220, clientY: 330 }] });
    bild();
    expect(app.style.top).toBe('');
  });

  test('bei offenem Dialog (gesperrte Seite) bleibt alles stehen', () => {
    document.body.style.overflow = 'hidden';
    render(<Gummiband />);
    ziehen(300, 420);
    expect(app.style.top).toBe('');
  });

  test('hat ein anderer Handler die Geste abgefangen, bleibt alles stehen', () => {
    const abfangen = (e) => e.preventDefault();
    document.addEventListener('touchmove', abfangen, { passive: false });
    const zeile = document.createElement('div');
    app.appendChild(zeile);
    render(<Gummiband />);
    ziehen(300, 420, zeile);
    document.removeEventListener('touchmove', abfangen);
    expect(app.style.top).toBe('');
  });

  test('in einem eigenen Scrollbereich (Sheet, Liste) scrollt der Bereich, nicht die Seite', () => {
    const bereich = document.createElement('div');
    bereich.style.overflowY = 'auto';
    Object.defineProperty(bereich, 'scrollHeight', { configurable: true, value: 900 });
    Object.defineProperty(bereich, 'clientHeight', { configurable: true, value: 300 });
    const zeile = document.createElement('div');
    bereich.appendChild(zeile);
    app.appendChild(bereich);
    render(<Gummiband />);
    ziehen(300, 420, zeile);
    expect(app.style.top).toBe('');
  });

  test('auf Ziehgriffen (touch-action: none) gehört die Geste dem Griff', () => {
    const griff = document.createElement('div');
    app.appendChild(griff);
    // jsdom kennt touch-action nicht: berechneten Stil für den Griff vorgeben
    const original = window.getComputedStyle;
    const spion = jest.spyOn(window, 'getComputedStyle').mockImplementation((el, ...rest) => {
      const stil = original.call(window, el, ...rest);
      if (el !== griff) return stil;
      return new Proxy(stil, {
        get: (ziel, name) => {
          if (name === 'touchAction') return 'none';
          const wert = ziel[name];
          return typeof wert === 'function' ? wert.bind(ziel) : wert;
        },
      });
    });
    render(<Gummiband />);
    ziehen(300, 420, griff);
    spion.mockRestore();
    expect(app.style.top).toBe('');
  });

  test('bei „Bewegung reduzieren“ und am Desktop gibt es kein Gummiband', () => {
    reduziert = true;
    setzeGeraet();
    const { unmount } = render(<Gummiband />);
    ziehen(300, 420);
    loslassen();
    expect(app.style.top).toBe('');
    unmount();

    reduziert = false;
    setzeGeraet({ touch: false });
    render(<Gummiband />);
    ziehen(300, 420);
    expect(app.style.top).toBe('');
  });

  test('Schwung nach dem Loslassen, der oben ankommt, schießt kurz über die Kante und federt zurück', () => {
    scrollY = 900;
    render(<Gummiband />);
    // Wisch nach unten mitten auf der Seite, dann Nachlauf bis an den Anfang
    ziehen(200, 500);
    loslassen();
    [700, 480, 260, 40, 0].forEach((pos) => {
      act(() => { jest.advanceTimersByTime(16); });
      scrolle(pos);
    });
    act(() => { jest.advanceTimersByTime(80); });
    expect(versatzAmInhalt()).toBeGreaterThan(5);
    act(() => { jest.advanceTimersByTime(1600); });
    expect(app.style.top).toBe('');
  });

  test('springt die App selbst an den Anfang (Seitenwechsel), federt nichts', () => {
    scrollY = 1500;
    render(<Gummiband />);
    scrolle(1500);
    act(() => { jest.advanceTimersByTime(16); });
    scrolle(0);
    act(() => { jest.advanceTimersByTime(200); });
    expect(app.style.top).toBe('');
    // auch nicht kurz nach einem Wisch, wenn der Sprung zu groß für Schwung ist
    scrollY = 1500;
    ziehen(200, 500);
    loslassen();
    act(() => { jest.advanceTimersByTime(16); });
    scrolle(1400);
    act(() => { jest.advanceTimersByTime(16); });
    scrolle(0);
    act(() => { jest.advanceTimersByTime(200); });
    expect(app.style.top).toBe('');
  });

  test('eine zurückfedernde Seite lässt sich wieder greifen und weiterziehen', () => {
    render(<Gummiband />);
    ziehen(300, 460);
    loslassen();
    act(() => { jest.advanceTimersByTime(48); });
    const gegriffen = versatzAmInhalt();
    expect(gegriffen).toBeGreaterThan(0);
    // Finger wieder drauf: die Feder hält an
    fireEvent.touchStart(window, { touches: [{ clientX: 200, clientY: 400 }] });
    act(() => { jest.advanceTimersByTime(200); });
    expect(versatzAmInhalt()).toBeCloseTo(gegriffen, 6);
    // weiter nach unten: mehr Versatz, ohne Sprung
    fireEvent.touchMove(window, { touches: [{ clientX: 200, clientY: 410 }] });
    bild();
    expect(versatzAmInhalt()).toBeGreaterThan(gegriffen);
    expect(versatzAmInhalt()).toBeLessThan(gegriffen + 10);
    loslassen();
    act(() => { jest.advanceTimersByTime(1600); });
    expect(app.style.top).toBe('');
  });

  test('der Scrollbalken staucht sich beim Ziehen über den Anfang', () => {
    global.CSS = { supports: (prop, wert) => prop === 'scrollbar-width' && wert === 'none' };
    render(<><Scrollbalken /><Gummiband /></>);
    const daumen = document.querySelector('.scrollbalken__daumen');
    const normal = parseFloat(daumen.style.height);
    expect(normal).toBeGreaterThan(36);
    ziehen(300, 460);
    expect(document.querySelector('.scrollbalken')).toHaveClass('scrollbalken--sichtbar');
    const gestaucht = parseFloat(daumen.style.height);
    expect(gestaucht).toBeLessThan(normal);
    expect(gestaucht).toBeCloseTo(Math.max(7, normal - gummibandVersatz()), 0);
    loslassen();
    act(() => { jest.advanceTimersByTime(1600); });
    expect(parseFloat(daumen.style.height)).toBe(normal);
  });

  test('beim Verlassen mitten im Federn bleibt nichts verschoben', () => {
    const { unmount } = render(<Gummiband />);
    ziehen(300, 420);
    loslassen();
    act(() => { jest.advanceTimersByTime(32); });
    unmount();
    expect(app.style.top).toBe('');
    expect(app.style.position).toBe('');
    expect(gegenhalten()).toBe(0);
    expect(gummibandVersatz()).toBe(0);
  });

  test('läuft neben der App; das native Federn bleibt aus (Flackern der Bottom-Bar, 24.08.2026)', () => {
    const index = fs.readFileSync(path.join(__dirname, '..', 'index.js'), 'utf8');
    expect(index).toMatch(/<Gummiband \/>/);
    const css = fs.readFileSync(path.join(__dirname, '..', 'index.css'), 'utf8');
    expect(css.match(/overscroll-behavior-y:\s*none/g)).toHaveLength(2);
  });

  test('an .App selbst nichts, was fixierte Kinder an den Inhalt bindet (transform, filter …)', () => {
    // Regeln, deren Selektor auf .App selbst endet (nicht `.App .kind`)
    const verboten = /(^|[;{\s])(transform|translate|scale|rotate|filter|backdrop-filter|perspective|will-change|contain)\s*:/;
    ['App.css', 'darkMode.css'].forEach((datei) => {
      const css = fs.readFileSync(path.join(__dirname, '..', datei), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      const regeln = css.match(/[^{}]+\{[^{}]*\}/g) || [];
      regeln.forEach((regel) => {
        const [selektoren, rumpf] = regel.split('{');
        const aufApp = selektoren.split(',').some((s) => /\.App\s*$/.test(s.trim()));
        if (aufApp) expect({ datei, regel: selektoren.trim(), verboten: verboten.test(rumpf) }).toEqual({ datei, regel: selektoren.trim(), verboten: false });
      });
    });
  });
});
