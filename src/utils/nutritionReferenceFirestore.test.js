import { setDoc } from 'firebase/firestore';
import { speichereZuordnungInReferenz } from './nutritionReferenceFirestore';

jest.mock('../firebase', () => ({ db: { __mock: true } }));

jest.mock('firebase/firestore', () => ({
  doc: (_db, ...pfad) => pfad.join('/'),
  serverTimestamp: () => 'jetzt',
  setDoc: jest.fn(),
}));

const geschrieben = () => setDoc.mock.calls.map(([ziel, felder]) => [ziel, felder]);

describe('speichereZuordnungInReferenz', () => {
  beforeEach(() => setDoc.mockResolvedValue());
  afterEach(() => jest.restoreAllMocks());

  test('legt eine neue Zutat nährwertrelevant und ohne Quelle an', async () => {
    await speichereZuordnungInReferenz({
      entwuerfe: [{ ingredientID: 'baerlauch', displayName: 'Bärlauch', synonyms: ['Bärlauch'], possibleUnits: ['Bund'] }],
      userId: 'u1',
    });

    expect(setDoc).toHaveBeenCalledWith('nutritionReferences/baerlauch', {
      ingredientID: 'baerlauch',
      displayName: 'Bärlauch',
      name: 'Bärlauch',
      synonyms: ['Bärlauch'],
      normalizedSynonyms: ['baerlauch'],
      possibleUnits: ['Bund'],
      status: 'Neu',
      source: null,
      nutritionRelevant: true,
      updatedAt: 'jetzt',
      updatedBy: 'u1',
    }, { merge: true });
  });

  test('ergänzt nur, was eine Referenz noch nicht kennt', async () => {
    await speichereZuordnungInReferenz({
      ergaenzungen: new Map([
        ['walnuss', { synonyms: new Set(['Walnüsse', 'walnuss']), possibleUnits: new Set(['g']) }],
        ['tomate', { synonyms: new Set(['tomate']), possibleUnits: new Set(['g']) }],
      ]),
      zeilen: [
        { ingredientID: 'walnuss', synonyms: ['Walnuss'], possibleUnits: ['EL'] },
        { ingredientID: 'tomate', synonyms: ['Tomate'], possibleUnits: ['g'] },
      ],
    });

    expect(geschrieben()).toEqual([['nutritionReferences/walnuss', {
      ingredientID: 'walnuss',
      synonyms: ['Walnuss', 'Walnüsse'],
      normalizedSynonyms: ['walnuss', 'walnuesse'],
      possibleUnits: ['EL', 'g'],
      updatedAt: 'jetzt',
    }]]);
  });

  test('nimmt ein mehrdeutiges Synonym heraus, aber nie das letzte', async () => {
    await speichereZuordnungInReferenz({
      entfernungen: new Map([
        ['tomatenmark', new Set(['Tomate'])],
        ['kirschtomate', new Set(['Tomate'])],
      ]),
      zeilen: [
        { ingredientID: 'tomatenmark', synonyms: ['Tomatenmark', 'Tomate'] },
        { ingredientID: 'kirschtomate', synonyms: ['Tomate'] },
      ],
    });

    expect(geschrieben()).toEqual([['nutritionReferences/tomatenmark', {
      ingredientID: 'tomatenmark',
      synonyms: ['Tomatenmark'],
      normalizedSynonyms: ['tomatenmark'],
      updatedAt: 'jetzt',
    }]]);
  });

  test('ein Fehler hält die übrigen Einträge nicht auf', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    setDoc.mockRejectedValueOnce(new Error('offline'));
    const entwurf = (ingredientID) => ({ ingredientID, displayName: ingredientID, synonyms: [ingredientID], possibleUnits: [] });

    await speichereZuordnungInReferenz({ entwuerfe: [entwurf('dill'), entwurf('kerbel')] });

    expect(setDoc).toHaveBeenCalledTimes(2);
    expect(console.error).toHaveBeenCalledTimes(1);
  });
});
