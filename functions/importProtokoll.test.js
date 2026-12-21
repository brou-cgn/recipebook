/**
 * Import-Protokoll ohne Personenbezug (Fahrplan zum Abendplaner, Paket 4, PR 3; Tech-Check S41, F31):
 * - je Versuch ein Zähler je Quelle und Stufe bzw. Ursache in importTage, je Fehlschlag ein Eintrag in
 *   importFehlschlaege mit dem Link in Grundform, ohne Nutzer-ID, gelöscht nach 30 Tagen;
 * - Meldung je Ursache (Anmeldung nötig, Video zu groß, kein Rezept), ein leeres Ergebnis ist kein Rezept.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const {FieldValue, Timestamp} = require('firebase-admin/firestore');
const {HttpsError} = require('firebase-functions/v2/https');
const {purgeFunctionsCache} = require('./testSupport');
const {
  QUELLEN, quelleVon, linkFuerProtokoll, fehlerMitUrsache, ursacheVon, istLeeresRezept, protokolliereImport,
  mitImportProtokoll, loescheAbgelaufeneFehlschlaege, LOESCHFRIST_MS,
} = require('./shared/importProtokoll');
const {MELDUNGEN} = require('./shared/importMeldungen');
const {PLATTFORMEN} = require('./shared/linkQuelle');

test.afterEach(() => purgeFunctionsCache());

// Was auf keinen Fall im Protokoll landen darf
const GEHEIM = {nutzer: 'anna.privat', igsh: 'igsh=Zx81', si: 'si=Teiler42', titel: 'Omas Rotkohl', uid: 'uid-anna'};

/** Firestore im Speicher: merkt sich set mit merge, add über doc(), batch und Löschungen. */
function fakeDb(vorhanden = {}) {
  const schreibvorgaenge = [];
  const store = new Map(Object.entries(vorhanden));
  let neueId = 0;
  const ref = (pfad) => ({path: pfad, id: pfad.split('/').pop()});
  const sammlung = (name) => ({
    doc: (id) => ref(`${name}/${id || `auto${++neueId}`}`),
    where: (feld, op, wert) => ({
      limit: (n) => ({
        get: async () => {
          const docs = [...store.entries()]
              .filter(([pfad, daten]) => pfad.startsWith(`${name}/`) && op === '<=' &&
                daten[feld].toMillis() <= wert.toMillis())
              .slice(0, n).map(([pfad]) => ({ref: ref(pfad)}));
          return {empty: docs.length === 0, size: docs.length, docs};
        },
      }),
    }),
  });
  const db = {
    schreibvorgaenge, store,
    collection: sammlung,
    batch: () => {
      const offen = [];
      return {
        set: (r, daten, optionen) => offen.push({art: 'set', pfad: r.path, daten, optionen}),
        delete: (r) => offen.push({art: 'delete', pfad: r.path}),
        commit: async () => {
          offen.forEach((s) => {
            db.schreibvorgaenge.push(s);
            if (s.art === 'delete') store.delete(s.pfad);
          });
        },
      };
    },
  };
  return db;
}

// set auf einer Dokument-Referenz läuft über collection().doc().set: im Fake über eine Hülle
function mitDokSet(db) {
  const original = db.collection;
  db.collection = (name) => {
    const s = original(name);
    const doc = s.doc;
    s.doc = (id) => {
      const r = doc(id);
      r.set = async (daten, optionen) => db.schreibvorgaenge.push({art: 'set', pfad: r.path, daten, optionen});
      return r;
    };
    return s;
  };
  return db;
}

const JETZT = new Date('2026-12-21T23:30:00Z'); // in Berlin schon der 22.12.

test('Quellen wie die Nutzungszähler: Plattform des Links, sonst ohneLink', () => {
  assert.deepEqual(QUELLEN, [...PLATTFORMEN, 'ohneLink']);
  assert.equal(quelleVon('https://www.instagram.com/anna/reel/ABC/'), 'instagram');
  assert.equal(quelleVon('https://vm.tiktok.com/ZM1/'), 'tiktok');
  assert.equal(quelleVon('chefkoch.de/rezepte/1'), 'web');
  assert.equal(quelleVon(''), 'ohneLink');
  assert.equal(quelleVon(undefined), 'ohneLink');
});

