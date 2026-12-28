/**
 * Nachtlauf „Fotos ohne Aufnahmeort“ (Tech-Check S46): was er überschreibt, was er stehen lässt, und dass ein Link auf
 * ein Foto danach noch gilt. Die Bereinigung selbst prüft src/utils/bildMetadaten.test.js für beide Seiten.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const {VERMERK, bereinigeFotos} = require('./shared/bildMetadatenLauf');

const bild = (breite = 40, hoehe = 30) => sharp({create: {width: breite, height: hoehe, channels: 3, background: '#884422'}});
const mitOrt = (kette) => kette.withMetadata({orientation: 6}).withExif({
  IFD0: {Make: 'Testkamera'},
  IFD3: {GPSLatitudeRef: 'N', GPSLatitude: '50/1 56/1 0/1'},
});
const token = {firebaseStorageDownloadTokens: 'token-1'};

/** Bucket mit Vorbedingung auf die Generation, wie Cloud Storage; `vorher` läuft vor jedem Schreiben. */
function fakeBucket(inhalte, {vorher} = {}) {
  const dateien = new Map(Object.entries(inhalte).map(([name, {inhalt, eigene = token, contentType = 'image/jpeg'}]) => (
    [name, {inhalt, metadata: {generation: '1', contentType, cacheControl: 'private, max-age=0', metadata: {...eigene}}}]
  )));
  const protokoll = {geladen: [], geschrieben: [], vermerkt: []};
  const fehler = (code) => Object.assign(new Error(`HTTP ${code} für recipes/geheim.jpg`), {code});
  const objekt = (name) => ({
    name,
    metadata: structuredClone(dateien.get(name).metadata),
    download: async () => {
      protokoll.geladen.push(name);
      if (!dateien.has(name)) throw fehler(404);
      return [Buffer.from(dateien.get(name).inhalt)];
    },
    save: async (inhalt, {metadata, preconditionOpts, resumable}) => {
      vorher?.(dateien, name);
      const alt = dateien.get(name);
      if (preconditionOpts.ifGenerationMatch !== alt.metadata.generation) throw fehler(412);
      protokoll.geschrieben.push({name, resumable});
      dateien.set(name, {inhalt, metadata: {...metadata, generation: '2'}});
    },
    setMetadata: async ({metadata}) => {
      protokoll.vermerkt.push(name);
      Object.assign(dateien.get(name).metadata.metadata, metadata);
    },
  });
  return {
    dateien,
    protokoll,
    getFiles: async ({prefix}) => [[...dateien.keys()].filter((name) => name.startsWith(prefix)).map(objekt)],
  };
}

const pixel = (inhalt) => sharp(inhalt).rotate().raw().toBuffer();

test('Rezept- und Getränkefotos verlieren den Aufnahmeort, Bild und Link bleiben', async () => {
  const foto = await mitOrt(bild()).jpeg().toBuffer();
  assert.ok(foto.includes('Testkamera'));
  const bucket = fakeBucket({
    'recipes/a.jpg': {inhalt: foto},
    'drinks/u1/b.png': {inhalt: await bild().withExif({IFD0: {Make: 'Testkamera'}}).png().toBuffer(), contentType: 'image/png'},
    'thumbnails/karte-a.jpg': {inhalt: foto},
  });

  assert.deepEqual(await bereinigeFotos({bucket}), {bereinigt: 2, sauber: 0, offen: 0, fehler: []});

  const {inhalt, metadata} = bucket.dateien.get('recipes/a.jpg');
  assert.ok(!inhalt.includes('Testkamera'));
  assert.equal((await sharp(inhalt).metadata()).orientation, 6);
  assert.deepEqual(await pixel(inhalt), await pixel(foto));
  assert.deepEqual(metadata, {
    generation: '2', contentType: 'image/jpeg', cacheControl: 'private, max-age=0', metadata: {...token, [VERMERK]: '1'},
  });
  assert.ok(!bucket.dateien.get('drinks/u1/b.png').inhalt.includes('Testkamera'));
  // Vorschaubilder entstehen ohne Angaben, der Lauf fasst sie nicht an
  assert.equal(bucket.dateien.get('thumbnails/karte-a.jpg').metadata.generation, '1');
});

