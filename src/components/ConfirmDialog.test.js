import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import ConfirmDialog from './ConfirmDialog';
import DialogHuelle from './DialogHuelle';

describe('ConfirmDialog', () => {
  it('zeigt Titel und Text und ruft onConfirm bzw. onCancel auf', () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    render(<ConfirmDialog title="Liste löschen" message="Wirklich löschen?" onConfirm={onConfirm} onCancel={onCancel} />);

    expect(screen.getByRole('alertdialog', { name: 'Liste löschen' })).toBeInTheDocument();
    expect(screen.getByText('Wirklich löschen?')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Löschen' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('bricht mit Escape ab, ohne den Dialog darunter mitzuschließen', () => {
    const onCancel = jest.fn();
    const darunter = jest.fn();
    render(
      <>
        <DialogHuelle grundKlasse="grund" className="karte" titel="Einkaufsliste" onSchliessen={darunter} />
        <ConfirmDialog title="Liste löschen" message="Wirklich löschen?" onConfirm={jest.fn()} onCancel={onCancel} />
      </>,
    );

    fireEvent.keyDown(screen.getByRole('button', { name: 'Löschen' }), { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(darunter).not.toHaveBeenCalled();
  });

  it('bietet eine zweite Antwort an, wenn es zwei Wege gibt', () => {
    const onConfirm = jest.fn();
    const onAlternative = jest.fn();
    render(
      <ConfirmDialog
        title="Version oder neues Rezept?"
        message="Wie speichern?"
        confirmLabel="Neue Version"
        alternativeLabel="Neues Rezept"
        onConfirm={onConfirm}
        onAlternative={onAlternative}
        onCancel={jest.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Neues Rezept' }));
    expect(onAlternative).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('zeigt ohne zweite Antwort nur Abbrechen und Bestätigen', () => {
    render(<ConfirmDialog title="Liste löschen" message="Wirklich löschen?" onConfirm={jest.fn()} onCancel={jest.fn()} />);
    expect(screen.getAllByRole('button')).toHaveLength(2);
  });
});
