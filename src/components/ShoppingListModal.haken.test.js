import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import ShoppingListModal from './ShoppingListModal';
import { fingerabdruckVon, schluesselJeZeile } from '../utils/einkaufsliste';
import { deleteEinkaufsliste, saveEinkaufsliste, subscribeEinkaufsliste } from '../utils/einkaufslistenFirestore';
import { subscribeVorrat } from '../utils/vorratFirestore';

jest.mock('firebase/firestore', () => jest.requireActual('../../config/jest/leereDatenbank'));
jest.mock('../utils/customLists', () => ({
  ...jest.requireActual('../utils/customLists'),
  getCommonAdjectives: () => Promise.resolve({ temperature: [], state: [], sizing: [], protected: [] }),
  getIgnoredTerms: () => Promise.resolve([]),
}));
jest.mock('../utils/vorratFirestore', () => ({ saveVorrat: jest.fn(), subscribeVorrat: jest.fn() }));
jest.mock('../utils/einkaufslistenFirestore', () => ({
  subscribeEinkaufsliste: jest.fn(), saveEinkaufsliste: jest.fn(), deleteEinkaufsliste: jest.fn(),
}));

const zeile = (text, ...ingredientIDs) => ({ text, ingredientIDs });
const MARONEN = zeile('600 g Maronen', 'marone');
const BUTTER = zeile('50 g Butter', 'butter');
const SALZ = zeile('Salz', 'salz');
const LISTE = [MARONEN, SALZ, BUTTER];
const TAG = 24 * 60 * 60 * 1000;

const abdruck = (zeilen) => fingerabdruckVon(schluesselJeZeile(zeilen));
const gemerkt = (extra = {}) => ({
  fingerabdruck: abdruck(LISTE), haken: [], geholt: [], geaendertAmMs: Date.now(), ...extra,
});

let melde;
const zeige = (props = {}) => render(
  <ShoppingListModal items={LISTE} title="Menü" onClose={() => {}} person="user-1" listeId="menue_1" {...props} />
);
const geladen = (stand) => act(() => melde(stand));
const tippe = (name) => fireEvent.click(screen.getByRole('checkbox', { name }));
const abgehakt = () => screen.getAllByRole('checkbox').filter((box) => box.checked).map((box) => box.getAttribute('aria-label'));
const zuletztGespeichert = () => {
  const [uid, listeId, { haken, geholt }] = saveEinkaufsliste.mock.calls.at(-1);
  return { uid, listeId, haken, geholt };
};

beforeEach(() => {
  subscribeVorrat.mockImplementation((_uid, callback) => { callback(['salz']); return () => {}; });
  subscribeEinkaufsliste.mockImplementation((_uid, _listeId, callback) => { melde = callback; return () => {}; });
  saveEinkaufsliste.mockResolvedValue(undefined);
  deleteEinkaufsliste.mockResolvedValue(undefined);
});

