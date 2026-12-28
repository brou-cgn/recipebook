import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import RecipeDetail from './RecipeDetail';
import { calculateRecipeSortIndex, createSeasonLookup } from '../utils/recipeSortIndex';
import { encodeRecipeLink } from '../utils/recipeLinks';
import { addMissingConversionEntries } from '../utils/customLists';
import { berechneNaehrwerte } from '../utils/nutritionCalculation';

// Was die Ansicht selbst in der Datenbank nachfragt
let mockAbfragen = [];
let mockMatrix = [];
let mockReferenzen = [];

jest.mock('../firebase', () => ({ db: {}, functions: {} }));
jest.mock('../utils/customLists', () => {
  const echt = jest.requireActual('../utils/customLists');
  return {
    ...echt,
    getCustomLists: async () => ({ portionUnits: [], conversionTable: echt.DEFAULT_CONVERSION_TABLE }),
    getButtonIcons: async () => ({}),
    getCommonAdjectives: async () => ({ temperature: [], state: [], sizing: [], protected: [] }),
    getIgnoredTerms: async () => [],
    getAvailableUnits: async () => [],
    addMissingConversionEntries: jest.fn(),
  };
});
jest.mock('../utils/seasonMatrix', () => ({
  subscribeToSeasonMatrix: (melde) => { mockAbfragen.push('Saisonmatrix'); melde(mockMatrix); return () => {}; },
}));
jest.mock('../utils/recipeCookDates', () => ({
  getCookDatesForRecipes: async () => { mockAbfragen.push('Kochdaten'); return []; },
}));
jest.mock('../contexts/NutritionReferenceContext', () => ({
  useNutritionReference: () => ({ rows: mockReferenzen, loading: false, reload: async () => mockReferenzen }),
}));
jest.mock('../utils/userFavorites', () => ({
  getCachedUserFavorites: () => null,
  getUserFavorites: async () => ['spargel'],
}));
jest.mock('../utils/recipeFirestore', () => ({
  updateRecipe: async () => {}, enableRecipeSharing: async () => 'neu', resetRecipeThumbnail: async () => {},
}));
jest.mock('../utils/nutritionCalculation', () => ({
  ...jest.requireActual('../utils/nutritionCalculation'),
  berechneNaehrwerte: jest.fn(),
}));
jest.mock('../hooks/useRezeptInhalt', () => () => null);
jest.mock('../utils/vorratFirestore', () => ({ subscribeVorrat: () => () => {}, saveVorrat: async () => {} }));
jest.mock('../utils/printFormatsFirestore', () => ({ getPrintFormats: async () => [] }));
jest.mock('../utils/einkaufslistenFirestore', () => ({
  ladeEinkaufsliste: (_uid, _listeId, melde) => melde(null),
  subscribeEinkaufsliste: () => () => {},
  saveEinkaufsliste: async () => {},
  deleteEinkaufsliste: async () => {},
}));
jest.mock('./RecipeRating', () => () => null);
jest.mock('./FollowButton', () => () => null);
jest.mock('./AblaufPruefen', () => () => null);

const anna = { id: 'anna', vorname: 'Anna', nachname: 'Muster', role: 'edit' };
const mia = { id: 'mia', vorname: 'Mia', nachname: 'Muster', role: 'moderator' };

const spargel = {
  id: 'spargel',
  title: 'Spargelsuppe',
  authorId: 'anna',
  portionen: 4,
  images: [{ url: 'eins.jpg' }, { url: 'zwei.jpg' }, { url: 'drei.jpg' }],
  ingredients: [
    { type: 'ingredient', text: '500 g Spargel', ingredientID: 'spargel' },
    { type: 'ingredient', text: `200 ml ${encodeRecipeLink('fond', 'Gemüsefond')}` },
  ],
  steps: ['Schälen', 'Kochen', 'Pürieren'],
};
const fond = {
  id: 'fond', title: 'Gemüsefond', authorId: 'anna', portionen: 4, ingredients: ['1 kg Suppengrün'], steps: ['Ziehen lassen'],
};

const zeige = async (props = {}) => {
  const ansicht = (mehr = {}) => (
    <RecipeDetail recipe={spargel} onBack={() => {}} currentUser={anna} allRecipes={[spargel, fond]} {...props} {...mehr} />
  );
  const { container, rerender, unmount } = render(ansicht());
  await act(async () => {});
  return { container, unmount, zeichneNeu: (mehr) => act(async () => rerender(ansicht(mehr))) };
};

function stelleBreite(breite) {
  window.innerWidth = breite;
  window.dispatchEvent(new Event('resize'));
}

