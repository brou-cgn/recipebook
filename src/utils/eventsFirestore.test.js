/**
 * Tests for eventsFirestore utilities – custom drinks and guest profiles.
 */

const mockAuth = { currentUser: null };
// Getter: jest.mock wird über die Konstante gehoben, gelesen wird erst beim Aufruf
jest.mock('../firebase', () => ({ db: {}, functions: {}, get auth() { return mockAuth; } }));

const mockAddDoc = jest.fn();
const mockSetDoc = jest.fn();
const mockDeleteDoc = jest.fn();
const mockOnSnapshot = jest.fn();
const mockGetDocs = jest.fn();
const mockServerTimestamp = jest.fn(() => 'mock-ts');
const mockOrderBy = jest.fn((...args) => args);
const mockQuery = jest.fn((...args) => args);
const mockCollection = jest.fn();
const mockCollectionGroup = jest.fn();
const mockDoc = jest.fn();
const mockHttpsCallable = jest.fn();
const mockGuestCallable = jest.fn();

jest.mock('firebase/firestore', () => ({
  collection: (...args) => mockCollection(...args),
  collectionGroup: (...args) => mockCollectionGroup(...args),
  doc: (...args) => mockDoc(...args),
  getDoc: jest.fn(),
  getDocs: (...args) => mockGetDocs(...args),
  addDoc: (...args) => mockAddDoc(...args),
  setDoc: (...args) => mockSetDoc(...args),
  deleteDoc: (...args) => mockDeleteDoc(...args),
  onSnapshot: (...args) => mockOnSnapshot(...args),
  query: (...args) => mockQuery(...args),
  orderBy: (...args) => mockOrderBy(...args),
  limit: (anzahl) => ({ limit: anzahl }),
  serverTimestamp: () => mockServerTimestamp(),
}));

jest.mock('firebase/functions', () => ({
  httpsCallable: (...args) => mockHttpsCallable(...args),
}));

const mockRecoverIfSilent = jest.fn();
jest.mock('./firestoreConnection', () => ({
  bindFirestoreRecoveryTriggers: jest.fn(),
  forgetListener: jest.fn(),
  recoverFirestoreNetworkIfSilent: (...args) => mockRecoverIfSilent(...args),
  recoverFirestoreNetworkThrottled: jest.fn(),
  reportCacheOnlySnapshot: jest.fn(),
  reportServerSnapshot: jest.fn(),
}));

import {
  subscribeToEvent,
  subscribeToCustomDrinks,
  subscribeToAllCustomDrinks,
  getAllCustomDrinks,
  saveCustomDrink,
  deleteCustomDrink,
  subscribeToGuestProfiles,
  saveGuestProfile,
  deleteGuestProfile,
} from './eventsFirestore';

const createSnapshot = (items, { fromCache = false } = {}) => ({
  empty: items.length === 0,
  size: items.length,
  metadata: { fromCache },
  forEach: (cb) =>
    items.forEach((item) => cb({
      id: item.id,
      data: () => { const { id, __ownerId, ...rest } = item; return rest; },
      ref: { parent: { parent: { id: item.__ownerId || 'owner' } } },
    })),
});

describe('subscribeToCustomDrinks', () => {
  beforeEach(() => jest.clearAllMocks());

  it('calls callback with loaded drinks', () => {
    const drinks = [{ id: 'd1', name: 'Craft-Bier', gebindeLiter: 0.33 }];
    mockOnSnapshot.mockImplementation((_ref, _opts, cb) => {
      cb(createSnapshot(drinks));
      return jest.fn();
    });

    const cb = jest.fn();
    subscribeToCustomDrinks('user1', cb);

    expect(cb).toHaveBeenCalledWith([{ id: 'd1', name: 'Craft-Bier', gebindeLiter: 0.33 }]);
  });

  it('does not wipe existing data on error, and retries the listener instead', () => {
    erwarteMeldung('Error subscribing to customDrinks: Error: firestore error');
    jest.useFakeTimers();
    let attempt = 0;
    mockOnSnapshot.mockImplementation((_ref, _opts, successCb, errorCb) => {
      attempt += 1;
      if (attempt === 1) {
        errorCb(new Error('firestore error'));
      } else {
        successCb(createSnapshot([{ id: 'd1', name: 'Craft-Bier' }]));
      }
      return jest.fn();
    });

    const cb = jest.fn();
    subscribeToCustomDrinks('user1', cb);
    expect(cb).not.toHaveBeenCalled();

    jest.runOnlyPendingTimers();
    expect(cb).toHaveBeenCalledWith([{ id: 'd1', name: 'Craft-Bier' }]);

    jest.useRealTimers();
  });

  it('filters out this user\'s own additional-units contributions to someone else\'s drink', () => {
    const drinks = [
      { id: 'd1', name: 'Craft-Bier', einheiten: [] },
      { id: 'd2', extendsOwnerId: 'other-user', einheiten: [{ einheitsgroesse: 0.2 }] },
    ];
    mockOnSnapshot.mockImplementation((_ref, _opts, cb) => {
      cb(createSnapshot(drinks));
      return jest.fn();
    });

    const cb = jest.fn();
    subscribeToCustomDrinks('user1', cb);

    expect(cb).toHaveBeenCalledWith([{ id: 'd1', name: 'Craft-Bier', einheiten: [] }]);
  });
});

