/**
 * Tests für die Nutzungszähler (Fahrplan zum Abendplaner, Paket 5; nutzungZaehler.js).
 * Kernbeleg: Kein Zähler-Dokument enthält einen Namen, eine uid oder eine ID, auch wenn die
 * gelesenen Daten voll davon sind; jedes Blatt ist eine Zahl aus dem festen Schema.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  MAX_DOKUMENTE,
  NACHTLAUF_GRUPPEN,
  QUELLEN,
  VERSION,
  ZAEHLER_SCHEMA,
  berechneTage,
  leererTag,
  nutzungZaehlen,
  pruefeZaehler,
  quelleAusUrl,
  tageVor,
  zaehleKochsitzung,
} = require('./nutzungZaehler');

class FakeTimestamp {
  constructor(ms) {
    this.ms = ms;
  }
  toDate() {
    return new Date(this.ms);
  }
  toMillis() {
    return this.ms;
  }
}
const ts = (iso) => new FakeTimestamp(Date.parse(iso));

const FieldValue = {
  increment: (n) => ({__op: 'increment', n}),
  serverTimestamp: () => ({__op: 'serverTimestamp'}),
};

// Firestore vergleicht nur Werte gleichen Typs: Zeitpunkt mit Zeitpunkt, Text mit Text.
function vergleichbar(wert) {
  if (wert instanceof FakeTimestamp) return {typ: 'zeit', wert: wert.ms};
  if (wert instanceof Date) return {typ: 'zeit', wert: wert.getTime()};
  if (typeof wert === 'string') return {typ: 'text', wert};
  return {typ: typeof wert, wert};
}
function erfuellt(gespeichert, op, soll) {
  if (op === 'in') return soll.includes(gespeichert);
  const a = vergleichbar(gespeichert);
  const b = vergleichbar(soll);
  if (gespeichert === undefined || a.typ !== b.typ) return false;
  if (op === '==') return a.wert === b.wert;
  if (op === '>=') return a.wert >= b.wert;
  if (op === '<=') return a.wert <= b.wert;
  if (op === '<') return a.wert < b.wert;
  throw new Error(`Operator ${op} fehlt im Fake`);
}

/** Wert an einem Pfad wie 'ablauf.berechnetAm'. */
const wertAn = (daten, pfad) => pfad.split('.').reduce((knoten, teil) => (knoten ? knoten[teil] : undefined), daten);
/** Nur die gewählten Felder, verschachtelte behalten wie im Admin SDK ihren Pfad. */
function waehle(daten, felder) {
  const aus = {};
  for (const feld of felder) {
    const wert = wertAn(daten, feld);
    if (wert === undefined) continue;
    const teile = feld.split('.');
    let knoten = aus;
    teile.slice(0, -1).forEach((teil) => {
      knoten = knoten[teil] = knoten[teil] || {};
    });
    knoten[teile[teile.length - 1]] = wert;
  }
  return aus;
}

function mische(bisher, neu) {
  const aus = {...(bisher || {})};
  for (const [feld, wert] of Object.entries(neu)) {
    if (wert && wert.__op === 'increment') aus[feld] = (typeof aus[feld] === 'number' ? aus[feld] : 0) + wert.n;
    else if (wert && wert.__op === 'serverTimestamp') aus[feld] = 'SERVERZEIT';
    else if (wert && typeof wert === 'object' && !Array.isArray(wert) && !(wert instanceof FakeTimestamp)) {
      aus[feld] = mische(aus[feld], wert);
    } else aus[feld] = wert;
  }
  return aus;
}

/**
 * Nachbau der benutzten Admin-SDK-Oberfläche: collection/collectionGroup, where (==, >=, <=, <,
 * in), select, limit, get; doc().set mit merge; batch().set mit mergeFields.
 */
