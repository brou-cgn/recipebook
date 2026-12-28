import { addDoc, deleteField, updateDoc } from 'firebase/firestore';
import { addMenu, isValidGridImage, getMenuByShareId, getSharedMenuWeine, subscribeToMenus, getMenusByEventId, saveMenuAblauf, saveMenuAblaufHaken, saveMenuGangZeiten, MAX_MENUES } from './menuFirestore';

// Mock Firebase modules
let mockAuth = { currentUser: { uid: 'user-1' } };
let mockFunctions = {};
jest.mock('../firebase', () => ({
  db: {},
  get auth() {
    return mockAuth;
  },
  get functions() {
    return mockFunctions;
  }
}));

const mockGetDocs = jest.fn();
const mockHttpsCallable = jest.fn();
const mockOnSnapshot = jest.fn();

// query/where/limit als lesbare Objekte, damit die Tests die Bedingungen prüfen können
// (einfache Funktionen statt jest.fn: resetMocks setzt deren Implementierung zurück)
jest.mock('firebase/firestore', () => ({
  collection: (_db, name) => ({ collection: name }),
  doc: jest.fn(),
  getDocs: (...args) => mockGetDocs(...args),
  addDoc: jest.fn(),
  updateDoc: jest.fn(),
  deleteDoc: jest.fn(),
  onSnapshot: (...args) => mockOnSnapshot(...args),
  serverTimestamp: jest.fn(),
  query: (ref, ...bedingungen) => ({ ...ref, bedingungen }),
  where: (feld, op, wert) => ['where', feld, op, wert],
  limit: (anzahl) => ['limit', anzahl],
  deleteField: jest.fn(),
  FieldPath: function FieldPath(...teile) { this.teile = teile; }
}));

jest.mock('firebase/functions', () => ({
  httpsCallable: (...args) => mockHttpsCallable(...args)
}));

describe('menuFirestore - isValidGridImage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuth.currentUser = { uid: 'user-1' };
  });

  it('returns true for null', () => {
    expect(isValidGridImage(null)).toBe(true);
  });

  it('returns true for undefined', () => {
    expect(isValidGridImage(undefined)).toBe(true);
  });

  it('returns true for empty string', () => {
    expect(isValidGridImage('')).toBe(true);
  });

  it('returns true for a Firebase Storage URL', () => {
    const url = 'https://firebasestorage.googleapis.com/v0/b/project.appspot.com/o/recipes%2Fmenu-grid-123.jpg?alt=media';
    expect(isValidGridImage(url)).toBe(true);
  });

  it('returns false for a Base64 jpeg data-URL', () => {
    erwarteMeldung('gridImage is a Base64 string');
    const base64 = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAASABIAAD';
    expect(isValidGridImage(base64)).toBe(false);
  });

  it('returns false for a Base64 png data-URL', () => {
    erwarteMeldung('gridImage is a Base64 string');
    const base64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA';
    expect(isValidGridImage(base64)).toBe(false);
  });

  it('returns false for an unknown URL format', () => {
    erwarteMeldung('gridImage has an unexpected format');
    expect(isValidGridImage('https://example.com/image.jpg')).toBe(false);
  });
});

