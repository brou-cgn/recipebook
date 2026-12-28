import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import {
  NutritionReferenceProvider,
  useNutritionReference,
  NUTRITION_REF_CACHE_KEY,
  loadCachedRows,
  saveCachedRows,
  clearNutritionReferenceCache,
} from './NutritionReferenceContext';

const mockGetDocs = jest.fn();
const mockGetDoc = jest.fn();
const mockCollection = jest.fn(() => 'nutritionReferences-collection');
const mockDoc = jest.fn(() => 'appConfig/nutritionReferences');
const mockOnSnapshot = jest.fn(() => () => {});

jest.mock('../firebase', () => ({
  db: {},
}));

jest.mock('firebase/firestore', () => ({
  collection: (...args) => mockCollection(...args),
  query: (ref) => ref,
  limit: (anzahl) => ({ limit: anzahl }),
  getDocs: (...args) => mockGetDocs(...args),
  doc: (...args) => mockDoc(...args),
  getDoc: (...args) => mockGetDoc(...args),
  onSnapshot: (...args) => mockOnSnapshot(...args),
}));

function NutritionReferenceConsumer() {
  const { rows, loading, error } = useNutritionReference();
  return (
    <div>
      <span data-testid="loading">{loading ? 'loading' : 'ready'}</span>
      <span data-testid="error">{error || ''}</span>
      <span data-testid="rows-count">{rows.length}</span>
      <span data-testid="first-id">{rows[0]?.ingredientID || ''}</span>
    </div>
  );
}

let reloadNutritionReferences;

function NutritionReferenceReloadConsumer() {
  const { reload } = useNutritionReference();
  reloadNutritionReferences = reload;
  return null;
}

