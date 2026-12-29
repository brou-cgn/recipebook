import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import EventForm from './EventForm';
import { renderWithProviders, stelleSeiteNach } from '../test-utils';

jest.mock('firebase/firestore', () => jest.requireActual('../../config/jest/leereDatenbank'));

const mockCalculateEventDrinks = jest.fn();
// EventForm only calls this itself when editing another user's event (ownerId
// differs from currentUser.id); none of these tests exercise that path since
// guests are otherwise passed in directly via the guestProfiles prop.
const mockSubscribeToGuestProfiles = jest.fn();
const mockGetMenusByEventId = jest.fn();
const mockUpdateMenu = jest.fn();

jest.mock('../utils/eventsFirestore', () => ({
  EVENT_TYPES: ['party'],
  deriveSeason: jest.fn(() => 'sommer'),
  calculateEventDrinks: (...args) => mockCalculateEventDrinks(...args),
  subscribeToGuestProfiles: (...args) => mockSubscribeToGuestProfiles(...args),
}));

jest.mock('../utils/menuFirestore', () => ({
  getMenusByEventId: (...args) => mockGetMenusByEventId(...args),
  updateMenu: (...args) => mockUpdateMenu(...args),
}));

jest.mock('./EventGuestSelectionPage', () => function MockEventGuestSelectionPage({ onSave, onBack }) {
  return (
    <div>
      <button type="button" onClick={() => onSave(['g1'], ['g1'])}>Gäste speichern</button>
      <button type="button" onClick={() => onSave(['g1', 'g2'], ['g1'])}>Gäste mit Kind speichern</button>
      <button type="button" onClick={onBack}>Gäste abbrechen</button>
    </div>
  );
});

jest.mock('./EventDrinkSelectionPage', () => function MockEventDrinkSelectionPage({ onSave, onBack, pufferProzent }) {
  return (
    <div>
      <span>Puffer-Weiterleitung: {pufferProzent}</span>
      <button
        type="button"
        onClick={() => onSave(['custom-wasser'], { 'custom-wasser': 1.4 }, undefined, pufferProzent)}
      >
        Getränke speichern
      </button>
      <button
        type="button"
        onClick={() => onSave(['custom-wasser'], {}, undefined, 50)}
      >
        Getränke mit neuem Puffer speichern
      </button>
      <button type="button" onClick={onBack}>Getränke abbrechen</button>
    </div>
  );
});

const defaultGuestProfiles = [
  {
    id: 'g1',
    vorname: 'Anna',
    nachname: 'Beispiel',
    alkoholischeGetränke: true,
    bevorzugteGetränke: ['custom-wasser'],
    präferenzFaktor: 1,
  },
  {
    id: 'g2',
    vorname: 'Tom',
    nachname: 'Kind',
    kind: true,
    alkoholischeGetränke: false,
    bevorzugteGetränke: [],
    präferenzFaktor: 0,
  },
];

const defaultCustomDrinks = [
  { id: 'custom-wasser', name: 'Wasser (eigen)', kategorie: 'wasser' },
  { id: 'custom-bier', name: 'Bier (eigen)', kategorie: 'bier_alkoholfrei' },
];

