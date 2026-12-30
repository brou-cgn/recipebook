import React from 'react';
import { act, render, screen, fireEvent } from '@testing-library/react';
import HinweisAnzeige from './HinweisAnzeige';
import { SpracheProvider } from '../contexts/SpracheContext';
import { hinweisDauer, schliesseHinweis, zeigeHinweis } from '../utils/hinweis';

// Ersatz für alert() (Tech-Check S40, M15): steht unten am Rand, hält nichts an und geht von selbst weg.
describe('HinweisAnzeige', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    act(() => schliesseHinweis());
    jest.useRealTimers();
  });

  test('zeigt nichts, solange es keinen Hinweis gibt', () => {
    const { container } = render(<HinweisAnzeige />);
    expect(container).toBeEmptyDOMElement();
    act(() => zeigeHinweis(''));
    expect(container).toBeEmptyDOMElement();
  });

  test('zeigt den Hinweis und schließt ihn mit OK', () => {
    render(<HinweisAnzeige />);
    act(() => zeigeHinweis('Das hat nicht geklappt.'));
    expect(screen.getByRole('status')).toHaveTextContent('Das hat nicht geklappt.');
    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  test('geht nach der Lesezeit von selbst wieder weg, lange Texte bleiben länger stehen', () => {
    render(<HinweisAnzeige />);
    act(() => zeigeHinweis('Kurz.'));
    act(() => jest.advanceTimersByTime(5900));
    expect(screen.getByRole('status')).toBeInTheDocument();
    act(() => jest.advanceTimersByTime(200));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    expect(hinweisDauer('Kurz.')).toBe(6000);
    expect(hinweisDauer('x'.repeat(120))).toBe(9700);
    expect(hinweisDauer('x'.repeat(1000))).toBe(15000);
  });

  test('mit `aktion` steht deren Knopf statt „OK“ da, er schließt und führt sie aus', () => {
    render(<HinweisAnzeige />);
    const tue = jest.fn();
    act(() => zeigeHinweis('Das Rezept ist bereit zum Drucken.', { bleibt: true, aktion: { text: 'Drucken', tue } }));
    expect(screen.queryByRole('button', { name: 'OK' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Drucken' }));
    expect(tue).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  test('mit `bleibt` steht er, bis ihn jemand schließt', () => {
    render(<HinweisAnzeige />);
    act(() => zeigeHinweis('Import abgeschlossen\n- Zeile 4: ohne Titel', { bleibt: true }));
    act(() => jest.advanceTimersByTime(600000));
    expect(screen.getByRole('status')).toHaveTextContent('Zeile 4: ohne Titel');
    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  test('ein neuer Hinweis ersetzt den alten, auch mit demselben Text, und die Zeit beginnt neu', () => {
    render(<HinweisAnzeige />);
    act(() => zeigeHinweis('Eins'));
    act(() => jest.advanceTimersByTime(5000));
    act(() => zeigeHinweis('Eins'));
    act(() => jest.advanceTimersByTime(5000));
    expect(screen.getAllByRole('status')).toHaveLength(1);
    act(() => zeigeHinweis('Zwei'));
    expect(screen.getByRole('status')).toHaveTextContent('Zwei');
  });

  test('gibt Art und Symbol weiter, ohne Angabe ist es ein Hinweis', () => {
    render(<HinweisAnzeige />);
    act(() => zeigeHinweis('Eins'));
    expect(screen.getByRole('status')).toHaveClass('undo-snackbar--hinweis');
    act(() => zeigeHinweis('Zwei', { art: 'laeuft', symbol: 'drucken' }));
    expect(screen.getByRole('status')).toHaveClass('undo-snackbar--laeuft');
    expect(screen.getByRole('status').querySelectorAll('svg')).toHaveLength(2);
  });

  test('liegt über Fenstern und Dialogen (ueberAllem) und trägt den Knopf in der geltenden Sprache', () => {
    render(<SpracheProvider sprache="fr"><HinweisAnzeige /></SpracheProvider>);
    act(() => zeigeHinweis('Bonjour'));
    expect(screen.getByRole('status')).toHaveClass('undo-snackbar--ueber-allem', 'undo-snackbar--mehrzeilig');
  });
});
