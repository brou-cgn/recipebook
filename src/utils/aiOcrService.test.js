/**
 * Tests for AI-Enhanced OCR Service
 */

import {
  recognizeRecipeWithAI,
  applyRecipeVersionChanges,
} from './aiOcrService';
import { httpsCallable } from 'firebase/functions';
import { getCustomLists } from './customLists';

// Mock Firebase Functions
jest.mock('../firebase', () => ({
  functions: {},
}));

jest.mock('firebase/functions', () => ({
  httpsCallable: jest.fn(),
}));

// Mock customLists to provide cuisine types and meal categories
jest.mock('./customLists', () => ({
  getCustomLists: jest.fn(),
}));

// Mock environment variables
const originalEnv = process.env;

beforeEach(() => {
  jest.resetModules();
  process.env = { ...originalEnv };
  jest.clearAllMocks();
  // Set up default mock implementation for getCustomLists
  getCustomLists.mockResolvedValue({
    cuisineTypes: ['Italian', 'German', 'Asian'],
    mealCategories: ['Main Course', 'Dessert', 'Soup'],
    units: [],
    portionUnits: [],
  });
});

afterEach(() => {
  process.env = originalEnv;
});

describe('AI OCR Service', () => {
  describe('recognizeRecipeWithAI', () => {
    beforeEach(() => {
      httpsCallable.mockClear();
    });

    test('validates image data', async () => {
      const imageBase64 = '';
      
      await expect(recognizeRecipeWithAI(imageBase64)).rejects.toThrow(
        'Invalid image data'
      );
    });

    test('calls Cloud Function with correct parameters', async () => {
      const mockCallable = jest.fn().mockResolvedValue({
        data: {
          title: 'Spaghetti Carbonara',
          servings: 4,
          ingredients: ['400g Spaghetti', '200g Speck'],
          steps: ['Pasta kochen', 'Speck anbraten'],
          prepTime: '30 min',
          cookTime: '15 min',
          difficulty: 3,
          cuisine: 'Italienisch',
          category: 'Hauptgericht',
          tags: [],
          notes: '',
          confidence: 95,
          provider: 'gemini',
        }
      });

      httpsCallable.mockReturnValue(mockCallable);

      const imageBase64 = 'data:image/jpeg;base64,' + 'A'.repeat(150);
      const result = await recognizeRecipeWithAI(imageBase64);

      expect(httpsCallable).toHaveBeenCalledWith(expect.anything(), 'scanRecipeWithAI');
      expect(mockCallable).toHaveBeenCalledWith({
        imageBase64: imageBase64,
        language: 'de',
        cuisineTypes: ['Italian', 'German', 'Asian'],
        mealCategories: ['Main Course', 'Dessert', 'Soup'],
      });
      
      expect(result).toHaveProperty('title', 'Spaghetti Carbonara');
      expect(result).toHaveProperty('servings', 4);
      expect(result).toHaveProperty('ingredients');
      expect(result).toHaveProperty('steps');
    });

    test('calls progress callback at different stages', async () => {
      const mockCallable = jest.fn().mockResolvedValue({
        data: {
          title: 'Test',
          servings: 1,
          ingredients: [],
          steps: [],
          confidence: 95,
          provider: 'gemini',
        }
      });

      httpsCallable.mockReturnValue(mockCallable);

      const progressCallback = jest.fn();
      const imageBase64 = 'data:image/jpeg;base64,' + 'A'.repeat(150);
      
      await recognizeRecipeWithAI(imageBase64, { onProgress: progressCallback });

      expect(progressCallback).toHaveBeenCalled();
      expect(progressCallback).toHaveBeenCalledWith(10);
      expect(progressCallback).toHaveBeenCalledWith(100);
    });

    test('handles authentication error', async () => {
      erwarteMeldung('AI OCR attempt 1 failed');
      const mockCallable = jest.fn().mockRejectedValue({
        code: 'unauthenticated',
        message: 'User not authenticated'
      });

      httpsCallable.mockReturnValue(mockCallable);

      const imageBase64 = 'data:image/jpeg;base64,' + 'A'.repeat(150);
      
      await expect(recognizeRecipeWithAI(imageBase64)).rejects.toThrow(
        'Bitte melde dich an, um AI-Scan zu nutzen.'
      );
    });

    test('handles invoker authorization error with clear admin message', async () => {
      erwarteMeldung('AI OCR attempt 1 failed');
      const mockCallable = jest.fn().mockRejectedValue({
        code: 'internal',
        message: 'The request was not authorized to invoke this service. The access token could not be verified. (401)'
      });

      httpsCallable.mockReturnValue(mockCallable);

      const imageBase64 = 'data:image/jpeg;base64,' + 'A'.repeat(150);

      await expect(recognizeRecipeWithAI(imageBase64)).rejects.toThrow(
        'nicht korrekt freigeschaltet'
      );
    });

    test('handles permission denied as invoker/auth setup issue', async () => {
      erwarteMeldung('AI OCR attempt 1 failed');
      const mockCallable = jest.fn().mockRejectedValue({
        code: 'permission-denied',
        message: 'Permission denied'
      });

      httpsCallable.mockReturnValue(mockCallable);

      const imageBase64 = 'data:image/jpeg;base64,' + 'A'.repeat(150);

      await expect(recognizeRecipeWithAI(imageBase64)).rejects.toThrow(
        'Bitte Administrator kontaktieren'
      );
    });

    test('handles rate limit error', async () => {
      erwarteMeldung('AI OCR attempt 1 failed');
      const mockCallable = jest.fn().mockRejectedValue({
        code: 'resource-exhausted',
        message: 'Rate limit exceeded: maximum 20 scans per day'
      });

      httpsCallable.mockReturnValue(mockCallable);

      const imageBase64 = 'data:image/jpeg;base64,' + 'A'.repeat(150);
      
      await expect(recognizeRecipeWithAI(imageBase64)).rejects.toThrow(
        'Rate limit exceeded'
      );
    });

    test('handles admin rate limit error', async () => {
      erwarteMeldung('AI OCR attempt 1 failed');
      const mockCallable = jest.fn().mockRejectedValue({
        code: 'resource-exhausted',
        message: 'Rate limit exceeded: maximum 1000 scans per day'
      });

      httpsCallable.mockReturnValue(mockCallable);

      const imageBase64 = 'data:image/jpeg;base64,' + 'A'.repeat(150);
      
      await expect(recognizeRecipeWithAI(imageBase64)).rejects.toThrow(
        'Rate limit exceeded'
      );
    });

    test('handles invalid argument error', async () => {
      erwarteMeldung('AI OCR attempt 1 failed');
      const mockCallable = jest.fn().mockRejectedValue({
        code: 'invalid-argument',
        message: 'Image too large'
      });

      httpsCallable.mockReturnValue(mockCallable);

      const imageBase64 = 'data:image/jpeg;base64,' + 'A'.repeat(150);
      
      await expect(recognizeRecipeWithAI(imageBase64)).rejects.toThrow(
        'Image too large'
      );
    });

    test('handles service not configured error', async () => {
      erwarteMeldung('AI OCR attempt 1 failed');
      const mockCallable = jest.fn().mockRejectedValue({
        code: 'failed-precondition',
        message: 'Service not configured'
      });

      httpsCallable.mockReturnValue(mockCallable);

      const imageBase64 = 'data:image/jpeg;base64,' + 'A'.repeat(150);
      
      await expect(recognizeRecipeWithAI(imageBase64)).rejects.toThrow(
        'AI-Service nicht konfiguriert'
      );
    });

    test('handles generic errors', async () => {
      erwarteMeldung('AI OCR attempt 1 failed');
      const mockCallable = jest.fn().mockRejectedValue({
        message: 'Network error'
      });

      httpsCallable.mockReturnValue(mockCallable);

      const imageBase64 = 'data:image/jpeg;base64,' + 'A'.repeat(150);
      
      await expect(recognizeRecipeWithAI(imageBase64)).rejects.toThrow(
        'Network error'
      );
    });

    test('passes language parameter correctly', async () => {
      const mockCallable = jest.fn().mockResolvedValue({
        data: {
          title: 'Test Recipe',
          servings: 2,
          ingredients: [],
          steps: [],
          confidence: 95,
          provider: 'gemini',
        }
      });

      httpsCallable.mockReturnValue(mockCallable);

      const imageBase64 = 'data:image/jpeg;base64,' + 'A'.repeat(150);
      await recognizeRecipeWithAI(imageBase64, { language: 'en' });

      expect(mockCallable).toHaveBeenCalledWith({
        imageBase64: imageBase64,
        language: 'en',
        cuisineTypes: ['Italian', 'German', 'Asian'],
        mealCategories: ['Main Course', 'Dessert', 'Soup'],
      });
    });

    test('retries on unavailable error and succeeds', async () => {
      erwarteMeldung('AI OCR attempt 1 failed');
      const mockCallable = jest.fn()
        .mockRejectedValueOnce({ code: 'unavailable', message: 'Service unavailable' })
        .mockResolvedValueOnce({
          data: {
            title: 'Retry Success',
            servings: 2,
            ingredients: [],
            steps: [],
            confidence: 95,
            provider: 'gemini',
          }
        });

      httpsCallable.mockReturnValue(mockCallable);

      const imageBase64 = 'data:image/jpeg;base64,' + 'A'.repeat(150);
      const result = await recognizeRecipeWithAI(imageBase64);

      expect(mockCallable).toHaveBeenCalledTimes(2);
      expect(result.title).toBe('Retry Success');
    });

    test('retries on deadline-exceeded error and eventually fails', async () => {
      erwarteMeldung(/AI OCR attempt [1-4] failed/);
      const mockCallable = jest.fn().mockRejectedValue({
        code: 'deadline-exceeded',
        message: 'Request timed out'
      });

      httpsCallable.mockReturnValue(mockCallable);

      const imageBase64 = 'data:image/jpeg;base64,' + 'A'.repeat(150);

      await expect(recognizeRecipeWithAI(imageBase64)).rejects.toThrow(
        'Zeitüberschreitung'
      );
      // Should have tried MAX_RETRIES + 1 times
      expect(mockCallable).toHaveBeenCalledTimes(4);
    });

    test('does not retry on non-retryable errors', async () => {
      erwarteMeldung('AI OCR attempt 1 failed');
      const mockCallable = jest.fn().mockRejectedValue({
        code: 'invalid-argument',
        message: 'Invalid image'
      });

      httpsCallable.mockReturnValue(mockCallable);

      const imageBase64 = 'data:image/jpeg;base64,' + 'A'.repeat(150);

      await expect(recognizeRecipeWithAI(imageBase64)).rejects.toThrow(
        'Invalid image'
      );
      // Should only try once for non-retryable errors
      expect(mockCallable).toHaveBeenCalledTimes(1);
    });

    test('shows German error message for unavailable error after retries', async () => {
      erwarteMeldung(/AI OCR attempt [1-4] failed/);
      const mockCallable = jest.fn().mockRejectedValue({
        code: 'unavailable',
        message: 'Network down'
      });

      httpsCallable.mockReturnValue(mockCallable);

      const imageBase64 = 'data:image/jpeg;base64,' + 'A'.repeat(150);

      await expect(recognizeRecipeWithAI(imageBase64)).rejects.toThrow(
        'Netzwerkfehler'
      );
    });

    test('shows German error message for Tageslimit/resource-exhausted', async () => {
      erwarteMeldung('AI OCR attempt 1 failed');
      const mockCallable = jest.fn().mockRejectedValue({
        code: 'resource-exhausted',
        message: 'Tageslimit erreicht (20/20 Scans)'
      });

      httpsCallable.mockReturnValue(mockCallable);

      const imageBase64 = 'data:image/jpeg;base64,' + 'A'.repeat(150);

      await expect(recognizeRecipeWithAI(imageBase64)).rejects.toThrow(
        'Tageslimit'
      );
    });

    test('includes remaining scans when returned from Cloud Function', async () => {
      const mockCallable = jest.fn().mockResolvedValue({
        data: {
          title: 'Test',
          servings: 1,
          ingredients: [],
          steps: [],
          confidence: 95,
          provider: 'gemini',
          remainingScans: 15,
          dailyLimit: 20,
        }
      });

      httpsCallable.mockReturnValue(mockCallable);

      const imageBase64 = 'data:image/jpeg;base64,' + 'A'.repeat(150);
      const result = await recognizeRecipeWithAI(imageBase64);

      expect(result.remainingScans).toBe(15);
      expect(result.dailyLimit).toBe(20);
    });

    test('calls Cloud Function successfully even when getCustomLists fails', async () => {
      erwarteMeldung('Failed to load custom lists for AI prompt');
      getCustomLists.mockRejectedValueOnce(new Error('Firestore unavailable'));

      const mockCallable = jest.fn().mockResolvedValue({
        data: {
          title: 'Test',
          servings: 1,
          ingredients: [],
          steps: [],
          confidence: 95,
          provider: 'gemini',
        }
      });
      httpsCallable.mockReturnValue(mockCallable);

      const imageBase64 = 'data:image/jpeg;base64,' + 'A'.repeat(150);
      const result = await recognizeRecipeWithAI(imageBase64);

      // Should still succeed, calling the function without cuisine/category lists
      expect(result.title).toBe('Test');
      expect(mockCallable).toHaveBeenCalledWith(
        expect.objectContaining({
          imageBase64: imageBase64,
          language: 'de',
          cuisineTypes: undefined,
          mealCategories: undefined,
        })
      );
    });
  });
});

describe('applyRecipeVersionChanges (Mehrsprachigkeit PR 6q)', () => {
  test('schickt die Sprache der App mit, ohne Angabe Deutsch', async () => {
    const callable = jest.fn().mockResolvedValue({ data: { summary: 'Butter replaced with olive oil.' } });
    httpsCallable.mockReturnValue(callable);
    const anfrage = { title: 'Pfannkuchen', ingredients: [], steps: [] };

    await expect(applyRecipeVersionChanges(anfrage, 'I used olive oil', 'en'))
      .resolves.toEqual({ summary: 'Butter replaced with olive oil.' });
    expect(httpsCallable).toHaveBeenCalledWith(expect.anything(), 'applyRecipeVersionChanges');
    expect(callable).toHaveBeenCalledWith({ recipe: anfrage, description: 'I used olive oil', sprache: 'en' });

    await applyRecipeVersionChanges(anfrage, 'Olivenöl statt Butter');
    expect(callable).toHaveBeenLastCalledWith({ recipe: anfrage, description: 'Olivenöl statt Butter', sprache: 'de' });
  });
});
