import { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import useRueckfrage from './useRueckfrage';

// Ersatz für window.confirm (Tech-Check M15): dieselbe Abfrage, im Dialog der App
describe('useRueckfrage', () => {
  let frage;
  function Ansicht() {
    const { frageNach, rueckfrage } = useRueckfrage();
    const [stand, setStand] = useState('offen');
    frage = frageNach;
    const veroeffentlichen = async () => {
      const ja = await frageNach({ title: 'Veröffentlichen', message: 'Wirklich?', confirmLabel: 'Ja', confirmVariant: 'primary' });
      setStand(ja ? 'veröffentlicht' : 'abgebrochen');
    };
    return <><button type="button" onClick={veroeffentlichen}>Los</button><p>{stand}</p>{rueckfrage}</>;
  }
  const dialog = () => screen.queryByRole('alertdialog');

  test('wartet auf die Antwort: Bestätigen heißt ja, Abbrechen und Escape heißen nein', async () => {
    render(<Ansicht />);
    expect(dialog()).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Los'));
    expect(dialog()).toHaveTextContent('Wirklich?');
    expect(screen.getByText('offen')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ja' }));
    expect(await screen.findByText('veröffentlicht')).toBeInTheDocument();
    expect(dialog()).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Los'));
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(await screen.findByText('abgebrochen')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Los'));
    fireEvent.click(screen.getByRole('button', { name: 'Ja' }));
    expect(await screen.findByText('veröffentlicht')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Los'));
    fireEvent.keyDown(screen.getByRole('button', { name: 'Ja' }), { key: 'Escape' });
    expect(await screen.findByText('abgebrochen')).toBeInTheDocument();
  });

  test('eine neue Frage ersetzt die alte, und mit der Ansicht verschwindet sie: beides ist ein Nein', async () => {
    const { unmount } = render(<Ansicht />);
    let erste;
    let zweite;
    act(() => { erste = frage({ title: 'Eins', message: '1' }); });
    act(() => { zweite = frage({ title: 'Zwei', message: '2' }); });
    await expect(erste).resolves.toBe(false);
    expect(screen.getAllByRole('alertdialog')).toHaveLength(1);
    expect(dialog()).toHaveTextContent('Zwei');

    unmount();
    await expect(zweite).resolves.toBe(false);
  });
});
