/**
 * Was im Menüformular steht und was davon in der Datenbank landet, auch wenn jemand etwas zurückholt, umsortiert oder abbricht
 * (Tech-Check P71). Gerendert wird über die Ansicht der App, denn sie entscheidet, wann ein Formular ein neues ist.
 */
import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import Ansicht from '../app/Ansicht';
import { calculateEventDrinks, getEvent, saveCustomDrink, subscribeToEvent } from '../utils/eventsFirestore';
import { aktuellerHinweis, schliesseHinweis } from '../utils/hinweis';
import { buildMenuGridImage, compressAlsJpeg } from '../utils/imageUtils';
import { updateMenu } from '../utils/menuFirestore';
import { uploadMenuGridImage } from '../utils/storageUtils';

jest.mock('firebase/firestore', () => jest.requireActual('../../config/jest/leereDatenbank'));

jest.mock('../utils/eventsFirestore', () => ({
  ...jest.requireActual('../utils/eventsFirestore'),
  calculateEventDrinks: jest.fn(),
  getEvent: jest.fn(),
  saveCustomDrink: jest.fn(),
  subscribeToEvent: jest.fn(),
}));

jest.mock('../utils/menuFirestore', () => ({ updateMenu: jest.fn() }));

jest.mock('../utils/storageUtils', () => ({
  uploadMenuGridImage: jest.fn(),
  isStorageUrl: (url) => url.startsWith('https://firebasestorage.googleapis.com/'),
}));

jest.mock('../utils/imageUtils', () => ({
  ...jest.requireActual('../utils/imageUtils'),
  buildMenuGridImage: jest.fn(),
  convertImageUrlsToBase64: async (urls) => urls.map((url) => `data:image/jpeg;base64,${url}`),
  fileToBase64: async () => 'data:image/png;base64,foto',
  compressAlsJpeg: jest.fn(),
}));

// Ziehen ohne Maus: Jede Liste nimmt am Knoten selbst entgegen, welche Zeile wohin soll
jest.mock('@dnd-kit/core', () => {
  const { createContext } = jest.requireActual('react');
  const Losgelassen = createContext(null);
  return {
    ...jest.requireActual('@dnd-kit/core'),
    Losgelassen,
    DndContext: ({ children, onDragEnd }) => <Losgelassen.Provider value={onDragEnd}>{children}</Losgelassen.Provider>,
    useSensor: () => null,
    useSensors: () => [],
  };
});
jest.mock('@dnd-kit/sortable', () => {
  const { useContext } = jest.requireActual('react');
  const { Losgelassen } = jest.requireMock('@dnd-kit/core');
  return {
    ...jest.requireActual('@dnd-kit/sortable'),
    SortableContext: ({ children, items }) => {
      const onDragEnd = useContext(Losgelassen);
      const nimmZiehen = (knoten) => {
        if (knoten) knoten.ziehe = (von, nach) => onDragEnd({ active: { id: items[von] }, over: { id: items[nach] } });
      };
      return <div data-testid="ziehliste" ref={nimmZiehen}>{children}</div>;
    },
    useSortable: () => ({ attributes: {}, listeners: {}, setNodeRef: () => {}, transform: null, transition: null, isDragging: false }),
  };
});

const ICH = { id: 'ich', vorname: 'Ada', nachname: 'Muster', email: 'ada@example.com', role: 'edit' };
const REZEPTE = [
  { id: 'nudeln', title: 'Nudelsalat', ingredients: [], images: [{ url: 'https://bilder.example/nudeln.jpg', isDefault: true }] },
  { id: 'suppe', title: 'Kürbissuppe', ingredients: [], images: [{ url: 'https://bilder.example/suppe.jpg', isDefault: true }] },
  { id: 'eis', title: 'Vanilleeis', ingredients: [], images: [{ url: 'https://bilder.example/eis.jpg', isDefault: true }] },
  { id: 'mojito', title: 'Mojito', portionen: 1, ingredients: [], speisekategorie: ['Drinks'] },
];
const GAESTE = [{ id: 'anna', vorname: 'Anna', nachname: 'Adler' }, { id: 'ben', vorname: 'Ben', nachname: 'Beispiel', kind: true }];
const COLA = { id: 'cola', name: 'Cola', kategorie: 'softdrinks', einheiten: [{ einheitsgroesse: 0.5 }] };
const FEST = { id: 'fest', eventName: 'Sommerfest', date: '2026-07-04', selectedGuestIds: ['anna'], customDrinkIds: ['cola'] };

