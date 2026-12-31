import { act, fireEvent, screen } from '@testing-library/react';
import Einfuehrung from './Einfuehrung';
import { renderWithProviders } from '../../test-utils';

beforeEach(() => {
  jest.useFakeTimers();
  // jsdom kennt keine Maße: Ohne sie stünde für die Einführung nichts auf der Seite
  jest.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}]);
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test('führt durch das Kochbuch: nur die Schritte, die es für die Rolle gibt', () => {
  const onEnde = jest.fn();
  const oeffneSuche = jest.fn();
  // Ohne Sortier-Karussell und ohne eigene Liste bleiben Suche und Filter
  renderWithProviders(
    <>
      <button data-einfuehrung="suche" aria-label="Suche" onClick={oeffneSuche} />
      <Einfuehrung seite="kochbuch" currentUser={{ sortCarousel: false }} listen={[]} onEnde={onEnde} />
    </>
  );
  act(() => { jest.advanceTimersByTime(50); });

  const karte = screen.getByRole('dialog', { name: 'Einführung' });
  expect(karte).toHaveTextContent('Schritt 1 von 2');
  expect(karte).toHaveTextContent('Tippe auf das Such-Symbol, um zu suchen und zu filtern.');
  fireEvent.click(screen.getByRole('button', { name: 'Suche' }));
  expect(oeffneSuche).toHaveBeenCalledTimes(1);
  expect(onEnde).not.toHaveBeenCalled();
});
