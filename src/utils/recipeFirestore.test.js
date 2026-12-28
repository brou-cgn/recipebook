/**
 * Recipe Firestore Utilities Tests
 * Tests the draft recipe filtering logic
 */

// Mock Firebase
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

// Mock Firestore functions
const mockOnSnapshot = jest.fn();
const mockGetDocs = jest.fn();
const mockUpdateDoc = jest.fn();
const mockAddDoc = jest.fn();
const mockGetDoc = jest.fn();
const mockDeleteDoc = jest.fn();
const mockIncrement = jest.fn((val) => ({ __increment: val }));
const mockQuery = jest.fn((...args) => args);
const mockWhere = jest.fn((...args) => args);
const mockDeleteField = jest.fn(() => ({ __deleteField: true }));
const mockHttpsCallable = jest.fn();
const mockRunTransaction = jest.fn();
const mockWriteBatch = jest.fn();

jest.mock('firebase/firestore', () => ({
  collection: jest.fn(),
  onSnapshot: (...args) => mockOnSnapshot(...args),
  getDocs: (...args) => mockGetDocs(...args),
  doc: jest.fn(),
  addDoc: (...args) => mockAddDoc(...args),
  updateDoc: (...args) => mockUpdateDoc(...args),
  deleteDoc: (...args) => mockDeleteDoc(...args),
  getDoc: (...args) => mockGetDoc(...args),
  serverTimestamp: jest.fn(() => 'mock-timestamp'),
  increment: (...args) => mockIncrement(...args),
  query: (...args) => mockQuery(...args),
  where: (...args) => mockWhere(...args),
  deleteField: () => mockDeleteField(),
  FieldPath: function MockFieldPath(...teile) { this.teile = teile; },
  runTransaction: (...args) => mockRunTransaction(...args),
  writeBatch: (...args) => mockWriteBatch(...args),
  Timestamp: { fromMillis: (ms) => ({ ms }) }
}));

jest.mock('firebase/functions', () => ({
  httpsCallable: (...args) => mockHttpsCallable(...args)
}));

// Mock Firestore Utils
jest.mock('./firestoreUtils', () => ({
  removeUndefinedFields: jest.fn((obj) => obj)
}));

import {
  subscribeToRecipes,
  filterVisibleRecipes,
  getRecipes,
  addRecipe,
  updateRecipe,
  deleteRecipe,
  initializeRecipeCounts,
  getRecipeByShareId,
  getRecipesByIds,
  getSharedLinkedRecipes,
  enableRecipeSharing,
  disableRecipeSharing
} from './recipeFirestore';

// Reference to the mocked doc function (set up implementation in beforeEach)
const { doc: mockDoc } = jest.requireMock('firebase/firestore');

// Helper to create mock snapshot
const createMockSnapshot = (recipes) => ({
  forEach: (callback) => {
    recipes.forEach(recipe => {
      callback({ 
        id: recipe.id, 
        data: () => {
          const { id, ...rest } = recipe;
          return rest;
        }
      });
    });
  }
});