function fakeDb(seed = {}) {
  const store = new Map(Object.entries(seed));
  const abfragen = [];
  const refVon = (pfad) => {
    const teile = pfad.split('/');
    const kette = (bis) => {
      if (bis <= 0) return null;
      const id = teile[bis - 1];
      return {id, path: teile.slice(0, bis).join('/'), parent: kette(bis - 1)};
    };
    return kette(teile.length);
  };
  const abfrage = (passt, name, filter = [], felder = null, grenze = null) => ({
    where: (feld, op, wert) => abfrage(passt, name, [...filter, {feld, op, wert}], felder, grenze),
    select: (...auswahl) => abfrage(passt, name, filter, auswahl, grenze),
    limit: (n) => abfrage(passt, name, filter, felder, n),
    get: async () => {
      abfragen.push({name, filter, felder, grenze});
      let docs = [...store.entries()]
          .filter(([pfad]) => passt(pfad))
          .filter(([, daten]) => filter.every(({feld, op, wert}) => erfuellt(wertAn(daten, feld), op, wert)));
      if (grenze !== null) docs = docs.slice(0, grenze);
      return {
        docs: docs.map(([pfad, daten]) => ({
          id: pfad.split('/').pop(),
          ref: refVon(pfad),
          data: () => (felder ? waehle(daten, felder) : {...daten}),
        })),
      };
    },
  });
  const docRef = (pfad) => ({
    path: pfad,
    set: async (daten, optionen) => {
      assert.ok(optionen && optionen.merge, 'Trigger schreibt nur mit merge');
      store.set(pfad, mische(store.get(pfad), daten));
    },
  });
  const db = {
    store,
    abfragen,
    collection: (name) => ({
      ...abfrage((pfad) => pfad.split('/').length === 2 && pfad.startsWith(`${name}/`), name),
      doc: (id) => docRef(`${name}/${id}`),
    }),
    collectionGroup: (name) => abfrage((pfad) => {
      const teile = pfad.split('/');
      return teile.length % 2 === 0 && teile[teile.length - 2] === name;
    }, `group:${name}`),
    batch() {
      const schritte = [];
      return {
        set: (ref, daten, optionen) => schritte.push({ref, daten, optionen}),
        commit: async () => {
          for (const {ref, daten, optionen} of schritte) {
            assert.ok(optionen && Array.isArray(optionen.mergeFields), 'Nachtlauf schreibt mit mergeFields');
            const bisher = {...(store.get(ref.path) || {})};
            for (const feld of optionen.mergeFields) {
              assert.ok(feld in daten, `mergeFields nennt ${feld}, das in den Daten fehlt`);
              bisher[feld] = mische({}, {[feld]: daten[feld]})[feld];
            }
            store.set(ref.path, bisher);
          }
        },
      };
    },
  };
  return db;
}

// Lauf am 22.12.2026 um 4:45 Berlin (MEZ = UTC+1): gerechnet werden der 15. bis 21.12.
const JETZT = new Date('2026-12-22T03:45:00Z');
const TAG = '2026-12-21';

// Kennungen und Namen, die nie in einem Zähler-Dokument auftauchen dürfen.
const GEHEIM = {
  anna: 'uid-anna-7f3k',
  ben: 'uid-ben-9q2m',
  gast: 'uid-gast-1x8z',
  annaName: 'Anna Beispielfrau',
  benName: 'Ben Mustermann',
  menue: 'menue-geheim-42',
  menueSpaeter: 'menue-spaeter-43',
  rezept: ['rezept-a-geheim', 'rezept-b-geheim', 'rezept-c-geheim', 'rezept-d-geheim'],
  event: 'event-geheim-7',
  url: 'https://www.instagram.com/reel/GEHEIMCODE123/',
  titel: 'Omas geheimer Rehrücken',
};

