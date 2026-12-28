import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import usePflichtfelder from './usePflichtfelder';

// Statt alert(„Bitte …“) steht die Meldung am Feld (Tech-Check M15)
describe('usePflichtfelder', () => {
  const scrollIntoView = jest.fn();
  const gespeichert = jest.fn();
  const urspruenglich = Element.prototype.scrollIntoView;
  beforeEach(() => { Element.prototype.scrollIntoView = scrollIntoView; });
  afterEach(() => { Element.prototype.scrollIntoView = urspruenglich; });

  function Formular() {
    const [name, setName] = useState('');
    const [ort, setOrt] = useState('');
    const { pruefe, feldProps, feldFehler } = usePflichtfelder({ name: !name.trim(), ort: !ort });
    return (
      <>
        <input aria-label="Name" value={name} onChange={(e) => setName(e.target.value)} {...feldProps('name')} />
        {feldFehler('name', 'Name fehlt.')}
        <input aria-label="Ort" value={ort} onChange={(e) => setOrt(e.target.value)} {...feldProps('ort')} />
        {feldFehler('ort', 'Ort fehlt.')}
        <button type="button" onClick={() => pruefe() && gespeichert()}>Speichern</button>
      </>
    );
  }
  const speichern = () => fireEvent.click(screen.getByText('Speichern'));

  test('meldet beim Speichern das erste fehlende Feld und rückt es bei jedem Versuch in den Blick', () => {
    render(<Formular />);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    speichern();
    expect(screen.getByRole('alert')).toHaveTextContent('Name fehlt.');
    expect(screen.getByLabelText('Name')).toBeInvalid();
    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('Name fehlt.');
    expect(screen.getByLabelText('Ort')).toBeValid();
    expect(scrollIntoView.mock.contexts[0]).toBe(screen.getByRole('alert'));

    speichern();
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
    expect(gespeichert).not.toHaveBeenCalled();
  });

  test('ausgefüllt verschwindet die Meldung, ohne dass die Seite beim Tippen springt', () => {
    render(<Formular />);
    speichern();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ada' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: '' } });
    expect(screen.getByRole('alert')).toHaveTextContent('Name fehlt.');
    expect(scrollIntoView).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ada' } });
    speichern();
    expect(screen.getByRole('alert')).toHaveTextContent('Ort fehlt.');
    fireEvent.change(screen.getByLabelText('Ort'), { target: { value: 'Bonn' } });
    speichern();
    expect(gespeichert).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
