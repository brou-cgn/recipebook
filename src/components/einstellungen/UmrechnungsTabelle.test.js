import { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import UmrechnungsTabelle from './UmrechnungsTabelle';

let stand;
let rueckgaengig;
function Buehne() {
  const [werte, setWerte] = useState({
    conversionTable: [
      { id: 'z', ingredient: 'Zucker', unit: 'EL', grams: '12', milliliters: '' },
      { id: 'm', ingredient: 'Mehl', unit: 'TL', grams: '', milliliters: '' },
    ],
  });
  stand = werte.conversionTable;
  return <UmrechnungsTabelle werte={werte} setWerte={setWerte} meldeGeloescht={({ undo }) => { rueckgaengig = undo; }} />;
}
const zutaten = () => [...document.querySelectorAll('tbody tr:not(.conversion-table-new-row) td:first-child input')].map((feld) => feld.value);

beforeEach(() => render(<Buehne />));

test('steht nach Zutat sortiert und hebt Zeilen ohne Wert hervor', () => {
  expect(zutaten()).toEqual(['Mehl', 'Zucker']);
  expect(screen.getByDisplayValue('Mehl').closest('tr')).toHaveClass('conversion-row-no-values');
  expect(screen.getByDisplayValue('Zucker').closest('tr')).not.toHaveClass('conversion-row-no-values');
});

test('eine neue Zeile braucht Zutat und Einheit; Enter legt sie aus jedem Feld an', () => {
  const zutat = screen.getByPlaceholderText('Zutat...');
  fireEvent.change(zutat, { target: { value: ' Öl ' } });
  fireEvent.keyDown(zutat, { key: 'Enter' });
  expect(stand).toHaveLength(2);

  fireEvent.change(screen.getByPlaceholderText('Einheit...'), { target: { value: 'EL' } });
  fireEvent.keyDown(zutat, { key: 'Enter' });
  expect(stand.at(-1)).toEqual({ id: expect.stringMatching(/^oel-el-\d+$/), ingredient: 'Öl', unit: 'EL', grams: '', milliliters: '' });
  expect(zutat).toHaveValue('');
});

test('Rückgängig setzt einen gelöschten Eintrag wieder an seine Stelle in der Liste', () => {
  fireEvent.click(screen.getByRole('button', { name: 'Zucker (EL) entfernen' }));
  expect(stand.map(({ id }) => id)).toEqual(['m']);
  act(() => rueckgaengig());
  expect(stand.map(({ id }) => id)).toEqual(['z', 'm']);
});
