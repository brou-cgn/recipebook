/**
 * Weine auf Freigabe-Seiten (Vorhaben Weinbegleitung, offener Punkt (d)): Wer das verknüpfte Event
 * nicht lesen darf oder ohne Anmeldung keine Getränke-Bibliothek, bekommt die Weine des Menüs über
 * getSharedMenuWeine. Geprüft wird, welche Getränke die Weinbegleitung bekommt und welche Karten
 * unter „Drinks“ stehen; wie sie die Weine zeigt, prüft Weinbegleitung.test.js.
 */
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import MenuDetail from './MenuDetail';

jest.mock('./RecipeCard', () => function MockRecipeCard({ recipe }) {
  return <div data-testid="recipe-card">{recipe.title}</div>;
});
jest.mock('../utils/userFavorites', () => ({ getUserFavorites: () => Promise.resolve([]) }));
jest.mock('../utils/menuFavorites', () => ({ getUserMenuFavorites: () => Promise.resolve([]) }));
jest.mock('../utils/customLists', () => ({
  getButtonIcons: () => Promise.resolve({}),
  getCustomLists: () => Promise.resolve({ conversionTable: [] }),
  addMissingConversionEntries: () => Promise.resolve(),
  getEffectiveIcon: (icons, key) => icons[key] ?? '',
  getDarkModePreference: () => false,
}));
jest.mock('../utils/userManagement', () => ({
  canEditMenu: () => false,
  canDeleteMenu: () => false,
  canEditRecipes: () => false,
}));
const mockGetSharedMenuWeine = jest.fn();
jest.mock('../utils/menuFirestore', () => ({
  enableMenuSharing: jest.fn(),
  disableMenuSharing: jest.fn(),
  saveMenuWeinbegleitung: jest.fn(),
  getSharedMenuWeine: (...args) => mockGetSharedMenuWeine(...args),
}));
jest.mock('../utils/categoryImages', () => ({ getImageForCategory: () => Promise.resolve(null) }));
const mockGetAllCustomDrinks = jest.fn();
const mockSubscribeToEvent = jest.fn();
const mockSubscribeToCustomDrinks = jest.fn();
jest.mock('../utils/eventsFirestore', () => ({
  getAllCustomDrinks: (...args) => mockGetAllCustomDrinks(...args),
  subscribeToEvent: (...args) => mockSubscribeToEvent(...args) || (() => {}),
  subscribeToCustomDrinks: (...args) => mockSubscribeToCustomDrinks(...args) || (() => {}),
  subscribeToGuestProfiles: () => () => {},
}));
// Die Weinbegleitung selbst prüft Weinbegleitung.test.js; hier zählt, welche Getränke sie bekommt
const mockUseMenueWeinbegleitung = jest.fn();
jest.mock('../hooks/useMenueWeinbegleitung', () => (...args) => mockUseMenueWeinbegleitung(...args));
jest.mock('./Weinbegleitung', () => ({
  WeinbegleitungUebersicht: () => null,
  WeinbegleitungGang: () => null,
}));

const SHARE_ID = '81a9ba26-c6e0-4fde-8501-340c248ae246';

// Menü von Anna mit ihrem Event und einem Abschnitt „Drinks“: ein eigener Weißwein, ein Getränk,
// das sich nicht auflösen lässt, und das vordefinierte Mineralwasser
const MENU = {
  id: 'menu-1',
  name: 'Sonntagsessen',
  authorId: 'anna',
  eventId: 'ev1',
  eventOwnerId: 'anna',
  shareId: SHARE_ID,
  sections: [
    { name: 'Hauptgang', recipeIds: [] },
    { name: 'Drinks', recipeIds: [], drinkIds: ['w-riesling', 'k3J9geloescht', 'predefined_mineralwasser'] },
  ],
};

const SPAETBURGUNDER = {
  id: 'w-spaetburgunder', name: 'Spätburgunder vom Testweingut', photoUrl: 'https://example.test/sb.jpg',
  kategorie: 'wein_rotwein', rebsorten: ['Spätburgunder'], geschmacksprofil: ['trocken'],
};
const RIESLING = {
  id: 'w-riesling', name: 'Riesling vom Testweingut', photoUrl: null,
  kategorie: 'wein_weisswein', rebsorten: ['Riesling'], geschmacksprofil: ['trocken'],
};

const zeige = ({ nutzer, isSharedView = true, menu = MENU }) => render(
  <MenuDetail
    menu={menu}
    recipes={[]}
    onBack={() => {}}
    onEdit={() => {}}
    onDelete={() => {}}
    onSelectRecipe={() => {}}
    onToggleMenuFavorite={() => Promise.resolve()}
    currentUser={nutzer}
    allUsers={[]}
    isSharedView={isSharedView}
  />
);

// Getränke, die die Weinbegleitung zuletzt bekommen hat: Name und, soweit vorhanden, Kategorie
const getraenkeDerWeinbegleitung = () => {
  const { getraenke } = mockUseMenueWeinbegleitung.mock.calls.at(-1)[0];
  return getraenke.map((getraenk) => [getraenk.displayName, getraenk.kategorie]);
};

