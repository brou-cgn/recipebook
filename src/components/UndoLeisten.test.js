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
    const plaetze = screen.getAllByRole('status').map((leiste) => [leiste.firstChild.textContent, leiste.style.getPropertyValue('--undo-platz')]);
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

test('eine UndoSnackbar ohne Aktion hat keinen Knopf', () => {
  render(<UndoSnackbar message="Rezept wird geöffnet …" />);
  expect(screen.getByRole('status')).toHaveTextContent('Rezept wird geöffnet …');
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
