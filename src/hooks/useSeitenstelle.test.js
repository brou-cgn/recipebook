import React, { useInsertionEffect } from 'react';
import { render } from '@testing-library/react';
import { stelleSeiteNach } from '../test-utils';
import useEingabenVonVorhin from './useEingabenVonVorhin';
import { Seitenstelle } from './useSeitenstelle';

const seite = stelleSeiteNach();

const starte = (ort, anfang) => {
  const { rerender, unmount } = render(<Seitenstelle ort={ort} anfang={anfang} />);
  return { zeige: (neu, neuerAnfang = anfang) => rerender(<Seitenstelle ort={neu} anfang={neuerAnfang} />), unmount };
};

test('was aufgeht, beginnt oben, und beim Zurück steht die Seite wieder dort, wo sie war', () => {
  const { zeige } = starte('kochbuch');
  seite.scrolle(2500);
  zeige('rezept');
  expect(window.scrollY).toBe(0);
  seite.scrolle(300);
  zeige('kochbuch');
  expect(window.scrollY).toBe(2500);
  zeige('rezept');
  expect(window.scrollY).toBe(0); // neu geöffnet, nicht zurück
});

test('die Stelle gilt auch, wenn die neue Ansicht kürzer ist und der Browser schon hochgerutscht ist', () => {
  // Läuft wie der Umbau des Inhalts vor allen Layout-Effekten
  const Seite = ({ hoehe }) => { useInsertionEffect(() => seite.setzeHoehe(hoehe), [hoehe]); return null; };
  const App = ({ ort, hoehe }) => <><Seitenstelle ort={ort} /><Seite hoehe={hoehe} /></>;
  const { rerender } = render(<App ort="kochbuch" hoehe={5000} />);
  seite.scrolle(2500);
  rerender(<App ort="rezept" hoehe={1000} />);
  rerender(<App ort="kochbuch" hoehe={5000} />);
  expect(window.scrollY).toBe(2500);
});

test('ein Zurück über mehrere Ansichten hinweg findet die richtige Stelle, und was dazwischen lag, ist vergessen', () => {
  const { zeige } = starte('kochbuch');
  seite.scrolle(2500);
  zeige('rezept');
  seite.scrolle(300);
  zeige('formular');
  seite.scrolle(700);
  zeige('kochbuch');
  expect(window.scrollY).toBe(2500);
  seite.scrolle(900);
  zeige('rezept');
  expect(window.scrollY).toBe(0);
  zeige('kochbuch');
  expect(window.scrollY).toBe(900);
});

test('zeichnet dieselbe Ansicht neu, bleibt die Seite stehen', () => {
  const { zeige } = starte('kochbuch', 1);
  seite.scrolle(2500);
  zeige('kochbuch');
  expect(window.scrollY).toBe(2500);
});

test('ein neuer Anfang beginnt oben, auch am selben Ort, und danach gibt es kein Zurück mehr', () => {
  const { zeige } = starte('kochbuch', 1);
  seite.scrolle(2500);
  zeige('kochbuch', 2);
  expect(window.scrollY).toBe(0);
  seite.scrolle(900);
  zeige('rezept', 2);
  zeige('festtafel', 3);
  zeige('kochbuch', 3);
  expect(window.scrollY).toBe(0);
});

test('zeigt die Ansicht Eingaben von vorhin, gilt deren Stelle', () => {
  const Formular = () => { useEingabenVonVorhin({ lies: () => ({ y: 700 }) }); return null; };
  const App = ({ formular }) => <><Seitenstelle ort={formular ? 'formular' : 'kochbuch'} />{formular && <Formular />}</>;
  const { rerender } = render(<App />);
  seite.scrolle(2500);
  rerender(<App formular />);
  expect(window.scrollY).toBe(700);
  rerender(<App />);
  expect(window.scrollY).toBe(2500);
});

describe('ist die Seite beim Zurück noch nicht hoch genug', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const zurueckAufKurzeSeite = () => {
    const ansicht = starte('startseite');
    seite.scrolle(2500);
    ansicht.zeige('rezept');
    seite.setzeHoehe(1000);
    ansicht.zeige('startseite');
    return ansicht;
  };

  test('versucht sie es weiter, bis der Inhalt da ist', () => {
    zurueckAufKurzeSeite();
    expect(window.scrollY).toBe(1000 - window.innerHeight);
    seite.setzeHoehe(5000);
    jest.advanceTimersByTime(100);
    expect(window.scrollY).toBe(2500);
  });

  test('geht es inzwischen woanders weiter, zählt nur noch das', () => {
    const { zeige } = zurueckAufKurzeSeite();
    seite.setzeHoehe(5000);
    zeige('menue');
    jest.advanceTimersByTime(3000);
    expect(window.scrollY).toBe(0);
  });

  test('ist die Ansicht weg, scrollt nichts mehr', () => {
    const { unmount } = zurueckAufKurzeSeite();
    seite.setzeHoehe(5000);
    unmount();
    jest.advanceTimersByTime(3000);
    expect(window.scrollY).toBe(1000 - window.innerHeight);
  });
});
