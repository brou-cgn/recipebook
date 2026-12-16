/**
 * Automatische Wiederaufnahme verwaister Import-Jobs und Schnappschuss der
 * Importquelle (RecipeImportQueueContext).
 */
import React from 'react';
import { render, act, waitFor } from '@testing-library/react';
import { RecipeImportQueueProvider, useRecipeImportQueue } from './RecipeImportQueueContext';
import { compressImage } from '../utils/imageUtils';

let mockEmitTempRecipes;
const mockUpdateRecipe = jest.fn();
const mockRunWebImport = jest.fn();
const mockAddRecipe = jest.fn();

jest.mock('../utils/recipeFirestore', () => ({
  addRecipe: (...args) => mockAddRecipe(...args),
  updateRecipe: (...args) => mockUpdateRecipe(...args),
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
    mockUpdateRecipe.mockImplementation(() => Promise.resolve());
    mockRunWebImport.mockImplementation(() => new Promise(() => {}));
    render(<RecipeImportQueueProvider userId="u1"><div /></RecipeImportQueueProvider>);
  });

  test('ein im Browser gestarteter Job mit altem Lebenszeichen wird neu gestartet', async () => {
    act(() => mockEmitTempRecipes([staleJob()]));

    expect(mockUpdateRecipe).toHaveBeenCalledWith('job1', expect.objectContaining({ importStatus: 'queued' }));
    // Die Runner werden erst beim Start nachgeladen (Tech-Check P2).
    await waitFor(() => expect(mockRunWebImport).toHaveBeenCalled());
  });

  test('ein Kurzbefehl-Job bleibt dem Server überlassen', () => {
    act(() => mockEmitTempRecipes([staleJob({ importOrigin: 'shortcut' })]));

    expect(mockUpdateRecipe).not.toHaveBeenCalled();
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
    mockUpdateRecipe.mockImplementation(() => Promise.resolve());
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
