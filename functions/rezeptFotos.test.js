/**
 * Aufräumen von Rezeptfotos (Tech-Check P56): Wann eine Datei weg darf, und welche der Trigger nie anfasst.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const {FieldPath} = require('firebase-admin/firestore');
const {pfadAusAdresse, raeumeFotosAuf} = require('./shared/rezeptFotos');

const BUCKET = 'b.firebasestorage.app';
/** Adresse wie aus der App (Pfad kodiert, mit Token) bzw. wie nach makePublic auf dem Server. */
const app = (pfad, bucket = BUCKET) => `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodeURIComponent(pfad)}?alt=media&token=t`;
const server = (pfad) => `https://storage.googleapis.com/${BUCKET}/${pfad}`;

/** recipes wie in Firestore: seitenweise nach Dokument-ID, nur die Bildfelder. */
function fakeDb(rezepte) {
  const abfragen = [];
  const liste = Object.entries(rezepte).sort(([a], [b]) => (a < b ? -1 : 1));
  return {
    abfragen,
    collection: (name) => ({
      orderBy: (feld) => ({
        select: (...felder) => ({
          limit: (anzahl) => {
            assert.equal(name, 'recipes');
            assert.ok(feld.isEqual(FieldPath.documentId()));
            const ab = (start) => ({
              startAfter: (doc) => ab(liste.findIndex(([id]) => id === doc.id) + 1),
              get: async () => {
                abfragen.push({felder, anzahl});
                return {docs: liste.slice(start, start + anzahl).map(([id, daten]) => ({id, data: () => daten}))};
              },
            });
            return ab(0);
          },
        }),
      }),
    }),
  };
}

function fakeBucket({kaputt} = {}) {
  const geloescht = [];
  return {
    name: BUCKET,
    geloescht,
    file: (pfad) => ({
      delete: async ({ignoreNotFound}) => {
        assert.equal(ignoreNotFound, true);
        if (pfad === kaputt) throw new Error('503');
        geloescht.push(pfad);
      },
    }),
  };
}

const raeume = async (vorher, nachher, {andere = {}, ...rest} = {}) => {
  const db = fakeDb({...(nachher ? {r1: nachher} : {}), ...andere});
  const bucket = fakeBucket(rest);
  const anzahl = await raeumeFotosAuf({db, bucket, rezeptId: 'r1', vorher, nachher});
  return {anzahl, geloescht: bucket.geloescht.sort(), abfragen: db.abfragen};
};

const A = {url: app('recipes/a.jpg'), thumbnailUrl: server('thumbnails/karte-r1-a.jpg'), isDefault: true};
const B = {url: app('recipes/b.jpg'), thumbnailUrl: app('thumbnails/recipe-thumb-b.jpg')};

test('entferntes Foto: weg mit Vorschaubild, das andere bleibt', async () => {
  const {anzahl, geloescht, abfragen} = await raeume({title: 'Suppe', images: [A, B]}, {title: 'Suppe', images: [A]});
  assert.equal(anzahl, 2);
  assert.deepEqual(geloescht, ['recipes/b.jpg', 'thumbnails/recipe-thumb-b.jpg']);
  assert.deepEqual(abfragen, [{felder: ['images', 'image', 'imageThumbnail'], anzahl: 300}]);
});

test('gelöschtes Rezept: alle Fotos, Vorschaubilder und das Bild zum Teilen', async () => {
  const {geloescht} = await raeume(
      {images: [A], image: app('recipes/alt.jpg'), imageThumbnail: server('thumbnails/r1_teilen.jpg')}, undefined);
  assert.deepEqual(geloescht, ['recipes/a.jpg', 'recipes/alt.jpg', 'thumbnails/karte-r1-a.jpg', 'thumbnails/r1_teilen.jpg']);
});

test('ersetztes Vorschaubild: nur das alte geht', async () => {
  const neu = {...B, thumbnailUrl: server('thumbnails/karte-r1-b.jpg')};
  assert.deepEqual((await raeume({images: [B]}, {images: [neu]})).geloescht, ['thumbnails/recipe-thumb-b.jpg']);
});

