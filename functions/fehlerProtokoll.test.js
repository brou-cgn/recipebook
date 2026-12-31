/**
 * Fehler auf den Geräten (Tech-Check M29): Was von einer Meldung gespeichert wird, die Grenzen und die Function meldeFehler.
 * Den Text bereinigt fehlerText.js (fehlerText.test.js), die Mail prüft fehlerBericht.test.js.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const {FieldValue} = require('firebase-admin/firestore');
const {
  FAELLE_JE_TAG, JE_ANSCHLUSS_UND_STUNDE, JE_TAG, geraetVon, liesMeldung, neueBremse, nimmFehlerAn,
} = require('./shared/fehlerProtokoll');

const JETZT = new Date('2026-12-31T09:15:00Z');
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15';
const MELDUNG = {
  art: 'absturz', ansicht: 'rezept', text: 'TypeError: undefined is not an object (evaluating \'a.titel\')',
  stelle: ['RecipeDetail-DjK3x9_a.js:1:48213'], version: '4.12.0', finger: true,
};
const anfrage = (meldung, {ip = '80.187.1.2', kennung = IPHONE} = {}) => ({
  rawBody: Buffer.from(typeof meldung === 'string' ? meldung : JSON.stringify(meldung)),
  headers: {'x-forwarded-for': ip, 'user-agent': kennung},
});

/** Verschmilzt wie set(..., {merge: true}) und wertet increment aus. */
function verschmelze(alt, neu) {
  const ergebnis = {...alt};
  for (const [feld, wert] of Object.entries(neu)) {
    if (wert instanceof FieldValue) {
      const [summand] = Object.values(wert).filter((teil) => typeof teil === 'number');
      ergebnis[feld] = summand === undefined ? 'Serverzeit' : (alt?.[feld] ?? 0) + summand;
    } else if (wert && Object.getPrototypeOf(wert) === Object.prototype) {
      ergebnis[feld] = verschmelze(alt?.[feld], wert);
    } else {
      ergebnis[feld] = wert;
    }
  }
  return ergebnis;
}

function fakeDb({kaputt = false} = {}) {
  const store = new Map();
  const db = {
    store,
    transaktionen: 0,
    collection: (name) => ({doc: (id) => ({path: `${name}/${id}`})}),
    runTransaction: async (fn) => {
      db.transaktionen += 1;
      if (kaputt) throw new Error('Firestore nicht erreichbar');
      let geschrieben = false;
      return fn({
        get: async ({path}) => {
          assert.equal(geschrieben, false, 'Transaktion liest nach dem Schreiben');
          return {exists: store.has(path), data: () => store.get(path)};
        },
        set: ({path}, daten, {merge} = {}) => {
          geschrieben = true;
          store.set(path, verschmelze(merge ? store.get(path) : undefined, daten));
        },
      });
    },
  };
  return db;
}
const faelle = (db) => [...db.store].filter(([pfad]) => pfad.startsWith('fehlerFaelle/')).map(([, fall]) => fall);
const start = (optionen) => {
  const db = fakeDb(optionen);
  const bremse = neueBremse();
  return {db, bremse, melde: (meldung, von, jetzt = JETZT) => nimmFehlerAn(anfrage(meldung, von), {db, jetzt, bremse})};
};

test('eine Meldung zählt je Berliner Tag, Fehlerart und Ansicht und legt einen Fall für 30 Tage an', async () => {
  const {db, melde} = start();
  await melde(MELDUNG, undefined, new Date('2026-12-31T23:30:00Z'));
  assert.deepEqual(db.store.get('fehlerTage/2027-01-01'), {
    tag: '2027-01-01', version: 1, anzahl: 1, faelle: 1, fehler: {absturz: {rezept: 1}},
  });
  const [{loeschenAb, ...fall}] = faelle(db);
  assert.deepEqual(fall, {
    tag: '2027-01-01', art: 'absturz', ansicht: 'rezept', text: MELDUNG.text, stelle: MELDUNG.stelle, version: '4.12.0',
    geraet: 'iPhone', anzahl: 1, erstelltAm: 'Serverzeit',
  });
  assert.equal(loeschenAb.toDate().toISOString(), '2027-01-30T23:30:00.000Z');
});

test('derselbe Fehler auf einem zweiten Gerät erhöht die Anzahl, ein anderer ist ein eigener Fall', async () => {
  const {db, melde} = start();
  await melde(MELDUNG);
  await melde(MELDUNG, {ip: '80.187.1.3'});
  await melde({...MELDUNG, stelle: ['index-Abcd1234.js:1:7']});
  assert.deepEqual(faelle(db).map(({anzahl}) => anzahl), [2, 1]);
  const {anzahl, faelle: verschiedene, fehler} = db.store.get('fehlerTage/2026-12-31');
  assert.deepEqual([anzahl, verschiedene, fehler], [3, 2, {absturz: {rezept: 3}}]);
});

