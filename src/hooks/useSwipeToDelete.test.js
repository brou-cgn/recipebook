import React from 'react';
import fs from 'fs';
import path from 'path';
import { cleanup, render, screen, fireEvent, createEvent } from '@testing-library/react';
import useSwipeToDelete, { SWIPE_DELETE_MAX_OFFSET, SWIPE_DELETE_THRESHOLD } from './useSwipeToDelete';

function Zeile(props) {
  const { offset, isDeleteVisible, handlers } = useSwipeToDelete(props);
  return <div data-testid="zeile" data-offset={offset} data-offen={isDeleteVisible} {...handlers} />;
}

const zeile = () => screen.getByTestId('zeile');
const finger = (x, y) => ({ touches: [{ clientX: x, clientY: y }] });
/** Wischt vom Startpunkt aus über die Punkte; ohne `loslassen` bleibt der Finger liegen */
const wische = (punkte, loslassen = true) => {
  fireEvent.touchStart(zeile(), finger(300, 100));
  punkte.forEach(([dx, dy]) => fireEvent.touchMove(zeile(), finger(300 + dx, 100 + dy)));
  if (loslassen) fireEvent.touchEnd(zeile());
};

describe('useSwipeToDelete', () => {
  test('ab der Schwelle bleibt die Aktion offen, davor federt die Zeile zurück', () => {
    render(<Zeile />);
    wische([[-20, 0], [-(SWIPE_DELETE_THRESHOLD - 1), 0]]);
    expect(zeile()).toHaveAttribute('data-offen', 'false');
    expect(zeile()).toHaveAttribute('data-offset', '0');
    wische([[-20, 0], [-SWIPE_DELETE_THRESHOLD, 0]]);
    expect(zeile()).toHaveAttribute('data-offen', 'true');
    expect(zeile()).toHaveAttribute('data-offset', String(-SWIPE_DELETE_MAX_OFFSET));
  });

  test('weiter als die Klemmung geht die Zeile nicht mit; AGENTS.md und CLAUDE.md nennen dieselben Werte (Tech-Check DOC5)', () => {
    render(<Zeile />);
    wische([[-20, 0], [-250, 0]], false);
    expect(zeile()).toHaveAttribute('data-offset', String(-SWIPE_DELETE_MAX_OFFSET));
    for (const datei of ['AGENTS.md', 'CLAUDE.md']) {
      const text = fs.readFileSync(path.join(process.cwd(), datei), 'utf8');
      expect(text).toMatch(new RegExp(`chwelle ${SWIPE_DELETE_THRESHOLD} px`));
      expect(text).toMatch(new RegExp(`max\\. ${SWIPE_DELETE_MAX_OFFSET} px Offset`));
    }
  });

  test('wer senkrecht ansetzt, rollt die Seite, auch wenn der Finger danach nach links zieht', () => {
    render(<Zeile />);
    wische([[-2, 20], [-100, 25]]);
    expect(zeile()).toHaveAttribute('data-offen', 'false');
    expect(zeile()).toHaveAttribute('data-offset', '0');
  });

  test('die wischbare Fläche trägt das Attribut, das die Seite festhält; gesperrt nicht (Tech-Check M20)', () => {
    const { rerender } = render(<Zeile />);
    expect(zeile()).toHaveAttribute('data-wischbar');
    rerender(<Zeile disabled />);
    expect(zeile()).not.toHaveAttribute('data-wischbar');
    const css = fs.readFileSync(path.join(__dirname, 'useSwipeToDelete.css'), 'utf8');
    expect(css).toMatch(/\[data-wischbar\] \{\s*touch-action: pan-y pinch-zoom;\s*\}/);
  });

  test('ruft kein preventDefault: In den passiven Handlern von React bliebe es ohne Wirkung und meldete sich in der Konsole', () => {
    render(<Zeile />);
    fireEvent.touchStart(zeile(), finger(300, 100));
    const bewegung = createEvent.touchMove(zeile(), { ...finger(200, 100), cancelable: true });
    fireEvent(zeile(), bewegung);
    expect(bewegung.defaultPrevented).toBe(false);
    expect(zeile()).toHaveAttribute('data-offset', String(-SWIPE_DELETE_MAX_OFFSET));
  });

  describe('mit der Maus (`mouse`)', () => {
    /** Zieht mit gedrückter Taste nach links; der Klick am Ende kommt vom Browser */
    const ziehe = (dx, button = 0) => {
      fireEvent.mouseDown(zeile(), { clientX: 300, clientY: 100, button });
      fireEvent.mouseMove(window, { clientX: 300 + dx, clientY: 100 });
      fireEvent.mouseUp(window);
      fireEvent.click(zeile(), { detail: 1 });
    };
    const mitKlick = (props) => {
      const onKlick = jest.fn();
      render(<div onClick={onKlick}><Zeile {...props} /></div>);
      return onKlick;
    };

    test('zieht sie die Zeile auf, und der Klick am Ende löst nichts aus', () => {
      const onKlick = mitKlick({ mouse: true });
      ziehe(-SWIPE_DELETE_THRESHOLD);
      expect(zeile()).toHaveAttribute('data-offen', 'true');
      expect(onKlick).not.toHaveBeenCalled();
      ziehe(0); // Klick daneben: schließt nur
      expect(zeile()).toHaveAttribute('data-offen', 'false');
      expect(onKlick).not.toHaveBeenCalled();
      ziehe(0);
      expect(onKlick).toHaveBeenCalledTimes(1);
    });

    test('nur mit der linken Taste, und ohne `mouse` gar nicht', () => {
      mitKlick({ mouse: true });
      ziehe(-100, 2);
      expect(zeile()).toHaveAttribute('data-offen', 'false');
      cleanup();
      const onKlick = mitKlick({});
      ziehe(-100);
      expect(zeile()).toHaveAttribute('data-offen', 'false');
      expect(onKlick).toHaveBeenCalledTimes(1);
    });
  });

  // Wer nur einzelne Handler übernimmt, verliert das Attribut, und die Seite läuft beim Wischen wieder mit
  test('jede Zeile nimmt `handlers` ganz', () => {
    const src = path.join(process.cwd(), 'src');
    const dateien = fs.readdirSync(src, { recursive: true }).filter((datei) => /\.js$/.test(datei) && !/\.test\.js$/.test(datei));
    const ohne = dateien.filter((datei) => {
      const code = fs.readFileSync(path.join(src, datei), 'utf8');
      return /useSwipeToDelete\(/.test(code) && !/export default function useSwipeToDelete/.test(code)
        && (code.match(/= useSwipeToDelete\(/g) || []).length > (code.match(/\{\.\.\.(\(\w+ \? |zusammen\(.+, )?handlers/g) || []).length;
    });
    expect(ohne).toEqual([]);
  });
});
