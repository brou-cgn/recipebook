import React from 'react';
import { render } from '@testing-library/react';
import { NutritionReferenceProvider } from './contexts/NutritionReferenceContext';
import { SpracheProvider } from './contexts/SpracheContext';

/**
 * Rendert eine Komponente mit den App-weiten Providern, die Komponenten per
 * Hook voraussetzen. Der NutritionReferenceProvider läuft deaktiviert
 * (enabled={false}): kein Firestore-Zugriff, die Referenzliste ist leer.
 *
 * Sprache: Standard Deutsch; `renderWithProviders(ui, { sprache: 'en' })` rendert
 * auf Englisch (bzw. 'fr'). Übersetzte Inhalte (Rezepttitel) zeigt es nur mit
 * `{ inhalteUebersetzen: true }`, wie die App mit der Berechtigung sprachwahl.
 * Die Sitzungs-Sprache wird dabei nirgends gespeichert, Tests beeinflussen sich
 * also nicht gegenseitig.
 *
 * Über `wrapper` eingebunden, damit auch `rerender` die Provider behält.
 */
function AllProviders({ children, sprache, inhalteUebersetzen }) {
  return (
    <SpracheProvider profilSprache={sprache} speicher={null} inhalteUebersetzen={inhalteUebersetzen}>
      <NutritionReferenceProvider enabled={false}>{children}</NutritionReferenceProvider>
    </SpracheProvider>
  );
}

export function renderWithProviders(ui, { sprache = 'de', inhalteUebersetzen = false, ...options } = {}) {
  const Wrapper = ({ children }) => (
    <AllProviders sprache={sprache} inhalteUebersetzen={inhalteUebersetzen}>{children}</AllProviders>
  );
  return render(ui, { wrapper: Wrapper, ...options });
}

/**
 * Lässt das Fenster in jedem Test der Datei scrollen wie im Browser: nie weiter als bis zum Ende der Seite. jsdom kennt weder Höhen noch
 * Stellen.
 */
export function stelleSeiteNach({ hoehe = 5000 } = {}) {
  const bisher = window.scrollTo;
  let seitenhoehe;
  let y;
  const scrolle = (ziel) => { y = Math.max(0, Math.min(ziel, seitenhoehe - window.innerHeight)); };
  beforeEach(() => {
    seitenhoehe = hoehe;
    y = 0;
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, get: () => seitenhoehe });
    Object.defineProperty(window, 'scrollY', { configurable: true, get: () => y });
    window.scrollTo = (_, ziel) => scrolle(ziel);
  });
  afterEach(() => {
    delete document.documentElement.scrollHeight;
    Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value: 0 });
    window.scrollTo = bisher;
  });
  return {
    scrolle,
    setzeHoehe: (neu) => { seitenhoehe = neu; scrolle(y); },
  };
}
