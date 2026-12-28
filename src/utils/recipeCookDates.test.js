import { deleteCookDate, getCookDatesForRecipes, getRecentlyCookedRecipeIds, setCookDate } from './recipeCookDates';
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

describe('getCookDatesForRecipes (Tech-Check P32)', () => {
  const kochdatum = (id, recipeId, tag) => ({ id, data: () => ({ userId: 'user-2', recipeId, date: { toDate: () => new Date(tag) }, createdAt: tag }) });

  test('fragt 30 Rezepte auf einmal statt jedes einzeln und sortiert über alle Abfragen, neueste zuerst', async () => {
    const ids = Array.from({ length: 65 }, (_, i) => `r${i}`);
    getDocs
      .mockResolvedValueOnce({ docs: [kochdatum('k1', 'r1', '2026-03-01')] })
      .mockResolvedValueOnce({ docs: [kochdatum('k2', 'r31', '2026-05-01')] })
      .mockResolvedValueOnce({ docs: [] });

    const kochdaten = await getCookDatesForRecipes([...ids, 'r1', undefined]);

    expect(getDocs).toHaveBeenCalledTimes(3);
    expect(where.mock.calls.map(([feld, vergleich, werte]) => [feld, vergleich, werte.length])).toEqual([
      ['recipeId', 'in', 30], ['recipeId', 'in', 30], ['recipeId', 'in', 5],
    ]);
    expect(limit).toHaveBeenCalledTimes(3);
    expect(kochdaten.map(({ id, recipeId }) => `${id} ${recipeId}`)).toEqual(['k2 r31', 'k1 r1']);
    expect(kochdaten[0]).toMatchObject({ userId: 'user-2', date: new Date('2026-05-01'), createdAt: new Date('2026-05-01') });
  });

  test('fragt ohne Rezepte nichts und liefert bei einem Fehler nichts', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(getCookDatesForRecipes([])).resolves.toEqual([]);
    expect(getDocs).not.toHaveBeenCalled();

    getDocs.mockRejectedValue(new Error('unavailable'));
    await expect(getCookDatesForRecipes(['r1'])).resolves.toEqual([]);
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
