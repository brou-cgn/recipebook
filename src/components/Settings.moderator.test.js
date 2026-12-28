import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Settings from './Settings';
import { getSettings, getSettingsImages, saveSettings } from '../utils/settingsFirestore';
import { getAIRecipePrompt, getAIRecipePromptHistory } from '../utils/aiRecipePromptFirestore';
import { getRolePermissions } from '../utils/userManagement';
import { subscribeToFaqs } from '../utils/faqFirestore';
import { getOnboardingTestmodeActive, saveOnboardingTestmodeActive } from '../utils/onboardingSettings';

jest.mock('../firebase', () => ({ db: {}, auth: {}, functions: {}, storage: {} }));
jest.mock('../utils/customLists');
jest.mock('../utils/settingsFirestore');
jest.mock('../utils/buttonIconsFirestore');
jest.mock('../utils/aiRecipePromptFirestore');
jest.mock('../utils/onboardingSettings');
jest.mock('../utils/categoryImages');
jest.mock('../utils/userManagement', () => ({
  ROLES: { ADMIN: 'admin', MODERATOR: 'moderator', EDIT: 'edit', READ: 'read' },
  isCurrentUserAdmin: () => false,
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
  cuisineTypes: ['Thai'], cuisineGroups: [], mealCategories: [], units: [], portionUnits: [],
  packageUnits: [], drinkUnits: [], conversionTable: [],
};

beforeEach(() => {
  getRolePermissions.mockResolvedValue({});
  subscribeToFaqs.mockImplementation(() => () => {});
  getOnboardingTestmodeActive.mockResolvedValue(false);
  getSettings.mockResolvedValue({
    ...JSON.parse(JSON.stringify(LISTS)),
    headerSlogan: 'Kochen mit Freunden',
  });
  saveSettings.mockResolvedValue();
  getSettingsImages.mockResolvedValue({ faviconImage: null, appLogoImage: 'data:logo', appLogoImageUrl: null });
});

// Bis 28.12.2026 schrieb „Einstellungen speichern“ immer alles, auch Slogan, Bilder und Onboarding-Schalter. Das
// verweigern die Regeln einem Moderator, er bekam bei jedem Speichern „Fehler beim Speichern“.
test('ein Moderator speichert Listen, ohne Felder anzufassen, die nur Admins ändern dürfen', async () => {
  const meldung = jest.spyOn(window, 'alert').mockImplementation(() => {});
  render(<Settings onBack={jest.fn()} currentUser={{ id: 'u1', role: 'moderator' }} allUsers={[]} allRecipes={[]} onUpdateRecipe={jest.fn()} />);
  await screen.findAllByText('Thai');

  fireEvent.change(screen.getByPlaceholderText('Neuen Kulinarik-Typ hinzufügen...'), { target: { value: 'Vegan' } });
  fireEvent.click(screen.getAllByRole('button', { name: 'Hinzufügen' })[0]);
  await screen.findAllByText('Vegan');
  fireEvent.click(screen.getByRole('button', { name: 'Einstellungen speichern' }));

  await waitFor(() => expect(meldung).toHaveBeenCalledWith('Einstellungen erfolgreich gespeichert!'));
  expect(saveSettings.mock.calls).toEqual([[{ cuisineTypes: ['Thai', 'Vegan'] }]]);
  expect(saveOnboardingTestmodeActive).not.toHaveBeenCalled();
  // Anweisung und Verlauf der KI liest nur, wer den Reiter hat; der Verlauf ist für andere gesperrt
  expect(getAIRecipePrompt).not.toHaveBeenCalled();
  expect(getAIRecipePromptHistory).not.toHaveBeenCalled();
  meldung.mockRestore();
});
