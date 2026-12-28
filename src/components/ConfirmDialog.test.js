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
});
