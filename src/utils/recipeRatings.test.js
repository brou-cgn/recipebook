/**
 * Tests for Recipe Ratings Utilities
 */

// Polyfill crypto.randomUUID for jsdom test environment
if (!global.crypto) {
  global.crypto = {};
}
if (!global.crypto.randomUUID) {
  let counter = 0;
  global.crypto.randomUUID = () => `test-uuid-${++counter}`;
}

// Mock Firebase
jest.mock('../firebase', () => ({
  db: {}
}));

// Mocks for Firestore functions
const mockSetDoc = jest.fn();
const mockGetDoc = jest.fn();
const mockGetDocs = jest.fn();
const mockOnSnapshot = jest.fn();
const mockCollection = jest.fn();
const mockDoc = jest.fn();
const mockServerTimestamp = jest.fn(() => 'mock-timestamp');

const mockDeleteDoc = jest.fn();

jest.mock('firebase/firestore', () => ({
  doc: (...args) => mockDoc(...args),
  setDoc: (...args) => mockSetDoc(...args),
  getDoc: (...args) => mockGetDoc(...args),
  getDocs: (...args) => mockGetDocs(...args),
  onSnapshot: (...args) => mockOnSnapshot(...args),
  deleteDoc: (...args) => mockDeleteDoc(...args),
  collection: (...args) => mockCollection(...args),
  query: (...args) => args,
  limit: (anzahl) => ({ limit: anzahl }),
  serverTimestamp: () => mockServerTimestamp()
}));

import { getGuestId, getRaterKey, rateRecipe, getUserRating, subscribeToRatingSummary, deleteRating } from './recipeRatings';

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
});

describe('getGuestId', () => {
  it('creates and stores a guest ID on first call', () => {
    const id = getGuestId();
    expect(id).toMatch(/^guest_/);
    expect(localStorage.getItem('guestRaterId')).toBe(id);
  });

  it('returns the same guest ID on subsequent calls', () => {
    const id1 = getGuestId();
    const id2 = getGuestId();
    expect(id1).toBe(id2);
  });
});

describe('getRaterKey', () => {
  it('returns the user ID for authenticated users', () => {
    const user = { id: 'user123' };
    expect(getRaterKey(user)).toBe('user123');
  });

  it('returns a guest ID for null user', () => {
    const key = getRaterKey(null);
    expect(key).toMatch(/^guest_/);
  });

  it('returns a guest ID for undefined user', () => {
    const key = getRaterKey(undefined);
    expect(key).toMatch(/^guest_/);
  });
});

describe('getUserRating', () => {
  const user = { id: 'user1' };
  const stand = { avg: 4, count: 1 };
  const bewertet = (rating) => ({ exists: () => true, data: () => ({ rating }) });

  it('liest ohne Rezept oder ohne Bewertungen am Rezept nichts', async () => {
    expect(await getUserRating(null, null, stand)).toBeNull();
    expect(await getUserRating('ohne', user, { avg: 0, count: 0 })).toBeNull();
    expect(mockGetDoc).not.toHaveBeenCalled();
  });

  it('liefert die eigene Bewertung oder null und liest sie je Stand nur einmal', async () => {
    mockGetDoc.mockResolvedValue(bewertet(4));
    expect(await Promise.all([getUserRating('r1', user, stand), getUserRating('r1', user, stand)])).toEqual([4, 4]);
    expect(await getUserRating('r1', user, stand)).toBe(4);
    expect(mockGetDoc).toHaveBeenCalledTimes(1);
    expect(mockDoc).toHaveBeenCalledWith({}, 'recipes', 'r1', 'ratings', 'user1');

    mockGetDoc.mockResolvedValue({ exists: () => false });
    expect(await getUserRating('r2', user, stand)).toBeNull();
    expect(await getUserRating('r2', user, stand)).toBeNull();
    expect(mockGetDoc).toHaveBeenCalledTimes(2);
  });

  it('liest neu, wenn sich die Bewertungen am Rezept ändern oder jemand anderes angemeldet ist', async () => {
    mockGetDoc.mockResolvedValue(bewertet(3));
    await getUserRating('r3', user, stand);
    mockGetDoc.mockResolvedValue(bewertet(5));
    expect(await getUserRating('r3', user, { avg: 5, count: 1 })).toBe(5);
    expect(await getUserRating('r3', { id: 'user2' }, stand)).toBe(5);
    expect(mockGetDoc).toHaveBeenCalledTimes(3);
  });

  it('merkt sich einen Fehler nicht', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    mockGetDoc.mockRejectedValueOnce(new Error('Firestore error')).mockResolvedValue(bewertet(2));
    expect(await getUserRating('r4', user, stand)).toBeNull();
    expect(await getUserRating('r4', user, stand)).toBe(2);
  });
});