const menue = (felder) => ({
  id: 'menue',
  name: 'Sonntagsessen',
  menuDate: '2026-07-04',
  sections: [{ name: 'Vorspeise', recipeIds: ['suppe'] }, { name: 'Dessert', recipeIds: ['eis'] }],
  ...felder,
});
const verknuepft = (felder) => menue({ eventId: 'fest', eventOwnerId: 'ich', descriptionGuestIds: ['anna'], ...felder });

let onSave;
let vorhin; // was das Formular beim Öffnen mitbekommt, siehe src/app/useUngespeicherteEingaben.js
let ungespeichert; // was es zuletzt gemeldet hat
const anschluss = { lies: () => vorhin, melde: (stand) => { ungespeichert = stand; } };
const zeige = async (menu, { events = [FEST] } = {}) => {
  const gerendert = render(
    <Ansicht
      currentUser={ICH}
      startlinks={{}}
      daten={{ recipes: REZEPTE, allUsers: [ICH], eventDaten: { events, guestProfiles: GAESTE, customDrinks: [COLA], customDrinksLoaded: true } }}
      nav={{ menueFormular: { menu }, oeffne: () => {} }}
      filter={{}}
      rezepte={{}}
      rezeptformular={{}}
      tutorialformular={{}}
      menues={{ speichere: onSave, brichAb: () => {} }}
      eingaben={{ menueFormular: anschluss }}
    />
  );
  await act(async () => {});
  return gerendert;
};

const schreibe = (feld, value) => fireEvent.change(feld, { target: { value } });
const abschnitte = () => [...document.querySelectorAll('.section-block')];
const abschnitt = (index) => within(abschnitte()[index]);
const suche = (index) => abschnitt(index).getByPlaceholderText(/suchen und hinzufügen/);
const namen = () => abschnitte().map((block) => block.querySelector('h4').textContent);
const zeilen = (index) => [...abschnitte()[index].querySelectorAll('.selected-recipe-item .recipe-name')].map((zeile) => zeile.textContent);
const loesche = (name) => fireEvent.click(screen.getAllByRole('button', { name: `${name} entfernen` }).at(-1));
const rueckgaengig = () => screen.queryAllByRole('button', { name: 'Rückgängig' });
const ziehe = (liste, von, nach) => act(() => screen.getAllByTestId('ziehliste')[liste].ziehe(von, nach));
const waehle = (index, name) => {
  schreibe(suche(index), name);
  fireEvent.click(within(document.querySelector('.typeahead-dropdown')).getByText(name));
};
const speichere = async () => {
  await act(async () => fireEvent.click(screen.getAllByRole('button', { name: /^Menü (speichern|aktualisieren)$/ })[0]));
  await act(async () => {});
};
const gespeichert = () => onSave.mock.calls.at(-1)[0];
const aufDemHandy = () => {
  window.innerWidth = 390;
  window.dispatchEvent(new Event('resize'));
};

beforeEach(() => {
  onSave = jest.fn(async () => true);
  vorhin = undefined;
  ungespeichert = undefined;
  updateMenu.mockResolvedValue();
  calculateEventDrinks.mockResolvedValue({ eventId: 'fest' });
  getEvent.mockResolvedValue(null);
  saveCustomDrink.mockResolvedValue('drink-mojito');
  subscribeToEvent.mockImplementation((ownerId, eventId, melde) => {
    melde({ ...FEST, id: eventId });
    return () => {};
  });
  buildMenuGridImage.mockResolvedValue('data:image/jpeg;base64,raster');
  compressAlsJpeg.mockResolvedValue('data:image/jpeg;base64,klein');
  uploadMenuGridImage.mockImplementation(async (bild, name) => `https://firebasestorage.googleapis.com/v0/b/test/o/recipes%2Fmenu-grid-${name}.jpg?alt=media`);
});