beforeEach(() => {
  mockAbfragen = [];
  mockMatrix = [];
  mockReferenzen = [];
  window.scrollTo = () => {};
  addMissingConversionEntries.mockResolvedValue();
});
afterEach(() => stelleBreite(1024));

describe('Index wie in Kochbuch und Startseite', () => {
  const gekochtAm = Date.now() - 100 * 24 * 60 * 60 * 1000;
  const alleMonate = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  beforeEach(() => {
    mockMatrix = [{ id: 'spargel', name: 'Spargel', isActive: true, seasonScore: 80, mainSeasonMonths: alleMonate, secondarySeasonMonths: [] }];
    mockReferenzen = [{ ingredientID: 'spargel', name: 'Spargel', seasonRelevant: true, seasonalFamily: 'Spargel' }];
  });

  const oeffne = () => zeige({ currentUser: mia, seasonMatrixEntries: mockMatrix, cookDatesMap: new Map([['spargel', gekochtAm]]) });

  test('mit Favorit, eigenem Kochdatum und Saison, wie die Listen rechnen', async () => {
    await oeffne();
    const wieInDenListen = calculateRecipeSortIndex({
      isFavorite: true,
      lastCookDateMs: gekochtAm,
      seasonLookup: createSeasonLookup({ seasonMatrixEntries: mockMatrix, nutritionReferenceRows: mockReferenzen }),
      recipe: spargel,
    });
    expect(wieInDenListen).toBe(50 + 25 + 10 + 24);
    expect(screen.getByRole('button', { name: 'Indexwert-Details anzeigen' })).toHaveTextContent('109');

    fireEvent.click(screen.getByRole('button', { name: 'Indexwert-Details anzeigen' }));
    expect(screen.getByText('Saisonbonus').parentElement).toHaveTextContent('+24');
    expect(screen.getByText('Saisonbonus-Zutat').parentElement).toHaveTextContent('Spargel');
  });

  test('Saisonmatrix und Kochdaten kommen aus der App, die Ansicht fragt sie nicht noch einmal ab', async () => {
    await oeffne();
    expect(mockAbfragen).toEqual([]);
  });
});

test('nach dem Kochmodus zeigen die Punkte das Bild, das da steht', async () => {
  stelleBreite(400);
  await zeige();
  const punkte = () => [...document.querySelectorAll('.carousel-dot')].map((punkt) => punkt.classList.contains('carousel-dot--active'));
  const spur = document.querySelector('.carousel-track');
  Object.defineProperty(spur, 'offsetWidth', { value: 400 });
  jest.useFakeTimers();
  spur.scrollLeft = 400;
  fireEvent.scroll(spur);
  act(() => jest.runOnlyPendingTimers());
  jest.useRealTimers();
  expect(punkte()).toEqual([false, true, false]);

  fireEvent.click(screen.getByRole('button', { name: 'Kochmodus aktivieren' }));
  await act(async () => {});
  fireEvent.click(screen.getByRole('button', { name: 'Kochmodus beenden' }));
  await act(async () => {});
  expect(document.querySelector('.carousel-track').scrollLeft).toBe(0);
  expect(punkte()).toEqual([true, false, false]);
});

test('wer beim Halten von „+“ das Handy dreht, erhöht die Portionen nicht endlos weiter', async () => {
  stelleBreite(400);
  const onPortionCountChange = jest.fn();
  await zeige({ onPortionCountChange });
  jest.useFakeTimers();
  fireEvent.touchStart(screen.getByRole('button', { name: '+' }));
  act(() => jest.advanceTimersByTime(700));
  expect(onPortionCountChange).toHaveBeenCalledTimes(1);

  const hoehe = window.innerHeight;
  window.innerHeight = 400;
  act(() => stelleBreite(800));
  act(() => jest.advanceTimersByTime(150));
  expect(document.querySelector('.cooking-mode-active')).toBeInTheDocument();
  onPortionCountChange.mockClear();
  act(() => jest.advanceTimersByTime(3000));
  jest.useRealTimers();
  window.innerHeight = hoehe;
  expect(onPortionCountChange).not.toHaveBeenCalled();
  await act(async () => {});
});