describe('Recipe Firestore - Draft Recipe Filtering', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('subscribeToRecipes', () => {
    it('delivers every recipe except pending imports (isTemp)', (done) => {
      const mockRecipes = [
        { id: '1', title: 'Public Recipe', isPrivate: false, authorId: 'user1' },
        { id: '2', title: 'Private Recipe', isPrivate: true, authorId: 'user2' },
        { id: '3', title: 'Pending Import', isTemp: true, authorId: 'user1' },
        { id: '4', title: 'Group Recipe', groupId: 'group1', authorId: 'user2' }
      ];

      mockOnSnapshot.mockImplementation((ref, successCallback) => {
        successCallback(createMockSnapshot(mockRecipes));
        return jest.fn();
      });

      subscribeToRecipes((recipes) => {
        expect(recipes.map(r => r.id)).toEqual(['1', '2', '4']);
        done();
      });
    });

    it('should handle error callback', (done) => {
      mockOnSnapshot.mockImplementation((ref, successCallback, errorCallback) => {
        errorCallback(new Error('Firestore error'));
        return jest.fn();
      });

      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      subscribeToRecipes((recipes) => {
        expect(recipes).toEqual([]);
        expect(consoleSpy).toHaveBeenCalledWith('Error subscribing to recipes:', expect.any(Error));
        consoleSpy.mockRestore();
        done();
      });
    });
  });

  describe('filterVisibleRecipes', () => {
    it('should filter out private recipes for non-admin users who are not the author', () => {
      const recipes = [
        { id: '1', title: 'Public Recipe', isPrivate: false, authorId: 'user1' },
        { id: '2', title: 'Private Recipe by User1', isPrivate: true, authorId: 'user1' },
        { id: '3', title: 'Private Recipe by User2', isPrivate: true, authorId: 'user2' },
        { id: '4', title: 'Another Public Recipe', isPrivate: false, authorId: 'user2' }
      ];

      const visible = filterVisibleRecipes(recipes, { userId: 'user1', isAdmin: false });
      expect(visible.map(r => r.id)).toEqual(['1', '2', '4']);
    });

    it('should show all recipes to admin users', () => {
      const recipes = [
        { id: '1', title: 'Public Recipe', isPrivate: false, authorId: 'user1' },
        { id: '2', title: 'Private Recipe by User2', isPrivate: true, authorId: 'user2' },
        { id: '3', title: 'Private Recipe by User3', isPrivate: true, authorId: 'user3' }
      ];

      const visible = filterVisibleRecipes(recipes, { userId: 'user1', isAdmin: true });
      expect(visible.map(r => r.id)).toEqual(['1', '2', '3']);
    });

    it('should show private recipes to their authors even if not admin', () => {
      const recipes = [
        { id: '1', title: 'Public Recipe', isPrivate: false, authorId: 'user1' },
        { id: '2', title: 'My Private Recipe', isPrivate: true, authorId: 'user2' },
        { id: '3', title: 'Other Private Recipe', isPrivate: true, authorId: 'user3' }
      ];

      const visible = filterVisibleRecipes(recipes, { userId: 'user2', isAdmin: false });
      expect(visible.map(r => r.id)).toEqual(['1', '2']);
    });

    it('should hide group recipes from users not in the group', () => {
      const recipes = [
        { id: '1', title: 'Public Recipe', isPrivate: false, authorId: 'user2' },
        { id: '2', title: 'Group Recipe', isPrivate: false, groupId: 'group1', authorId: 'user2' }
      ];

      const visible = filterVisibleRecipes(recipes, { userId: 'user1', isAdmin: false, userGroupIds: [] });
      expect(visible.map(r => r.id)).toEqual(['1']);
    });

    it('should show group recipes to users who are members of the group', () => {
      const recipes = [
        { id: '1', title: 'Public Recipe', isPrivate: false, authorId: 'user2' },
        { id: '2', title: 'Group Recipe', isPrivate: false, groupId: 'group1', authorId: 'user2' }
      ];

      const visible = filterVisibleRecipes(recipes, { userId: 'user1', isAdmin: false, userGroupIds: ['group1'] });
      expect(visible).toHaveLength(2);
    });

    it('should show group recipes published to the public list to everyone', () => {
      const recipes = [
        { id: '1', title: 'Published Group Recipe', groupId: 'group1', publishedToPublic: true, authorId: 'user2' }
      ];

      const visible = filterVisibleRecipes(recipes, { userId: 'user1', isAdmin: false, userGroupIds: [] });
      expect(visible).toHaveLength(1);
    });

    it('should show all group recipes to admin users regardless of membership', () => {
      const recipes = [
        { id: '1', title: 'Public Recipe', isPrivate: false, authorId: 'user2' },
        { id: '2', title: 'Group Recipe', isPrivate: false, groupId: 'group1', authorId: 'user2' }
      ];

      const visible = filterVisibleRecipes(recipes, { userId: 'admin', isAdmin: true, userGroupIds: [] });
      expect(visible).toHaveLength(2);
    });
  });

  describe('getRecipes', () => {
    it('should filter out private recipes for non-admin users who are not the author', async () => {
      const mockRecipes = [
        { id: '1', title: 'Public Recipe', isPrivate: false, authorId: 'user1' },
        { id: '2', title: 'Private Recipe by User1', isPrivate: true, authorId: 'user1' },
        { id: '3', title: 'Private Recipe by User2', isPrivate: true, authorId: 'user2' },
        { id: '4', title: 'Another Public Recipe', isPrivate: false, authorId: 'user2' }
      ];

      mockGetDocs.mockResolvedValue(createMockSnapshot(mockRecipes));

      // Test as non-admin user1
      const recipes = await getRecipes('user1', false);
      expect(recipes).toHaveLength(3);
      expect(recipes.map(r => r.id)).toEqual(['1', '2', '4']);
      expect(recipes.find(r => r.id === '3')).toBeUndefined();
    });

    it('should show all recipes to admin users', async () => {
      const mockRecipes = [
        { id: '1', title: 'Public Recipe', isPrivate: false, authorId: 'user1' },
        { id: '2', title: 'Private Recipe by User1', isPrivate: true, authorId: 'user1' },
        { id: '3', title: 'Private Recipe by User2', isPrivate: true, authorId: 'user2' },
        { id: '4', title: 'Private Recipe by User3', isPrivate: true, authorId: 'user3' }
      ];

      mockGetDocs.mockResolvedValue(createMockSnapshot(mockRecipes));

      // Test as admin user1
      const recipes = await getRecipes('user1', true);
      expect(recipes).toHaveLength(4);
      expect(recipes.map(r => r.id)).toEqual(['1', '2', '3', '4']);
    });

    it('should show private recipes to their authors even if not admin', async () => {
      const mockRecipes = [
        { id: '1', title: 'Public Recipe', isPrivate: false, authorId: 'user1' },
        { id: '2', title: 'My Private Recipe', isPrivate: true, authorId: 'user2' },
        { id: '3', title: 'Other Private Recipe', isPrivate: true, authorId: 'user3' }
      ];

      mockGetDocs.mockResolvedValue(createMockSnapshot(mockRecipes));

      // Test as non-admin user2
      const recipes = await getRecipes('user2', false);
      expect(recipes).toHaveLength(2);
      expect(recipes.map(r => r.id)).toEqual(['1', '2']);
      expect(recipes.find(r => r.id === '3')).toBeUndefined();
    });

    it('should handle errors gracefully', async () => {
      mockGetDocs.mockRejectedValue(new Error('Firestore error'));
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      const recipes = await getRecipes('user1', false);
      expect(recipes).toEqual([]);
      expect(consoleSpy).toHaveBeenCalledWith('Error getting recipes:', expect.any(Error));
      
      consoleSpy.mockRestore();
    });
  });
});

