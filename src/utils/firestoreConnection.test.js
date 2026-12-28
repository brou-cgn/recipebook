/**
 * Tests for the Firestore connection recovery used by the Events module's
 * listeners (see subscribeWithRetry in eventsFirestore.js).
 */

jest.mock('../firebase', () => ({ db: {} }));

const mockDisableNetwork = jest.fn(() => Promise.resolve());
const mockEnableNetwork = jest.fn(() => Promise.resolve());

jest.mock('firebase/firestore', () => ({
  disableNetwork: (...args) => mockDisableNetwork(...args),
  enableNetwork: (...args) => mockEnableNetwork(...args),
}));

import {
  reportCacheOnlySnapshot,
  reportServerSnapshot,
  hasCacheOnlyListeners,
  recoverFirestoreNetworkIfSilent,
  recoverFirestoreNetworkIfStuck,
  recoverFirestoreNetworkThrottled,
  bindFirestoreRecoveryTriggers,
  forgetListener,
  __resetFirestoreConnectionState,
} from './firestoreConnection';

describe('firestoreConnection', () => {
  beforeEach(() => {
    __resetFirestoreConnectionState();
    mockDisableNetwork.mockImplementation(() => Promise.resolve());
    mockEnableNetwork.mockImplementation(() => Promise.resolve());
  });

  it('tracks which listeners are stuck on cache-only data', () => {
    expect(hasCacheOnlyListeners()).toBe(false);
    reportCacheOnlySnapshot('guests#1');
    expect(hasCacheOnlyListeners()).toBe(true);
    reportServerSnapshot('guests#1');
    expect(hasCacheOnlyListeners()).toBe(false);
  });

  it('does not touch the connection when nothing is stuck', async () => {
    await expect(recoverFirestoreNetworkIfStuck()).resolves.toBe(false);
    expect(mockDisableNetwork).not.toHaveBeenCalled();
  });

  it('forces the client to rebuild its streams when a listener is stuck', async () => {
    reportCacheOnlySnapshot('guests#1');
    await expect(recoverFirestoreNetworkIfStuck(1000)).resolves.toBe(true);
    expect(mockDisableNetwork).toHaveBeenCalledTimes(1);
    expect(mockEnableNetwork).toHaveBeenCalledTimes(1);
  });

  it('collapses the burst of listeners resuming together into a single recovery', async () => {
    reportCacheOnlySnapshot('guests#1');
    reportCacheOnlySnapshot('events#2');
    await recoverFirestoreNetworkIfStuck(1000);
    await recoverFirestoreNetworkIfStuck(2000);
    await recoverFirestoreNetworkIfStuck(5000);
    expect(mockDisableNetwork).toHaveBeenCalledTimes(1);
  });

  it('allows another attempt once the cooldown has elapsed', async () => {
    reportCacheOnlySnapshot('guests#1');
    await recoverFirestoreNetworkIfStuck(1000);
    await recoverFirestoreNetworkIfStuck(1000 + 10000);
    expect(mockDisableNetwork).toHaveBeenCalledTimes(2);
  });

  it('survives a client that cannot be recovered, so callers keep their own retry ladder', async () => {
    mockDisableNetwork.mockImplementation(() => Promise.reject(new Error('client terminated')));
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(recoverFirestoreNetworkThrottled(1000)).resolves.toBe(true);
    expect(mockEnableNetwork).not.toHaveBeenCalled();
    console.error.mockRestore();
  });
});

// Tech-Check P66: Der Neuaufbau bricht jeden Lesezugriff ab, der gerade läuft. Beim Start darf ihn die normale erste
// Antwort aus dem Cache deshalb nicht auslösen.
describe('recoverFirestoreNetworkIfSilent', () => {
  const setzeSichtbarkeit = (wert) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => wert });
    document.dispatchEvent(new Event('visibilitychange'));
  };

  beforeAll(() => bindFirestoreRecoveryTriggers());

  beforeEach(() => {
    jest.useFakeTimers();
    __resetFirestoreConnectionState();
    mockDisableNetwork.mockImplementation(() => Promise.resolve());
    mockEnableNetwork.mockImplementation(() => Promise.resolve());
  });

  afterEach(() => {
    jest.useRealTimers();
    delete document.visibilityState;
  });

  const melde = (listenerId) => {
    reportCacheOnlySnapshot(listenerId);
    recoverFirestoreNetworkIfSilent();
  };

  it('leaves the connection alone when the server answers after the first cached snapshot', () => {
    melde('events#1');
    jest.advanceTimersByTime(1500);
    reportServerSnapshot('events#1');
    jest.advanceTimersByTime(60000);
    expect(mockDisableNetwork).not.toHaveBeenCalled();
  });

  it('rebuilds the streams once the server has been silent for 10 seconds', () => {
    melde('events#1');
    jest.advanceTimersByTime(9900);
    expect(mockDisableNetwork).not.toHaveBeenCalled();
    jest.advanceTimersByTime(200);
    expect(mockDisableNetwork).toHaveBeenCalledTimes(1);
  });

  it('gives every listener the full time, not just the first one', () => {
    melde('events#1');
    jest.advanceTimersByTime(6000);
    melde('guests#2');
    reportServerSnapshot('events#1');
    jest.advanceTimersByTime(9900);
    expect(mockDisableNetwork).not.toHaveBeenCalled();
    jest.advanceTimersByTime(200);
    expect(mockDisableNetwork).toHaveBeenCalledTimes(1);
  });

  it('stops waiting for a listener that was torn down', () => {
    melde('events#1');
    forgetListener('events#1');
    jest.advanceTimersByTime(60000);
    expect(mockDisableNetwork).not.toHaveBeenCalled();
  });

  it('rebuilds the streams right away after a pause in the background', () => {
    setzeSichtbarkeit('hidden');
    setzeSichtbarkeit('visible');
    expect(mockDisableNetwork).not.toHaveBeenCalled();
    melde('guests#1');
    expect(mockDisableNetwork).toHaveBeenCalledTimes(1);
  });

  it('trusts the connection again once the server has answered after the pause', () => {
    setzeSichtbarkeit('hidden');
    setzeSichtbarkeit('visible');
    reportServerSnapshot('events#1');
    melde('guests#2');
    expect(mockDisableNetwork).not.toHaveBeenCalled();
  });

  it('ignores the pageshow of an ordinary page load, but not the return from the page cache', () => {
    const pageshow = (persisted) => window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted }));
    reportCacheOnlySnapshot('events#1');
    pageshow(false);
    expect(mockDisableNetwork).not.toHaveBeenCalled();
    pageshow(true);
    expect(mockDisableNetwork).toHaveBeenCalledTimes(1);
  });
});
