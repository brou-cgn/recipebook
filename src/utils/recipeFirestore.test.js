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
const mockGetCountFromServer = jest.fn();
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
  limit: (anzahl) => ({ limit: anzahl }),
  getCountFromServer: (...args) => mockGetCountFromServer(...args),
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

import { subscribeToRecipes, filterVisibleRecipes, initializeRecipeCounts } from './recipeFirestore';

// Meldung von Firestore: alle Dokumente und was sich seit der letzten geändert hat (Vorgabe: alle neu)
const createMockSnapshot = (recipes, changes = recipes.map((recipe) => ['added', recipe])) => {
  const alsDoc = ({ id, ...rest }) => ({ id, data: () => ({ ...rest }) });
  return {
    docs: recipes.map(alsDoc),
    docChanges: () => changes.map(([type, recipe]) => ({ type, doc: alsDoc(recipe) })),
  };
};

describe('initializeRecipeCounts', () => {
  const nutzer = (id, recipe_count) => ({ id, data: () => ({ recipe_count }) });

  it('lässt den Server zählen und schreibt nur, wo die Zahl nicht stimmt (Tech-Check K3)', async () => {
    const { doc } = jest.requireMock('firebase/firestore');
    doc.mockImplementation((_db, _collection, id) => id);
    mockQuery.mockImplementation((...args) => args);
    mockWhere.mockImplementation((...args) => args);
    mockGetDocs.mockResolvedValue({ docs: [nutzer('anna', 3), nutzer('ben', 1), nutzer('cleo', undefined)] });
    const rezepte = { anna: 3, ben: 2, cleo: 0 };
    mockGetCountFromServer.mockImplementation(async ([, [, , uid]]) => ({ data: () => ({ count: rezepte[uid] }) }));

    await expect(initializeRecipeCounts()).resolves.toBe(2);

    expect(mockGetDocs).toHaveBeenCalledTimes(1); // nur die Nutzer, nicht die Rezepte
    expect(mockUpdateDoc.mock.calls).toEqual([
      ['ben', { recipe_count: 2 }],
      ['cleo', { recipe_count: 0 }],
    ]);
  });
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

    it('lässt unveränderte Rezepte über alle Meldungen dasselbe Objekt (Tech-Check P3)', () => {
      const [suppe, brot, kuchen] = [{ id: '1', title: 'Suppe' }, { id: '2', title: 'Brot' }, { id: '3', title: 'Kuchen' }];
      let melde;
      mockOnSnapshot.mockImplementation((ref, successCallback) => {
        melde = successCallback;
        return jest.fn();
      });
      const callback = jest.fn();
      subscribeToRecipes(callback);

      melde(createMockSnapshot([suppe, brot, kuchen]));
      const [vorher] = callback.mock.calls[0];
      const neuesBrot = { id: '2', title: 'Roggenbrot' };
      melde(createMockSnapshot([suppe, neuesBrot], [['modified', neuesBrot], ['removed', kuchen]]));
      const [nachher] = callback.mock.calls[1];

      expect(nachher).toEqual([suppe, neuesBrot]);
      expect(nachher[0]).toBe(vorher[0]);
      expect(nachher).not.toBe(vorher);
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
});
