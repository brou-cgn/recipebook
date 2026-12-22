const mockSetDoc = jest.fn(() => Promise.resolve());
const mockOnSnapshot = jest.fn();

jest.mock('../firebase', () => ({ db: {} }));
jest.mock('firebase/firestore', () => ({
  doc: (_db, col, id) => `${col}/${id}`,
  setDoc: (...args) => mockSetDoc(...args),
  onSnapshot: (...args) => mockOnSnapshot(...args),
  serverTimestamp: () => 'SERVER_TS',
}));

import { MAX_VORRAT, saveVorrat, subscribeVorrat } from './vorratFirestore';

const ohne = (fromCache) => ({ exists: () => false, metadata: { fromCache } });
const mit = (zutaten, fromCache = false) => ({ exists: () => true, data: () => ({ zutaten }), metadata: { fromCache } });

describe('vorratFirestore', () => {
  beforeEach(() => {
    mockSetDoc.mockClear();
    mockOnSnapshot.mockReset();
  });

  it('schreibt bereinigt unter vorrat/{uid}', async () => {
    await saveVorrat('u1', ['salz', 'salz', '', null, 'zimt']);
    expect(mockSetDoc).toHaveBeenCalledWith('vorrat/u1', { zutaten: ['salz', 'zimt'], updatedAt: 'SERVER_TS' });
  });

  it('schreibt nie mehr, als die Regeln erlauben', async () => {
    await saveVorrat('u1', Array.from({ length: MAX_VORRAT + 5 }, (_, i) => `z${i}`));
    expect(mockSetDoc.mock.calls[0][1].zutaten).toHaveLength(MAX_VORRAT);
  });

  it('meldet „noch nicht gefragt“ erst, wenn der Server es sagt', () => {
    const callback = jest.fn();
    let melde;
    mockOnSnapshot.mockImplementation((_ref, _optionen, next) => { melde = next; return () => {}; });
    subscribeVorrat('u1', callback, () => {});
    expect(mockOnSnapshot.mock.calls[0][0]).toBe('vorrat/u1');
    // Ohne Metadaten-Änderungen käme die Bestätigung des Servers nie an
    expect(mockOnSnapshot.mock.calls[0][1]).toEqual({ includeMetadataChanges: true });

    melde(ohne(true));
    expect(callback).not.toHaveBeenCalled();
    melde(ohne(false));
    expect(callback).toHaveBeenLastCalledWith(null);
    melde(mit(['salz', 5], true));
    expect(callback).toHaveBeenLastCalledWith(['salz']);
    melde(mit(undefined));
    expect(callback).toHaveBeenLastCalledWith([]);
  });
});