afterEach(() => {
  schliesseHinweis();
  localStorage.clear();
  window.innerWidth = 1024;
});

describe('Rezepte und Abschnitte', () => {
  test('ein hinzugefügtes Rezept steht erst nach dem Speichern am Menü der App', async () => {
    const menu = menue();
    const { unmount } = await zeige(menu);
    waehle(1, 'Nudelsalat');
    expect(zeilen(1)).toEqual(['Vanilleeis', 'Nudelsalat']);
    unmount(); // Abbrechen
    expect(menu).toEqual(menue());
  });

  test('ein Rezept steht in einem Abschnitt: Wählt es ein anderer, zieht es um', async () => {
    await zeige(menue());
    waehle(1, 'Kürbissuppe');
    expect([zeilen(0), zeilen(1)]).toEqual([[], ['Vanilleeis', 'Kürbissuppe']]);
  });

  test('ein Suchwort bleibt bei seinem Abschnitt, wenn der davor verschwindet', async () => {
    await zeige(menue());
    schreibe(suche(1), 'Nudel');
    loesche('Vorspeise');
    expect(namen()).toEqual(['Dessert']);
    expect(suche(0)).toHaveValue('Nudel');
  });

  test('„Rückgängig“ bringt ein Rezept in seinen Abschnitt zurück, auch wenn der inzwischen woanders steht', async () => {
    await zeige(menue());
    loesche('Vanilleeis');
    ziehe(0, 1, 0);
    expect(namen()).toEqual(['Dessert', 'Vorspeise']);
    fireEvent.click(rueckgaengig()[0]);
    expect([zeilen(0), zeilen(1)]).toEqual([['Vanilleeis'], ['Kürbissuppe']]);
  });

  test('ein zurückgeholter Abschnitt bringt kein Rezept mit, das inzwischen woanders steht', async () => {
    await zeige(menue());
    loesche('Vorspeise');
    waehle(0, 'Kürbissuppe');
    fireEvent.click(rueckgaengig()[0]);
    expect(namen()).toEqual(['Vorspeise', 'Dessert']);
    expect([zeilen(0), zeilen(1)]).toEqual([[], ['Vanilleeis', 'Kürbissuppe']]);
  });

  test('jede Löschung lässt sich zurückholen, nicht nur die letzte', async () => {
    await zeige(menue());
    loesche('Kürbissuppe');
    loesche('Vanilleeis');
    expect(rueckgaengig()).toHaveLength(2);
    fireEvent.click(rueckgaengig()[0]);
    fireEvent.click(rueckgaengig()[0]);
    expect([zeilen(0), zeilen(1)]).toEqual([['Kürbissuppe'], ['Vanilleeis']]);
  });

  test('zwei gleich benannte Abschnitte älterer Menüs lassen sich umsortieren', async () => {
    await zeige(menue({ sections: [{ name: 'Gang', recipeIds: ['suppe'] }, { name: 'Gang', recipeIds: ['eis'] }] }));
    ziehe(0, 1, 0);
    expect([zeilen(0), zeilen(1)]).toEqual([['Vanilleeis'], ['Kürbissuppe']]);
  });

  test('zählt nur, was dasteht: Ein gelöschtes Rezept bleibt im Menü gespeichert, aber ungezählt', async () => {
    await zeige(menue({ sections: [{ name: 'Dessert', recipeIds: ['eis', 'geloescht'] }] }));
    expect(abschnitt(0).getByText('1 Rezept')).toBeInTheDocument();
    await speichere();
    expect(gespeichert().sections).toEqual([{ name: 'Dessert', recipeIds: ['eis', 'geloescht'] }]);
  });

  test('auf dem Handy öffnet „+“ das Feld an seiner Stelle, ein anderes „+“ versetzt es dorthin', async () => {
    await zeige(menue());
    aufDemHandy();
    const plus = await screen.findAllByRole('button', { name: 'Abschnitt hinzufügen' });
    expect(plus).toHaveLength(3);
    const steht = () => {
      const feld = screen.getByPlaceholderText('z.B. Fingerfood, Amuse-Bouche');
      return abschnitte().filter((block) => block.compareDocumentPosition(feld) & Node.DOCUMENT_POSITION_FOLLOWING).length;
    };
    fireEvent.click(plus[1]);
    expect(steht()).toBe(1);
    fireEvent.click(plus[2]);
    expect(steht()).toBe(2);
    fireEvent.click(plus[1]);
    fireEvent.click(screen.getByRole('button', { name: 'Hauptspeise' }));
    expect(namen()).toEqual(['Vorspeise', 'Hauptspeise', 'Dessert']);
  });
});

