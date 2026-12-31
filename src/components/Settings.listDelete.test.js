import React from 'react';
import fs from 'fs';
import path from 'path';
import { render, screen, fireEvent } from '@testing-library/react';
import Settings from './Settings';
import { getSettings, getSettingsImages } from '../utils/settingsFirestore';
import { mitVorgaben } from '../utils/settingsDefaults';
import { getAIRecipePrompt, getAIRecipePromptHistory } from '../utils/aiRecipePromptFirestore';
import { getRolePermissions } from '../utils/userManagement';
import { subscribeToFaqs } from '../utils/faqFirestore';
import { getOnboardingTestmodeActive } from '../utils/onboardingSettings';
import { getEinfuehrungTexte } from '../utils/einfuehrungSaetze';

jest.mock('../firebase', () => ({ db: {}, auth: {}, functions: {} }));
jest.mock('../utils/customLists');
jest.mock('../utils/settingsFirestore');
jest.mock('../utils/buttonIconsFirestore');
jest.mock('../utils/aiRecipePromptFirestore');
jest.mock('../utils/onboardingSettings');
jest.mock('../utils/einfuehrungSaetze');
jest.mock('../utils/categoryImages');
jest.mock('../utils/userManagement', () => ({
  ROLES: { ADMIN: 'admin', MODERATOR: 'moderator', EDIT: 'edit', READ: 'read' },
  isCurrentUserAdmin: () => true,
  getRolePermissions: jest.fn(() => Promise.resolve({})),
  canManageSeasonMatrix: () => false,
  canManageDrinkWeights: () => false,
}));
jest.mock('../utils/faqFirestore', () => ({
  addFaq: jest.fn(), updateFaq: jest.fn(), deleteFaq: jest.fn(),
  subscribeToFaqs: jest.fn(() => () => {}),
  importFaqsFromMarkdown: jest.fn(),
}));
jest.mock('../utils/storageUtils', () => ({
  uploadAppLogoToStorage: jest.fn(), deleteAppLogoFromStorage: jest.fn(),
}));
jest.mock('../utils/faviconUtils', () => ({ applyFaviconSettings: jest.fn() }));
jest.mock('../utils/ingredientUtils', () => ({ invalidateUnitsCache: jest.fn() }));
jest.mock('../utils/recipeKeywordsCsv', () => ({ downloadRecipesKeywordCsv: jest.fn() }));
jest.mock('./UserManagement', () => () => null);
jest.mock('./print/PrintFormatsSettings', () => () => null);
jest.mock('./SeasonMatrixTab', () => () => null);
jest.mock('./NutritionReferenceTab', () => () => null);
jest.mock('./DrinkWeightsTab', () => () => null);
jest.mock('./ButtonIconsAdminTab', () => () => null);
jest.mock('./DiscoverTopicsTab', () => () => null);

const LISTS = {
  cuisineTypes: ['Italienisch', 'Spanisch', 'Thai'],
  cuisineGroups: [{ name: 'Südeuropa', children: ['Italienisch', 'Spanisch'] }],
  mealCategories: ['Hauptgericht', 'Dessert'],
  units: [],
  portionUnits: [],
  packageUnits: [],
  drinkUnits: [],
  conversionTable: [
    { id: 'mehl-tl', ingredient: 'Mehl', unit: 'TL', grams: '3', milliliters: '' },
    { id: 'zucker-el', ingredient: 'Zucker', unit: 'EL', grams: '12', milliliters: '' },
  ],
};

beforeEach(() => {
  getRolePermissions.mockResolvedValue({});
  subscribeToFaqs.mockImplementation(() => () => {});
  getOnboardingTestmodeActive.mockResolvedValue(false);
  getEinfuehrungTexte.mockResolvedValue({});
  getSettings.mockResolvedValue(mitVorgaben(JSON.parse(JSON.stringify(LISTS))));
  getSettingsImages.mockResolvedValue({ faviconImage: null, appLogoImage: null, appLogoImageUrl: null });
  getAIRecipePrompt.mockResolvedValue('');
  getAIRecipePromptHistory.mockResolvedValue([]);
});

const adminUser = { id: 'u1', role: 'admin' };

async function openListsTab() {
  render(<Settings onBack={jest.fn()} currentUser={adminUser} allUsers={[]} allRecipes={[]} />);
  fireEvent.click(await screen.findByRole('button', { name: /Listen/ }));
  await screen.findByRole('button', { name: 'Thai entfernen' });
}

