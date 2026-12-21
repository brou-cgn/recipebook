/**
 * Altbestand von failedWebImports löschen (scripts/loescheFailedWebImports.js, Paket 4, PR 3): Dry-Run ist
 * Standard und löscht nichts, mit --apply verschwindet alles in Stapeln, die Ausgabe nennt nur Zahlen, ein
 * zweiter Lauf findet nichts mehr.
 */
const { SAMMLUNG, STAPEL, leseArgumente, loescheAltbestand } = require('../scripts/loescheFailedWebImports');

const GEHEIM = { uid: 'uid-anna-123', url: 'https://www.instagram.com/anna.privat/reel/XYZ/?igsh=abc', titel: 'Omas Rotkohl' };

// Firestore im Speicher: nur, was das Skript braucht (count, limit, batch.delete)
function fakeDb(anzahl) {
  const store = new Map();
  for (let i = 0; i < anzahl; i += 1) {
    store.set(`e${i}`, { userId: GEHEIM.uid, url: GEHEIM.url, title: GEHEIM.titel, error: 'kein Rezept' });
  }
  const sammlung = (name) => {
    expect(name).toBe(SAMMLUNG);
    return {
      count: () => ({ get: async () => ({ data: () => ({ count: store.size }) }) }),
      limit: (n) => ({
        get: async () => {
          const docs = [...store.keys()].slice(0, n).map((id) => ({ id, ref: { id } }));
          return { empty: docs.length === 0, size: docs.length, docs };
        },
      }),
    };
  };
  let commits = 0;
  return {
    store,
    commits: () => commits,
    collection: sammlung,
    batch: () => {
      const weg = [];
      return {
        delete: (ref) => weg.push(ref.id),
        commit: async () => { commits += 1; weg.forEach((id) => store.delete(id)); },
      };
    },
  };
}

test('Argumente: Projekt ist Pflicht, Unbekanntes wird abgelehnt, ohne --apply ein Dry-Run', () => {
  expect(() => leseArgumente([])).toThrow(/--projekt/);
  expect(() => leseArgumente(['--projekt', 'broubook', '--alles'])).toThrow(/Unbekanntes Argument/);
  expect(leseArgumente(['--projekt', 'broubook'])).toEqual({ apply: false, projekt: 'broubook' });
  expect(leseArgumente(['--projekt', 'broubook', '--apply'])).toEqual({ apply: true, projekt: 'broubook' });
});

test('Dry-Run zählt und löscht nichts', async () => {
  const db = fakeDb(5);
  const zeilen = [];
  const ergebnis = await loescheAltbestand(db, { apply: false, projekt: 'broubook' }, (z) => zeilen.push(z));
  expect(ergebnis).toEqual({ anzahl: 5, geloescht: 0, rest: 5 });
  expect(db.store.size).toBe(5);
  expect(db.commits()).toBe(0);
  expect(zeilen.join('\n')).toMatch(/DRY-RUN/);
});

test('--apply löscht alles in Stapeln, die Ausgabe nennt nur Zahlen, ein zweiter Lauf findet nichts', async () => {
  const db = fakeDb(STAPEL * 2 + 3);
  const zeilen = [];
  const ergebnis = await loescheAltbestand(db, { apply: true, projekt: 'broubook' }, (z) => zeilen.push(z));
  expect(ergebnis).toEqual({ anzahl: STAPEL * 2 + 3, geloescht: STAPEL * 2 + 3, rest: 0 });
  expect(db.store.size).toBe(0);
  expect(db.commits()).toBe(3);
  const ausgabe = zeilen.join('\n');
  Object.values(GEHEIM).forEach((wert) => expect(ausgabe).not.toContain(wert));
  expect(ausgabe).not.toMatch(/\be\d+\b/); // keine Dokument-IDs

  const zweiter = await loescheAltbestand(db, { apply: true, projekt: 'broubook' }, () => {});
  expect(zweiter).toEqual({ anzahl: 0, geloescht: 0, rest: 0 });
});
