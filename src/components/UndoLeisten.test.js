import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import UndoLeisten from './UndoLeisten';
import UndoSnackbar from './UndoSnackbar';

describe('UndoLeisten', () => {
  const banners = [
    { id: 1, key: 'a', message: 'Zutat gelöscht.' },
    { id: 2, key: 'b', message: 'Schritt gelöscht.' },
    { id: 3, key: 'c', message: 'Einheit gelöscht.' },
  ];

  test('zeigt jedes laufende „Rückgängig“: das neueste unten, ältere darüber', () => {
    render(<UndoLeisten banners={banners} onUndo={() => {}} />);
    const plaetze = screen.getAllByRole('status').map((leiste) => [leiste.querySelector('.undo-snackbar-message').textContent, leiste.style.getPropertyValue('--undo-platz')]);
    expect(plaetze).toEqual([['Zutat gelöscht.', '2'], ['Schritt gelöscht.', '1'], ['Einheit gelöscht.', '']]);
  });

  test('„Rückgängig“ gilt für den Eintrag in derselben Leiste', () => {
    const onUndo = jest.fn();
    render(<UndoLeisten banners={banners} onUndo={onUndo} />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Rückgängig' })[1]);
    expect(onUndo.mock.calls).toEqual([[2]]);
  });

  test('ohne gelöschte Einträge steht dort nichts', () => {
    const { container } = render(<UndoLeisten banners={[]} onUndo={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('UndoSnackbar', () => {
  const leiste = () => screen.getByRole('status');
  const ring = () => leiste().querySelector('.undo-snackbar-rest');

  test('ohne Aktion hat sie keinen Knopf', () => {
    render(<UndoSnackbar message="Rezept wird geöffnet …" />);
    expect(leiste()).toHaveTextContent('Rezept wird geöffnet …');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  test('der Ring um „Rückgängig“ nimmt so lange ab, wie die Leiste steht', () => {
    render(<UndoSnackbar itemName="Mehl" onUndo={() => {}} />);
    expect(leiste()).toHaveClass('undo-snackbar--zurueck');
    expect(ring()).toHaveStyle({ animationDuration: '6000ms', animationDelay: '-0ms' });
  });

  test('taucht eine Leiste erst später auf, fehlt dem Ring die Zeit, die schon um ist', () => {
    jest.useFakeTimers();
    try {
      const seit = Date.now();
      jest.setSystemTime(seit + 2500);
      render(<UndoSnackbar message="Mehl entfernt" onUndo={() => {}} dauer={9000} seit={seit} />);
      expect(ring()).toHaveStyle({ animationDuration: '9000ms', animationDelay: '-2500ms' });
    } finally {
      jest.useRealTimers();
    }
  });

  test('mit eigenem Knopftext ist es ein Hinweis ohne Ring, `art` sagt es anders', () => {
    const { rerender } = render(<UndoSnackbar message="Läuft im Hintergrund" actionLabel="Zurück" onUndo={() => {}} />);
    expect(leiste()).toHaveClass('undo-snackbar--hinweis');
    expect(ring()).toBeNull();
    rerender(<UndoSnackbar art="fehler" message="Nicht gespeichert" actionLabel="Noch einmal" onUndo={() => {}} />);
    expect(leiste()).toHaveClass('undo-snackbar--fehler');
  });

  test('was läuft, hat einen Ring ohne Ende und nur auf Wunsch ein Symbol', () => {
    const { rerender } = render(<UndoSnackbar art="laeuft" message="Rezept wird geöffnet …" />);
    expect(ring()).not.toHaveAttribute('style');
    expect(leiste().querySelectorAll('svg')).toHaveLength(1);
    rerender(<UndoSnackbar art="laeuft" symbol="drucken" message="Wird vorbereitet …" />);
    expect(leiste().querySelectorAll('svg')).toHaveLength(2);
  });
});
