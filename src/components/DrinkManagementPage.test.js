import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import DrinkManagementPage from './DrinkManagementPage';
import { renderWithProviders, stelleSeiteNach } from '../test-utils';

const mockSaveCustomDrink = jest.fn();
const mockDeleteCustomDrink = jest.fn();
const mockGetCustomLists = jest.fn();
const mockUpdateRecipe = jest.fn();

jest.mock('../utils/eventsFirestore', () => ({
  saveCustomDrink: (...args) => mockSaveCustomDrink(...args),
  deleteCustomDrink: (...args) => mockDeleteCustomDrink(...args),
}));

jest.mock('../utils/userManagement', () => ({
  getUsers: () => Promise.resolve([]),
  canDirectlyEditRecipe: jest.requireActual('../utils/userManagement').canDirectlyEditRecipe,
}));

jest.mock('../utils/recipeFirestore', () => ({
  updateRecipe: (...args) => mockUpdateRecipe(...args),
}));

jest.mock('../utils/customLists', () => ({
  getButtonIcons: () => Promise.resolve({ addRecipe: 'Menü+' }),
  DEFAULT_BUTTON_ICONS: { addRecipe: 'Menü+' },
  getEffectiveIcon: (icons, key) => icons[key] ?? '',
  getDarkModePreference: () => false,
  getCustomLists: (...args) => mockGetCustomLists(...args),
}));

const mockGenerateThumbnailBlob = jest.fn();
const mockBildInErlaubtesFormat = jest.fn();
jest.mock('../utils/imageUtils', () => ({
  isBase64Image: () => false,
  generateThumbnailBlob: (...args) => mockGenerateThumbnailBlob(...args),
  bildInErlaubtesFormat: (...args) => mockBildInErlaubtesFormat(...args),
}));

const mockAnalysiereWeinUrl = jest.fn();
jest.mock('../utils/weinAnalyseService', () => ({
  analysiereWeinUrl: (...args) => mockAnalysiereWeinUrl(...args),
}));

const mockUploadDrinkImage = jest.fn();
const mockUploadDrinkThumbnail = jest.fn();
const mockDeleteRecipeImage = jest.fn();

jest.mock('../utils/storageUtils', () => ({
  uploadDrinkImage: (...args) => mockUploadDrinkImage(...args),
  uploadDrinkThumbnail: (...args) => mockUploadDrinkThumbnail(...args),
  deleteRecipeImage: (...args) => mockDeleteRecipeImage(...args),
}));

