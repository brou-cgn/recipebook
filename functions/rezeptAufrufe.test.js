// Aufrufe je Rezept und Tag ohne Namen (Tech-Check S42). Firestore ist eine Attrappe; Emulator-Regeln prüft
// rules-tests/callAggregates.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const {FieldPath, FieldValue, Timestamp} = require('firebase-admin/firestore');
const {zaehleRezeptAufruf} = require('./shared/rezeptAufrufe');

const um = (iso) => Timestamp.fromDate(new Date(iso));
const aufruf = (recipeId, iso) => ({recipeId, timestamp: um(iso), userId: 'anna', userVorname: 'Anna', userNachname: 'Muster'});

/** Sammlungen als {Pfad: Daten}; merkt sich jede Abfrage. */
function attrappe(stand) {
  const abfragen = [];
  const wert = (x) => (x?.toMillis ? x.toMillis() : x instanceof Date ? x.getTime() : x);
  const abfrage = (sammlung, {filter = null, feld, max} = {}) => ({
    orderBy: (name) => abfrage(sammlung, {filter, feld: name, max}),
    where: (name, op, grenze) => abfrage(sammlung, {filter: [name, op, grenze], feld, max}),
    select: () => abfrage(sammlung, {filter, feld, max}),
    limit: (n) => abfrage(sammlung, {filter, feld, max: n}),
    get: async () => {
      abfragen.push([sammlung, filter && wert(filter[2])]);
      const docs = Object.keys(stand).filter((pfad) => pfad.startsWith(`${sammlung}/`))
          .filter((pfad) => !filter || wert(stand[pfad][filter[0]]) >= wert(filter[2]))
          .sort((a, b) => (wert(stand[a][feld]) < wert(stand[b][feld]) ? 1 : -1)).slice(0, max)
          .map((pfad) => ({id: pfad.split('/')[1], data: () => stand[pfad]}));
      return {docs, empty: docs.length === 0, size: docs.length};
    },
    doc: (id) => ({
      pfad: `${sammlung}/${id}`,
      update: async (feldPfad, neu) => {
        const daten = stand[`${sammlung}/${id}`];
        if (!daten) throw Object.assign(new Error('kein Dokument'), {code: 5});
        assert.ok(neu.isEqual(FieldValue.increment(1)));
        const rezept = ['r1', 'r.2'].find((r) => feldPfad.isEqual(new FieldPath('rezepte', r)));
        daten.rezepte[rezept] = (daten.rezepte[rezept] ?? 0) + 1;
      },
    }),
  });
  return {
    abfragen,
    db: {
      collection: abfrage,
      batch: () => {
        const neu = {};
        return {set: ({pfad}, daten) => (neu[pfad] = daten), commit: async () => Object.assign(stand, neu)};
      },
    },
  };
}

test('zählt das Rezept am Berliner Tag hoch, ohne zu lesen', async () => {
  const stand = {'rezeptAufrufTage/2026-12-28': {tag: '2026-12-28', rezepte: {r1: 2}}};
  const {db, abfragen} = attrappe(stand);
  await zaehleRezeptAufruf(db, aufruf('r1', '2026-12-27T23:30:00Z')); // in Berlin schon der 28.
  await zaehleRezeptAufruf(db, aufruf('r.2', '2026-12-28T12:00:00Z'));
  assert.deepEqual(stand['rezeptAufrufTage/2026-12-28'], {tag: '2026-12-28', rezepte: {'r1': 3, 'r.2': 1}});
  assert.deepEqual(abfragen, []);
});

