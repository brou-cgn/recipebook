/**
 * Vorschaubilder der Rezeptfotos (Tech-Check P54): Wer braucht eins, wie groß wird es, und was der Wochenlauf an
 * einem Rezept ändert – und was nicht.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const {FieldPath} = require('firebase-admin/firestore');
const {
  KARTEN_BREITE, brauchtVorschaubild, holeVorschaubilderNach, kartenDatei, verkleinere,
} = require('./shared/vorschaubilder');

const foto = (nr) => `https://firebasestorage.googleapis.com/v0/b/b/o/recipes%2F${nr}.jpg?alt=media`;
const ALT = 'https://firebasestorage.googleapis.com/v0/b/b/o/thumbnails%2Frecipe-thumb-1.jpg?alt=media';
const NEU_APP = 'https://firebasestorage.googleapis.com/v0/b/b/o/thumbnails%2Fkarte-1.jpg?alt=media';
const NEU_SERVER = 'https://storage.googleapis.com/b/thumbnails/karte-r1-abc.jpg';

const jpeg = (width, height) => sharp({create: {width, height, channels: 3, background: '#884422'}}).jpeg().toBuffer();

/** recipes wie in Firestore: seitenweise nach Dokument-ID mit select, Transaktion mit get und update. */
function fakeDb(rezepte) {
  const store = new Map(Object.entries(rezepte));
  const geschrieben = [];
  const abfragen = [];
  const ref = (id) => ({id});
  return {
    store,
    geschrieben,
    abfragen,
    collection: (name) => ({
      orderBy: (feld) => ({
        select: (...felder) => ({
          limit: (anzahl) => {
            assert.ok(feld.isEqual(FieldPath.documentId()));
            const seite = (ab) => ({
              startAfter: (doc) => seite(doc.id),
              get: async () => {
                abfragen.push({name, felder, anzahl, ab});
                const ids = [...store.keys()].sort().filter((id) => ab === null || id > ab).slice(0, anzahl);
                return {docs: ids.map((id) => ({id, ref: ref(id), data: () => ({images: store.get(id).images})}))};
              },
            });
            return seite(null);
          },
        }),
      }),
    }),
    runTransaction: async (arbeit) => arbeit({
      get: async ({id}) => ({exists: store.has(id), data: () => store.get(id)}),
      update: ({id}, felder) => {
        geschrieben.push({id, felder});
        store.set(id, {...store.get(id), ...felder});
      },
    }),
  };
}

function fakeBucket() {
  const dateien = new Map();
  return {
    dateien,
    name: 'b',
    file: (name) => ({
      save: async (inhalt, {metadata}) => dateien.set(name, {inhalt, metadata, oeffentlich: false}),
      makePublic: async () => {
        dateien.get(name).oeffentlich = true;
      },
    }),
  };
}

/** Abruf, der je Adresse ein Foto liefert; kaputte antworten mit 404. */
function fakeAbruf(original, {kaputt = [], unterwegs} = {}) {
  const abrufe = [];
  const abruf = async (url, optionen) => {
    abrufe.push({url, optionen});
    unterwegs?.(url);
    if (kaputt.includes(url)) return {ok: false, status: 404};
    return {ok: true, status: 200, arrayBuffer: async () => original.buffer.slice(original.byteOffset, original.byteOffset + original.byteLength)};
  };
  return {abruf, abrufe};
}

test('ein Vorschaubild fehlt oder ist noch das kleine alte', () => {
  assert.equal(brauchtVorschaubild({url: foto(1)}), true);
  assert.equal(brauchtVorschaubild({url: foto(1), thumbnailUrl: null}), true);
  assert.equal(brauchtVorschaubild({url: foto(1), thumbnailUrl: ALT}), true);
  assert.equal(brauchtVorschaubild({url: foto(1), thumbnailUrl: NEU_APP}), false);
  assert.equal(brauchtVorschaubild({url: foto(1), thumbnailUrl: NEU_SERVER}), false);
  assert.equal(brauchtVorschaubild({url: 'data:image/png;base64,AAAA'}), false);
  assert.equal(brauchtVorschaubild({}), false);
  assert.equal(brauchtVorschaubild(null), false);
});

test('je Foto derselbe Dateiname, für ein anderes Foto ein anderer', () => {
  assert.match(kartenDatei('r1', foto(1)), /^thumbnails\/karte-r1-[0-9a-f]{16}\.jpg$/);
  assert.equal(kartenDatei('r1', foto(1)), kartenDatei('r1', foto(1)));
  assert.notEqual(kartenDatei('r1', foto(1)), kartenDatei('r1', foto(2)));
  assert.equal(brauchtVorschaubild({url: foto(1), thumbnailUrl: `https://storage.googleapis.com/b/${kartenDatei('r1', foto(1))}`}), false);
});

