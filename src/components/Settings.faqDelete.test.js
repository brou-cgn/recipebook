import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import Settings from './Settings';
import { getSettings, getSettingsImages } from '../utils/settingsFirestore';
import { getAIRecipePrompt, getAIRecipePromptHistory } from '../utils/aiRecipePromptFirestore';
import { getRolePermissions } from '../utils/userManagement';
import { subscribeToFaqs, deleteFaq } from '../utils/faqFirestore';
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
  getSettings.mockResolvedValue(JSON.parse(JSON.stringify(LISTS)));
  getSettingsImages.mockResolvedValue({ faviconImage: null, appLogoImage: null, appLogoImageUrl: null });
  getAIRecipePrompt.mockResolvedValue('');
  getAIRecipePromptHistory.mockResolvedValue([]);
});

const adminUser = { id: 'u1', role: 'admin' };

const FAQS = [
  { id: 'f1', title: 'Grundlagen', level: 0, order: 0 },
  { id: 'f2', title: 'Messer **schärfen**', level: 1, order: 1 },
  { id: 'f3', title: 'Brühe ansetzen', level: 1, order: 2 },
];

async function openKochschuleTab() {
  subscribeToFaqs.mockImplementation((callback) => { callback(FAQS); return () => {}; });
  const view = render(<Settings onBack={jest.fn()} currentUser={adminUser} allUsers={[]} allRecipes={[]} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Kochschule' }));
  await screen.findByRole('button', { name: 'Messer schärfen entfernen' });
  return view;
}

const titles = () => Array.from(document.querySelectorAll('.faq-list-item-title')).map((el) => el.textContent);

describe('Settings – Kochschule: Löschen mit Rückgängig statt Rückfrage (Tech-Check D6)', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  test('Eintrag verschwindet sofort ohne window.confirm; gelöscht wird erst nach dem Rückgängig-Fenster', async () => {
    const confirmSpy = jest.spyOn(window, 'confirm');
    await openKochschuleTab();
    jest.useFakeTimers();

    fireEvent.click(screen.getByRole('button', { name: 'Messer schärfen entfernen' }));
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(titles()).toEqual(['Grundlagen', 'Brühe ansetzen']);
    expect(screen.getByText('„Messer schärfen“ entfernt')).toBeInTheDocument();
    expect(deleteFaq).not.toHaveBeenCalled();

    act(() => { jest.advanceTimersByTime(6000); });
    expect(deleteFaq).toHaveBeenCalledWith('f2');
    confirmSpy.mockRestore();
  });

  test('Rückgängig holt den Eintrag an seine Stelle zurück und löscht nichts', async () => {
    await openKochschuleTab();
    jest.useFakeTimers();

    fireEvent.click(screen.getByRole('button', { name: 'Messer schärfen entfernen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
    expect(titles()).toEqual(['Grundlagen', 'Messer schärfen', 'Brühe ansetzen']);

    act(() => { jest.advanceTimersByTime(6000); });
    expect(deleteFaq).not.toHaveBeenCalled();
  });

  test('auf dem Handy löscht der Linksswipe (Tech-Check D4)', async () => {
    await openKochschuleTab();
    const zeile = screen.getByRole('button', { name: 'Messer schärfen entfernen' }).closest('.loesch-zeile');
    const flaeche = zeile.querySelector('.loesch-zeile-inhalt');
    fireEvent.touchStart(flaeche, { touches: [{ clientX: 300, clientY: 10 }] });
    fireEvent.touchMove(flaeche, { touches: [{ clientX: 200, clientY: 12 }] });
    fireEvent.touchEnd(flaeche);
    fireEvent.click(zeile.querySelector('.swipe-delete-action'));
    expect(titles()).toEqual(['Grundlagen', 'Brühe ansetzen']);
  });
});