function seedMitPersonen() {
  const [a, b, c, d] = GEHEIM.rezept;
  return {
    // Menü für den 21.12. mit Event, vier Gerichte, am 18.12. angelegt (also für später).
    [`menus/${GEHEIM.menue}`]: {
      name: 'Weihnachtsessen bei Anna', authorId: GEHEIM.anna, menuDate: TAG, eventId: GEHEIM.event,
      eventOwnerId: GEHEIM.anna, createdAt: ts('2026-12-18T19:00:00Z'),
      sections: [{name: 'Vorspeise', recipeIds: [a]}, {name: 'Hauptgang', recipeIds: [b, c]}, {name: 'Dessert', recipeIds: [d]}],
      descriptionGuestIds: ['gast-1'],
    },
    // Am 21.12. angelegt für den 24.12., drei Gerichte, ohne Event.
    [`menus/${GEHEIM.menueSpaeter}`]: {
      name: 'Heiligabend', authorId: GEHEIM.ben, menuDate: '2026-12-24', createdAt: ts('2026-12-21T10:00:00Z'),
      sections: [{name: 'Alles', recipeIds: [a, b, c]}],
      // Ablauf am 20.12. einmal und am 21.12. zweimal gerechnet; ein Tag außerhalb des Fensters zählt nicht.
      ablauf: {berechnetAm: Date.parse('2026-12-21T18:00:00Z'), rechenTage: {'2026-12-01': 4, '2026-12-20': 1, [TAG]: 2},
        rezepte: {[a]: {abschnitte: {a1: {kurz: {de: GEHEIM.titel}}}}}},
    },
    // Am 21.12. angelegt, Datum = Anlegetag (Standard im Formular): nicht für später.
    'menus/m-heute': {
      name: 'Schnell', authorId: GEHEIM.ben, menuDate: TAG, createdAt: ts('2026-12-21T11:00:00Z'),
      sections: [{name: 'Hauptgang', recipeIds: [a]}],
      ablauf: {berechnetAm: Date.parse('2026-12-21T12:00:00Z'), rechenTage: {[TAG]: 1, [GEHEIM.anna]: 7}},
    },
    // Ablauf zuletzt vor dem Fenster gerechnet
    'menus/m-alt': {
      name: 'Alt', authorId: GEHEIM.ben, menuDate: '2026-11-01', createdAt: ts('2026-10-30T11:00:00Z'), sections: [],
      ablauf: {berechnetAm: Date.parse('2026-11-01T12:00:00Z'), rechenTage: {'2026-11-01': 3}},
    },
    // Event am 21.12. unter users/{uid}/events, mit Gästenamen.
    [`users/${GEHEIM.anna}/events/${GEHEIM.event}`]: {
      eventName: 'Weihnachten', date: TAG, createdAt: ts('2026-12-17T08:00:00Z'),
      guestNamesById: {'gast-1': GEHEIM.benName},
    },
    [`users/${GEHEIM.ben}/events/ev-ohne-menue`]: {eventName: 'Grillen', date: TAG},
    // Kochtagebuch: zwei Gerichte des Menüs am 21.12. gekocht, einer davon am 22.12. nachgetragen.
    'cookDates/k1': {userId: GEHEIM.anna, recipeId: b, date: ts('2026-12-21T18:00:00Z'), createdAt: ts('2026-12-21T21:00:00Z')},
    'cookDates/k2': {userId: GEHEIM.ben, recipeId: d, date: ts('2026-12-21T12:00:00Z'), createdAt: ts('2026-12-22T01:30:00Z')},
    // Rezepte: zwei neu (Timestamp und ISO-Text), dazu ein unfertiger Import und eine Version.
    [`recipes/${a}`]: {title: GEHEIM.titel, authorId: GEHEIM.anna, authorName: GEHEIM.annaName,
      createdAt: ts('2026-12-21T09:00:00Z'), sourceUrl: GEHEIM.url},
    [`recipes/${b}`]: {title: 'Rotkohl', authorId: GEHEIM.ben, createdAt: '2026-12-21T15:00:00.000Z',
      sourceUrl: 'https://www.chefkoch.de/rezepte/123'},
    'recipes/r-temp': {title: 'Import läuft', authorId: GEHEIM.anna, createdAt: ts('2026-12-21T09:30:00Z'),
      isTemp: true, importStatus: 'pending', sourceUrl: 'https://vm.tiktok.com/abc'},
    'recipes/r-version': {title: 'Rotkohl v2', authorId: GEHEIM.ben, createdAt: ts('2026-12-21T16:00:00Z'),
      parentRecipeId: b},
    // Importfehler aus den Tageszählern des Import-Protokolls (Paket 4, PR 3): je Quelle die Summe über alle
    // Ursachen; Erfolge, unbekannte Quellen und Unsinn zählen nicht, ein Tag außerhalb des Fensters auch nicht.
    [`importTage/${TAG}`]: {tag: TAG, version: 1,
      erfolg: {youtube: {jsonld: 4}, web: {bildschirmfoto: 2}},
      fehler: {instagram: {anmeldung: 1}, pinterest: {keinRezept: 1}, ohneLink: {videoZuGross: 1},
        web: {sonstiges: -2, keinRezept: 'viele'}, unbekannt: {keinRezept: 9}}},
    'importTage/2026-11-01': {tag: '2026-11-01', version: 1, fehler: {web: {keinRezept: 7}}},
    // KI-Tageslimit je Person und Tag, die uid steckt in der ID.
    [`aiScanLimits/${GEHEIM.anna}_${TAG}`]: {date: TAG, count: 3},
    [`aiScanLimits/${GEHEIM.ben}_${TAG}`]: {date: TAG, count: 2},
    // App-Aufrufe mit Namen; Gäste zählen nicht.
    'appCalls/c1': {userId: GEHEIM.anna, userVorname: 'Anna', userNachname: 'Beispielfrau', isGuest: false,
      timestamp: ts('2026-12-21T08:00:00Z')},
    'appCalls/c2': {userId: GEHEIM.anna, userVorname: 'Anna', isGuest: false, timestamp: ts('2026-12-16T08:00:00Z')},
    'appCalls/c3': {userId: GEHEIM.ben, userVorname: 'Ben', isGuest: false, timestamp: ts('2026-12-10T08:00:00Z')},
    'appCalls/c4': {userId: GEHEIM.gast, isGuest: true, timestamp: ts('2026-12-21T08:00:00Z')},
  };
}