describe('subscribeToAllCustomDrinks', () => {
  beforeEach(() => jest.clearAllMocks());

  it('merges another user\'s additional-units addition into the drink it extends', () => {
    const drinks = [
      { id: 'd1', __ownerId: 'u1', name: 'Papas Wein', einheiten: [{ einheitsgroesse: 0.75 }] },
      { id: 'd1', __ownerId: 'u2', extendsOwnerId: 'u1', einheiten: [{ einheitsgroesse: 0.2, einheit: 'Glas' }] },
    ];
    mockOnSnapshot.mockImplementation((_ref, _opts, cb) => {
      cb(createSnapshot(drinks));
      return jest.fn();
    });

    const cb = jest.fn();
    subscribeToAllCustomDrinks(cb);

    expect(cb).toHaveBeenCalledWith([
      {
        id: 'd1',
        name: 'Papas Wein',
        ownerId: 'u1',
        einheiten: [
          { einheitsgroesse: 0.75 },
          { einheitsgroesse: 0.2, einheit: 'Glas', addedByUserId: 'u2' },
        ],
      },
    ]);
  });

  it('does not wipe existing data on error, and retries the listener instead', () => {
    erwarteMeldung('Error subscribing to all customDrinks: Error: firestore error');
    jest.useFakeTimers();
    let attempt = 0;
    mockOnSnapshot.mockImplementation((_ref, _opts, successCb, errorCb) => {
      attempt += 1;
      if (attempt === 1) {
        errorCb(new Error('firestore error'));
      } else {
        successCb(createSnapshot([{ id: 'd1', __ownerId: 'u1', name: 'Craft-Bier', einheiten: [] }]));
      }
      return jest.fn();
    });

    const cb = jest.fn();
    subscribeToAllCustomDrinks(cb);
    expect(cb).not.toHaveBeenCalled();

    jest.runOnlyPendingTimers();
    expect(cb).toHaveBeenCalledWith([{ id: 'd1', ownerId: 'u1', name: 'Craft-Bier', einheiten: [] }]);

    jest.useRealTimers();
  });

  it('does not order the collection-group query by name, since Firestore drops any document missing that field from the results – which would silently exclude every nameless additional-units doc', () => {
    const groupRef = { __marker: 'customDrinks-group' };
    mockCollectionGroup.mockReturnValue(groupRef);
    mockOnSnapshot.mockImplementation((_ref, _opts, cb) => {
      cb(createSnapshot([]));
      return jest.fn();
    });

    subscribeToAllCustomDrinks(jest.fn());

    expect(mockQuery).toHaveBeenCalledWith(groupRef, { limit: expect.any(Number) });
    expect(mockOrderBy).not.toHaveBeenCalled();
    expect(mockOnSnapshot).toHaveBeenCalledWith(mockQuery.mock.results[0].value, { includeMetadataChanges: true }, expect.any(Function), expect.any(Function));
  });

  it('sorts the merged result by name client-side', () => {
    const drinks = [
      { id: 'd2', __ownerId: 'u1', name: 'Wasser', einheiten: [] },
      { id: 'd1', __ownerId: 'u1', name: 'Apfelsaft', einheiten: [] },
    ];
    mockOnSnapshot.mockImplementation((_ref, _opts, cb) => {
      cb(createSnapshot(drinks));
      return jest.fn();
    });

    const cb = jest.fn();
    subscribeToAllCustomDrinks(cb);

    expect(cb.mock.calls[0][0].map((d) => d.name)).toEqual(['Apfelsaft', 'Wasser']);
  });
});