test('verkleinert auf Kartenbreite, vergrößert nie', async () => {
  const gross = await sharp(await verkleinere(await jpeg(3000, 2000))).metadata();
  assert.deepEqual([gross.format, gross.width, gross.height], ['jpeg', KARTEN_BREITE, 667]);
  const klein = await sharp(await verkleinere(await jpeg(640, 480))).metadata();
  assert.deepEqual([klein.width, klein.height], [640, 480]);
});

test('passt ein Bild in den Rahmen der Link-Vorschau ein (Teilen)', async () => {
  const rahmen = {width: 1200, height: 630, quality: 80};
  const quer = await sharp(await verkleinere(await jpeg(3000, 2000), rahmen)).metadata();
  assert.deepEqual([quer.width, quer.height], [945, 630]);
  // Hochformat vom Handy: quer gespeichert, Drehung in den Metadaten
  const hoch = await sharp(await jpeg(2000, 1000)).withMetadata({orientation: 6}).toBuffer();
  const {width, height} = await sharp(await verkleinere(hoch, rahmen)).metadata();
  assert.deepEqual([width, height], [315, 630]);
});

test('ein hochkant aufgenommenes Handyfoto bleibt hochkant', async () => {
  // Handys speichern quer und schreiben die Drehung in die Metadaten (Orientation 6 = 90 Grad)
  const quer = await sharp(await jpeg(400, 300)).withMetadata({orientation: 6}).toBuffer();
  const {width, height, orientation} = await sharp(await verkleinere(quer)).metadata();
  assert.deepEqual([width, height], [300, 400]);
  assert.ok(orientation === undefined || orientation === 1);
});

test('durchsichtige Flächen werden weiß, nicht schwarz', async () => {
  const png = await sharp({create: {width: 20, height: 20, channels: 4, background: {r: 0, g: 0, b: 0, alpha: 0}}}).png().toBuffer();
  const {data} = await sharp(await verkleinere(png)).raw().toBuffer({resolveWithObject: true});
  assert.ok(data[0] > 250 && data[1] > 250 && data[2] > 250);
});

test('trägt fehlende und alte Vorschaubilder nach und lässt alles andere am Rezept stehen', async () => {
  const db = fakeDb({
    r1: {title: 'Suppe', updatedAt: 'gestern', images: [
      {url: foto(1), isDefault: true, imageBrightness: {isBright: true}},
      {url: foto(2), thumbnailUrl: ALT},
      {url: foto(3), thumbnailUrl: NEU_APP},
    ]},
    ohneFoto: {title: 'Ohne', images: []},
    ganzAlt: {title: 'Ohne Feld images', image: foto(5)},
    fertig: {title: 'Fertig', images: [{url: foto(4), thumbnailUrl: NEU_SERVER}]},
  });
  const bucket = fakeBucket();
  const {abruf, abrufe} = fakeAbruf(await jpeg(1200, 900));

  const ergebnis = await holeVorschaubilderNach({db, bucket, abruf});

  assert.deepEqual(ergebnis, {erzeugt: 2, offen: 0, fehler: []});
  assert.deepEqual(db.abfragen, [{name: 'recipes', felder: ['images'], anzahl: 300, ab: null}]);
  assert.deepEqual(abrufe.map(({url}) => url).sort(), [foto(1), foto(2)]);
  assert.equal(abrufe[0].optionen.beiUeberlaenge, 'fehler');
  assert.deepEqual(db.geschrieben.map(({id, felder}) => [id, Object.keys(felder)]), [['r1', ['images']]]);
  const {images, updatedAt} = db.store.get('r1');
  assert.equal(updatedAt, 'gestern');
  assert.deepEqual(images[0], {
    url: foto(1), isDefault: true, imageBrightness: {isBright: true},
    thumbnailUrl: `https://storage.googleapis.com/b/${kartenDatei('r1', foto(1))}`,
  });
  assert.equal(images[1].thumbnailUrl, `https://storage.googleapis.com/b/${kartenDatei('r1', foto(2))}`);
  assert.equal(images[2].thumbnailUrl, NEU_APP);
  assert.equal(bucket.dateien.size, 2);
  for (const {metadata, oeffentlich} of bucket.dateien.values()) {
    assert.deepEqual(metadata, {contentType: 'image/jpeg', cacheControl: 'public, max-age=31536000'});
    assert.equal(oeffentlich, true);
  }

  // Zweiter Lauf: nichts mehr zu tun
  assert.deepEqual(await holeVorschaubilderNach({db, bucket, abruf}), {erzeugt: 0, offen: 0, fehler: []});
  assert.equal(abrufe.length, 2);
});