/** Alle Blätter eines Objekts mit Pfad. */
function blaetter(wert, pfad = '') {
  if (wert && typeof wert === 'object' && !Array.isArray(wert)) {
    return Object.entries(wert).flatMap(([feld, kind]) => blaetter(kind, pfad ? `${pfad}.${feld}` : feld));
  }
  return [{pfad, wert}];
}
const schemaPfade = new Set(blaetter(ZAEHLER_SCHEMA).map(({pfad}) => pfad));

test('kein Zähler-Dokument enthält einen Namen, eine uid oder eine ID; nur Zahlen aus dem Schema', async () => {
  const db = fakeDb(seedMitPersonen());
  await zaehleKochsitzung({db, FieldValue, jetzt: new Date('2026-12-21T17:00:00Z'),
    vorher: {recipes: [{id: GEHEIM.rezept[0], stepIndex: 2}], deviceId: 'd_geraet'},
    nachher: {recipes: [{id: GEHEIM.rezept[0], stepIndex: 2}, {id: GEHEIM.rezept[1], stepIndex: 0}], deviceId: 'd_geraet'}});
  await nutzungZaehlen({db, FieldValue, jetzt: JETZT});

  const dokumente = [...db.store.entries()].filter(([pfad]) => pfad.startsWith('nutzungTage/'));
  assert.equal(dokumente.length, 7);
  const alles = JSON.stringify(dokumente);
  const verboten = [GEHEIM.anna, GEHEIM.ben, GEHEIM.gast, GEHEIM.annaName, GEHEIM.benName, 'Anna', 'Ben', 'Beispielfrau',
    GEHEIM.menue, GEHEIM.menueSpaeter, GEHEIM.event, ...GEHEIM.rezept, GEHEIM.url, 'GEHEIMCODE', 'instagram.com',
    GEHEIM.titel, 'gast-1', 'd_geraet', 'Weihnacht', 'chefkoch'];
  for (const wort of verboten) assert.ok(!alles.includes(wort), `Zähler-Dokument enthält ${wort}`);

  for (const [pfad, daten] of dokumente) {
    assert.equal(daten.tag, pfad.split('/')[1]);
    for (const {pfad: feld, wert} of blaetter(daten)) {
      if (feld === 'tag') assert.match(wert, /^\d{4}-\d{2}-\d{2}$/);
      else if (feld === 'berechnetAm') assert.equal(wert, 'SERVERZEIT');
      else if (feld === 'version') assert.equal(wert, 2);
      else {
        assert.ok(schemaPfade.has(feld), `unbekanntes Feld ${feld}`);
        assert.ok(Number.isSafeInteger(wert) && wert >= 0, `${feld} ist keine ganze Zahl ab 0`);
      }
    }
  }
});