test('der zweite Lauf lädt nichts mehr herunter', async () => {
  const bucket = fakeBucket({'recipes/a.jpg': {inhalt: await mitOrt(bild()).jpeg().toBuffer()}});
  await bereinigeFotos({bucket});
  bucket.protokoll.geladen.length = 0;
  assert.deepEqual(await bereinigeFotos({bucket}), {bereinigt: 0, sauber: 0, offen: 0, fehler: []});
  assert.deepEqual(bucket.protokoll.geladen, []);
});

test('Dateien ohne Angaben und GIFs bekommen nur den Vermerk, überschrieben werden sie nicht', async () => {
  const bucket = fakeBucket({
    'recipes/sauber.jpg': {inhalt: await bild().jpeg().toBuffer()},
    'recipes/bild.gif': {inhalt: await bild().gif().toBuffer(), contentType: 'image/gif'},
  });
  assert.deepEqual(await bereinigeFotos({bucket}), {bereinigt: 0, sauber: 2, offen: 0, fehler: []});
  assert.deepEqual(bucket.protokoll.geschrieben, []);
  assert.deepEqual(bucket.dateien.get('recipes/bild.gif').metadata.metadata, {...token, [VERMERK]: '1'});
});

test('was sich nicht sicher bereinigen lässt, bleibt unverändert, ohne Vermerk; die übrigen laufen weiter', async () => {
  const foto = await mitOrt(bild()).jpeg().toBuffer();
  // Bei PNG steht die Drehung nur in den Angaben: Ohne sie läge das Bild quer
  const gedrehtesPng = await bild().withMetadata({orientation: 6}).png().toBuffer();
  const bucket = fakeBucket({
    'recipes/abgeschnitten.jpg': {inhalt: foto.subarray(0, foto.length - 40)},
    'recipes/gedreht.png': {inhalt: gedrehtesPng, contentType: 'image/png'},
    'recipes/gut.jpg': {inhalt: foto},
  });

  const ergebnis = await bereinigeFotos({bucket});

  assert.deepEqual([ergebnis.bereinigt, ergebnis.sauber, ergebnis.offen], [1, 0, 2]);
  assert.deepEqual(ergebnis.fehler, ['Aufbau der Datei nicht lesbar', 'Bild wäre danach nicht dasselbe']);
  assert.deepEqual(bucket.protokoll.geschrieben, [{name: 'recipes/gut.jpg', resumable: false}]);
  assert.deepEqual(bucket.dateien.get('recipes/gedreht.png').inhalt, gedrehtesPng);
  assert.equal(bucket.dateien.get('recipes/gedreht.png').metadata.metadata[VERMERK], undefined);
});

test('ein inzwischen ersetztes oder gelöschtes Foto wird nicht überschrieben und zählt nicht als Fehler', async () => {
  const foto = await mitOrt(bild()).jpeg().toBuffer();
  const neues = await bild(10, 10).jpeg().toBuffer();
  const bucket = fakeBucket({'recipes/a.jpg': {inhalt: foto}, 'recipes/b.jpg': {inhalt: foto}}, {
    vorher: (dateien, name) => {
      if (name !== 'recipes/a.jpg') return;
      dateien.set(name, {inhalt: neues, metadata: {generation: '7', metadata: {}}});
    },
  });
  const liste = bucket.getFiles;
  bucket.getFiles = async (angaben) => {
    const ergebnis = await liste(angaben);
    bucket.dateien.delete('recipes/b.jpg');
    return ergebnis;
  };
  assert.deepEqual(await bereinigeFotos({bucket}), {bereinigt: 0, sauber: 0, offen: 0, fehler: []});
  assert.equal(bucket.dateien.get('recipes/a.jpg').inhalt, neues);
});

test('nach Ablauf der Zeit beginnt kein weiteres Foto, der Rest folgt in der nächsten Nacht', async () => {
  const foto = await mitOrt(bild()).jpeg().toBuffer();
  const bucket = fakeBucket({'recipes/a.jpg': {inhalt: foto}, 'recipes/b.jpg': {inhalt: foto}, 'recipes/c.jpg': {inhalt: foto}});
  let begonnen = 0;
  assert.deepEqual(await bereinigeFotos({bucket, zeitUm: () => (begonnen += 1) > 1}), {bereinigt: 1, sauber: 0, offen: 2, fehler: []});
  assert.deepEqual(await bereinigeFotos({bucket}), {bereinigt: 2, sauber: 0, offen: 0, fehler: []});
});