describe('subscribeToRatingSummary', () => {
  it('immediately calls callback with zeros when recipeId is falsy', () => {
    const callback = jest.fn();
    const unsubscribe = subscribeToRatingSummary(null, callback);
    expect(callback).toHaveBeenCalledWith({ avg: 0, count: 0 });
    expect(typeof unsubscribe).toBe('function');
  });

  it('calls callback with computed avg and count', () => {
    mockCollection.mockReturnValue('ratings-ref');
    const mockUnsub = jest.fn();
    mockOnSnapshot.mockImplementation((ref, onNext) => {
      const snapshot = {
        empty: false,
        size: 2,
        forEach: (cb) => {
          cb({ data: () => ({ rating: 4 }) });
          cb({ data: () => ({ rating: 2 }) });
        }
      };
      onNext(snapshot);
      return mockUnsub;
    });

    const callback = jest.fn();
    const unsubscribe = subscribeToRatingSummary('recipe1', callback);

    expect(callback).toHaveBeenCalledWith({ avg: 3, count: 2 });
    expect(unsubscribe).toBe(mockUnsub);
  });

  it('calls callback with zeros for an empty snapshot', () => {
    mockCollection.mockReturnValue('ratings-ref');
    mockOnSnapshot.mockImplementation((ref, onNext) => {
      onNext({ empty: true, size: 0, forEach: () => {} });
      return jest.fn();
    });

    const callback = jest.fn();
    subscribeToRatingSummary('recipe1', callback);
    expect(callback).toHaveBeenCalledWith({ avg: 0, count: 0 });
  });
});

describe('rateRecipe', () => {
  beforeEach(() => {
    mockDoc.mockReturnValue('ref');
    mockSetDoc.mockResolvedValue();
    mockServerTimestamp.mockReturnValue('mock-timestamp');
    // getDoc returns non-existing doc by default (new rating)
    mockGetDoc.mockResolvedValue({ exists: () => false });
  });

  it('throws on invalid rating value', async () => {
    await expect(rateRecipe('recipe1', 0, null)).rejects.toThrow('Invalid rating parameters');
    await expect(rateRecipe('recipe1', 6, null)).rejects.toThrow('Invalid rating parameters');
  });

  it('throws when recipeId is missing', async () => {
    await expect(rateRecipe(null, 3, null)).rejects.toThrow('Invalid rating parameters');
  });

  it('calls setDoc with correct data for a guest user', async () => {
    await rateRecipe('recipe1', 3, null);

    expect(mockSetDoc).toHaveBeenCalledTimes(1);
    const [, data] = mockSetDoc.mock.calls[0];
    expect(data.rating).toBe(3);
    expect(data.userType).toBe('guest');
    expect(data.userId).toBeNull();
  });

  it('calls setDoc with correct data for an authenticated user', async () => {
    await rateRecipe('recipe1', 5, { id: 'user1', vorname: 'Max' });

    expect(mockSetDoc).toHaveBeenCalledTimes(1);
    const [, data] = mockSetDoc.mock.calls[0];
    expect(data.rating).toBe(5);
    expect(data.userType).toBe('user');
    expect(data.userId).toBe('user1');
    expect(data.raterName).toBe('Max');
  });

  it('stores raterName for guest when provided', async () => {
    await rateRecipe('recipe1', 4, null, null, 'Anna');

    const [, data] = mockSetDoc.mock.calls[0];
    expect(data.raterName).toBe('Anna');
  });

  it('sets createdAt for new ratings', async () => {
    mockGetDoc.mockResolvedValue({ exists: () => false });
    await rateRecipe('recipe1', 3, null);

    const [, data] = mockSetDoc.mock.calls[0];
    expect(data.createdAt).toBeDefined();
  });

  it('does not set createdAt when rating already exists', async () => {
    mockGetDoc.mockResolvedValue({ exists: () => true });
    await rateRecipe('recipe1', 3, null);

    const [, data] = mockSetDoc.mock.calls[0];
    expect(data.createdAt).toBeUndefined();
  });
});

describe('deleteRating', () => {
  beforeEach(() => {
    mockDoc.mockReturnValue('ref');
    mockDeleteDoc.mockResolvedValue();
  });

  it('throws when recipeId is missing', async () => {
    await expect(deleteRating(null, 'rating1')).rejects.toThrow('Invalid parameters for deleteRating');
  });

  it('throws when ratingId is missing', async () => {
    await expect(deleteRating('recipe1', null)).rejects.toThrow('Invalid parameters for deleteRating');
  });

  it('calls deleteDoc for the rating document', async () => {
    await deleteRating('recipe1', 'rater1');
    expect(mockDeleteDoc).toHaveBeenCalledTimes(1);
    expect(mockDeleteDoc).toHaveBeenCalledWith('ref');
  });
});