describe('DrinkManagementPage', () => {
  const currentUser = { id: 'u1' };

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetCustomLists.mockResolvedValue({ packageUnits: [] });
    mockUpdateRecipe.mockResolvedValue(undefined);
    mockUploadDrinkImage.mockResolvedValue('https://x/drinks/orig.jpg');
    mockUploadDrinkThumbnail.mockResolvedValue('https://x/drinks/thumb.jpg');
    mockGenerateThumbnailBlob.mockResolvedValue(new Blob(['t'], { type: 'image/jpeg' }));
    mockBildInErlaubtesFormat.mockImplementation((file) => Promise.resolve(file));
    mockDeleteRecipeImage.mockResolvedValue(undefined);
    mockSaveCustomDrink.mockResolvedValue('new-id');
  });

  describe('Stelle auf der Seite (Tech-Check P77)', () => {
    const seite = stelleSeiteNach();

    test('ein Getränk öffnet oben, danach geht es in der Liste an der alten Stelle weiter', () => {
      const bier = { id: 'd1', name: 'Eigenes Bier', kategorie: 'bier', einheiten: [], ownerId: 'u1' };
      render(<DrinkManagementPage currentUser={currentUser} customDrinks={[bier]} />);
      seite.scrolle(900);
      fireEvent.click(screen.getByText('Eigenes Bier'));
      expect(screen.getByRole('heading', { level: 2, name: 'Getränk bearbeiten' })).toBeInTheDocument();
      expect(window.scrollY).toBe(0);
      seite.scrolle(100);
      fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
      expect(window.scrollY).toBe(900);
    });
  });

  test('renders the mobile add FAB even in the empty state and opens the create form', () => {
    render(<DrinkManagementPage currentUser={currentUser} />);

    const fabButton = screen.getByRole('button', { name: 'Getränk anlegen' });
    expect(fabButton).toBeInTheDocument();

    fireEvent.click(fabButton);
    expect(screen.getByRole('heading', { level: 2, name: 'Neues Getränk' })).toBeInTheDocument();
  });

  test('category select contains Wein subcategories inside an optgroup', () => {
    render(<DrinkManagementPage currentUser={currentUser} />);

    fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));

    const selects = screen.getAllByRole('combobox');
    // The category select is the one that contains "Keine Kategorie"
    const select = selects.find((s) => s.querySelector('option[value=""]'));
    expect(select).toBeTruthy();

    const weinGroup = select.querySelector('optgroup[label="Wein"]');
    expect(weinGroup).not.toBeNull();

    const weinOptions = within(weinGroup).getAllByRole('option');
    const weinOptionValues = weinOptions.map((o) => o.value);
    expect(weinOptionValues).toContain('wein');
    expect(weinOptionValues).toContain('wein_weisswein');
    expect(weinOptionValues).toContain('wein_rose');
    expect(weinOptionValues).toContain('wein_rotwein');
  });

  test('category select contains Bier subcategories inside an optgroup', () => {
    render(<DrinkManagementPage currentUser={currentUser} />);

    fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));

    const selects = screen.getAllByRole('combobox');
    const select = selects.find((s) => s.querySelector('option[value=""]'));
    expect(select).toBeTruthy();

    const bierGroup = select.querySelector('optgroup[label="Bier"]');
    expect(bierGroup).not.toBeNull();

    const bierOptions = within(bierGroup).getAllByRole('option');
    const bierOptionValues = bierOptions.map((o) => o.value);
    expect(bierOptionValues).toContain('bier');
    expect(bierOptionValues).toContain('bier_koelsch');
    expect(bierOptionValues).toContain('bier_pils');
    expect(bierOptionValues).toContain('bier_weizen');
    expect(bierOptionValues).toContain('bier_alkoholfrei');
  });

  test('displays Weißwein subcategory label in drink list', () => {
    render(
      <DrinkManagementPage
        currentUser={currentUser}
        customDrinks={[{ id: 'd1', name: 'Riesling', kategorie: 'wein_weisswein' }]}
      />
    );

    expect(screen.getAllByText('Weißwein').length).toBeGreaterThan(0);
  });

  test('displays Kölsch subcategory label in drink list', () => {
    render(
      <DrinkManagementPage
        currentUser={currentUser}
        customDrinks={[{ id: 'd2', name: 'Dom Kölsch', kategorie: 'bier_koelsch' }]}
      />
    );

    expect(screen.getAllByText('Kölsch').length).toBeGreaterThan(0);
  });

  test('drink list is grouped by category and sorted by name within each group', () => {
    render(
      <DrinkManagementPage
        currentUser={currentUser}
        customDrinks={[
          { id: 'd1', name: 'Cola', kategorie: 'softdrinks' },
          { id: 'd2', name: 'Rotwein Trocken', kategorie: 'wein_rotwein' },
          { id: 'd3', name: 'Apfelschorle', kategorie: 'softdrinks' },
        ]}
      />
    );

    const list = screen.getByText('Getränke verwalten').closest('.events-page-container').querySelector('.events-list');
    const headers = within(list).getAllByRole('heading', { level: 3, name: /Wasser|Softdrinks|Rotwein/ });
    const headerTexts = headers.map((h) => h.textContent);
    // "Wasser" (predefined Mineralwasser) comes before "Softdrinks", which comes before "Rotwein"
    // per the DRINK_CATEGORIES order.
    expect(headerTexts.indexOf('Wasser')).toBeLessThan(headerTexts.indexOf('Softdrinks'));
    expect(headerTexts.indexOf('Softdrinks')).toBeLessThan(headerTexts.indexOf('Rotwein'));

    const softdrinksHeader = screen.getByRole('heading', { level: 3, name: 'Softdrinks' });
    const softdrinksGroup = softdrinksHeader.closest('.drink-category-group');
    const namesInGroup = within(softdrinksGroup).getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent)
      .filter((text) => text !== 'Softdrinks');
    expect(namesInGroup).toEqual(['Apfelschorle', 'Cola']);
  });

  test('drinks without a category are grouped under "Ohne Kategorie"', () => {
    render(
      <DrinkManagementPage
        currentUser={currentUser}
        customDrinks={[{ id: 'd1', name: 'Mystery Drink', kategorie: '' }]}
      />
    );

    expect(screen.getByRole('heading', { level: 3, name: 'Ohne Kategorie' })).toBeInTheDocument();
  });

  test('unit size select contains the configurable accepted sizes', () => {
    render(<DrinkManagementPage currentUser={currentUser} />);

    fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));

    const selects = screen.getAllByRole('combobox');
    const select = selects.find((s) => s.querySelector('option[value="10"]'));
    expect(select).toBeTruthy();

    const unitLabels = within(select).getAllByRole('option').map((option) => option.textContent);
    expect(unitLabels).toEqual([
      '200 ml',
      '330 ml',
      '500 ml',
      '750 ml',
      '1,0 l',
      '1,5 l',
      '2,0 l',
      '5,0 l',
      '10,0 l',
    ]);
  });

  test('form does not contain removed calculation fields', () => {
    render(<DrinkManagementPage currentUser={currentUser} />);

    fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));

    expect(screen.queryByText(/Berechnungsmodus/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Erwachsene \(L\/Person/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Kinder \(L\/Person/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Anteil Trinker/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Distributionsfaktor/i)).not.toBeInTheDocument();
  });

  test('form contains new unit fields (Einheitsgröße, Einheit, Gebindeinheit, Menge/Gebinde)', () => {
    render(<DrinkManagementPage currentUser={currentUser} />);

    fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));

    expect(screen.getByText('Einheitsgröße')).toBeInTheDocument();
    expect(screen.getByText('Einheit')).toBeInTheDocument();
    expect(screen.getByText('Gebindeinheit')).toBeInTheDocument();
    expect(screen.getByText('Menge/Gebinde')).toBeInTheDocument();
  });

  test('saves drink with einheiten payload', async () => {
    mockSaveCustomDrink.mockResolvedValue('new-drink-id');
    render(<DrinkManagementPage currentUser={currentUser} />);

    fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));

    fireEvent.change(screen.getByRole('textbox', { name: /Name/i }), { target: { value: 'Craft-Bier' } });

    // Fill the Einheit field
    const einheitInput = screen.getByPlaceholderText('z. B. Glas, Flasche, Dose');
    fireEvent.change(einheitInput, { target: { value: 'Glas' } });

    // Fill the Gebindeinheit field
    const gebindeinheitInput = screen.getByPlaceholderText('z. B. Flasche, Dose, Kasten');
    fireEvent.change(gebindeinheitInput, { target: { value: 'Flasche' } });

    // Fill the Menge/Gebinde field
    const einheitenProGebindeInput = screen.getByRole('spinbutton', { name: /Menge\/Gebinde/i });
    fireEvent.change(einheitenProGebindeInput, { target: { value: '24' } });

    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));

    await waitFor(() => {
      expect(mockSaveCustomDrink).toHaveBeenCalledWith(
        currentUser.id,
        expect.objectContaining({
          name: 'Craft-Bier',
          einheiten: [
            expect.objectContaining({
              einheitsgroesse: 0.5,
              einheit: 'Glas',
              gebindeinheit: 'Flasche',
              einheitenProGebinde: 24,
            }),
          ],
        }),
        undefined,
      );
    });
  });

  test('allows adding multiple units to a drink', async () => {
    mockSaveCustomDrink.mockResolvedValue('new-drink-id');
    render(<DrinkManagementPage currentUser={currentUser} />);

    fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));

    fireEvent.change(screen.getByRole('textbox', { name: /Name/i }), { target: { value: 'Party-Bier' } });

    // Fill first einheit
    const firstGebindeinheit = screen.getByPlaceholderText('z. B. Flasche, Dose, Kasten');
    fireEvent.change(firstGebindeinheit, { target: { value: 'Flasche' } });
    const firstEinheitenProGebinde = screen.getByRole('spinbutton', { name: /Menge\/Gebinde/i });
    fireEvent.change(firstEinheitenProGebinde, { target: { value: '1' } });

    // Add a second einheit
    fireEvent.click(screen.getByRole('button', { name: 'Einheit hinzufügen' }));

    // Now there should be two Gebindeinheit inputs
    const gebindeinheitInputs = screen.getAllByPlaceholderText('z. B. Flasche, Dose, Kasten');
    expect(gebindeinheitInputs).toHaveLength(2);

    // Fill second einheit
    fireEvent.change(gebindeinheitInputs[1], { target: { value: 'Kasten' } });
    const einheitenProGebindeInputs = screen.getAllByRole('spinbutton', { name: /Menge\/Gebinde/i });
    fireEvent.change(einheitenProGebindeInputs[1], { target: { value: '24' } });

    // Change unit size for second einheit
    const unitSelects = screen.getAllByRole('combobox');
    const sizeSelects = unitSelects.filter((s) => s.querySelector('option[value="10"]'));
    fireEvent.change(sizeSelects[1], { target: { value: '0.5' } });

    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));

    await waitFor(() => {
      expect(mockSaveCustomDrink).toHaveBeenCalledWith(
        currentUser.id,
        expect.objectContaining({
          name: 'Party-Bier',
          einheiten: expect.arrayContaining([
            expect.objectContaining({ gebindeinheit: 'Flasche', einheitenProGebinde: 1 }),
            expect.objectContaining({ gebindeinheit: 'Kasten', einheitenProGebinde: 24 }),
          ]),
        }),
        undefined,
      );
    });
    expect(mockSaveCustomDrink.mock.calls[0][1].einheiten).toHaveLength(2);
  });

  test('Einheit entfernen wirkt sofort, Rückgängig setzt sie an der alten Stelle wieder ein (Tech-Check D7)', () => {
    render(<DrinkManagementPage currentUser={currentUser} />);
    fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));

    fireEvent.change(screen.getByPlaceholderText('z. B. Flasche, Dose, Kasten'), { target: { value: 'Flasche' } });
    fireEvent.click(screen.getByRole('button', { name: 'Einheit hinzufügen' }));
    fireEvent.change(screen.getAllByPlaceholderText('z. B. Flasche, Dose, Kasten')[1], { target: { value: 'Kasten' } });

    fireEvent.click(screen.getByRole('button', { name: 'Einheit 1 entfernen' }));

    const verbleibend = screen.getAllByPlaceholderText('z. B. Flasche, Dose, Kasten');
    expect(verbleibend).toHaveLength(1);
    expect(verbleibend[0]).toHaveValue('Kasten');
    expect(screen.getByRole('status')).toHaveTextContent('Einheit entfernt.');
    // Bei nur noch einer Einheit gibt es nichts mehr zu entfernen
    expect(screen.queryByRole('button', { name: /^Einheit \d entfernen$/ })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));

    const wieder = screen.getAllByPlaceholderText('z. B. Flasche, Dose, Kasten');
    expect(wieder.map((input) => input.value)).toEqual(['Flasche', 'Kasten']);
    expect(screen.queryByText('Einheit entfernt.')).toBeNull();
  });

  test('gebindeinheit and einheitenProGebinde are optional – saving without them succeeds', async () => {
    mockSaveCustomDrink.mockResolvedValue('new-drink-id');
    render(<DrinkManagementPage currentUser={currentUser} />);

    fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));

    fireEvent.change(screen.getByRole('textbox', { name: /Name/i }), { target: { value: 'Test-Getränk' } });

    // Don't fill Gebindeinheit or Menge/Gebinde
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));

    await waitFor(() => {
      expect(mockSaveCustomDrink).toHaveBeenCalledWith(
        currentUser.id,
        expect.objectContaining({ name: 'Test-Getränk' }),
        undefined,
      );
    });
    expect(screen.queryByText('Bitte alle Felder pro Einheit ausfüllen.')).not.toBeInTheDocument();
  });

  test('displays einheiten info in the drink list card', () => {
    render(
      <DrinkManagementPage
        currentUser={currentUser}
        customDrinks={[{
          id: 'd1',
          name: 'Craft-Bier',
          kategorie: 'bier_koelsch',
          einheiten: [{ einheitsgroesse: 0.5, gebindeinheit: 'Flasche', einheitenProGebinde: 24 }],
        }]}
      />
    );

    expect(screen.getByText('Craft-Bier')).toBeInTheDocument();
    // The card meta shows only the size "500 ml": the category is already the group header,
    // gebindeinheit is hidden in the overview
    const karte = screen.getByText('Craft-Bier').closest('.drink-list-item');
    expect(karte.querySelector('.events-card-meta')).toHaveTextContent(/^500 ml$/);
    expect(screen.queryByText(/Flasche/)).not.toBeInTheDocument();
  });

  test('shows gebindeinheit as select when packageUnits are configured', async () => {
    mockGetCustomLists.mockResolvedValue({
      packageUnits: [
        { id: 'flasche', singular: 'Flasche', plural: 'Flaschen' },
        { id: 'dose', singular: 'Dose', plural: 'Dosen' },
        { id: 'kasten', singular: 'Kasten', plural: 'Kästen' },
      ],
    });

    render(<DrinkManagementPage currentUser={currentUser} />);

    fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));

    await waitFor(() => {
      const selects = screen.getAllByRole('combobox');
      const gebindeinheitSelect = selects.find((s) =>
        s.querySelector('option[value="Flasche"]')
      );
      expect(gebindeinheitSelect).toBeTruthy();
      const options = within(gebindeinheitSelect).getAllByRole('option').map((o) => o.textContent);
      expect(options).toContain('Flasche');
      expect(options).toContain('Dose');
      expect(options).toContain('Kasten');
    });

    // Text input should not be visible when select is shown
    expect(screen.queryByPlaceholderText('z. B. Flasche, Dose, Kasten')).not.toBeInTheDocument();
  });

  test('shows gebindeinheit as text input when no packageUnits are configured', () => {
    render(<DrinkManagementPage currentUser={currentUser} />);

    fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));

    expect(screen.getByPlaceholderText('z. B. Flasche, Dose, Kasten')).toBeInTheDocument();
  });

  test('shows einheit as select when drinkUnits are configured', async () => {
    mockGetCustomLists.mockResolvedValue({
      packageUnits: [],
      drinkUnits: [
        { id: 'glas', singular: 'Glas', plural: 'Gläser' },
        { id: 'flasche', singular: 'Flasche', plural: 'Flaschen' },
        { id: 'dose', singular: 'Dose', plural: 'Dosen' },
      ],
    });

    render(<DrinkManagementPage currentUser={currentUser} />);

    fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));

    await waitFor(() => {
      const selects = screen.getAllByRole('combobox');
      const einheitSelect = selects.find((s) =>
        s.querySelector('option[value="Glas"]')
      );
      expect(einheitSelect).toBeTruthy();
      const options = within(einheitSelect).getAllByRole('option').map((o) => o.textContent);
      expect(options).toContain('Glas');
      expect(options).toContain('Flasche');
      expect(options).toContain('Dose');
    });

    // Text input should not be visible when select is shown
    expect(screen.queryByPlaceholderText('z. B. Glas, Flasche, Dose')).not.toBeInTheDocument();
  });

  test('shows einheit as text input when no drinkUnits are configured', () => {
    render(<DrinkManagementPage currentUser={currentUser} />);

    fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));

    expect(screen.getByPlaceholderText('z. B. Glas, Flasche, Dose')).toBeInTheDocument();
  });

  test('renders the FAB save button in the edit form', () => {
    render(<DrinkManagementPage currentUser={currentUser} />);

    fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));

    const fabButton = screen.getByRole('button', { name: 'Getränk speichern' });
    expect(fabButton).toBeInTheDocument();
    expect(fabButton).toHaveClass('drink-save-fab-button');
  });

  test('predefined drink "Mineralwasser" is always shown in the list', () => {
    render(<DrinkManagementPage currentUser={currentUser} />);

    expect(screen.getByText('Mineralwasser')).toBeInTheDocument();
  });

  test('predefined drink shows category label "Wasser"', () => {
    render(<DrinkManagementPage currentUser={currentUser} />);

    expect(screen.getAllByText('Wasser').length).toBeGreaterThan(0);
  });

  test('predefined drink name field is disabled in edit form', () => {
    render(<DrinkManagementPage currentUser={currentUser} />);

    fireEvent.click(screen.getByText('Mineralwasser'));

    const nameInput = screen.getByRole('textbox', { name: /Name/i });
    expect(nameInput).toBeDisabled();
    expect(nameInput.value).toBe('Mineralwasser');
  });

  test('predefined drink category field is disabled in edit form', () => {
    render(<DrinkManagementPage currentUser={currentUser} />);

    fireEvent.click(screen.getByText('Mineralwasser'));

    const selects = screen.getAllByRole('combobox');
    const categorySelect = selects.find((s) => s.querySelector('option[value="wasser"]'));
    expect(categorySelect).toBeTruthy();
    expect(categorySelect).toBeDisabled();
  });

  test('saving predefined drink persists name/category and updates einheiten', async () => {
    mockSaveCustomDrink.mockResolvedValue(undefined);
    render(<DrinkManagementPage currentUser={currentUser} />);

    fireEvent.click(screen.getByText('Mineralwasser'));

    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));

    await waitFor(() => {
      expect(mockSaveCustomDrink).toHaveBeenCalledWith(
        currentUser.id,
        expect.objectContaining({
          name: 'Mineralwasser',
          kategorie: 'wasser',
          predefined: true,
        }),
        'predefined_mineralwasser',
      );
    });
  });

  test('predefined Mineralwasser row uses persisted data when a custom document exists', () => {
    render(
      <DrinkManagementPage
        currentUser={currentUser}
        customDrinks={[{
          id: 'predefined_mineralwasser',
          name: 'Mineralwasser',
          kategorie: 'wasser',
          predefined: true,
          einheiten: [{
            einheitsgroesse: 1.5,
            einheit: 'Flasche',
            gebindeinheit: 'Kasten',
            einheitenProGebinde: 12,
          }],
        }]}
      />
    );

    expect(screen.getAllByText('Mineralwasser')).toHaveLength(1);
    fireEvent.click(screen.getByText('Mineralwasser'));

    expect(screen.getByPlaceholderText('z. B. Glas, Flasche, Dose')).toHaveValue('Flasche');
    expect(screen.getByPlaceholderText('z. B. Flasche, Dose, Kasten')).toHaveValue('Kasten');
    expect(screen.getByRole('spinbutton', { name: /Menge\/Gebinde/i })).toHaveValue(12);
  });

  describe('recipe linking in the name field', () => {
    const recipes = [
      { id: 'r1', title: 'Mojito', speisekategorie: ['Drinks'] },
      { id: 'r2', title: 'Aperol Spritz', speisekategorie: ['Drinks'] },
      { id: 'r3', title: 'Tomatensoße', speisekategorie: ['Hauptspeisen'] },
    ];

    test('typing # in the name field opens the recipe typeahead with only Drinks-category recipes', () => {
      render(<DrinkManagementPage currentUser={currentUser} recipes={recipes} />);

      fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));
      fireEvent.change(screen.getByRole('textbox', { name: /Name/i }), { target: { value: '#' } });

      expect(screen.getByPlaceholderText('Rezept suchen...')).toBeInTheDocument();
      expect(screen.getByText('Mojito')).toBeInTheDocument();
      expect(screen.getByText('Aperol Spritz')).toBeInTheDocument();
      expect(screen.queryByText('Tomatensoße')).not.toBeInTheDocument();
    });

    test('selecting a recipe from the typeahead links it and shows the recipe name', () => {
      render(<DrinkManagementPage currentUser={currentUser} recipes={recipes} />);

      fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));
      fireEvent.change(screen.getByRole('textbox', { name: /Name/i }), { target: { value: '#Mojito' } });

      fireEvent.click(screen.getByText('Mojito'));

      const nameInput = screen.getByRole('textbox', { name: /Name/i });
      expect(nameInput.value).toBe('Mojito');
      expect(nameInput).toHaveAttribute('readonly');
      expect(screen.queryByPlaceholderText('Rezept suchen...')).not.toBeInTheDocument();
    });

    test('saving a linked drink stores the encoded recipe link as the name', async () => {
      mockSaveCustomDrink.mockResolvedValue('new-drink-id');
      render(<DrinkManagementPage currentUser={currentUser} recipes={recipes} />);

      fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));
      fireEvent.change(screen.getByRole('textbox', { name: /Name/i }), { target: { value: '#Mojito' } });
      fireEvent.click(screen.getByText('Mojito'));

      fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));

      await waitFor(() => {
        expect(mockSaveCustomDrink).toHaveBeenCalledWith(
          currentUser.id,
          expect.objectContaining({ name: '#recipe:r1:Mojito' }),
          undefined,
        );
      });
    });

    test('clearing a linked recipe name makes the field editable again', () => {
      render(<DrinkManagementPage currentUser={currentUser} recipes={recipes} />);

      fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));
      fireEvent.change(screen.getByRole('textbox', { name: /Name/i }), { target: { value: '#Mojito' } });
      fireEvent.click(screen.getByText('Mojito'));

      fireEvent.click(screen.getByRole('button', { name: 'Verknüpfung entfernen' }));

      const nameInput = screen.getByRole('textbox', { name: /Name/i });
      expect(nameInput.value).toBe('');
      expect(nameInput).not.toHaveAttribute('readonly');
    });

    test('shows a free-form ml input for Einheitsgröße instead of the dropdown when the drink is linked to a recipe', () => {
      render(<DrinkManagementPage currentUser={currentUser} recipes={recipes} />);

      fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));
      fireEvent.change(screen.getByRole('textbox', { name: /Name/i }), { target: { value: '#Mojito' } });
      fireEvent.click(screen.getByText('Mojito'));

      expect(screen.getByText('Einheitsgröße (ml)')).toBeInTheDocument();
      expect(screen.getByRole('spinbutton', { name: 'Einheitsgröße (ml)' })).toBeInTheDocument();
      expect(screen.queryByText('Einheitsgröße')).not.toBeInTheDocument();
    });

    test('saving a recipe-linked drink converts the entered ml value to liters', async () => {
      mockSaveCustomDrink.mockResolvedValue('new-drink-id');
      render(<DrinkManagementPage currentUser={currentUser} recipes={recipes} />);

      fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));
      fireEvent.change(screen.getByRole('textbox', { name: /Name/i }), { target: { value: '#Mojito' } });
      fireEvent.click(screen.getByText('Mojito'));

      fireEvent.change(screen.getByRole('spinbutton', { name: 'Einheitsgröße (ml)' }), { target: { value: '250' } });
      fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));

      await waitFor(() => {
        expect(mockSaveCustomDrink).toHaveBeenCalledWith(
          currentUser.id,
          expect.objectContaining({
            einheiten: [expect.objectContaining({ einheitsgroesse: 0.25 })],
          }),
          undefined,
        );
      });
    });

    test('keeps the Einheitsgröße dropdown for drinks that are not linked to a recipe', () => {
      render(<DrinkManagementPage currentUser={currentUser} recipes={recipes} />);

      fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));

      expect(screen.getByText('Einheitsgröße')).toBeInTheDocument();
      expect(screen.queryByText('Einheitsgröße (ml)')).not.toBeInTheDocument();
    });

    test('the drink list shows the linked recipe name instead of the raw link', () => {
      render(
        <DrinkManagementPage
          currentUser={currentUser}
          recipes={recipes}
          customDrinks={[{ id: 'd1', name: '#recipe:r1:Mojito', kategorie: 'longdrink', einheiten: [] }]}
        />
      );

      expect(screen.getByText('Mojito')).toBeInTheDocument();
      expect(screen.queryByText('#recipe:r1:Mojito')).not.toBeInTheDocument();
    });

    describe('ingredient list on the edit page', () => {
      const recipesWithIngredients = [
        {
          id: 'r1',
          title: 'Mojito',
          authorId: 'u1',
          speisekategorie: ['Drinks'],
          portionen: 2,
          ingredients: [
            { type: 'ingredient', text: '50 ml Rum' },
            { type: 'ingredient', text: '2 EL Zucker', includedInCalculation: false },
            { type: 'heading', text: 'Deko' },
          ],
        },
        {
          id: 'r2',
          title: 'Basilikumsirup',
          speisekategorie: ['Drinks'],
          ingredients: [],
        },
      ];

      const recipesWithLinkedIngredient = [
        {
          id: 'r1',
          title: 'Lemon Basil Olive Oil Spritz',
          speisekategorie: ['Drinks'],
          portionen: 2,
          ingredients: [
            { type: 'ingredient', text: '90 ml Gin' },
            { type: 'ingredient', text: '30 ml #recipe:r2:Basilikumsirup' },
          ],
        },
        {
          id: 'r2',
          title: 'Basilikumsirup',
          speisekategorie: ['Drinks'],
          ingredients: [],
        },
      ];

      test('shows the ingredients of the linked recipe with amount and unit', () => {
        render(
          <DrinkManagementPage
            currentUser={currentUser}
            recipes={recipesWithIngredients}
            customDrinks={[{ id: 'd1', name: '#recipe:r1:Mojito', kategorie: 'longdrink', einheiten: [] }]}
          />
        );

        fireEvent.click(screen.getByText('Mojito'));

        // Recipe amounts are stated for the recipe's 2 portions; the Getränk
        // form shows them per single drink/portion (÷ 2).
        expect(screen.getByText('Rum')).toBeInTheDocument();
        expect(screen.getByText('25 ml')).toBeInTheDocument();
        expect(screen.getByText('Zucker')).toBeInTheDocument();
        expect(screen.getByText('1 EL')).toBeInTheDocument();
        // Headings are not rendered as ingredient rows
        expect(screen.queryByText('Deko')).not.toBeInTheDocument();
      });

      test('shows the linked recipe name instead of the raw #recipe link for an ingredient that is itself a recipe link', () => {
        render(
          <DrinkManagementPage
            currentUser={currentUser}
            recipes={recipesWithLinkedIngredient}
            customDrinks={[{ id: 'd1', name: '#recipe:r1:Lemon Basil Olive Oil Spritz', kategorie: 'longdrink', einheiten: [] }]}
          />
        );

        fireEvent.click(screen.getByText('Lemon Basil Olive Oil Spritz'));

        // Recipe amounts are stated for the recipe's 2 portions; the Getränk
        // form shows them per single drink/portion (÷ 2).
        expect(screen.getByText('Basilikumsirup')).toBeInTheDocument();
        expect(screen.getByText('15 ml')).toBeInTheDocument();
        expect(screen.queryByText(/#recipe:/)).not.toBeInTheDocument();
      });

      test('does not show an ingredient list for a normal (non-recipe) drink', () => {
        render(
          <DrinkManagementPage
            currentUser={currentUser}
            recipes={recipesWithIngredients}
            customDrinks={[{ id: 'd1', name: 'Craft-Bier', kategorie: 'bier', einheiten: [] }]}
          />
        );

        fireEvent.click(screen.getByText('Craft-Bier'));

        expect(screen.queryByText('Rum')).not.toBeInTheDocument();
      });

      test('toggling an ingredient persists includedInCalculation on the recipe document', async () => {
        render(
          <DrinkManagementPage
            currentUser={currentUser}
            recipes={recipesWithIngredients}
            customDrinks={[{ id: 'd1', name: '#recipe:r1:Mojito', kategorie: 'longdrink', einheiten: [] }]}
          />
        );

        fireEvent.click(screen.getByText('Mojito'));

        const rumToggle = screen.getByRole('checkbox', { name: 'Rum in Kalkulation berücksichtigen' });
        expect(rumToggle).toBeChecked();
        fireEvent.click(rumToggle);

        await waitFor(() => {
          expect(mockUpdateRecipe).toHaveBeenCalledWith('r1', {
            ingredients: [
              { type: 'ingredient', text: '50 ml Rum', includedInCalculation: false },
              { type: 'ingredient', text: '2 EL Zucker', includedInCalculation: false },
              { type: 'heading', text: 'Deko' },
            ],
          });
        });

        const zuckerToggle = screen.getByRole('checkbox', { name: 'Zucker in Kalkulation berücksichtigen' });
        expect(zuckerToggle).not.toBeChecked();
        fireEvent.click(zuckerToggle);

        await waitFor(() => {
          expect(mockUpdateRecipe).toHaveBeenLastCalledWith('r1', {
            ingredients: [
              { type: 'ingredient', text: '50 ml Rum' },
              { type: 'ingredient', text: '2 EL Zucker', includedInCalculation: true },
              { type: 'heading', text: 'Deko' },
            ],
          });
        });
      });

      test('bei einem fremden Rezept ist der Schalter gesperrt, gespeichert wird nichts (Tech-Check S37)', () => {
        const fremd = recipesWithIngredients.map((r) => (r.id === 'r1' ? { ...r, authorId: 'u2' } : r));
        render(
          <DrinkManagementPage
            currentUser={currentUser}
            recipes={fremd}
            customDrinks={[{ id: 'd1', name: '#recipe:r1:Mojito', kategorie: 'longdrink', einheiten: [] }]}
          />
        );

        fireEvent.click(screen.getByText('Mojito'));

        const rumToggle = screen.getByRole('checkbox', { name: 'Rum in Kalkulation berücksichtigen' });
        expect(rumToggle).toBeDisabled();
        fireEvent.click(rumToggle);
        expect(mockUpdateRecipe).not.toHaveBeenCalled();
        expect(screen.getByText('Was in die Kalkulation zählt, legt der Autor des Rezepts fest.')).toBeInTheDocument();
      });

      test('Admins schalten auch bei fremden Rezepten', async () => {
        const fremd = recipesWithIngredients.map((r) => (r.id === 'r1' ? { ...r, authorId: 'u2' } : r));
        render(
          <DrinkManagementPage
            currentUser={{ id: 'u1', role: 'admin' }}
            recipes={fremd}
            customDrinks={[{ id: 'd1', name: '#recipe:r1:Mojito', kategorie: 'longdrink', einheiten: [] }]}
          />
        );

        fireEvent.click(screen.getByText('Mojito'));
        fireEvent.click(screen.getByRole('checkbox', { name: 'Rum in Kalkulation berücksichtigen' }));
        await waitFor(() => expect(mockUpdateRecipe).toHaveBeenCalledTimes(1));
        expect(screen.queryByText('Was in die Kalkulation zählt, legt der Autor des Rezepts fest.')).not.toBeInTheDocument();
      });
    });
  });

  describe('swipe-delete', () => {
    const createTouchEvent = (type, clientX, clientY) => ({
      touches: [{ clientX, clientY }],
      cancelable: false,
      preventDefault: jest.fn(),
    });

    const craftBierOnly = [{ id: 'd1', name: 'Craft-Bier', kategorie: 'bier', einheiten: [] }];

    test('swipe-delete button appears after swiping a custom drink left', async () => {
      render(<DrinkManagementPage currentUser={currentUser} customDrinks={craftBierOnly} />);

      const drinkContent = screen.getByText('Craft-Bier').closest('.drink-swipe-content');
      expect(drinkContent).toBeInTheDocument();

      fireEvent.touchStart(drinkContent, createTouchEvent('touchstart', 200, 100));
      fireEvent.touchMove(drinkContent, createTouchEvent('touchmove', 130, 100));
      fireEvent.touchEnd(drinkContent, {});

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Craft-Bier löschen' })).toBeInTheDocument();
      });
    });

    test('clicking swipe-delete button calls deleteCustomDrink only after the undo window passes', async () => {
      jest.useFakeTimers();
      try {
        mockDeleteCustomDrink.mockResolvedValue(undefined);

        render(<DrinkManagementPage currentUser={currentUser} customDrinks={craftBierOnly} />);

        const drinkContent = screen.getByText('Craft-Bier').closest('.drink-swipe-content');
        fireEvent.touchStart(drinkContent, createTouchEvent('touchstart', 200, 100));
        fireEvent.touchMove(drinkContent, createTouchEvent('touchmove', 130, 100));
        fireEvent.touchEnd(drinkContent, {});

        await waitFor(() => {
          expect(screen.getByRole('button', { name: 'Craft-Bier löschen' })).toBeInTheDocument();
        });

        fireEvent.click(screen.getByRole('button', { name: 'Craft-Bier löschen' }));

        expect(mockDeleteCustomDrink).not.toHaveBeenCalled();

        await act(async () => {
          jest.advanceTimersByTime(6000);
        });

        expect(mockDeleteCustomDrink).toHaveBeenCalledWith(currentUser.id, 'd1');
      } finally {
        jest.useRealTimers();
      }
    });

    test('undo snackbar appears after deleting a drink', async () => {
      mockDeleteCustomDrink.mockResolvedValue(undefined);

      render(<DrinkManagementPage currentUser={currentUser} customDrinks={craftBierOnly} />);

      const drinkContent = screen.getByText('Craft-Bier').closest('.drink-swipe-content');
      fireEvent.touchStart(drinkContent, createTouchEvent('touchstart', 200, 100));
      fireEvent.touchMove(drinkContent, createTouchEvent('touchmove', 130, 100));
      fireEvent.touchEnd(drinkContent, {});

      await waitFor(() => screen.getByRole('button', { name: 'Craft-Bier löschen' }));
      fireEvent.click(screen.getByRole('button', { name: 'Craft-Bier löschen' }));

      await waitFor(() => {
        expect(screen.getByRole('status')).toHaveTextContent('„Craft-Bier“ gelöscht.');
      });
    });

    test('predefined drinks do not show swipe-delete button', () => {
      render(<DrinkManagementPage currentUser={currentUser} />);

      expect(screen.queryByRole('button', { name: /Mineralwasser löschen/i })).not.toBeInTheDocument();
    });
  });

  describe('shared library across users', () => {
    const otherUsersDrinks = [
      { id: 'd1', name: 'Eigenes Bier', kategorie: 'bier', einheiten: [], ownerId: 'u1' },
      { id: 'd2', name: 'Papas Wein', kategorie: 'wein', einheiten: [], ownerId: 'u2' },
    ];

    test('"Eigene Getränke" is enabled by default and hides other users\' drinks', () => {
      render(<DrinkManagementPage currentUser={currentUser} customDrinks={otherUsersDrinks} />);

      expect(screen.getByRole('checkbox', { name: 'Nur eigene Getränke anzeigen' })).toBeChecked();
      expect(screen.getByText('Eigenes Bier')).toBeInTheDocument();
      expect(screen.queryByText('Papas Wein')).not.toBeInTheDocument();
    });

    test('disabling "Eigene Getränke" shows drinks from other users but does not allow editing or deleting them', () => {
      render(<DrinkManagementPage currentUser={currentUser} customDrinks={otherUsersDrinks} />);

      fireEvent.click(screen.getByRole('checkbox', { name: 'Nur eigene Getränke anzeigen' }));

      expect(screen.getByText('Eigenes Bier')).toBeInTheDocument();
      expect(screen.getByText('Papas Wein')).toBeInTheDocument();

      // Own drink stays editable.
      fireEvent.click(screen.getByText('Eigenes Bier'));
      expect(screen.getByRole('heading', { level: 2, name: 'Getränk bearbeiten' })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));

      // Someone else's drink is not clickable into the full edit form – it
      // opens the "add my own units" form instead.
      fireEvent.click(screen.getByText('Papas Wein'));
      expect(screen.queryByRole('heading', { level: 2, name: 'Getränk bearbeiten' })).not.toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 2, name: 'Zusätzliche Einheiten' })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));

      // Someone else's drink can't be swiped open for deletion either.
      const othersDrinkContent = screen.getByText('Papas Wein').closest('.drink-swipe-content');
      fireEvent.touchStart(othersDrinkContent, { touches: [{ clientX: 200, clientY: 100 }], cancelable: false, preventDefault: jest.fn() });
      fireEvent.touchMove(othersDrinkContent, { touches: [{ clientX: 130, clientY: 100 }], cancelable: false, preventDefault: jest.fn() });
      fireEvent.touchEnd(othersDrinkContent, {});
      expect(screen.queryByRole('button', { name: 'Papas Wein löschen' })).not.toBeInTheDocument();
    });

    test('predefined drinks stay visible while "Eigene Getränke" is enabled', () => {
      render(<DrinkManagementPage currentUser={currentUser} customDrinks={otherUsersDrinks} />);

      expect(screen.getByText('Mineralwasser')).toBeInTheDocument();
    });

    test('does not show the drink creator\'s name', () => {
      render(<DrinkManagementPage currentUser={currentUser} customDrinks={otherUsersDrinks} />);
      fireEvent.click(screen.getByRole('checkbox', { name: 'Nur eigene Getränke anzeigen' }));

      expect(screen.queryByText(/von /)).not.toBeInTheDocument();
    });

    test('a drink belonging to another user gets an anthracite heading instead of the default green', () => {
      render(<DrinkManagementPage currentUser={currentUser} customDrinks={otherUsersDrinks} />);
      fireEvent.click(screen.getByRole('checkbox', { name: 'Nur eigene Getränke anzeigen' }));

      expect(screen.getByText('Eigenes Bier')).not.toHaveClass('drink-list-item-title--foreign');
      expect(screen.getByText('Papas Wein')).toHaveClass('drink-list-item-title--foreign');
    });

    test('saving additional units for another user\'s drink stores them under the current user, not the owner', async () => {
      mockSaveCustomDrink.mockResolvedValue(undefined);

      render(<DrinkManagementPage currentUser={currentUser} customDrinks={otherUsersDrinks} />);
      fireEvent.click(screen.getByRole('checkbox', { name: 'Nur eigene Getränke anzeigen' }));

      fireEvent.click(screen.getByText('Papas Wein'));
      expect(screen.getByRole('heading', { level: 2, name: 'Zusätzliche Einheiten' })).toBeInTheDocument();
      // No name/category fields to edit for a foreign drink.
      expect(screen.queryByRole('textbox', { name: /Name/i })).not.toBeInTheDocument();

      const einheitInput = screen.getByPlaceholderText('z. B. Glas, Flasche, Dose');
      fireEvent.change(einheitInput, { target: { value: 'Piccolo' } });

      fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));

      await waitFor(() => {
        expect(mockSaveCustomDrink).toHaveBeenCalledWith(
          currentUser.id,
          expect.objectContaining({
            extendsOwnerId: 'u2',
            einheiten: [expect.objectContaining({ einheit: 'Piccolo' })],
          }),
          'd2',
        );
      });
    });

    test('an admin keeps full edit access to another user\'s drink instead of the add-units form', () => {
      render(
        <DrinkManagementPage
          currentUser={{ id: 'u1', role: 'admin' }}
          customDrinks={otherUsersDrinks}
        />
      );
      fireEvent.click(screen.getByRole('checkbox', { name: 'Nur eigene Getränke anzeigen' }));

      fireEvent.click(screen.getByText('Papas Wein'));
      expect(screen.getByRole('heading', { level: 2, name: 'Getränk bearbeiten' })).toBeInTheDocument();
    });
  });

  describe('Getränkebild', () => {
    const chooseImage = async () => {
      const file = new File(['x'], 'bier.png', { type: 'image/png' });
      const input = document.getElementById('drinkImageFile');
      await act(async () => {
        fireEvent.change(input, { target: { files: [file] } });
      });
    };

    test('lädt ein Bild hoch, zeigt die Kachel und speichert es am Getränk', async () => {
      render(<DrinkManagementPage currentUser={currentUser} />);
      fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));
      fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Craft-Bier' } });

      await chooseImage();

      expect(mockUploadDrinkImage).toHaveBeenCalledTimes(1);
      // Upload unter der eigenen uid (storage.rules, Tech-Check S25)
      expect(mockUploadDrinkImage.mock.calls[0][1]).toBe('u1');
      expect(mockUploadDrinkThumbnail.mock.calls[0][1]).toBe('u1');
      // Freigestellte Bilder behalten in der Vorschau den transparenten Grund (PNG statt JPEG)
      expect(mockGenerateThumbnailBlob.mock.calls[0][4]).toBe(true);
      expect(screen.getByAltText('Getränkebild')).toHaveAttribute('src', 'https://x/drinks/thumb.jpg');

      fireEvent.click(screen.getByRole('button', { name: 'Getränk speichern' }));
      await waitFor(() => expect(mockSaveCustomDrink).toHaveBeenCalled());
      expect(mockSaveCustomDrink.mock.calls[0][1].image).toEqual({
        url: 'https://x/drinks/orig.jpg',
        thumbnailUrl: 'https://x/drinks/thumb.jpg',
      });
    });

    // iPhone über „Dateien“: HEIC wird vor dem Hochladen umgewandelt (freigestellt: PNG)
    test('lädt ein HEIC umgewandelt hoch, Original und Vorschau aus derselben Datei', async () => {
      const heic = new File(['x'], 'IMG_9873.HEIC', { type: 'image/heic' });
      const png = new File(['p'], 'IMG_9873.png', { type: 'image/png' });
      mockBildInErlaubtesFormat.mockResolvedValue(png);
      render(<DrinkManagementPage currentUser={currentUser} />);
      fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));

      await act(async () => {
        fireEvent.change(document.getElementById('drinkImageFile'), { target: { files: [heic] } });
      });

      expect(mockBildInErlaubtesFormat).toHaveBeenCalledWith(heic);
      expect(mockUploadDrinkImage.mock.calls[0][0]).toBe(png);
      expect(mockGenerateThumbnailBlob.mock.calls[0][0]).toBe(png);
      expect(screen.getByAltText('Getränkebild')).toBeInTheDocument();
    });

    test('Entfernen nutzt DeleteRowButton und löscht die Dateien erst nach dem Speichern', async () => {
      const drink = {
        id: 'd1',
        name: 'Apfelsaft',
        einheiten: [{ einheitsgroesse: 0.5 }],
        image: { url: 'https://x/drinks/old.jpg', thumbnailUrl: 'https://x/drinks/old-t.jpg' },
      };
      render(<DrinkManagementPage currentUser={currentUser} customDrinks={[drink]} />);
      fireEvent.click(screen.getByText('Apfelsaft'));

      fireEvent.click(screen.getByRole('button', { name: 'Getränkebild entfernen' }));
      expect(screen.queryByAltText('Getränkebild')).not.toBeInTheDocument();
      expect(mockDeleteRecipeImage).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole('button', { name: 'Getränk aktualisieren' }));
      await waitFor(() => expect(mockSaveCustomDrink).toHaveBeenCalled());
      expect(mockSaveCustomDrink.mock.calls[0][1].image).toBeNull();
      await waitFor(() => {
        expect(mockDeleteRecipeImage).toHaveBeenCalledWith('https://x/drinks/old.jpg');
        expect(mockDeleteRecipeImage).toHaveBeenCalledWith('https://x/drinks/old-t.jpg');
      });
    });

    test('Abbrechen verwirft ein neu hochgeladenes Bild, behält aber das gespeicherte', async () => {
      render(<DrinkManagementPage currentUser={currentUser} />);
      fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));
      await chooseImage();

      fireEvent.click(screen.getByRole('button', { name: 'Getränkbearbeitung abbrechen' }));
      await waitFor(() => {
        expect(mockDeleteRecipeImage).toHaveBeenCalledWith('https://x/drinks/orig.jpg');
        expect(mockDeleteRecipeImage).toHaveBeenCalledWith('https://x/drinks/thumb.jpg');
      });
      expect(mockSaveCustomDrink).not.toHaveBeenCalled();
    });

    // Vorschauen freigestellter Bilder waren bis Dezember 2026 JPEG mit schwarzem Grund: dann das Original zeigen
    describe('Vorschau in Liste und Formular', () => {
      const storageUrl = (datei) => `https://firebasestorage.googleapis.com/v0/b/demo/o/drinks%2Fu1%2F${datei}?alt=media&token=t`;
      const zeigeGetraenk = (image) => {
        const drink = { id: 'd1', name: 'Riesling', einheiten: [{ einheitsgroesse: 0.75 }], image };
        const { container } = render(<DrinkManagementPage currentUser={currentUser} customDrinks={[drink]} />);
        const listenBild = container.querySelector('.drink-list-item-thumb').getAttribute('src');
        fireEvent.click(screen.getByText('Riesling'));
        return { listenBild, formularBild: screen.getByAltText('Getränkebild').getAttribute('src') };
      };

      test.each(['png', 'webp', 'gif'])('zeigt bei einem %s-Original mit JPEG-Vorschau das Original', (endung) => {
        const image = { url: storageUrl(`1-a.${endung}`), thumbnailUrl: storageUrl('thumb-1-a.jpg') };
        expect(zeigeGetraenk(image)).toEqual({ listenBild: image.url, formularBild: image.url });
      });

      test('nutzt die PNG-Vorschau eines freigestellten Bildes', () => {
        const image = { url: storageUrl('1-a.png'), thumbnailUrl: storageUrl('thumb-1-a.png') };
        expect(zeigeGetraenk(image)).toEqual({ listenBild: image.thumbnailUrl, formularBild: image.thumbnailUrl });
      });

      test('nutzt bei einem JPEG-Foto die JPEG-Vorschau', () => {
        const image = { url: storageUrl('1-a.jpg'), thumbnailUrl: storageUrl('thumb-1-a.jpg') };
        expect(zeigeGetraenk(image)).toEqual({ listenBild: image.thumbnailUrl, formularBild: image.thumbnailUrl });
      });

      test('zeigt ohne Vorschau das Original', () => {
        const image = { url: storageUrl('1-a.png'), thumbnailUrl: null };
        expect(zeigeGetraenk(image)).toEqual({ listenBild: image.url, formularBild: image.url });
      });
    });

    test('zeigt eine Fehlermeldung, wenn der Upload fehlschlägt', async () => {
      mockUploadDrinkImage.mockRejectedValue(new Error('boom'));
      jest.spyOn(console, 'error').mockImplementation(() => {});
      render(<DrinkManagementPage currentUser={currentUser} />);
      fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));
      await chooseImage();

      expect(screen.getByText(/Das Bild konnte nicht hochgeladen werden/)).toBeInTheDocument();
      expect(screen.queryByAltText('Getränkebild')).not.toBeInTheDocument();
    });
  });
});

