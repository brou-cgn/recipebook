import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import Settings from './Settings';
import { getSettings, getSettingsImages, saveSettings } from '../utils/settingsFirestore';
import { mitVorgaben } from '../utils/settingsDefaults';
import { getAIRecipePrompt, getAIRecipePromptHistory } from '../utils/aiRecipePromptFirestore';
import { getRolePermissions, vergissEinfuehrungen } from '../utils/userManagement';
import { subscribeToFaqs, deleteFaq } from '../utils/faqFirestore';
import { getOnboardingTestmodeActive } from '../utils/onboardingSettings';
import { getEinfuehrungTexte } from '../utils/einfuehrungSaetze';
import { aktuellerHinweis } from '../utils/hinweis';
import { uebernimmListenAenderungen } from '../utils/listenAenderungen';
import { trageTitelUebersetzungenNach } from '../utils/uebersetzungCallables';

jest.mock('../firebase', () => ({ db: {}, auth: {}, functions: {} }));
jest.mock('../utils/customLists');
jest.mock('../utils/settingsFirestore');
jest.mock('../utils/buttonIconsFirestore');
jest.mock('../utils/aiRecipePromptFirestore');
jest.mock('../utils/onboardingSettings');
jest.mock('../utils/einfuehrungSaetze');
jest.mock('../utils/categoryImages');
jest.mock('../utils/listenAenderungen');
jest.mock('../utils/uebersetzungCallables');
jest.mock('../utils/ablaufprofil/callables');
jest.mock('../utils/userManagement', () => ({
  ROLES: { ADMIN: 'admin', MODERATOR: 'moderator', EDIT: 'edit', READ: 'read' },
  isCurrentUserAdmin: () => true,
  getRolePermissions: jest.fn(() => Promise.resolve({})),
  canManageSeasonMatrix: () => false,
  canManageDrinkWeights: () => false,
  vergissEinfuehrungen: jest.fn(),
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

const LISTEN = {
  cuisineTypes: ['Italienisch', 'Thai'], cuisineGroups: [], mealCategories: ['Dessert'], units: [], portionUnits: [],
  packageUnits: [], drinkUnits: [], conversionTable: [],
};
const FAQS = [{ id: 'f1', title: 'Grundlagen', level: 0, order: 0 }, { id: 'f2', title: 'Brühe ansetzen', level: 1, order: 1 }];

beforeEach(() => {
  getRolePermissions.mockResolvedValue({});
  subscribeToFaqs.mockImplementation((callback) => { callback(FAQS); return () => {}; });
  getOnboardingTestmodeActive.mockResolvedValue(false);
  getEinfuehrungTexte.mockResolvedValue({});
  // Wie getSettings sie wirklich liefert, mit den Vorgaben für alles, was fehlt: Sonst verlöre ein Feld in „Allgemein“ seinen Wert,
  // sobald die Einstellungen ankommen, während der Reiter noch offen ist
  getSettings.mockResolvedValue(mitVorgaben(LISTEN));
  getSettingsImages.mockResolvedValue({ faviconImage: null, appLogoImage: null, appLogoImageUrl: null });
  saveSettings.mockResolvedValue();
  getAIRecipePrompt.mockResolvedValue('Gespeicherte Anweisung');
  getAIRecipePromptHistory.mockResolvedValue([]);
});

const zeige = async () => {
  render(<Settings onBack={jest.fn()} currentUser={{ id: 'u1', role: 'admin' }} />);
  await screen.findByRole('heading', { name: 'Allgemein' });
};
const oeffne = (name) => act(async () => fireEvent.click(screen.getByRole('button', { name })));

test('Allgemein › Onboarding: „Einführungen für mich wieder zeigen“ wirkt für das eigene Konto, sofort und ohne „Speichern“', async () => {
  vergissEinfuehrungen.mockResolvedValue();
  const aendereNutzer = jest.fn();
  render(<Settings onBack={jest.fn()} currentUser={{ id: 'u1', role: 'admin', einfuehrungenGesehen: ['kochbuch'] }} aendereNutzer={aendereNutzer} />);
  await screen.findByRole('heading', { name: 'Allgemein' });
  await oeffne('Einführungen für mich wieder zeigen');
  expect(vergissEinfuehrungen).toHaveBeenCalledWith('u1');
  expect(aendereNutzer).toHaveBeenCalledWith({ einfuehrungenGesehen: [] });
  expect(saveSettings).not.toHaveBeenCalled();
  expect(aktuellerHinweis().text).toMatch(/erscheinen für dich wieder/);
});

test('lädt KI-Anweisung und Kochschule erst mit ihrem Reiter', async () => {
  await zeige();
  expect(getAIRecipePrompt).not.toHaveBeenCalled();
  expect(subscribeToFaqs).not.toHaveBeenCalled();

  await oeffne('KI-Einstellungen');
  expect(await screen.findByDisplayValue('Gespeicherte Anweisung')).toBeVisible();
  await oeffne('Kochschule');
  expect(screen.getByRole('button', { name: 'Brühe ansetzen bearbeiten' })).toBeVisible();
});

test('angefangene Eingaben stehen nach einem Blick in einen anderen Reiter noch da', async () => {
  await zeige();
  await oeffne('KI-Einstellungen');
  fireEvent.change(await screen.findByDisplayValue('Gespeicherte Anweisung'), { target: { value: 'Mein Entwurf' } });
  await oeffne('Kochschule');
  fireEvent.change(screen.getByPlaceholderText(/^Titel/), { target: { value: 'Teig ruhen lassen' } });

  await oeffne('Allgemein');
  expect(screen.getByDisplayValue('Mein Entwurf')).not.toBeVisible();
  await oeffne('KI-Einstellungen');
  expect(screen.getByDisplayValue('Mein Entwurf')).toBeVisible();
  await oeffne('Kochschule');
  expect(screen.getByDisplayValue('Teig ruhen lassen')).toBeVisible();
  expect(getAIRecipePrompt).toHaveBeenCalledTimes(1);
});

test('wer den Reiter verlässt, löscht sofort; die Snackbar bleibt nicht stehen', async () => {
  await zeige();
  await oeffne('Kochschule');
  fireEvent.click(screen.getByRole('button', { name: 'Brühe ansetzen entfernen' }));
  expect(deleteFaq).not.toHaveBeenCalled();
  await oeffne('Allgemein');
  expect(deleteFaq).toHaveBeenCalledWith('f2');
  await oeffne('Kochschule');
  expect(screen.queryByRole('button', { name: 'Rückgängig' })).not.toBeInTheDocument();
});

test('ein Nachtrag hält beim Verlassen des Reiters nach der laufenden Seite an und lässt sich fortsetzen', async () => {
  let antworte;
  trageTitelUebersetzungenNach.mockImplementation(() => new Promise((resolve) => { antworte = resolve; }));
  await zeige();
  await oeffne('KI-Einstellungen');
  fireEvent.click(screen.getAllByRole('button', { name: 'Übersetzungen nachtragen' })[0]);
  await oeffne('Allgemein');
  await act(async () => antworte({ geprueft: 10, neu: 2, uebersprungen: 8, fehlgeschlagen: [], gesamt: 30, naechsterCursor: 'c1', fertig: false }));
  expect(trageTitelUebersetzungenNach).toHaveBeenCalledTimes(1);

  await oeffne('KI-Einstellungen');
  expect(screen.getByText(/^10 von 30 Rezepte geprüft · 2 übersetzt .*Angehalten\.$/)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Fortsetzen' }));
  expect(trageTitelUebersetzungenNach).toHaveBeenLastCalledWith({ cursor: 'c1' });
});

describe('umbenannte und gelöschte Listeneinträge', () => {
  const DESSERT_WEG = ['mealCategories', [{ von: 'Dessert', nach: null }]];
  const beginne = async () => {
    getRolePermissions.mockResolvedValue({ admin: { editLists: true } });
    await zeige();
    await oeffne('Listen & Kategorien');
    fireEvent.click(await screen.findByRole('button', { name: 'Thai umbenennen' }));
    const feld = screen.getByRole('textbox', { name: 'Thai umbenennen' });
    fireEvent.change(feld, { target: { value: 'Thailändisch' } });
    fireEvent.keyDown(feld, { key: 'Enter' });
    fireEvent.click(screen.getByRole('button', { name: 'Dessert entfernen' }));
  };

  test('gehen erst mit dem Speichern überallhin, auch aus einem anderen Reiter, und vor den Listen', async () => {
    await beginne();
    expect(uebernimmListenAenderungen).not.toHaveBeenCalled();

    await oeffne('Allgemein');
    await oeffne('Einstellungen speichern');
    expect(uebernimmListenAenderungen.mock.calls).toEqual([['cuisineTypes', [{ von: 'Thai', nach: 'Thailändisch' }]], DESSERT_WEG]);
    expect(saveSettings).toHaveBeenCalledWith({ cuisineTypes: ['Italienisch', 'Thailändisch'], mealCategories: [] });
    expect(uebernimmListenAenderungen.mock.invocationCallOrder[1]).toBeLessThan(saveSettings.mock.invocationCallOrder[0]);
  });

  test('scheitert der Server, bleibt die Liste ungespeichert; noch einmal speichern holt alles nach', async () => {
    erwarteMeldung('Fehler beim Speichern der Einstellungen: Error: offline');
    await beginne();
    uebernimmListenAenderungen.mockRejectedValueOnce(new Error('offline'));
    await oeffne('Einstellungen speichern');
    expect(aktuellerHinweis().text).toMatch(/^Fehler beim Speichern/);
    expect(saveSettings).not.toHaveBeenCalled();

    uebernimmListenAenderungen.mockClear();
    await oeffne('Einstellungen speichern');
    expect(uebernimmListenAenderungen.mock.calls).toEqual([['cuisineTypes', [{ von: 'Thai', nach: 'Thailändisch' }]], DESSERT_WEG]);
    expect(saveSettings).toHaveBeenCalledWith({ cuisineTypes: ['Italienisch', 'Thailändisch'], mealCategories: [] });
    expect(aktuellerHinweis().text).toBe('Einstellungen gespeichert.');
  });

  test('während des Speicherns ist der Reiter gesperrt, danach gibt es kein „Rückgängig“ mehr', async () => {
    let fertig;
    await beginne();
    expect(screen.getByRole('button', { name: 'Rückgängig' })).toBeInTheDocument();
    uebernimmListenAenderungen.mockReturnValueOnce(new Promise((resolve) => { fertig = resolve; }));
    const inhalt = document.querySelector('.settings-main');
    const knopf = screen.getByRole('button', { name: 'Einstellungen speichern' });
    await act(async () => fireEvent.click(knopf));

    expect(inhalt).toHaveAttribute('inert');
    expect(knopf).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Rückgängig' })).not.toBeInTheDocument();

    await act(async () => fertig());
    expect(inhalt).not.toHaveAttribute('inert');
    expect(knopf).toBeEnabled();
  });
});