describe('Recipe Firestore - Recipe Count', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDoc.mockImplementation((_db, ...path) => path.join('/'));
    mockIncrement.mockImplementation((val) => ({ __increment: val }));
    mockUpdateDoc.mockResolvedValue(undefined);
    mockAddDoc.mockResolvedValue({ id: 'new-recipe-id' });
    mockGetDoc.mockResolvedValue({ exists: () => false });
    mockDeleteDoc.mockResolvedValue(undefined);
  });

  describe('addRecipe', () => {
    it('should increment recipe_count for the author after adding a recipe', async () => {
      await addRecipe({ title: 'Test Recipe' }, 'user1');

      expect(mockUpdateDoc).toHaveBeenCalledWith(
        'users/user1',
        { recipe_count: { __increment: 1 } }
      );
    });

    it('legt einen Foto-Import samt Fotos in einem Schreibvorgang an (Tech-Check S44)', async () => {
      jest.requireMock('./firestoreUtils').removeUndefinedFields.mockImplementation((obj) => obj);
      const vorgaenge = [];
      let abgeschickt = 0;
      mockWriteBatch.mockReturnValue({
        set: (ref, daten) => vorgaenge.push([ref, daten]),
        commit: async () => { abgeschickt += 1; },
      });
      const { doc } = jest.requireMock('firebase/firestore');
      const bisher = doc.getMockImplementation();
      doc.mockImplementation((...args) => (args.length === 1 ? { id: 'job1' } : bisher(...args)));

      const angelegt = await addRecipe(
        { title: 'Foto-Scan', isTemp: true, importSource: { type: 'photo', fotos: 2 } }, 'user1', { importFotos: ['a', 'b'] },
      );
      doc.mockImplementation(bisher);

      expect(angelegt.id).toBe('job1');
      expect(abgeschickt).toBe(1);
      expect(mockAddDoc).not.toHaveBeenCalled();
      expect(vorgaenge.map(([ref, { bild, title }]) => [ref, bild || title])).toEqual([
        ['importFotos/job1_0', 'a'], ['importFotos/job1_1', 'b'], [{ id: 'job1' }, 'Foto-Scan'],
      ]);
      expect(JSON.stringify(vorgaenge[2][1])).not.toContain('bild');
    });

    it('entfernt ratingAvg, ratingCount und weinprofil (nur Cloud Functions, Tech-Check S29)', async () => {
      const { removeUndefinedFields } = jest.requireMock('./firestoreUtils');
      removeUndefinedFields.mockImplementation((obj) => obj);
      await addRecipe({ title: 'Exportiert', ratingAvg: 4.5, ratingCount: 12, weinprofil: { rolle: 'dessert' }, portionen: 4 }, 'user1');

      const gespeichert = mockAddDoc.mock.calls[0][1];
      expect(gespeichert).toMatchObject({ title: 'Exportiert', portionen: 4, authorId: 'user1' });
      expect(gespeichert).not.toHaveProperty('ratingAvg');
      expect(gespeichert).not.toHaveProperty('ratingCount');
      expect(gespeichert).not.toHaveProperty('weinprofil');
    });

    it('entfernt titelUebersetzung (nur Cloud Function, Mehrsprachigkeit): kopierte Rezepte übersetzt der Trigger neu', async () => {
      const { removeUndefinedFields } = jest.requireMock('./firestoreUtils');
      removeUndefinedFields.mockImplementation((obj) => obj);
      const titelUebersetzung = { quelle: 'Original', originalSprache: 'de', de: 'Original', en: 'Original', fr: 'Original' };
      await addRecipe({ title: 'Eigene Version', titelUebersetzung }, 'user1');

      const gespeichert = mockAddDoc.mock.calls[0][1];
      expect(gespeichert).toMatchObject({ title: 'Eigene Version', authorId: 'user1' });
      expect(gespeichert).not.toHaveProperty('titelUebersetzung');
    });

    it('entfernt authorName (Name als Text aus dem alten CSV-Import, Tech-Check S39)', async () => {
      const { removeUndefinedFields } = jest.requireMock('./firestoreUtils');
      removeUndefinedFields.mockImplementation((obj) => obj);
      await addRecipe({ title: 'Exportiert', authorName: 'Erika Beispiel' }, 'user1');

      const gespeichert = mockAddDoc.mock.calls[0][1];
      expect(gespeichert).toMatchObject({ title: 'Exportiert', authorId: 'user1' });
      expect(gespeichert).not.toHaveProperty('authorName');
    });

    it('should not update recipe_count when no authorId is provided', async () => {
      await addRecipe({ title: 'Test Recipe' }, null);

      expect(mockUpdateDoc).not.toHaveBeenCalled();
    });

    it('should succeed even if recipe_count increment fails', async () => {
      mockUpdateDoc.mockRejectedValueOnce(new Error('Permission denied')); // count update fails
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      // Should not throw - recipe was saved, count update is secondary
      await expect(addRecipe({ title: 'Test Recipe' }, 'user1')).resolves.toBeDefined();
      expect(consoleSpy).toHaveBeenCalledWith(
        'Error incrementing recipe count for author:',
        expect.any(Error)
      );

      consoleSpy.mockRestore();
    });
  });

  describe('deleteRecipe', () => {
    it('should decrement recipe_count for the author after deleting a recipe', async () => {
      mockGetDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ title: 'Test Recipe', authorId: 'user1' })
      });

      await deleteRecipe('recipe1');

      expect(mockUpdateDoc).toHaveBeenCalledWith(
        'users/user1',
        { recipe_count: { __increment: -1 } }
      );
      expect(mockDeleteDoc).toHaveBeenCalledWith('recipes/recipe1');
    });

    it('nimmt beim Verwerfen eines Foto-Imports seine Fotos mit (Tech-Check S44)', async () => {
      const geloescht = [];
      mockWriteBatch.mockReturnValue({ delete: (ref) => geloescht.push(ref), commit: async () => {} });
      mockGetDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ title: 'Foto-Scan', authorId: 'user1', isTemp: true, importSource: { type: 'photo', fotos: 2 } })
      });

      await deleteRecipe('job1');

      expect(geloescht).toEqual(['importFotos/job1_0', 'importFotos/job1_1']);
    });

    it('ein Fehler beim Löschen der Fotos hält das Verwerfen nicht auf', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      mockWriteBatch.mockReturnValue({ delete: () => {}, commit: async () => { throw new Error('unavailable'); } });
      mockGetDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ authorId: 'user1', isTemp: true, importSource: { type: 'photo', fotos: 1 } })
      });

      await deleteRecipe('job1');

      expect(mockUpdateDoc).toHaveBeenCalledWith('users/user1', { recipe_count: { __increment: -1 } });
      consoleSpy.mockRestore();
    });

    it('should not update recipe_count when recipe has no authorId', async () => {
      mockGetDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ title: 'Test Recipe' })
      });

      await deleteRecipe('recipe1');

      expect(mockUpdateDoc).not.toHaveBeenCalled();
      expect(mockDeleteDoc).toHaveBeenCalled();
    });

    it('should still delete recipe document when recipe does not exist', async () => {
      mockGetDoc.mockResolvedValue({ exists: () => false });

      await deleteRecipe('recipe1');

      expect(mockUpdateDoc).not.toHaveBeenCalled();
      expect(mockDeleteDoc).toHaveBeenCalledWith('recipes/recipe1');
    });
  });

  describe('initializeRecipeCounts', () => {
    it('should set recipe_count for each user based on existing recipes', async () => {
      const mockRecipes = [
        { id: 'r1', authorId: 'user1' },
        { id: 'r2', authorId: 'user1' },
        { id: 'r3', authorId: 'user2' }
      ];
      const mockUsers = [
        { id: 'user1' },
        { id: 'user2' },
        { id: 'user3' }
      ];

      mockGetDocs
        .mockResolvedValueOnce(createMockSnapshot(mockRecipes))
        .mockResolvedValueOnce(createMockSnapshot(mockUsers));

      await initializeRecipeCounts();

      expect(mockUpdateDoc).toHaveBeenCalledWith('users/user1', { recipe_count: 2 });
      expect(mockUpdateDoc).toHaveBeenCalledWith('users/user2', { recipe_count: 1 });
      expect(mockUpdateDoc).toHaveBeenCalledWith('users/user3', { recipe_count: 0 });
    });

    it('should set recipe_count to 0 for users with no recipes', async () => {
      const mockRecipes = [];
      const mockUsers = [{ id: 'user1' }];

      mockGetDocs
        .mockResolvedValueOnce(createMockSnapshot(mockRecipes))
        .mockResolvedValueOnce(createMockSnapshot(mockUsers));

      await initializeRecipeCounts();

      expect(mockUpdateDoc).toHaveBeenCalledWith('users/user1', { recipe_count: 0 });
    });

    it('writes only users whose recipe_count differs and returns their number', async () => {
      const mockRecipes = [
        { id: 'r1', authorId: 'user1' },
        { id: 'r2', authorId: 'user2' }
      ];
      const mockUsers = [
        { id: 'user1', recipe_count: 1 },
        { id: 'user2', recipe_count: 5 },
        { id: 'user3', recipe_count: 0 }
      ];

      mockGetDocs
        .mockResolvedValueOnce(createMockSnapshot(mockRecipes))
        .mockResolvedValueOnce(createMockSnapshot(mockUsers));

      await expect(initializeRecipeCounts()).resolves.toBe(1);

      expect(mockUpdateDoc).toHaveBeenCalledTimes(1);
      expect(mockUpdateDoc).toHaveBeenCalledWith('users/user2', { recipe_count: 1 });
    });

    it('should throw on Firestore error', async () => {
      mockGetDocs.mockRejectedValue(new Error('Firestore error'));
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      await expect(initializeRecipeCounts()).rejects.toThrow('Firestore error');

      consoleSpy.mockRestore();
    });
  });

  describe('updateRecipe', () => {
    it('should update recipe counts when author changes', async () => {
      await updateRecipe('recipe1', { title: 'Test', authorId: 'user2' }, 'user1');

      expect(mockUpdateDoc).toHaveBeenCalledTimes(3);
      expect(mockUpdateDoc).toHaveBeenCalledWith(
        'users/user1',
        { recipe_count: { __increment: -1 } }
      );
      expect(mockUpdateDoc).toHaveBeenCalledWith(
        'users/user2',
        { recipe_count: { __increment: 1 } }
      );
    });

    it('should not update recipe counts when author has not changed', async () => {
      await updateRecipe('recipe1', { title: 'Test', authorId: 'user1' }, 'user1');

      // Only the recipe document itself should be updated (no user count updates)
      expect(mockUpdateDoc).toHaveBeenCalledTimes(1);
      expect(mockUpdateDoc).not.toHaveBeenCalledWith('users/user1', expect.anything());
    });

    it('should not update recipe counts when no previousAuthorId is provided', async () => {
      await updateRecipe('recipe1', { title: 'Test', authorId: 'user2' });

      expect(mockUpdateDoc).toHaveBeenCalledTimes(1);
      expect(mockUpdateDoc).not.toHaveBeenCalledWith('users/user2', expect.anything());
    });

    it('should not update recipe counts when new authorId is missing from updates', async () => {
      await updateRecipe('recipe1', { title: 'Test' }, 'user1');

      expect(mockUpdateDoc).toHaveBeenCalledTimes(1);
      expect(mockUpdateDoc).not.toHaveBeenCalledWith('users/user1', expect.anything());
    });

    it('should succeed even if recipe count update after author change fails', async () => {
      mockUpdateDoc
        .mockResolvedValueOnce(undefined) // main recipe update succeeds
        .mockRejectedValueOnce(new Error('Permission denied')); // count update fails
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      // Should not throw - the recipe was already saved, counts are secondary
      await expect(
        updateRecipe('recipe1', { title: 'Test', authorId: 'user2' }, 'user1')
      ).resolves.toBeUndefined();
      expect(consoleSpy).toHaveBeenCalledWith(
        'Error updating recipe counts after author change:',
        expect.any(Error)
      );

      consoleSpy.mockRestore();
    });
  });
});