describe('EventForm', () => {
  const getInlineCalculateButton = () => document.querySelector('.events-form-actions .ui-button--primary');

  beforeEach(() => {
    jest.clearAllMocks();
    mockCalculateEventDrinks.mockResolvedValue({ eventId: 'event-1' });
    mockGetMenusByEventId.mockResolvedValue([]);
    mockUpdateMenu.mockResolvedValue();
    mockSubscribeToGuestProfiles.mockImplementation((_uid, cb) => {
      cb(defaultGuestProfiles);
      return jest.fn();
    });
  });

  test('submits selected guests, drivers and preference multipliers', async () => {
    const onSaved = jest.fn();
    render(<EventForm onSaved={onSaved} onCancel={jest.fn()} currentUser={{ id: 'u1' }} guestProfiles={defaultGuestProfiles} customDrinks={defaultCustomDrinks} />);

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Sommerfest' } });

    // Open the guest selection sub-page via the manage button
    fireEvent.click(screen.getByRole('button', { name: 'Gäste verwalten' }));

    // The mock sub-page saves g1 as selected guest and driver
    fireEvent.click(screen.getByRole('button', { name: 'Gäste speichern' }));

    // Submit the main form
    fireEvent.click(getInlineCalculateButton());

    await waitFor(() => expect(mockCalculateEventDrinks).toHaveBeenCalledTimes(1));
    const [event] = mockCalculateEventDrinks.mock.calls[0];
    expect(event.selectedGuestIds).toEqual(['g1']);
    expect(event.driverGuestIds).toEqual(['g1']);
    expect(event.guestNamesById).toEqual({ g1: 'Anna Beispiel' });
    expect(event.guests.adults).toBe(1);
    expect(event.guestPreferenceMultipliers.perGuest).toHaveLength(1);
    expect(event.guestPreferenceMultipliers.perGuest[0].preferredDrinkIds).toContain('custom-wasser');
    expect(event.guestPreferenceMultipliers.perGuest[0].preferenceFactor).toBe(1);
    expect(event.guestPreferenceMultipliers.perGuest[0].allowsAlcohol).toBe(false);
    expect(onSaved).toHaveBeenCalledWith('event-1');
  });

  test('schlägt kurz nach Mitternacht den neuen Tag vor (Tech-Check P45)', () => {
    jest.useFakeTimers({ now: new Date('2026-12-28T23:30:00Z') });
    render(<EventForm onSaved={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'u1' }} guestProfiles={defaultGuestProfiles} customDrinks={defaultCustomDrinks} />);
    expect(document.querySelector('input[type="date"]')).toHaveValue('2026-12-29');
    jest.useRealTimers();
  });

  test('shows "Gäste verwalten" button when guests are available', () => {
    render(<EventForm onSaved={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'u1' }} guestProfiles={defaultGuestProfiles} customDrinks={defaultCustomDrinks} />);

    expect(screen.getByRole('button', { name: 'Gäste verwalten' })).toBeInTheDocument();
  });

  test('shows guest selection sub-page when manage button is clicked', () => {
    render(<EventForm onSaved={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'u1' }} guestProfiles={defaultGuestProfiles} customDrinks={defaultCustomDrinks} />);

    fireEvent.click(screen.getByRole('button', { name: 'Gäste verwalten' }));

    expect(screen.getByRole('button', { name: 'Gäste speichern' })).toBeInTheDocument();
    expect(getInlineCalculateButton()).not.toBeInTheDocument();
  });

  test('returns to main form when guest sub-page is cancelled', () => {
    render(<EventForm onSaved={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'u1' }} guestProfiles={defaultGuestProfiles} customDrinks={defaultCustomDrinks} />);

    fireEvent.click(screen.getByRole('button', { name: 'Gäste verwalten' }));
    fireEvent.click(screen.getByRole('button', { name: 'Gäste abbrechen' }));

    expect(getInlineCalculateButton()).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Gäste speichern' })).not.toBeInTheDocument();
  });

  test('counts child guests separately from adults after guest assignment', async () => {
    render(<EventForm onSaved={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'u1' }} guestProfiles={defaultGuestProfiles} customDrinks={defaultCustomDrinks} />);

    fireEvent.click(screen.getByRole('button', { name: 'Gäste verwalten' }));
    fireEvent.click(screen.getByRole('button', { name: 'Gäste mit Kind speichern' }));

    await waitFor(() => {
      expect(screen.getByLabelText('Erwachsene')).toHaveValue(1);
      expect(screen.getByLabelText('Kinder')).toHaveValue(1);
    });
  });

  test('submits child guests in the children count instead of adult count', async () => {
    render(<EventForm onSaved={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'u1' }} guestProfiles={defaultGuestProfiles} customDrinks={defaultCustomDrinks} />);

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Familienfest' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gäste verwalten' }));
    fireEvent.click(screen.getByRole('button', { name: 'Gäste mit Kind speichern' }));
    fireEvent.click(getInlineCalculateButton());

    await waitFor(() => expect(mockCalculateEventDrinks).toHaveBeenCalledTimes(1));
    const [event] = mockCalculateEventDrinks.mock.calls[0];
    expect(event.guests).toEqual({ adults: 1, children: 1 });
  });

  test('shows no Standardkategorien and no Eigene Getränke heading', () => {
    render(<EventForm onSaved={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'u1' }} guestProfiles={defaultGuestProfiles} customDrinks={defaultCustomDrinks} />);

    expect(screen.queryByText('Eigene Getränke')).not.toBeInTheDocument();
    expect(screen.queryByText('Standardkategorien')).not.toBeInTheDocument();
  });

  test('shows Getränke verwalten link when no custom drinks and onManageDrinks is provided', () => {
    const onManageDrinks = jest.fn();
    render(
      <EventForm
        onSaved={jest.fn()}
        onCancel={jest.fn()}
        currentUser={{ id: 'u1' }}
        guestProfiles={defaultGuestProfiles}
        customDrinks={[]}
        onManageDrinks={onManageDrinks}
      />,
    );

    const manageBtn = screen.getByRole('button', { name: 'Getränke verwalten' });
    expect(manageBtn).toBeInTheDocument();
    fireEvent.click(manageBtn);
    expect(onManageDrinks).toHaveBeenCalledTimes(1);
  });

  test('auto-selects only Mineralwasser on load for new events', async () => {
    const onSaved = jest.fn();
    render(<EventForm onSaved={onSaved} onCancel={jest.fn()} currentUser={{ id: 'u1' }} guestProfiles={defaultGuestProfiles} customDrinks={defaultCustomDrinks} />);

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Sommerfest' } });
    fireEvent.click(getInlineCalculateButton());

    await waitFor(() => expect(mockCalculateEventDrinks).toHaveBeenCalledTimes(1));
    const [event] = mockCalculateEventDrinks.mock.calls[0];
    expect(event.customDrinkIds).toEqual(['predefined_mineralwasser']);
    expect(event.categories).toEqual(['wasser']);
    expect(event.drinkDistributionFactors).toEqual({});
  });

  test('does not show Getränke verwalten link when onManageDrinks is not provided', () => {
    render(<EventForm onSaved={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'u1' }} guestProfiles={defaultGuestProfiles} customDrinks={[]} />);

    expect(screen.queryByRole('button', { name: 'Getränke verwalten' })).not.toBeInTheDocument();
  });

  test('no longer shows the Puffer (%) field on the main event form', () => {
    render(<EventForm onSaved={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'u1' }} guestProfiles={defaultGuestProfiles} customDrinks={defaultCustomDrinks} />);

    expect(screen.queryByLabelText('Puffer (%)')).not.toBeInTheDocument();
  });

  test('passes default puffer of 25 percent to the Getränke verwalten sub-page for new events', () => {
    render(<EventForm onSaved={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'u1' }} guestProfiles={defaultGuestProfiles} customDrinks={defaultCustomDrinks} />);

    fireEvent.click(screen.getByRole('button', { name: 'Getränke verwalten' }));

    expect(screen.getByText('Puffer-Weiterleitung: 25')).toBeInTheDocument();
  });

  test('shows mobile FAB buttons on the new event page', () => {
    render(<EventForm onSaved={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'u1' }} guestProfiles={defaultGuestProfiles} customDrinks={defaultCustomDrinks} />);

    expect(document.querySelector('.event-save-fab-button[aria-label="Einkaufsliste berechnen"]')).toBeInTheDocument();
    expect(document.querySelector('.events-cancel-fab-button[aria-label="Neues Event abbrechen"]')).toBeInTheDocument();
  });

  test('new event cancel FAB calls onCancel', () => {
    const onCancel = jest.fn();
    render(<EventForm onSaved={jest.fn()} onCancel={onCancel} currentUser={{ id: 'u1' }} guestProfiles={defaultGuestProfiles} customDrinks={defaultCustomDrinks} />);

    fireEvent.click(screen.getByRole('button', { name: 'Neues Event abbrechen' }));

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  test('shows "Event bearbeiten" title and "Berechnung aktualisieren" button when initialEvent is provided', () => {
    const initialEvent = {
      id: 'event-42',
      eventName: 'Geburtstag',
      date: '2025-06-15',
      durationHours: 5,
      guests: { adults: 8, children: 2 },
      eventType: 'party',
      customDrinkIds: ['custom-wasser'],
      selectedGuestIds: [],
      pufferProzent: 10,
    };
    render(
      <EventForm
        onSaved={jest.fn()}
        onCancel={jest.fn()}
        currentUser={{ id: 'u1' }}
        guestProfiles={defaultGuestProfiles}
        customDrinks={defaultCustomDrinks}
        initialEvent={initialEvent}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Event bearbeiten' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Berechnung aktualisieren' })).toBeInTheDocument();
  });

  test('shows delete button on the edit page and calls onDelete', () => {
    const onDelete = jest.fn();
    const initialEvent = {
      id: 'event-42',
      eventName: 'Geburtstag',
      date: '2025-06-15',
      durationHours: 5,
      guests: { adults: 8, children: 2 },
      eventType: 'party',
      customDrinkIds: ['custom-wasser'],
      selectedGuestIds: [],
      pufferProzent: 10,
    };
    render(
      <EventForm
        onSaved={jest.fn()}
        onCancel={jest.fn()}
        onDelete={onDelete}
        currentUser={{ id: 'u1' }}
        guestProfiles={defaultGuestProfiles}
        customDrinks={defaultCustomDrinks}
        initialEvent={initialEvent}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Löschen' }));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  test('does not show delete button for new events', () => {
    render(<EventForm onSaved={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'u1' }} guestProfiles={defaultGuestProfiles} customDrinks={defaultCustomDrinks} />);

    expect(screen.queryByRole('button', { name: 'Löschen' })).not.toBeInTheDocument();
  });

  test('pre-populates form fields from initialEvent', () => {
    const initialEvent = {
      id: 'event-42',
      eventName: 'Geburtstag',
      date: '2025-06-15',
      startTime: '14:30',
      durationHours: 5,
      guests: { adults: 8, children: 2 },
      eventType: 'party',
      customDrinkIds: ['custom-wasser'],
      selectedGuestIds: [],
      pufferProzent: 10,
    };
    render(
      <EventForm
        onSaved={jest.fn()}
        onCancel={jest.fn()}
        currentUser={{ id: 'u1' }}
        guestProfiles={defaultGuestProfiles}
        customDrinks={defaultCustomDrinks}
        initialEvent={initialEvent}
      />,
    );

    expect(screen.getByLabelText('Name')).toHaveValue('Geburtstag');
    expect(screen.getByLabelText('Dauer (Stunden)')).toHaveValue(5);
    expect(screen.getByLabelText('Startuhrzeit')).toHaveValue('14:30');
    expect(screen.getByLabelText('Erwachsene')).toHaveValue(8);
    expect(screen.getByLabelText('Kinder')).toHaveValue(2);

    fireEvent.click(screen.getByRole('button', { name: 'Getränke verwalten' }));
    expect(screen.getByText('Puffer-Weiterleitung: 10')).toBeInTheDocument();
  });

  test('passes eventId to calculateEventDrinks when editing', async () => {
    const onSaved = jest.fn();
    const initialEvent = {
      id: 'event-42',
      eventName: 'Geburtstag',
      date: '2025-06-15',
      durationHours: 5,
      guests: { adults: 8, children: 2 },
      eventType: 'party',
      customDrinkIds: ['custom-wasser'],
      selectedGuestIds: [],
      pufferProzent: 10,
    };
    mockCalculateEventDrinks.mockResolvedValue({ eventId: 'event-42' });
    render(
      <EventForm
        onSaved={onSaved}
        onCancel={jest.fn()}
        currentUser={{ id: 'u1' }}
        guestProfiles={defaultGuestProfiles}
        customDrinks={defaultCustomDrinks}
        initialEvent={initialEvent}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Berechnung aktualisieren' }));

    await waitFor(() => expect(mockCalculateEventDrinks).toHaveBeenCalledTimes(1));
    const [, eventId] = mockCalculateEventDrinks.mock.calls[0];
    expect(eventId).toBe('event-42');
    expect(onSaved).toHaveBeenCalledWith('event-42');
  });

  test('passes startTime to calculateEventDrinks when provided', async () => {
    const onSaved = jest.fn();
    render(<EventForm onSaved={onSaved} onCancel={jest.fn()} currentUser={{ id: 'u1' }} guestProfiles={defaultGuestProfiles} customDrinks={defaultCustomDrinks} />);

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Nachmittagsfest' } });
    fireEvent.change(screen.getByLabelText('Startuhrzeit'), { target: { value: '14:00' } });
    fireEvent.click(getInlineCalculateButton());

    await waitFor(() => expect(mockCalculateEventDrinks).toHaveBeenCalledTimes(1));
    const [event] = mockCalculateEventDrinks.mock.calls[0];
    expect(event.startTime).toBe('14:00');
  });

  test('defaults startTime to the current full hour when not provided', async () => {
    const onSaved = jest.fn();
    render(<EventForm onSaved={onSaved} onCancel={jest.fn()} currentUser={{ id: 'u1' }} guestProfiles={defaultGuestProfiles} customDrinks={defaultCustomDrinks} />);

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Sommerfest' } });
    fireEvent.click(getInlineCalculateButton());

    await waitFor(() => expect(mockCalculateEventDrinks).toHaveBeenCalledTimes(1));
    const [event] = mockCalculateEventDrinks.mock.calls[0];
    expect(event.startTime).toMatch(/^\d{2}:00$/);
  });


  test('does not auto-select all drinks when editing (respects initialEvent customDrinkIds)', async () => {
    const onSaved = jest.fn();
    const initialEvent = {
      id: 'event-42',
      eventName: 'Geburtstag',
      date: '2025-06-15',
      durationHours: 5,
      guests: { adults: 8, children: 2 },
      eventType: 'party',
      customDrinkIds: ['custom-wasser'],
      selectedGuestIds: [],
      pufferProzent: 10,
    };
    mockCalculateEventDrinks.mockResolvedValue({ eventId: 'event-42' });
    render(
      <EventForm
        onSaved={onSaved}
        onCancel={jest.fn()}
        currentUser={{ id: 'u1' }}
        guestProfiles={defaultGuestProfiles}
        customDrinks={defaultCustomDrinks}
        initialEvent={initialEvent}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Berechnung aktualisieren' }));

    await waitFor(() => expect(mockCalculateEventDrinks).toHaveBeenCalledTimes(1));
    const [event] = mockCalculateEventDrinks.mock.calls[0];
    // Only the drink from initialEvent should be selected, not all available drinks
    expect(event.customDrinkIds).toEqual(['custom-wasser']);
    expect(event.categories).toEqual(['wasser']);
  });

  test('shows Anlass field directly after Name field', () => {
    render(<EventForm onSaved={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'u1' }} guestProfiles={defaultGuestProfiles} customDrinks={defaultCustomDrinks} />);

    const formFields = Array.from(document.querySelectorAll('.events-form-field, .events-form-row'));
    const nameIndex = formFields.findIndex((el) => el.querySelector('input[type="text"]'));
    const anlassIndex = formFields.findIndex((el) => el.querySelector('select'));
    expect(anlassIndex).toBe(nameIndex + 1);
  });

  test('shows "Getränke verwalten" button when custom drinks are available', () => {
    render(<EventForm onSaved={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'u1' }} guestProfiles={defaultGuestProfiles} customDrinks={defaultCustomDrinks} />);

    expect(screen.getByRole('button', { name: 'Getränke verwalten' })).toBeInTheDocument();
  });

  test('shows drink selection sub-page when Getränke verwalten button is clicked', () => {
    render(<EventForm onSaved={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'u1' }} guestProfiles={defaultGuestProfiles} customDrinks={defaultCustomDrinks} />);

    fireEvent.click(screen.getByRole('button', { name: 'Getränke verwalten' }));

    expect(screen.getByRole('button', { name: 'Getränke speichern' })).toBeInTheDocument();
    expect(getInlineCalculateButton()).not.toBeInTheDocument();
  });

  test('returns to main form when drink sub-page is cancelled', () => {
    render(<EventForm onSaved={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'u1' }} guestProfiles={defaultGuestProfiles} customDrinks={defaultCustomDrinks} />);

    fireEvent.click(screen.getByRole('button', { name: 'Getränke verwalten' }));
    fireEvent.click(screen.getByRole('button', { name: 'Getränke abbrechen' }));

    expect(getInlineCalculateButton()).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Getränke speichern' })).not.toBeInTheDocument();
  });

  describe('Stelle auf der Seite (Tech-Check P77)', () => {
    const seite = stelleSeiteNach();

    test('die Auswahl der Getränke beginnt oben, danach geht es im Formular an der alten Stelle weiter', () => {
      render(<EventForm onSaved={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'u1' }} guestProfiles={defaultGuestProfiles} customDrinks={defaultCustomDrinks} />);
      seite.scrolle(400);
      fireEvent.click(screen.getByRole('button', { name: 'Getränke verwalten' }));
      expect(window.scrollY).toBe(0);
      seite.scrolle(1200);
      fireEvent.click(screen.getByRole('button', { name: 'Getränke abbrechen' }));
      expect(window.scrollY).toBe(400);
    });
  });

  test('updates selected drinks when drink sub-page is saved', async () => {
    const onSaved = jest.fn();
    render(<EventForm onSaved={onSaved} onCancel={jest.fn()} currentUser={{ id: 'u1' }} guestProfiles={defaultGuestProfiles} customDrinks={defaultCustomDrinks} />);

    fireEvent.click(screen.getByRole('button', { name: 'Getränke verwalten' }));
    // Mock sub-page saves only custom-wasser
    fireEvent.click(screen.getByRole('button', { name: 'Getränke speichern' }));

    // Now submit the form - should use the saved drink ids
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Sommerfest' } });
    fireEvent.click(getInlineCalculateButton());

    await waitFor(() => expect(mockCalculateEventDrinks).toHaveBeenCalledTimes(1));
    const [event] = mockCalculateEventDrinks.mock.calls[0];
    expect(event.customDrinkIds).toEqual(['custom-wasser']);
    expect(event.drinkDistributionFactors).toEqual({ 'custom-wasser': 1.4 });
  });

  test('submits the puffer percent returned from the Getränke verwalten sub-page', async () => {
    const onSaved = jest.fn();
    render(<EventForm onSaved={onSaved} onCancel={jest.fn()} currentUser={{ id: 'u1' }} guestProfiles={defaultGuestProfiles} customDrinks={defaultCustomDrinks} />);

    fireEvent.click(screen.getByRole('button', { name: 'Getränke verwalten' }));
    fireEvent.click(screen.getByRole('button', { name: 'Getränke mit neuem Puffer speichern' }));

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Sommerfest' } });
    fireEvent.click(getInlineCalculateButton());

    await waitFor(() => expect(mockCalculateEventDrinks).toHaveBeenCalledTimes(1));
    const [event] = mockCalculateEventDrinks.mock.calls[0];
    expect(event.pufferProzent).toBe(50);
  });

  test('removes a deleted drink from linked menus\' drinkIds on save', async () => {
    const onSaved = jest.fn();
    const initialEvent = {
      id: 'event-42',
      eventName: 'Geburtstag',
      date: '2025-06-15',
      durationHours: 5,
      guests: { adults: 8, children: 2 },
      eventType: 'party',
      customDrinkIds: ['custom-wasser', 'custom-bier'],
      selectedGuestIds: [],
      pufferProzent: 10,
    };
    mockCalculateEventDrinks.mockResolvedValue({ eventId: 'event-42' });
    mockGetMenusByEventId.mockResolvedValue([
      {
        id: 'menu-1',
        sections: [
          { name: 'Drinks', recipeIds: [], drinkIds: ['custom-bier', 'custom-cola'] },
        ],
      },
    ]);
    render(
      <EventForm
        onSaved={onSaved}
        onCancel={jest.fn()}
        currentUser={{ id: 'u1' }}
        guestProfiles={defaultGuestProfiles}
        customDrinks={defaultCustomDrinks}
        initialEvent={initialEvent}
      />,
    );

    // Mock sub-page saves only custom-wasser, dropping custom-bier
    fireEvent.click(screen.getByRole('button', { name: 'Getränke verwalten' }));
    fireEvent.click(screen.getByRole('button', { name: 'Getränke speichern' }));
    fireEvent.click(screen.getByRole('button', { name: 'Berechnung aktualisieren' }));

    await waitFor(() => expect(mockUpdateMenu).toHaveBeenCalledTimes(1));
    expect(mockGetMenusByEventId).toHaveBeenCalledWith('u1', 'event-42');
    const [menuId, updates] = mockUpdateMenu.mock.calls[0];
    expect(menuId).toBe('menu-1');
    expect(updates.sections[0].drinkIds).toEqual(['custom-cola']);
  });

  test('mirrors the event\'s guest list into linked menus\' descriptionGuestIds immediately, without needing "Berechnung aktualisieren"', async () => {
    const onSaved = jest.fn();
    const initialEvent = {
      id: 'event-42',
      eventName: 'Geburtstag',
      date: '2025-06-15',
      durationHours: 5,
      guests: { adults: 0, children: 0 },
      eventType: 'party',
      customDrinkIds: [],
      selectedGuestIds: [],
      pufferProzent: 10,
    };
    mockCalculateEventDrinks.mockResolvedValue({ eventId: 'event-42' });
    mockGetMenusByEventId.mockResolvedValue([
      { id: 'menu-1', sections: [], descriptionGuestIds: [] },
    ]);
    render(
      <EventForm
        onSaved={onSaved}
        onCancel={jest.fn()}
        currentUser={{ id: 'u1' }}
        guestProfiles={defaultGuestProfiles}
        customDrinks={defaultCustomDrinks}
        initialEvent={initialEvent}
      />,
    );

    // Add guest g1 via the guest selection sub-page - the sub-page's own
    // "Speichern" already pushes the change to linked menus, before the
    // outer event form's "Berechnung aktualisieren" is ever clicked.
    fireEvent.click(screen.getByRole('button', { name: 'Gäste verwalten' }));
    fireEvent.click(screen.getByRole('button', { name: 'Gäste speichern' }));

    await waitFor(() => expect(mockUpdateMenu).toHaveBeenCalled());
    expect(mockGetMenusByEventId).toHaveBeenCalledWith('u1', 'event-42');
    const [menuId, updates] = mockUpdateMenu.mock.calls[0];
    expect(menuId).toBe('menu-1');
    expect(updates.descriptionGuestIds).toEqual(['g1']);
    expect(mockCalculateEventDrinks).not.toHaveBeenCalled();
  });

  test('does not touch linked menus when the guest list is unchanged and no drinks were removed', async () => {
    const onSaved = jest.fn();
    const initialEvent = {
      id: 'event-42',
      eventName: 'Geburtstag',
      date: '2025-06-15',
      durationHours: 5,
      guests: { adults: 0, children: 0 },
      eventType: 'party',
      customDrinkIds: [],
      selectedGuestIds: [],
      pufferProzent: 10,
    };
    mockCalculateEventDrinks.mockResolvedValue({ eventId: 'event-42' });
    render(
      <EventForm
        onSaved={onSaved}
        onCancel={jest.fn()}
        currentUser={{ id: 'u1' }}
        guestProfiles={defaultGuestProfiles}
        customDrinks={defaultCustomDrinks}
        initialEvent={initialEvent}
      />,
    );

    fireEvent.click(screen.getByText('Berechnung aktualisieren'));

    await waitFor(() => expect(mockCalculateEventDrinks).toHaveBeenCalledTimes(1));
    expect(mockGetMenusByEventId).not.toHaveBeenCalled();
    expect(mockUpdateMenu).not.toHaveBeenCalled();
  });

  test('removes a deleted drink recipe from linked menus\' recipeIds on save', async () => {
    const onSaved = jest.fn();
    const recipeLinkedCustomDrinks = [
      { id: 'custom-wasser', name: 'Wasser (eigen)', kategorie: 'wasser' },
      { id: 'custom-bier-rezept', name: '#recipe:recipe-1:Craft Bier', kategorie: 'bier' },
    ];
    const initialEvent = {
      id: 'event-42',
      eventName: 'Geburtstag',
      date: '2025-06-15',
      durationHours: 5,
      guests: { adults: 8, children: 2 },
      eventType: 'party',
      customDrinkIds: ['custom-wasser', 'custom-bier-rezept'],
      selectedGuestIds: [],
      pufferProzent: 10,
    };
    mockCalculateEventDrinks.mockResolvedValue({ eventId: 'event-42' });
    mockGetMenusByEventId.mockResolvedValue([
      {
        id: 'menu-1',
        sections: [
          { name: 'Drinks', recipeIds: ['recipe-1', 'recipe-2'], drinkIds: [] },
        ],
      },
    ]);
    render(
      <EventForm
        onSaved={onSaved}
        onCancel={jest.fn()}
        currentUser={{ id: 'u1' }}
        guestProfiles={defaultGuestProfiles}
        customDrinks={recipeLinkedCustomDrinks}
        initialEvent={initialEvent}
      />,
    );

    // Mock sub-page saves only custom-wasser, dropping the recipe-linked drink
    fireEvent.click(screen.getByRole('button', { name: 'Getränke verwalten' }));
    fireEvent.click(screen.getByRole('button', { name: 'Getränke speichern' }));
    fireEvent.click(screen.getByRole('button', { name: 'Berechnung aktualisieren' }));

    await waitFor(() => expect(mockUpdateMenu).toHaveBeenCalledTimes(1));
    const [menuId, updates] = mockUpdateMenu.mock.calls[0];
    expect(menuId).toBe('menu-1');
    expect(updates.sections[0].recipeIds).toEqual(['recipe-2']);
  });

  test('does not show "Getränke nach Gästewunsch filtern" button', () => {
    render(<EventForm onSaved={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'u1' }} guestProfiles={defaultGuestProfiles} customDrinks={defaultCustomDrinks} />);

    expect(screen.queryByRole('button', { name: /Getränke nach Gästewunsch/ })).not.toBeInTheDocument();
  });
});

