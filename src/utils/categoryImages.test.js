import {
  getCategoryImages,
  addCategoryImage,
  updateCategoryImage,
  removeCategoryImage,
  getImageForCategory,
  isCategoryAssigned,
  getAlreadyAssignedCategories,
  renameMealCategoryInImages,
  removeMealCategoryFromImages
} from './categoryImages';

// Mock Firebase
jest.mock('../firebase', () => ({
  db: {}
}));

// Mock Firestore functions
jest.mock('firebase/firestore', () => ({
  doc: jest.fn(() => ({})),
  getDoc: jest.fn(),
  updateDoc: jest.fn(),
  collection: jest.fn(() => ({})),
  getDocs: jest.fn(),
  setDoc: jest.fn(),
  deleteDoc: jest.fn(),
  query: jest.fn(),
  limit: jest.fn()
}));

import { getDoc, updateDoc, getDocs, setDoc, deleteDoc } from 'firebase/firestore';

describe('categoryImages', () => {
  beforeEach(() => {
    localStorage.clear();
    jest.clearAllMocks();
    
    // Default mock: return empty collection
    getDocs.mockResolvedValue({
      empty: true,
      forEach: jest.fn()
    });
    
    // Default mock: settings document doesn't have categoryImages
    getDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({})
    });
  });

  describe('getCategoryImages', () => {
    test('returns empty array when no images stored in collection', async () => {
      expect(await getCategoryImages()).toEqual([]);
    });

    test('returns stored images from collection', async () => {
      const images = [
        { id: '1', image: 'data:image/png;base64,abc', categories: ['Appetizer'] }
      ];
      
      const mockDocs = images.map(img => ({
        id: img.id,
        data: () => ({ image: img.image, categories: img.categories })
      }));
      
      getDocs.mockResolvedValue({
        empty: false,
        forEach: (callback) => mockDocs.forEach(callback)
      });
      
      expect(await getCategoryImages()).toEqual(images);
    });

    test('sortiert nach der Reihenfolge, Bilder ohne sie stehen hinten', async () => {
      const mockDocs = [['ohne', undefined], ['zweites', 2], ['erstes', 1]].map(([id, order]) => ({
        id,
        data: () => ({ image: `data:image/png;base64,${id}`, ...(order !== undefined ? { order } : {}) })
      }));
      getDocs.mockResolvedValue({ empty: false, forEach: (callback) => mockDocs.forEach(callback) });

      const bilder = await getCategoryImages();
      expect(bilder.map(({ id }) => id)).toEqual(['erstes', 'zweites', 'ohne']);
      expect(bilder[2].categories).toEqual([]);
    });

    test('returns an empty array when Firestore fails', async () => {
      const fehler = jest.spyOn(console, 'error').mockImplementation(() => {});
      getDocs.mockRejectedValue(new Error('Firestore error'));
      expect(await getCategoryImages()).toEqual([]);
      fehler.mockRestore();
    });
  });

  describe('addCategoryImage', () => {
    test('adds new image with categories', async () => {
      const image = await addCategoryImage('data:image/png;base64,abc', ['Appetizer', 'Dessert']);
      
      expect(image).toMatchObject({
        image: 'data:image/png;base64,abc',
        categories: ['Appetizer', 'Dessert']
      });
      expect(image.id).toBeDefined();
      
      // Verify setDoc was called with the right data
      const calls = setDoc.mock.calls;
      expect(calls.length).toBeGreaterThan(0);
      expect(calls[0][1]).toEqual({
        image: 'data:image/png;base64,abc',
        categories: ['Appetizer', 'Dessert']
      });
    });

    test('adds image with no categories', async () => {
      const image = await addCategoryImage('data:image/png;base64,xyz');
      
      expect(image.categories).toEqual([]);
      expect(setDoc).toHaveBeenCalled();
    });
  });

  describe('updateCategoryImage', () => {
    test('updates existing image', async () => {
      const imageId = 'test-id-123';
      
      // Mock getDoc to return existing image
      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ 
          image: 'data:image/png;base64,abc',
          categories: ['Appetizer'] 
        })
      });
      
      const result = await updateCategoryImage(imageId, { 
        categories: ['Main Course', 'Dessert'] 
      });
      
      expect(result).toBe(true);
      // Nur das geänderte Feld, kein Überschreiben des ganzen Dokuments (Tech-Check P35)
      expect(setDoc).not.toHaveBeenCalled();
      expect(updateDoc).toHaveBeenCalledTimes(1);
      expect(updateDoc.mock.calls[0][1]).toEqual({ categories: ['Main Course', 'Dessert'] });
    });

    test('keeps order and other fields when the image is replaced (P35)', async () => {
      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ image: 'data:image/png;base64,alt', categories: ['Dessert'], order: 3 })
      });

      const result = await updateCategoryImage('img-3', { image: 'data:image/png;base64,neu' });

      expect(result).toBe(true);
      expect(setDoc).not.toHaveBeenCalled();
      // updateDoc lässt order und categories stehen, weil sie nicht mitgeschrieben werden
      expect(updateDoc).toHaveBeenCalledTimes(1);
      expect(updateDoc.mock.calls[0][1]).toEqual({ image: 'data:image/png;base64,neu' });
    });

    test('writes nothing when no field changes', async () => {
      getDoc.mockResolvedValue({ exists: () => true, data: () => ({ image: 'x', categories: [], order: 0 }) });

      const result = await updateCategoryImage('img-4', {});

      expect(result).toBe(true);
      expect(setDoc).not.toHaveBeenCalled();
      expect(updateDoc).not.toHaveBeenCalled();
    });

    test('returns false when the write fails', async () => {
      getDoc.mockResolvedValue({ exists: () => true, data: () => ({ image: 'x', categories: ['A'], order: 0 }) });
      updateDoc.mockRejectedValue(new Error('permission-denied'));
      jest.spyOn(console, 'error').mockImplementation(() => {});

      const result = await updateCategoryImage('img-5', { categories: ['B'] });

      expect(result).toBe(false);
      console.error.mockRestore();
    });

    test('returns false for non-existent image', async () => {
      getDoc.mockResolvedValue({
        exists: () => false
      });
      
      const result = await updateCategoryImage('non-existent', { categories: [] });
      expect(result).toBe(false);
    });
  });

  describe('removeCategoryImage', () => {
    test('removes existing image', async () => {
      const result = await removeCategoryImage('test-id');
      
      expect(result).toBe(true);
      expect(deleteDoc).toHaveBeenCalled();
    });

    test('returns false when deleteDoc throws error', async () => {
      erwarteMeldung('Error removing category image');
      deleteDoc.mockRejectedValue(new Error('Delete failed'));
      const result = await removeCategoryImage('non-existent');
      expect(result).toBe(false);
    });
  });

  describe('getImageForCategory', () => {
    test('returns image for assigned category', async () => {
      const images = [
        { id: '1', image: 'data:image/png;base64,abc', categories: ['Appetizer', 'Salad'] },
        { id: '2', image: 'data:image/png;base64,def', categories: ['Dessert'] }
      ];
      
      const mockDocs = images.map(img => ({
        id: img.id,
        data: () => ({ image: img.image, categories: img.categories })
      }));
      
      getDocs.mockResolvedValue({
        empty: false,
        forEach: (callback) => mockDocs.forEach(callback)
      });
      
      expect(await getImageForCategory('Appetizer')).toBe('data:image/png;base64,abc');
      expect(await getImageForCategory('Salad')).toBe('data:image/png;base64,abc');
      expect(await getImageForCategory('Dessert')).toBe('data:image/png;base64,def');
    });

    test('returns null for unassigned category', async () => {
      const images = [
        { id: '1', image: 'data:image/png;base64,abc', categories: ['Appetizer'] }
      ];
      
      const mockDocs = images.map(img => ({
        id: img.id,
        data: () => ({ image: img.image, categories: img.categories })
      }));
      
      getDocs.mockResolvedValue({
        empty: false,
        forEach: (callback) => mockDocs.forEach(callback)
      });
      
      expect(await getImageForCategory('Main Course')).toBeNull();
    });
  });

  describe('isCategoryAssigned', () => {
    test('returns true if category is assigned', async () => {
      const images = [
        { id: '1', image: 'data:image/png;base64,abc', categories: ['Appetizer', 'Salad'] }
      ];
      
      const mockDocs = images.map(img => ({
        id: img.id,
        data: () => ({ image: img.image, categories: img.categories })
      }));
      
      getDocs.mockResolvedValue({
        empty: false,
        forEach: (callback) => mockDocs.forEach(callback)
      });
      
      expect(await isCategoryAssigned('Appetizer')).toBe(true);
      expect(await isCategoryAssigned('Salad')).toBe(true);
    });

    test('returns false if category is not assigned', async () => {
      const images = [
        { id: '1', image: 'data:image/png;base64,abc', categories: ['Appetizer'] }
      ];
      
      const mockDocs = images.map(img => ({
        id: img.id,
        data: () => ({ image: img.image, categories: img.categories })
      }));
      
      getDocs.mockResolvedValue({
        empty: false,
        forEach: (callback) => mockDocs.forEach(callback)
      });
      
      expect(await isCategoryAssigned('Main Course')).toBe(false);
    });

    test('excludes specified image from check', async () => {
      const images = [
        { id: 'test-id', image: 'data:image/png;base64,abc', categories: ['Appetizer'] }
      ];
      
      const mockDocs = images.map(img => ({
        id: img.id,
        data: () => ({ image: img.image, categories: img.categories })
      }));
      
      getDocs.mockResolvedValue({
        empty: false,
        forEach: (callback) => mockDocs.forEach(callback)
      });
      
      expect(await isCategoryAssigned('Appetizer', 'test-id')).toBe(false);
    });
  });

  describe('getAlreadyAssignedCategories', () => {
    test('returns categories already assigned to other images', async () => {
      const images = [
        { id: 'image1', image: 'data:image/png;base64,abc', categories: ['Appetizer', 'Salad'] },
        { id: 'image2', image: 'data:image/png;base64,def', categories: ['Main Course'] }
      ];
      
      const mockDocs = images.map(img => ({
        id: img.id,
        data: () => ({ image: img.image, categories: img.categories })
      }));
      
      getDocs.mockResolvedValue({
        empty: false,
        forEach: (callback) => mockDocs.forEach(callback)
      });
      
      const assigned = await getAlreadyAssignedCategories(
        ['Appetizer', 'Dessert', 'Main Course'], 
        'image1'
      );
      
      expect(assigned).toEqual(['Main Course']);
    });

    test('returns empty array when no categories are assigned', async () => {
      const images = [
        { id: '1', image: 'data:image/png;base64,abc', categories: ['Appetizer'] }
      ];
      
      const mockDocs = images.map(img => ({
        id: img.id,
        data: () => ({ image: img.image, categories: img.categories })
      }));
      
      getDocs.mockResolvedValue({
        empty: false,
        forEach: (callback) => mockDocs.forEach(callback)
      });
      
      const assigned = await getAlreadyAssignedCategories(['Dessert', 'Main Course']);
      
      expect(assigned).toEqual([]);
    });

    test('excludes own image when checking assignments', async () => {
      const images = [
        { id: 'test-id', image: 'data:image/png;base64,abc', categories: ['Appetizer', 'Salad'] }
      ];
      
      const mockDocs = images.map(img => ({
        id: img.id,
        data: () => ({ image: img.image, categories: img.categories })
      }));
      
      getDocs.mockResolvedValue({
        empty: false,
        forEach: (callback) => mockDocs.forEach(callback)
      });
      
      const assigned = await getAlreadyAssignedCategories(['Appetizer', 'Salad'], 'test-id');

      expect(assigned).toEqual([]);
    });
  });

  describe('renameMealCategoryInImages', () => {
    test('renames the category within an assigned image, preserving other categories', async () => {
      const image = { id: 'img-1', image: 'data:image/png;base64,abc', categories: ['Hauptgericht', 'Vorspeise'] };
      const mockDocs = [{ id: image.id, data: () => ({ image: image.image, categories: image.categories }) }];

      getDocs.mockResolvedValue({ empty: false, forEach: (callback) => mockDocs.forEach(callback) });
      getDoc.mockResolvedValue({ exists: () => true, data: () => ({ image: image.image, categories: image.categories }) });

      await renameMealCategoryInImages('Hauptgericht', 'Hauptgang');

      // Nur die Kategorien, order und Bild bleiben unangetastet (Tech-Check P35)
      expect(setDoc).not.toHaveBeenCalled();
      const calls = updateDoc.mock.calls;
      expect(calls[calls.length - 1][1]).toEqual({ categories: ['Hauptgang', 'Vorspeise'] });
    });

    test('does nothing when no image has the old category', async () => {
      getDocs.mockResolvedValue({ empty: true, forEach: jest.fn() });

      await renameMealCategoryInImages('Nichtvorhanden', 'Neu');

      expect(setDoc).not.toHaveBeenCalled();
      expect(updateDoc).not.toHaveBeenCalled();
    });

    test('merges into the existing category instead of duplicating when the new name is already assigned', async () => {
      const image = { id: 'img-1', image: 'data:image/png;base64,abc', categories: ['Hauptgericht', 'Hauptgang'] };
      const mockDocs = [{ id: image.id, data: () => ({ image: image.image, categories: image.categories }) }];

      getDocs.mockResolvedValue({ empty: false, forEach: (callback) => mockDocs.forEach(callback) });
      getDoc.mockResolvedValue({ exists: () => true, data: () => ({ image: image.image, categories: image.categories }) });

      await renameMealCategoryInImages('Hauptgericht', 'Hauptgang');

      expect(setDoc).not.toHaveBeenCalled();
      const calls = updateDoc.mock.calls;
      expect(calls[calls.length - 1][1]).toEqual({ categories: ['Hauptgang'] });
    });

    test('does nothing when old and new name are the same', async () => {
      await renameMealCategoryInImages('Hauptgericht', 'Hauptgericht');

      expect(getDocs).not.toHaveBeenCalled();
      expect(setDoc).not.toHaveBeenCalled();
    });
  });

  describe('removeMealCategoryFromImages', () => {
    test('removes the category from an assigned image', async () => {
      const image = { id: 'img-1', image: 'data:image/png;base64,abc', categories: ['Hauptgericht', 'Vorspeise'] };
      const mockDocs = [{ id: image.id, data: () => ({ image: image.image, categories: image.categories }) }];

      getDocs.mockResolvedValue({ empty: false, forEach: (callback) => mockDocs.forEach(callback) });
      getDoc.mockResolvedValue({ exists: () => true, data: () => ({ image: image.image, categories: image.categories }) });

      await removeMealCategoryFromImages('Hauptgericht');

      expect(setDoc).not.toHaveBeenCalled();
      const calls = updateDoc.mock.calls;
      expect(calls[calls.length - 1][1]).toEqual({ categories: ['Vorspeise'] });
    });

    test('does nothing when no image has the category', async () => {
      getDocs.mockResolvedValue({ empty: true, forEach: jest.fn() });

      await removeMealCategoryFromImages('Nichtvorhanden');

      expect(setDoc).not.toHaveBeenCalled();
      expect(updateDoc).not.toHaveBeenCalled();
    });
  });
});