test('zeigt eine andere Version das Foto noch, bleibt es', async () => {
  // Die Version nennt dieselbe Datei, nur in der anderen Schreibweise der Adresse
  const andere = {v2: {parentRecipeId: 'r1', images: [{url: server('recipes/a.jpg')}]}};
  const {geloescht} = await raeume({images: [A, B]}, undefined, {andere});
  assert.deepEqual(geloescht, ['recipes/b.jpg', 'thumbnails/karte-r1-a.jpg', 'thumbnails/recipe-thumb-b.jpg']);
});

test('auch weit hinten in der Sammlung wird eine Version gefunden', async () => {
  const andere = Object.fromEntries(Array.from({length: 650}, (_, i) => [`x${String(i).padStart(4, '0')}`, {title: 'ohne Foto'}]));
  andere.x0649 = {image: A.url};
  const {geloescht, abfragen} = await raeume({images: [{url: A.url}]}, undefined, {andere});
  assert.deepEqual(geloescht, []);
  assert.equal(abfragen.length, 3);
});

test('kam das Foto inzwischen zurück, bleibt es: gezählt wird der aktuelle Stand', async () => {
  const db = fakeDb({r1: {images: [A]}});
  const bucket = fakeBucket();
  assert.equal(await raeumeFotosAuf({db, bucket, rezeptId: 'r1', vorher: {images: [A]}, nachher: {images: []}}), 0);
  assert.deepEqual(bucket.geloescht, []);
});

test('ohne weggefallenes Foto liest der Trigger nichts', async () => {
  for (const [vorher, nachher] of [
    [{title: 'alt', images: [A]}, {title: 'neu', images: [{...A, isDefault: false}]}],
    [{title: 'ohne'}, {title: 'ohne', images: [A]}],
    [{image: 'data:image/png;base64,AAAA'}, undefined],
    [{images: null}, undefined],
  ]) {
    const {anzahl, abfragen} = await raeume(vorher, nachher);
    assert.deepEqual([anzahl, abfragen], [0, []]);
  }
});

test('fremde Dateien bleiben, auch wenn ein Rezept auf sie zeigt', async () => {
  const fremde = [
    app('drinks/u2/wein.jpg'), app('settings/appLogo.png'), app('recipes/menu-grid-m1.jpg'), app('videoImports/u2/v.mp4'),
    server('thumbnails/kategorie_suppe_1.jpg'), server('thumbnails/r2_teilen.jpg'), app('thumbnails/r1_x/../../recipes/a.jpg'),
    app('recipes/a.jpg', 'fremder-bucket'), 'https://example.com/recipes/a.jpg', 'recipes/a.jpg',
  ];
  const {anzahl, abfragen} = await raeume({images: fremde.map((url) => ({url})), imageThumbnail: fremde[0]}, undefined);
  assert.deepEqual([anzahl, abfragen], [0, []]);
});

test('scheitert ein Löschen, gehen die übrigen trotzdem, und der Lauf meldet den Fehler', async () => {
  const db = fakeDb({});
  const bucket = fakeBucket({kaputt: 'recipes/a.jpg'});
  await assert.rejects(
      raeumeFotosAuf({db, bucket, rezeptId: 'r1', vorher: {images: [A, B]}}), /^Error: 1 von 4 Fotos nicht gelöscht: 503$/);
  assert.equal(bucket.geloescht.length, 3);
});

test('pfadAusAdresse kennt beide Schreibweisen und nur unseren Bucket', () => {
  assert.equal(pfadAusAdresse(app('recipes/ä b.jpg'), BUCKET), 'recipes/ä b.jpg');
  assert.equal(pfadAusAdresse(server('thumbnails/karte-1.jpg'), BUCKET), 'thumbnails/karte-1.jpg');
  for (const adresse of [app('recipes/a.jpg', 'anderer'), 'https://storage.googleapis.com/anderer/recipes/a.jpg', 'https://firebasestorage.googleapis.com/v0/b/', 'https://%', 'data:,', '', null, 42]) {
    assert.equal(pfadAusAdresse(adresse, BUCKET), null, String(adresse));
  }
});