test('die Zähler des Tages stimmen mit den Testdaten überein', async () => {
  const db = fakeDb(seedMitPersonen());
  await nutzungZaehlen({db, FieldValue, jetzt: JETZT});
  const tag = db.store.get(`nutzungTage/${TAG}`);
  assert.deepEqual(tag.menues, {neu: 2, fuerSpaeter: 1, mitEvent: 0, abDreiGerichten: 1});
  assert.deepEqual(tag.ablaeufe, {gerechnet: 3});
  assert.deepEqual(db.store.get('nutzungTage/2026-12-20').ablaeufe, {gerechnet: 1});
  assert.deepEqual(tag.abende, {geplant: 1, gekocht: 1, gerichteGeplant: 4, gerichteGekocht: 2});
  assert.deepEqual(tag.kochtagebuch, {neu: 1}); // der Nachtrag zählt am 22.12.
  assert.deepEqual(tag.events, {neu: 0, amTag: 2, mitMenue: 1});
  assert.deepEqual(tag.rezepte, {neu: 2, perLink: {instagram: 1, tiktok: 0, youtube: 0, pinterest: 0, facebook: 0, web: 1}});
  assert.deepEqual(tag.importFehler,
      {instagram: 1, tiktok: 0, youtube: 0, pinterest: 1, facebook: 0, web: 0, ohneLink: 1});
  assert.deepEqual(tag.ki, {scanAufrufe: 5});
  // Anna am 21. und 16. (im Fenster 15.–21.), Ben nur am 10.; der Gast zählt nicht.
  assert.deepEqual(tag.personen, {aktiv7Tage: 1, planend7Tage: 2});

  const frueher = db.store.get('nutzungTage/2026-12-18');
  assert.equal(frueher.menues.neu, 1);
  assert.equal(frueher.menues.fuerSpaeter, 1);
  assert.equal(frueher.menues.mitEvent, 1);
  assert.equal(frueher.personen.planend7Tage, 1);
  assert.equal(db.store.get('nutzungTage/2026-12-17').events.neu, 1);
  assert.equal(db.store.get('nutzungTage/2026-12-15').personen.aktiv7Tage, 1); // Ben am 10. liegt im Fenster 9.–15.
});

test('der Nachtlauf lässt den Zähler der Kochsitzungen stehen und überschreibt seine eigenen Felder', async () => {
  const db = fakeDb({
    ...seedMitPersonen(),
    [`nutzungTage/${TAG}`]: {tag: TAG, version: 1, kochsitzungen: {mehrereRezepte: 3}, menues: {neu: 99}},
  });
  await nutzungZaehlen({db, FieldValue, jetzt: JETZT});
  await nutzungZaehlen({db, FieldValue, jetzt: JETZT});
  const tag = db.store.get(`nutzungTage/${TAG}`);
  assert.deepEqual(tag.kochsitzungen, {mehrereRezepte: 3});
  assert.equal(tag.menues.neu, 2);
  assert.deepEqual(Object.keys(tag).sort(), ['berechnetAm', 'tag', 'version', ...Object.keys(ZAEHLER_SCHEMA)].sort());
});

test('ein Tag ohne Aktivität wird trotzdem geschrieben, mit lauter Nullen', async () => {
  const db = fakeDb({});
  await nutzungZaehlen({db, FieldValue, jetzt: JETZT});
  const tag = db.store.get(`nutzungTage/${TAG}`);
  for (const gruppe of NACHTLAUF_GRUPPEN) assert.deepEqual(tag[gruppe], leererTag()[gruppe]);
});