describe('Recipe Firestore - Share Functionality', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuth.currentUser = { uid: 'user-1' };
    mockDoc.mockImplementation((_db, ...path) => path.join('/'));
    mockUpdateDoc.mockResolvedValue(undefined);
    mockGetDocs.mockResolvedValue({ empty: true, docs: [] });
    // Ensure deleteField mock is set up
    mockDeleteField.mockReturnValue({ __deleteField: true });
  });

  describe('getRecipeByShareId', () => {
    it('should use callable function for anonymous users', async () => {
      mockAuth.currentUser = null;
      const callable = jest.fn().mockResolvedValue({
        data: { recipe: { id: 'recipe-callable', title: 'Shared Callable Recipe' } }
      });
      mockHttpsCallable.mockReturnValue(callable);

      const result = await getRecipeByShareId('test-share-id');

      expect(mockHttpsCallable).toHaveBeenCalledWith(mockFunctions, 'getSharedRecipeByShareId');
      expect(callable).toHaveBeenCalledWith({ shareId: 'test-share-id' });
      expect(result).toEqual({ id: 'recipe-callable', title: 'Shared Callable Recipe' });
      expect(mockGetDocs).not.toHaveBeenCalled();
    });

    it('should return null on callable not-found error for anonymous users', async () => {
      mockAuth.currentUser = null;
      const callable = jest.fn().mockRejectedValue({ code: 'functions/not-found' });
      mockHttpsCallable.mockReturnValue(callable);

      const result = await getRecipeByShareId('missing-share-id');

      expect(result).toBeNull();
    });

    it('should return the recipe with a matching shareId', async () => {
      const mockRecipeDoc = {
        id: 'recipe-shared',
        data: () => ({ title: 'Shared Recipe', shareId: 'test-share-id' })
      };
      mockGetDocs.mockResolvedValue({
        empty: false,
        docs: [mockRecipeDoc]
      });

      const result = await getRecipeByShareId('test-share-id');

      expect(result).toEqual({ id: 'recipe-shared', title: 'Shared Recipe', shareId: 'test-share-id' });
    });

    it('should return null when no recipe with given shareId exists', async () => {
      mockGetDocs.mockResolvedValue({ empty: true, docs: [] });

      const result = await getRecipeByShareId('nonexistent-id');

      expect(result).toBeNull();
    });

    it('should return null on Firestore error', async () => {
      mockGetDocs.mockRejectedValue(new Error('Firestore error'));
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      const result = await getRecipeByShareId('some-id');

      expect(result).toBeNull();
      consoleSpy.mockRestore();
    });
  });

  describe('getRecipesByIds', () => {
    it('should use callable for anonymous users when shareId context exists', async () => {
      mockAuth.currentUser = null;
      const callable = jest.fn().mockResolvedValue({
        data: { recipes: [{ id: 'r1', title: 'Recipe 1' }] }
      });
      mockHttpsCallable.mockReturnValue(callable);

      const result = await getRecipesByIds(['r1', 'r2'], { shareId: 'share-id-1' });

      expect(mockHttpsCallable).toHaveBeenCalledWith(mockFunctions, 'getSharedRecipesByIds');
      expect(callable).toHaveBeenCalledWith({ shareId: 'share-id-1', recipeIds: ['r1', 'r2'] });
      expect(result).toEqual([{ id: 'r1', title: 'Recipe 1' }]);
      expect(mockGetDoc).not.toHaveBeenCalled();
    });

    it('should keep direct getDoc path for authenticated users', async () => {
      mockAuth.currentUser = { uid: 'user-1' };
      mockGetDoc.mockResolvedValueOnce({
        exists: () => true,
        id: 'recipe-1',
        data: () => ({ title: 'Recipe 1' })
      });

      const result = await getRecipesByIds(['recipe-1'], { shareId: 'share-id-1' });

      expect(result).toEqual([{ id: 'recipe-1', title: 'Recipe 1' }]);
      expect(mockHttpsCallable).not.toHaveBeenCalled();
      expect(mockGetDoc).toHaveBeenCalled();
    });
  });

  // Verlinkte Rezepte der Freigabe-Seite: Was der Link mit freigibt, entscheidet die Function,
  // deshalb auch für angemeldete Mitglieder kein direkter Lesezugriff.
  describe('getSharedLinkedRecipes', () => {
    it.each([
      ['Gast (abgemeldet)', null],
      ['angemeldetes Mitglied', { uid: 'user-1' }],
    ])('lädt über die Callable: %s', async (_name, user) => {
      mockAuth.currentUser = user;
      const callable = jest.fn().mockResolvedValue({
        data: { recipes: [{ id: 'teig', title: 'Pizzateig' }] }
      });
      mockHttpsCallable.mockReturnValue(callable);

      const result = await getSharedLinkedRecipes('share-id-1');

      expect(mockHttpsCallable).toHaveBeenCalledWith(mockFunctions, 'getSharedLinkedRecipes');
      expect(callable).toHaveBeenCalledWith({ shareId: 'share-id-1' });
      expect(result).toEqual([{ id: 'teig', title: 'Pizzateig' }]);
      expect(mockGetDoc).not.toHaveBeenCalled();
      expect(mockGetDocs).not.toHaveBeenCalled();
    });

    it('gibt bei einem Fehler eine leere Liste zurück', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      mockHttpsCallable.mockReturnValue(jest.fn().mockRejectedValue({ code: 'functions/internal' }));

      await expect(getSharedLinkedRecipes('share-id-1')).resolves.toEqual([]);
      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });

    it('meldet einen unbekannten Link nicht als Fehler und gibt eine leere Liste zurück', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      mockHttpsCallable.mockReturnValue(jest.fn().mockRejectedValue({ code: 'functions/not-found' }));

      await expect(getSharedLinkedRecipes('share-id-1')).resolves.toEqual([]);
      expect(consoleSpy).not.toHaveBeenCalled();
      consoleSpy.mockRestore();
    });

    it('gibt bei einer unerwarteten Antwort eine leere Liste zurück', async () => {
      mockHttpsCallable.mockReturnValue(jest.fn().mockResolvedValue({ data: {} }));

      await expect(getSharedLinkedRecipes('share-id-1')).resolves.toEqual([]);
    });
  });

  describe('enableRecipeSharing', () => {
    beforeEach(() => {
      // setupTests.js stellt ein echtes crypto.randomUUID bereit; hier ein fester Wert.
      jest.spyOn(global.crypto, 'randomUUID').mockReturnValue('mock-uuid-1234-5678-abcd-efghijklmnop');
    });

    it('should call updateDoc with a shareId and return it', async () => {
      const shareId = await enableRecipeSharing('recipe1');

      expect(shareId).toBe('mock-uuid-1234-5678-abcd-efghijklmnop');
      expect(mockUpdateDoc).toHaveBeenCalled();
    });
  });

  describe('disableRecipeSharing', () => {
    it('should call updateDoc to remove the shareId field from the recipe', async () => {
      await disableRecipeSharing('recipe1');

      expect(mockUpdateDoc).toHaveBeenCalledWith(
        'recipes/recipe1',
        expect.objectContaining({ shareId: expect.anything() })
      );
      expect(mockDeleteField).toHaveBeenCalled();
    });
  });
});

