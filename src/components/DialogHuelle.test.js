import { render, screen, fireEvent } from '@testing-library/react';
import DialogHuelle from './DialogHuelle';

const huelle = (props) => (
  <DialogHuelle grundKlasse="grund" className="karte" titel="Portionen" {...props}>
    <p>Wie viele?</p>
  </DialogHuelle>
);
const grund = () => document.querySelector('.grund');
const klickeAuf = (element) => { fireEvent.mouseDown(element); fireEvent.click(element); };

describe('DialogHuelle', () => {
  it('ist ein Dialog mit Namen, Klassen, Lage und Fokus', () => {
    render(huelle({ style: { left: '12px' } }));
    const dialog = screen.getByRole('dialog', { name: 'Portionen' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveClass('karte');
    expect(dialog).toHaveStyle({ left: '12px' });
    expect(dialog).toHaveFocus();
    expect(grund()).toContainElement(dialog);
  });

  it('nimmt Überschrift und Text im Dialog als Namen und Beschreibung', () => {
    render(
      <DialogHuelle grundKlasse="grund" className="karte" rolle="alertdialog" titelId="t" beschreibungId="b">
        <h2 id="t">Liste löschen?</h2>
        <p id="b">Alle 12 Rezepte bleiben erhalten.</p>
      </DialogHuelle>,
    );
    expect(screen.getByRole('alertdialog', { name: 'Liste löschen?' })).toHaveAccessibleDescription('Alle 12 Rezepte bleiben erhalten.');
  });

  it('schließt mit Escape und einem Klick daneben, nicht mit einem Klick in die Karte', () => {
    const zu = jest.fn();
    render(huelle({ onSchliessen: zu }));
    klickeAuf(screen.getByText('Wie viele?'));
    expect(zu).not.toHaveBeenCalled();
    klickeAuf(grund());
    expect(zu).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(document.activeElement, { key: 'Escape' });
    expect(zu).toHaveBeenCalledTimes(2);
  });

  it('bleibt offen, wenn die Maus in der Karte gedrückt und erst daneben losgelassen wurde (Text markieren)', () => {
    const zu = jest.fn();
    render(huelle({ onSchliessen: zu }));
    fireEvent.mouseDown(screen.getByText('Wie viele?'));
    fireEvent.mouseUp(grund());
    // Der Browser schickt den Klick an den gemeinsamen Vorfahren, das ist der Hintergrund
    fireEvent.click(grund());
    expect(zu).not.toHaveBeenCalled();
    klickeAuf(grund());
    expect(zu).toHaveBeenCalledTimes(1);
  });

  it('schließt bei klickDaneben={false} nur mit Escape und ohne onSchliessen gar nicht', () => {
    const zu = jest.fn();
    const { rerender } = render(huelle({ onSchliessen: zu, klickDaneben: false }));
    klickeAuf(grund());
    expect(zu).not.toHaveBeenCalled();
    fireEvent.keyDown(document.activeElement, { key: 'Escape' });
    expect(zu).toHaveBeenCalledTimes(1);
    rerender(huelle());
    klickeAuf(grund());
    fireEvent.keyDown(document.activeElement, { key: 'Escape' });
    expect(zu).toHaveBeenCalledTimes(1);
  });

  it('kann Escape anders beantworten als den Klick daneben', () => {
    const zu = jest.fn();
    const zurueck = jest.fn();
    render(huelle({ onSchliessen: zu, beiEscape: zurueck }));
    fireEvent.keyDown(document.activeElement, { key: 'Escape' });
    expect(zurueck).toHaveBeenCalledTimes(1);
    expect(zu).not.toHaveBeenCalled();
  });

  it('ein Klick auf etwas neben der Karte schließt nicht, und kein Klick erreicht die Ansicht darunter', () => {
    const zu = jest.fn();
    const darunter = jest.fn();
    render(
      <div onClick={darunter}>
        {huelle({ onSchliessen: zu, daneben: <button type="button">Rückgängig</button> })}
      </div>,
    );
    klickeAuf(screen.getByRole('button', { name: 'Rückgängig' }));
    expect(zu).not.toHaveBeenCalled();
    klickeAuf(grund());
    expect(zu).toHaveBeenCalledTimes(1);
    expect(darunter).not.toHaveBeenCalled();
  });
});