describe('EventForm in anderer Sprache (Mehrsprachigkeit PR 6j)', () => {
  // getByText statt getByRole: Rollenabfragen sind in diesem großen Formular sehr langsam
  test('Englisch: Felder, Anlass und Meldung bei fehlenden Angaben', () => {
    renderWithProviders(
      <EventForm onSaved={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'u1' }} guestProfiles={defaultGuestProfiles} customDrinks={defaultCustomDrinks} />,
      { sprache: 'en' }
    );
    expect(screen.getByText('New event')).toBeInTheDocument();
    expect(screen.getByText('Occasion')).toBeInTheDocument();
    expect(screen.getByText('Party')).toBeInTheDocument();
    // Der runde Speichern-Knopf prüft selbst (der Formularknopf scheitert schon an required)
    fireEvent.click(screen.getByLabelText('Calculate shopping list'));
    expect(screen.getByText('Please enter a name, date and duration.')).toBeInTheDocument();
  });

  test('Französisch: Titel, Anlass und Gäste verwalten', () => {
    renderWithProviders(
      <EventForm onSaved={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'u1' }} guestProfiles={defaultGuestProfiles} customDrinks={defaultCustomDrinks} />,
      { sprache: 'fr' }
    );
    expect(screen.getByText('Nouvel événement')).toBeInTheDocument();
    expect(screen.getByText('Soirée')).toBeInTheDocument();
    expect(screen.getByTitle('Gérer les invités')).toBeInTheDocument();
  });
});
