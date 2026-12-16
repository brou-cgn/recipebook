import { deleteCookDate, getRecentlyCookedRecipeIds, setCookDate } from './recipeCookDates';
import { addDoc, deleteDoc, getDocs, limit, orderBy, where } from 'firebase/firestore';
import { KOCHDATEN_GEAENDERT } from './kochdatenEreignis';

jest.mock('../firebase', () => ({ db: {} }));
jest.mock('firebase/firestore', () => ({
  collection: jest.fn(),
  query: jest.fn(),
  where: jest.fn(),
  orderBy: jest.fn(),
  limit: jest.fn(),
  getDocs: jest.fn(),
  addDoc: jest.fn(),
  onSnapshot: jest.fn(),
  Timestamp: { fromDate: jest.fn(), now: jest.fn() },
  doc: jest.fn(),
  deleteDoc: jest.fn(),
}));

const snapshotOf = (recipeIds) => ({
  docs: recipeIds.map((recipeId) => ({ data: () => ({ recipeId }) })),
});

describe('getRecentlyCookedRecipeIds', () => {
  test('reads a limited, newest-first slice of the user’s cook dates and returns each recipe once', async () => {
    getDocs.mockResolvedValue(snapshotOf(['rotkohl', 'kloesse', 'rotkohl', undefined, 'rouladen']));

    await expect(getRecentlyCookedRecipeIds('user-1')).resolves.toEqual(['rotkohl', 'kloesse', 'rouladen']);
    expect(where).toHaveBeenCalledWith('userId', '==', 'user-1');
    expect(orderBy).toHaveBeenCalledWith('date', 'desc');
    expect(limit).toHaveBeenCalledWith(20);
  });

  test('reads nothing without a user', async () => {
    await expect(getRecentlyCookedRecipeIds(null)).resolves.toEqual([]);
    expect(getDocs).not.toHaveBeenCalled();
  });

  test('returns an empty list when the query fails (e.g. while the index is still building)', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    getDocs.mockRejectedValue(new Error('failed-precondition'));

    await expect(getRecentlyCookedRecipeIds('user-1')).resolves.toEqual([]);
    consoleError.mockRestore();
  });
});

describe('Meldung nach einer Änderung (Tech-Check P32)', () => {
  let gemeldet;
  const zaehlen = () => { gemeldet += 1; };
  beforeEach(() => {
    gemeldet = 0;
    window.addEventListener(KOCHDATEN_GEAENDERT, zaehlen);
  });
  afterEach(() => window.removeEventListener(KOCHDATEN_GEAENDERT, zaehlen));

  test('meldet ein neues und ein gelöschtes Kochdatum, damit die App die eigenen Kochdaten neu lädt', async () => {
    addDoc.mockResolvedValue({ id: 'cd1' });
    deleteDoc.mockResolvedValue(undefined);
    await expect(setCookDate('user-1', 'rotkohl', new Date('2026-12-01'))).resolves.toBe(true);
    expect(gemeldet).toBe(1);
    await expect(deleteCookDate('cd1')).resolves.toBe(true);
    expect(gemeldet).toBe(2);
  });

  test('meldet nichts, wenn das Schreiben scheitert', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    addDoc.mockRejectedValue(new Error('offline'));
    deleteDoc.mockRejectedValue(new Error('offline'));
    await expect(setCookDate('user-1', 'rotkohl', new Date('2026-12-01'))).resolves.toBe(false);
    await expect(deleteCookDate('cd1')).resolves.toBe(false);
    expect(gemeldet).toBe(0);
    consoleError.mockRestore();
  });
});
