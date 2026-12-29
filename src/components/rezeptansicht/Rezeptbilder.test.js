import { fireEvent, render, screen } from '@testing-library/react';
import Rezeptbilder from './Rezeptbilder';

const mockIcons = {
  cookingMode: 'Topf', cookingModeDefaultImg: 'Topf Kategorie', closeButton: 'x', closeButtonDefaultImg: 'x Kategorie',
};
jest.mock('../../hooks/useButtonIcons', () => () => ({ icons: mockIcons, icon: (key) => mockIcons[key] }));
jest.mock('../../utils/customLists', () => ({ getEffectiveIcon: (icons, key) => `${icons[key]} hell` }));

const zeige = (props) => render(<Rezeptbilder bilder={[]} titel="Linsensuppe" {...props} />);
const kochmodus = () => screen.getByRole('button', { name: 'Kochmodus aktivieren' });
const schliessen = () => screen.queryByTitle('Zurück');

test('ohne Bild stehen Kochmodus und Schließen trotzdem da, auf dem Handy ist das der einzige Weg zurück (Tech-Check P75)', () => {
  const onKochmodus = jest.fn();
  const onSchliessen = jest.fn();
  zeige({ onKochmodus, onSchliessen });
  expect(screen.queryByRole('img')).toBeNull();
  fireEvent.click(kochmodus());
  fireEvent.click(schliessen());
  expect(onKochmodus).toHaveBeenCalledTimes(1);
  expect(onSchliessen).toHaveBeenCalledTimes(1);
});

test('ohne Bild auf dem Tablet quer nur der Kochmodus, am Rechner nichts: Schließen steht dort in der Kopfleiste', () => {
  const { container, rerender } = zeige({ onKochmodus: () => {} });
  expect(kochmodus()).toBeInTheDocument();
  expect(schliessen()).toBeNull();
  rerender(<Rezeptbilder bilder={[]} titel="Linsensuppe" />);
  expect(container).toBeEmptyDOMElement();
});

test.each([
  ['ohne Bild', [], 'Topf', 'x'],
  ['über einem Foto', [{ url: 'foto.jpg' }], 'Topf', 'x'],
  ['über einem hellen Foto', [{ url: 'foto.jpg', imageBrightness: { isBright: true } }], 'Topf Kategorie hell', 'x Kategorie hell'],
  ['über einem Kategoriebild', [{ url: 'kategorie.jpg', kategoriebild: true }], 'Topf Kategorie', 'x Kategorie'],
])('Symbole %s', (_, bilder, topf, kreuz) => {
  zeige({ bilder, onKochmodus: () => {}, onSchliessen: () => {} });
  expect(kochmodus()).toHaveTextContent(new RegExp(`^${topf}$`));
  expect(schliessen()).toHaveTextContent(new RegExp(`^${kreuz}$`));
});
