import { useState } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import EinheitenTabelle from './EinheitenTabelle';

const WERTE = {
  units: ['g', 'ml'],
  portionUnits: [{ id: 'teller', singular: 'Teller', plural: 'Teller' }],
  packageUnits: [{ id: 'dose', singular: 'Dose', plural: 'Dosen' }],
  drinkUnits: [],
};

let stand;
let rueckgaengig;
function Buehne() {
  const [werte, setWerte] = useState(WERTE);
  stand = werte;
  return <EinheitenTabelle werte={werte} setWerte={setWerte} meldeGeloescht={({ undo }) => { rueckgaengig = undo; }} />;
}
const zeile = (name) => screen.getByRole('textbox', { name: `Name (Singular) – ${name}` }).closest('.ut-row');
const legeAn = (art, singular, plural = '') => {
  fireEvent.change(screen.getByLabelText('Neue Einheit – Art'), { target: { value: art } });
  fireEvent.change(screen.getByLabelText('Neue Einheit – Singular'), { target: { value: singular } });
  fireEvent.change(screen.getByLabelText('Neue Einheit – Plural'), { target: { value: plural } });
  fireEvent.click(screen.getByRole('button', { name: 'Hinzufügen' }));
};

beforeEach(() => render(<Buehne />));

test('zeigt alle vier Listen in einer Tabelle; Maßeinheiten haben keinen Plural', () => {
  expect(screen.getAllByRole('textbox', { name: /^Name \(Singular\)/ }).map((feld) => feld.value)).toEqual(['g', 'ml', 'Teller', 'Dose']);
  expect(within(zeile('g')).getByLabelText('Name (Plural) – g')).toBeDisabled();
  expect(within(zeile('Dose')).getByLabelText('Name (Plural) – Dose')).toHaveValue('Dosen');
});

test('legt eine Einheit in der Liste ihrer Art an, doppelte und halbe nicht', () => {
  legeAn('package', ' Flasche ', 'Flaschen');
  expect(stand.packageUnits.at(-1)).toEqual({ id: 'flasche', singular: 'Flasche', plural: 'Flaschen' });
  expect(screen.getByLabelText('Neue Einheit – Singular')).toHaveValue('');
  expect(screen.getByLabelText('Neue Einheit – Art')).toHaveValue('package');

  legeAn('package', 'Dose', 'Dosen');
  legeAn('drink', 'Schluck');
  legeAn('unit', 'ml');
  expect(stand).toMatchObject({ units: ['g', 'ml'], drinkUnits: [] });
  expect(stand.packageUnits).toHaveLength(2);
});

test('ändert Texte an Ort und Stelle', () => {
  fireEvent.change(within(zeile('ml')).getByLabelText('Name (Singular) – ml'), { target: { value: 'cl' } });
  fireEvent.change(within(zeile('Dose')).getByLabelText('Name (Plural) – Dose'), { target: { value: 'Büchsen' } });
  expect(stand.units).toEqual(['g', 'cl']);
  expect(stand.packageUnits).toEqual([{ id: 'dose', singular: 'Dose', plural: 'Büchsen' }]);
});

test('eine andere Art verschiebt die Einheit in deren Liste', () => {
  fireEvent.change(within(zeile('Dose')).getByLabelText('Art – Dose'), { target: { value: 'drink' } });
  fireEvent.change(within(zeile('ml')).getByLabelText('Art – ml'), { target: { value: 'portion' } });
  fireEvent.change(within(zeile('Teller')).getByLabelText('Art – Teller'), { target: { value: 'unit' } });
  expect(stand).toEqual({
    units: ['g', 'Teller'],
    portionUnits: [{ id: 'ml', singular: 'ml', plural: 'ml' }],
    packageUnits: [],
    drinkUnits: [{ id: 'dose', singular: 'Dose', plural: 'Dosen' }],
  });
});

test('Rückgängig setzt eine gelöschte Einheit wieder an ihre Stelle', () => {
  fireEvent.click(within(zeile('g')).getByRole('button', { name: 'g entfernen' }));
  expect(stand.units).toEqual(['ml']);
  act(() => rueckgaengig());
  expect(stand.units).toEqual(['g', 'ml']);
});