describe('getAllCustomDrinks / getCustomDrinks', () => {
  beforeEach(() => jest.clearAllMocks());

  it('getAllCustomDrinks merges additional-units additions across owners', async () => {
    const drinks = [
      { id: 'd1', __ownerId: 'u1', name: 'Papas Wein', einheiten: [] },
      { id: 'd1', __ownerId: 'u2', extendsOwnerId: 'u1', einheiten: [{ einheitsgroesse: 0.33 }] },
    ];
    mockGetDocs.mockResolvedValue(createSnapshot(drinks));

    const result = await getAllCustomDrinks();

    expect(result).toEqual([
      {
        id: 'd1',
        name: 'Papas Wein',
        ownerId: 'u1',
        einheiten: [{ einheitsgroesse: 0.33, addedByUserId: 'u2' }],
      },
    ]);
  });

  it('getAllCustomDrinks does not order the collection-group query by name, since Firestore drops any document missing that field from the results – which would silently exclude every nameless additional-units doc', async () => {
    const groupRef = { __marker: 'customDrinks-group' };
    mockCollectionGroup.mockReturnValue(groupRef);
    mockGetDocs.mockResolvedValue(createSnapshot([]));

    await getAllCustomDrinks();

    expect(mockQuery).toHaveBeenCalledWith(groupRef, { limit: expect.any(Number) });
    expect(mockOrderBy).not.toHaveBeenCalled();
    expect(mockGetDocs).toHaveBeenCalledWith(mockQuery.mock.results[0].value);
  });

});

describe('saveCustomDrink', () => {
  beforeEach(() => jest.clearAllMocks());

  it('creates a new drink when no drinkId provided', async () => {
    mockAddDoc.mockResolvedValue({ id: 'new-drink-id' });

    const id = await saveCustomDrink('user1', { name: 'Limonade', gebindeLiter: 0.5 });

    expect(mockAddDoc).toHaveBeenCalledTimes(1);
    expect(mockSetDoc).not.toHaveBeenCalled();
    expect(id).toBe('new-drink-id');
  });

  it('updates an existing drink when drinkId provided', async () => {
    mockSetDoc.mockResolvedValue(undefined);

    const id = await saveCustomDrink('user1', { name: 'Limonade', gebindeLiter: 0.5 }, 'existing-id');

    expect(mockSetDoc).toHaveBeenCalledTimes(1);
    expect(mockAddDoc).not.toHaveBeenCalled();
    expect(id).toBe('existing-id');
  });
});

describe('deleteCustomDrink', () => {
  beforeEach(() => jest.clearAllMocks());

  it('deletes the specified drink', async () => {
    mockDeleteDoc.mockResolvedValue(undefined);

    await deleteCustomDrink('user1', 'drink-123');

    expect(mockDeleteDoc).toHaveBeenCalledTimes(1);
  });

  it('throws on Firestore error', async () => {
    erwarteMeldung('Error deleting customDrink: Error: not found');
    mockDeleteDoc.mockRejectedValue(new Error('not found'));

    await expect(deleteCustomDrink('user1', 'drink-xyz')).rejects.toThrow('not found');
  });
});

