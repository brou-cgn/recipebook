import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import RecipeDetail from '../RecipeDetail';
import folgenVon from './folgen';
import { istBereit, schritteFuer } from './seiten';
import { getUserFavorites } from '../../utils/userFavorites';

// Die Schritte suchen ihre Stellen im echten Kochmodus: Ändert dort eine Karte, der Timer oder die Lasche ihren Aufbau, fällt es hier
// auf und nicht erst am Handy. Nachgestellt ist nur, was die Ansicht in der Datenbank nachfragt.
jest.mock('../../firebase', () => ({ db: {}, functions: {} }));
jest.mock('../../utils/customLists', () => {
  const echt = jest.requireActual('../../utils/customLists');
  return {
    ...echt,
    getCustomLists: async () => ({ portionUnits: [], conversionTable: echt.DEFAULT_CONVERSION_TABLE }),
    getButtonIcons: async () => ({}),
    getCommonAdjectives: async () => ({ temperature: [], state: [], sizing: [], protected: [] }),
    getIgnoredTerms: async () => [],
    getAvailableUnits: async () => [],
    addMissingConversionEntries: async () => {},
  };
});
jest.mock('../../utils/seasonMatrix', () => ({ subscribeToSeasonMatrix: (melde) => { melde([]); return () => {}; } }));
jest.mock('../../utils/recipeCookDates', () => ({
  getCookDatesForRecipes: async () => [],
  subscribeCookDates: (_recipeId, melde) => { melde([]); return () => {}; },
  setCookDate: async () => {},
  deleteCookDate: async () => {},
}));
jest.mock('../../utils/recipeRatings', () => ({
  getUserRating: async () => null,
  getUserRatingData: async () => ({ rating: null, comment: null }),
  getAllRatings: async () => [],
  subscribeToRatingSummary: () => () => {},
  rateRecipe: async () => {},
  deleteRating: async () => {},
}));
jest.mock('../../contexts/NutritionReferenceContext', () => ({
  useNutritionReference: () => ({ rows: [], loading: false, reload: async () => [] }),
}));
jest.mock('../../utils/userFavorites', () => ({ getCachedUserFavorites: () => null, getUserFavorites: jest.fn() }));
jest.mock('../../utils/recipeFirestore', () => ({
  updateRecipe: async () => {}, enableRecipeSharing: async () => 'neu', resetRecipeThumbnail: async () => {},
}));
jest.mock('../../hooks/useRezeptInhalt', () => () => null);
jest.mock('../../utils/vorratFirestore', () => ({ subscribeVorrat: () => () => {}, saveVorrat: async () => {} }));
jest.mock('../../utils/printFormatsFirestore', () => ({ getPrintFormats: async () => [] }));
jest.mock('../../utils/einkaufslistenFirestore', () => ({
  ladeEinkaufsliste: (_uid, _listeId, melde) => melde(null),
  subscribeEinkaufsliste: () => () => {},
  saveEinkaufsliste: async () => {},
  deleteEinkaufsliste: async () => {},
}));
jest.mock('../FollowButton', () => () => null);
jest.mock('../AblaufPruefen', () => () => null);

const anna = { id: 'anna', vorname: 'Anna', nachname: 'Muster', role: 'edit' };
const suppe = {
  id: 'suppe',
  title: 'Spargelsuppe',
  authorId: 'anna',
  portionen: 4,
  images: [{ url: 'eins.jpg' }],
  ingredients: ['500 g Spargel', '200 ml Sahne'],
  steps: ['Spargel schälen.', 'In Brühe 20 Minuten kochen.', 'Mit Sahne pürieren.'],
};

const kontext = { currentUser: anna, listen: [], menues: [] };
const schritte = () => schritteFuer('kochmodus', kontext);
const texte = () => schritte().map((schritt) => schritt.text);
const schritt = (text) => schritte().find((s) => s.text === text);
const breite = window.innerWidth;

const karten = () => [...document.querySelectorAll('.step-card')];
const geheZu = (nummer) => fireEvent.click(screen.getByRole('button', { name: `Gehe zu Schritt ${nummer}` }));

/** Wie das Mitglied über den Knopf am Rezept; der Kochmodus lädt danach seine Symbole */
const oeffneKochmodus = () => act(async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Kochmodus aktivieren' }));
});

/** Die Rezeptansicht am Handy im Hochformat, mit `kochmodus` gleich darin */
async function zeige(recipe = suppe, { kochmodus = true } = {}) {
  render(
    <RecipeDetail
      recipe={recipe}
      currentUser={anna}
      allRecipes={[recipe]}
      publicGroupId="alle"
      onBack={() => {}}
      onEdit={() => {}}
      onCreateVersion={() => {}}
      onPublish={() => {}}
      onToggleFavorite={async (_id, favorit) => favorit}
    />
  );
  await act(async () => {});
  if (kochmodus) await oeffneKochmodus();
}