describe('Bedienung ohne Maus', () => {
  test('Treffer der Rezeptsuche und der Gästesuche sind Knöpfe', async () => {
    await zeige(menue());
    schreibe(suche(0), 'Nudel');
    fireEvent.click(screen.getByRole('button', { name: 'Nudelsalat' }));
    expect(zeilen(0)).toEqual(['Kürbissuppe', 'Nudelsalat']);
    schreibe(screen.getByPlaceholderText('Suche Gäste und füge sie hinzu'), 'Anna');
    fireEvent.click(screen.getByRole('button', { name: 'Anna Adler' }));
    expect(screen.getByRole('button', { name: 'Anna Adler entfernen' })).toBeInTheDocument();
  });

  test('Events zum Verknüpfen sind Knöpfe', async () => {
    await zeige(menue());
    fireEvent.click(screen.getByRole('button', { name: 'Bestehende Kalkulation verknüpfen' }));
    fireEvent.click(screen.getByRole('button', { name: /^Sommerfest/ }));
    await waitFor(() => expect(updateMenu).toHaveBeenCalledWith('menue', { eventId: 'fest', eventOwnerId: 'ich' }));
  });

  test('der Löschknopf eines Abschnitts nennt ihn beim Namen', async () => {
    await zeige(menue());
    fireEvent.click(screen.getByRole('button', { name: 'Vorspeise entfernen' }));
    expect(namen()).toEqual(['Dessert']);
  });
});

describe('Gäste eines Menüs mit verknüpftem Event', () => {
  const gaesteImEvent = () => calculateEventDrinks.mock.calls.map(([event]) => event.selectedGuestIds);

  test('„Rückgängig“ gibt auch dem Event den Gast zurück', async () => {
    await zeige(verknuepft());
    loesche('Anna Adler');
    await waitFor(() => expect(gaesteImEvent()).toEqual([[]]));
    fireEvent.click(rueckgaengig()[0]);
    await waitFor(() => expect(gaesteImEvent()).toEqual([[], ['anna']]));
  });

  test('„Rückgängig“ bringt auch zurück, dass der Gast fährt', async () => {
    let melde;
    subscribeToEvent.mockImplementation((ownerId, eventId, meldeStand) => {
      melde = meldeStand;
      melde({ ...FEST, driverGuestIds: ['anna'] });
      return () => {};
    });
    await zeige(verknuepft());
    loesche('Anna Adler');
    await waitFor(() => expect(calculateEventDrinks).toHaveBeenCalledTimes(1));
    act(() => melde({ ...FEST, selectedGuestIds: [], driverGuestIds: [] })); // So steht das Event nach dem Entfernen da
    fireEvent.click(rueckgaengig()[0]);
    await waitFor(() => expect(calculateEventDrinks).toHaveBeenCalledTimes(2));
    expect(calculateEventDrinks.mock.calls.map(([event]) => event.driverGuestIds)).toEqual([[], ['anna']]);
  });

  test('eine Änderung steht sofort im Event und am Menü, sonst gingen die Listen nach „Abbrechen“ auseinander', async () => {
    await zeige(verknuepft());
    schreibe(screen.getByPlaceholderText('Suche Gäste und füge sie hinzu'), 'Ben');
    fireEvent.click(screen.getByText('Ben Beispiel'));
    await waitFor(() => expect(gaesteImEvent()).toEqual([['anna', 'ben']]));
    expect(updateMenu).toHaveBeenCalledWith('menue', { descriptionGuestIds: ['anna', 'ben'] });
  });

  test('mit den Gästen ändert sich auch die Personenzahl des Events, nach der es die Mengen rechnet', async () => {
    subscribeToEvent.mockImplementation((ownerId, eventId, melde) => {
      melde({ ...FEST, durationHours: 4, guests: { adults: 1, children: 0 } });
      return () => {};
    });
    await zeige(verknuepft());
    schreibe(screen.getByPlaceholderText('Suche Gäste und füge sie hinzu'), 'Ben');
    fireEvent.click(screen.getByText('Ben Beispiel'));
    await waitFor(() => expect(calculateEventDrinks).toHaveBeenCalledTimes(1));
    expect(calculateEventDrinks).toHaveBeenCalledWith(expect.objectContaining({ durationHours: 4, guests: { adults: 1, children: 1 } }), 'fest', 'ich');
  });

  test('zwei Änderungen kurz nacheinander kommen im Event in ihrer Reihenfolge an', async () => {
    let fertig;
    calculateEventDrinks.mockImplementationOnce(() => new Promise((resolve) => { fertig = resolve; }));
    await zeige(verknuepft());
    loesche('Anna Adler');
    await waitFor(() => expect(gaesteImEvent()).toEqual([[]]));
    schreibe(screen.getByPlaceholderText('Suche Gäste und füge sie hinzu'), 'Ben');
    fireEvent.click(screen.getByText('Ben Beispiel'));
    await act(async () => {});
    expect(gaesteImEvent()).toEqual([[]]);
    await act(async () => fertig({ eventId: 'fest' }));
    expect(gaesteImEvent()).toEqual([[], ['ben']]);
  });
});