describe('anonymous guests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuth = { currentUser: { uid: 'guest-1', isAnonymous: true } };
  });

  afterEach(() => {
    mockAuth = { currentUser: { uid: 'user-1' } };
  });

  test('loadGuestRecipes loads via the Cloud Function and drops pending imports', async () => {
    const callable = jest.fn().mockResolvedValue({
      data: { recipes: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B', isTemp: true }] }
    });
    mockHttpsCallable.mockReturnValue(callable);
    const { loadGuestRecipes } = require('./recipeFirestore');

    const result = await new Promise((resolve) => loadGuestRecipes(resolve));

    expect(mockHttpsCallable).toHaveBeenCalledWith(expect.anything(), 'getGuestRecipes');
    expect(result).toEqual([{ id: 'a', title: 'A' }]);
    expect(mockOnSnapshot).not.toHaveBeenCalled();
  });

  test('loadGuestRecipes returns an empty list when the function fails', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    mockHttpsCallable.mockReturnValue(jest.fn().mockRejectedValue(new Error('boom')));
    const { loadGuestRecipes } = require('./recipeFirestore');

    const result = await new Promise((resolve) => loadGuestRecipes(resolve));

    expect(result).toEqual([]);
    spy.mockRestore();
  });

  test('loadGuestRecipes ignores a response arriving after cancel', async () => {
    let resolveCall;
    mockHttpsCallable.mockReturnValue(() => new Promise((resolve) => { resolveCall = resolve; }));
    const { loadGuestRecipes } = require('./recipeFirestore');
    const callback = jest.fn();

    const cancel = loadGuestRecipes(callback);
    cancel();
    resolveCall({ data: { recipes: [{ id: 'a' }] } });
    await Promise.resolve();

    expect(callback).not.toHaveBeenCalled();
  });

  test('getRecipeByShareId uses the Cloud Function for a guest instead of querying Firestore', async () => {
    mockHttpsCallable.mockReturnValue(jest.fn().mockResolvedValue({ data: { recipe: { id: 'r1' } } }));
    const { getRecipeByShareId } = require('./recipeFirestore');

    const recipe = await getRecipeByShareId('share-1');

    expect(recipe).toEqual({ id: 'r1' });
    expect(mockGetDocs).not.toHaveBeenCalled();
  });

  test('getRecipesByIds uses the Cloud Function for a guest with a shareId', async () => {
    mockHttpsCallable.mockReturnValue(jest.fn().mockResolvedValue({ data: { recipes: [{ id: 'r1' }] } }));
    const { getRecipesByIds } = require('./recipeFirestore');

    const recipes = await getRecipesByIds(['r1'], { shareId: 'share-1' });

    expect(recipes).toEqual([{ id: 'r1' }]);
    expect(mockGetDoc).not.toHaveBeenCalled();
  });
});

