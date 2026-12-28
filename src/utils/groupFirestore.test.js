/**
 * Group Firestore Utilities Tests
 */

// Mock Firebase
jest.mock('../firebase', () => ({
  db: {}
}));

// Mock Firestore functions
const mockOnSnapshot = jest.fn();
const mockGetDocs = jest.fn();
const mockGetDoc = jest.fn();
const mockAddDoc = jest.fn();
const mockUpdateDoc = jest.fn();
const mockDeleteDoc = jest.fn();
const mockQuery = jest.fn((...args) => args);
const mockWhere = jest.fn((...args) => args);

jest.mock('firebase/firestore', () => ({
  collection: jest.fn(),
  doc: jest.fn(),
  getDoc: (...args) => mockGetDoc(...args),
  getDocs: (...args) => mockGetDocs(...args),
  addDoc: (...args) => mockAddDoc(...args),
  updateDoc: (...args) => mockUpdateDoc(...args),
  deleteDoc: (...args) => mockDeleteDoc(...args),
  onSnapshot: (...args) => mockOnSnapshot(...args),
  query: (...args) => mockQuery(...args),
  where: (...args) => mockWhere(...args),
  serverTimestamp: jest.fn(() => 'mock-timestamp'),
  arrayUnion: jest.fn((...args) => ({ _type: 'arrayUnion', elements: args })),
  arrayRemove: jest.fn((...args) => ({ _type: 'arrayRemove', elements: args })),
  deleteField: jest.fn(() => ({ _type: 'deleteField' })),
  FieldPath: jest.fn(function FieldPath(...segments) { this.segments = segments; })
}));

// Mock Firestore Utils
jest.mock('./firestoreUtils', () => ({
  removeUndefinedFields: jest.fn((obj) => obj)
}));

import {
  subscribeToGroups,
  getGroups,
  addGroup,
  updateGroup,
  deleteGroup,
  getGroup,
  ensurePublicGroup,
  addRecipeToGroup,
  removeRecipeFromGroup,
  removeGroupMember,
  PUBLIC_GROUP_NAME
} from './groupFirestore';

// References to mocked functions (set up implementations in beforeEach)
const { collection: mockCollection, doc: mockDoc } = jest.requireMock('firebase/firestore');
const { removeUndefinedFields: mockRemoveUndefinedFields } = jest.requireMock('./firestoreUtils');

const createMockSnapshot = (groups) => ({
  empty: groups.length === 0,
  docs: groups.map((g) => ({ id: g.id, data: () => { const { id, ...rest } = g; return rest; } })),
  forEach: (callback) => {
    groups.forEach((g) => {
      callback({ id: g.id, data: () => { const { id, ...rest } = g; return rest; } });
    });
  }
});

// Beantwortet eine der drei Sichtbarkeits-Abfragen (type == public, ownerId == uid,
// memberIds array-contains uid) so, wie Firestore es mit den Regeln täte: nur Treffer.
const answerFor = (groups, q) => {
  const [field, op, value] = q[1];
  const matches = groups.filter((g) => (op === 'array-contains'
    ? Array.isArray(g[field]) && g[field].includes(value)
    : g[field] === value));
  return createMockSnapshot(matches);
};

const wireQueries = () => {
  mockCollection.mockReturnValue('groups-ref');
  mockQuery.mockImplementation((...args) => args);
  mockWhere.mockImplementation((...args) => args);
};

