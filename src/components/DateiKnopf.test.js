import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import DateiKnopf from './DateiKnopf';

const feld = (container) => container.querySelector('input[type="file"]');

describe('DateiKnopf', () => {
  it('ist ein echter Knopf (Tab, Enter, Leertaste) und öffnet das versteckte Datei-Feld', () => {
    const { container } = render(
      <DateiKnopf className="add-image-btn" label="Bild hinzufügen" id="bild" accept="image/*" multiple onChange={() => {}}>+</DateiKnopf>,
    );
    const knopf = screen.getByRole('button', { name: 'Bild hinzufügen' });
    expect(knopf).toHaveAttribute('type', 'button');
    expect(knopf).toHaveClass('add-image-btn');
    expect(knopf).toHaveAttribute('title', 'Bild hinzufügen');

    const eingabe = feld(container);
    expect(eingabe).toHaveAttribute('id', 'bild');
    expect(eingabe).toHaveAttribute('accept', 'image/*');
    expect(eingabe.multiple).toBe(true);
    const klick = jest.spyOn(eingabe, 'click').mockImplementation(() => {});
    fireEvent.click(knopf);
    expect(klick).toHaveBeenCalledTimes(1);
  });

  it('meldet die gewählte Datei und nimmt einen eigenen Tooltip', () => {
    const onChange = jest.fn();
    const { container } = render(
      <DateiKnopf label="Rezept scannen" title="Limit erreicht" accept="image/png" onChange={onChange}>+</DateiKnopf>,
    );
    expect(screen.getByRole('button', { name: 'Rezept scannen' })).toHaveAttribute('title', 'Limit erreicht');
    expect(feld(container).multiple).toBe(false);
    fireEvent.change(feld(container), { target: { files: [new File(['x'], 'a.png', { type: 'image/png' })] } });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('leert das Feld danach, damit sich dieselbe Datei noch einmal wählen lässt', () => {
    const gemeldet = jest.fn();
    const { container } = render(<DateiKnopf label="Bild hinzufügen" onChange={(e) => gemeldet(e.target.files.length)}>+</DateiKnopf>);
    const leeren = jest.spyOn(feld(container), 'value', 'set');
    fireEvent.change(feld(container), { target: { files: [new File(['x'], 'a.png', { type: 'image/png' })] } });
    expect(gemeldet).toHaveBeenCalledWith(1);
    expect(leeren).toHaveBeenCalledWith('');
  });

  it('sperrt Knopf und Feld gemeinsam', () => {
    const { container } = render(
      <DateiKnopf label="Bild hinzufügen" onChange={() => {}} disabled aria-busy>+</DateiKnopf>,
    );
    const knopf = screen.getByRole('button', { name: 'Bild hinzufügen' });
    expect(knopf).toBeDisabled();
    expect(knopf).toHaveAttribute('aria-busy', 'true');
    expect(feld(container)).toBeDisabled();
  });
});
