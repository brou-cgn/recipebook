import { useEffect, useState } from 'react';

/**
 * Tablet und seine Lage (Vorhaben „Parallel kochen“, Entwürfe I4 quer und T1 hochkant): ein
 * Touch-Bildschirm, quer ab TABLET_LANDSCAPE_MIN_WIDTH breit und höher als ein Handy quer,
 * hochkant ab TABLET_PORTRAIT_MIN_WIDTH breit.
 *
 * Handys zählen nicht: Quer sind sie höchstens 480 px hoch (getRezeptFormat),
 * hochkant schmaler als ein iPad mini. Desktop-Browser auch nicht, selbst in einem breiten oder
 * hohen Fenster: Sie haben eine Maus oder ein Trackpad als Zeiger, kein grobes (Finger). Das iPad
 * meldet sich im Safari als Mac, deshalb zählt der Zeiger und nicht die Kennung des Browsers.
 */
export const TABLET_LANDSCAPE_MIN_WIDTH = 900;
// Höher als ein Handy im Querformat
export const TABLET_LANDSCAPE_MIN_HEIGHT = 481;
// iPad mini hochkant ist 744 px breit. Darunter bleiben Handys (das größte iPhone ist 440 px breit)
// und iPad-Fenster in Split View oder Slide Over; sie behalten das Handy-Layout.
export const TABLET_PORTRAIT_MIN_WIDTH = 744;
const COARSE_POINTER = '(pointer: coarse)';
const DEBOUNCE_MS = 150;

function hasTouchScreen() {
  if (typeof window.matchMedia === 'function') return window.matchMedia(COARSE_POINTER).matches;
  // Ohne matchMedia (ältere Browser, Tests): Touch-Punkte wie bei der iPad-Erkennung im Header
  return (navigator.maxTouchPoints || 0) > 1;
}

export function isTabletLandscape() {
  if (typeof window === 'undefined') return false;
  const { innerWidth: width, innerHeight: height } = window;
  return width > height
    && width >= TABLET_LANDSCAPE_MIN_WIDTH
    && height >= TABLET_LANDSCAPE_MIN_HEIGHT
    && hasTouchScreen();
}

export function isTabletPortrait() {
  if (typeof window === 'undefined') return false;
  const { innerWidth: width, innerHeight: height } = window;
  return height > width
    && width >= TABLET_PORTRAIT_MIN_WIDTH
    && hasTouchScreen();
}

/** 'landscape' oder 'portrait' auf einem Tablet, sonst null */
export function getTabletOrientation() {
  if (isTabletLandscape()) return 'landscape';
  if (isTabletPortrait()) return 'portrait';
  return null;
}

// Bis zu dieser Breite Handy-Ansicht
const PHONE_LAYOUT_MAX_WIDTH = 768;

/** Handy (auch quer), schmales Fenster oder Tablet; am Rechner mit Maus gibt es keinen Kochmodus */
function hasCookingMode() {
  return window.innerWidth <= PHONE_LAYOUT_MAX_WIDTH
    || window.innerHeight < TABLET_LANDSCAPE_MIN_HEIGHT
    || getTabletOrientation() !== null;
}

// Hochkant ist ein Handy höchstens so breit; flach und breiter heißt: gedreht
const PHONE_MAX_WIDTH = 480;

function getRezeptFormat() {
  const { innerWidth: width, innerHeight: height } = window;
  if (height < TABLET_LANDSCAPE_MIN_HEIGHT && width > PHONE_MAX_WIDTH) return 'quer';
  return width <= PHONE_LAYOUT_MAX_WIDTH ? 'schmal' : 'breit';
}

function getAblaufFormat() {
  const tablet = getTabletOrientation();
  if (tablet) return tablet === 'landscape' ? 'quer' : 'hoch';
  const { innerWidth: width, innerHeight: height } = window;
  if (width > height && height < TABLET_LANDSCAPE_MIN_HEIGHT && hasTouchScreen()) return 'handy-quer';
  return width <= PHONE_LAYOUT_MAX_WIDTH ? 'handy' : null;
}

/** Ergebnis von `read`; folgt Drehen und Fenstergröße, entprellt */
function useScreen(read) {
  const [value, setValue] = useState(read);

  useEffect(() => {
    let timeoutId = null;
    const update = () => {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => setValue(read()), DEBOUNCE_MS);
    };
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, [read]);

  return value;
}

/** Lage des Tablets: 'landscape', 'portrait' oder null */
export default function useTabletOrientation() {
  return useScreen(getTabletOrientation);
}

/** Gibt es auf diesem Bildschirm einen Kochmodus? Dann steht der Einstieg auf dem Rezeptbild und im Ablauf eines Menüs */
export function useHasCookingMode() {
  return useScreen(hasCookingMode);
}

/**
 * Format der Rezeptansicht: 'schmal' (Handy, schmales Fenster), 'quer' (Handy im Querformat, dort öffnet der Kochmodus von selbst)
 * oder 'breit'. Ein Tablet ist je nach Fensterbreite 'schmal' oder 'breit', seine Lage nennt useTabletOrientation.
 */
export function useRezeptFormat() {
  return useScreen(getRezeptFormat);
}

/**
 * In welchem Format der Kalender im Ablauf eines Menüs einen Tag groß zeigt (AblaufTag.js): Tablet 'quer' oder 'hoch', 'handy'
 * (auch ein schmales Fenster) oder 'handy-quer'. Am Rechner null, dort steht der Kalender mit einer Achse über alle Tage.
 */
export function useAblaufFormat() {
  return useScreen(getAblaufFormat);
}