describe('groupFirestore - subscribeToGroups', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    wireQueries();
  });

  const subscribeWith = (groups) => {
    mockOnSnapshot.mockImplementation((q, successCallback) => {
      successCallback(answerFor(groups, q));
      return jest.fn();
    });
  };

  it('fragt nie die ganze Collection ab, sondern öffentlich, eigene und Mitgliedschaft (Tech-Check S16)', () => {
    subscribeWith([]);
    subscribeToGroups('user1', () => {});
    expect(mockOnSnapshot.mock.calls.map(([q]) => q[1])).toEqual([
      ['type', '==', 'public'],
      ['ownerId', '==', 'user1'],
      ['memberIds', 'array-contains', 'user1'],
    ]);
  });

  it('should include public groups regardless of user membership', (done) => {
    subscribeWith([
      { id: 'g1', type: 'public', name: PUBLIC_GROUP_NAME, ownerId: null, memberIds: [] },
      { id: 'g2', type: 'private', name: 'Team A', ownerId: 'user2', memberIds: ['user2'] }
    ]);

    subscribeToGroups('user1', (result) => {
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('g1');
      done();
    });
  });

  it('should include groups where user is owner or member, without duplicates', (done) => {
    subscribeWith([
      { id: 'g1', type: 'private', name: 'My Group', ownerId: 'user1', memberIds: ['user1'] },
      { id: 'g2', type: 'private', name: 'Team', ownerId: 'user2', memberIds: ['user2', 'user1'] },
      { id: 'g3', type: 'private', name: 'Other', ownerId: 'user3', memberIds: ['user3'] }
    ]);

    subscribeToGroups('user1', (result) => {
      expect(result.map((g) => g.id).sort()).toEqual(['g1', 'g2']);
      done();
    });
  });

  it('meldet erst, wenn alle drei Abfragen geantwortet haben', () => {
    const callbacks = [];
    mockOnSnapshot.mockImplementation((_q, successCallback) => {
      callbacks.push(successCallback);
      return jest.fn();
    });
    const received = jest.fn();
    subscribeToGroups('user1', received);

    callbacks[0](createMockSnapshot([{ id: 'g1', type: 'public' }]));
    callbacks[1](createMockSnapshot([]));
    expect(received).not.toHaveBeenCalled();
    callbacks[2](createMockSnapshot([]));
    expect(received).toHaveBeenCalledTimes(1);
    expect(received.mock.calls[0][0].map((g) => g.id)).toEqual(['g1']);
  });

  it('beendet alle drei Listener beim Abmelden', () => {
    const unsubscribes = [jest.fn(), jest.fn(), jest.fn()];
    let i = 0;
    mockOnSnapshot.mockImplementation(() => unsubscribes[i++]);
    subscribeToGroups('user1', () => {})();
    unsubscribes.forEach((u) => expect(u).toHaveBeenCalledTimes(1));
  });

  it('should call callback with empty array on error', (done) => {
    mockOnSnapshot.mockImplementation((_q, _successCallback, errorCallback) => {
      errorCallback(new Error('Firestore error'));
      return jest.fn();
    });

    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

    subscribeToGroups('user1', (result) => {
      expect(result).toEqual([]);
      consoleSpy.mockRestore();
      done();
    });
  });

  it('liefert die übrigen Listen weiter, wenn eine Abfrage fehlschlägt', () => {
    mockOnSnapshot.mockImplementation((q, successCallback, errorCallback) => {
      if (q[1][0] === 'memberIds') errorCallback(new Error('denied'));
      else successCallback(createMockSnapshot(q[1][0] === 'type' ? [{ id: 'g1', type: 'public' }] : []));
      return jest.fn();
    });
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
    const received = jest.fn();
    subscribeToGroups('user1', received);
    consoleSpy.mockRestore();
    expect(received).toHaveBeenCalledWith([{ id: 'g1', type: 'public' }]);
  });
});

describe('groupFirestore - getGroups', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    wireQueries();
  });

  it('should return public and user-relevant groups', async () => {
    const groups = [
      { id: 'g1', type: 'public', name: PUBLIC_GROUP_NAME, ownerId: null, memberIds: [] },
      { id: 'g2', type: 'private', name: 'My Group', ownerId: 'user1', memberIds: ['user1'] },
      { id: 'g3', type: 'private', name: 'Other', ownerId: 'user2', memberIds: ['user2'] }
    ];
    mockGetDocs.mockImplementation(async (q) => answerFor(groups, q));

    const result = await getGroups('user1');
    expect(result.map((g) => g.id).sort()).toEqual(['g1', 'g2']);
  });

  it('should return empty array on error', async () => {
    mockGetDocs.mockRejectedValue(new Error('Firestore error'));
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

    const result = await getGroups('user1');
    expect(result).toEqual([]);
    consoleSpy.mockRestore();
  });
});

describe('groupFirestore - addGroup', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCollection.mockReturnValue('mock-collection-ref');
    mockRemoveUndefinedFields.mockImplementation((obj) => obj);
    mockAddDoc.mockResolvedValue({ id: 'new-group-id' });
  });

  it('should always include ownerId in memberIds', async () => {
    // ownerId not in the provided list
    const groupData = { name: 'Test Group', memberIds: ['user2', 'user3'], memberRoles: {} };
    const result = await addGroup(groupData, 'user1');

    expect(mockAddDoc).toHaveBeenCalledWith(
      'mock-collection-ref',
      expect.objectContaining({
        type: 'private',
        name: 'Test Group',
        ownerId: 'user1',
        memberIds: ['user1', 'user2', 'user3']
      })
    );
    expect(result.id).toBe('new-group-id');
  });

  it('should default memberIds to [ownerId] when not provided', async () => {
    const groupData = { name: 'Solo Group' };
    await addGroup(groupData, 'user1');

    expect(mockAddDoc).toHaveBeenCalledWith(
      'mock-collection-ref',
      expect.objectContaining({ memberIds: ['user1'] })
    );
  });

  it('should throw on Firestore error', async () => {
    mockAddDoc.mockRejectedValue(new Error('Firestore error'));
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

    await expect(addGroup({ name: 'Fail' }, 'user1')).rejects.toThrow('Firestore error');
    consoleSpy.mockRestore();
  });
});