describe('importFelderZumLoeschen', () => {
  const { importFelderZumLoeschen } = require('./recipeFirestore');
  const GELOESCHT = { __deleteField: true };

  beforeEach(() => {
    mockDeleteField.mockReturnValue(GELOESCHT);
  });

  test('Bestätigen eines Imports löscht isTemp, kulinarikVorschlag und importSource', () => {
    expect(importFelderZumLoeschen({
      id: 'r1',
      isTemp: true,
      kulinarikVorschlag: ['Italienisch'],
      importSource: { type: 'photo', images: ['data:image/jpeg;base64,x'] },
    })).toEqual({ isTemp: GELOESCHT, kulinarikVorschlag: GELOESCHT, importSource: GELOESCHT });
  });

  test('ein älteres bestätigtes Rezept verliert beim Bearbeiten nur importSource', () => {
    expect(importFelderZumLoeschen({ id: 'r1', importSource: { type: 'web', url: 'https://example.com' } }))
      .toEqual({ importSource: GELOESCHT });
  });

  test('ohne Importfelder wird nichts gelöscht', () => {
    expect(importFelderZumLoeschen({ id: 'r1', title: 'Dal' })).toEqual({});
    expect(importFelderZumLoeschen(null)).toEqual({});
  });
});

describe('geleerteFelderZumLoeschen', () => {
  const { geleerteFelderZumLoeschen } = require('./recipeFirestore');
  const GELOESCHT = { __deleteField: true };
  const VORHER = {
    id: 'r1', title: 'Dal', portionen: 4, kochdauer: 30, sourceUrl: 'https://example.com/dal',
    notizen: 'Linsen vorher nicht einweichen.',
  };
  // So liefert das Formular ein geleertes Feld: portionen, kochdauer und notizen als undefined, sourceUrl gar nicht
  const geleert = (feld) => {
    const daten = { ...VORHER };
    if (feld === 'sourceUrl') delete daten.sourceUrl;
    else daten[feld] = undefined;
    return daten;
  };

  beforeEach(() => {
    mockDeleteField.mockReturnValue(GELOESCHT);
  });

  describe.each(['portionen', 'kochdauer', 'sourceUrl', 'notizen'])('%s', (feld) => {
    test('geleert: wird gelöscht', () => {
      expect(geleerteFelderZumLoeschen(VORHER, geleert(feld))).toEqual({ [feld]: GELOESCHT });
    });

    test('unverändert: nichts zu löschen', () => {
      expect(geleerteFelderZumLoeschen(VORHER, { ...VORHER })).toEqual({});
    });

    test('geändert: nichts zu löschen, der neue Wert steht in den Formulardaten', () => {
      const geaendert = {
        portionen: 6, kochdauer: 45, sourceUrl: 'https://example.com/anders', notizen: 'Mit Kokosmilch.',
      };
      expect(geleerteFelderZumLoeschen(VORHER, { ...VORHER, [feld]: geaendert[feld] })).toEqual({});
    });
  });

  test('leerer Text und null gelten als geleert', () => {
    expect(geleerteFelderZumLoeschen(VORHER, { ...VORHER, sourceUrl: '', kochdauer: null }))
      .toEqual({ sourceUrl: GELOESCHT, kochdauer: GELOESCHT });
  });

  test('alle vier geleert', () => {
    expect(geleerteFelderZumLoeschen(VORHER, {
      id: 'r1', title: 'Dal', portionen: undefined, kochdauer: undefined, notizen: undefined,
    }))
      .toEqual({ portionen: GELOESCHT, kochdauer: GELOESCHT, sourceUrl: GELOESCHT, notizen: GELOESCHT });
  });

  test('vorher nicht gesetzt: nichts zu löschen', () => {
    expect(geleerteFelderZumLoeschen({ id: 'r1', title: 'Dal', sourceUrl: '' }, { title: 'Dal' })).toEqual({});
    expect(geleerteFelderZumLoeschen(null, {})).toEqual({});
  });

  test('0 Portionen gelten als gesetzt', () => {
    expect(geleerteFelderZumLoeschen({ portionen: 0 }, {})).toEqual({ portionen: GELOESCHT });
    expect(geleerteFelderZumLoeschen({ portionen: 4 }, { portionen: 0 })).toEqual({});
  });

  test('andere Felder sind nicht betroffen', () => {
    expect(geleerteFelderZumLoeschen({ ...VORHER, schwierigkeit: 3, kulinarik: ['Indisch'] }, { ...VORHER }))
      .toEqual({});
  });
});