describe('Bildschirmsperre im Kochmodus', () => {
  let gewaehre;
  const release = jest.fn();

  beforeEach(() => {
    stelleBreite(400);
    release.mockResolvedValue();
    navigator.wakeLock = { request: () => new Promise((resolve) => { gewaehre = () => resolve({ release }); }) };
  });
  afterEach(() => { delete navigator.wakeLock; });

  test('wer ihn beendet, bevor der Browser sie gewährt hat, behält sie nicht', async () => {
    await zeige();
    fireEvent.click(screen.getByRole('button', { name: 'Kochmodus aktivieren' }));
    fireEvent.click(screen.getByRole('button', { name: 'Kochmodus beenden' }));
    await act(async () => gewaehre());
    expect(release).toHaveBeenCalledTimes(1);
  });

  test('wer das Rezept vorher schließt, auch nicht', async () => {
    const { unmount } = await zeige();
    fireEvent.click(screen.getByRole('button', { name: 'Kochmodus aktivieren' }));
    unmount();
    await act(async () => gewaehre());
    expect(release).toHaveBeenCalledTimes(1);
  });
});

describe('über einen Freigabe-Link am Rechner geöffnet', () => {
  test('kein „Bearbeiten“, auch nicht für den Autor: Die Seite kann es nicht', async () => {
    await zeige({ isSharedView: true });
    expect(screen.queryByRole('button', { name: 'Rezept bearbeiten' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rezept löschen' })).not.toBeInTheDocument();
  });

  test('an einem fremden Rezept kein „Eigene Version erstellen“', async () => {
    await zeige({ isSharedView: true, currentUser: { ...anna, id: 'ben' } });
    expect(screen.queryByRole('button', { name: 'Eigene Version erstellen' })).not.toBeInTheDocument();
  });

  test('der Knopf für den Link steht einmal da, auch wenn das Rezept in einer Liste liegt', async () => {
    await zeige({ isSharedView: true, recipe: { ...spargel, shareId: 'abc', groupId: 'liste' } });
    expect(screen.getAllByTitle('Share-Link kopieren')).toHaveLength(1);
  });

  test('ohne eigenen Link (Rezept aus einem geteilten Menü) steht keiner da', async () => {
    await zeige({ isSharedView: true, recipe: { ...spargel, groupId: 'liste' } });
    expect(screen.queryByTitle('Share-Link kopieren')).not.toBeInTheDocument();
  });

  test('ohne Index: Kochdaten und Saisonmatrix fehlen hier', async () => {
    await zeige({ isSharedView: true, currentUser: mia });
    expect(screen.queryByText('Index:')).not.toBeInTheDocument();
  });
});

test('fehlende Umrechnungen schreibt die Einkaufsliste einmal weg, nicht bei jedem Zeichnen', async () => {
  const { zeichneNeu } = await zeige({ recipe: { ...spargel, ingredients: ['3 Tassen Erbsen'] } });
  expect(addMissingConversionEntries).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Einkaufsliste öffnen' }));
  await zeichneNeu({ allUsers: [anna] });
  await zeichneNeu({ allUsers: [mia] });
  expect(addMissingConversionEntries).toHaveBeenCalledTimes(1);
  expect(addMissingConversionEntries.mock.calls[0][0]).toEqual([expect.objectContaining({ ingredient: 'Erbsen' })]);
});

describe('was dauert, gehört zu dem Rezept, an dem es begonnen hat', () => {
  const oeffneFond = () => act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Gemüsefond' })); });

  test('Nährwerte, die erst nach dem Wechsel in ein verlinktes Rezept fertig sind, stehen nicht dort', async () => {
    mockReferenzen = [{ ingredientID: 'spargel', name: 'Spargel' }];
    const rezept = { ...spargel, ingredients: [spargel.ingredients[0], spargel.ingredients[1]] };
    let rechneFertig;
    berechneNaehrwerte.mockImplementation(({ vorDemStart }) => new Promise((resolve) => {
      vorDemStart();
      rechneFertig = () => resolve({ status: 'fertig', naehrwerte: { kalorien: 800 }, referenzGeaendert: false });
    }));
    await zeige({ recipe: rezept, allRecipes: [rezept, fond] });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Nährwerte berechnen' })); });
    await waitFor(() => expect(berechneNaehrwerte).toHaveBeenCalled());

    await oeffneFond();
    await act(async () => rechneFertig());
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Gemüsefond');
    expect(screen.queryByText('200 kcal')).not.toBeInTheDocument();
  });

  test('ein Favorit, der erst nach dem Wechsel gespeichert ist, holt das erste Rezept nicht zurück', async () => {
    let gespeichert;
    await zeige({ onToggleFavorite: () => new Promise((resolve) => { gespeichert = resolve; }) });
    fireEvent.click(screen.getByRole('button', { name: 'Aus Favoriten entfernen' }));
    await oeffneFond();
    await act(async () => gespeichert());
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Gemüsefond');
  });
});