test('der erste Aufruf des Tages zählt den Tag davor nach und legt den neuen an', async () => {
  const stand = {
    'rezeptAufrufTage/2026-12-26': {tag: '2026-12-26', rezepte: {r1: 7}},
    'rezeptAufrufTage/2026-12-27': {tag: '2026-12-27', rezepte: {r1: 5}}, // ein Ereignis kam doppelt
    'recipeCalls/a': aufruf('r1', '2026-12-26T10:00:00Z'),
    'recipeCalls/b': aufruf('r1', '2026-12-27T10:00:00Z'),
    'recipeCalls/c': aufruf('r2', '2026-12-27T11:00:00Z'),
    'recipeCalls/d': aufruf('r1', '2026-12-28T06:00:00Z'),
  };
  const {db, abfragen} = attrappe(stand);
  await zaehleRezeptAufruf(db, stand['recipeCalls/d']);
  assert.deepEqual(stand['rezeptAufrufTage/2026-12-26'].rezepte, {r1: 7}, 'ältere Tage bleiben, wie sie sind');
  assert.deepEqual(stand['rezeptAufrufTage/2026-12-27'], {tag: '2026-12-27', rezepte: {r1: 1, r2: 1}});
  assert.deepEqual(stand['rezeptAufrufTage/2026-12-28'], {tag: '2026-12-28', rezepte: {r1: 1}});
  assert.deepEqual(abfragen, [
    ['rezeptAufrufTage', null],
    ['recipeCalls', Date.parse('2026-12-26T23:00:00Z')], // Mitternacht in Berlin
    ['recipeCallDays', '2026-12-27'],
  ]);
});

test('der allererste Aufruf zählt alles, was die Protokolle noch haben, und schreibt keine Namen', async () => {
  const stand = {
    'recipeCallDays/2026-11-30': {day: '2026-11-30', users: {
      anna: {userVorname: 'Anna', recipeCounts: {r1: 2, r2: 1}}, gaeste: {recipeCounts: {'r1': 3, 'kaputt': -1, 'a/b': 4}}, ohne: {count: 1},
    }},
    'recipeCalls/a': aufruf('r2', '2026-12-20T10:00:00Z'),
    'recipeCalls/b': aufruf('', '2026-12-20T10:00:00Z'),
    'recipeCalls/c': {recipeId: 'r1', timestamp: null},
    'recipeCalls/d': aufruf('r1', '2026-12-28T10:00:00Z'),
  };
  const {db} = attrappe(stand);
  await zaehleRezeptAufruf(db, stand['recipeCalls/d']);
  const tage = Object.fromEntries(Object.entries(stand).filter(([pfad]) => pfad.startsWith('rezeptAufrufTage/')));
  assert.deepEqual(tage, {
    'rezeptAufrufTage/2026-11-30': {tag: '2026-11-30', rezepte: {r1: 5, r2: 1}},
    'rezeptAufrufTage/2026-12-20': {tag: '2026-12-20', rezepte: {r2: 1}},
    'rezeptAufrufTage/2026-12-28': {tag: '2026-12-28', rezepte: {r1: 1}},
  });
});

test('kommt ein Ereignis nach Mitternacht für einen Tag ohne Dokument, wird ab diesem Tag gezählt', async () => {
  const stand = {
    'rezeptAufrufTage/2026-12-28': {tag: '2026-12-28', rezepte: {r1: 1}},
    'recipeCalls/a': aufruf('r2', '2026-12-27T22:59:59Z'),
    'recipeCalls/b': aufruf('r1', '2026-12-27T23:00:02Z'),
  };
  const {db} = attrappe(stand);
  await zaehleRezeptAufruf(db, stand['recipeCalls/a']);
  assert.deepEqual(stand['rezeptAufrufTage/2026-12-27'].rezepte, {r2: 1});
  assert.deepEqual(stand['rezeptAufrufTage/2026-12-28'].rezepte, {r1: 1});
});

test('ohne Rezept oder Zeitstempel zählt nichts, andere Fehler kommen durch', async () => {
  const db = {collection: () => {
    throw new Error('Firestore gefragt');
  }};
  for (const daten of [undefined, {}, {recipeId: 'r1'}, aufruf('a/b', '2026-12-28T10:00:00Z')]) {
    await zaehleRezeptAufruf(db, daten);
  }
  const gesperrt = {collection: () => ({doc: () => ({update: async () => {
    throw Object.assign(new Error('gesperrt'), {code: 7});
  }})})};
  await assert.rejects(() => zaehleRezeptAufruf(gesperrt, aufruf('r1', '2026-12-28T10:00:00Z')), /gesperrt/);
});
