import { render, fireEvent, act, screen } from '@testing-library/react';
import useLangerDruck, { LANGER_DRUCK_MS } from './useLangerDruck';

function Liste({ onLangerDruck, onWahl }) {
  const langerDruck = useLangerDruck(onLangerDruck);
  return (
    <ul>
      {['a', 'b'].map((id) => (
        <li
          key={id}
          data-testid={id}
          {...langerDruck.binden(id)}
          onClick={() => {
            if (langerDruck.klickVerbraucht()) return;
            onWahl(id);
          }}
        >
          {id}
        </li>
      ))}
    </ul>
  );
}

const beruehre = (el, x = 10, y = 10) => fireEvent.touchStart(el, { touches: [{ clientX: x, clientY: y }] });

describe('useLangerDruck', () => {
  let onLangerDruck;
  let onWahl;

  beforeEach(() => {
    jest.useFakeTimers();
    onLangerDruck = jest.fn();
    onWahl = jest.fn();
    render(<Liste onLangerDruck={onLangerDruck} onWahl={onWahl} />);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('löst nach der Haltezeit mit Eintrag und Lage der Zeile aus', () => {
    beruehre(screen.getByTestId('a'));
    act(() => { jest.advanceTimersByTime(LANGER_DRUCK_MS - 1); });
    expect(onLangerDruck).not.toHaveBeenCalled();

    act(() => { jest.advanceTimersByTime(1); });
    expect(onLangerDruck).toHaveBeenCalledTimes(1);
    expect(onLangerDruck.mock.calls[0][0]).toBe('a');
    expect(onLangerDruck.mock.calls[0][1]).toHaveProperty('rect');
  });

  test('ein kurzer Tipp wählt die Zeile wie bisher', () => {
    const zeile = screen.getByTestId('b');
    beruehre(zeile);
    act(() => { jest.advanceTimersByTime(100); });
    fireEvent.touchEnd(zeile);
    fireEvent.click(zeile);

    expect(onLangerDruck).not.toHaveBeenCalled();
    expect(onWahl).toHaveBeenCalledWith('b');
  });

  test('verschluckt den Klick nach dem langen Druck, der nächste Tipp gilt wieder', () => {
    const zeile = screen.getByTestId('a');
    beruehre(zeile);
    act(() => { jest.advanceTimersByTime(LANGER_DRUCK_MS); });
    const nichtAbgebrochen = fireEvent.touchEnd(zeile);
    fireEvent.click(zeile);

    expect(nichtAbgebrochen).toBe(false);
    expect(onWahl).not.toHaveBeenCalled();

    beruehre(zeile);
    fireEvent.touchEnd(zeile);
    fireEvent.click(zeile);
    expect(onWahl).toHaveBeenCalledWith('a');
  });

  test('Bewegung über die Toleranz (Scrollen) bricht ab, kleines Zittern nicht', () => {
    const zeile = screen.getByTestId('a');
    beruehre(zeile);
    fireEvent.touchMove(zeile, { touches: [{ clientX: 14, clientY: 15 }] });
    act(() => { jest.advanceTimersByTime(LANGER_DRUCK_MS); });
    expect(onLangerDruck).toHaveBeenCalledTimes(1);

    beruehre(zeile);
    fireEvent.touchMove(zeile, { touches: [{ clientX: 10, clientY: 30 }] });
    act(() => { jest.advanceTimersByTime(LANGER_DRUCK_MS); });
    expect(onLangerDruck).toHaveBeenCalledTimes(1);
  });

  test('zwei Finger (Zoomen) lösen nicht aus', () => {
    fireEvent.touchStart(screen.getByTestId('a'), {
      touches: [{ clientX: 10, clientY: 10 }, { clientX: 50, clientY: 50 }],
    });
    act(() => { jest.advanceTimersByTime(LANGER_DRUCK_MS * 2); });
    expect(onLangerDruck).not.toHaveBeenCalled();
  });

  test('Rechtsklick öffnet sofort und unterdrückt das Browser-Menü; ein Linksklick danach wählt', () => {
    const zeile = screen.getByTestId('b');
    const nichtAbgebrochen = fireEvent.contextMenu(zeile);
    expect(nichtAbgebrochen).toBe(false);
    expect(onLangerDruck).toHaveBeenCalledWith('b', expect.any(Object));

    fireEvent.mouseDown(zeile, { button: 0 });
    fireEvent.click(zeile);
    expect(onWahl).toHaveBeenCalledWith('b');
  });

  test('Android: Kontextmenü während desselben langen Drucks öffnet nicht ein zweites Mal', () => {
    const zeile = screen.getByTestId('a');
    beruehre(zeile);
    act(() => { jest.advanceTimersByTime(LANGER_DRUCK_MS); });
    fireEvent.contextMenu(zeile);
    fireEvent.touchEnd(zeile);

    expect(onLangerDruck).toHaveBeenCalledTimes(1);
  });

  test('Android: kommt das Kontextmenü vor der Haltezeit, öffnet es genau einmal', () => {
    const zeile = screen.getByTestId('a');
    beruehre(zeile);
    act(() => { jest.advanceTimersByTime(LANGER_DRUCK_MS - 50); });
    fireEvent.contextMenu(zeile);
    act(() => { jest.advanceTimersByTime(200); });
    fireEvent.touchEnd(zeile);

    expect(onLangerDruck).toHaveBeenCalledTimes(1);
  });
});
