import React from 'react';
import { render, screen, fireEvent, waitFor, act, within } from '@testing-library/react';
import ConsumptionForm from './ConsumptionForm';
import { encodeRecipeLink } from '../utils/recipeLinks';
import { renderWithProviders } from '../test-utils';

jest.mock('firebase/firestore', () => jest.requireActual('../../config/jest/leereDatenbank'));

const mockSubmitConsumption = jest.fn();
const mockLockEinkaufMengen = jest.fn(() => Promise.resolve());
const mockUnlockEinkaufMengen = jest.fn(() => Promise.resolve());
const mockLockVerbrauchMengen = jest.fn(() => Promise.resolve());
const mockUnlockVerbrauchMengen = jest.fn(() => Promise.resolve());
const mockSetEventStatus = jest.fn(() => Promise.resolve());
const mockGetCustomLists = jest.fn();

jest.mock('../utils/eventsFirestore', () => ({
  submitConsumption: (...args) => mockSubmitConsumption(...args),
  lockEinkaufMengen: (...args) => mockLockEinkaufMengen(...args),
  unlockEinkaufMengen: (...args) => mockUnlockEinkaufMengen(...args),
  lockVerbrauchMengen: (...args) => mockLockVerbrauchMengen(...args),
  unlockVerbrauchMengen: (...args) => mockUnlockVerbrauchMengen(...args),
  setEventStatus: (...args) => mockSetEventStatus(...args),
}));

jest.mock('../utils/customLists', () => {
  const actual = jest.requireActual('../utils/customLists');
  return {
    ...actual,
    getCustomLists: (...args) => mockGetCustomLists(...args),
    // Ohne Mock läuft getButtonIcons gegen Firestore und lehnt offline ab; dann
    // werden die Einheitenlisten (Plural!) im selben Promise.all nie gesetzt.
    getButtonIcons: () => Promise.resolve({}),
  };
});

function makeEvent(ergebnis) {
  return {
    id: 'event1',
    eventName: 'Testfest',
    berechnung: { ergebnis },
  };
}

