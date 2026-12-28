import React, { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import useDialog from './useDialog';

function Dialog({ name, beiEscape, aktiv, children }) {
  const ref = useDialog({ beiEscape, aktiv });
  return <div ref={ref} role="dialog" aria-modal="true" aria-label={name} tabIndex={-1}>{children}</div>;
}

const tab = (optionen) => fireEvent.keyDown(document.activeElement || document.body, { key: 'Tab', ...optionen });
const escape = (ziel = document.body) => fireEvent.keyDown(ziel, { key: 'Escape' });

describe('useDialog', () => {
  afterEach(() => { document.body.style.overflow = ''; });

  describe('Fokus', () => {
    function Seite({ mitAutofokus = false, beimSchliessen }) {
      const [offen, setOffen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOffen(true)}>Öffnen</button>
          <input aria-label="Suche" />
          {offen && (
            <Dialog name="Einstellungen">
              <input aria-label="Name" autoFocus={mitAutofokus} />
              <button type="button" onClick={() => { setOffen(false); beimSchliessen?.(); }}>Fertig</button>
            </Dialog>
          )}
        </>
      );
    }
    const oeffne = () => {
      const knopf = screen.getByRole('button', { name: 'Öffnen' });
      knopf.focus();
      fireEvent.click(knopf);
      return knopf;
    };

    it('geht beim Öffnen in den Dialog und beim Schließen zurück auf den Knopf', () => {
      render(<Seite />);
      const knopf = oeffne();
      expect(screen.getByRole('dialog', { name: 'Einstellungen' })).toHaveFocus();
      fireEvent.click(screen.getByRole('button', { name: 'Fertig' }));
      expect(knopf).toHaveFocus();
    });

    it('lässt ein Feld mit autoFocus gewinnen und findet trotzdem zurück', () => {
      render(<Seite mitAutofokus />);
      const knopf = oeffne();
      expect(screen.getByLabelText('Name')).toHaveFocus();
      fireEvent.click(screen.getByRole('button', { name: 'Fertig' }));
      expect(knopf).toHaveFocus();
    });

    it('lässt es auch im StrictMode gewinnen, der jeden Effekt zweimal ausführt', () => {
      render(<Seite mitAutofokus />, { wrapper: React.StrictMode });
      const knopf = oeffne();
      expect(screen.getByLabelText('Name')).toHaveFocus();
      fireEvent.click(screen.getByRole('button', { name: 'Fertig' }));
      expect(knopf).toHaveFocus();
    });

    it('holt den Fokus nicht zurück, wenn das Schließen ihn woandershin gesetzt hat', () => {
      render(<Seite beimSchliessen={() => screen.getByLabelText('Suche').focus()} />);
      oeffne();
      fireEvent.click(screen.getByRole('button', { name: 'Fertig' }));
      expect(screen.getByLabelText('Suche')).toHaveFocus();
    });

    it('gibt den Fokus an den Dialog darunter, wenn der Auslöser weg ist', () => {
      const { rerender } = render(<Dialog name="Liste"><button type="button">Eintrag</button></Dialog>);
      screen.getByRole('button', { name: 'Eintrag' }).focus();
      rerender(<><Dialog name="Liste" /><Dialog name="Rückfrage" /></>);
      expect(screen.getByRole('dialog', { name: 'Rückfrage' })).toHaveFocus();
      rerender(<Dialog name="Liste" />);
      expect(screen.getByRole('dialog', { name: 'Liste' })).toHaveFocus();
    });

    describe('auf einem Gerät ohne Maus', () => {
      const urspruenglich = window.matchMedia;
      afterEach(() => { window.matchMedia = urspruenglich; });

      it('geht nicht zurück in ein Textfeld (die Bildschirmtastatur ginge auf)', () => {
        window.matchMedia = (query) => ({ matches: query === '(hover: none)', addEventListener() {}, removeEventListener() {} });
        const { rerender } = render(<input aria-label="Suche" />);
        screen.getByLabelText('Suche').focus();
        rerender(<><input aria-label="Suche" /><Dialog name="Vorschau" /></>);
        expect(screen.getByRole('dialog')).toHaveFocus();
        rerender(<input aria-label="Suche" />);
        expect(document.body).toHaveFocus();
      });
    });
  });

  describe('Escape', () => {
    it('schließt nur den obersten von zwei Dialogen', () => {
      const unten = jest.fn();
      const oben = jest.fn();
      const { rerender } = render(<Dialog name="Liste" beiEscape={unten} />);
      rerender(<><Dialog name="Liste" beiEscape={unten} /><Dialog name="Rückfrage" beiEscape={oben} /></>);
      escape();
      expect(oben).toHaveBeenCalledTimes(1);
      expect(unten).not.toHaveBeenCalled();
      rerender(<Dialog name="Liste" beiEscape={unten} />);
      escape();
      expect(unten).toHaveBeenCalledTimes(1);
      expect(oben).toHaveBeenCalledTimes(1);
    });

    it('geht auch an einem Dialog ohne Schließen nicht vorbei an den darunter', () => {
      const unten = jest.fn();
      render(<><Dialog name="Liste" beiEscape={unten} /><Dialog name="Speichert" /></>);
      escape();
      expect(unten).not.toHaveBeenCalled();
    });

    it('nimmt immer die neueste Funktion und hört nach dem Schließen auf', () => {
      const alt = jest.fn();
      const neu = jest.fn();
      const { rerender, unmount } = render(<Dialog name="Liste" beiEscape={alt} />);
      rerender(<Dialog name="Liste" beiEscape={neu} />);
      escape();
      expect(alt).not.toHaveBeenCalled();
      expect(neu).toHaveBeenCalledTimes(1);
      unmount();
      escape();
      expect(neu).toHaveBeenCalledTimes(1);
    });

    it('überlässt Escape einem Feld, das es selbst verbraucht', () => {
      const zu = jest.fn();
      render(<Dialog name="Liste" beiEscape={zu}><input aria-label="Menge" onKeyDown={(e) => e.stopPropagation()} /></Dialog>);
      escape(screen.getByLabelText('Menge'));
      expect(zu).not.toHaveBeenCalled();
    });
  });

  describe('Tab', () => {
    const drei = (
      <>
        <button type="button">Zurück</button>
        <input type="radio" name="art" aria-label="Eins" />
        <input type="radio" name="art" aria-label="Zwei" defaultChecked />
        <input type="radio" name="art" aria-label="Drei" />
        <button type="button" disabled>Gesperrt</button>
      </>
    );

    it('springt an den Rändern des Dialogs herum statt auf die Seite dahinter', () => {
      render(<><button type="button">Dahinter</button><Dialog name="Wahl">{drei}</Dialog></>);
      // Letzter Halt ist der gewählte Eintrag der Radio-Gruppe, nicht ihr letzter
      const letzter = screen.getByLabelText('Zwei');
      const erster = screen.getByRole('button', { name: 'Zurück' });
      letzter.focus();
      expect(tab()).toBe(false);
      expect(erster).toHaveFocus();
      tab({ shiftKey: true });
      expect(letzter).toHaveFocus();
    });

    it('lässt dazwischen den Browser machen', () => {
      render(<Dialog name="Wahl">{drei}</Dialog>);
      expect(screen.getByRole('dialog')).toHaveFocus();
      expect(tab()).toBe(true);
      screen.getByRole('button', { name: 'Zurück' }).focus();
      expect(tab()).toBe(true);
    });

    it('holt einen verlorenen Fokus zurück und hält einen leeren Dialog fest', () => {
      const { rerender } = render(<><button type="button">Dahinter</button><Dialog name="Wahl">{drei}</Dialog></>);
      screen.getByRole('button', { name: 'Dahinter' }).focus();
      tab();
      expect(screen.getByRole('button', { name: 'Zurück' })).toHaveFocus();
      rerender(<><button type="button">Dahinter</button><Dialog name="Wahl" /></>);
      screen.getByRole('button', { name: 'Dahinter' }).focus();
      tab();
      expect(screen.getByRole('dialog')).toHaveFocus();
    });

    it('nimmt „Rückgängig“ aus der Leiste über dem Dialog in die Runde', () => {
      render(
        <>
          <Dialog name="Wahl">{drei}</Dialog>
          <div className="undo-snackbar"><button type="button">Rückgängig</button></div>
        </>,
      );
      const rueckgaengig = screen.getByRole('button', { name: 'Rückgängig' });
      screen.getByLabelText('Zwei').focus();
      tab();
      expect(rueckgaengig).toHaveFocus();
      tab();
      expect(screen.getByRole('button', { name: 'Zurück' })).toHaveFocus();
      tab({ shiftKey: true });
      expect(rueckgaengig).toHaveFocus();
    });

    it('nimmt einen Knopf der Seite in die Runde, der für den Dialog da ist', () => {
      render(
        <>
          <button type="button">Dahinter</button>
          <Dialog name="Wahl">{drei}</Dialog>
          <button type="button" data-zum-dialog="">Weiter</button>
        </>,
      );
      screen.getByLabelText('Zwei').focus();
      tab();
      expect(screen.getByRole('button', { name: 'Weiter' })).toHaveFocus();
      tab();
      expect(screen.getByRole('button', { name: 'Zurück' })).toHaveFocus();
    });
  });

  it('sperrt die Seite dahinter, bis der letzte Dialog zu ist, egal in welcher Reihenfolge', () => {
    const { rerender } = render(<><Dialog key="a" name="A" /><Dialog key="b" name="B" /></>);
    expect(document.body.style.overflow).toBe('hidden');
    rerender(<Dialog key="b" name="B" />);
    expect(document.body.style.overflow).toBe('hidden');
    rerender(<p>Seite</p>);
    expect(document.body.style.overflow).toBe('');
  });

  it('tut nichts, solange er nicht aktiv ist, und merkt sich jedes Mal neu, was ihn geöffnet hat', () => {
    const zu = jest.fn();
    const seite = (aktiv) => (
      <><button type="button">Eins</button><button type="button">Zwei</button><Dialog name="Suche" beiEscape={zu} aktiv={aktiv} /></>
    );
    const { rerender } = render(seite(false));
    expect(document.body).toHaveFocus();
    escape();
    expect(zu).not.toHaveBeenCalled();
    expect(document.body.style.overflow).toBe('');
    ['Eins', 'Zwei'].forEach((name, index) => {
      const knopf = screen.getByRole('button', { name });
      knopf.focus();
      rerender(seite(true));
      expect(screen.getByRole('dialog')).toHaveFocus();
      escape();
      expect(zu).toHaveBeenCalledTimes(index + 1);
      rerender(seite(false));
      expect(knopf).toHaveFocus();
    });
  });
});
