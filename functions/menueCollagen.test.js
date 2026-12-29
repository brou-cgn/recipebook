/**
 * Collagen der Menüs (Tech-Check S51): Welche der Nachtlauf löscht, und welche nie.
 */

const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const {raeumeCollagenAuf} = require('./shared/menueCollagen');

const JETZT = Date.parse('2026-12-29T00:30:00Z');
const ALT = '2026-12-27T12:00:00Z';
const VON_HEUTE = '2026-12-28T12:00:00Z';
const adresse = (datei) => `https://firebasestorage.googleapis.com/v0/b/b.firebasestorage.app/o/${encodeURIComponent(`recipes/${datei}`)}?alt=media&token=t`;

/** Ein Nachtlauf: Dateien (Name: Anlegezeit) in Storage, Menüs in Firestore. */
const lauf = async (dateien, menues, {kaputt} = {}) => {
  const geloescht = [];
  let gelesen = 0;
  const bucket = {
    getFiles: async ({prefix}) => {
      assert.equal(prefix, 'recipes/menu-grid-');
      return [Object.entries(dateien).map(([datei, timeCreated]) => ({
        name: `recipes/${datei}`,
        metadata: {timeCreated},
        delete: async ({ignoreNotFound}) => {
          assert.equal(ignoreNotFound, true);
          if (datei === kaputt) throw new Error('503');
          geloescht.push(datei);
        },
      }))];
    },
  };
  const db = {
    collection: (name) => ({select: (...felder) => ({get: async () => {
      gelesen += 1;
      assert.deepEqual([name, felder], ['menus', ['gridImage', 'gridImageDark']]);
      return {docs: menues.map((menue) => ({data: () => menue}))};
    }})}),
  };
  const ergebnis = await raeumeCollagenAuf({db, bucket, jetzt: JETZT}).catch((error) => error.message);
  return {ergebnis, geloescht, gelesen};
};

test('löscht Collagen ohne Menü, hell wie dunkel, und lässt die gezeigten', async () => {
  const {ergebnis, geloescht} = await lauf({
    'menu-grid-m1-abc-1.jpg': ALT, 'menu-grid-dark-m1-abc-1.jpg': ALT,
    'menu-grid-m1-alt-0.jpg': ALT, 'menu-grid-dark-m1-alt-0.jpg': ALT,
    'menu-grid-temp-17.jpg': ALT, 'menu-grid-weg.jpg': ALT,
  }, [
    {gridImage: adresse('menu-grid-m1-abc-1.jpg'), gridImageDark: adresse('menu-grid-dark-m1-abc-1.jpg')},
    {gridImage: 'https://storage.googleapis.com/b.firebasestorage.app/recipes/menu-grid-temp-17.jpg', gridImageDark: null},
    {},
  ]);

  assert.deepEqual(geloescht, ['menu-grid-m1-alt-0.jpg', 'menu-grid-dark-m1-alt-0.jpg', 'menu-grid-weg.jpg']);
  assert.equal(ergebnis, 3);
});

test('eine gerade hochgeladene Collage hat einen Tag Zeit: Ihr Menü wird erst danach gespeichert', async () => {
  const {geloescht} = await lauf({'menu-grid-neu-x-2.jpg': VON_HEUTE, 'menu-grid-weg.jpg': ALT}, []);
  assert.deepEqual(geloescht, ['menu-grid-weg.jpg']);
});

test('gibt es keine ältere Datei, liest er keine Menüs', async () => {
  const {ergebnis, gelesen} = await lauf({'menu-grid-neu-x-2.jpg': VON_HEUTE}, [{}]);
  assert.deepEqual([ergebnis, gelesen], [0, 0]);
});

test('lässt sich eine Datei nicht löschen, gehen die übrigen trotzdem, und der Lauf meldet es', async () => {
  const dateien = Object.fromEntries(Array.from({length: 120}, (_, i) => [`menu-grid-${i}.jpg`, ALT]));
  const {ergebnis, geloescht} = await lauf(dateien, [], {kaputt: 'menu-grid-7.jpg'});
  assert.equal(ergebnis, '1 von 120 Collagen nicht gelöscht: 503');
  assert.equal(geloescht.length, 119);
});

test('Ordner, Name und Felder heißen in der App genauso: Sonst löschte er gezeigte Collagen', () => {
  const app = (datei) => fs.readFileSync(path.join(__dirname, '../src', datei), 'utf8');
  assert.match(app('utils/storageUtils.js'), /ref\(storage, `recipes\/menu-grid-\$\{name\}\.jpg`\)/);
  assert.match(app('components/menueformular/rasterbild.js'), /return \{ gridImage, gridImageDark \};/);
});
