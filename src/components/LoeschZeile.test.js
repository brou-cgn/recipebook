import React from 'react';
import fs from 'fs';
import path from 'path';
import { render, screen, fireEvent } from '@testing-library/react';
import LoeschZeile, { LOESCH_KNOPF } from './LoeschZeile';

const finger = (x) => ({ touches: [{ clientX: x, clientY: 10 }] });
const flaeche = () => document.querySelector('.loesch-zeile-inhalt');
const wische = () => {
  fireEvent.touchStart(flaeche(), finger(300));
  fireEvent.touchMove(flaeche(), finger(200));
  fireEvent.touchEnd(flaeche());
};
const entfernen = () => screen.getAllByRole('button', { name: 'Thai entfernen' });

describe('LoeschZeile', () => {
  test('am Rechner löscht der Knopf am rechten Rand', () => {
    const onRemove = jest.fn();
    render(<LoeschZeile name="Thai" onRemove={onRemove}><span>Thai</span></LoeschZeile>);
    expect(entfernen()).toHaveLength(1); // die Wischfläche ist in Ruhe auch für Vorleser weg
    fireEvent.click(entfernen()[0]);
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  test('auf dem Handy öffnet der Linksswipe die Aktion; ein Tipp auf die Zeile schließt sie wieder', () => {
    const onRemove = jest.fn();
    render(<LoeschZeile name="Thai" onRemove={onRemove}><span>Thai</span></LoeschZeile>);
    wische();
    expect(document.querySelector('.loesch-zeile')).toHaveClass('swipe-delete-active');
    fireEvent.click(screen.getByText('Thai'));
    expect(document.querySelector('.loesch-zeile')).not.toHaveClass('swipe-delete-active');
    expect(onRemove).not.toHaveBeenCalled();
    wische();
    fireEvent.click(document.querySelector('.swipe-delete-action'));
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(document.querySelector('.loesch-zeile')).not.toHaveClass('swipe-delete-active');
  });

  test('gesperrt lässt sie sich nicht wischen, und `knopf={false}` überlässt den Knopf der Zeile', () => {
    render(<LoeschZeile name="Thai" onRemove={jest.fn()} gesperrt knopf={false}><span>Thai</span></LoeschZeile>);
    wische();
    expect(document.querySelector('.loesch-zeile')).not.toHaveClass('swipe-delete-active');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  test('ref, style und Klassen gehen an die Zeile (Sortieren per Ziehen)', () => {
    const ref = React.createRef();
    render(<LoeschZeile ref={ref} style={{ opacity: 0.5 }} className="dragging" inhaltClassName="eigene" name="Thai" onRemove={jest.fn()} />);
    expect(ref.current).toBe(document.querySelector('.loesch-zeile.dragging'));
    expect(ref.current).toHaveStyle({ opacity: 0.5 });
    expect(flaeche()).toHaveClass('eigene');
  });

  test('auf dem Handy ist der Knopf weg', () => {
    const css = fs.readFileSync(path.join(__dirname, 'LoeschZeile.css'), 'utf8');
    expect(css).toMatch(new RegExp(`@media \\(max-width: 768px\\) \\{\\s*\\.delete-row-button\\.${LOESCH_KNOPF} \\{\\s*display: none;`));
  });
});