describe('NutritionReferenceContext caching', () => {
  beforeEach(() => {
    clearNutritionReferenceCache();
    mockGetDocs.mockReset();
    mockGetDoc.mockReset();
    mockCollection.mockClear();
    mockDoc.mockClear();
    mockOnSnapshot.mockReset();
    mockOnSnapshot.mockReturnValue(() => {});
  });

  test('saves, loads and clears nutrition reference cache helpers', () => {
    saveCachedRows([{ ingredientID: 'tomate' }], 1234);

    const loaded = loadCachedRows();
    expect(loaded).toEqual(expect.objectContaining({
      rows: [{ ingredientID: 'tomate' }],
      lastUpdatedAt: 1234,
    }));
    expect(typeof loaded.cachedAt).toBe('number');

    clearNutritionReferenceCache();
    expect(localStorage.getItem(NUTRITION_REF_CACHE_KEY)).toBeNull();
    expect(loadCachedRows()).toBeNull();
  });

  test('uses valid cache on mount and skips nutritionReferences fetch', async () => {
    saveCachedRows([{ ingredientID: 'cached-tomate', source: 'manual' }], 5000);
    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({ lastUpdatedAt: { toMillis: () => 5000 } }),
    });
    mockGetDocs.mockResolvedValue({ docs: [] });

    render(
      <NutritionReferenceProvider>
        <NutritionReferenceConsumer />
      </NutritionReferenceProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('ready');
    });

    expect(screen.getByTestId('rows-count')).toHaveTextContent('1');
    expect(screen.getByTestId('first-id')).toHaveTextContent('cached-tomate');
    expect(mockGetDocs).not.toHaveBeenCalled();
  });

  test('reloads from firestore when cache is older than appConfig timestamp', async () => {
    saveCachedRows([{ ingredientID: 'cached-tomate', source: 'manual' }], 1000);
    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({ lastUpdatedAt: { toMillis: () => 2000 } }),
    });
    mockGetDocs.mockResolvedValue({
      docs: [
        {
          id: 'tomate',
          data: () => ({
            ingredientID: 'fresh-tomate',
            source: 'openfoodfacts',
            displayName: 'Tomate',
          }),
        },
      ],
    });

    render(
      <NutritionReferenceProvider>
        <NutritionReferenceConsumer />
      </NutritionReferenceProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('ready');
    });

    expect(mockGetDocs).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('first-id')).toHaveTextContent('fresh-tomate');
    const stored = JSON.parse(localStorage.getItem(NUTRITION_REF_CACHE_KEY));
    expect(stored.lastUpdatedAt).toBe(2000);
    expect(stored.rows[0].ingredientID).toBe('fresh-tomate');
  });

  test('refetches rows when the appConfig marker doc changes after mount (live cross-session sync)', async () => {
    saveCachedRows([{ ingredientID: 'tomate', status: 'Prüfung ausstehend' }], 1000);
    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({ lastUpdatedAt: { toMillis: () => 1000 } }),
    });
    mockGetDocs.mockResolvedValue({ docs: [] });

    let snapshotCallback;
    mockOnSnapshot.mockImplementation((_ref, onNext) => {
      snapshotCallback = onNext;
      return () => {};
    });

    render(
      <NutritionReferenceProvider>
        <NutritionReferenceConsumer />
      </NutritionReferenceProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('ready');
    });
    expect(mockGetDocs).not.toHaveBeenCalled();
    expect(screen.getByTestId('first-id')).toHaveTextContent('tomate');

    // First snapshot mirrors the state already handled by the mount-time load — must not refetch.
    await act(async () => {
      snapshotCallback({ exists: () => true, data: () => ({ lastUpdatedAt: { toMillis: () => 1000 } }) });
    });
    expect(mockGetDocs).not.toHaveBeenCalled();

    // A later snapshot (e.g. another session approved an ingredient) must trigger a refetch.
    mockGetDocs.mockResolvedValue({
      docs: [
        {
          id: 'tomate',
          data: () => ({ ingredientID: 'tomate', status: 'Freigegeben', source: 'openfoodfacts' }),
        },
      ],
    });
    await act(async () => {
      snapshotCallback({ exists: () => true, data: () => ({ lastUpdatedAt: { toMillis: () => 2000 } }) });
    });

    await waitFor(() => {
      expect(mockGetDocs).toHaveBeenCalledTimes(1);
    });
    const stored = JSON.parse(localStorage.getItem(NUTRITION_REF_CACHE_KEY));
    expect(stored.lastUpdatedAt).toBe(2000);
  });

  test('reload throws when requested so callers can show error feedback', async () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    saveCachedRows([{ ingredientID: 'cached-tomate', source: 'manual' }], 5000);
    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({ lastUpdatedAt: { toMillis: () => 5000 } }),
    });

    render(
      <NutritionReferenceProvider>
        <NutritionReferenceConsumer />
        <NutritionReferenceReloadConsumer />
      </NutritionReferenceProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('ready');
    });

    mockGetDocs.mockRejectedValueOnce(new Error('Firestore down'));

    await act(async () => {
      await expect(reloadNutritionReferences({ throwOnError: true })).rejects.toThrow('Firestore down');
    });

    consoleErrorSpy.mockRestore();
  });

  test('treats an empty cached list as no cache and fetches again', async () => {
    localStorage.setItem(NUTRITION_REF_CACHE_KEY, JSON.stringify({ rows: [], cachedAt: Date.now(), lastUpdatedAt: 5000 }));
    expect(loadCachedRows()).toBeNull();

    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({ lastUpdatedAt: { toMillis: () => 5000 } }),
    });
    mockGetDocs.mockResolvedValue({ docs: [{ id: 'tomate', data: () => ({ ingredientID: 'tomate' }) }], metadata: { fromCache: false } });

    render(
      <NutritionReferenceProvider>
        <NutritionReferenceConsumer />
      </NutritionReferenceProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('rows-count')).toHaveTextContent('1');
    });
    expect(mockGetDocs).toHaveBeenCalledTimes(1);
  });

  test('uses rows from the local Firestore cache but does not remember them as current', async () => {
    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({ lastUpdatedAt: { toMillis: () => 5000 } }),
    });
    mockGetDocs.mockResolvedValue({ docs: [{ id: 'tomate', data: () => ({ ingredientID: 'tomate' }) }], metadata: { fromCache: true } });

    render(
      <NutritionReferenceProvider>
        <NutritionReferenceConsumer />
      </NutritionReferenceProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('rows-count')).toHaveTextContent('1');
    });
    expect(localStorage.getItem(NUTRITION_REF_CACHE_KEY)).toBeNull();
  });

  test('liest die alte Quelle „auto-created“ als „noch keine Quelle“ (Tech-Check A17)', async () => {
    mockGetDoc.mockResolvedValue({ exists: () => false });
    mockGetDocs.mockResolvedValue({
      docs: [
        { id: 'baerlauch', data: () => ({ ingredientID: 'baerlauch', source: 'auto-created' }) },
        { id: 'tomate', data: () => ({ ingredientID: 'tomate', source: 'manual' }) },
      ],
    });

    render(
      <NutritionReferenceProvider>
        <NutritionReferenceConsumer />
      </NutritionReferenceProvider>
    );

    await waitFor(() => expect(screen.getByTestId('rows-count')).toHaveTextContent('2'));
    expect(loadCachedRows().rows.map((row) => row.source)).toEqual(['', 'manual']);
  });

  test('does not cache an empty list', () => {
    saveCachedRows([{ ingredientID: 'tomate' }], 1000);
    saveCachedRows([], 2000);
    expect(localStorage.getItem(NUTRITION_REF_CACHE_KEY)).toBeNull();
  });

  test('reports an empty offline result as load error instead of an empty table', async () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    mockGetDoc.mockResolvedValue({ exists: () => false, data: () => ({}) });
    mockGetDocs.mockResolvedValue({ docs: [], metadata: { fromCache: true } });

    render(
      <NutritionReferenceProvider>
        <NutritionReferenceConsumer />
      </NutritionReferenceProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('ready');
    });
    expect(screen.getByTestId('rows-count')).toHaveTextContent('0');
    expect(screen.getByTestId('error')).toHaveTextContent('offline');
    expect(localStorage.getItem(NUTRITION_REF_CACHE_KEY)).toBeNull();
    consoleErrorSpy.mockRestore();
  });
});
