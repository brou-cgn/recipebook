import { webcrypto } from 'crypto';
import { TextEncoder as NodeTextEncoder } from 'util';
import { getDoc } from 'firebase/firestore';
import { ablaufInputHash } from './hash';
import { ladeGeltendeProfile } from './laden';
import { SCHEMA_VERSION } from './schema';

jest.mock('../../firebase', () => ({ db: {} }));
jest.mock('firebase/firestore', () => ({ doc: (_db, sammlung, id) => `${sammlung}/${id}`, getDoc: jest.fn() }));

const rezepte = ['autor', 'ki', 'geaendert', 'fehlversuch', 'keins'].map((id) => ({ id, title: id, portionen: 4, ingredients: ['Salz'], steps: ['Kochen'] }));
const abschnitte = (text) => [{ id: 'a1', kurz: { de: text } }];

describe('ladeGeltendeProfile', () => {
  const { crypto } = global;
  let dokumente;
  beforeAll(async () => {
    global.TextEncoder = global.TextEncoder || NodeTextEncoder;
    const teil = async (id, text) => ({
      abschnitte: abschnitte(text), schemaVersion: SCHEMA_VERSION, portionenBasis: 4,
      inputHash: await ablaufInputHash(rezepte.find((rezept) => rezept.id === id), { subtle: webcrypto.subtle }),
    });
    dokumente = {
      'ablaufprofile/autor': { ki: await teil('autor', 'geschätzt'), autor: await teil('autor', 'bestätigt') },
      'ablaufprofile/ki': { ki: await teil('ki', 'geschätzt') },
      'ablaufprofile/geaendert': { ki: { ...await teil('geaendert', 'geschätzt'), inputHash: 'alt' } },
      'ablaufprofile/fehlversuch': { fehlversuch: { ...await teil('fehlversuch', ''), fehler: 'gruppe_fehlt' } },
    };
  });
  beforeEach(() => {
    Object.defineProperty(global, 'crypto', { configurable: true, writable: true, value: { subtle: webcrypto.subtle } });
    getDoc.mockImplementation(async (pfad) => ({ exists: () => pfad in dokumente, data: () => dokumente[pfad] }));
  });
  afterEach(() => { Object.defineProperty(global, 'crypto', { configurable: true, writable: true, value: crypto }); });

  it('nimmt den bestätigten Ablauf vor dem geschätzten und lässt Überholtes weg', async () => {
    const { profile, fehlversuche } = await ladeGeltendeProfile(rezepte);
    expect([...profile]).toEqual([
      ['autor', { teil: 'autor', abschnitte: abschnitte('bestätigt') }],
      ['ki', { teil: 'ki', abschnitte: abschnitte('geschätzt') }],
    ]);
    expect([...fehlversuche]).toEqual(['fehlversuch']);
  });

  it('meldet einen Lesefehler, statt Rezepte als „ohne Ablauf“ auszugeben', async () => {
    getDoc.mockRejectedValue(new Error('offline'));
    await expect(ladeGeltendeProfile(rezepte)).rejects.toThrow('offline');
  });
});