describe('ConsumptionForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLockEinkaufMengen.mockResolvedValue(undefined);
    mockUnlockEinkaufMengen.mockResolvedValue(undefined);
    mockLockVerbrauchMengen.mockResolvedValue(undefined);
    mockUnlockVerbrauchMengen.mockResolvedValue(undefined);
    mockSetEventStatus.mockResolvedValue(undefined);
    // Sperren der letzten Verbraucht/Uebrig-Gruppe loest submitConsumption automatisch aus
    // (siehe handleToggleVerbrauchLock) -- Standard-Resolve, damit Tests, die das nur
    // beilaeufig ausloesen, nicht an einem unbehandelten Promise-Fehler scheitern.
    mockSubmitConsumption.mockResolvedValue({ eventId: 'event1' });
    mockGetCustomLists.mockResolvedValue({ conversionTable: [], packageUnits: [], drinkUnits: [] });
  });

  it('befüllt Fass und Flasche kaskadierend aus dem kalkulierten Bedarf (Fass=1, Flasche=1,75)', () => {
    const einheiten = [
      { einheitsgroesse: 50, einheit: 'Fass', gebindeinheit: '', einheitenProGebinde: '' },
      { einheitsgroesse: 0.33, einheit: 'Flasche', gebindeinheit: 'Kasten', einheitenProGebinde: 24 },
    ];
    const ergebnis = [
      {
        kategorie: 'drink1:0',
        drinkId: 'drink1',
        drinkLabel: 'Hausbier',
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 62.7,
        gebinde: null,
        gebindeGroesseLiter: 50,
        einheiten,
      },
      {
        kategorie: 'drink1:1',
        drinkId: 'drink1',
        drinkLabel: 'Hausbier',
        isCustomDrink: true,
        einheitIdx: 1,
        literMitPuffer: 62.7,
        gebinde: 'Kasten',
        gebindeGroesseLiter: 0.33,
        einheiten,
      },
    ];

    render(<ConsumptionForm event={makeEvent(ergebnis)} recipes={[]} onDone={jest.fn()} onCancel={jest.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Einkauf bearbeiten' }));

    const eingekauftInputs = screen.getAllByLabelText('Eingekauft');
    expect(eingekauftInputs).toHaveLength(2);
    expect(eingekauftInputs[0]).toHaveValue('1');
    expect(eingekauftInputs[1]).toHaveValue('1 3/4');
  });

  it('befüllt die einzige Einheit korrekt, wenn ein Getränk nur eine Einheit hat', () => {
    const einheiten = [
      { einheitsgroesse: 0.33, einheit: 'Flasche', gebindeinheit: 'Kasten', einheitenProGebinde: 24 },
    ];
    const ergebnis = [
      {
        kategorie: 'drink2:0',
        drinkId: 'drink2',
        drinkLabel: 'Cola',
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 12.7,
        gebinde: 'Kasten',
        gebindeGroesseLiter: 0.33,
        einheiten,
      },
    ];

    render(<ConsumptionForm event={makeEvent(ergebnis)} recipes={[]} onDone={jest.fn()} onCancel={jest.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Einkauf bearbeiten' }));

    const eingekauftInput = screen.getByLabelText('Eingekauft');
    expect(eingekauftInput).toHaveValue('1 3/4');
  });

  it('lässt das Feld leer und zeigt eine Warnung, wenn eine Einheitsgröße fehlt', () => {
    const einheiten = [
      { einheitsgroesse: 0, einheit: 'Flasche', gebindeinheit: '', einheitenProGebinde: '' },
    ];
    const ergebnis = [
      {
        kategorie: 'drink3:0',
        drinkId: 'drink3',
        drinkLabel: 'Limo',
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 10,
        gebinde: null,
        gebindeGroesseLiter: 0.5,
        einheiten,
      },
    ];

    render(<ConsumptionForm event={makeEvent(ergebnis)} recipes={[]} onDone={jest.fn()} onCancel={jest.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Einkauf bearbeiten' }));

    const eingekauftInput = screen.getByLabelText('Eingekauft');
    expect(eingekauftInput).toHaveValue('');
    expect(screen.getByText(/Limo:.*keine gültige/)).toBeInTheDocument();
  });

  it('übernimmt Getränke ohne Rezeptlink in der Gebindeeinheit (sonst Einheit) in die Einkaufsliste', async () => {
    const einheiten = [
      { einheitsgroesse: 0.33, einheit: 'Flasche', gebindeinheit: 'Kasten', einheitenProGebinde: 24 },
    ];
    const ergebnis = [
      {
        kategorie: 'drink2:0',
        drinkId: 'drink2',
        drinkLabel: 'Cola',
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 12.7,
        gebinde: 'Kasten',
        gebindeGroesseLiter: 0.33,
        einheiten,
      },
    ];

    render(<ConsumptionForm event={makeEvent(ergebnis)} recipes={[]} onDone={jest.fn()} onCancel={jest.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: /Einkaufsliste erstellen/ }));

    expect(await screen.findByText('Cola, 1 3/4 Kasten')).toBeInTheDocument();
  });

  it('übergibt an Bring nur bei Menge = 1 den Singular der Gebindeeinheit, sonst den Plural', async () => {
    mockGetCustomLists.mockResolvedValue({
      conversionTable: [],
      packageUnits: [{ id: 'kasten', singular: 'Kasten', plural: 'Kästen' }],
      drinkUnits: [],
    });
    const einheiten = [
      { einheitsgroesse: 0.33, einheit: 'Flasche', gebindeinheit: 'Kasten', einheitenProGebinde: 24 },
    ];
    const ergebnis = [
      {
        kategorie: 'drink2:0',
        drinkId: 'drink2',
        drinkLabel: 'Cola',
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 12.7,
        gebinde: 'Kasten',
        gebindeGroesseLiter: 0.33,
        einheiten,
      },
    ];

    render(<ConsumptionForm event={makeEvent(ergebnis)} recipes={[]} onDone={jest.fn()} onCancel={jest.fn()} />);
    await waitFor(() => expect(mockGetCustomLists).toHaveBeenCalled());
    await act(async () => {});

    fireEvent.click(screen.getByRole('button', { name: 'Einkauf bearbeiten' }));
    const eingekauftInput = screen.getByLabelText('Eingekauft');
    fireEvent.change(eingekauftInput, { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Einkaufsliste erstellen' }));

    expect(await screen.findByText('Cola, 1 Kasten')).toBeInTheDocument();
  });

  it('schickt die Einkaufsliste mit Event und Eigentümer an Bring (Tech-Check S55)', async () => {
    const abgelegt = jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true, json: async () => ({ exportId: 'x1' }) });
    const ort = window.location;
    delete window.location;
    window.location = { href: '', origin: 'http://localhost' };
    const ergebnis = [{
      kategorie: 'drink2:0', drinkId: 'drink2', drinkLabel: 'Cola', isCustomDrink: true, einheitIdx: 0, literMitPuffer: 12.7,
      gebinde: 'Kasten', gebindeGroesseLiter: 0.33,
      einheiten: [{ einheitsgroesse: 0.33, einheit: 'Flasche', gebindeinheit: 'Kasten', einheitenProGebinde: 24 }],
    }];

    render(<ConsumptionForm event={makeEvent(ergebnis)} ownerId="anna" currentUser={{ id: 'admin' }} recipes={[]} onDone={jest.fn()} onCancel={jest.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Einkaufsliste erstellen/ }));
    fireEvent.click(await screen.findByTitle('Einkaufsliste an Bring! übergeben'));

    await waitFor(() => expect(window.location.href).toContain('exportId'));
    expect(JSON.parse(abgelegt.mock.calls[0][1].body)).toMatchObject({ shareId: 'event1', eventOwnerId: 'anna' });
    abgelegt.mockRestore();
    window.location = ort;
  });

  it('übergibt an Bring bei Menge 2 den Plural der Gebindeeinheit', async () => {
    mockGetCustomLists.mockResolvedValue({
      conversionTable: [],
      packageUnits: [{ id: 'kasten', singular: 'Kasten', plural: 'Kästen' }],
      drinkUnits: [],
    });
    const einheiten = [
      { einheitsgroesse: 0.33, einheit: 'Flasche', gebindeinheit: 'Kasten', einheitenProGebinde: 24 },
    ];
    const ergebnis = [
      {
        kategorie: 'drink2:0',
        drinkId: 'drink2',
        drinkLabel: 'Cola',
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 12.7,
        gebinde: 'Kasten',
        gebindeGroesseLiter: 0.33,
        einheiten,
      },
    ];

    render(<ConsumptionForm event={makeEvent(ergebnis)} recipes={[]} onDone={jest.fn()} onCancel={jest.fn()} />);
    await waitFor(() => expect(mockGetCustomLists).toHaveBeenCalled());
    await act(async () => {});

    fireEvent.click(screen.getByRole('button', { name: 'Einkauf bearbeiten' }));
    const eingekauftInput = screen.getByLabelText('Eingekauft');
    fireEvent.change(eingekauftInput, { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Einkaufsliste erstellen' }));

    expect(await screen.findByText('Cola, 2 Kästen')).toBeInTheDocument();
  });

  it('übernimmt bei Getränken mit Rezeptlink nur die auf der Getränk-bearbeiten-Karte aktivierten Zutaten', async () => {
    const recipe = {
      id: 'rezept1',
      title: 'Aperol Spritz',
      portionen: 4,
      ingredients: [
        { type: 'ingredient', text: '100 ml Aperol' },
        { type: 'ingredient', text: '50 ml Sirup', includedInCalculation: false },
      ],
    };
    const einheiten = [
      { einheitsgroesse: 0.2, einheit: 'Glas', gebindeinheit: '', einheitenProGebinde: '' },
    ];
    const ergebnis = [
      {
        kategorie: 'drink4:0',
        drinkId: 'drink4',
        drinkLabel: encodeRecipeLink('rezept1', 'Aperol Spritz'),
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 4,
        gebinde: null,
        gebindeGroesseLiter: 0.2,
        einheiten,
      },
    ];

    render(<ConsumptionForm event={makeEvent(ergebnis)} recipes={[recipe]} onDone={jest.fn()} onCancel={jest.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: /Einkaufsliste erstellen/ }));

    // Die vorbefuellte "Eingekauft"-Menge (20 Glaeser) wird als Portionenzahl uebernommen.
    expect(await screen.findByText('20')).toBeInTheDocument();

    const generateBtn = await screen.findByText('Einkaufsliste erstellen', { selector: '.portion-selector-footer button' });
    fireEvent.click(generateBtn);

    expect(await screen.findByText('500 ml Aperol')).toBeInTheDocument();
    expect(screen.queryByText(/Sirup/)).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Einkaufsliste' })).toHaveClass('shopping-list-modal--event');
  });

  it('sperrt beim Klick alle Einheiten des Getraenks gemeinsam und zeigt danach den Entsperren-Button', () => {
    const einheiten = [
      { einheitsgroesse: 50, einheit: 'Fass', gebindeinheit: '', einheitenProGebinde: '' },
      { einheitsgroesse: 0.33, einheit: 'Flasche', gebindeinheit: 'Kasten', einheitenProGebinde: 24 },
    ];
    const ergebnis = [
      {
        kategorie: 'drink1:0',
        drinkId: 'drink1',
        drinkLabel: 'Hausbier',
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 62.7,
        gebinde: null,
        gebindeGroesseLiter: 50,
        einheiten,
      },
      {
        kategorie: 'drink1:1',
        drinkId: 'drink1',
        drinkLabel: 'Hausbier',
        isCustomDrink: true,
        einheitIdx: 1,
        literMitPuffer: 62.7,
        gebinde: 'Kasten',
        gebindeGroesseLiter: 0.33,
        einheiten,
      },
    ];

    render(
      <ConsumptionForm
        event={makeEvent(ergebnis)}
        recipes={[]}
        onDone={jest.fn()}
        onCancel={jest.fn()}
        currentUser={{ id: 'user1' }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Einkauf bearbeiten' }));

    const lockButton = screen.getByRole('button', { name: 'Eingekaufte Menge sperren' });
    fireEvent.click(lockButton);

    expect(mockLockEinkaufMengen).toHaveBeenCalledWith('user1', 'event1', {
      'drink1:0': '1',
      'drink1:1': '1 3/4',
    });
    const eingekauftInputs = screen.getAllByLabelText('Eingekauft');
    expect(eingekauftInputs[0]).toBeDisabled();
    expect(eingekauftInputs[1]).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Eingekaufte Menge sperren' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Eingekaufte Menge entsperren' })).toBeInTheDocument();
  });

  it('entsperrt beim Klick auf den Entsperren-Button wieder alle Einheiten des Getraenks', () => {
    const einheiten = [
      { einheitsgroesse: 50, einheit: 'Fass', gebindeinheit: '', einheitenProGebinde: '' },
      { einheitsgroesse: 0.33, einheit: 'Flasche', gebindeinheit: 'Kasten', einheitenProGebinde: 24 },
    ];
    const ergebnis = [
      {
        kategorie: 'drink1:0',
        drinkId: 'drink1',
        drinkLabel: 'Hausbier',
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 62.7,
        gebinde: null,
        gebindeGroesseLiter: 50,
        einheiten,
      },
      {
        kategorie: 'drink1:1',
        drinkId: 'drink1',
        drinkLabel: 'Hausbier',
        isCustomDrink: true,
        einheitIdx: 1,
        literMitPuffer: 62.7,
        gebinde: 'Kasten',
        gebindeGroesseLiter: 0.33,
        einheiten,
      },
    ];
    const event = {
      ...makeEvent(ergebnis),
      einkaufGesperrt: { 'drink1:0': '1', 'drink1:1': '1 3/4' },
    };

    render(
      <ConsumptionForm
        event={event}
        recipes={[]}
        onDone={jest.fn()}
        onCancel={jest.fn()}
        currentUser={{ id: 'user1' }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Einkauf bearbeiten' }));

    const eingekauftInputsLocked = screen.getAllByLabelText('Eingekauft');
    expect(eingekauftInputsLocked[0]).toBeDisabled();
    expect(eingekauftInputsLocked[1]).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Eingekaufte Menge sperren' })).not.toBeInTheDocument();

    const unlockButton = screen.getByRole('button', { name: 'Eingekaufte Menge entsperren' });
    fireEvent.click(unlockButton);

    expect(mockUnlockEinkaufMengen).toHaveBeenCalledWith('user1', 'event1', ['drink1:0', 'drink1:1']);
    const eingekauftInputsUnlocked = screen.getAllByLabelText('Eingekauft');
    expect(eingekauftInputsUnlocked[0]).not.toBeDisabled();
    expect(eingekauftInputsUnlocked[1]).not.toBeDisabled();
    expect(screen.getByRole('button', { name: 'Eingekaufte Menge sperren' })).toBeInTheDocument();
  });

  it('laedt eine bereits gesperrte Menge ohne Neukalkulation und zeigt den Entsperren-Button', () => {
    const einheiten = [
      { einheitsgroesse: 0.33, einheit: 'Flasche', gebindeinheit: 'Kasten', einheitenProGebinde: 24 },
    ];
    const ergebnis = [
      {
        kategorie: 'drink2:0',
        drinkId: 'drink2',
        drinkLabel: 'Cola',
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 12.7,
        gebinde: 'Kasten',
        gebindeGroesseLiter: 0.33,
        einheiten,
      },
    ];
    const event = { ...makeEvent(ergebnis), einkaufGesperrt: { 'drink2:0': '3' } };

    render(<ConsumptionForm event={event} recipes={[]} onDone={jest.fn()} onCancel={jest.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Einkauf bearbeiten' }));

    expect(screen.getByLabelText('Eingekauft')).toHaveValue('3');
    expect(screen.getByLabelText('Eingekauft')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Eingekaufte Menge sperren' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Eingekaufte Menge entsperren' })).toBeInTheDocument();
  });

  it('setzt den Event-Status auf "eingekauft", wenn beim Sperren alle Getraenke-Gruppen gesperrt sind', () => {
    const einheiten = [
      { einheitsgroesse: 0.33, einheit: 'Flasche', gebindeinheit: 'Kasten', einheitenProGebinde: 24 },
    ];
    const ergebnis = [
      {
        kategorie: 'drink2:0',
        drinkId: 'drink2',
        drinkLabel: 'Cola',
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 12.7,
        gebinde: 'Kasten',
        gebindeGroesseLiter: 0.33,
        einheiten,
      },
    ];
    const event = { ...makeEvent(ergebnis), status: 'berechnet' };

    render(
      <ConsumptionForm event={event} recipes={[]} onDone={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'user1' }} />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Einkauf bearbeiten' }));
    fireEvent.click(screen.getByRole('button', { name: 'Eingekaufte Menge sperren' }));

    expect(mockSetEventStatus).toHaveBeenCalledWith('user1', 'event1', 'eingekauft');
  });

  it('setzt den Event-Status zurueck auf "berechnet", wenn eine gesperrte Gruppe wieder entsperrt wird', () => {
    const einheiten = [
      { einheitsgroesse: 0.33, einheit: 'Flasche', gebindeinheit: 'Kasten', einheitenProGebinde: 24 },
    ];
    const ergebnis = [
      {
        kategorie: 'drink2:0',
        drinkId: 'drink2',
        drinkLabel: 'Cola',
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 12.7,
        gebinde: 'Kasten',
        gebindeGroesseLiter: 0.33,
        einheiten,
      },
    ];
    const event = {
      ...makeEvent(ergebnis),
      status: 'eingekauft',
      einkaufGesperrt: { 'drink2:0': '3' },
    };

    render(
      <ConsumptionForm event={event} recipes={[]} onDone={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'user1' }} />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Einkauf bearbeiten' }));
    fireEvent.click(screen.getByRole('button', { name: 'Eingekaufte Menge entsperren' }));

    expect(mockSetEventStatus).toHaveBeenCalledWith('user1', 'event1', 'berechnet');
  });

  it('zeigt eine Unterdeckungs-Warnung, wenn die ueber alle Einheiten summierte Liter-Menge unter dem kalkulierten Bedarf liegt', () => {
    const einheiten = [
      { einheitsgroesse: 50, einheit: 'Fass', gebindeinheit: '', einheitenProGebinde: '' },
      { einheitsgroesse: 0.33, einheit: 'Flasche', gebindeinheit: 'Kasten', einheitenProGebinde: 24 },
    ];
    const ergebnis = [
      {
        kategorie: 'drink1:0',
        drinkId: 'drink1',
        drinkLabel: 'Hausbier',
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 62.7,
        gebinde: null,
        gebindeGroesseLiter: 50,
        einheiten,
      },
      {
        kategorie: 'drink1:1',
        drinkId: 'drink1',
        drinkLabel: 'Hausbier',
        isCustomDrink: true,
        einheitIdx: 1,
        literMitPuffer: 62.7,
        gebinde: 'Kasten',
        gebindeGroesseLiter: 0.33,
        einheiten,
      },
    ];
    const event = { ...makeEvent(ergebnis), status: 'berechnet' };

    render(
      <ConsumptionForm event={event} recipes={[]} onDone={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'user1' }} />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Einkauf bearbeiten' }));

    const eingekauftInputs = screen.getAllByLabelText('Eingekauft');
    fireEvent.change(eingekauftInputs[0], { target: { value: '1' } });
    fireEvent.change(eingekauftInputs[1], { target: { value: '1 1/2' } });

    fireEvent.click(screen.getByRole('button', { name: 'Eingekaufte Menge sperren' }));

    // Fass 1x50L + Flasche 1,5 Kaesten x 7,92L = 61,88L < 62,7L kalkuliert -> Unterdeckung, trotz gesperrt.
    expect(screen.getByText(/Unterdeckung: 61,88 l eingekauft, aber 62,7 l kalkuliert\./)).toBeInTheDocument();
  });

  it('zeigt keine Unterdeckungs-Warnung, wenn die gesperrte Summe (Liter) den kalkulierten Bedarf deckt', () => {
    const einheiten = [
      { einheitsgroesse: 50, einheit: 'Fass', gebindeinheit: '', einheitenProGebinde: '' },
    ];
    const ergebnis = [
      {
        kategorie: 'drink5:0',
        drinkId: 'drink5',
        drinkLabel: 'Fassbier',
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 40,
        gebinde: null,
        gebindeGroesseLiter: 50,
        einheiten,
      },
    ];
    const event = { ...makeEvent(ergebnis), status: 'berechnet' };

    render(
      <ConsumptionForm event={event} recipes={[]} onDone={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'user1' }} />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Einkauf bearbeiten' }));
    fireEvent.change(screen.getByLabelText('Eingekauft'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Eingekaufte Menge sperren' }));

    expect(screen.queryByText(/Unterdeckung:/)).not.toBeInTheDocument();
  });

  it('blendet die Unterdeckungs-Warnung aus, sobald der Verbrauch eingetragen (gesperrt) wurde', () => {
    const einheiten = [
      { einheitsgroesse: 0.33, einheit: 'Flasche', gebindeinheit: 'Kasten', einheitenProGebinde: 24 },
    ];
    const ergebnis = [
      {
        kategorie: 'drink2:0',
        drinkId: 'drink2',
        drinkLabel: 'Cola',
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 12.7,
        gebinde: 'Kasten',
        gebindeGroesseLiter: 0.33,
        einheiten,
      },
    ];
    const event = { ...makeEvent(ergebnis), status: 'eingekauft', einkaufGesperrt: { 'drink2:0': '1' } };

    render(
      <ConsumptionForm event={event} recipes={[]} onDone={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'user1' }} />
    );

    expect(screen.getByText(/Unterdeckung:/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Verbrauch bearbeiten' }));
    fireEvent.change(screen.getByLabelText('Übrig (Flasche)'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verbrauchte Menge sperren' }));

    expect(screen.queryByText(/Unterdeckung:/)).not.toBeInTheDocument();
  });

  it('sperrt die Verbraucht/Uebrig-Menge analog zur Eingekauft-Sperre und friert die Eingabe ein', async () => {
    const einheiten = [
      { einheitsgroesse: 0.33, einheit: 'Flasche', gebindeinheit: 'Kasten', einheitenProGebinde: 24 },
    ];
    const ergebnis = [
      {
        kategorie: 'drink2:0',
        drinkId: 'drink2',
        drinkLabel: 'Cola',
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 12.7,
        gebinde: 'Kasten',
        gebindeGroesseLiter: 0.33,
        einheiten,
      },
    ];
    const event = { ...makeEvent(ergebnis), status: 'eingekauft', einkaufGesperrt: { 'drink2:0': '2' } };
    const onDone = jest.fn();

    render(
      <ConsumptionForm event={event} recipes={[]} onDone={onDone} onCancel={jest.fn()} currentUser={{ id: 'user1' }} />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Verbrauch bearbeiten' }));
    fireEvent.change(screen.getByLabelText('Übrig (Flasche)'), { target: { value: '1' } });

    const verbrauchLockButton = screen.getByRole('button', { name: 'Verbrauchte Menge sperren' });
    fireEvent.click(verbrauchLockButton);

    expect(mockLockVerbrauchMengen).toHaveBeenCalledWith('user1', 'event1', { 'drink2:0': '1' });
    expect(screen.getByLabelText('Übrig (Flasche)')).toBeDisabled();

    // Diese Gruppe ist die einzige des Events -- das Sperren loest also auch
    // automatisch submitConsumption aus, das die Seite direkt verlaesst
    // (siehe eigener Test unten fuer die Details dazu).
    await waitFor(() => expect(onDone).toHaveBeenCalledWith('event1'));
  });

  it('loest submitConsumption automatisch aus, sobald alle Getraenke-Gruppen fuer Verbraucht/Uebrig gesperrt sind, und verlaesst die Seite', async () => {
    mockSubmitConsumption.mockResolvedValue({ eventId: 'event1' });
    const einheiten = [
      { einheitsgroesse: 0.33, einheit: 'Flasche', gebindeinheit: 'Kasten', einheitenProGebinde: 24 },
    ];
    const ergebnis = [
      {
        kategorie: 'drink2:0',
        drinkId: 'drink2',
        drinkLabel: 'Cola',
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 12.7,
        gebinde: 'Kasten',
        gebindeGroesseLiter: 0.33,
        einheiten,
      },
    ];
    const event = { ...makeEvent(ergebnis), status: 'eingekauft', einkaufGesperrt: { 'drink2:0': '2' } };
    const onDone = jest.fn();

    render(
      <ConsumptionForm event={event} recipes={[]} onDone={onDone} onCancel={jest.fn()} currentUser={{ id: 'user1' }} />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Verbrauch bearbeiten' }));
    fireEvent.change(screen.getByLabelText('Übrig (Flasche)'), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verbrauchte Menge sperren' }));

    await waitFor(() => expect(onDone).toHaveBeenCalledWith('event1'));
    expect(mockSubmitConsumption).toHaveBeenCalledWith('event1', { 'drink2:0': { eingekauft: 2, uebrig: 0 } }, ['drink2:0']);
  });

  it('sperrt beim Sperren der Verbraucht/Uebrig-Menge automatisch auch die noch ungesperrte Eingekauft-Menge', async () => {
    const einheiten = [
      { einheitsgroesse: 0.33, einheit: 'Flasche', gebindeinheit: 'Kasten', einheitenProGebinde: 24 },
    ];
    const ergebnis = [
      {
        kategorie: 'drink2:0',
        drinkId: 'drink2',
        drinkLabel: 'Cola',
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 12.7,
        gebinde: 'Kasten',
        gebindeGroesseLiter: 0.33,
        einheiten,
      },
    ];
    const event = { ...makeEvent(ergebnis), status: 'berechnet' };
    const onDone = jest.fn();

    render(
      <ConsumptionForm event={event} recipes={[]} onDone={onDone} onCancel={jest.fn()} currentUser={{ id: 'user1' }} />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Einkauf bearbeiten' }));
    fireEvent.change(screen.getByLabelText('Eingekauft'), { target: { value: '2' } });

    fireEvent.click(screen.getByRole('button', { name: 'Verbrauch bearbeiten' }));
    fireEvent.change(screen.getByLabelText('Übrig (Flasche)'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verbrauchte Menge sperren' }));

    expect(mockLockVerbrauchMengen).toHaveBeenCalledWith('user1', 'event1', { 'drink2:0': '1' });
    expect(mockLockEinkaufMengen).toHaveBeenCalledWith('user1', 'event1', { 'drink2:0': '2' });
    expect(mockSetEventStatus).toHaveBeenCalledWith('user1', 'event1', 'eingekauft');

    await waitFor(() => expect(onDone).toHaveBeenCalledWith('event1'));
  });

  it('verlaesst die Seite ueber onDone beim Klick auf "Verbrauch speichern", ohne Bestaetigungsseite anzuzeigen', async () => {
    mockSubmitConsumption.mockResolvedValue({ eventId: 'event1' });
    const einheiten = [
      { einheitsgroesse: 0.33, einheit: 'Flasche', gebindeinheit: 'Kasten', einheitenProGebinde: 24 },
    ];
    const ergebnis = [
      {
        kategorie: 'drink2:0',
        drinkId: 'drink2',
        drinkLabel: 'Cola',
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 12.7,
        gebinde: 'Kasten',
        gebindeGroesseLiter: 0.33,
        einheiten,
      },
    ];
    const event = { ...makeEvent(ergebnis), status: 'eingekauft', einkaufGesperrt: { 'drink2:0': '2' } };
    const onDone = jest.fn();

    render(
      <ConsumptionForm event={event} recipes={[]} onDone={onDone} onCancel={jest.fn()} currentUser={{ id: 'user1' }} />
    );

    fireEvent.click(screen.getAllByRole('button', { name: 'Verbrauch speichern' })[0]);

    await waitFor(() => expect(onDone).toHaveBeenCalledWith('event1'));
    expect(mockSubmitConsumption).toHaveBeenCalledWith('event1', { 'drink2:0': { eingekauft: 2, uebrig: 0 } }, []);
    expect(screen.queryByText('Verbrauch gespeichert')).not.toBeInTheDocument();
  });

  it('zeigt im Verbrauch-Button immer Einkauf minus Uebrig als Liter-Menge an', () => {
    const einheiten = [
      { einheitsgroesse: 0.33, einheit: 'Flasche', gebindeinheit: 'Kasten', einheitenProGebinde: 24 },
    ];
    const ergebnis = [
      {
        kategorie: 'drink2:0',
        drinkId: 'drink2',
        drinkLabel: 'Cola',
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 12.7,
        gebinde: 'Kasten',
        gebindeGroesseLiter: 0.33,
        einheiten,
      },
    ];
    const event = { ...makeEvent(ergebnis), status: 'eingekauft', einkaufGesperrt: { 'drink2:0': '2' } };

    render(
      <ConsumptionForm event={event} recipes={[]} onDone={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'user1' }} />
    );

    // Eingekauft = 2 Kasten (gesperrt), noch nichts uebrig eingetragen -> Verbrauch = 2 Kasten x 7,92l.
    expect(screen.getByText('15,84 l')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Verbrauch bearbeiten' }));
    fireEvent.change(screen.getByLabelText('Übrig (Flasche)'), { target: { value: '12' } });

    // Uebrig = 12 Flaschen = 0,5 Kasten -> Verbrauch = 1,5 Kasten x 7,92l = 11,88l.
    expect(screen.getByText('11,88 l')).toBeInTheDocument();
  });

  it('berechnet "Getrunken" automatisch aus Eingekauft minus Übrig und umgekehrt', () => {
    const einheiten = [
      { einheitsgroesse: 0.33, einheit: 'Flasche', gebindeinheit: 'Kasten', einheitenProGebinde: 24 },
    ];
    const ergebnis = [
      {
        kategorie: 'drink2:0',
        drinkId: 'drink2',
        drinkLabel: 'Cola',
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 12.7,
        gebinde: 'Kasten',
        gebindeGroesseLiter: 0.33,
        einheiten,
      },
    ];
    // 2 Kasten x 24 Flaschen/Kasten = 48 Flaschen insgesamt eingekauft.
    const event = { ...makeEvent(ergebnis), einkaufGesperrt: { 'drink2:0': '2' } };

    render(<ConsumptionForm event={event} recipes={[]} onDone={jest.fn()} onCancel={jest.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Verbrauch bearbeiten' }));

    const uebrigInput = screen.getByLabelText('Übrig (Flasche)');
    const getrunkenInput = screen.getByLabelText('Getrunken (Flasche)');

    fireEvent.change(uebrigInput, { target: { value: '40' } });
    expect(getrunkenInput).toHaveValue(8);

    fireEvent.change(getrunkenInput, { target: { value: '10' } });
    expect(uebrigInput).toHaveValue(38);
  });

  it('erlaubt bei Einheitsgrößen ab 2 Litern Dezimalwerte mit einer Nachkommastelle für Übrig und Getrunken', () => {
    const einheiten = [
      { einheitsgroesse: 5, einheit: 'Kanister', gebindeinheit: '', einheitenProGebinde: '' },
    ];
    const ergebnis = [
      {
        kategorie: 'drink6:0',
        drinkId: 'drink6',
        drinkLabel: 'Sirup',
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 12,
        gebinde: null,
        gebindeGroesseLiter: 5,
        einheiten,
      },
    ];
    const event = { ...makeEvent(ergebnis), einkaufGesperrt: { 'drink6:0': '3' } };

    render(<ConsumptionForm event={event} recipes={[]} onDone={jest.fn()} onCancel={jest.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Verbrauch bearbeiten' }));

    const uebrigInput = screen.getByLabelText('Übrig (Kanister)');
    const getrunkenInput = screen.getByLabelText('Getrunken (Kanister)');
    expect(uebrigInput).toHaveAttribute('step', '0.1');
    expect(getrunkenInput).toHaveAttribute('step', '0.1');

    fireEvent.change(getrunkenInput, { target: { value: '1.5' } });
    expect(uebrigInput).toHaveValue(1.5);
  });

  it('erfasst Übrig/Getrunken nur in ganzen Einheiten, wenn die Einheitsgröße unter 2 Litern liegt', () => {
    const einheiten = [
      { einheitsgroesse: 0.33, einheit: 'Flasche', gebindeinheit: 'Kasten', einheitenProGebinde: 24 },
    ];
    const ergebnis = [
      {
        kategorie: 'drink2:0',
        drinkId: 'drink2',
        drinkLabel: 'Cola',
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 12.7,
        gebinde: 'Kasten',
        gebindeGroesseLiter: 0.33,
        einheiten,
      },
    ];
    const event = { ...makeEvent(ergebnis), einkaufGesperrt: { 'drink2:0': '2' } };

    render(<ConsumptionForm event={event} recipes={[]} onDone={jest.fn()} onCancel={jest.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Verbrauch bearbeiten' }));

    expect(screen.getByLabelText('Übrig (Flasche)')).toHaveAttribute('step', '1');
    expect(screen.getByLabelText('Getrunken (Flasche)')).toHaveAttribute('step', '1');
  });

  it('zeigt das Warn-Icon "Verbrauch fehlt", wenn das Eventdatum vergangen und Verbrauch/Uebrig noch nicht gesperrt ist', () => {
    const einheiten = [
      { einheitsgroesse: 0.33, einheit: 'Flasche', gebindeinheit: 'Kasten', einheitenProGebinde: 24 },
    ];
    const ergebnis = [
      {
        kategorie: 'drink2:0',
        drinkId: 'drink2',
        drinkLabel: 'Cola',
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 12.7,
        gebinde: 'Kasten',
        gebindeGroesseLiter: 0.33,
        einheiten,
      },
    ];
    const event = { ...makeEvent(ergebnis), status: 'eingekauft', date: '2000-01-01' };

    render(
      <ConsumptionForm event={event} recipes={[]} onDone={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'user1' }} />
    );

    expect(screen.getByLabelText('Verbrauch fehlt')).toBeInTheDocument();
  });
});

describe('ConsumptionForm in anderer Sprache (Mehrsprachigkeit PR 6k)', () => {
  const NBSP = '\u00a0';

  beforeEach(() => {
    mockLockEinkaufMengen.mockResolvedValue(undefined);
    mockUnlockEinkaufMengen.mockResolvedValue(undefined);
    mockLockVerbrauchMengen.mockResolvedValue(undefined);
    mockUnlockVerbrauchMengen.mockResolvedValue(undefined);
    mockSetEventStatus.mockResolvedValue(undefined);
    mockSubmitConsumption.mockResolvedValue({ eventId: 'event1' });
    mockGetCustomLists.mockResolvedValue({ conversionTable: [], packageUnits: [], drinkUnits: [] });
  });

  // Hausbier mit Fass (50 l) und Flasche im Kasten (24 × 0,33 l), Bedarf 62,7 l
  const hausbierErgebnis = () => {
    const einheiten = [
      { einheitsgroesse: 50, einheit: 'Fass', gebindeinheit: '', einheitenProGebinde: '' },
      { einheitsgroesse: 0.33, einheit: 'Flasche', gebindeinheit: 'Kasten', einheitenProGebinde: 24 },
    ];
    const zeile = { drinkId: 'drink1', drinkLabel: 'Hausbier', isCustomDrink: true, literMitPuffer: 62.7, einheiten };
    return [
      { ...zeile, kategorie: 'drink1:0', einheitIdx: 0, gebinde: null, gebindeGroesseLiter: 50 },
      { ...zeile, kategorie: 'drink1:1', einheitIdx: 1, gebinde: 'Kasten', gebindeGroesseLiter: 0.33 },
    ];
  };

  it('Englisch: Überschrift, Einkauf, Unterdeckung und Sperrstatus mit Zahlen nach der Sprache', () => {
    const event = { ...makeEvent(hausbierErgebnis()), status: 'berechnet' };
    renderWithProviders(
      <ConsumptionForm event={event} recipes={[]} onDone={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'user1' }} />,
      { sprache: 'en' }
    );

    expect(screen.getByText('Shopping & consumption')).toBeInTheDocument();
    expect(screen.getByLabelText('Open')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Edit purchase'));
    // Einheiten bleiben deutsch gespeichert (Phase B), die Größe folgt dem Zahlenformat der Sprache
    expect(screen.getByText('50.0 l · Fass')).toBeInTheDocument();
    const eingekauft = screen.getAllByLabelText('Bought');
    expect(eingekauft[0]).toHaveAttribute('placeholder', 'e.g. 1 3/4');
    fireEvent.change(eingekauft[0], { target: { value: '1' } });
    fireEvent.change(eingekauft[1], { target: { value: '1 1/2' } });
    fireEvent.click(screen.getByLabelText('Lock bought quantity'));

    expect(screen.getByText('Shortfall: 61.88 l bought, but 62.7 l calculated.')).toBeInTheDocument();
    expect(screen.getByLabelText('Purchase locked')).toBeInTheDocument();
    expect(screen.getByText('1× Fass, 1 1/2× Kasten')).toBeInTheDocument();
  });

  it('Französisch: Verbrauch, fehlender Verbrauch und Hinweis zu einer Einheit ohne Größe', () => {
    const ergebnis = [
      {
        kategorie: 'drink2:0',
        drinkId: 'drink2',
        drinkLabel: 'Cola',
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 12.7,
        gebinde: 'Kasten',
        gebindeGroesseLiter: 0.33,
        einheiten: [{ einheitsgroesse: 0.33, einheit: 'Flasche', gebindeinheit: 'Kasten', einheitenProGebinde: 24 }],
      },
      {
        kategorie: 'drink3:0',
        drinkId: 'drink3',
        drinkLabel: 'Limo',
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 10,
        gebinde: null,
        gebindeGroesseLiter: 0.5,
        einheiten: [{ einheitsgroesse: 0, einheit: 'Flasche', gebindeinheit: '', einheitenProGebinde: '' }],
      },
    ];
    const event = { ...makeEvent(ergebnis), status: 'eingekauft', date: '2000-01-01', einkaufGesperrt: { 'drink2:0': '2' } };
    renderWithProviders(
      <ConsumptionForm event={event} recipes={[]} onDone={jest.fn()} onCancel={jest.fn()} currentUser={{ id: 'user1' }} />,
      { sprache: 'fr' }
    );

    expect(screen.getByText('Achats et consommation')).toBeInTheDocument();
    // getByText vergleicht mit normalisierten Leerzeichen, textContent prüft die geschützten
    const hinweis = screen.getByText('Limo : l’unité « Flasche » n’a pas de taille valide (litres), le champ reste vide.');
    expect(hinweis.textContent).toBe(`Limo${NBSP}: l’unité «${NBSP}Flasche${NBSP}» n’a pas de taille valide (litres), le champ reste vide.`);
    expect(screen.getAllByLabelText('Consommation manquante')).toHaveLength(2);

    fireEvent.click(screen.getAllByLabelText('Modifier la consommation')[0]);
    fireEvent.change(screen.getByLabelText('Restant (Flasche)'), { target: { value: '8' } });

    // 2 Kästen = 48 Flaschen, 8 übrig: 40 getrunken, 13,2 l verbraucht
    expect(screen.getByLabelText('Bu (Flasche)')).toHaveValue(40);
    expect(screen.getByText('13,2 l')).toBeInTheDocument();
    expect(screen.getByLabelText('Verrouiller la quantité consommée')).toBeInTheDocument();
    expect(screen.getAllByText('Enregistrer la consommation').length).toBeGreaterThan(0);
  });

  it('Französisch: vordefiniertes Mineralwasser aus der Berechnung unter dem Namen der Sprache', () => {
    const ergebnis = [
      {
        kategorie: 'predefined_mineralwasser:0',
        drinkId: 'predefined_mineralwasser',
        drinkLabel: 'Mineralwasser',
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 6,
        gebinde: 'Flasche',
        gebindeGroesseLiter: 1,
        einheiten: [{ einheitsgroesse: 1.0, gebindeinheit: 'Flasche', einheitenProGebinde: 1 }],
      },
    ];
    renderWithProviders(
      <ConsumptionForm event={makeEvent(ergebnis)} recipes={[]} onDone={jest.fn()} onCancel={jest.fn()} />,
      { sprache: 'fr' }
    );

    expect(screen.getByText('Eau minérale')).toBeInTheDocument();
    expect(screen.queryByText('Mineralwasser')).not.toBeInTheDocument();
  });

  it('Englisch: Portionsauswahl mit übersetztem Rezepttitel', async () => {
    const recipe = {
      id: 'rezept1',
      title: 'Hugo mit Holunder',
      titelUebersetzung: { quelle: 'Hugo mit Holunder', originalSprache: 'de', de: 'Hugo mit Holunder', en: 'Hugo with elderflower', fr: 'Hugo au sureau' },
      portionen: 4,
      ingredients: [{ type: 'ingredient', text: '100 ml Holundersirup' }],
    };
    const ergebnis = [
      {
        kategorie: 'drink4:0',
        drinkId: 'drink4',
        drinkLabel: encodeRecipeLink('rezept1', 'Hugo mit Holunder'),
        isCustomDrink: true,
        einheitIdx: 0,
        literMitPuffer: 4,
        gebinde: null,
        gebindeGroesseLiter: 0.2,
        einheiten: [{ einheitsgroesse: 0.2, einheit: 'Glas', gebindeinheit: '', einheitenProGebinde: '' }],
      },
    ];
    renderWithProviders(
      <ConsumptionForm event={makeEvent(ergebnis)} recipes={[recipe]} onDone={jest.fn()} onCancel={jest.fn()} />,
      { sprache: 'en', inhalteUebersetzen: true }
    );

    fireEvent.click(screen.getByLabelText('Create shopping list'));

    const dialog = await screen.findByRole('dialog', { name: 'Choose servings' });
    expect(within(dialog).getByText('Servings for the shopping list')).toBeInTheDocument();
    expect(within(dialog).getByText('Drinks')).toBeInTheDocument();
    expect(within(dialog).queryByText('Linked recipes')).not.toBeInTheDocument();
    expect(within(dialog).getByText('Hugo with elderflower')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('More servings')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Fewer servings')).toBeInTheDocument();
    expect(within(dialog).getByText('Create shopping list')).toBeInTheDocument();
  });
});