describe('DrinkManagementPage in anderer Sprache (Mehrsprachigkeit PR 6k)', () => {
  const currentUser = { id: 'u1' };

  beforeEach(() => {
    mockGetCustomLists.mockResolvedValue({ packageUnits: [] });
  });

  test('Englisch: Gruppen nach übersetzter Kategorie und Größen im Zahlenformat der Sprache', () => {
    renderWithProviders(
      <DrinkManagementPage
        currentUser={currentUser}
        customDrinks={[
          { id: 'd1', name: 'Riesling', kategorie: 'wein_weisswein' },
          { id: 'd2', name: 'Mystery Drink', kategorie: '' },
        ]}
      />,
      { sprache: 'en' }
    );

    expect(screen.getByText('Manage drinks')).toBeInTheDocument();
    expect(screen.getAllByText('White wine').length).toBeGreaterThan(0);
    expect(screen.getByText('No category')).toBeInTheDocument();
    // Das vordefinierte Mineralwasser steht immer in der Liste, gespeichert bleibt der deutsche Name
    expect(screen.getByText('Mineral water')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Add drink'));
    expect(screen.getByText('New drink')).toBeInTheDocument();
    expect(screen.getByText('1.5 l')).toBeInTheDocument();
    expect(screen.getByText('330 ml')).toBeInTheDocument();
  });

  test('Französisch: Kategorien im Formular als Gruppen der Sprache', () => {
    renderWithProviders(<DrinkManagementPage currentUser={currentUser} />, { sprache: 'fr' });

    expect(screen.getByText('Aucune boisson ajoutée pour l’instant.')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Ajouter une boisson'));

    expect(screen.getByText('Nouvelle boisson')).toBeInTheDocument();
    expect(document.querySelector('optgroup[label="Vin"]')).not.toBeNull();
    expect(screen.getByText('Vin blanc')).toBeInTheDocument();
    expect(screen.getByText('1,5 l')).toBeInTheDocument();
  });
});

describe('DrinkManagementPage: Herkunftsland, Rebsorte(n) und Geschmacksprofil', () => {
  const currentUser = { id: 'u1' };

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetCustomLists.mockResolvedValue({ packageUnits: [] });
    mockSaveCustomDrink.mockResolvedValue('new-id');
  });

  const neuesGetraenk = (name, kategorie) => {
    fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));
    fireEvent.change(screen.getByRole('textbox', { name: /Name/i }), { target: { value: name } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Getränkekategorie' }), { target: { value: kategorie } });
  };

  const rebsortenFelder = () => screen.getAllByRole('combobox', { name: /^Rebsorte \d+$/ });

  test('Herkunftsland gibt es für jedes Getränk, gespeichert wird der Ländercode', async () => {
    render(<DrinkManagementPage currentUser={currentUser} />);
    neuesGetraenk('Dom Kölsch', 'bier_koelsch');

    const land = screen.getByRole('combobox', { name: 'Herkunftsland' });
    expect(within(land).getByRole('option', { name: 'Keine Angabe' })).toHaveValue('');
    fireEvent.change(land, { target: { value: 'DE' } });
    expect(land).toHaveDisplayValue('Deutschland');

    // Rebsorten und Geschmacksprofil gibt es bei Bier nicht
    expect(screen.queryByText('Rebsorte(n)')).toBeNull();
    expect(screen.queryByText('Geschmacksprofil')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(mockSaveCustomDrink).toHaveBeenCalled());
    expect(mockSaveCustomDrink.mock.calls[0][1]).toEqual(expect.objectContaining({
      name: 'Dom Kölsch',
      herkunftsland: 'DE',
      rebsorten: [],
      geschmacksprofil: [],
    }));
  });

  test('ohne Angabe wird kein Herkunftsland gespeichert', async () => {
    render(<DrinkManagementPage currentUser={currentUser} />);
    neuesGetraenk('Hauswein', 'wein');
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(mockSaveCustomDrink).toHaveBeenCalled());
    expect(mockSaveCustomDrink.mock.calls[0][1]).toEqual(expect.objectContaining({
      herkunftsland: null,
      rebsorten: [],
      geschmacksprofil: [],
    }));
  });

  test('Wein: mehrere Rebsorten und Geschmacksprofil werden bereinigt gespeichert', async () => {
    render(<DrinkManagementPage currentUser={currentUser} />);
    neuesGetraenk('Cuvée Weiß', 'wein_weisswein');

    expect(screen.getByText('Rebsorte(n)')).toBeInTheDocument();
    fireEvent.change(rebsortenFelder()[0], { target: { value: ' Riesling ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Rebsorte hinzufügen' }));
    fireEvent.change(rebsortenFelder()[1], { target: { value: 'Silvaner' } });
    fireEvent.click(screen.getByRole('button', { name: 'Rebsorte hinzufügen' }));
    fireEvent.change(rebsortenFelder()[2], { target: { value: 'riesling' } });
    // Vorschläge über eine datalist
    expect(rebsortenFelder()[0]).toHaveAttribute('list', 'drinkRebsortenVorschlaege');
    expect(document.querySelector('#drinkRebsortenVorschlaege option[value="Grauburgunder"]')).not.toBeNull();

    const fruchtbetont = screen.getByRole('button', { name: 'fruchtbetont' });
    expect(fruchtbetont).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(fruchtbetont);
    fireEvent.click(screen.getByRole('button', { name: 'aromatisch' }));
    fireEvent.click(screen.getByRole('button', { name: 'trocken' }));
    fireEvent.click(screen.getByRole('button', { name: 'trocken' }));
    expect(fruchtbetont).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'trocken' })).toHaveAttribute('aria-pressed', 'false');

    fireEvent.change(screen.getByRole('combobox', { name: 'Herkunftsland' }), { target: { value: 'AT' } });
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));

    await waitFor(() => expect(mockSaveCustomDrink).toHaveBeenCalled());
    expect(mockSaveCustomDrink.mock.calls[0][1]).toEqual(expect.objectContaining({
      kategorie: 'wein_weisswein',
      herkunftsland: 'AT',
      rebsorten: ['Riesling', 'Silvaner'],
      geschmacksprofil: ['fruchtbetont', 'aromatisch'],
    }));
  });

  test('Sekt fragt ebenfalls nach Rebsorte(n) und Geschmacksprofil', () => {
    render(<DrinkManagementPage currentUser={currentUser} />);
    neuesGetraenk('Winzersekt', 'sekt');
    expect(screen.getByText('Rebsorte(n)')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Geschmacksprofil' })).toBeInTheDocument();
  });

  test('Wechsel von Wein zu einer anderen Kategorie speichert keine unsichtbaren Rebsorten', async () => {
    render(
      <DrinkManagementPage
        currentUser={currentUser}
        customDrinks={[{
          id: 'w1',
          ownerId: 'u1',
          name: 'Versehen',
          kategorie: 'wein_rotwein',
          rebsorten: ['Merlot'],
          geschmacksprofil: ['samtig'],
          einheiten: [{ einheitsgroesse: 0.75 }],
        }]}
      />
    );
    fireEvent.click(screen.getByText('Versehen'));
    fireEvent.change(screen.getByRole('combobox', { name: 'Getränkekategorie' }), { target: { value: 'spirituosen' } });
    expect(screen.queryByText('Rebsorte(n)')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(mockSaveCustomDrink).toHaveBeenCalled());
    expect(mockSaveCustomDrink.mock.calls[0][1]).toEqual(expect.objectContaining({
      kategorie: 'spirituosen',
      rebsorten: [],
      geschmacksprofil: [],
    }));
  });

  test('Karte zeigt Größen und Geschmacksprofil, aber weder Kategorie noch Rebsorten noch Land; Bearbeiten füllt die Felder', () => {
    render(
      <DrinkManagementPage
        currentUser={currentUser}
        customDrinks={[{
          id: 'w1',
          ownerId: 'u1',
          name: 'Gutsriesling',
          kategorie: 'wein_weisswein',
          herkunftsland: 'DE',
          rebsorten: ['Riesling', 'Silvaner'],
          geschmacksprofil: ['aromatisch', 'fruchtbetont'],
          einheiten: [{ einheitsgroesse: 0.75 }],
        }]}
      />
    );

    const karte = screen.getByText('Gutsriesling').closest('.drink-list-item');
    const profil = karte.querySelector('.drink-list-item-profil');
    expect(profil).toHaveTextContent(/^fruchtbetont, aromatisch$/);
    // Einzeilig mit „…“ (CSS), der volle Text steht im Tooltip
    expect(profil).toHaveAttribute('title', 'fruchtbetont, aromatisch');
    expect(karte).toHaveTextContent('750 ml');
    expect(karte).not.toHaveTextContent(/Riesling,|Silvaner|Deutschland|Weißwein/);

    fireEvent.click(screen.getByText('Gutsriesling'));
    expect(rebsortenFelder().map((feld) => feld.value)).toEqual(['Riesling', 'Silvaner']);
    expect(screen.getByRole('button', { name: 'aromatisch' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'fruchtbetont' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'mineralisch' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('combobox', { name: 'Herkunftsland' })).toHaveValue('DE');
  });

  test('Getränk ohne die neuen Angaben zeigt keine zweite Zeile', () => {
    render(
      <DrinkManagementPage
        currentUser={currentUser}
        customDrinks={[{ id: 'b1', ownerId: 'u1', name: 'Pils', kategorie: 'bier_pils' }]}
      />
    );
    expect(document.querySelector('.drink-list-item-profil')).toBeNull();
  });

  test('Rebsorte entfernen wirkt sofort, Rückgängig setzt sie an der alten Stelle wieder ein', () => {
    render(<DrinkManagementPage currentUser={currentUser} />);
    neuesGetraenk('Cuvée Rot', 'wein_rotwein');
    fireEvent.change(rebsortenFelder()[0], { target: { value: 'Merlot' } });
    fireEvent.click(screen.getByRole('button', { name: 'Rebsorte hinzufügen' }));
    fireEvent.change(rebsortenFelder()[1], { target: { value: 'Cabernet Sauvignon' } });

    fireEvent.click(screen.getByRole('button', { name: 'Rebsorte 1 entfernen' }));
    expect(rebsortenFelder().map((feld) => feld.value)).toEqual(['Cabernet Sauvignon']);
    expect(screen.getByRole('status')).toHaveTextContent('Rebsorte entfernt.');
    // Die letzte Zeile bleibt zum Eintippen stehen
    expect(screen.queryByRole('button', { name: /^Rebsorte \d entfernen$/ })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
    expect(rebsortenFelder().map((feld) => feld.value)).toEqual(['Merlot', 'Cabernet Sauvignon']);
  });

  test('eine leere Rebsorten-Zeile verschwindet ohne Snackbar', () => {
    render(<DrinkManagementPage currentUser={currentUser} />);
    neuesGetraenk('Cuvée Rot', 'wein_rotwein');
    fireEvent.change(rebsortenFelder()[0], { target: { value: 'Merlot' } });
    fireEvent.click(screen.getByRole('button', { name: 'Rebsorte hinzufügen' }));

    fireEvent.click(screen.getByRole('button', { name: 'Rebsorte 2 entfernen' }));
    expect(rebsortenFelder().map((feld) => feld.value)).toEqual(['Merlot']);
    expect(screen.queryByRole('status')).toBeNull();
  });

  test('Englisch und Französisch: Land und Geschmacksprofil in der Sprache der App', () => {
    const wein = {
      id: 'w1',
      ownerId: 'u1',
      name: 'Gutsriesling',
      kategorie: 'wein_weisswein',
      herkunftsland: 'DE',
      rebsorten: ['Riesling'],
      geschmacksprofil: ['fruchtbetont'],
    };
    const { unmount } = renderWithProviders(<DrinkManagementPage currentUser={currentUser} customDrinks={[wein]} />, { sprache: 'en' });
    // Auf der Karte nur das Geschmacksprofil; das Land steht im Formular
    expect(document.querySelector('.drink-list-item-profil')).toHaveTextContent(/^fruit-forward$/);
    fireEvent.click(screen.getByText('Gutsriesling'));
    expect(screen.getByText('Grape variety (varieties)')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Country of origin' })).toHaveDisplayValue('Germany');
    unmount();

    renderWithProviders(<DrinkManagementPage currentUser={currentUser} customDrinks={[wein]} />, { sprache: 'fr' });
    expect(document.querySelector('.drink-list-item-profil')).toHaveTextContent(/^fruité$/);
    fireEvent.click(screen.getByText('Gutsriesling'));
    expect(screen.getByText('Cépage(s)')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Profil gustatif' })).toBeInTheDocument();
  });
});

describe('DrinkManagementPage: Wein per Weblink bestimmen (KI)', () => {
  const mitWebimport = { id: 'u1', webimport: true };

  const ANALYSE = {
    erkannt: true,
    name: 'Weingut Keller Riesling trocken',
    art: 'weisswein',
    herkunftsland: 'DE',
    rebsorten: ['Riesling'],
    geschmacksprofil: ['trocken', 'frisch', 'mineralisch'],
    geschaetzt: false,
    seiteGelesen: true,
    url: 'https://www.weinhandel.de/keller-riesling',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetCustomLists.mockResolvedValue({ packageUnits: [] });
    mockSaveCustomDrink.mockResolvedValue('new-id');
    mockAnalysiereWeinUrl.mockResolvedValue(ANALYSE);
  });

  const rebsortenFelder = () => screen.getAllByRole('combobox', { name: /^Rebsorte \d+$/ });
  const oeffneAnalyse = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Wein per Weblink bestimmen' }));
    return screen.getByRole('dialog', { name: 'Wein oder Sekt per Weblink bestimmen' });
  };
  const analysiere = async (dialog, url) => {
    fireEvent.change(within(dialog).getByLabelText('Weblink'), { target: { value: url } });
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Analysieren' }));
    });
  };

  test('ohne Berechtigung webimport kein Stift: der runde Button speichert gleich', () => {
    render(<DrinkManagementPage currentUser={{ id: 'u1' }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));
    expect(screen.queryByRole('button', { name: 'Wein per Weblink bestimmen' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Getränk speichern' })).not.toHaveClass('ist-ki');
  });

  test('runder Button wie bei Rezepten: Stift, solange am Getränk nichts geändert ist, sonst Speichern', () => {
    render(
      <DrinkManagementPage
        currentUser={mitWebimport}
        customDrinks={[{ id: 'w1', ownerId: 'u1', name: 'Hauswein', kategorie: 'wein_rotwein', einheiten: [{ einheitsgroesse: 0.75 }] }]}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));
    // Nur der runde Button öffnet die Weblink-Pille, kein eigener Knopf neben dem Namen
    const fab = screen.getByRole('button', { name: 'Wein per Weblink bestimmen' });
    expect(fab).toHaveClass('drink-save-fab-button', 'ist-ki');

    const name = screen.getByRole('textbox', { name: /^Name/ });
    fireEvent.change(name, { target: { value: 'Grauburgunder' } });
    expect(fab).toHaveAccessibleName('Getränk speichern');
    expect(fab).not.toHaveClass('ist-ki');
    // Zurück auf den Ausgangsstand: wieder der Stift
    fireEvent.change(name, { target: { value: '' } });
    expect(fab).toHaveAccessibleName('Wein per Weblink bestimmen');

    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    fireEvent.click(screen.getByText('Hauswein'));
    const fabBearbeiten = screen.getByRole('button', { name: 'Wein per Weblink bestimmen' });
    fireEvent.change(screen.getByRole('combobox', { name: 'Getränkekategorie' }), { target: { value: 'wein_rose' } });
    expect(fabBearbeiten).toHaveAccessibleName('Getränk aktualisieren');
  });

  test('übernimmt Name, Kategorie, Land, Rebsorte und Profil ins Formular; gespeichert wird erst mit Speichern', async () => {
    render(<DrinkManagementPage currentUser={mitWebimport} />);
    fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));

    const dialog = oeffneAnalyse();
    await analysiere(dialog, 'www.weinhandel.de/keller-riesling');

    expect(mockAnalysiereWeinUrl).toHaveBeenCalledWith('https://www.weinhandel.de/keller-riesling');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(mockSaveCustomDrink).not.toHaveBeenCalled();

    expect(screen.getByRole('textbox', { name: /^Name/ })).toHaveValue('Weingut Keller Riesling trocken');
    expect(screen.getByRole('combobox', { name: 'Getränkekategorie' })).toHaveValue('wein_weisswein');
    expect(screen.getByRole('combobox', { name: 'Herkunftsland' })).toHaveValue('DE');
    expect(rebsortenFelder().map((feld) => feld.value)).toEqual(['Riesling']);
    expect(screen.getByRole('button', { name: 'mineralisch' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'fruchtbetont' })).toHaveAttribute('aria-pressed', 'false');
    // Kein Weblink-Feld im Formular: der Link steht in der Pille
    expect(screen.queryByLabelText('Weblink')).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Übernommen aus weinhandel.de: Name, Getränkekategorie, Herkunftsland, Rebsorte(n), Geschmacksprofil. Prüfe die Angaben und speichere.'
    );

    // Nachträglich ändern wie sonst auch
    fireEvent.click(screen.getByRole('button', { name: 'fruchtbetont' }));
    fireEvent.change(rebsortenFelder()[0], { target: { value: 'Riesling (Alte Reben)' } });
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));

    await waitFor(() => expect(mockSaveCustomDrink).toHaveBeenCalled());
    expect(mockSaveCustomDrink.mock.calls[0][1]).toEqual(expect.objectContaining({
      name: 'Weingut Keller Riesling trocken',
      kategorie: 'wein_weisswein',
      herkunftsland: 'DE',
      rebsorten: ['Riesling (Alte Reben)'],
      geschmacksprofil: ['trocken', 'frisch', 'fruchtbetont', 'mineralisch'],
      quelleUrl: 'https://www.weinhandel.de/keller-riesling',
    }));
  });

  test('beim Bearbeiten bleibt der Name, das Fenster startet mit dem gespeicherten Weblink; Hinweis auf Ergänztes', async () => {
    mockAnalysiereWeinUrl.mockResolvedValue({ ...ANALYSE, art: 'schaumwein', geschaetzt: true, seiteGelesen: false });
    render(
      <DrinkManagementPage
        currentUser={mitWebimport}
        customDrinks={[{
          id: 's1',
          ownerId: 'u1',
          name: 'Hochzeitssekt',
          kategorie: 'sekt',
          quelleUrl: 'https://sekt.example/brut',
          einheiten: [{ einheitsgroesse: 0.75 }],
        }]}
      />
    );
    fireEvent.click(screen.getByText('Hochzeitssekt'));
    const dialog = oeffneAnalyse();
    expect(within(dialog).getByLabelText('Weblink')).toHaveValue('https://sekt.example/brut');
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Analysieren' }));
    });

    expect(mockAnalysiereWeinUrl).toHaveBeenCalledWith('https://sekt.example/brut');
    expect(screen.getByRole('textbox', { name: /^Name/ })).toHaveValue('Hochzeitssekt');
    const hinweis = screen.getByRole('status');
    expect(hinweis).toHaveTextContent('Übernommen aus weinhandel.de: Herkunftsland, Rebsorte(n), Geschmacksprofil.');
    expect(hinweis).toHaveTextContent('Rebsorte oder Geschmack stehen nicht auf der Seite, die KI hat sie ergänzt.');
    expect(hinweis).toHaveTextContent('Die Seite ließ sich nicht lesen, die Angaben stammen nur aus dem Link.');
  });

  test('kein Wein erkannt: Eingabe bleibt offen mit Hinweis, Formular unverändert; Escape schließt', async () => {
    mockAnalysiereWeinUrl.mockResolvedValue({ erkannt: false, art: 'kein_wein', rebsorten: [], geschmacksprofil: [] });
    render(<DrinkManagementPage currentUser={mitWebimport} />);
    fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));
    const dialog = oeffneAnalyse();
    await analysiere(dialog, 'https://www.weinhandel.de/rotweine');

    expect(within(dialog).getByRole('alert')).toHaveTextContent('Auf dieser Seite wurde kein einzelner Wein oder Sekt erkannt.');
    expect(screen.getByRole('textbox', { name: /^Name/ })).toHaveValue('');

    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  describe('runder Button wie im Rezeptformular (Handy)', () => {
    const breiteVorher = window.innerWidth;
    beforeEach(() => { window.innerWidth = 390; });
    afterEach(() => { window.innerWidth = breiteVorher; });

    test('Stift öffnet, ohne Link „Zurück zum Formular“, mit Link „Analysieren“; nach der Übernahme Speichern', async () => {
      render(<DrinkManagementPage currentUser={mitWebimport} />);
      fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));
      expect(screen.getByRole('button', { name: 'Wein per Weblink bestimmen' })).toHaveClass('drink-save-fab-button');

      const dialog = oeffneAnalyse();
      // Auf dem Handy steht kein eigener Knopf in der Pille, der runde Button übernimmt
      expect(within(dialog).queryByRole('button')).toBeNull();
      const fab = screen.getByRole('button', { name: 'Zurück zum Formular' });
      expect(fab).toHaveClass('version-describing');

      fireEvent.change(within(dialog).getByLabelText('Weblink'), { target: { value: 'www.weinhandel.de/keller-riesling' } });
      expect(fab).toHaveAccessibleName('Analysieren');
      await act(async () => { fireEvent.click(fab); });

      expect(mockAnalysiereWeinUrl).toHaveBeenCalledWith('https://www.weinhandel.de/keller-riesling');
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(fab).toHaveAccessibleName('Getränk speichern');
      expect(fab).not.toHaveClass('version-describing');
      expect(screen.getByRole('textbox', { name: /^Name/ })).toHaveValue('Weingut Keller Riesling trocken');
      expect(mockSaveCustomDrink).not.toHaveBeenCalled();
    });

    test('ohne Link schließt der runde Button die Eingabe, ohne die KI zu fragen', () => {
      render(<DrinkManagementPage currentUser={mitWebimport} />);
      fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));
      oeffneAnalyse();
      fireEvent.click(screen.getByRole('button', { name: 'Zurück zum Formular' }));
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(mockAnalysiereWeinUrl).not.toHaveBeenCalled();
      expect(mockSaveCustomDrink).not.toHaveBeenCalled();
    });

    test('Link geleert, Stift: der gespeicherte Weblink fällt weg', async () => {
      render(
        <DrinkManagementPage
          currentUser={mitWebimport}
          customDrinks={[{ id: 's1', ownerId: 'u1', name: 'Hochzeitssekt', kategorie: 'sekt', quelleUrl: 'https://sekt.example/brut', einheiten: [{ einheitsgroesse: 0.75 }] }]}
        />
      );
      fireEvent.click(screen.getByText('Hochzeitssekt'));
      const dialog = oeffneAnalyse();
      fireEvent.change(within(dialog).getByLabelText('Weblink'), { target: { value: '' } });
      fireEvent.click(screen.getByRole('button', { name: 'Zurück zum Formular' }));
      expect(screen.queryByRole('dialog')).toBeNull();

      fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
      await waitFor(() => expect(mockSaveCustomDrink).toHaveBeenCalled());
      expect(mockSaveCustomDrink.mock.calls[0][1]).toEqual(expect.objectContaining({ quelleUrl: null }));
    });

    test('gespeicherter Weblink: der runde Button steht gleich auf „Analysieren“', () => {
      render(
        <DrinkManagementPage
          currentUser={mitWebimport}
          customDrinks={[{ id: 's1', ownerId: 'u1', name: 'Hochzeitssekt', kategorie: 'sekt', quelleUrl: 'https://sekt.example/brut', einheiten: [{ einheitsgroesse: 0.75 }] }]}
        />
      );
      fireEvent.click(screen.getByText('Hochzeitssekt'));
      oeffneAnalyse();
      expect(screen.getByRole('button', { name: 'Analysieren' })).toHaveClass('drink-save-fab-button');
    });
  });

  test('leere oder ungültige Eingabe ruft die KI nicht; Fehler der Function erscheinen als Text', async () => {
    render(<DrinkManagementPage currentUser={mitWebimport} />);
    fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));
    const dialog = oeffneAnalyse();

    await analysiere(dialog, '   ');
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Bitte gib einen Weblink ein.');
    await analysiere(dialog, 'Riesling trocken');
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Bitte gib einen gültigen Weblink ein');
    expect(mockAnalysiereWeinUrl).not.toHaveBeenCalled();

    mockAnalysiereWeinUrl.mockRejectedValue(Object.assign(new Error('limit'), { grund: 'tageslimit' }));
    await analysiere(dialog, 'https://shop.example/wein');
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Das KI-Tageslimit ist erreicht.');
  });

  test('der Weblink steht nur in der Pille: Schließen übernimmt ihn als Änderung, „www.…“ wird zu https://', async () => {
    render(<DrinkManagementPage currentUser={mitWebimport} />);
    fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));
    expect(screen.queryByLabelText('Weblink')).toBeNull();

    const dialog = oeffneAnalyse();
    fireEvent.change(within(dialog).getByLabelText('Weblink'), { target: { value: 'www.weinhandel.de/hauswein' } });
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(mockAnalysiereWeinUrl).not.toHaveBeenCalled();
    // Der Link ist eine Änderung am Getränk: der runde Button speichert jetzt
    expect(screen.getByRole('button', { name: 'Getränk speichern' })).toHaveClass('drink-save-fab-button');

    fireEvent.change(screen.getByRole('textbox', { name: /^Name/ }), { target: { value: 'Hauswein' } });
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(mockSaveCustomDrink).toHaveBeenCalled());
    expect(mockSaveCustomDrink.mock.calls[0][1]).toEqual(expect.objectContaining({
      quelleUrl: 'https://www.weinhandel.de/hauswein',
    }));
  });

  test('ein ungültiger Weblink wird nicht gespeichert: die Pille öffnet mit der Meldung', async () => {
    render(<DrinkManagementPage currentUser={mitWebimport} />);
    fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));
    let dialog = oeffneAnalyse();
    fireEvent.change(within(dialog).getByLabelText('Weblink'), { target: { value: 'javascript:alert(1)' } });
    fireEvent.keyDown(dialog, { key: 'Escape' });
    fireEvent.change(screen.getByRole('textbox', { name: /^Name/ }), { target: { value: 'Hauswein' } });

    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    dialog = await screen.findByRole('dialog', { name: 'Wein oder Sekt per Weblink bestimmen' });
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Bitte gib einen gültigen Weblink ein');
    expect(within(dialog).getByLabelText('Weblink')).toHaveValue('javascript:alert(1)');
    expect(mockSaveCustomDrink).not.toHaveBeenCalled();

    // Geleert und geschlossen: kein Weblink, Meldung weg, Speichern klappt
    fireEvent.change(within(dialog).getByLabelText('Weblink'), { target: { value: '' } });
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.queryByText(/Bitte gib einen gültigen Weblink ein/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(mockSaveCustomDrink).toHaveBeenCalled());
    expect(mockSaveCustomDrink.mock.calls[0][1]).toEqual(expect.objectContaining({ quelleUrl: null }));
  });

  test('ohne Berechtigung webimport bleibt der Weblink ein Feld im Formular', async () => {
    render(<DrinkManagementPage currentUser={{ id: 'u1' }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));
    fireEvent.change(screen.getByRole('textbox', { name: /^Name/ }), { target: { value: 'Hauswein' } });
    fireEvent.change(screen.getByLabelText('Weblink'), { target: { value: 'javascript:alert(1)' } });
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(await screen.findByText(/Bitte gib einen gültigen Weblink ein/)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(mockSaveCustomDrink).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Weblink'), { target: { value: 'www.weinhandel.de/hauswein' } });
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(mockSaveCustomDrink).toHaveBeenCalled());
    expect(mockSaveCustomDrink.mock.calls[0][1]).toEqual(expect.objectContaining({
      quelleUrl: 'https://www.weinhandel.de/hauswein',
    }));
  });

  test('ohne Weblink wird keiner gespeichert', async () => {
    render(<DrinkManagementPage currentUser={mitWebimport} />);
    fireEvent.click(screen.getByRole('button', { name: 'Getränk anlegen' }));
    fireEvent.change(screen.getByRole('textbox', { name: /^Name/ }), { target: { value: 'Hauswein' } });
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(mockSaveCustomDrink).toHaveBeenCalled());
    expect(mockSaveCustomDrink.mock.calls[0][1]).toEqual(expect.objectContaining({ quelleUrl: null }));
  });

  test('Englisch: Knopf und Eingabe in der Sprache der App', () => {
    renderWithProviders(<DrinkManagementPage currentUser={mitWebimport} />, { sprache: 'en' });
    fireEvent.click(screen.getByRole('button', { name: 'Add drink' }));
    fireEvent.click(screen.getByRole('button', { name: 'Identify wine from a web link' }));
    expect(screen.getByRole('dialog', { name: 'Identify wine or sparkling wine from a web link' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Analyse' })).toBeInTheDocument();
    const dialog = screen.getByRole('dialog', { name: 'Identify wine or sparkling wine from a web link' });
    expect(within(dialog).getByRole('textbox', { name: 'Web link' })).toHaveAttribute('placeholder', 'Paste a link to the wine or sparkling wine');
    expect(screen.getByRole('button', { name: 'Back to the form' })).toBeInTheDocument();
  });
});