beforeEach(() => {
  getUserFavorites.mockResolvedValue([]);
  window.scrollTo = () => {};
  window.innerWidth = 390;
  window.dispatchEvent(new Event('resize'));
  // jsdom kennt keine Maße: Ohne sie stünde für die Einführung nichts auf der Seite
  jest.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}]);
});

afterEach(() => {
  jest.restoreAllMocks();
  window.innerWidth = breite;
});

test('die Seite hat eine Folge, sie heißt wie die Seite', () => {
  expect(folgenVon('kochmodus')).toEqual(['kochmodus']);
});

test('die Folge wartet, bis der Kochmodus hochkant dasteht', async () => {
  await zeige(suppe, { kochmodus: false });
  expect(istBereit('kochmodus')).toBe(false);

  await oeffneKochmodus();
  expect(istBereit('kochmodus')).toBe(true);
});

test('drei Schritte, jede Stelle steht im echten Kochmodus', async () => {
  await zeige();
  expect(texte()).toEqual(['kochmodusKarte', 'kochmodusTimer', 'kochmodusLasche']);
  expect(schritt('kochmodusKarte').ziel()).toBe(karten()[0]);
  expect(schritt('kochmodusTimer').ziel()).toBe(screen.getByRole('button', { name: 'Timer für 20 Minuten starten' }));
  expect(schritt('kochmodusLasche').ziel()).toContainElement(screen.getByRole('button', { name: 'Kochmodus beenden' }));
});

test('der Wisch ist echt: Erledigt ist er, sobald eine andere Karte vorn steht, und der Rahmen liegt dann um sie', async () => {
  await zeige();
  const wischen = schritt('kochmodusKarte');
  expect(wischen).toMatchObject({ geste: 'wischen', richtung: 'links' });
  const erste = wischen.ziel();
  // Den Wisch bekommt die Spur, in der die Karten rollen: Die Scroll-Sperre der Dialoge lässt nur wischen, was zur Stelle gehört
  expect(wischen.bedienbar(erste)).toBe(document.querySelector('.step-carousel'));
  expect(wischen.bedienbar(erste)).toContainElement(erste);
  expect(wischen.erledigt(erste)).toBe(false);

  geheZu(2);
  expect(wischen.erledigt(erste)).toBe(true);
  expect(wischen.danach(erste)).toBe(karten()[1]);
});

test('die Tipps auf Timer und Lasche zählen nur: Kein Timer läuft los, und der Kochmodus bleibt offen', async () => {
  await zeige();
  expect(schritt('kochmodusTimer')).toMatchObject({ ereignis: 'click', ohneWirkung: true });
  expect(schritt('kochmodusLasche')).toMatchObject({ ereignis: 'click', ohneWirkung: true });
});

test('an der letzten Karte gibt es nichts weiterzuwischen', async () => {
  await zeige();
  geheZu(3);
  expect(texte()).toEqual(['kochmodusTimer', 'kochmodusLasche']);
});

test('der Timer steht an der Karte vorn oder der nächsten danach, sonst an der ersten davor', async () => {
  await zeige({ ...suppe, steps: ['Linsen 10 Minuten einweichen.', 'Zwiebel würfeln.', 'Alles 30 Minuten köcheln.', 'Abschmecken.'] });
  const timer = schritt('kochmodusTimer');
  expect(timer.ziel()).toBe(screen.getByRole('button', { name: 'Timer für 10 Minuten starten' }));

  geheZu(2);
  expect(timer.ziel()).toBe(screen.getByRole('button', { name: 'Timer für 30 Minuten starten' }));

  geheZu(4);
  expect(timer.ziel()).toBe(screen.getByRole('button', { name: 'Timer für 10 Minuten starten' }));
});

test('ein Rezept ohne Zeitangabe hat keinen Schritt für den Timer', async () => {
  await zeige({ ...suppe, steps: ['Spargel schälen.', 'Mit Sahne pürieren.'] });
  expect(texte()).toEqual(['kochmodusKarte', 'kochmodusLasche']);
});

test('ein Rezept mit einem Schritt und ohne Zeitangabe: Es bleibt die Lasche, und ihr Satz sagt das Ende an', async () => {
  await zeige({ ...suppe, steps: ['Alles in den Topf geben.'] });
  expect(texte()).toEqual(['kochmodusLasche']);
});
