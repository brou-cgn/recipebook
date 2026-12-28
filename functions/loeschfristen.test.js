/**
 * Löschfristen (Tech-Check K5, S32): Grenzwerte je Feldart, Löschen in Stapeln, Weiterlaufen nach einem Fehler –
 * und dass kein Tageszähler in der Liste fehlt.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {Timestamp} = require('firebase-admin/firestore');
const {
  LOESCHFRISTEN, TAGESZAEHLER, ZAEHLER_TAGE, grenzeFuer, loescheAbgelaufenes,
} = require('./shared/loeschfristen');
const {TAGE_NEU_RECHNEN} = require('./nutzungZaehler');

const JETZT = new Date('2026-12-28T00:30:00Z');
const vorTagen = (tage) => new Date(JETZT.getTime() - tage * 24 * 60 * 60 * 1000);

/** Wie Firestore: Verglichen werden nur Werte gleichen Typs. */
function kleiner(wert, grenze) {
  if (wert instanceof Timestamp && grenze instanceof Timestamp) return wert.toMillis() < grenze.toMillis();
  return typeof wert === typeof grenze && !(grenze instanceof Timestamp) && wert < grenze;
}

function fakeDb(vorhanden, {kaputt = []} = {}) {
  const store = new Map(Object.entries(vorhanden));
  const abfragen = [];
  return {
    store,
    abfragen,
    collection: (name) => ({
      where: (feld, op, grenze) => ({
        // Nur Verweise: Inhalte mitzuladen, wären bei importFotos bis zu 1 MB je Dokument
        select: (...felder) => ({
          limit: (n) => ({
            get: async () => {
              assert.deepEqual(felder, []);
              abfragen.push({name, feld, op, grenze, n});
              if (kaputt.includes(name)) throw new Error('Quota exceeded');
              assert.equal(op, '<');
              const docs = [...store.entries()]
                  .filter(([pfad, daten]) => pfad.startsWith(`${name}/`) && kleiner(daten[feld], grenze))
                  .slice(0, n)
                  .map(([pfad]) => ({ref: {path: pfad}}));
              return {empty: docs.length === 0, size: docs.length, docs};
            },
          }),
        }),
      }),
    }),
    batch: () => {
      const offen = [];
      return {
        delete: (ref) => offen.push(ref.path),
        commit: async () => {
          assert.ok(offen.length <= 500, 'Firestore nimmt höchstens 500 Schreibvorgänge je Stapel');
          offen.forEach((pfad) => store.delete(pfad));
        },
      };
    },
  };
}

test('Tageszähler gehen nach 30 Tagen, der heutige und die jüngeren bleiben', async () => {
  const db = fakeDb({
    'aiScanLimits/a_2026-11-27': {date: '2026-11-27'},
    'aiScanLimits/a_2026-11-28': {date: '2026-11-28'},
    'aiScanLimits/a_2026-12-28': {date: '2026-12-28'},
    'followLimits/a_2026-01-05': {day: '2026-01-05'},
    'wichtelMailLimits/a_2026-01-05': {tag: '2026-01-05'},
  });

  const {geloescht, fehler} = await loescheAbgelaufenes({db, jetzt: JETZT});

  assert.deepEqual([...db.store.keys()], ['aiScanLimits/a_2026-11-28', 'aiScanLimits/a_2026-12-28']);
  assert.deepEqual(geloescht, {aiScanLimits: 1, followLimits: 1, wichtelMailLimits: 1});
  assert.deepEqual(fehler, []);
});

test('Registrierungszähler samt Salz und alten Einträgen mit IP gehen nach einem Tag', async () => {
  const db = fakeDb({
    'registrationLimits/203.0.113.7_2026-10-01T09': {ip: '203.0.113.7', createdAt: Timestamp.fromDate(vorTagen(88))},
    'registrationLimits/salz_2026-12-26': {salz: 'x', createdAt: Timestamp.fromDate(vorTagen(1.5))},
    'registrationLimits/salz_2026-12-27': {salz: 'y', createdAt: Timestamp.fromDate(vorTagen(0.5))},
  });
  await loescheAbgelaufenes({db, jetzt: JETZT});
  assert.deepEqual([...db.store.keys()], ['registrationLimits/salz_2026-12-27']);
});

