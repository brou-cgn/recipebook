import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { melde } from '../utils/fehlerMeldung';
import { ladeSeiteNeu } from '../utils/seiteNeuLaden';
import Fehlergrenze from './Fehlergrenze';

jest.mock('../utils/fehlerMeldung', () => ({ melde: jest.fn() }));
jest.mock('../utils/seiteNeuLaden', () => ({ ladeSeiteNeu: jest.fn() }));

function Ansicht({ fehler }) {
  if (fehler) throw fehler;
  return <p>Linsensuppe</p>;
}

/** Wie Vite: erst das Ereignis, dann derselbe Fehler beim Zeichnen */
function ladefehler() {
  const fehler = new TypeError('Failed to fetch dynamically imported module');
  window.dispatchEvent(Object.assign(new Event('vite:preloadError'), { payload: fehler }));
  return fehler;
}

const knoepfe = () => screen.getAllByRole('button').map((knopf) => knopf.textContent);

describe('Fehlergrenze (Tech-Check P74)', () => {
  test('ohne Fehler steht da, was darin ist', () => {
    render(<Fehlergrenze><Ansicht /></Fehlergrenze>);
    expect(screen.getByText('Linsensuppe')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('stolpert eine Ansicht, führt die Meldung ins Kochbuch, nicht zum Neuladen: Das endete wieder hier', () => {
    erwarteMeldung('kaputt');
    const onKochbuch = jest.fn();
    render(<Fehlergrenze onKochbuch={onKochbuch}><Ansicht fehler={new Error('kaputt')} /></Fehlergrenze>);
    expect(screen.getByRole('alert')).toHaveTextContent('Hier ist etwas schiefgegangen');
    expect(knoepfe()).toEqual(['Kochbuch öffnen']);
    fireEvent.click(screen.getByRole('button', { name: 'Kochbuch öffnen' }));
    expect(onKochbuch).toHaveBeenCalledTimes(1);
  });

  test('meldet den Fehler, den sonst nur die Konsole des Geräts sähe (Tech-Check M29)', () => {
    erwarteMeldung('kaputt');
    const fehler = new Error('kaputt');
    render(<Fehlergrenze><Ansicht fehler={fehler} /></Fehlergrenze>);
    expect(melde).toHaveBeenCalledTimes(1);
    expect(melde).toHaveBeenCalledWith('absturz', fehler);
  });

  test('kam ein Teil der App nicht an, hilft Neuladen', () => {
    erwarteMeldung('dynamically imported module');
    render(<Fehlergrenze onKochbuch={jest.fn()}><Ansicht fehler={ladefehler()} /></Fehlergrenze>);
    expect(screen.getByRole('alert')).toHaveTextContent('Dieser Teil der App konnte nicht geladen werden');
    expect(knoepfe()).toEqual(['Kochbuch öffnen', 'Neu laden']);
    fireEvent.click(screen.getByRole('button', { name: 'Neu laden' }));
    expect(ladeSeiteNeu).toHaveBeenCalledTimes(1);
  });

  test('ohne Weg ins Kochbuch bleibt das Neuladen', () => {
    erwarteMeldung('kaputt');
    render(<Fehlergrenze><Ansicht fehler={new Error('kaputt')} /></Fehlergrenze>);
    expect(knoepfe()).toEqual(['Neu laden']);
  });

  test('woanders geht es weiter', () => {
    erwarteMeldung('kaputt');
    const { rerender } = render(<Fehlergrenze ort="rezept"><Ansicht fehler={new Error('kaputt')} /></Fehlergrenze>);
    rerender(<Fehlergrenze ort="rezept"><Ansicht /></Fehlergrenze>);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    rerender(<Fehlergrenze ort="kochbuch"><Ansicht /></Fehlergrenze>);
    expect(screen.getByText('Linsensuppe')).toBeInTheDocument();
  });

  test('scheitert schon der Wechsel, bleibt es bei der Meldung', () => {
    erwarteMeldung('kaputt');
    const { rerender } = render(<Fehlergrenze ort="kochbuch"><Ansicht /></Fehlergrenze>);
    rerender(<Fehlergrenze ort="rezept"><Ansicht fehler={new Error('kaputt')} /></Fehlergrenze>);
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
});