describe('menuFirestore - getMenuByShareId', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuth.currentUser = { uid: 'user-1' };
  });

  it('uses callable for anonymous users', async () => {
    mockAuth.currentUser = null;
    const callable = jest.fn().mockResolvedValue({
      data: { menu: { id: 'menu-callable', title: 'Shared Menu' } }
    });
    mockHttpsCallable.mockReturnValue(callable);

    const result = await getMenuByShareId('share-id-1');

    expect(mockHttpsCallable).toHaveBeenCalledWith(mockFunctions, 'getSharedMenuByShareId');
    expect(callable).toHaveBeenCalledWith({ shareId: 'share-id-1' });
    expect(result).toEqual({ id: 'menu-callable', title: 'Shared Menu' });
    expect(mockGetDocs).not.toHaveBeenCalled();
  });

  it('nutzt die Function auch für angemeldete Mitglieder: das Menü kann privat sein (Tech-Check S38)', async () => {
    const callable = jest.fn().mockResolvedValue({
      data: { menu: { id: 'menu-1', title: 'Privates Menü', privat: true, shareId: 'share-id-2' } }
    });
    mockHttpsCallable.mockReturnValue(callable);

    const result = await getMenuByShareId('share-id-2');

    expect(mockHttpsCallable).toHaveBeenCalledWith(mockFunctions, 'getSharedMenuByShareId');
    expect(callable).toHaveBeenCalledWith({ shareId: 'share-id-2' });
    expect(result).toEqual({ id: 'menu-1', title: 'Privates Menü', privat: true, shareId: 'share-id-2' });
    expect(mockGetDocs).not.toHaveBeenCalled();
  });

  it('returns null for callable not-found error', async () => {
    mockAuth.currentUser = null;
    const callable = jest.fn().mockRejectedValue({ code: 'functions/not-found' });
    mockHttpsCallable.mockReturnValue(callable);

    const result = await getMenuByShareId('missing-share-id');

    expect(result).toBeNull();
  });
});

describe('menuFirestore - getSharedMenuWeine', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it.each([
    ['einen Gast ohne Anmeldung', null],
    ['ein angemeldetes Mitglied', { uid: 'user-1' }],
  ])('holt die Weine für %s über die Callable', async (_name, nutzer) => {
    mockAuth.currentUser = nutzer;
    const wein = { id: 'w1', name: 'Riesling', photoUrl: null, kategorie: 'wein', rebsorten: [], geschmacksprofil: [] };
    const callable = jest.fn().mockResolvedValue({ data: { event: [wein], menue: [] } });
    mockHttpsCallable.mockReturnValue(callable);

    await expect(getSharedMenuWeine('share-id-1')).resolves.toEqual({ event: [wein], menue: [] });
    expect(mockHttpsCallable).toHaveBeenCalledWith(mockFunctions, 'getSharedMenuWeine');
    expect(callable).toHaveBeenCalledWith({ shareId: 'share-id-1' });
    expect(mockGetDocs).not.toHaveBeenCalled();
  });

  it('gibt bei einem Fehler oder unerwarteter Antwort leere Listen zurück, die Seite zeigt dann die Weinstile', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    mockHttpsCallable.mockReturnValue(jest.fn().mockRejectedValue({ code: 'functions/unavailable' }));
    await expect(getSharedMenuWeine('share-id-1')).resolves.toEqual({ event: [], menue: [] });

    mockHttpsCallable.mockReturnValue(jest.fn().mockResolvedValue({ data: { event: 'kaputt' } }));
    await expect(getSharedMenuWeine('share-id-1')).resolves.toEqual({ event: [], menue: [] });
    consoleError.mockRestore();
  });

  it('ruft ohne shareId nichts auf', async () => {
    await expect(getSharedMenuWeine(undefined)).resolves.toEqual({ event: [], menue: [] });
    expect(mockHttpsCallable).not.toHaveBeenCalled();
  });
});