describe('Getränke eines Menüs mit verknüpftem Event', () => {
  const drinks = (felder) => verknuepft({ sections: [...menue().sections, { name: 'Drinks', recipeIds: [], drinkIds: ['cola'], ...felder }] });

  test('ein Getränk aus Menü und Event kommt mit „Rückgängig“ in beide zurück', async () => {
    await zeige(drinks());
    loesche('Cola');
    fireEvent.click(rueckgaengig()[0]);
    await speichere();
    expect(gespeichert().sections[2]).toEqual({ name: 'Drinks', recipeIds: [], drinkIds: ['cola'] });
    expect(calculateEventDrinks).not.toHaveBeenCalled(); // Am Event hat sich nichts geändert
  });

  test('ein Getränk, das beim Speichern aus einem Rezept entsteht, bringt seine Kategorie ins Event mit', async () => {
    await zeige(drinks({ recipeIds: ['mojito'] }));
    await speichere();
    expect(calculateEventDrinks).toHaveBeenCalledWith(
      expect.objectContaining({ customDrinkIds: ['cola', 'drink-mojito'], categories: ['softdrinks', 'longdrinks'] }), 'fest', 'ich'
    );
  });

  test('scheitert der Abgleich beim Speichern, erfährt man es, und das Menü ist trotzdem gespeichert', async () => {
    erwarteMeldung('Event');
    calculateEventDrinks.mockRejectedValue(new Error('offline'));
    await zeige(drinks());
    loesche('Cola');
    await speichere();
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(aktuellerHinweis()?.text).toMatch(/Kalkulation/);
  });

  test('eine abgebrochene neue Kalkulation lässt das Menü, wie es war', async () => {
    await zeige(menue());
    fireEvent.click(screen.getByRole('button', { name: 'Neue Kalkulation erstellen' }));
    fireEvent.click((await screen.findAllByRole('button', { name: 'Abbrechen' }))[0]);
    expect(namen()).toEqual(['Vorspeise', 'Dessert']);
  });

  test('scheitert das Vorbereiten einer neuen Kalkulation, erfährt man es', async () => {
    erwarteMeldung(/./);
    saveCustomDrink.mockRejectedValue(new Error('offline'));
    await zeige(menue({ sections: [{ name: 'Drinks', recipeIds: ['mojito'] }] }));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Neue Kalkulation erstellen' })));
    expect(aktuellerHinweis()).toBeTruthy();
  });
});

