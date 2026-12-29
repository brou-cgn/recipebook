import React from 'react';
import { act, render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import GuestManagementPage from './GuestManagementPage';
import { renderWithProviders, stelleSeiteNach } from '../test-utils';

const mockSaveGuestProfile = jest.fn();
const mockDeleteGuestProfile = jest.fn();

jest.mock('../utils/eventsFirestore', () => ({
  saveGuestProfile: (...args) => mockSaveGuestProfile(...args),
  deleteGuestProfile: (...args) => mockDeleteGuestProfile(...args),
}));

jest.mock('../utils/userManagement', () => ({
  canEditRecipes: () => true,
  getUsers: () => Promise.resolve([]),
}));

jest.mock('../utils/customLists', () => ({
  getButtonIcons: () => Promise.resolve({ addRecipe: 'Menü+' }),
  DEFAULT_BUTTON_ICONS: { addRecipe: 'Menü+' },
  getEffectiveIcon: (icons, key) => icons[key] ?? '',
  getDarkModePreference: () => false,
}));

jest.mock('../utils/imageUtils', () => ({
  isBase64Image: () => false,
}));

describe('GuestManagementPage – Bevorzugte Getränke', () => {
  const currentUser = { id: 'u1' };

  beforeEach(() => {
    jest.clearAllMocks();
    mockSaveGuestProfile.mockResolvedValue(undefined);
  });

  // guestProfiles/allGuestProfiles/customDrinks are subscribed once at App level
  // and passed down as props (see useAppDaten.js) - tests supply them directly instead
  // of mocking a Firestore subscription.
  function renderGuestManagementPage(props = {}) {
    return render(
      <GuestManagementPage
        currentUser={currentUser}
        guestProfiles={[]}
        guestProfilesLoaded
        allGuestProfiles={[]}
        allGuestProfilesLoaded
        customDrinks={[]}
        {...props}
      />
    );
  }

  function openNewGuestForm(props = {}) {
    renderGuestManagementPage(props);
    fireEvent.click(screen.getByRole('button', { name: 'Ersten Gast anlegen' }));
  }

  describe('Stelle auf der Seite (Tech-Check P77)', () => {
    const seite = stelleSeiteNach();

    test('ein Gast öffnet oben, danach geht es in der Liste an der alten Stelle weiter', () => {
      renderGuestManagementPage({ guestProfiles: [{ id: 'g1', vorname: 'Anna', nachname: 'Berg' }] });
      seite.scrolle(900);
      fireEvent.click(screen.getByText('Anna Berg'));
      expect(screen.getByRole('heading', { name: 'Gast bearbeiten' })).toBeInTheDocument();
      expect(window.scrollY).toBe(0);
      seite.scrolle(100);
      fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
      expect(window.scrollY).toBe(900);
    });
  });

  test('preferred drinks list is initially empty when creating a new guest', () => {
    openNewGuestForm();
    // The chips list should not be present (no drinks selected)
    expect(screen.queryByLabelText(/entfernen/)).not.toBeInTheDocument();
  });

  test('shows a dropdown to select drinks – standard categories are not listed in the drinks dropdown', () => {
    openNewGuestForm();
    const drinkSelect = screen.getByRole('combobox', { name: 'Getränk auswählen' });
    expect(drinkSelect).toBeInTheDocument();
    // Standard categories should NOT appear in the custom drinks dropdown
    expect(within(drinkSelect).queryByRole('option', { name: 'Wasser' })).not.toBeInTheDocument();
    expect(within(drinkSelect).queryByRole('option', { name: 'Bier' })).not.toBeInTheDocument();
    expect(within(drinkSelect).queryByRole('option', { name: 'Wein' })).not.toBeInTheDocument();
  });

  test('Hinzufügen button is disabled when no drink is selected in dropdown', () => {
    openNewGuestForm();
    const addButtons = screen.getAllByRole('button', { name: 'Hinzufügen' });
    expect(addButtons[0]).toBeDisabled();
  });

  test('adding a drink creates a chip and removes it from the dropdown', () => {
    openNewGuestForm({ customDrinks: [{ id: 'mineral-wasser', name: 'Mineral Wasser' }] });
    const select = screen.getByRole('combobox', { name: 'Getränk auswählen' });
    fireEvent.change(select, { target: { value: 'mineral-wasser' } });

    const addButtons = screen.getAllByRole('button', { name: 'Hinzufügen' });
    const addBtn = addButtons[0];
    expect(addBtn).not.toBeDisabled();
    fireEvent.click(addBtn);

    // Chip for Mineral Wasser should now be visible
    expect(screen.getByLabelText('Mineral Wasser entfernen')).toBeInTheDocument();
    // Mineral Wasser should no longer appear in dropdown options
    expect(screen.queryByRole('option', { name: 'Mineral Wasser' })).not.toBeInTheDocument();
    // Dropdown should reset to empty
    expect(select.value).toBe('');
  });

  test('removing a chip via × button makes drink available in dropdown again', () => {
    openNewGuestForm({ customDrinks: [{ id: 'craft-bier', name: 'Craft Bier' }] });
    const select = screen.getByRole('combobox', { name: 'Getränk auswählen' });
    fireEvent.change(select, { target: { value: 'craft-bier' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Hinzufügen' })[0]);

    // Remove the chip
    fireEvent.click(screen.getByLabelText('Craft Bier entfernen'));

    // Chip should be gone
    expect(screen.queryByLabelText('Craft Bier entfernen')).not.toBeInTheDocument();
    // Craft Bier should be back in dropdown
    expect(screen.getByRole('option', { name: 'Craft Bier' })).toBeInTheDocument();
  });

  test('editing an existing guest shows pre-selected custom drinks as chips', () => {
    renderGuestManagementPage({
      customDrinks: [{ id: 'hauswein', name: 'Hauswein' }],
      guestProfiles: [
        {
          id: 'g1',
          vorname: 'Max',
          nachname: 'Mustermann',
          alkoholischeGetränke: true,
          bevorzugteGetränke: ['hauswein'],
          präferenzFaktor: 0.5,
        },
      ],
    });
    fireEvent.click(screen.getByText('Max Mustermann'));

    // Hauswein chip should be present
    expect(screen.getByLabelText('Hauswein entfernen')).toBeInTheDocument();
    // Hauswein should not appear in dropdown options
    expect(screen.queryByRole('option', { name: 'Hauswein' })).not.toBeInTheDocument();
  });

  test('custom drinks appear in the dropdown', () => {
    openNewGuestForm({ customDrinks: [{ id: 'craft-ipa', name: 'Craft IPA' }] });
    expect(screen.getByRole('option', { name: 'Craft IPA' })).toBeInTheDocument();
  });

  test('renders the mobile add FAB even in the empty state and opens the create form', () => {
    renderGuestManagementPage();

    const fabButton = screen.getByRole('button', { name: 'Gast anlegen' });
    expect(fabButton).toBeInTheDocument();

    fireEvent.click(fabButton);
    expect(screen.getByRole('heading', { level: 2, name: 'Neuen Gast erfassen' })).toBeInTheDocument();
  });

  test('saves the Kind flag for a guest profile', async () => {
    openNewGuestForm();

    fireEvent.change(screen.getByLabelText('Vorname'), { target: { value: 'Lena' } });
    fireEvent.change(screen.getByLabelText('Nachname'), { target: { value: 'Beispiel' } });
    fireEvent.click(screen.getByLabelText('Kind'));
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));

    await waitFor(() => {
      expect(mockSaveGuestProfile).toHaveBeenCalledWith(
        'u1',
        expect.objectContaining({
          vorname: 'Lena',
          nachname: 'Beispiel',
          kind: true,
        }),
        undefined,
      );
    });
  });

  test('enabling Kind disables Alkoholische Getränke and vice versa', () => {
    openNewGuestForm();

    const kindCheckbox = screen.getByLabelText('Kind');
    const alkoholCheckbox = screen.getByLabelText('Alkoholische Getränke');

    expect(kindCheckbox).not.toBeChecked();
    expect(alkoholCheckbox).toBeChecked();

    fireEvent.click(kindCheckbox);
    expect(kindCheckbox).toBeChecked();
    expect(alkoholCheckbox).not.toBeChecked();

    fireEvent.click(alkoholCheckbox);
    expect(alkoholCheckbox).toBeChecked();
    expect(kindCheckbox).not.toBeChecked();
  });

  test('shows a category dropdown with standard drink categories', () => {
    openNewGuestForm();
    const categorySelect = screen.getByRole('combobox', { name: 'Getränkekategorie auswählen' });
    expect(categorySelect).toBeInTheDocument();
    expect(within(categorySelect).getByRole('option', { name: 'Wasser' })).toBeInTheDocument();
    expect(within(categorySelect).getByRole('option', { name: 'Wein' })).toBeInTheDocument();
    expect(within(categorySelect).getByRole('option', { name: 'Rotwein' })).toBeInTheDocument();
  });

  test('adding a category creates a chip and removes it from the dropdown', () => {
    openNewGuestForm();
    const categorySelect = screen.getByRole('combobox', { name: 'Getränkekategorie auswählen' });
    fireEvent.change(categorySelect, { target: { value: 'wein_rotwein' } });

    // Find the Hinzufügen button next to the category select
    const addButtons = screen.getAllByRole('button', { name: 'Hinzufügen' });
    const categoryAddBtn = addButtons[1]; // second Hinzufügen button is for categories
    expect(categoryAddBtn).not.toBeDisabled();
    fireEvent.click(categoryAddBtn);

    expect(screen.getByLabelText('Rotwein entfernen')).toBeInTheDocument();
    expect(categorySelect.value).toBe('');
  });

  test('removing a category chip makes the category available in the dropdown again', () => {
    openNewGuestForm();
    const categorySelect = screen.getByRole('combobox', { name: 'Getränkekategorie auswählen' });
    fireEvent.change(categorySelect, { target: { value: 'wein_rotwein' } });
    const addButtons = screen.getAllByRole('button', { name: 'Hinzufügen' });
    fireEvent.click(addButtons[1]);

    // Remove the chip
    fireEvent.click(screen.getByLabelText('Rotwein entfernen'));

    expect(screen.queryByLabelText('Rotwein entfernen')).not.toBeInTheDocument();
    expect(within(categorySelect).getByRole('option', { name: 'Rotwein' })).toBeInTheDocument();
  });

  test('editing a guest loads pre-selected categories as chips', () => {
    renderGuestManagementPage({
      guestProfiles: [
        {
          id: 'g2',
          vorname: 'Erika',
          nachname: 'Muster',
          alkoholischeGetränke: true,
          bevorzugteGetränke: [],
          bevorzugteKategorien: ['wein_rotwein'],
          präferenzFaktor: 0.5,
        },
      ],
    });
    fireEvent.click(screen.getByText('Erika Muster'));

    expect(screen.getByLabelText('Rotwein entfernen')).toBeInTheDocument();
  });

  test('guest overview card shows preferred drink categories', () => {
    renderGuestManagementPage({
      guestProfiles: [
        {
          id: 'g3',
          vorname: 'Petra',
          nachname: 'Beispiel',
          alkoholischeGetränke: true,
          bevorzugteGetränke: [],
          bevorzugteKategorien: ['wein_rotwein', 'bier'],
          präferenzFaktor: 0.5,
        },
      ],
    });

    expect(screen.getByText('Bevorzugt: Rotwein, Bier')).toBeInTheDocument();
  });

  test('guest overview card shows no preference line when no categories are set', () => {
    renderGuestManagementPage({
      guestProfiles: [
        {
          id: 'g4',
          vorname: 'Otto',
          nachname: 'Beispiel',
          alkoholischeGetränke: true,
          bevorzugteGetränke: [],
          bevorzugteKategorien: [],
          präferenzFaktor: 0.5,
        },
      ],
    });

    expect(screen.queryByText(/Bevorzugt:/)).not.toBeInTheDocument();
  });

  test('guest overview is sorted by nachname then vorname ascending', () => {
    renderGuestManagementPage({
      guestProfiles: [
        { id: 'g1', vorname: 'Bernd', nachname: 'Zimmer', alkoholischeGetränke: true, bevorzugteGetränke: [], bevorzugteKategorien: [], präferenzFaktor: 0.5 },
        { id: 'g2', vorname: 'Zora', nachname: 'Adler', alkoholischeGetränke: true, bevorzugteGetränke: [], bevorzugteKategorien: [], präferenzFaktor: 0.5 },
        { id: 'g3', vorname: 'Anna', nachname: 'Adler', alkoholischeGetränke: true, bevorzugteGetränke: [], bevorzugteKategorien: [], präferenzFaktor: 0.5 },
      ],
    });

    const names = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(names).toEqual(['Anna Adler', 'Zora Adler', 'Bernd Zimmer']);
  });

  test('clicking the delete button on a guest card hides the guest immediately and deletes it once the undo window passes', async () => {
    jest.useFakeTimers();
    try {
      renderGuestManagementPage({
        guestProfiles: [
          { id: 'g1', vorname: 'Anna', nachname: 'Adler', alkoholischeGetränke: true, bevorzugteGetränke: [], bevorzugteKategorien: [], präferenzFaktor: 0.5 },
        ],
      });

      fireEvent.click(screen.getByRole('button', { name: 'Anna Adler entfernen' }));

      expect(screen.queryByText('Anna Adler')).not.toBeInTheDocument();
      expect(mockDeleteGuestProfile).not.toHaveBeenCalled();

      await act(async () => {
        jest.advanceTimersByTime(6000);
      });

      expect(mockDeleteGuestProfile).toHaveBeenCalledWith('u1', 'g1');
    } finally {
      jest.useRealTimers();
    }
  });

  test('delete button click does not trigger the edit form to open', () => {
    renderGuestManagementPage({
      guestProfiles: [
        { id: 'g1', vorname: 'Anna', nachname: 'Adler', alkoholischeGetränke: true, bevorzugteGetränke: [], bevorzugteKategorien: [], präferenzFaktor: 0.5 },
      ],
    });

    fireEvent.click(screen.getByRole('button', { name: 'Anna Adler entfernen' }));

    expect(screen.queryByRole('heading', { name: 'Gast bearbeiten' })).not.toBeInTheDocument();
  });

  describe('Direkt bearbeiten (editGuest)', () => {
    const anna = { id: 'g1', vorname: 'Anna', nachname: 'Adler', email: 'anna@example.com', sprache: 'en' };

    test('öffnet sofort die Gästekarte und meldet das Speichern zurück', async () => {
      const onEditClose = jest.fn();
      renderGuestManagementPage({ guestProfiles: [anna], editGuest: anna, onEditClose });

      expect(screen.getByRole('heading', { name: 'Gast bearbeiten' })).toBeInTheDocument();
      expect(screen.getByLabelText('Vorname')).toHaveValue('Anna');
      expect(screen.getByLabelText('Sprache für Einladungen')).toHaveValue('en');

      fireEvent.change(screen.getByLabelText('Nachname'), { target: { value: 'Berg' } });
      fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));

      await waitFor(() => expect(onEditClose).toHaveBeenCalledWith(
        expect.objectContaining({ vorname: 'Anna', nachname: 'Berg' }),
      ));
      expect(mockSaveGuestProfile).toHaveBeenCalledWith('u1', expect.objectContaining({ nachname: 'Berg' }), 'g1');
    });

    test('basicFieldsOnly zeigt nur Name, E-Mail und Sprache und behält den Rest beim Speichern', async () => {
      const voll = { ...anna, kind: false, alkoholischeGetränke: false, bevorzugteGetränke: ['d1'], bevorzugteKategorien: ['wein'], präferenzFaktor: 0.75 };
      const onEditClose = jest.fn();
      renderGuestManagementPage({ guestProfiles: [voll], editGuest: voll, onEditClose, basicFieldsOnly: true });

      ['Vorname', 'Nachname', 'E-Mail (optional)', 'Sprache für Einladungen'].forEach((label) => {
        expect(screen.getByLabelText(label)).toBeInTheDocument();
      });
      expect(screen.queryByText('Kind')).not.toBeInTheDocument();
      expect(screen.queryByText('Alkoholische Getränke')).not.toBeInTheDocument();
      expect(screen.queryByText('Bevorzugte Getränke')).not.toBeInTheDocument();
      expect(screen.queryByText('Bevorzugte Getränkekategorien')).not.toBeInTheDocument();
      expect(screen.queryByText(/Präferenzfaktor/)).not.toBeInTheDocument();

      fireEvent.change(screen.getByLabelText('E-Mail (optional)'), { target: { value: 'neu@example.com' } });
      fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));

      await waitFor(() => expect(mockSaveGuestProfile).toHaveBeenCalledWith('u1', expect.objectContaining({
        email: 'neu@example.com',
        alkoholischeGetränke: false,
        bevorzugteGetränke: ['d1'],
        bevorzugteKategorien: ['wein'],
        präferenzFaktor: 0.75,
      }), 'g1'));
    });

    test('Abbrechen meldet null zurück', () => {
      const onEditClose = jest.fn();
      renderGuestManagementPage({ guestProfiles: [anna], editGuest: anna, onEditClose });
      fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
      expect(onEditClose).toHaveBeenCalledWith(null);
      expect(mockSaveGuestProfile).not.toHaveBeenCalled();
    });
  });

  describe('Sprache für Einladungen', () => {
    test('neue Gäste haben Deutsch vorausgewählt und speichern es mit', async () => {
      openNewGuestForm();

      const sprache = screen.getByLabelText('Sprache für Einladungen');
      expect(sprache).toHaveValue('de');
      expect(within(sprache).getAllByRole('option').map((option) => option.textContent))
        .toEqual(['Deutsch', 'Englisch', 'Französisch']);

      fireEvent.change(screen.getByLabelText('Vorname'), { target: { value: 'Lena' } });
      fireEvent.change(screen.getByLabelText('Nachname'), { target: { value: 'Beispiel' } });
      fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));

      await waitFor(() => {
        expect(mockSaveGuestProfile).toHaveBeenCalledWith(
          'u1',
          expect.objectContaining({ vorname: 'Lena', sprache: 'de' }),
          undefined,
        );
      });
    });

    test('bestehende Profile ohne Sprache zeigen Deutsch, eine Änderung wird gespeichert', async () => {
      renderGuestManagementPage({
        guestProfiles: [
          { id: 'g1', vorname: 'Anna', nachname: 'Adler', email: 'anna@example.com', präferenzFaktor: 0.5 },
        ],
      });

      fireEvent.click(screen.getByText('Anna Adler'));
      const sprache = screen.getByLabelText('Sprache für Einladungen');
      expect(sprache).toHaveValue('de');

      fireEvent.change(sprache, { target: { value: 'en' } });
      fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));

      await waitFor(() => {
        expect(mockSaveGuestProfile).toHaveBeenCalledWith(
          'u1',
          expect.objectContaining({ vorname: 'Anna', email: 'anna@example.com', sprache: 'en' }),
          'g1',
        );
      });
    });

    test('zeigt die gespeicherte Sprache eines Profils', () => {
      renderGuestManagementPage({
        guestProfiles: [{ id: 'g1', vorname: 'Chloé', nachname: 'Martin', sprache: 'fr', präferenzFaktor: 0 }],
      });

      fireEvent.click(screen.getByText('Chloé Martin'));
      expect(screen.getByLabelText('Sprache für Einladungen')).toHaveValue('fr');
    });
  });

  describe('admin cross-user guest visibility', () => {
    const adminUser = { id: 'admin1', role: 'admin' };

    test('non-admins do not see the "Meine Gäste"/"Alle Anwender" toggle', () => {
      renderGuestManagementPage();
      expect(screen.queryByRole('button', { name: 'Alle Anwender' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Meine Gäste' })).not.toBeInTheDocument();
    });

    test('admin does not see the "Meine Gäste"/"Alle Anwender" toggle either', () => {
      renderGuestManagementPage({ currentUser: adminUser });
      expect(screen.queryByRole('button', { name: 'Alle Anwender' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Meine Gäste' })).not.toBeInTheDocument();
    });

    test('admin immediately sees all users\' guests and can edit/delete another user\'s guest', async () => {
      renderGuestManagementPage({
        currentUser: adminUser,
        allGuestProfiles: [
          {
            id: 'g1',
            vorname: 'Ben',
            nachname: 'Beispiel',
            ownerId: 'other-user',
            alkoholischeGetränke: true,
            bevorzugteGetränke: [],
            bevorzugteKategorien: [],
            präferenzFaktor: 0.5,
          },
        ],
      });

      expect(await screen.findByText('Ben Beispiel')).toBeInTheDocument();

      const deleteBtn = screen.getByRole('button', { name: 'Ben Beispiel entfernen' });
      expect(deleteBtn).toBeInTheDocument();

      // Clicking the card opens the edit form for the other user's guest.
      fireEvent.click(screen.getByText('Ben Beispiel'));
      expect(screen.getByRole('heading', { level: 2, name: 'Gast bearbeiten' })).toBeInTheDocument();
      fireEvent.change(screen.getByLabelText('Vorname'), { target: { value: 'Benjamin' } });
      fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));

      await waitFor(() => {
        expect(mockSaveGuestProfile).toHaveBeenCalledWith(
          adminUser.id,
          expect.objectContaining({ vorname: 'Benjamin' }),
          'g1',
          'other-user',
        );
      });
    });

    test('admin deleting another user\'s guest passes the owner id through', async () => {
      jest.useFakeTimers();
      try {
        renderGuestManagementPage({
          currentUser: adminUser,
          allGuestProfiles: [
            { id: 'g1', vorname: 'Ben', nachname: 'Beispiel', ownerId: 'other-user' },
          ],
        });

        fireEvent.click(await screen.findByRole('button', { name: 'Ben Beispiel entfernen' }));

        await act(async () => {
          jest.advanceTimersByTime(6000);
        });

        expect(mockDeleteGuestProfile).toHaveBeenCalledWith(adminUser.id, 'g1', 'other-user');
      } finally {
        jest.useRealTimers();
      }
    });
  });
});

describe('GuestManagementPage in anderer Sprache (Mehrsprachigkeit PR 6k)', () => {
  const NBSP = '\u00a0';
  const currentUser = { id: 'u1' };

  beforeEach(() => {
    mockSaveGuestProfile.mockResolvedValue(undefined);
  });

  const zeige = (sprache, guestProfiles = []) => renderWithProviders(
    <GuestManagementPage
      currentUser={currentUser}
      guestProfiles={guestProfiles}
      guestProfilesLoaded
      allGuestProfiles={[]}
      allGuestProfilesLoaded
      customDrinks={[]}
    />,
    { sprache }
  );

  test('Englisch: Liste mit Kind und bevorzugten Kategorien', () => {
    zeige('en', [{ id: 'g1', vorname: 'Anna', nachname: 'Beispiel', kind: true, bevorzugteKategorien: ['wasser', 'saft'] }]);
    expect(screen.getByText('Manage guests')).toBeInTheDocument();
    expect(screen.getByText('Child')).toBeInTheDocument();
    expect(screen.getByText('Preferred: Water, Juice')).toBeInTheDocument();
  });

  test('Französisch: Formular mit Sprachen, Kategorien und Präferenzfaktor', () => {
    zeige('fr');
    expect(screen.getByText('Aucun invité ajouté pour l’instant.')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Ajouter ton premier invité'));

    expect(screen.getByText('Langue des invitations')).toBeInTheDocument();
    expect(screen.getByText('Allemand')).toBeInTheDocument();
    const kategorie = screen.getByLabelText('Choisir une catégorie de boisson');
    expect(within(kategorie).getByText('Eau')).toBeInTheDocument();
    // getByText vergleicht mit normalisierten Leerzeichen, textContent prüft die geschützten
    const faktor = screen.getByText('Facteur de préférence : 0,50 (aime boire ces boissons)');
    expect(faktor.textContent).toBe(`Facteur de préférence${NBSP}: 0,50 (aime boire ces boissons)`);
  });
});
