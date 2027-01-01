import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import MenuDetail from '../MenuDetail';
import folgenVon from './folgen';
import { istBereit, schritteFuer } from './seiten';

// Die Schritte suchen ihre Stellen in der echten Menüansicht: Verschwindet dort eine Markierung oder ändert das Fenster seinen Aufbau,
// fällt es hier auf und nicht erst am Handy. Nachgestellt ist nur, was die Ansicht in der Datenbank nachfragt.
jest.mock('../../firebase', () => ({ db: {}, functions: {} }));
jest.mock('../../utils/customLists', () => {
  const echt = jest.requireActual('../../utils/customLists');
  return { ...echt, getCustomLists: async () => ({ conversionTable: echt.DEFAULT_CONVERSION_TABLE }), getButtonIcons: async () => ({}) };
});
jest.mock('../../utils/userFavorites', () => ({ getUserFavorites: async () => [] }));
jest.mock('../../utils/menuFavorites', () => ({ getUserMenuFavorites: async () => [] }));
jest.mock('../../utils/menuFirestore', () => ({
  enableMenuSharing: jest.fn(async () => 'neu'), saveMenuWeinbegleitung: async () => {}, saveMenuGangZeiten: jest.fn(), saveMenuAblauf: jest.fn(),
}));
jest.mock('../../utils/ablaufprofil/laden', () => ({ ladeGeltendeProfile: async () => new Map() }));
jest.mock('../../utils/eventsFirestore', () => ({ subscribeToEvent: () => () => {}, subscribeToGuestProfiles: () => () => {} }));
jest.mock('../../utils/einkaufslistenFirestore', () => ({
  ladeEinkaufsliste: (_uid, _listeId, melde) => melde(null),
  subscribeEinkaufsliste: () => () => {},
  saveEinkaufsliste: jest.fn(),
  deleteEinkaufsliste: async () => {},
}));
jest.mock('../../utils/categoryImages', () => ({ getCategoryImages: async () => [], getImageForCategory: async () => null }));
jest.mock('../RecipeCard', () => ({ recipe }) => <span>{recipe.title}</span>);

const anna = { id: 'anna', vorname: 'Anna', nachname: 'Muster', role: 'edit' };
const recipes = [
  { id: 'suppe', title: 'Spargelsuppe', authorId: 'anna', portionen: 4, ingredients: ['500 g Spargel'], steps: ['Kochen'] },
  { id: 'reh', title: 'Reh', authorId: 'anna', portionen: 4, ingredients: ['1 kg Reh'], steps: ['Braten'] },
];
const eigenes = {
  id: 'menue', name: 'Sonntagsessen', authorId: 'anna', privat: true,
  sections: [{ name: 'Vorspeise', recipeIds: ['suppe'] }, { name: 'Hauptspeise', recipeIds: ['reh'] }],
};
const mitZeiten = { ...eigenes, gangZeiten: [{ sektionName: 'Vorspeise', beginn: 1170 }] };
const mitPlan = { ...mitZeiten, ablauf: { version: 12, zeilen: [{ gericht: 'suppe', von: 1100, bis: 1170 }], gaenge: [], rezepte: {}, hinweise: [] } };

const schritte = () => schritteFuer('menueansicht', { currentUser: anna, listen: [], menues: [] });
const texte = () => schritte().map((schritt) => schritt.text);
const schritt = (text) => schritte().find((s) => s.text === text);
const fenster = () => document.querySelector('[aria-modal="true"]');
const breite = window.innerWidth;

async function zeige(menu = eigenes, props = {}) {
  render(<MenuDetail menu={menu} recipes={recipes} currentUser={anna} allUsers={[]} onBack={() => {}} onEdit={() => {}} {...props} />);
  await act(async () => {});
}

beforeEach(() => {
  window.innerWidth = 390;
  // jsdom kennt keine Maße: Ohne sie stünde für die Einführung nichts auf der Seite
  jest.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}]);
});

afterEach(() => {
  jest.restoreAllMocks();
  window.innerWidth = breite;
});