describe('aktualisiereOffenenImport (Tech-Check F26)', () => {
  const { aktualisiereOffenenImport } = require('./recipeFirestore');
  let gespeichert;
  let geschrieben;
  let geloescht;

  // Eine Transaktion, die das Dokument `gespeichert` liest (null = gibt es nicht)
  beforeEach(() => {
    geschrieben = [];
    geloescht = [];
    jest.requireMock('./firestoreUtils').removeUndefinedFields.mockImplementation((obj) => obj);
    jest.requireMock('firebase/firestore').serverTimestamp.mockReturnValue('mock-timestamp');
    mockDoc.mockImplementation((db, collection, id) => ({ collection, id }));
    mockRunTransaction.mockImplementation(async (db, fn) => fn({
      get: async () => ({ exists: () => gespeichert !== null, data: () => gespeichert }),
      update: (ref, daten) => geschrieben.push({ ref, daten }),
      delete: (ref) => geloescht.push(ref),
    }));
  });

  test('mit dem Ergebnis gehen die Fotos des Imports, bei Fortschritt und Fehler bleiben sie (Tech-Check S44)', async () => {
    gespeichert = { isTemp: true, importStatus: 'processing', importSource: { type: 'photo', fotos: 2 } };
    await aktualisiereOffenenImport('job1', { importProgress: 40 });
    await aktualisiereOffenenImport('job1', { importStatus: 'error', importError: 'Zeitüberschreitung' });
    expect(geloescht).toEqual([]);
    await aktualisiereOffenenImport('job1', { title: 'Warmer Brie', isTemp: true }, { nurLaufend: false });
    expect(geloescht).toEqual([{ collection: 'importFotos', id: 'job1_0' }, { collection: 'importFotos', id: 'job1_1' }]);
  });

  test('schreibt in einen laufenden Job, mit updatedAt wie updateRecipe', async () => {
    gespeichert = { isTemp: true, importStatus: 'processing' };
    await expect(aktualisiereOffenenImport('job1', { importProgress: 40 })).resolves.toBe(true);
    expect(geschrieben).toEqual([{
      ref: { collection: 'recipes', id: 'job1' },
      daten: { importProgress: 40, updatedAt: 'mock-timestamp' },
    }]);
  });

  test('ein später Fehler landet nicht im bestätigten Rezept', async () => {
    gespeichert = { title: 'Warmer Brie', ingredients: ['Brie'] };
    await expect(aktualisiereOffenenImport('job1', { importStatus: 'error', importError: 'abgebrochen' }))
      .resolves.toBe(false);
    expect(geschrieben).toEqual([]);
  });

  test('ein später Erfolg setzt ein bestätigtes Rezept nicht auf isTemp zurück', async () => {
    gespeichert = { title: 'Warmer Brie', ingredients: ['Brie'] };
    await expect(aktualisiereOffenenImport('job1', { title: 'KI-Ergebnis', isTemp: true }, { nurLaufend: false }))
      .resolves.toBe(false);
    expect(geschrieben).toEqual([]);
  });

  test('ein später Fehler macht ein Server-Ergebnis nicht zum gescheiterten Job', async () => {
    gespeichert = { isTemp: true, title: 'Vom Server' };
    await expect(aktualisiereOffenenImport('job1', { importStatus: 'error' })).resolves.toBe(false);
    expect(geschrieben).toEqual([]);
  });

  test('das Ergebnis aus dem Browser ergänzt ein unbestätigtes Server-Ergebnis', async () => {
    gespeichert = { isTemp: true, title: 'Vom Server' };
    await expect(aktualisiereOffenenImport('job1', { sourceUrl: 'https://example.test/rezept' }, { nurLaufend: false }))
      .resolves.toBe(true);
    expect(geschrieben[0].daten.sourceUrl).toBe('https://example.test/rezept');
  });

  test('ein verworfener Job (kein Dokument) wird nicht geschrieben', async () => {
    gespeichert = null;
    await expect(aktualisiereOffenenImport('job1', { importHeartbeatAt: 1 })).resolves.toBe(false);
    expect(geschrieben).toEqual([]);
  });
});

