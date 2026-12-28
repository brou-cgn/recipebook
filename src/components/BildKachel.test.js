import { render, screen, fireEvent } from '@testing-library/react';
import BildKachel from './BildKachel';

test('Löschknopf mit eigenem Namen steht in der Leiste unter dem Bild, neben der Angabe', () => {
  const onEntfernen = jest.fn();
  const { container } = render(
    <BildKachel src="bild.png" alt="Bild 2" entfernen="Bild 2 entfernen" onEntfernen={onEntfernen}>S2</BildKachel>
  );
  const knopf = screen.getByRole('button', { name: 'Bild 2 entfernen' });
  expect(container.querySelector('.bild-kachel-leiste')).toContainElement(knopf);
  expect(screen.getByText('S2')).toBeInTheDocument();
  fireEvent.click(knopf);
  expect(onEntfernen).toHaveBeenCalledTimes(1);
});

test('lässt sich das Bild nicht laden, bleibt die Kachel gleich groß', () => {
  render(<BildKachel src="weg.png" alt="Bild 1" entfernen="Bild 1 entfernen" onEntfernen={() => {}} />);
  fireEvent.error(screen.getByAltText('Bild 1'));
  expect(screen.getByAltText('Bild 1')).toHaveStyle({ visibility: 'hidden' });
});