test('am eigenen Menü ohne Uhrzeiten: alle vier Stellen, zuletzt „Ablauf planen“', async () => {
  expect(istBereit('menueansicht')).toBe(false);
  await zeige();
  expect(istBereit('menueansicht')).toBe(true);
  expect(texte()).toEqual(['menueansichtEinkauf', 'menueansichtEinkaufZu', 'menueansichtTeilen', 'menueansichtUhrzeiten', 'menueansichtPlanen']);
  expect(schritt('menueansichtEinkauf').ziel()).toBe(screen.getByRole('button', { name: 'Einkaufsliste öffnen' }));
  expect(schritt('menueansichtTeilen').ziel()).toBe(screen.getByRole('button', { name: /Teilen/ }));
  expect(schritt('menueansichtUhrzeiten').ziel()).toBe(screen.getByRole('button', { name: 'Uhrzeiten festlegen' }));
  expect(schritt('menueansichtPlanen').ziel()).toBe(screen.getByRole('button', { name: 'Ablauf planen' }));
});

test('hat ein Gang schon eine Uhrzeit, fehlt deren Schritt; gibt es einen Plan, sagt der letzte Schritt, dass man ihn ansieht', async () => {
  await zeige({ ...mitPlan, shareId: 'abc' });
  expect(texte()).toEqual(['menueansichtEinkauf', 'menueansichtEinkaufZu', 'menueansichtTeilen', 'menueansichtAnsehen']);
  expect(schritt('menueansichtAnsehen').ziel()).toBe(screen.getByRole('button', { name: 'Ablauf ansehen' }));
  // Das Menü hat schon einen Link: Teilen ist dann der Knopf, der ihn kopiert
  expect(schritt('menueansichtTeilen').ziel()).toBe(document.querySelector('.share-copy-url-button'));
});

test('die Auswahl der Portionen öffnet sich echt; der Schritt danach zeigt das Fenster selbst, und sein Kreuz schließt es', async () => {
  await zeige();
  const oeffnen = schritt('menueansichtEinkauf');
  const schliessen = schritt('menueansichtEinkaufZu');
  expect(oeffnen.erledigt()).toBe(false);
  expect(schliessen.ziel()).toBeNull();

  fireEvent.click(oeffnen.ziel());
  await waitFor(() => expect(oeffnen.erledigt()).toBe(true));
  expect(fenster()).toHaveTextContent('Portionen für Einkaufsliste');
  // Das Fenster gehört zum Schritt: Die Einführung tritt davor nicht zurück
  expect(fenster().matches(schliessen.fenster)).toBe(true);
  // Hell und scharf steht das ganze Fenster da (R12); bedienen lässt sich darin nur das Kreuz, und es trägt den Ring
  expect(schliessen.ziel()).toBe(fenster());
  const kreuz = schliessen.bedienbar(schliessen.ziel());
  expect(kreuz).toBe(within(fenster()).getByRole('button', { name: 'Portionsauswahl schließen' }));
  expect(schliessen).toMatchObject({ ereignis: 'click', ring: true, ohneNachklang: true });

  fireEvent.click(kreuz);
  await waitFor(() => expect(fenster()).toBeNull());
  // Eine Liste entsteht dabei nicht
  expect(document.querySelector('.shopping-list-modal')).toBeNull();
});

test.each([
  ['menueansichtTeilen', eigenes],
  ['menueansichtUhrzeiten', eigenes],
  ['menueansichtPlanen', eigenes],
  ['menueansichtAnsehen', mitPlan],
])('%s: Der Tipp zählt nur', async (text, menu) => {
  await zeige(menu);
  const s = schritt(text);
  expect(s).toMatchObject({ ereignis: 'click', ohneWirkung: true });
  expect(s.verlaesst).toBeUndefined();
});

test.each([
  ['an einem fremden Menü, auch wenn man dort den Ablauf ansehen kann', { ...mitPlan, authorId: 'mia', privat: false }, anna],
  ['wer nur lesen darf, auch am eigenen', eigenes, { ...anna, role: 'read' }],
  ['an einem Menü ohne Gang: Dort gibt es keinen Ablauf', { ...eigenes, sections: [{ name: 'Drinks', recipeIds: [], drinkIds: [] }] }, anna],
])('kein Schritt: %s', async (_wo, menu, currentUser) => {
  await zeige(menu, { currentUser });
  expect(istBereit('menueansicht')).toBe(true);
  expect(texte()).toEqual([]);
});

test('eine Folge, und sie heißt wie die Seite', () => {
  expect(folgenVon('menueansicht')).toEqual(['menueansicht']);
});