describe('saveRecipeMiseZeile (Abendplaner, Paket H)', () => {
  const { saveRecipeMiseZeile } = require('./recipeFirestore');
  beforeEach(() => {
    mockUpdateDoc.mockReset();
    mockUpdateDoc.mockResolvedValue();
    mockDeleteField.mockReturnValue({ __deleteField: true });
  });

  test('schreibt nur diese Zeile, auch mit Punkt und Schrägstrich im Schlüssel, und lässt updatedAt stehen', async () => {
    await saveRecipeMiseZeile('r1', 'zutat|mehl typ 405 / ca. 1.5', { text: 'Mehl' });
    expect(mockUpdateDoc.mock.calls[0].slice(1)).toEqual([{ teile: ['miseZeilen', 'zutat|mehl typ 405 / ca. 1.5'] }, { text: 'Mehl' }]);
  });

  test('ohne Eintrag verschwindet das Feld wieder', async () => {
    await saveRecipeMiseZeile('r1', 'zutat|salz', null);
    expect(mockUpdateDoc.mock.calls[0].slice(1)).toEqual([{ teile: ['miseZeilen', 'zutat|salz'] }, { __deleteField: true }]);
  });

  test('ein Fehler kommt beim Aufrufer an', async () => {
    mockUpdateDoc.mockRejectedValue(new Error('weg'));
    await expect(saveRecipeMiseZeile('r1', 'zutat|salz', null)).rejects.toThrow('weg');
  });
});

// Tech-Check P34, PR 2a: Rezepte ohne image und images zeigen ihr Kategoriebild. Besucher ohne
// Anmeldung (Freigabelinks) bekommen es mit der Function-Antwort, Gäste (anonym angemeldet)
// lesen categoryImages selbst wie bisher die Detailansicht.
jest.mock('firebase/auth', () => ({ onAuthStateChanged: () => () => {} }));

describe('Kategoriebilder für Teilen und Gastansicht', () => {
  const { rezeptHauptbildUrl, bekannteKategorieBilder, ladeKategorieBilder, _kategorieBilderFuerTests } = require('./rezeptBilder');
  const KUCHEN = { id: 'kat-kuchen', image: 'data:image/png;base64,S1VDSEVO', categories: ['Kuchen'], order: 0 };
  const ohneBild = { id: 'r1', title: 'Apfelkuchen', speisekategorie: ['Kuchen'] };

  beforeEach(() => {
    jest.clearAllMocks();
    _kategorieBilderFuerTests();
    mockAuth = { currentUser: null };
  });

  afterEach(() => {
    mockAuth = { currentUser: { uid: 'user-1' } };
  });

  test('Freigabelink ohne Anmeldung: Rezept und Kategoriebild kommen aus der Function', async () => {
    mockHttpsCallable.mockReturnValue(jest.fn().mockResolvedValue({
      data: { recipe: ohneBild, kategorieBilder: [KUCHEN] },
    }));

    const recipe = await getRecipeByShareId('share-1');

    expect(recipe).toEqual(ohneBild);
    expect(rezeptHauptbildUrl(recipe)).toBe(KUCHEN.image);
    expect(mockGetDocs).not.toHaveBeenCalled();
  });

  test('geteiltes Menü und verlinkte Rezepte übernehmen die Kategoriebilder ebenso', async () => {
    const SUPPE = { id: 'kat-suppe', image: 'data:image/png;base64,U1VQUEU=', categories: ['Suppe'], order: 1 };
    mockHttpsCallable.mockReturnValueOnce(jest.fn().mockResolvedValue({
      data: { recipes: [ohneBild], kategorieBilder: [KUCHEN] },
    }));
    mockHttpsCallable.mockReturnValueOnce(jest.fn().mockResolvedValue({
      data: { recipes: [{ id: 'r2', speisekategorie: 'Suppe' }], kategorieBilder: [SUPPE] },
    }));

    const [menueRezept] = await getRecipesByIds(['r1'], { shareId: 'share-1' });
    const [verlinkt] = await getSharedLinkedRecipes('share-1');

    expect(rezeptHauptbildUrl(menueRezept)).toBe(KUCHEN.image);
    expect(rezeptHauptbildUrl(verlinkt)).toBe(SUPPE.image);
    expect(bekannteKategorieBilder().map((b) => b.id)).toEqual(['kat-kuchen', 'kat-suppe']);
  });

  test('Antwort ohne kategorieBilder (alle Rezepte mit eigenem Bild) ändert nichts', async () => {
    mockHttpsCallable.mockReturnValue(jest.fn().mockResolvedValue({
      data: { recipe: { id: 'r3', image: 'https://example.com/eigen.jpg' } },
    }));

    const recipe = await getRecipeByShareId('share-1');

    expect(rezeptHauptbildUrl(recipe)).toBe('https://example.com/eigen.jpg');
    expect(bekannteKategorieBilder()).toEqual([]);
  });

  test('Gastansicht: Rezepte aus getGuestRecipes, Kategoriebilder liest der Gast selbst (einmal)', async () => {
    mockAuth = { currentUser: { uid: 'gast-1', isAnonymous: true } };
    mockHttpsCallable.mockReturnValue(jest.fn().mockResolvedValue({ data: { recipes: [ohneBild] } }));
    mockGetDocs.mockResolvedValue({
      empty: false,
      forEach: (fn) => [KUCHEN].forEach(({ id, ...daten }) => fn({ id, data: () => daten })),
    });
    const { loadGuestRecipes } = require('./recipeFirestore');

    const [gastRezept] = await new Promise((resolve) => loadGuestRecipes(resolve));
    await ladeKategorieBilder();
    await ladeKategorieBilder();

    expect(rezeptHauptbildUrl(gastRezept)).toBe(KUCHEN.image);
    expect(mockGetDocs).toHaveBeenCalledTimes(1);
  });
});