const typeNames = () => Array.from(document.querySelectorAll('.list-item > span')).map((el) => el.textContent);

describe('Settings – Listen: Löschen mit Rückgängig (Tech-Check D1)', () => {
  test('Kulinarik-Typ verschwindet sofort und kommt mit Rückgängig an alter Stelle samt Gruppenzuordnung zurück', async () => {
    await openListsTab();
    const before = typeNames();
    const index = before.indexOf('Spanisch');
    expect(index).toBeGreaterThanOrEqual(0);

    fireEvent.click(screen.getByRole('button', { name: 'Spanisch entfernen' }));
    expect(typeNames()).not.toContain('Spanisch');
    expect(screen.getByText(/„Spanisch“ entfernt/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Spanisch aus Südeuropa entfernen' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
    expect(typeNames()[index]).toBe('Spanisch');
    expect(screen.getByRole('button', { name: 'Spanisch aus Südeuropa entfernen' })).toBeInTheDocument();
  });

  test('Kulinarik-Gruppe und Untertyp lassen sich entfernen und zurückholen', async () => {
    await openListsTab();

    fireEvent.click(screen.getByRole('button', { name: 'Italienisch aus Südeuropa entfernen' }));
    expect(screen.queryByRole('button', { name: 'Italienisch aus Südeuropa entfernen' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
    expect(screen.getByRole('button', { name: 'Italienisch aus Südeuropa entfernen' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Südeuropa entfernen' }));
    expect(screen.queryByRole('button', { name: 'Südeuropa entfernen' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
    expect(screen.getByRole('button', { name: 'Südeuropa entfernen' })).toBeInTheDocument();
  });

  test('Speisekategorie entfernen und zurückholen', async () => {
    await openListsTab();
    fireEvent.click(screen.getByRole('button', { name: 'Dessert entfernen' }));
    expect(screen.queryByRole('button', { name: 'Dessert entfernen' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
    expect(screen.getByRole('button', { name: 'Dessert entfernen' })).toBeInTheDocument();
  });

  test.each([
    ['Kulinarik-Typ', 'Thai'],
    ['Speisekategorie', 'Dessert'],
    ['Kulinarik-Gruppe', 'Südeuropa'],
  ])('auf dem Handy löscht der Linksswipe: %s (Tech-Check D4)', async (_art, name) => {
    await openListsTab();
    const zeile = screen.getByRole('button', { name: `${name} entfernen` }).closest('.loesch-zeile');
    const flaeche = zeile.querySelector('.loesch-zeile-inhalt');
    fireEvent.touchStart(flaeche, { touches: [{ clientX: 300, clientY: 10 }] });
    fireEvent.touchMove(flaeche, { touches: [{ clientX: 200, clientY: 12 }] });
    fireEvent.touchEnd(flaeche);
    fireEvent.click(zeile.querySelector('.swipe-delete-action'));
    expect(screen.queryByRole('button', { name: `${name} entfernen` })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
    expect(screen.getByRole('button', { name: `${name} entfernen` })).toBeInTheDocument();
  });

  test('solange jemand einen Namen ändert, wischt die Zeile nicht', async () => {
    getRolePermissions.mockResolvedValue({ admin: { editLists: true } });
    await openListsTab();
    fireEvent.click(await screen.findByRole('button', { name: 'Thai umbenennen' }));
    expect(screen.getByDisplayValue('Thai').closest('.loesch-zeile-inhalt')).not.toHaveAttribute('data-wischbar');
  });

  // Mit pan-y rollte die Seite, sobald der Finger den Griff nach oben oder unten zog: Umsortieren ging am Handy nicht
  test('die Griffe zum Umsortieren überlassen dem Browser keine Geste (Tech-Check M25)', () => {
    const css = ['LoeschZeile.css', 'Settings.css', 'ButtonIconsAdminTab.css', 'MenuForm.css', 'RecipeForm.css']
      .map((datei) => fs.readFileSync(path.join(__dirname, datei), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')).join('\n');
    const griffe = [...css.matchAll(/([^{}]*drag-handle)\s*\{([^}]*)\}/g)].filter(([, , regeln]) => /cursor: grab;/.test(regeln));
    expect(griffe.length).toBeGreaterThanOrEqual(5);
    griffe.forEach(([, auswahl, regeln]) => expect(`${auswahl.trim()} ${regeln}`).toMatch(/touch-action: none;/));
  });
});