describe('subscribeWithRetry cache handling', () => {
  beforeEach(() => jest.clearAllMocks());

  it('does not report an empty cache-only snapshot as "no data" – that is the state a resumed iOS PWA starts every new listener in, and it is indistinguishable from a genuinely empty collection', () => {
    mockOnSnapshot.mockImplementation((_ref, _opts, cb) => {
      cb(createSnapshot([], { fromCache: true }));
      return jest.fn();
    });

    const cb = jest.fn();
    subscribeToGuestProfiles('user1', cb);

    expect(cb).not.toHaveBeenCalled();
    expect(mockRecoverIfSilent).toHaveBeenCalled();
  });

  it('delivers the empty result once the server confirms it, so a user who really has no guests is not stuck loading', () => {
    let emit;
    mockOnSnapshot.mockImplementation((_ref, _opts, cb) => {
      emit = cb;
      cb(createSnapshot([], { fromCache: true }));
      return jest.fn();
    });

    const cb = jest.fn();
    subscribeToGuestProfiles('user1', cb);
    expect(cb).not.toHaveBeenCalled();

    emit(createSnapshot([], { fromCache: false }));
    expect(cb).toHaveBeenCalledWith([]);
  });

  it('still delivers non-empty cached data, so offline use keeps working', () => {
    mockOnSnapshot.mockImplementation((_ref, _opts, cb) => {
      cb(createSnapshot([{ id: 'g1', vorname: 'Anna', nachname: 'B' }], { fromCache: true }));
      return jest.fn();
    });

    const cb = jest.fn();
    subscribeToGuestProfiles('user1', cb);

    expect(cb).toHaveBeenCalledWith([{ id: 'g1', vorname: 'Anna', nachname: 'B' }]);
  });

  it('subscribes with includeMetadataChanges, without which a cached empty result is never confirmed by the server', () => {
    mockOnSnapshot.mockImplementation(() => jest.fn());
    subscribeToGuestProfiles('user1', jest.fn());

    expect(mockOnSnapshot).toHaveBeenCalledWith(
      undefined,
      { includeMetadataChanges: true },
      expect.any(Function),
      expect.any(Function),
    );
  });

  it('tears the previous listener down before starting a replacement, so a resume cannot leak a second live listener onto the same query', () => {
    erwarteMeldung('Error subscribing to guestProfiles: Error: token refresh');
    jest.useFakeTimers();
    const unsubscribes = [];
    mockOnSnapshot.mockImplementation((_ref, _opts, successCb, errorCb) => {
      const unsub = jest.fn();
      unsubscribes.push(unsub);
      if (unsubscribes.length === 1) errorCb(new Error('token refresh'));
      return unsub;
    });

    subscribeToGuestProfiles('user1', jest.fn());
    jest.runOnlyPendingTimers();
    expect(unsubscribes).toHaveLength(2);

    // A retry has already been consumed; a resume must not start a third
    // listener over the top of the healthy second one.
    document.dispatchEvent(new Event('visibilitychange'));
    expect(unsubscribes).toHaveLength(2);

    jest.useRealTimers();
  });
});

describe('subscribeToGuestProfiles', () => {
  beforeEach(() => jest.clearAllMocks());

  it('calls callback with loaded profiles', () => {
    const profiles = [{ id: 'p1', name: 'Familie', adults: 4, children: 2 }];
    mockOnSnapshot.mockImplementation((_ref, _opts, cb) => {
      cb(createSnapshot(profiles));
      return jest.fn();
    });

    const cb = jest.fn();
    subscribeToGuestProfiles('user1', cb);

    expect(cb).toHaveBeenCalledWith([{ id: 'p1', name: 'Familie', adults: 4, children: 2 }]);
    expect(mockCollection).toHaveBeenCalledWith({}, 'guests', 'user1', 'profiles');
  });

  it('does not wipe existing data on error, and retries the listener instead', () => {
    erwarteMeldung('Error subscribing to guestProfiles: Error: firestore error');
    jest.useFakeTimers();
    let attempt = 0;
    mockOnSnapshot.mockImplementation((_ref, _opts, successCb, errorCb) => {
      attempt += 1;
      if (attempt === 1) {
        errorCb(new Error('firestore error'));
      } else {
        successCb(createSnapshot([{ id: 'p1', name: 'Familie', adults: 4, children: 2 }]));
      }
      return jest.fn();
    });

    const cb = jest.fn();
    subscribeToGuestProfiles('user1', cb);
    expect(cb).not.toHaveBeenCalled();

    jest.runOnlyPendingTimers();
    expect(cb).toHaveBeenCalledWith([{ id: 'p1', name: 'Familie', adults: 4, children: 2 }]);

    jest.useRealTimers();
  });
});