test('Link in Grundform: ohne Nutzernamen, igsh, Teiler-Kennung, Anker und Zugangsdaten', () => {
  assert.equal(linkFuerProtokoll(`https://www.instagram.com/${GEHEIM.nutzer}/reel/ABC123/?${GEHEIM.igsh}`),
      'https://www.instagram.com/reel/ABC123/');
  assert.equal(linkFuerProtokoll(`https://www.instagram.com/${GEHEIM.nutzer}/`), 'https://www.instagram.com/');
  assert.equal(linkFuerProtokoll(`https://www.youtube.com/watch?v=abc&${GEHEIM.si}`),
      'https://www.youtube.com/watch?v=abc');
  assert.equal(linkFuerProtokoll('https://ich:pw@www.chefkoch.de/rezepte/1/x.html?utm_source=app&fbclid=1#bewertung'),
      'https://www.chefkoch.de/rezepte/1/x.html');
  assert.equal(linkFuerProtokoll('https://blog.example/?p=42&ref=newsletter'), 'https://blog.example/?p=42');
  assert.equal(linkFuerProtokoll(''), null);
  assert.equal(linkFuerProtokoll('kein link'), null);
});

test('Ursache: aus fehlerMitUrsache, sonst aus dem Fehlercode', () => {
  const fehler = fehlerMitUrsache('anmeldung', 'not-found');
  assert.ok(fehler instanceof HttpsError);
  assert.equal(fehler.code, 'not-found');
  assert.equal(fehler.message, MELDUNGEN.anmeldung);
  assert.deepEqual(fehler.details, {ursache: 'anmeldung'});
  assert.equal(ursacheVon(fehler), 'anmeldung');
  // Über die Grenze der Callable bleibt nur details: auch das reicht
  assert.equal(ursacheVon({code: 'not-found', details: {ursache: 'keinRezept'}}), 'keinRezept');
  assert.equal(ursacheVon(Object.assign(new Error('x'), {code: 'resource-exhausted'})), 'tageslimit');
  assert.equal(ursacheVon(Object.assign(new Error('x'), {code: 'deadline-exceeded'})), 'nichtErreichbar');
  assert.equal(ursacheVon({code: 'not-found', details: {ursache: 'erfunden'}}), 'sonstiges');
  assert.equal(ursacheVon(new Error('x')), 'sonstiges');
  assert.equal(fehlerMitUrsache('videoZuGross', 'invalid-argument', {max: '14,9'}).message,
      'Das Video ist zu groß für den Import (höchstens 14,9 MB). Kürze es, oder kopiere den Rezepttext in den Import.');
});

test('Leeres Rezept: weder Zutaten noch Schritte, Zwischenüberschriften zählen nicht (Tech-Check F31)', () => {
  assert.equal(istLeeresRezept({title: 'Captcha', ingredients: [], steps: []}), true);
  assert.equal(istLeeresRezept({title: 'x', ingredients: ['### Teig'], steps: [{type: 'heading', text: 'A'}]}), true);
  assert.equal(istLeeresRezept(null), true);
  assert.equal(istLeeresRezept({ingredients: ['1 Ei'], steps: []}), false);
  assert.equal(istLeeresRezept({ingredients: [], steps: ['Rühren']}), false);
});

test('Erfolg: ein Zähler je Quelle und Stufe am Berliner Tag, sonst nichts', async () => {
  const db = mitDokSet(fakeDb());
  await protokolliereImport({link: 'https://www.chefkoch.de/rezepte/1', stufe: 'jsonld'}, {db, jetzt: JETZT});
  assert.equal(db.schreibvorgaenge.length, 1);
  const [s] = db.schreibvorgaenge;
  assert.equal(s.pfad, 'importTage/2026-12-22');
  assert.deepEqual(s.optionen, {merge: true});
  assert.equal(s.daten.tag, '2026-12-22');
  assert.ok(s.daten.erfolg.web.jsonld.isEqual(FieldValue.increment(1)));
  assert.deepEqual(Object.keys(s.daten).sort(), ['erfolg', 'tag', 'version']);

  await protokolliereImport({link: '', stufe: 'erfunden'}, {db, jetzt: JETZT});
  assert.ok(db.schreibvorgaenge[1].daten.erfolg.ohneLink.sonstige.isEqual(FieldValue.increment(1)));
});

