const mockSetDoc = jest.fn(() => Promise.resolve());
const mockDeleteDoc = jest.fn(() => Promise.resolve());
const mockOnSnapshot = jest.fn();

jest.mock('../firebase', () => ({ db: {} }));
jest.mock('firebase/firestore', () => ({
  doc: (_db, ...pfad) => pfad.join('/'),
  setDoc: (...args) => mockSetDoc(...args),
  deleteDoc: (...args) => mockDeleteDoc(...args),
  onSnapshot: (...args) => mockOnSnapshot(...args),
  serverTimestamp: () => 'SERVER_TS',
}));

import { deleteEinkaufsliste, ladeEinkaufsliste, saveEinkaufsliste, subscribeEinkaufsliste } from './einkaufslistenFirestore';

const PFAD = 'users/u1/einkaufslisten/menue_1';

describe('einkaufslistenFirestore', () => {
  beforeEach(() => {
    mockSetDoc.mockReset().mockResolvedValue(undefined);
    mockDeleteDoc.mockReset().mockResolvedValue(undefined);
    mockOnSnapshot.mockReset();
  });

  it('speichert und löscht unter users/{uid}/einkaufslisten/{listeId}', async () => {
    await saveEinkaufsliste('u1', 'menue_1', { fingerabdruck: 'f', haken: ['1|Salz'], geholt: [], mehr: 1 });
    expect(mockSetDoc).toHaveBeenCalledWith(PFAD, {
      fingerabdruck: 'f', haken: ['1|Salz'], geholt: [], geaendertAm: 'SERVER_TS',
    });
    await saveEinkaufsliste('u1', 'menue_1', { fingerabdruck: 'f', haken: [], geholt: [], portionen: { r1: 6 }, vorgabe: 'v' });
    expect(mockSetDoc.mock.calls[1][1]).toMatchObject({ portionen: { r1: 6 }, vorgabe: 'v' });
    await deleteEinkaufsliste('u1', 'menue_1');
    expect(mockDeleteDoc).toHaveBeenCalledWith(PFAD);
  });

  it('liefert null ohne Dokument und sonst den bereinigten Stand', () => {
    const callback = jest.fn();
    let melde;
    mockOnSnapshot.mockImplementation((_ref, next) => { melde = next; return () => {}; });
    subscribeEinkaufsliste('u1', 'menue_1', callback);
    expect(mockOnSnapshot.mock.calls[0][0]).toBe(PFAD);
    melde({ exists: () => false });
    expect(callback).toHaveBeenLastCalledWith(null);
    melde({ exists: () => true, data: () => ({ fingerabdruck: 'f', haken: ['1|Salz', 7], geaendertAm: { toMillis: () => 42 } }) });
    expect(callback).toHaveBeenLastCalledWith({ fingerabdruck: 'f', haken: ['1|Salz'], geholt: [], geaendertAmMs: 42 });
    melde({ exists: () => true, data: () => ({ fingerabdruck: 'f', haken: [], geholt: [], geaendertAm: null }) });
    expect(callback).toHaveBeenLastCalledWith({ fingerabdruck: 'f', haken: [], geholt: [], geaendertAmMs: null });
  });

  describe('ladeEinkaufsliste', () => {
    const snapshot = (daten, fromCache) => ({ exists: () => Boolean(daten), data: () => daten, metadata: { fromCache } });
    const STAND = { fingerabdruck: 'f', haken: ['1|Salz'], geholt: [], portionen: { r1: 6, r2: 'x', r3: -1 }, vorgabe: 'v' };
    let melde;
    let meldeFehler;
    const abmelden = jest.fn();

    beforeEach(() => {
      jest.useFakeTimers();
      abmelden.mockReset();
      mockOnSnapshot.mockImplementation((_ref, _optionen, next, onError) => { melde = next; meldeFehler = onError; return abmelden; });
    });
    afterEach(() => jest.useRealTimers());

    it('wartet auf den Server und meldet sich dann ab', () => {
      const callback = jest.fn();
      ladeEinkaufsliste('u1', 'menue_1', callback);
      melde(snapshot({ ...STAND, haken: [] }, true));
      expect(callback).not.toHaveBeenCalled();
      melde(snapshot(STAND, false));
      expect(callback).toHaveBeenCalledWith({
        fingerabdruck: 'f', haken: ['1|Salz'], geholt: [], portionen: { r1: 6 }, vorgabe: 'v', geaendertAmMs: null,
      });
      expect(abmelden).toHaveBeenCalledTimes(1);
      melde(snapshot(null, false));
      jest.advanceTimersByTime(5000);
      expect(callback).toHaveBeenCalledTimes(1);
    });

    it('nimmt ohne Antwort nach 0,8 s, was das Gerät kennt', () => {
      const callback = jest.fn();
      ladeEinkaufsliste('u1', 'menue_1', callback);
      melde(snapshot(STAND, true));
      jest.advanceTimersByTime(799);
      expect(callback).not.toHaveBeenCalled();
      jest.advanceTimersByTime(1);
      expect(callback.mock.calls[0][0].portionen).toEqual({ r1: 6 });
      ladeEinkaufsliste('u1', 'menue_2', callback);
      jest.advanceTimersByTime(800);
      expect(callback).toHaveBeenLastCalledWith(null);
    });

    it('liefert bei einem Fehler null und bleibt nicht hängen', () => {
      jest.spyOn(console, 'error').mockImplementation(() => {});
      const callback = jest.fn();
      ladeEinkaufsliste('u1', 'menue_1', callback);
      meldeFehler(new Error('permission-denied'));
      expect(callback).toHaveBeenCalledWith(null);
    });
  });
});