test('gespeichert wird nur Bekanntes: keine IP, kein User-Agent, keine ID, keine fremden Felder', async () => {
  const {db, melde} = start();
  await melde({
    art: 'constructor', ansicht: 'recipes/8fKq2LmZpX0aBcDeFgHi', text: 'Error: Rezept 8fKq2LmZpX0aBcDeFgHi von anna@example.test fehlt',
    stelle: ['https://x.de/a.js:1:2', 'gut-1.js:1:2', 7], version: '<b>', uid: 'Xy7pQ2mNvB4sLkJhGfDsAzTr1cW3', name: 'Anna',
  });
  const [{loeschenAb, erstelltAm, ...fall}] = faelle(db);
  assert.ok(loeschenAb && erstelltAm);
  assert.deepEqual(fall, {
    tag: '2026-12-31', art: 'sonstige', ansicht: 'sonstige', text: 'Error: Rezept [ID] von [E-Mail] fehlt', stelle: ['gut-1.js:1:2'],
    version: 'unbekannt', geraet: 'iPhone', anzahl: 1,
  });
  assert.doesNotMatch(JSON.stringify([...db.store]), /80\.187|AppleWebKit|8fKq|Xy7p|Anna|anna/);
});

test('was keine Meldung ist, fällt weg', () => {
  for (const roh of ['', 'kein JSON', 'null', '[]', '{}', '{"text":7}', '{"text":"  "}', JSON.stringify({text: 'x'.repeat(5000)}), undefined]) {
    assert.equal(liesMeldung(roh, IPHONE), null, String(roh).slice(0, 20));
  }
  // Eine Liste statt eines Textes würde sonst mitgespeichert
  const {art, version} = liesMeldung(JSON.stringify({...MELDUNG, art: ['absturz'], version: ['4.12.0']}), IPHONE);
  assert.deepEqual([art, version], ['sonstige', 'unbekannt']);
});

test('Gerätetyp: das iPad nennt sich Mac und fällt nur durch den Touchscreen auf', () => {
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15';
  assert.deepEqual([
    geraetVon(IPHONE, true), geraetVon(mac, true), geraetVon(mac, false), geraetVon('Mozilla/5.0 (Linux; Android 15; Pixel 9) Mobile Safari', true),
    geraetVon('Mozilla/5.0 (Linux; Android 15; SM-X710) Safari', true), geraetVon('Mozilla/5.0 (Windows NT 10.0)', true), geraetVon(undefined, false),
  ], ['iPhone', 'iPad', 'Mac', 'Android-Handy', 'Android-Tablet', 'Windows', 'anderes Gerät']);
});

test('je Anschluss und Stunde nur eine begrenzte Zahl, danach wird nicht einmal gelesen', async () => {
  const {db, melde} = start();
  for (let i = 0; i < JE_ANSCHLUSS_UND_STUNDE + 5; i++) await melde(MELDUNG);
  assert.equal(db.transaktionen, JE_ANSCHLUSS_UND_STUNDE);
  // Ein selbst mitgeschickter X-Forwarded-For hilft nicht, ein anderer Anschluss und die nächste Stunde zählen für sich
  await melde(MELDUNG, {ip: '8.8.8.8, 80.187.1.2'});
  assert.equal(db.transaktionen, JE_ANSCHLUSS_UND_STUNDE);
  await melde(MELDUNG, {ip: '80.187.1.3'});
  await melde(MELDUNG, undefined, new Date('2026-12-31T10:00:00Z'));
  assert.equal(db.transaktionen, JE_ANSCHLUSS_UND_STUNDE + 2);
});

test('insgesamt: höchstens 500 Meldungen und 50 verschiedene Fehler am Tag, am nächsten geht es weiter', async () => {
  const {db, melde} = start();
  const ip = (nummer) => ({ip: `80.187.${Math.floor(nummer / 200)}.${nummer % 200}`});
  // Im Text zählten Ziffern als Kennung
  const text = (nummer) => `Error: Fehler ${String.fromCharCode(97 + Math.floor(nummer / 26), 97 + (nummer % 26))}`;
  for (let i = 0; i < JE_TAG + 20; i++) await melde({...MELDUNG, text: text(i)}, ip(i));
  const {anzahl, faelle: verschiedene} = db.store.get('fehlerTage/2026-12-31');
  assert.deepEqual([anzahl, verschiedene, faelle(db).length], [JE_TAG, FAELLE_JE_TAG, FAELLE_JE_TAG]);
  // Die erste abgelehnte liest noch nach, danach weiß es die Instanz
  assert.equal(db.transaktionen, JE_TAG + 1);
  await melde(MELDUNG, undefined, new Date('2027-01-01T09:00:00Z'));
  assert.equal(db.store.get('fehlerTage/2027-01-01').anzahl, 1);
});

test('scheitert das Speichern, wirft nichts, und im Protokoll steht nur der Grund', async (t) => {
  const protokoll = t.mock.method(console, 'error', () => {});
  await start({kaputt: true}).melde(MELDUNG);
  assert.deepEqual(protokoll.mock.calls.map(({arguments: teile}) => teile.join(' ')),
      ['nimmFehlerAn: Speichern fehlgeschlagen: Firestore nicht erreichbar']);
});