test('jede Abfrage hat ein Limit; wird es erreicht, bricht der Lauf ab, statt zu wenig zu zählen', async () => {
  const db = fakeDb({});
  await nutzungZaehlen({db, FieldValue, jetzt: JETZT});
  assert.ok(db.abfragen.length >= 12);
  for (const abfrage of db.abfragen) {
    assert.equal(abfrage.grenze, MAX_DOKUMENTE, `${abfrage.name} ohne Limit`);
    assert.ok(abfrage.filter.length > 0, `${abfrage.name} ohne where`);
    assert.ok(Array.isArray(abfrage.felder), `${abfrage.name} ohne select`);
  }

  const seed = {};
  for (let i = 0; i < MAX_DOKUMENTE; i += 1) seed[`appCalls/c${i}`] = {userId: `u${i}`, timestamp: ts('2026-12-20T10:00:00Z')};
  await assert.rejects(nutzungZaehlen({db: fakeDb(seed), FieldValue, jetzt: JETZT}), /appCalls\.timestamp erreicht/);
});

test('vom Ablauf liest der Nachtlauf nur die Rechentage; Unsinn zählt nicht, Ausreißer nur bis zur Grenze', async () => {
  const db = fakeDb({});
  await nutzungZaehlen({db, FieldValue, jetzt: JETZT});
  const abfrage = db.abfragen.find(({filter}) => filter.some(({feld}) => feld === 'ablauf.berechnetAm'));
  assert.deepEqual(abfrage.felder, ['ablauf.rechenTage']);

  const gezaehlt = (rechenTage) => berechneTage({rechenTage}, [TAG]).get(TAG).ablaeufe.gerechnet;
  assert.equal(gezaehlt([undefined, null, 'x', [TAG], {[TAG]: -3}, {[TAG]: '4'}, {[TAG]: 1.5}, {[TAG]: 2}]), 2);
  assert.equal(gezaehlt([{[TAG]: 100000}, {[TAG]: 1}]), 51);
});

test('App-Aufrufe werden ohne Namen gelesen', async () => {
  const db = fakeDb({});
  await nutzungZaehlen({db, FieldValue, jetzt: JETZT});
  const appCalls = db.abfragen.find((abfrage) => abfrage.name === 'appCalls');
  assert.deepEqual(appCalls.felder, ['userId', 'isGuest', 'timestamp']);
});

test('zaehleKochsitzung zählt nur den Wechsel auf mindestens zwei Rezepte, ohne Kennung', async () => {
  const fall = async (vorher, nachher) => {
    const db = fakeDb({});
    const gezaehlt = await zaehleKochsitzung({db, FieldValue, jetzt: new Date('2026-12-21T23:30:00Z'), vorher, nachher});
    return {gezaehlt, db};
  };
  const sitzung = (n) => ({recipes: Array.from({length: n}, (_, i) => ({id: `uid-rezept-${i}`, stepIndex: 0})),
    deviceId: 'd_geheim'});
  assert.equal((await fall(sitzung(1), sitzung(2))).gezaehlt, true);
  assert.equal((await fall(null, sitzung(3))).gezaehlt, true);
  assert.equal((await fall(sitzung(2), sitzung(3))).gezaehlt, false);
  assert.equal((await fall(sitzung(2), sitzung(2))).gezaehlt, false);
  assert.equal((await fall(sitzung(2), sitzung(0))).gezaehlt, false);
  assert.equal((await fall(sitzung(2), null)).gezaehlt, false);
  assert.equal((await fall(sitzung(0), sitzung(1))).gezaehlt, false);

  const {db} = await fall(sitzung(1), sitzung(2));
  // 23:30 UTC am 21.12. ist in Berlin schon der 22.12.
  assert.deepEqual([...db.store.keys()], ['nutzungTage/2026-12-22']);
  assert.deepEqual(db.store.get('nutzungTage/2026-12-22'),
      {tag: '2026-12-22', version: 2, kochsitzungen: {mehrereRezepte: 1}});
});

