/**
 * Menü mit Rezepten ohne image und images (Tech-Check P34, PR 2a): die Rezeptkarten des Menüs
 * (echte RecipeCard) und die Getränke-Karten zeigen das Kategoriebild, abgeleitet und nicht im
 * Rezept gespeichert. Eigene Bilder bleiben wie bisher.
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import MenuDetail from './MenuDetail';
import { _kategorieBilderFuerTests } from '../utils/rezeptBilder';

// Das Karussell lädt Bilder erst sichtbar nach; hier zeigt es sie direkt (wie in RecipeCard.test.js)
jest.mock('./RecipeImageCarousel', () => function MockCarousel({ images, altText }) {
  return <div data-testid="carousel">{images.map((bild) => <img key={bild.url} src={bild.url} alt={altText} />)}</div>;
});
jest.mock('./RecipeRating', () => () => null);
jest.mock('../utils/userFavorites', () => ({ getUserFavorites: () => Promise.resolve([]) }));
jest.mock('../utils/menuFavorites', () => ({ getUserMenuFavorites: () => Promise.resolve([]) }));
jest.mock('../utils/customLists', () => ({
  getButtonIcons: () => Promise.resolve({}),
  getCustomLists: () => Promise.resolve({ conversionTable: [] }),
  addMissingConversionEntries: jest.fn(() => Promise.resolve()),
  getEffectiveIcon: (icons, key) => icons[key] ?? '',
  getDarkModePreference: () => false,
}));
jest.mock('../utils/userManagement', () => ({
  canEditMenu: () => false,
  canDeleteMenu: () => false,
  canEditRecipes: () => false,
}));
jest.mock('../utils/menuFirestore', () => ({
  enableMenuSharing: jest.fn(),
  disableMenuSharing: jest.fn(),
  saveMenuWeinbegleitung: jest.fn(),
}));
jest.mock('../utils/categoryImages', () => ({ getImageForCategory: () => Promise.resolve(null) }));
const mockSubscribeToEvent = jest.fn();
const mockSubscribeToCustomDrinks = jest.fn();
jest.mock('../utils/eventsFirestore', () => ({
  getEvent: jest.fn(() => Promise.resolve(null)),
  getAllCustomDrinks: () => Promise.resolve([]),
  subscribeToEvent: (...args) => mockSubscribeToEvent(...args) || (() => {}),
  subscribeToCustomDrinks: (...args) => mockSubscribeToCustomDrinks(...args) || (() => {}),
  subscribeToGuestProfiles: () => () => {},
}));

const KUCHEN_BILD = 'data:image/png;base64,S1VDSEVO';
const COCKTAIL_BILD = 'data:image/png;base64,Q09DS1RBSUw=';

const renderMenu = (menu, recipes) => render(
  <MenuDetail
    menu={menu}
    recipes={recipes}
    onBack={() => {}}
    onEdit={() => {}}
    onDelete={() => {}}
    onSelectRecipe={() => {}}
    onToggleMenuFavorite={() => Promise.resolve()}
    currentUser={{ id: 'user-1' }}
    allUsers={[]}
  />
);

beforeEach(() => {
  _kategorieBilderFuerTests([
    { id: 'kat-kuchen', image: KUCHEN_BILD, categories: ['Kuchen'], order: 0 },
    { id: 'kat-cocktail', image: COCKTAIL_BILD, categories: ['Cocktail'], order: 1 },
  ]);
});

test('Rezeptkarten im Menü: ohne eigenes Bild das Kategoriebild, sonst das eigene Bild', async () => {
  const ohneBild = { id: 'apfelkuchen', title: 'Apfelkuchen', speisekategorie: ['Kuchen'], ingredients: [] };
  const mitBild = { id: 'tiramisu', title: 'Tiramisu', speisekategorie: ['Kuchen'], image: 'https://example.com/t.jpg', ingredients: [] };
  renderMenu({ id: 'm1', name: 'Kaffeetafel', sections: [{ name: 'Dessert', recipeIds: ['apfelkuchen', 'tiramisu'] }] }, [ohneBild, mitBild]);

  const bilder = await screen.findAllByRole('img', { name: /Apfelkuchen|Tiramisu/ });
  expect(bilder.map((bild) => bild.getAttribute('src'))).toEqual([KUCHEN_BILD, 'https://example.com/t.jpg']);
  expect(ohneBild.image).toBeUndefined();
  expect(ohneBild.images).toBeUndefined();
});

test('Getränke-Karte (Event-Getränk mit Rezept ohne Bild) zeigt das Kategoriebild des Rezepts', async () => {
  mockSubscribeToEvent.mockImplementation((ownerId, eventId, cb) => {
    cb({ customDrinkIds: ['drink-mojito'], berechnung: { ergebnis: [] } });
    return () => {};
  });
  mockSubscribeToCustomDrinks.mockImplementation((ownerId, cb) => {
    cb([{ id: 'drink-mojito', name: '#recipe:mojito:Mojito' }]);
    return () => {};
  });
  const mojito = { id: 'mojito', title: 'Mojito', speisekategorie: ['Cocktail'], ingredients: [] };
  renderMenu({
    id: 'm2',
    name: 'Sommerfest',
    eventId: 'event-1',
    eventOwnerId: 'user-1',
    sections: [{ name: 'Hauptspeise', recipeIds: [] }],
  }, [mojito]);

  const bild = await screen.findByRole('img', { name: 'Mojito' });
  expect(bild).toHaveAttribute('src', COCKTAIL_BILD);
  expect(bild.closest('.drink-card')).not.toBeNull();
});