test('Dokumente mit eigener Frist gehen, sobald sie abgelaufen ist', async () => {
  const db = fakeDb({
    'imports/alt': {expiresAt: JETZT.getTime() - 1},
    'imports/frisch': {expiresAt: JETZT.getTime() + 60000},
    'bringExports/alt': {expiresAt: JETZT.getTime() - 1},
    'importFehlschlaege/alt': {loeschenAb: Timestamp.fromMillis(JETZT.getTime() - 1)},
    'importFehlschlaege/frisch': {loeschenAb: Timestamp.fromMillis(JETZT.getTime() + 1000)},
    'importFotos/alt_0': {loeschenAb: Timestamp.fromMillis(JETZT.getTime() - 1)},
    'importFotos/frisch_0': {loeschenAb: Timestamp.fromMillis(JETZT.getTime() + 1000)},
  });
  await loescheAbgelaufenes({db, jetzt: JETZT});
  assert.deepEqual([...db.store.keys()], ['imports/frisch', 'importFehlschlaege/frisch', 'importFotos/frisch_0']);
});

test('Löscht in Stapeln, bis nichts Abgelaufenes mehr da ist', async () => {
  const db = fakeDb(Object.fromEntries(
      Array.from({length: 950}, (_, i) => [`imports/i${i}`, {expiresAt: 1}])));
  const {geloescht} = await loescheAbgelaufenes({db, jetzt: JETZT});
  assert.equal(db.store.size, 0);
  assert.equal(geloescht.imports, 950);
  assert.equal(db.abfragen.filter(({name}) => name === 'imports').length, 3);
});

test('Scheitert eine Sammlung, werden die übrigen trotzdem aufgeräumt', async () => {
  const db = fakeDb({
    'aiScanLimits/alt': {date: '2026-01-05'},
    'bringExports/alt': {expiresAt: 1},
  }, {kaputt: ['aiScanLimits']});
  const {geloescht, fehler} = await loescheAbgelaufenes({db, jetzt: JETZT});
  assert.deepEqual([...db.store.keys()], ['aiScanLimits/alt']);
  assert.deepEqual(geloescht, {bringExports: 1});
  assert.deepEqual(fehler, [{sammlung: 'aiScanLimits', grund: 'Quota exceeded'}]);
});

test('Der Grenzwert hat den Typ des Feldes', () => {
  assert.equal(grenzeFuer({art: 'tag', tage: 30}, JETZT), '2026-11-28');
  assert.equal(grenzeFuer({art: 'millis', tage: 0}, JETZT), JETZT.getTime());
  assert.equal(grenzeFuer({art: 'zeitpunkt', tage: 1}, JETZT).toMillis(), vorTagen(1).getTime());
});

test('Die Nutzungszähler finden die Scan-Zähler aller Tage, die sie neu rechnen', () => {
  assert.ok(ZAEHLER_TAGE > TAGE_NEU_RECHNEN + 1);
});

test('Jede Zähler-Sammlung im Code hat eine Löschfrist', () => {
  const quelldateien = (dir) => fs.readdirSync(dir, {withFileTypes: true}).flatMap((eintrag) => {
    const voll = path.join(dir, eintrag.name);
    if (eintrag.isDirectory()) return eintrag.name === 'node_modules' ? [] : quelldateien(voll);
    return eintrag.name.endsWith('.js') && !eintrag.name.endsWith('.test.js') ? [voll] : [];
  });
  const genannt = new Set(quelldateien(__dirname)
      .flatMap((datei) => [...fs.readFileSync(datei, 'utf8').matchAll(/['"`](\w+Limits)\b/g)].map(([, name]) => name)));
  const mitFrist = new Set(LOESCHFRISTEN.map(({sammlung}) => sammlung));
  assert.ok(genannt.size >= 15, `nur ${genannt.size} Zähler gefunden: Sucht der Test noch richtig?`);
  assert.deepEqual([...genannt].filter((name) => !mitFrist.has(name)), []);
  assert.equal(new Set(LOESCHFRISTEN.map(({sammlung}) => sammlung)).size, LOESCHFRISTEN.length);
  assert.ok(Object.keys(TAGESZAEHLER).every((name) => genannt.has(name)));
});