describe('saveGuestProfile', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockHttpsCallable.mockReturnValue(mockGuestCallable);
  });

  it('creates a new profile when no profileId provided', async () => {
    mockGuestCallable.mockResolvedValue({ data: { id: 'new-profile-id' } });

    const id = await saveGuestProfile('user1', { name: 'Familie', adults: 4, children: 2 });

    expect(mockHttpsCallable).toHaveBeenCalledTimes(1);
    expect(mockHttpsCallable).toHaveBeenCalledWith({}, 'manageGuestProfile');
    expect(mockGuestCallable).toHaveBeenCalledWith({
      action: 'create',
      profileId: null,
      profile: { name: 'Familie', adults: 4, children: 2 },
    });
    expect(id).toBe('new-profile-id');
  });

  it('updates an existing profile when profileId provided', async () => {
    mockGuestCallable.mockResolvedValue({ data: { id: 'profile-abc' } });

    const id = await saveGuestProfile('user1', { name: 'Familie', adults: 4, children: 2 }, 'profile-abc');

    expect(mockGuestCallable).toHaveBeenCalledWith({
      action: 'update',
      profileId: 'profile-abc',
      profile: { name: 'Familie', adults: 4, children: 2 },
    });
    expect(id).toBe('profile-abc');
  });
});

describe('deleteGuestProfile', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockHttpsCallable.mockReturnValue(mockGuestCallable);
  });

  it('deletes the specified profile', async () => {
    mockGuestCallable.mockResolvedValue({ data: { id: 'profile-123' } });

    await deleteGuestProfile('user1', 'profile-123');

    expect(mockGuestCallable).toHaveBeenCalledWith({
      action: 'delete',
      profileId: 'profile-123',
    });
  });

  it('throws on Firestore error', async () => {
    erwarteMeldung('Error deleting guestProfile: Error: not found');
    mockGuestCallable.mockRejectedValue(new Error('not found'));

    await expect(deleteGuestProfile('user1', 'profile-xyz')).rejects.toThrow('not found');
  });
});

