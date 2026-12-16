/**
 * Automatische Wiederaufnahme verwaister Import-Jobs, Schnappschuss der
 * Importquelle und späte Schreibvorgänge (RecipeImportQueueContext).
 */
import React from 'react';
import { render, act, waitFor } from '@testing-library/react';
import { RecipeImportQueueProvider, useRecipeImportQueue } from './RecipeImportQueueContext';
import { compressImage } from '../utils/imageUtils';
import { istOffenerImport } from '../utils/importJobSchreiber';

let mockEmitTempRecipes;
const mockUpdateRecipe = jest.fn();
const mockAktualisiereOffenenImport = jest.fn();
const mockRunWebImport = jest.fn();
const mockAddRecipe = jest.fn();

jest.mock('../utils/recipeFirestore', () => ({
  addRecipe: (...args) => mockAddRecipe(...args),
  updateRecipe: (...args) => mockUpdateRecipe(...args),
  aktualisiereOffenenImport: (...args) => mockAktualisiereOffenenImport(...args),
  deleteRecipe: jest.fn(),
  subscribeToTempRecipes: (userId, callback) => {
    mockEmitTempRecipes = callback;
    return () => {};
  },
}));
jest.mock('../utils/importRunners', () => ({
  runWebImport: (...args) => mockRunWebImport(...args),
  runUniversalImport: jest.fn(),
  runPhotoScanImport: jest.fn(),
}));
jest.mock('../utils/imageUtils', () => ({ compressImage: jest.fn() }));
jest.mock('../utils/failedWebImportsFirestore', () => ({ logFailedWebImport: jest.fn() }));
jest.mock('firebase/firestore', () => ({ deleteField: () => '__deleteField__' }));

const staleJob = (overrides = {}) => ({
  id: 'job1',
  title: 'Rezept-Import',
  isTemp: true,
  importStatus: 'processing',
  importHeartbeatAt: Date.now() - 5 * 60 * 1000,
  importSource: { type: 'web', url: 'https://example.test/rezept' },
  ...overrides,
});

describe('Wiederaufnahme verwaister Import-Jobs', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAktualisiereOffenenImport.mockImplementation(() => Promise.resolve(true));
    mockRunWebImport.mockImplementation(() => new Promise(() => {}));
    render(<RecipeImportQueueProvider userId="u1"><div /></RecipeImportQueueProvider>);
  });

  test('ein im Browser gestarteter Job mit altem Lebenszeichen wird neu gestartet', async () => {
    act(() => mockEmitTempRecipes([staleJob()]));

    await waitFor(() => expect(mockAktualisiereOffenenImport)
      .toHaveBeenCalledWith('job1', expect.objectContaining({ importStatus: 'queued' }), undefined));
    // Die Runner werden erst beim Start nachgeladen (Tech-Check P2).
    await waitFor(() => expect(mockRunWebImport).toHaveBeenCalled());
  });

  test('ein Kurzbefehl-Job bleibt dem Server überlassen', () => {
    act(() => mockEmitTempRecipes([staleJob({ importOrigin: 'shortcut' })]));

    expect(mockAktualisiereOffenenImport).not.toHaveBeenCalled();
    expect(mockRunWebImport).not.toHaveBeenCalled();
  });
});

describe('Schnappschuss der Importquelle (importSource)', () => {
  let queue;
  const Consumer = () => {
    queue = useRecipeImportQueue();
    return null;
  };
  const enqueuePhotoScan = (images) => {
    act(() => {
      queue.enqueueImportJob({
        label: 'Foto-Scan',
        userId: 'u1',
        run: () => new Promise(() => {}),
        source: { type: 'photo', images, language: 'de' },
      });
    });
  };
  const savedJob = () => mockAddRecipe.mock.calls[0][0];

  beforeEach(() => {
    jest.clearAllMocks();
    mockAddRecipe.mockImplementation(() => Promise.resolve({ id: 'job1' }));
    mockAktualisiereOffenenImport.mockImplementation(() => Promise.resolve(true));
    render(<RecipeImportQueueProvider userId="u1"><Consumer /></RecipeImportQueueProvider>);
  });

  test('speichert die komprimierten Fotos, nie die Originale', async () => {
    compressImage.mockImplementation((img) => Promise.resolve(`${img}-klein`));

    enqueuePhotoScan(['data:image/jpeg;base64,eins', 'data:image/jpeg;base64,zwei']);

    await waitFor(() => expect(mockAddRecipe).toHaveBeenCalled());
    expect(savedJob().importSource).toEqual({
      type: 'photo',
      images: ['data:image/jpeg;base64,eins-klein', 'data:image/jpeg;base64,zwei-klein'],
      language: 'de',
    });
  });

  test('scheitert die Kompression eines Fotos, wird kein Foto gespeichert', async () => {
    compressImage.mockImplementation((img) => (
      img.endsWith('zwei') ? Promise.reject(new Error('Failed to load image')) : Promise.resolve(`${img}-klein`)
    ));

    enqueuePhotoScan(['data:image/jpeg;base64,eins', 'data:image/jpeg;base64,zwei']);

    // Der Job wird trotzdem angelegt und läuft mit den Bildern im Speicher.
    await waitFor(() => expect(mockAddRecipe).toHaveBeenCalled());
    expect(savedJob()).toEqual(expect.objectContaining({ isTemp: true, importStatus: 'queued' }));
    expect(savedJob()).not.toHaveProperty('importSource');
  });

  test('Web-Import speichert die Quelle ohne Kompression', async () => {
    act(() => {
      queue.enqueueImportJob({
        label: 'example.test',
        userId: 'u1',
        run: () => new Promise(() => {}),
        source: { type: 'web', url: 'https://example.test/rezept' },
      });
    });

    await waitFor(() => expect(mockAddRecipe).toHaveBeenCalled());
    expect(compressImage).not.toHaveBeenCalled();
    expect(savedJob().importSource).toEqual({ type: 'web', url: 'https://example.test/rezept' });
  });
});