test('pruefeZaehler lässt nur bekannte Felder mit ganzen Zahlen ab 0 durch', () => {
  assert.doesNotThrow(() => pruefeZaehler(leererTag()));
  const mit = (aendern) => {
    const zaehler = leererTag();
    aendern(zaehler);
    return () => pruefeZaehler(zaehler);
  };
  assert.throws(mit((z) => {
    z.personen[GEHEIM.anna] = 1;
  }), /personen enthält unbekannte Felder/);
  assert.throws(mit((z) => {
    z.menues.neu = GEHEIM.annaName;
  }), /menues\.neu ist keine ganze Zahl/);
  assert.throws(mit((z) => {
    z.ki.scanAufrufe = -1;
  }), /ki\.scanAufrufe/);
  assert.throws(mit((z) => {
    z.rezepte.perLink.instagram = 1.5;
  }), /rezepte\.perLink\.instagram/);
  assert.throws(mit((z) => {
    z.rezepte.perLink = [1];
  }), /rezepte\.perLink ist keine Gruppe/);
  assert.throws(mit((z) => {
    delete z.abende.gekocht;
  }), /abende fehlt gekocht/);
  assert.throws(mit((z) => {
    z.autoren = {anzahl: 1};
  }), /unbekannte Gruppe/);
  // Die Meldung nennt nie den Wert.
  assert.throws(mit((z) => {
    z.menues.neu = GEHEIM.annaName;
  }), (fehler) => !fehler.message.includes(GEHEIM.annaName));
});

test('die Quellen sind die der Link-Erkennung; eine neue Plattform braucht eine neue Version', () => {
  // Kommt in shared/linkQuelle.js eine Plattform dazu, ändert sich das Schema der Tagesdokumente:
  // dann VERSION erhöhen und diese Liste anpassen.
  assert.deepEqual([...QUELLEN], ['instagram', 'tiktok', 'youtube', 'pinterest', 'facebook', 'web']);
  assert.equal(VERSION, 2);
});

test('quelleAusUrl kennt nur feste Kategorien', () => {
  assert.equal(quelleAusUrl('https://www.instagram.com/reel/abc/'), 'instagram');
  assert.equal(quelleAusUrl('https://m.instagram.com/p/abc/'), 'instagram');
  assert.equal(quelleAusUrl('instagram.com/name/reel/abc'), 'instagram');
  assert.equal(quelleAusUrl('https://vm.tiktok.com/ZMabc/'), 'tiktok');
  assert.equal(quelleAusUrl('https://youtu.be/abc'), 'youtube');
  assert.equal(quelleAusUrl('https://www.youtube.com/shorts/abc'), 'youtube');
  assert.equal(quelleAusUrl('https://www.pinterest.de/pin/1/'), 'pinterest');
  assert.equal(quelleAusUrl('https://pin.it/abc'), 'pinterest');
  assert.equal(quelleAusUrl('https://fb.watch/abc/'), 'facebook');
  assert.equal(quelleAusUrl('https://www.facebook.com/share/r/abc'), 'facebook');
  assert.equal(quelleAusUrl('https://www.chefkoch.de/rezepte/1'), 'web');
  assert.equal(quelleAusUrl('https://notinstagram.com/x'), 'web');
  assert.equal(quelleAusUrl('kein link'), 'web');
});

test('tageVor rechnet die 7 Berliner Tage vor heute, auch kurz nach Mitternacht', () => {
  assert.deepEqual(tageVor(JETZT),
      ['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21']);
  // 23:30 UTC am 31.12. ist in Berlin schon der 1.1.
  assert.deepEqual(tageVor(new Date('2026-12-31T23:30:00Z'), 2), ['2026-12-30', '2026-12-31']);
});

test('berechneTage zählt Menüs ohne gültiges Datum nicht als Abend und Gerichte je Menü nur einmal', () => {
  const zaehler = berechneTage({
    menuesAmTag: [
      {menuDate: TAG, sections: [{recipeIds: ['a', 'b']}, {recipeIds: ['b', 'c']}]},
      {menuDate: 'kaputt', sections: [{recipeIds: ['a', 'b', 'c']}]},
      {menuDate: TAG, recipeIds: ['a', 'b'], sections: [{recipeIds: ['c']}]},
      {menuDate: TAG, sections: [{recipeIds: ['a', 'b']}]},
    ],
    kochtermine: [{recipeId: 'c', date: ts('2026-12-21T10:00:00Z')}, {recipeId: 'a', date: ts('2026-12-20T10:00:00Z')}],
  }, [TAG]);
  assert.deepEqual(zaehler.get(TAG).abende, {geplant: 2, gekocht: 2, gerichteGeplant: 6, gerichteGekocht: 2});
});
