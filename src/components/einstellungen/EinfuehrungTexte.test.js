import { fireEvent, render, screen, within } from '@testing-library/react';
import EinfuehrungTexte from './EinfuehrungTexte';
import SEITEN, { alleSchritte } from '../einfuehrung/seiten';
import bereicheTexte from '../../i18n/texte/bereiche';
import einfuehrungTexte from '../../i18n/texte/einfuehrung';

// Die Küche hat hier neben ihrer eigenen Folge eine weitere, zu einer später dazugekommenen Funktion (regeln.md R8)
jest.mock('../einfuehrung/folgen', () => ({
  __esModule: true,
  default: (seite) => (seite === 'kueche' ? ['kueche', 'kueche-neu'] : [seite]),
}));
jest.mock('../einfuehrung/kueche', () => ({
  __esModule: true,
  default: { bereich: 'kueche', schritte: [{ text: 'kuecheKarussell' }], folgen: { 'kueche-neu': [{ text: 'kuecheLeiste' }] } },
}));

const seite = (name) => screen.getByText(name).closest('details');
const schritt = (name, nummer) => within(seite(name)).getByRole('group', { name: `Schritt ${nummer}` });

test('je Seite ihre Schritte, je Schritt ein Feld je Sprache; im leeren Feld steht die Vorgabe der App', () => {
  render(<EinfuehrungTexte texte={{}} onChange={() => {}} />);

  const erster = schritt('Kochbuch', 1);
  expect(within(erster).getByLabelText('Deutsch')).toHaveValue('');
  expect(within(erster).getByLabelText('Deutsch')).toHaveAttribute('placeholder', 'Tippe auf „{name}“, um das Kochbuch neu zu sortieren.');
  expect(within(erster).getByLabelText('Englisch')).toHaveAttribute('placeholder', 'Tap “{name}” to sort the cookbook differently.');
  expect(within(erster).getByLabelText('Französisch')).toHaveAttribute('lang', 'fr');
  expect(seite('Kochbuch')).toHaveTextContent('6 Schritte');
  expect(seite('Kochbuch')).not.toHaveTextContent('geändert');
});

test('ein eigener Satz steht im Feld, und die Seite sagt, wie viele Schritte geändert sind', () => {
  render(<EinfuehrungTexte texte={{ kochbuchSuche: { de: 'Hier findest du jedes Rezept.' }, kochbuchFilter: { en: '  ' } }} onChange={() => {}} />);

  expect(within(schritt('Kochbuch', 5)).getByLabelText('Deutsch')).toHaveValue('Hier findest du jedes Rezept.');
  expect(seite('Kochbuch')).toHaveTextContent('6 Schritte, 1 geändert');
  // Die Vorgabe steht nicht mehr im Feld; darunter bleibt lesbar, was der Schritt ohne eigenen Satz sagt
  expect(schritt('Kochbuch', 5)).toHaveTextContent('Vorgabe: Tippe auf das Such-Symbol, um zu suchen und zu filtern.');
  expect(within(seite('Kochbuch')).getAllByText(/^Vorgabe:/)).toHaveLength(1);
});

test('eine Eingabe meldet alle eigenen Sätze; die der anderen Schritte und Sprachen bleiben', () => {
  const onChange = jest.fn();
  const texte = { kochbuchSuche: { de: 'Hier findest du jedes Rezept.' } };
  render(<EinfuehrungTexte texte={texte} onChange={onChange} />);

  fireEvent.change(within(schritt('Kochbuch', 5)).getByLabelText('Englisch'), { target: { value: 'Find every recipe here.' } });
  expect(onChange).toHaveBeenLastCalledWith({ kochbuchSuche: { de: 'Hier findest du jedes Rezept.', en: 'Find every recipe here.' } });

  fireEvent.change(within(schritt('Kochbuch', 1)).getByLabelText('Deutsch'), { target: { value: 'Sortiere mit „{name}“.' } });
  expect(onChange).toHaveBeenLastCalledWith({ ...texte, kochbuchSortieren: { de: 'Sortiere mit „{name}“.' } });
});

test('jede Seite mit einer Einführung steht da, mit ihrem Namen aus der App und einer Vorgabe je Schritt und Sprache', () => {
  render(<EinfuehrungTexte texte={{}} onChange={() => {}} />);

  Object.entries(SEITEN).forEach(([name, { bereich }]) => {
    const schritte = alleSchritte(name);
    expect(bereicheTexte.de[bereich]).toBeTruthy();
    expect(within(seite(bereicheTexte.de[bereich])).getAllByRole('group')).toHaveLength(schritte.length);
    schritte.forEach(({ text }) => ['de', 'en', 'fr'].forEach((sprache) => expect(einfuehrungTexte[sprache][text]).toBeTruthy()));
  });
});

test('die Sätze einer weiteren Folge stehen bei ihrer Seite, nach denen der Seite selbst', () => {
  render(<EinfuehrungTexte texte={{ kuecheLeiste: { de: 'Neu: die Leiste.' } }} onChange={() => {}} />);

  expect(seite('Küche')).toHaveTextContent('2 Schritte, 1 geändert');
  expect(within(schritt('Küche', 1)).getByLabelText('Deutsch')).toHaveAttribute('placeholder', 'Wische nach links, um mehr Rezepte zu sehen.');
  expect(within(schritt('Küche', 2)).getByLabelText('Deutsch')).toHaveValue('Neu: die Leiste.');
});