describe('menuFirestore - subscribeToMenus (Tech-Check S38)', () => {
  // Jede onSnapshot-Abfrage merkt sich ihre Rückrufe, die Tests liefern die Ergebnisse von Hand.
  let abos;
  const snapshot = (menus) => ({ forEach: (fn) => menus.forEach(({ id, ...daten }) => fn({ id, data: () => daten })) });
  const bedingungen = () => abos.map((abo) => abo.abfrage.bedingungen);

  beforeEach(() => {
    jest.clearAllMocks();
    abos = [];
    mockOnSnapshot.mockImplementation((abfrage, weiter, fehler) => {
      const abo = { abfrage, weiter, fehler, abgemeldet: false };
      abos.push(abo);
      return () => { abo.abgemeldet = true; };
    });
  });

  it('Mitglieder: nur öffentliche und eigene Menüs, beide begrenzt, nie die ganze Collection', () => {
    subscribeToMenus('user-1', false, jest.fn());

    expect(bedingungen()).toEqual([
      [['where', 'privat', '==', false], ['limit', MAX_MENUES]],
      [['where', 'authorId', '==', 'user-1'], ['limit', MAX_MENUES]],
    ]);
  });

  it('Admins: alle Menüs, aber begrenzt', () => {
    subscribeToMenus('admin-1', true, jest.fn());

    expect(bedingungen()).toEqual([[['limit', MAX_MENUES]]]);
  });

  it('meldet erst, wenn beide Abfragen geantwortet haben, und führt sie ohne Doppelte zusammen', () => {
    const callback = jest.fn();
    subscribeToMenus('user-1', false, callback);

    abos[0].weiter(snapshot([{ id: 'oeffentlich', privat: false }, { id: 'eigenes-offen', privat: false, authorId: 'user-1' }]));
    expect(callback).not.toHaveBeenCalled();

    abos[1].weiter(snapshot([{ id: 'eigenes-offen', privat: false, authorId: 'user-1' }, { id: 'eigenes-privat', privat: true, authorId: 'user-1' }]));
    expect(callback).toHaveBeenLastCalledWith([
      { id: 'oeffentlich', privat: false },
      { id: 'eigenes-offen', privat: false, authorId: 'user-1' },
      { id: 'eigenes-privat', privat: true, authorId: 'user-1' },
    ]);

    // Ein eigenes Menü wird privat: Es fällt aus der öffentlichen Abfrage, bleibt über die eigene.
    abos[0].weiter(snapshot([{ id: 'oeffentlich', privat: false }]));
    abos[1].weiter(snapshot([{ id: 'eigenes-offen', privat: true, authorId: 'user-1' }, { id: 'eigenes-privat', privat: true, authorId: 'user-1' }]));
    expect(callback.mock.calls.at(-1)[0].map((menu) => menu.id)).toEqual(['oeffentlich', 'eigenes-offen', 'eigenes-privat']);
    expect(callback.mock.calls.at(-1)[0][1].privat).toBe(true);
  });

  it('ein Fehler in einer Abfrage lässt die andere stehen', () => {
    const callback = jest.fn();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    subscribeToMenus('user-1', false, callback);

    abos[1].fehler(new Error('permission-denied'));
    abos[0].weiter(snapshot([{ id: 'oeffentlich', privat: false }]));

    expect(callback).toHaveBeenLastCalledWith([{ id: 'oeffentlich', privat: false }]);
    console.error.mockRestore();
  });

  it('Abmelden beendet alle Abfragen', () => {
    const abmelden = subscribeToMenus('user-1', false, jest.fn());
    abmelden();
    expect(abos.every((abo) => abo.abgemeldet)).toBe(true);
  });
});

describe('menuFirestore - getMenusByEventId', () => {
  beforeEach(() => jest.clearAllMocks());

  it('fragt Event und Eigentümer ab, begrenzt (die Rules erlauben das dem Event-Eigentümer)', async () => {
    mockGetDocs.mockResolvedValue({ docs: [{ id: 'm1', data: () => ({ eventId: 'e1', eventOwnerId: 'u1' }) }] });

    const menus = await getMenusByEventId('u1', 'e1');

    expect(menus).toEqual([{ id: 'm1', eventId: 'e1', eventOwnerId: 'u1' }]);
    expect(mockGetDocs.mock.calls[0][0].bedingungen).toEqual([
      ['where', 'eventId', '==', 'e1'],
      ['where', 'eventOwnerId', '==', 'u1'],
      ['limit', 50],
    ]);
  });
});

