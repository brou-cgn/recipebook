import { act, fireEvent, screen } from '@testing-library/react';
import Einfuehrung from './Einfuehrung';
import { renderWithProviders } from '../../test-utils';
import { getEinfuehrungTexte } from '../../utils/onboardingSettings';

jest.mock('../../utils/onboardingSettings', () => ({ getEinfuehrungTexte: jest.fn() }));

beforeEach(() => {
  jest.useFakeTimers();
  // jsdom kennt keine Maße: Ohne sie stünde für die Einführung nichts auf der Seite
  jest.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}]);
  getEinfuehrungTexte.mockResolvedValue({});
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

// Ohne Sortier-Karussell und ohne eigene Liste bleiben Suche und Filter
const oeffne = async (onEnde = jest.fn(), oeffneSuche = jest.fn()) => {
  renderWithProviders(
    <>
      <button data-einfuehrung="suche" aria-label="Suche" onClick={oeffneSuche} />
      <Einfuehrung seite="kochbuch" currentUser={{ sortCarousel: false }} listen={[]} onEnde={onEnde} />
    </>
  );
  // Erst die eigenen Sätze aus den Einstellungen, dann der erste Schritt
  await act(async () => {});
  act(() => { jest.advanceTimersByTime(50); });
  return screen.getByRole('dialog', { name: 'Einführung' });
};

test('führt durch das Kochbuch: nur die Schritte, die es für die Rolle gibt', async () => {
  const onEnde = jest.fn();
  const oeffneSuche = jest.fn();
  const karte = await oeffne(onEnde, oeffneSuche);

  expect(karte).toHaveTextContent('Schritt 1 von 2');
  expect(karte).toHaveTextContent('Tippe auf das Such-Symbol, um zu suchen und zu filtern.');
  fireEvent.click(screen.getByRole('button', { name: 'Suche' }));
  expect(oeffneSuche).toHaveBeenCalledTimes(1);
  expect(onEnde).not.toHaveBeenCalled();
});

test('steht in den Einstellungen ein eigener Satz, zeigt der Schritt ihn statt der Vorgabe', async () => {
  getEinfuehrungTexte.mockResolvedValue({ kochbuchSuche: { de: 'Hier findest du jedes Rezept.' } });
  const karte = await oeffne();

  expect(karte).toHaveTextContent('Hier findest du jedes Rezept.');
  expect(karte).not.toHaveTextContent('Such-Symbol');
});

test('beginnt erst, wenn die eigenen Sätze geladen sind: Vorher steht nichts da, auch nicht die Vorgabe', async () => {
  let liefere;
  getEinfuehrungTexte.mockReturnValue(new Promise((fertig) => { liefere = fertig; }));
  renderWithProviders(
    <>
      <button data-einfuehrung="suche" aria-label="Suche" />
      <Einfuehrung seite="kochbuch" currentUser={{ sortCarousel: false }} listen={[]} onEnde={jest.fn()} />
    </>
  );
  await act(async () => {});
  act(() => { jest.advanceTimersByTime(500); });
  expect(screen.queryByRole('dialog', { name: 'Einführung' })).not.toBeInTheDocument();

  await act(async () => { liefere({}); });
  act(() => { jest.advanceTimersByTime(50); });
  expect(screen.getByRole('dialog', { name: 'Einführung' })).toHaveTextContent('Such-Symbol');
});