describe('Was verloren ginge, wenn sich das Formular jetzt schließt', () => {
  const nimmGastAuf = (name) => {
    schreibe(screen.getByPlaceholderText('Suche Gäste und füge sie hinzu'), name);
    fireEvent.click(screen.getByText(name));
  };

  test.each([
    ['ein neues Menü', null],
    ['ein gespeichertes', menue({ description: 'Draußen', descriptionGuestIds: ['ben'], image: 'https://bilder.example/menue.jpg' })],
    ['eines mit Event, das den Abschnitt für dessen Getränke erst hier bekommt', verknuepft()],
    ['eines mit einem fremden Event', verknuepft({ eventOwnerId: 'leo' })],
    ['ein sehr altes ohne Abschnitte', { id: 'alt', name: 'Früher', recipeIds: ['suppe'] }],
  ])('nichts, solange es nur offen ist: %s', async (_was, menu) => {
    await zeige(menu);
    expect(ungespeichert).toBeNull();
  });

  test('jede Änderung, bis sie zurückgenommen ist', async () => {
    await zeige(menue());
    schreibe(screen.getByLabelText('Menü-Name *'), 'Gartenfest');
    expect(ungespeichert.werte.name).toBe('Gartenfest');
    schreibe(screen.getByLabelText('Menü-Name *'), 'Sonntagsessen');
    expect(ungespeichert).toBeNull();
    loesche('Kürbissuppe');
    expect(ungespeichert).not.toBeNull();
    fireEvent.click(rueckgaengig()[0]);
    expect(ungespeichert).toBeNull();
  });

  const verknuepfe = async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Bestehende Kalkulation verknüpfen' }));
    await act(async () => fireEvent.click(await screen.findByRole('button', { name: /Sommerfest/ })));
  };

  test('Gäste und Verknüpfung nur, wenn es das Menü noch nicht gibt: Sonst sind sie schon gespeichert', async () => {
    const { unmount } = await zeige(verknuepft());
    nimmGastAuf('Ben Beispiel');
    await waitFor(() => expect(updateMenu).toHaveBeenCalledWith('menue', { descriptionGuestIds: ['anna', 'ben'] }));
    expect(ungespeichert).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Kalkulation entfernen' }));
    expect(updateMenu).toHaveBeenCalledWith('menue', { eventId: null, eventOwnerId: null });
    expect(ungespeichert).toBeNull();

    // Lag inzwischen etwas vor dem Formular, kennt es sein Menü nur vom ersten Öffnen
    schreibe(screen.getByLabelText('Menü-Name *'), 'Gartenfest');
    unmount();
    vorhin = ungespeichert;
    const wieder = await zeige(verknuepft());
    schreibe(screen.getByLabelText('Menü-Name *'), 'Sonntagsessen');
    expect(ungespeichert).toBeNull();
    wieder.unmount();
    vorhin = undefined;

    const ohneEvent = await zeige(menue());
    await verknuepfe();
    expect(updateMenu).toHaveBeenCalledWith('menue', { eventId: 'fest', eventOwnerId: 'ich' });
    expect(namen()).toEqual(['Vorspeise', 'Dessert', 'Drinks']);
    expect(ungespeichert).toBeNull();
    ohneEvent.unmount();

    await zeige(null);
    await verknuepfe();
    expect(ungespeichert.werte.verknuepft).toMatchObject({ id: 'fest', ownerId: 'ich' });
  });

  test('nichts mehr, sobald es gespeichert wird, außer das scheitert', async () => {
    let fertig;
    onSave.mockImplementation(() => new Promise((resolve) => { fertig = resolve; }));
    await zeige(menue());
    schreibe(screen.getByLabelText('Menü-Name *'), 'Gartenfest');
    await speichere();
    expect(onSave).toHaveBeenCalled();
    expect(ungespeichert).toBeNull();
    await act(async () => fertig(false));
    expect(ungespeichert.werte.name).toBe('Gartenfest');
  });

  test('ein Getränk des Events, das erst mit dem Speichern dort verschwindet', async () => {
    await zeige(verknuepft());
    loesche('Cola');
    expect(ungespeichert.werte.verknuepft.entfernt).toEqual(['cola']);
  });

  test('damit beginnt es wieder, auch nach einem Neustart', async () => {
    const { unmount } = await zeige(menue());
    schreibe(screen.getByLabelText('Menü-Name *'), 'Gartenfest');
    waehle(1, 'Nudelsalat');
    unmount();
    vorhin = JSON.parse(JSON.stringify(ungespeichert));

    await zeige(menue());
    expect(screen.getByLabelText('Menü-Name *')).toHaveValue('Gartenfest');
    expect([namen(), zeilen(0), zeilen(1)]).toEqual([['Vorspeise', 'Dessert'], ['Kürbissuppe'], ['Vanilleeis', 'Nudelsalat']]);
    await speichere();
    expect(gespeichert()).toMatchObject({ id: 'menue', name: 'Gartenfest', recipeIds: ['suppe', 'eis', 'nudeln'] });
  });
});