describe('groupFirestore - updateGroup', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDoc.mockImplementation((_db, ...path) => path.join('/'));
    mockRemoveUndefinedFields.mockImplementation((obj) => obj);
    mockUpdateDoc.mockResolvedValue(undefined);
    jest.requireMock('firebase/firestore').serverTimestamp.mockReturnValue('mock-timestamp');
  });

  it('should call updateDoc with updated fields', async () => {
    await updateGroup('g1', { name: 'Updated Name' });

    expect(mockUpdateDoc).toHaveBeenCalledWith(
      'groups/g1',
      expect.objectContaining({ name: 'Updated Name', updatedAt: 'mock-timestamp' })
    );
  });

  it('should throw on Firestore error', async () => {
    mockUpdateDoc.mockRejectedValue(new Error('Firestore error'));
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

    await expect(updateGroup('g1', { name: 'Fail' })).rejects.toThrow('Firestore error');
    consoleSpy.mockRestore();
  });
});

describe('groupFirestore - deleteGroup', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDoc.mockImplementation((_db, ...path) => path.join('/'));
    mockDeleteDoc.mockResolvedValue(undefined);
  });

  it('should call deleteDoc with the correct reference', async () => {
    await deleteGroup('g1');

    expect(mockDeleteDoc).toHaveBeenCalledWith('groups/g1');
  });

  it('should throw on Firestore error', async () => {
    mockDeleteDoc.mockRejectedValue(new Error('Firestore error'));
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

    await expect(deleteGroup('g1')).rejects.toThrow('Firestore error');
    consoleSpy.mockRestore();
  });
});

describe('groupFirestore - getGroup', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDoc.mockImplementation((_db, ...path) => path.join('/'));
  });

  it('should return the group when it exists', async () => {
    mockGetDoc.mockResolvedValue({
      exists: () => true,
      id: 'g1',
      data: () => ({ name: 'My Group', type: 'private', ownerId: 'user1', memberIds: ['user1'] })
    });

    const result = await getGroup('g1');
    expect(result).toEqual({ id: 'g1', name: 'My Group', type: 'private', ownerId: 'user1', memberIds: ['user1'] });
  });

  it('should return null when group does not exist', async () => {
    mockGetDoc.mockResolvedValue({ exists: () => false });

    const result = await getGroup('nonexistent');
    expect(result).toBeNull();
  });

  it('should return null on error', async () => {
    mockGetDoc.mockRejectedValue(new Error('Firestore error'));
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

    const result = await getGroup('g1');
    expect(result).toBeNull();
    consoleSpy.mockRestore();
  });
});

describe('groupFirestore - ensurePublicGroup', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCollection.mockReturnValue('mock-collection-ref');
    mockRemoveUndefinedFields.mockImplementation((obj) => obj);
    mockAddDoc.mockResolvedValue({ id: 'public-group-id' });
  });

  it('should return existing public group ID if one exists', async () => {
    mockGetDocs.mockResolvedValue({
      empty: false,
      docs: [{ id: 'existing-public-id' }]
    });

    const result = await ensurePublicGroup();
    expect(result).toBe('existing-public-id');
    expect(mockAddDoc).not.toHaveBeenCalled();
  });

  it('should create a new public group if none exists', async () => {
    mockGetDocs.mockResolvedValue({ empty: true, docs: [] });

    const result = await ensurePublicGroup();
    expect(result).toBe('public-group-id');
    expect(mockAddDoc).toHaveBeenCalledWith(
      'mock-collection-ref',
      expect.objectContaining({ type: 'public', name: PUBLIC_GROUP_NAME })
    );
  });
});