beforeEach(() => {
  mockUseMenueWeinbegleitung.mockReturnValue({});
  mockGetAllCustomDrinks.mockResolvedValue([]);
  mockGetSharedMenuWeine.mockResolvedValue({ event: [SPAETBURGUNDER], menue: [RIESLING] });
});

describe('MenuDetail - Weine auf Freigabe-Seiten', () => {
  it('Gast ohne Anmeldung: Weine von Event und Abschnitten kommen vom Server, keine interne ID als Name', async () => {
    zeige({ nutzer: null });

    expect(mockGetSharedMenuWeine).toHaveBeenCalledWith(SHARE_ID);
    await waitFor(() => expect(getraenkeDerWeinbegleitung()).toEqual([
      ['Spätburgunder vom Testweingut', 'wein_rotwein'],
      ['Riesling vom Testweingut', 'wein_weisswein'],
      ['Mineralwasser', 'wasser'],
    ]));
    // Unter „Drinks“ stehen die Getränke des Menüs, das nicht auflösbare fehlt; die Event-Weine
    // gehen nur in die Weinbegleitung
    expect(screen.getByText('Riesling vom Testweingut')).toBeInTheDocument();
    expect(screen.getByText('Mineralwasser')).toBeInTheDocument();
    expect(screen.queryByText('k3J9geloescht')).toBeNull();
    expect(screen.queryByText('Spätburgunder vom Testweingut')).toBeNull();
    expect(mockSubscribeToEvent).not.toHaveBeenCalled();
    expect(mockGetAllCustomDrinks).not.toHaveBeenCalled();
  });

  it('angemeldetes Mitglied, dem das Event nicht gehört: Event-Weine vom Server, Abschnitte aus der Bibliothek', async () => {
    mockGetAllCustomDrinks.mockResolvedValue([
      { id: 'w-riesling', ownerId: 'anna', name: 'Riesling vom Testweingut', kategorie: 'wein_weisswein', rebsorten: ['Riesling'] },
    ]);
    zeige({ nutzer: { id: 'ben', role: 'edit' } });

    expect(mockGetSharedMenuWeine).toHaveBeenCalledWith(SHARE_ID);
    await waitFor(() => expect(getraenkeDerWeinbegleitung()).toEqual([
      ['Spätburgunder vom Testweingut', 'wein_rotwein'],
      ['Riesling vom Testweingut', 'wein_weisswein'],
      ['Mineralwasser', 'wasser'],
    ]));
    expect(mockGetAllCustomDrinks).toHaveBeenCalled();
    expect(mockSubscribeToEvent).not.toHaveBeenCalled();
    expect(screen.queryByText('k3J9geloescht')).toBeNull();
  });

  it('Besitzer auf der Freigabe-Seite: liest sein Event wie bisher, ruft den Server nicht', async () => {
    mockSubscribeToEvent.mockImplementation((_owner, _id, cb) => {
      cb({ id: 'ev1', customDrinkIds: ['w-spaetburgunder'] });
      return () => {};
    });
    mockSubscribeToCustomDrinks.mockImplementation((_owner, cb) => {
      cb([{ id: 'w-spaetburgunder', name: 'Spätburgunder vom Testweingut', kategorie: 'wein_rotwein' }]);
      return () => {};
    });
    zeige({ nutzer: { id: 'anna', role: 'edit' } });

    await waitFor(() => expect(getraenkeDerWeinbegleitung()[0]).toEqual(['Spätburgunder vom Testweingut', 'wein_rotwein']));
    expect(mockSubscribeToEvent).toHaveBeenCalledWith('anna', 'ev1', expect.any(Function), expect.any(Object));
    expect(mockGetSharedMenuWeine).not.toHaveBeenCalled();
  });

  it('schlägt der Abruf fehl, bleibt die Seite bedienbar: nur die auflösbaren Getränke, die Weinbegleitung zeigt Weinstile', async () => {
    mockGetSharedMenuWeine.mockResolvedValue({ event: [], menue: [] });
    zeige({ nutzer: null });

    await waitFor(() => expect(mockGetSharedMenuWeine).toHaveBeenCalled());
    expect(getraenkeDerWeinbegleitung()).toEqual([['Mineralwasser', 'wasser']]);
    expect(screen.getByText('Sonntagsessen')).toBeInTheDocument();
    expect(screen.queryByText('k3J9geloescht')).toBeNull();
    expect(screen.queryByText('w-riesling')).toBeNull();
  });

  it('ruft den Server außerhalb der Freigabe-Seite und für Menüs ohne Event und Getränke nicht', () => {
    zeige({ nutzer: { id: 'ben', role: 'edit' }, isSharedView: false });
    zeige({ nutzer: null, menu: { ...MENU, eventId: null, eventOwnerId: null, sections: [{ name: 'Hauptgang', recipeIds: [] }] } });

    expect(mockGetSharedMenuWeine).not.toHaveBeenCalled();
  });
});