describe('späte Schreibvorgänge eines Imports (Tech-Check F26)', () => {
  // Firestore im Speicher: updateRecipe schreibt ungeprüft (wie updateDoc),
  // aktualisiereOffenenImport nur in unfertige Importe (wie die Transaktion).
  let mockDocs;
  const anwenden = (id, patch) => {
    const daten = { ...mockDocs[id] };
    Object.entries(patch).forEach(([feld, wert]) => {
      if (wert === '__deleteField__') delete daten[feld];
      else daten[feld] = wert;
    });
    mockDocs[id] = daten;
  };

  let queue;
  let lauf;
  const Consumer = () => {
    queue = useRecipeImportQueue();
    return null;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    // Gewollte Fehler der Import-Läufe, nicht die Ausgabe zumüllen
    jest.spyOn(console, 'error').mockImplementation(() => {});
    mockDocs = {};
    mockAddRecipe.mockImplementation(async (recipe) => {
      mockDocs.job1 = { ...recipe };
      return { id: 'job1' };
    });
    mockUpdateRecipe.mockImplementation(async (id, patch) => {
      if (!mockDocs[id]) throw new Error('not-found');
      anwenden(id, patch);
    });
    mockAktualisiereOffenenImport.mockImplementation(async (id, patch, optionen) => {
      if (!istOffenerImport(mockDocs[id] || null, optionen)) return false;
      anwenden(id, patch);
      return true;
    });
    render(<RecipeImportQueueProvider userId="u1"><Consumer /></RecipeImportQueueProvider>);
    act(() => {
      queue.enqueueImportJob({
        label: 'instagram.com',
        userId: 'u1',
        run: () => new Promise((resolve, reject) => { lauf = { resolve, reject }; }),
        source: { type: 'web', url: 'https://www.instagram.com/p/brie' },
      });
    });
  });

  afterEach(() => {
    console.error.mockRestore();
  });

  const laeuft = () => waitFor(() => expect(mockDocs.job1?.importStatus).toBe('processing'));
  // Der Server schreibt sein Ergebnis selbst (finalizeImportJob) ...
  const serverErgebnis = () => {
    anwenden('job1', {
      importStatus: '__deleteField__', importProgress: '__deleteField__', title: 'Warmer Brie', ingredients: ['Brie'],
    });
  };
  // ... und jemand bestätigt das Rezept, bevor der Aufruf im Browser endet.
  const bestaetigen = () => {
    anwenden('job1', {
      isTemp: '__deleteField__', importSource: '__deleteField__', title: 'Warmer Brie mit Feigen', ingredients: ['Brie', 'Feigen'],
    });
  };

  test('ein später Fehler setzt keinen Fehlerstatus auf das bestätigte Rezept', async () => {
    await laeuft();
    serverErgebnis();
    bestaetigen();
    const bestaetigt = { ...mockDocs.job1 };

    await act(async () => lauf.reject(new Error('Instagram-Import fehlgeschlagen. Bitte versuche es erneut.')));

    await waitFor(() => expect(mockAktualisiereOffenenImport)
      .toHaveBeenCalledWith('job1', expect.objectContaining({ importStatus: 'error' }), undefined));
    expect(mockDocs.job1).toEqual(bestaetigt);
  });

  test('ein später Erfolg setzt das bestätigte Rezept nicht auf isTemp zurück', async () => {
    await laeuft();
    serverErgebnis();
    bestaetigen();
    const bestaetigt = { ...mockDocs.job1 };

    await act(async () => lauf.resolve({ title: 'KI-Ergebnis', ingredients: ['Käse'] }));

    await waitFor(() => expect(mockAktualisiereOffenenImport)
      .toHaveBeenCalledWith('job1', expect.objectContaining({ title: 'KI-Ergebnis' }), { nurLaufend: false }));
    expect(mockDocs.job1).toEqual(bestaetigt);
  });

  test('ein später Fehler macht das Server-Ergebnis nicht wieder zum gescheiterten Job', async () => {
    await laeuft();
    serverErgebnis();
    const vomServer = { ...mockDocs.job1 };

    await act(async () => lauf.reject(new Error('Zeitüberschreitung')));

    await waitFor(() => expect(mockAktualisiereOffenenImport)
      .toHaveBeenCalledWith('job1', expect.objectContaining({ importStatus: 'error' }), undefined));
    expect(mockDocs.job1).toEqual(vomServer);
  });

  test('der Erfolg ergänzt ein noch nicht bestätigtes Server-Ergebnis (Link)', async () => {
    await laeuft();
    serverErgebnis();

    await act(async () => lauf.resolve({ title: 'Warmer Brie', sourceUrl: 'https://www.instagram.com/p/brie' }));

    await waitFor(() => expect(mockDocs.job1.sourceUrl).toBe('https://www.instagram.com/p/brie'));
    expect(mockDocs.job1.isTemp).toBe(true);
    expect(mockDocs.job1).not.toHaveProperty('importStatus');
  });

  test('ein laufender Job bekommt Ergebnis und räumt die Importfelder ab', async () => {
    await laeuft();

    await act(async () => lauf.resolve({ title: 'Warmer Brie' }));

    await waitFor(() => expect(mockDocs.job1.title).toBe('Warmer Brie'));
    expect(mockDocs.job1).toEqual(expect.objectContaining({ isTemp: true, authorId: 'u1' }));
    expect(mockDocs.job1).not.toHaveProperty('importStatus');
    expect(mockDocs.job1).not.toHaveProperty('importHeartbeatAt');
  });
});
