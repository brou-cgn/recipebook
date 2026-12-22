import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../test-utils';
import VortagSheet from './VortagSheet';

const werkzeug = {
  t: (name, werte = {}) => [name, ...Object.values(werte)].join(' '),
  dauer: (minuten) => `${minuten} min`,
  kurz: ({ id }) => id,
  titelVon: (id) => `Rezept ${id}`,
};

it('ein Schritt, den zwei Rezepte brauchen, zählt in der Summe einmal', async () => {
  const schritt = (id, minuten) => ({ kennung: id, minuten, abschnitt: { id } });
  const fond = schritt('Fond kochen', 15);
  const laden = async () => [{ id: 'a', arbeit: [schritt('Schneiden', 20), fond] }, { id: 'b', arbeit: [fond] }];
  renderWithProviders(<VortagSheet plan={null} vortag={['a']} vorbei={false} laden={laden} werkzeug={werkzeug} onUebernehmen={() => {}} onClose={() => {}} />);
  expect(await screen.findByText('vortagSumme 35 min')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('checkbox', { name: /^Rezept b/ }));
  expect(screen.getByText('vortagSumme 35 min')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('checkbox', { name: /^Rezept a/ }));
  expect(screen.getByText('vortagSumme 15 min')).toBeInTheDocument();
});

it('was nicht fertig geworden ist, fällt weg; der Rest der Auswahl bleibt', () => {
  const arbeit = (gericht, von) => ({ art: 'abschnitt', gang: 'g', gericht, abschnitt: 'x', von, bis: von + 10 });
  const rezepte = Object.fromEntries(['a', 'b', 'c'].map((id) => [id, { abschnitte: { x: { id: `Schritt ${id}`, haende: true } } }]));
  const onUebernehmen = jest.fn();
  // Von c lag am Vortag nichts, deshalb fragt das Fenster nicht danach
  const plan = { zeilen: [arbeit('a', -200), arbeit('b', -190), arbeit('c', 900)], rezepte };
  renderWithProviders(<VortagSheet plan={plan} vortag={['a', 'b', 'c']} vorbei laden={jest.fn()} werkzeug={werkzeug} onUebernehmen={onUebernehmen} onClose={() => {}} />);
  expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(2);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Rezept a Schritt a' }));
  fireEvent.click(screen.getByRole('button', { name: 'vortagUebernehmen' }));
  expect(onUebernehmen.mock.calls).toEqual([[{ vortag: ['b', 'c'], weg: ['a'] }]]);
});
