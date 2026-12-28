import React from 'react';
import { render, screen, fireEvent, act, within, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import ShoppingListModal from './ShoppingListModal';
import { sammleZutaten, rechneZeilen } from '../utils/einkaufsliste';
import { DEFAULT_CONVERSION_TABLE } from '../utils/customLists';
import { GRUNDZUTATEN } from '../utils/vorrat';
import { saveVorrat, subscribeVorrat } from '../utils/vorratFirestore';
import { TESTMENUE } from '../utils/__fixtures__/einkaufRezepte';

jest.mock('firebase/firestore', () => jest.requireActual('../../config/jest/leereDatenbank'));
jest.mock('../utils/customLists', () => ({
  ...jest.requireActual('../utils/customLists'),
  getCommonAdjectives: () => Promise.resolve({ temperature: [], state: [], sizing: [], protected: [] }),
  getIgnoredTerms: () => Promise.resolve([]),
}));
jest.mock('../utils/vorratFirestore', () => ({ saveVorrat: jest.fn(), subscribeVorrat: jest.fn() }));

const { zeilen: MENUEZEILEN } = rechneZeilen(TESTMENUE.flatMap((r) => sammleZutaten(r)), DEFAULT_CONVERSION_TABLE);
const TEXTE = MENUEZEILEN.map((z) => z.text);

let melde;
let meldeFehler;
const zeige = (props = {}) => render(
  <ShoppingListModal items={MENUEZEILEN} title="Testmenü" onClose={() => {}} shareId="s1" person="user-1" {...props} />
);
const geladen = (zutaten) => act(() => melde(zutaten));
const liste = () => [...document.querySelectorAll('.shopping-list-item-text')].map((el) => el.textContent);
const chips = () => [...document.querySelectorAll('.vorrat-chip--holen')].map((el) => el.textContent);
const klappeAuf = () => fireEvent.click(screen.getByRole('button', { name: /Habe ich immer da \(/ }));

beforeEach(() => {
  subscribeVorrat.mockImplementation((_uid, callback, onError) => {
    melde = callback;
    meldeFehler = onError;
    return () => {};
  });
  saveVorrat.mockResolvedValue(undefined);
});

describe('Einkaufsliste mit Vorrat', () => {
  test('Testmenü: mindestens acht Zeilen kürzer, der Rest steht im Abschnitt darunter', () => {
    zeige();
    geladen(GRUNDZUTATEN);
    klappeAuf();
    expect(TEXTE.length - liste().length).toBeGreaterThanOrEqual(8);
    expect([...liste(), ...chips()].sort()).toEqual([...TEXTE].sort());
    expect(screen.getByText('0 / 34 erledigt')).toBeInTheDocument();
  });

  test('eingeklappt zeigt der Abschnitt Anzahl und Namen', () => {
    zeige();
    geladen(GRUNDZUTATEN);
    const kopf = screen.getByRole('button', { name: /Habe ich immer da \(12\)/ });
    expect(kopf).toHaveAttribute('aria-expanded', 'false');
    expect(kopf).toHaveTextContent('Salz, Pfeffer, Zucker, Gemüsebrühe, Pflanzenöl, Brauner Zucker, Muskat, Lorbeerblatt');
    expect(chips()).toEqual([]);
  });

  test('ein Tipp holt die Zeile an ihren alten Platz zurück, Rückgängig nimmt sie wieder weg', () => {
    zeige();
    geladen(GRUNDZUTATEN);
    klappeAuf();
    const vorher = liste();
    fireEvent.click(screen.getByRole('button', { name: 'Muskat auf die Liste holen' }));

    expect(liste()).toHaveLength(vorher.length + 1);
    expect(liste()).toEqual(TEXTE.filter((text) => text === 'Muskat' || vorher.includes(text)));
    expect(chips()).not.toContain('Muskat');
    expect(screen.getByText('diesmal kaufen')).toBeInTheDocument();
    expect(saveVorrat).not.toHaveBeenCalled();
    const meldung = screen.getByText('Muskat steht auf der Liste').closest('[role="status"]');

    fireEvent.click(within(meldung).getByRole('button', { name: 'Rückgängig' }));
    expect(liste()).toEqual(vorher);
    expect(chips()).toContain('Muskat');
  });

  test('solange der Vorrat lädt oder nicht lädt, ist die Liste vollständig und der Abschnitt sagt es', () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    zeige();
    expect(liste()).toEqual(TEXTE);
    expect(screen.getByText(/bis dahin ist die Liste vollständig/)).toBeInTheDocument();
    act(() => meldeFehler(new Error('permission-denied')));
    expect(liste()).toEqual(TEXTE);
    expect(screen.getByText(/Lässt sich gerade nicht laden/)).toBeInTheDocument();
    error.mockRestore();
  });

  test('ohne person gibt es keinen Abschnitt und keinen Zugriff', () => {
    zeige({ person: undefined });
    expect(liste()).toEqual(TEXTE);
    expect(screen.queryByText(/immer da/)).not.toBeInTheDocument();
    expect(subscribeVorrat).not.toHaveBeenCalled();
  });

  test('leere Liste: keine Frage nach dem Vorrat', () => {
    zeige({ items: [] });
    geladen(null);
    expect(screen.getByText('Keine Zutaten vorhanden.')).toBeInTheDocument();
    expect(screen.queryByText('Was hast du immer da?')).not.toBeInTheDocument();
  });

  test('ist alles im Vorrat, sagt die Liste das', () => {
    zeige({ items: [{ text: 'Salz', ingredientIDs: ['salz'] }] });
    geladen(['salz']);
    expect(screen.getByText('Alles davon hast du da. Es steht unten.')).toBeInTheDocument();
    expect(screen.getByTitle('Einkaufsliste an Bring! übergeben')).toBeDisabled();
  });

  test('viel Mehl bleibt auf der Liste und sagt, warum', () => {
    zeige({ items: [{ text: '820 g Mehl', ingredientIDs: ['weizenmehl'] }, { text: 'Salz', ingredientIDs: ['salz'] }] });
    geladen(['weizenmehl', 'salz']);
    expect(liste()).toEqual(['820 g Mehl']);
    expect(screen.getByText('große Menge')).toBeInTheDocument();
  });

  test('eine geänderte Zeile bleibt auf der Liste, auch wenn ihre alte Zutat zum Vorrat gehört', () => {
    zeige({ items: [{ text: 'Salz', ingredientIDs: ['salz'] }, { text: 'Pfeffer', ingredientIDs: ['pfeffer'] }] });
    fireEvent.click(screen.getAllByLabelText('Zutat bearbeiten')[0]);
    fireEvent.change(screen.getByDisplayValue('Salz'), { target: { value: 'Räuchersalz' } });
    // Der Vorrat kommt mitten in der Bearbeitung an: Die Zeile darf nicht unter den Fingern verschwinden
    geladen(['salz', 'pfeffer']);
    fireEvent.keyDown(screen.getByDisplayValue('Räuchersalz'), { key: 'Enter' });
    expect(liste()).toEqual(['Räuchersalz']);
  });
});

describe('Erstes Öffnen und Auswahl ändern', () => {
  const chip = (name) => screen.getByRole('button', { name });

  test('schlägt die 15 Grundzutaten vor; bis zur Übernahme bleibt die Liste vollständig', () => {
    zeige();
    geladen(null);
    expect(liste()).toEqual(TEXTE);
    const angewaehlt = document.querySelectorAll('.vorrat-chip--wahl[aria-pressed="true"]');
    expect(angewaehlt).toHaveLength(15);

    fireEvent.click(chip('Salz'));
    expect(chip('Salz')).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(chip('14 übernehmen'));
    expect(saveVorrat).toHaveBeenCalledWith('user-1', GRUNDZUTATEN.filter((id) => id !== 'salz'));
    expect(liste()).toEqual(expect.arrayContaining(['Salz', '6 g Salz', 'Fleur de Sel']));
    expect(liste()).not.toContain('Pfeffer');
  });

  test('„Nicht jetzt“ merkt sich das: Liste vollständig, die Auswahl bleibt erreichbar', () => {
    zeige();
    geladen(null);
    fireEvent.click(chip('Nicht jetzt'));
    expect(saveVorrat).toHaveBeenCalledWith('user-1', []);
    expect(liste()).toEqual(TEXTE);
    expect(screen.getByText('Noch nichts ausgewählt')).toBeInTheDocument();
    klappeAuf();
    fireEvent.click(chip('Auswahl ändern'));
    expect(screen.getByText('Was hast du immer da?')).toBeInTheDocument();
  });

  test('„Auswahl ändern“ zeigt den gespeicherten Stand und behält Zutaten ohne eigenen Chip', () => {
    zeige();
    geladen(['salz', 'butter']);
    klappeAuf();
    fireEvent.click(chip('Auswahl ändern'));
    expect(chip('Salz')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('Zimt')).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(chip('Zimt'));
    fireEvent.click(chip('3 übernehmen'));
    expect(saveVorrat).toHaveBeenCalledWith('user-1', ['salz', 'butter', 'zimt']);
  });

  test('Escape schließt erst die Auswahl, nicht die Liste', () => {
    const onClose = jest.fn();
    zeige({ onClose });
    geladen(['salz']);
    klappeAuf();
    fireEvent.click(chip('Auswahl ändern'));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByText('Was hast du immer da?')).not.toBeInTheDocument();
    expect(document.querySelector('.shopping-list-overlay--closing')).toBeNull();
    expect(saveVorrat).not.toHaveBeenCalled();
  });

  test('lehnt der Server die Auswahl ab, steht das da und die Liste ist wieder vollständig', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    saveVorrat.mockImplementation(() => { melde(null); return Promise.reject(new Error('permission-denied')); });
    zeige();
    geladen(null);
    fireEvent.click(chip('15 übernehmen'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Deine Auswahl ließ sich nicht speichern');
    expect(liste()).toEqual(TEXTE);
    error.mockRestore();
  });
});

describe('Bring!', () => {
  let fetchSpy;
  beforeEach(() => {
    fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true, json: () => Promise.resolve({ exportId: 'e1' }) });
    delete window.location;
    window.location = { href: '', origin: 'http://localhost' };
  });
  afterEach(() => fetchSpy.mockRestore());

  test('bekommt nur, was auf der Liste steht und nicht abgehakt ist', async () => {
    const id = (text, ...ingredientIDs) => ({ text, ingredientIDs });
    zeige({ items: [id('Salz', 'salz'), id('200 g Maronen', 'marone'), id('Muskat', 'muskat'), id('50 g Butter', 'butter')] });
    geladen(['salz', 'muskat']);
    klappeAuf();
    fireEvent.click(screen.getByRole('button', { name: 'Muskat auf die Liste holen' }));
    fireEvent.click(screen.getByRole('checkbox', { name: '50 g Butter' }));
    fireEvent.click(screen.getByTitle('Einkaufsliste an Bring! übergeben'));
    await waitFor(() => expect(fetchSpy).toHaveBeenCalled());
    expect(JSON.parse(fetchSpy.mock.calls[0][1].body).items).toEqual(['200 g Maronen', 'Muskat']);
    await waitFor(() => expect(window.location.href).toContain('getbring'));
  });
});
