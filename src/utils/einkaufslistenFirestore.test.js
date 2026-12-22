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

import { deleteEinkaufsliste, saveEinkaufsliste, subscribeEinkaufsliste } from './einkaufslistenFirestore';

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
});
