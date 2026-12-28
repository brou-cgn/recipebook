/** Fotos eines Imports neben dem Rezept (Tech-Check S44, F34). */
import {
  MAX_IMPORT_FOTOS, importFotoAnzahl, importFotosPassen, ladeImportFotos, legeImportFotosAb, loescheImportFotos,
  verwerfeImportFotos,
} from './importFotosFirestore';

let mockStore;
let mockCommits;
jest.mock('../firebase', () => ({ db: {} }));
jest.mock('firebase/firestore', () => ({
  Timestamp: { fromMillis: (ms) => ({ ms }) },
  doc: (_db, sammlung, id) => `${sammlung}/${id}`,
  getDoc: async (pfad) => ({ exists: () => mockStore.has(pfad), data: () => mockStore.get(pfad) }),
  writeBatch: () => {
    const vorgaenge = [];
    return {
      set: (pfad, daten) => vorgaenge.push(() => mockStore.set(pfad, daten)),
      delete: (pfad) => vorgaenge.push(() => mockStore.delete(pfad)),
      commit: async () => { mockCommits += 1; vorgaenge.forEach((vorgang) => vorgang()); },
    };
  },
}));

const ablegen = async (jobId, fotos, userId = 'anna') => {
  const stapel = require('firebase/firestore').writeBatch();
  legeImportFotosAb(stapel, jobId, userId, fotos);
  await stapel.commit();
};

beforeEach(() => {
  mockStore = new Map();
  mockCommits = 0;
});

test('jedes Foto bekommt ein eigenes Dokument, gelesen wird in derselben Reihenfolge', async () => {
  const fotos = ['data:image/jpeg;base64,eins', 'data:image/jpeg;base64,zwei'];
  await ablegen('job1', fotos);

  expect([...mockStore.keys()]).toEqual(['importFotos/job1_0', 'importFotos/job1_1']);
  const { loeschenAb, ...rest } = mockStore.get('importFotos/job1_0');
  expect(rest).toEqual({ userId: 'anna', bild: fotos[0] });
  const tage = (loeschenAb.ms - Date.now()) / (24 * 60 * 60 * 1000);
  expect(tage).toBeGreaterThan(29.9);
  expect(tage).toBeLessThanOrEqual(30);
  await expect(ladeImportFotos('job1', { type: 'photo', fotos: 2 })).resolves.toEqual(fotos);
});

test('fehlt ein Foto, nennt der Fehler den Grund', async () => {
  await ablegen('job1', ['data:image/jpeg;base64,eins']);
  await expect(ladeImportFotos('job1', { type: 'photo', fotos: 2 }))
    .rejects.toThrow('Die Fotos zu diesem Import sind nicht mehr gespeichert.');
});

test('Verwerfen löscht nur die Fotos dieses Imports, ohne Fotos wird nichts geschrieben', async () => {
  await ablegen('job1', ['eins', 'zwei']);
  await ablegen('job2', ['drei']);
  mockCommits = 0;

  await verwerfeImportFotos('job3', { type: 'web', url: 'https://example.test' });
  await verwerfeImportFotos('job3', undefined);
  expect(mockCommits).toBe(0);
  await verwerfeImportFotos('job1', { type: 'photo', fotos: 2 });
  expect([...mockStore.keys()]).toEqual(['importFotos/job2_0']);
});

test('passt nur, was Firestore annimmt: je Foto 1 MB, je Schreibvorgang 10 MB, höchstens 20 Fotos', () => {
  const foto = (kb) => 'x'.repeat(kb * 1024);
  expect(importFotosPassen([foto(480), foto(480), foto(480), foto(480)])).toBe(true);
  expect(importFotosPassen([foto(1000)])).toBe(false);
  expect(importFotosPassen(Array.from({ length: 10 }, () => foto(900)))).toBe(true);
  expect(importFotosPassen(Array.from({ length: 12 }, () => foto(900)))).toBe(false);
  expect(importFotosPassen(Array.from({ length: 21 }, () => foto(1)))).toBe(false);
});

test('die Zahl der Fotos ist nach oben begrenzt', () => {
  expect(importFotoAnzahl({ fotos: 3 })).toBe(3);
  expect(importFotoAnzahl({ fotos: 1e9 })).toBe(MAX_IMPORT_FOTOS);
  [undefined, null, {}, { fotos: 0 }, { fotos: -1 }, { fotos: '2' }, { fotos: 1.5 }, { images: ['x'] }]
    .forEach((source) => expect(importFotoAnzahl(source)).toBe(0));
  const geloescht = [];
  loescheImportFotos({ delete: (pfad) => geloescht.push(pfad) }, 'job1', { fotos: 1e9 });
  expect(geloescht).toHaveLength(MAX_IMPORT_FOTOS);
});