describe('Speichern', () => {
  const ALT = 'https://firebasestorage.googleapis.com/v0/b/test/o/recipes%2Fmenu-grid-alt.jpg?alt=media';
  const mitBild = () => menue({ gridImage: ALT, gridImageDark: ALT.replace('alt.jpg', 'dark-alt.jpg') });

  test('ohne Namen sagt die App, was fehlt, nicht der Browser', async () => {
    await zeige(null);
    await speichere();
    expect(screen.getByText('Bitte gib einen Menü-Namen ein.')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  test('scheitert das Hochladen des Rasterbilds, behält das Menü sein bisheriges', async () => {
    erwarteMeldung(/./);
    uploadMenuGridImage.mockRejectedValue(new Error('offline'));
    await zeige(mitBild());
    await speichere();
    expect(gespeichert()).toMatchObject({ gridImage: mitBild().gridImage, gridImageDark: mitBild().gridImageDark });
  });

  test('ein neues Rasterbild bekommt einen neuen Namen, das bisherige löscht nachts der Server', async () => {
    await zeige(mitBild());
    await speichere();
    expect(uploadMenuGridImage.mock.calls.map(([, name]) => name)).toEqual([expect.stringMatching(/^menue-\w+-\d+$/), expect.stringMatching(/^dark-menue-\w+-\d+$/)]);
    expect(gespeichert().gridImage).toContain(uploadMenuGridImage.mock.calls[0][1]);
  });

  test('baut das Rasterbild nur neu, wenn sich seine Fotos geändert haben', async () => {
    const { unmount } = await zeige(menue());
    await speichere();
    expect(uploadMenuGridImage).toHaveBeenCalledTimes(2);
    const { gridImage, gridImageDark } = gespeichert();
    unmount();

    await zeige(menue({ gridImage, gridImageDark }));
    schreibe(screen.getByLabelText('Menü-Name *'), 'Sonntagsbraten');
    await speichere();
    expect(uploadMenuGridImage).toHaveBeenCalledTimes(2);
    expect(gespeichert()).toMatchObject({ name: 'Sonntagsbraten', gridImage, gridImageDark });
  });

  test('ein Foto als PNG steht als JPEG im Menü, sonst wäre das Menü zu groß zum Speichern (Tech-Check P82)', async () => {
    const { container } = await zeige(menue());
    const datei = new File(['x'], 'teller.png', { type: 'image/png' });
    fireEvent.change(container.querySelector('#menuImageFile'), { target: { files: [datei] } });
    expect(await screen.findByAltText('Menüfoto')).toHaveAttribute('src', 'data:image/jpeg;base64,klein');
    expect(compressAlsJpeg).toHaveBeenCalledWith('data:image/png;base64,foto', 800, 600, 0.7);

    await speichere();
    expect(gespeichert()).toMatchObject({ image: 'data:image/jpeg;base64,klein' });
  });

  test('ein entferntes Menüfoto kommt mit „Rückgängig“ zurück', async () => {
    await zeige(menue({ image: 'data:image/jpeg;base64,menue' }));
    fireEvent.click(screen.getByRole('button', { name: /Entfernen$/ }));
    expect(screen.queryByAltText('Menüfoto')).not.toBeInTheDocument();
    fireEvent.click(rueckgaengig()[0]);
    expect(screen.getByAltText('Menüfoto')).toHaveAttribute('src', 'data:image/jpeg;base64,menue');
  });
});