describe('menuFirestore - addMenu', () => {
  // Etwas anderes lehnen die Freigabe-Functions ab (SHARE_ID_REGEX in functions/handlers/sharing.js)
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  beforeEach(() => { addDoc.mockResolvedValue({ id: 'm-neu' }); });

  it('legt das Menü privat und gleich mit Freigabe-Link an, in einem Schreibvorgang', async () => {
    const menu = await addMenu({ name: 'Wildmenü' }, 'u1');
    expect(addDoc).toHaveBeenCalledTimes(1);
    expect(updateDoc).not.toHaveBeenCalled();
    const [, daten] = addDoc.mock.calls[0];
    expect(daten).toMatchObject({ name: 'Wildmenü', authorId: 'u1', privat: true });
    expect(daten.shareId).toMatch(UUID);
    expect(menu).toMatchObject({ id: 'm-neu', shareId: daten.shareId });
  });

  it('jedes Menü bekommt einen eigenen Link, auch wenn die Daten schon einen mitbringen', async () => {
    const alt = '11111111-1111-4111-8111-111111111111';
    await addMenu({ name: 'Kopie', shareId: alt }, 'u1');
    await addMenu({ name: 'Kopie', shareId: alt }, 'u1');
    const links = addDoc.mock.calls.map(([, daten]) => daten.shareId);
    expect(new Set([alt, ...links]).size).toBe(3);
  });
});

describe('menuFirestore - saveMenuGangZeiten', () => {
  it('schreibt nur die Uhrzeiten, updatedAt bleibt', async () => {
    const gangZeiten = [{ sektionName: 'Vorspeise', beginn: 1170 }];
    await saveMenuGangZeiten('m1', gangZeiten);
    expect(updateDoc.mock.calls[0][1]).toEqual({ gangZeiten });
  });

  it('entfernt das Feld ohne Uhrzeiten', async () => {
    deleteField.mockReturnValue('entfernt');
    await saveMenuGangZeiten('m1', null);
    expect(updateDoc.mock.calls[0][1]).toEqual({ gangZeiten: 'entfernt' });
  });
});

describe('menuFirestore - saveMenuAblauf', () => {
  it('schreibt nur den Ablauf, updatedAt bleibt', async () => {
    await saveMenuAblauf('m1', { version: 1 });
    expect(updateDoc.mock.calls[0][1]).toEqual({ ablauf: { version: 1 } });
  });

  it('kommt ein Gang später, geht seine Uhrzeit im selben Schreibvorgang mit', async () => {
    const gangZeiten = [{ sektionName: 'Vorspeise', beginn: 1175 }];
    await saveMenuAblauf('m1', { version: 7 }, gangZeiten);
    expect(updateDoc).toHaveBeenCalledTimes(1);
    expect(updateDoc.mock.calls[0][1]).toEqual({ ablauf: { version: 7 }, gangZeiten });
  });
});

describe('menuFirestore - saveMenuAblaufHaken', () => {
  const kennung = 'r1|a1|arbeit|Kartoffeln (2 kg) schälen, ½ davon grob.';

  it('schreibt nur diesen einen Haken, auch mit Punkten und Klammern in der Kennung', async () => {
    const haken = { am: 1798300000000, fuer: '2026-12-24' };
    await saveMenuAblaufHaken('m1', kennung, haken);
    const [, feld, wert, ...rest] = updateDoc.mock.calls[0];
    expect(feld.teile).toEqual(['ablaufHaken', kennung]);
    expect(wert).toEqual(haken);
    expect(rest).toEqual([]);
  });

  it('nimmt ihn wieder weg', async () => {
    deleteField.mockReturnValue('entfernt');
    await saveMenuAblaufHaken('m1', kennung, null);
    expect(updateDoc.mock.calls[0].slice(1)).toEqual([expect.objectContaining({ teile: ['ablaufHaken', kennung] }), 'entfernt']);
  });
});