describe('Haken merken', () => {
  test('ein Haken wird je Person und Liste gespeichert', () => {
    zeige();
    geladen(null);
    tippe('50 g Butter');
    expect(zuletztGespeichert()).toEqual({ uid: 'user-1', listeId: 'menue_1', haken: ['1|50 g Butter'], geholt: [] });
    expect(saveEinkaufsliste.mock.calls[0][2].fingerabdruck).toBe(abdruck(LISTE));
  });

  test('gemerkte Haken und zurückgeholte Zutaten sind beim nächsten Öffnen wieder da', () => {
    zeige();
    geladen(gemerkt({ haken: ['1|600 g Maronen'], geholt: ['1|Salz'] }));
    expect(abgehakt()).toEqual(['600 g Maronen']);
    expect(screen.getByText('diesmal kaufen')).toBeInTheDocument();
    expect(screen.getByText('1 / 3 erledigt')).toBeInTheDocument();
    expect(saveEinkaufsliste).not.toHaveBeenCalled();
  });

  test('ändert sich die Liste, sind die Haken weg; andere Reihenfolge ändert nichts', () => {
    const { unmount } = zeige({ items: [zeile('900 g Maronen', 'marone'), SALZ, BUTTER] });
    geladen(gemerkt({ haken: ['1|50 g Butter'] }));
    expect(abgehakt()).toEqual([]);
    unmount();
    zeige({ items: [BUTTER, SALZ, MARONEN] });
    geladen(gemerkt({ haken: ['1|50 g Butter'] }));
    expect(abgehakt()).toEqual(['50 g Butter']);
  });

  test('alles abgehakt: erledigt, die Haken werden vergessen; Zurücknehmen merkt sie wieder', () => {
    zeige();
    geladen(null);
    tippe('600 g Maronen');
    expect(deleteEinkaufsliste).not.toHaveBeenCalled();
    tippe('50 g Butter');
    // Salz steht im Vorrat und zählt nicht zur Liste
    expect(screen.getByText('2 / 2 erledigt')).toBeInTheDocument();
    expect(deleteEinkaufsliste).toHaveBeenCalledWith('user-1', 'menue_1');
    tippe('50 g Butter');
    expect(zuletztGespeichert().haken).toEqual(['1|600 g Maronen']);
  });

  test('„Zurücksetzen“ vergisst die Haken, eine zurückgeholte Zutat bleibt auf der Liste', () => {
    zeige();
    geladen(gemerkt({ haken: ['1|600 g Maronen'], geholt: ['1|Salz'] }));
    fireEvent.click(screen.getByText('Zurücksetzen'));
    expect(abgehakt()).toEqual([]);
    expect(zuletztGespeichert()).toMatchObject({ haken: [], geholt: ['1|Salz'] });
    expect(screen.getByRole('checkbox', { name: 'Salz' })).toBeInTheDocument();
  });

  test('„Zurücksetzen“ ohne zurückgeholte Zutat löscht den gemerkten Stand', () => {
    zeige();
    geladen(gemerkt({ haken: ['1|600 g Maronen'] }));
    fireEvent.click(screen.getByText('Zurücksetzen'));
    expect(deleteEinkaufsliste).toHaveBeenCalledWith('user-1', 'menue_1');
    expect(saveEinkaufsliste).not.toHaveBeenCalled();
  });

  test('Haken von einem früheren Tag nennen ihr Datum, bis jemand etwas ändert', () => {
    zeige();
    geladen(gemerkt({ haken: ['1|50 g Butter'], geaendertAmMs: Date.now() }));
    expect(screen.queryByText(/Haken vom/)).not.toBeInTheDocument();
    geladen(gemerkt({ haken: ['1|50 g Butter'], geaendertAmMs: Date.now() - 3 * TAG }));
    expect(screen.getByText(/^Haken vom \d+\. \S+$/)).toBeInTheDocument();
    tippe('600 g Maronen');
    expect(screen.queryByText(/Haken vom/)).not.toBeInTheDocument();
  });

  test('bis zur ersten eigenen Änderung folgt die Liste einem zweiten Gerät, danach nicht mehr', () => {
    zeige();
    geladen(gemerkt({ haken: ['1|50 g Butter'] }));
    geladen(gemerkt({ haken: ['1|50 g Butter', '1|600 g Maronen'] }));
    expect(abgehakt()).toEqual(['600 g Maronen', '50 g Butter']);
    tippe('600 g Maronen');
    geladen(gemerkt({ haken: [] }));
    expect(abgehakt()).toEqual(['50 g Butter']);
  });

  test('schon getippt, bevor der gemerkte Stand da ist: beides gilt, nichts wird vorher überschrieben', () => {
    zeige();
    tippe('50 g Butter');
    expect(saveEinkaufsliste).not.toHaveBeenCalled();
    geladen(gemerkt({ geholt: ['1|Salz'] }));
    expect(abgehakt()).toEqual(['50 g Butter']);
    expect(zuletztGespeichert()).toMatchObject({ haken: ['1|50 g Butter'], geholt: ['1|Salz'] });
  });

  test('gleiche Zeilen (Weg „Liste“) haben je einen eigenen Haken', () => {
    zeige({ items: [BUTTER, MARONEN, BUTTER] });
    geladen(null);
    fireEvent.click(screen.getAllByRole('checkbox', { name: '50 g Butter' })[1]);
    expect(abgehakt()).toEqual(['50 g Butter']);
    expect(zuletztGespeichert().haken).toEqual(['2|50 g Butter']);
  });

  test('eine bearbeitete Zeile behält ihren Haken unter dem ursprünglichen Text', () => {
    zeige();
    geladen(null);
    fireEvent.click(screen.getAllByLabelText('Zutat bearbeiten')[1]);
    fireEvent.change(screen.getByDisplayValue('50 g Butter'), { target: { value: '50 g Margarine' } });
    fireEvent.keyDown(screen.getByDisplayValue('50 g Margarine'), { key: 'Enter' });
    tippe('50 g Margarine');
    expect(zuletztGespeichert().haken).toEqual(['1|50 g Butter']);
  });

  test('ohne Person oder Liste: Haken gehen wie bisher, gemerkt wird nichts', () => {
    const { unmount } = zeige({ person: null });
    tippe('50 g Butter');
    expect(abgehakt()).toEqual(['50 g Butter']);
    unmount();
    zeige({ listeId: null });
    tippe('50 g Butter');
    expect(subscribeEinkaufsliste).not.toHaveBeenCalled();
    expect(saveEinkaufsliste).not.toHaveBeenCalled();
  });

  test('Event: merkt Haken, zieht aber keinen Vorrat ab', () => {
    zeige({ mitVorrat: false, listeId: 'event_1' });
    geladen(null);
    expect(subscribeVorrat).not.toHaveBeenCalled();
    tippe('Salz');
    expect(zuletztGespeichert()).toMatchObject({ listeId: 'event_1', haken: ['1|Salz'] });
  });
});