test('Fehlschlag: Zähler je Ursache und ein Eintrag mit Link in Grundform, ohne Nutzer-ID, 30 Tage', async () => {
  const db = mitDokSet(fakeDb());
  const link = `https://www.instagram.com/${GEHEIM.nutzer}/reel/ABC123/?${GEHEIM.igsh}`;
  await protokolliereImport({link, fehler: fehlerMitUrsache('anmeldung', 'not-found')}, {db, jetzt: JETZT});
  assert.equal(db.schreibvorgaenge.length, 2);
  const [tag, eintrag] = db.schreibvorgaenge;
  assert.equal(tag.pfad, 'importTage/2026-12-22');
  assert.ok(tag.daten.fehler.instagram.anmeldung.isEqual(FieldValue.increment(1)));
  assert.match(eintrag.pfad, /^importFehlschlaege\//);
  const {erstelltAm, loeschenAb, ...rest} = eintrag.daten;
  assert.deepEqual(rest, {tag: '2026-12-22', quelle: 'instagram', ursache: 'anmeldung', code: 'not-found',
    link: 'https://www.instagram.com/reel/ABC123/'});
  assert.ok(erstelltAm.isEqual(FieldValue.serverTimestamp()));
  assert.equal(loeschenAb.toMillis(), JETZT.getTime() + LOESCHFRIST_MS);
  assert.equal(LOESCHFRIST_MS, 30 * 24 * 60 * 60 * 1000);
  const alles = JSON.stringify(db.schreibvorgaenge);
  Object.values(GEHEIM).forEach((wert) => assert.ok(!alles.includes(wert), wert));
});

test('mitImportProtokoll: zählt das Ergebnis mit seiner Stufe, wirft Fehler unverändert weiter', async () => {
  const geschrieben = [];
  const {mitImportProtokoll: mit} = ladeMitFakeDb(geschrieben);
  const ergebnis = await mit({link: 'https://www.chefkoch.de/r/1', stufe: 'sonstige'},
      async () => ({title: 'Rotkohl', importStufe: 'microdata'}));
  assert.equal(ergebnis.title, 'Rotkohl');
  assert.ok(geschrieben[0].daten.erfolg.web.microdata);

  const fehler = fehlerMitUrsache('keinRezept', 'not-found');
  await assert.rejects(mit({link: 'https://pin.it/x', stufe: 'sonstige'}, async () => {
    throw fehler;
  }), (e) => e === fehler);
  assert.ok(geschrieben.some((s) => s.daten.fehler && s.daten.fehler.pinterest.keinRezept));

  // Der nächtliche Testlauf zählt nicht
  const vorher = geschrieben.length;
  await mit({link: '', stufe: 'foto', testlauf: true}, async () => ({title: 'Test'}));
  assert.equal(geschrieben.length, vorher);
});

test('Ein Schreibfehler im Protokoll ändert nichts am Import', async () => {
  const kaputt = {collection: () => {
    throw new Error('Firestore weg');
  }};
  const fehler = console.error;
  console.error = () => {};
  try {
    await protokolliereImport({link: 'https://x.de/r', stufe: 'jsonld'}, {db: kaputt});
    await protokolliereImport({link: 'https://x.de/r', fehler: new Error('x')}, {db: kaputt});
  } finally {
    console.error = fehler;
  }
});

test('Aufräumen löscht nur Einträge nach Ablauf der Frist', async () => {
  const db = fakeDb({
    'importFehlschlaege/alt': {loeschenAb: Timestamp.fromMillis(JETZT.getTime() - 1)},
    'importFehlschlaege/neu': {loeschenAb: Timestamp.fromMillis(JETZT.getTime() + 1000)},
  });
  assert.equal(await loescheAbgelaufeneFehlschlaege({db, jetzt: JETZT}), 1);
  assert.deepEqual([...db.store.keys()], ['importFehlschlaege/neu']);
});

/** importProtokoll mit getFirestore auf einen Fake, für mitImportProtokoll ohne db-Parameter. */
function ladeMitFakeDb(geschrieben) {
  purgeFunctionsCache();
  const db = mitDokSet(fakeDb());
  db.schreibvorgaenge = geschrieben;
  const Module = require('module');
  const originalLoad = Module._load;
  Module._load = function(request, parent, isMain, ...args) {
    const echt = originalLoad.call(this, request, parent, isMain, ...args);
    if (request === 'firebase-admin/firestore') return {...echt, getFirestore: () => db};
    return echt;
  };
  try {
    return require('./shared/importProtokoll');
  } finally {
    Module._load = originalLoad;
  }
}