test('ein Foto, das sich nicht laden lässt, hält die übrigen nicht auf', async () => {
  const db = fakeDb({r1: {images: [{url: foto(1)}, {url: foto(2)}]}, r2: {images: [{url: foto(3)}]}});
  const {abruf} = fakeAbruf(await jpeg(100, 100), {kaputt: [foto(1), foto(3)]});
  const ergebnis = await holeVorschaubilderNach({db, bucket: fakeBucket(), abruf});
  assert.equal(ergebnis.erzeugt, 1);
  assert.equal(ergebnis.offen, 2);
  assert.deepEqual(ergebnis.fehler.sort((a, b) => a.rezeptId.localeCompare(b.rezeptId)),
      [{rezeptId: 'r1', grund: 'HTTP 404'}, {rezeptId: 'r2', grund: 'HTTP 404'}]);
  assert.deepEqual(db.geschrieben.map(({id}) => id), ['r1']);
  assert.equal(db.store.get('r1').images[0].thumbnailUrl, undefined);
  assert.ok(db.store.get('r1').images[1].thumbnailUrl);
});

test('ist die Zeit um, bleibt der Rest für den nächsten Lauf offen', async () => {
  const db = fakeDb({r1: {images: [1, 2, 3].map((nr) => ({url: foto(nr)}))}, r2: {images: [4, 5, 6].map((nr) => ({url: foto(nr)}))}});
  const {abruf, abrufe} = fakeAbruf(await jpeg(100, 100));
  const ergebnis = await holeVorschaubilderNach({db, bucket: fakeBucket(), abruf, zeitUm: () => abrufe.length >= 4});
  assert.deepEqual(ergebnis, {erzeugt: 4, offen: 2, fehler: []});
  // Auch das angefangene Rezept behält, was schon fertig ist
  assert.deepEqual([...db.store.values()].map(({images}) => images.filter((bild) => bild.thumbnailUrl).length).sort(), [1, 3]);
});

test('liest auch Rezepte hinter der ersten Seite', async () => {
  const viele = Object.fromEntries(Array.from({length: 650}, (_, nr) => [`r${String(nr).padStart(4, '0')}`, {images: []}]));
  const db = fakeDb({...viele, z1: {images: [{url: foto(1)}]}});
  const {abruf} = fakeAbruf(await jpeg(100, 100));
  assert.deepEqual(await holeVorschaubilderNach({db, bucket: fakeBucket(), abruf}), {erzeugt: 1, offen: 0, fehler: []});
  assert.deepEqual(db.abfragen.map(({ab}) => ab), [null, 'r0299', 'r0599']);
});

test('wird das Rezept währenddessen geändert, bleibt die Änderung stehen', async () => {
  const db = fakeDb({r1: {images: [{url: foto(1)}, {url: foto(2)}]}});
  const {abruf} = fakeAbruf(await jpeg(100, 100), {
    // Foto 1 wird entfernt, Foto 2 bekommt aus der App schon ein neues Vorschaubild, Foto 3 kommt dazu
    unterwegs: () => db.store.set('r1', {images: [{url: foto(2), thumbnailUrl: NEU_APP}, {url: foto(3)}]}),
  });
  const ergebnis = await holeVorschaubilderNach({db, bucket: fakeBucket(), abruf});
  assert.deepEqual(ergebnis, {erzeugt: 0, offen: 2, fehler: []});
  assert.deepEqual(db.store.get('r1').images, [{url: foto(2), thumbnailUrl: NEU_APP}, {url: foto(3)}]);
  assert.deepEqual(db.geschrieben, []);

  // Gelöschtes Rezept: kein neues Dokument
  const db2 = fakeDb({r9: {images: [{url: foto(9)}]}});
  const {abruf: abruf2} = fakeAbruf(await jpeg(100, 100), {unterwegs: () => db2.store.delete('r9')});
  await holeVorschaubilderNach({db: db2, bucket: fakeBucket(), abruf: abruf2});
  assert.deepEqual(db2.geschrieben, []);
  assert.equal(db2.store.size, 0);
});