describe('groupFirestore - addRecipeToGroup', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDoc.mockImplementation((_db, ...path) => path.join('/'));
    mockUpdateDoc.mockResolvedValue(undefined);
    jest.requireMock('firebase/firestore').serverTimestamp.mockReturnValue('mock-timestamp');
  });

  it('should call updateDoc with arrayUnion for the recipeId', async () => {
    const { arrayUnion: mockArrayUnion } = jest.requireMock('firebase/firestore');
    mockArrayUnion.mockReturnValue({ _type: 'arrayUnion', elements: ['recipe-1'] });

    await addRecipeToGroup('g1', 'recipe-1');

    expect(mockUpdateDoc).toHaveBeenCalledWith(
      'groups/g1',
      expect.objectContaining({ updatedAt: 'mock-timestamp' })
    );
    expect(mockArrayUnion).toHaveBeenCalledWith('recipe-1');
  });

  it('nennt die interaktive Liste, aus der ein Rezept in die Zielliste wandert (Tech-Check S31)', async () => {
    await addRecipeToGroup('ziel', 'recipe-1', { ausListe: 'interaktiv' });
    expect(mockUpdateDoc).toHaveBeenCalledWith('groups/ziel', expect.objectContaining({ uebernommenAus: 'interaktiv' }));

    mockUpdateDoc.mockClear();
    await addRecipeToGroup('g1', 'recipe-1');
    expect(mockUpdateDoc.mock.calls[0][1]).not.toHaveProperty('uebernommenAus');
  });

  it('should throw on Firestore error', async () => {
    mockUpdateDoc.mockRejectedValue(new Error('Firestore error'));
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

    await expect(addRecipeToGroup('g1', 'recipe-1')).rejects.toThrow('Firestore error');
    consoleSpy.mockRestore();
  });
});

describe('groupFirestore - removeRecipeFromGroup', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDoc.mockImplementation((_db, ...path) => path.join('/'));
    mockUpdateDoc.mockResolvedValue(undefined);
    jest.requireMock('firebase/firestore').serverTimestamp.mockReturnValue('mock-timestamp');
  });

  it('should call updateDoc with arrayRemove for the recipeId', async () => {
    const { arrayRemove: mockArrayRemove } = jest.requireMock('firebase/firestore');
    mockArrayRemove.mockReturnValue({ _type: 'arrayRemove', elements: ['recipe-1'] });

    await removeRecipeFromGroup('g1', 'recipe-1');

    expect(mockUpdateDoc).toHaveBeenCalledWith(
      'groups/g1',
      expect.objectContaining({ updatedAt: 'mock-timestamp' })
    );
    expect(mockArrayRemove).toHaveBeenCalledWith('recipe-1');
  });

  it('should throw on Firestore error', async () => {
    mockUpdateDoc.mockRejectedValue(new Error('Firestore error'));
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

    await expect(removeRecipeFromGroup('g1', 'recipe-1')).rejects.toThrow('Firestore error');
    consoleSpy.mockRestore();
  });
});

// Mitglied entfernen läuft erst nach dem Undo-Fenster; zwei kurz hintereinander entfernte
// Mitglieder dürfen sich nicht gegenseitig mit einer veralteten Liste überschreiben.
describe('groupFirestore - removeGroupMember', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDoc.mockImplementation((_db, ...path) => path.join('/'));
    mockUpdateDoc.mockResolvedValue(undefined);
    const firestore = jest.requireMock('firebase/firestore');
    firestore.serverTimestamp.mockReturnValue('mock-timestamp');
    firestore.arrayRemove.mockImplementation((...args) => ({ _type: 'arrayRemove', elements: args }));
    firestore.deleteField.mockImplementation(() => ({ _type: 'deleteField' }));
    firestore.FieldPath.mockImplementation(function FieldPath(...segments) { this.segments = segments; });
  });

  it('entfernt das Mitglied atomar aus memberIds und löscht nur seine Rolle', async () => {
    await removeGroupMember('g1', 'user-2');

    expect(mockUpdateDoc).toHaveBeenCalledTimes(1);
    const [ref, ...fieldsAndValues] = mockUpdateDoc.mock.calls[0];
    expect(ref).toBe('groups/g1');
    expect(fieldsAndValues[0]).toBe('memberIds');
    expect(fieldsAndValues[1]).toEqual({ _type: 'arrayRemove', elements: ['user-2'] });
    expect(fieldsAndValues[2].segments).toEqual(['memberRoles', 'user-2']);
    expect(fieldsAndValues[3]).toEqual({ _type: 'deleteField' });
    expect(fieldsAndValues.slice(4)).toEqual(['updatedAt', 'mock-timestamp']);
  });

  it('gibt Firestore-Fehler weiter', async () => {
    mockUpdateDoc.mockRejectedValue(new Error('Firestore error'));
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

    await expect(removeGroupMember('g1', 'user-2')).rejects.toThrow('Firestore error');
    consoleSpy.mockRestore();
  });
});