describe('subscribeWithRetry permission-denied (onPermissionDenied)', () => {
  const verweigert = () => Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });
  const eventSnapshot = { exists: () => true, id: 'event-1', data: () => ({ name: 'Grillfest' }), metadata: { fromCache: false } };
  // Promise-Ketten (Token-Erneuerung) abarbeiten
  const flush = () => new Promise((resolve) => { jest.requireActual('timers').setImmediate(resolve); });

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    mockAuth.currentUser = null;
  });

  afterEach(() => {
    jest.useRealTimers();
    mockAuth.currentUser = null;
  });

  it('gives up for good when the rules refuse even with a fresh token – someone else\'s event behind a menu – so the caller can stop loading', async () => {
    erwarteMeldung('Error subscribing to event: Error: Missing or insufficient permissions.');
    const getIdToken = jest.fn(() => Promise.resolve('frisch'));
    mockAuth.currentUser = { uid: 'leser', getIdToken };
    mockOnSnapshot.mockImplementation((_ref, _opts, _cb, errorCb) => {
      errorCb(verweigert());
      return jest.fn();
    });

    const callback = jest.fn();
    const onPermissionDenied = jest.fn();
    subscribeToEvent('besitzer', 'event-1', callback, { onPermissionDenied });
    expect(onPermissionDenied).not.toHaveBeenCalled();
    await flush();

    expect(getIdToken).toHaveBeenCalledWith(true);
    expect(mockOnSnapshot).toHaveBeenCalledTimes(2);
    expect(onPermissionDenied).toHaveBeenCalledTimes(1);
    expect(onPermissionDenied.mock.calls[0][0].code).toBe('permission-denied');
    expect(callback).not.toHaveBeenCalled();

    // No further attempts: neither by timer nor on resume
    jest.runOnlyPendingTimers();
    window.dispatchEvent(new Event('online'));
    document.dispatchEvent(new Event('visibilitychange'));
    expect(mockOnSnapshot).toHaveBeenCalledTimes(2);
  });

  it('keeps going when the fresh token lets the listener through – the transient mid-refresh case', async () => {
    erwarteMeldung('Error subscribing to event: Error: Missing or insufficient permissions.');
    mockAuth.currentUser = { uid: 'besitzer', getIdToken: jest.fn(() => Promise.resolve('frisch')) };
    let versuch = 0;
    mockOnSnapshot.mockImplementation((_ref, _opts, cb, errorCb) => {
      versuch += 1;
      if (versuch === 1) errorCb(verweigert());
      else cb(eventSnapshot);
      return jest.fn();
    });

    const callback = jest.fn();
    const onPermissionDenied = jest.fn();
    subscribeToEvent('besitzer', 'event-1', callback, { onPermissionDenied });
    await flush();

    expect(callback).toHaveBeenCalledWith({ id: 'event-1', name: 'Grillfest' });
    expect(onPermissionDenied).not.toHaveBeenCalled();
  });

  it('gives up at once when nobody is signed in: a token cannot change the rules\' answer', () => {
    erwarteMeldung('Error subscribing to customDrinks: Error: Missing or insufficient permissions.');
    mockOnSnapshot.mockImplementation((_ref, _opts, _cb, errorCb) => {
      errorCb(verweigert());
      return jest.fn();
    });

    const onPermissionDenied = jest.fn();
    subscribeToCustomDrinks('besitzer', jest.fn(), { onPermissionDenied });

    expect(onPermissionDenied).toHaveBeenCalledTimes(1);
    jest.runOnlyPendingTimers();
    expect(mockOnSnapshot).toHaveBeenCalledTimes(1);
  });

  it('retries a permission-denied after data was delivered – the token expired while the app was in the background', () => {
    erwarteMeldung('Error subscribing to event: Error: Missing or insufficient permissions.');
    mockAuth.currentUser = { uid: 'besitzer', getIdToken: jest.fn(() => Promise.resolve('frisch')) };
    let versuch = 0;
    let fehler;
    mockOnSnapshot.mockImplementation((_ref, _opts, cb, errorCb) => {
      versuch += 1;
      if (versuch === 1) {
        cb(eventSnapshot);
        fehler = errorCb;
      } else {
        cb(eventSnapshot);
      }
      return jest.fn();
    });

    const callback = jest.fn();
    const onPermissionDenied = jest.fn();
    subscribeToEvent('besitzer', 'event-1', callback, { onPermissionDenied });
    fehler(verweigert());
    jest.runOnlyPendingTimers();

    expect(mockOnSnapshot).toHaveBeenCalledTimes(2);
    expect(callback).toHaveBeenCalledTimes(2);
    expect(onPermissionDenied).not.toHaveBeenCalled();
    expect(mockAuth.currentUser.getIdToken).not.toHaveBeenCalled();
  });

  it('retries when the token refresh itself fails (offline): it cannot tell, so it treats it as transient', async () => {
    erwarteMeldung('Error subscribing to event: Error: Missing or insufficient permissions.');
    mockAuth.currentUser = { uid: 'leser', getIdToken: jest.fn(() => Promise.reject(new Error('offline'))) };
    mockOnSnapshot.mockImplementation((_ref, _opts, _cb, errorCb) => {
      errorCb(verweigert());
      return jest.fn();
    });

    const onPermissionDenied = jest.fn();
    subscribeToEvent('besitzer', 'event-1', jest.fn(), { onPermissionDenied });
    await flush();
    expect(onPermissionDenied).not.toHaveBeenCalled();

    jest.runOnlyPendingTimers();
    expect(mockOnSnapshot).toHaveBeenCalledTimes(2);
  });

  it('retries other errors as before, even with the callback', () => {
    erwarteMeldung('Error subscribing to event: Error: unavailable');
    mockAuth.currentUser = { uid: 'besitzer', getIdToken: jest.fn() };
    mockOnSnapshot.mockImplementation((_ref, _opts, _cb, errorCb) => {
      errorCb(Object.assign(new Error('unavailable'), { code: 'unavailable' }));
      return jest.fn();
    });

    const onPermissionDenied = jest.fn();
    subscribeToEvent('besitzer', 'event-1', jest.fn(), { onPermissionDenied });
    jest.runOnlyPendingTimers();

    expect(mockOnSnapshot).toHaveBeenCalledTimes(2);
    expect(onPermissionDenied).not.toHaveBeenCalled();
    expect(mockAuth.currentUser.getIdToken).not.toHaveBeenCalled();
  });

  it('leaves callers without the callback as before: permission-denied is retried', () => {
    erwarteMeldung('Error subscribing to event: Error: Missing or insufficient permissions.');
    mockOnSnapshot.mockImplementation((_ref, _opts, _cb, errorCb) => {
      errorCb(verweigert());
      return jest.fn();
    });

    subscribeToEvent('besitzer', 'event-1', jest.fn());
    jest.runOnlyPendingTimers();
    jest.runOnlyPendingTimers();

    expect(mockOnSnapshot).toHaveBeenCalledTimes(3);
  });
});
