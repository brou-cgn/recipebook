/**
 * Icon-Paket (Tech-Check P64): Bilder auf Anzeigegröße, alles andere unverändert, und geschrieben wird nur bei einer
 * Änderung.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const {KANTE, baueIconPaket, kleinesIcon, nacheinander} = require('./shared/iconPaket');

const alsUri = (puffer, typ = 'png') => `data:image/${typ};base64,${puffer.toString('base64')}`;
const alsPuffer = (uri) => Buffer.from(uri.split(',')[1], 'base64');

/** Ein roter Kreis auf durchsichtigem Grund, wie ihn die Verwaltung speichert. */
const kreis = (breite, hoehe = breite) => sharp(Buffer.from(
    `<svg width="${breite}" height="${hoehe}"><circle cx="${breite / 2}" cy="${hoehe / 2}" r="${hoehe / 3}" fill="#c0392b"/></svg>`,
)).png({compressionLevel: 0}).toBuffer().then((puffer) => alsUri(puffer));

/** buttonIcons und settings wie in Firestore; geschrieben zählt die Schreibvorgänge. */
function fakeDb(icons, settings = {}) {
  const geschrieben = [];
  const ref = (pfad) => ({pfad});
  return {
    settings,
    geschrieben,
    collection: (name) => ({
      limit: () => ({
        get: async () => ({
          readTime: {toMillis: () => 5000},
          docs: Object.entries(icons).map(([id, value]) => ({id, data: () => ({value})})),
        }),
      }),
      doc: (id) => ref(`${name}/${id}`),
    }),
    runTransaction: async (arbeit) => arbeit({
      getAll: async (...refs) => refs.map(({pfad}) => ({data: () => settings[pfad]})),
      set: ({pfad}, daten, {merge = false} = {}) => {
        geschrieben.push(pfad);
        settings[pfad] = merge ? {...settings[pfad], ...daten} : daten;
      },
    }),
  };
}

test('Ein Bild wird auf Anzeigegröße gebracht, Seitenverhältnis und Durchsichtigkeit bleiben', async () => {
  const gross = await kreis(800, 400);
  const klein = await kleinesIcon(gross);
  assert.ok(klein.length < gross.length / 50, `${klein.length} statt ${gross.length} Zeichen`);
  const {width, height, hasAlpha} = await sharp(alsPuffer(klein)).metadata();
  assert.deepEqual({width, height, hasAlpha}, {width: KANTE, height: KANTE / 2, hasAlpha: true});
  const {data, info} = await sharp(alsPuffer(klein)).ensureAlpha().raw().toBuffer({resolveWithObject: true});
  assert.equal(data[3], 0, 'die Ecke ist durchsichtig');
  const mitte = ((info.height / 2) * info.width + info.width / 2) * 4;
  assert.equal(data[mitte + 3], 255, 'die Mitte deckt');
});

test('Text, Emoji, leere und unlesbare Werte bleiben, wie sie sind', async (t) => {
  t.mock.method(console, 'warn', () => {});
  for (const wert of ['×', '', 'Kochen', 'data:image/png;base64,kaputt']) assert.equal(await kleinesIcon(wert), wert);
  assert.equal(await kleinesIcon(undefined), '');
});

test('Ein schon kleines Bild wird nicht größer, weder in Pixeln noch in Zeichen', async () => {
  const klein = alsUri(await sharp(alsPuffer(await kreis(20))).png({palette: true, colours: 2}).toBuffer());
  const wieder = await kleinesIcon(klein);
  assert.ok(wieder.length <= klein.length);
  assert.equal((await sharp(alsPuffer(wieder)).metadata()).width, 20);
});

test('Das Paket enthält jedes Icon der App, abgelegte Kategoriebilder nicht', async () => {
  const db = fakeDb({
    closeButton: '×',
    cuisineType__Vegan: await kreis(600),
    timelineMenuDefaultImg: await kreis(800),
    categoryImageRow__1: await kreis(800),
  }, {'settings/app': {units: ['g']}});

  assert.deepEqual(await baueIconPaket({db}), {stand: 5000, anzahl: 3, geschrieben: true});

  const {icons, stand} = db.settings['settings/icons'];
  assert.equal(stand, 5000);
  assert.deepEqual(Object.keys(icons).sort(), ['closeButton', 'cuisineType__Vegan', 'timelineMenuDefaultImg']);
  assert.equal(icons.closeButton, '×');
  assert.equal((await sharp(alsPuffer(icons.cuisineType__Vegan)).metadata()).width, KANTE);
  assert.equal((await sharp(alsPuffer(icons.timelineMenuDefaultImg)).metadata()).width, 512);
  assert.deepEqual(db.settings['settings/app'], {units: ['g'], iconsStand: 5000}, 'die übrigen Einstellungen bleiben');
});

test('Ohne Änderung schreibt ein zweiter Lauf nicht, sonst lüden alle Geräte die Icons neu', async () => {
  const icons = {closeButton: '×', cookingMode: await kreis(300)};
  const db = fakeDb(icons);
  await baueIconPaket({db});
  db.geschrieben.length = 0;

  assert.equal((await baueIconPaket({db})).geschrieben, false);
  assert.deepEqual(db.geschrieben, []);

  icons.closeButton = 'zu';
  assert.equal((await baueIconPaket({db})).geschrieben, true);
  assert.equal(db.settings['settings/icons'].icons.closeButton, 'zu');
});

test('Nennt settings/app einen anderen Stand als das Paket, schreibt der Lauf beide neu', async () => {
  const db = fakeDb({closeButton: '×'});
  await baueIconPaket({db});
  delete db.settings['settings/app'].iconsStand;
  assert.equal((await baueIconPaket({db})).geschrieben, true);
  assert.equal(db.settings['settings/app'].iconsStand, 5000);
});

test('Passt das Paket nicht in ein Dokument, bleibt das alte stehen', async () => {
  const db = fakeDb({closeButton: 'x'.repeat(1000000)}, {'settings/icons': {icons: {closeButton: '×'}, stand: 1}});
  await assert.rejects(baueIconPaket({db}), /zu groß/);
  assert.equal(db.settings['settings/icons'].stand, 1);
});

test('Vier Änderungen auf einmal bauen das Paket einmal, eine spätere baut es neu', async () => {
  let laeufe = 0;
  const aktualisiere = nacheinander(async () => {
    laeufe += 1;
    return {stand: laeufe * 1000};
  });
  const ergebnisse = await Promise.all([700, 710, 720, 730].map(aktualisiere));
  assert.equal(laeufe, 1);
  assert.deepEqual(ergebnisse, [{stand: 1000}, null, null, null]);
  await aktualisiere(1500);
  assert.equal(laeufe, 2);
});

test('Ein gescheiterter Lauf hält die folgenden nicht auf', async () => {
  let laeufe = 0;
  const aktualisiere = nacheinander(async () => {
    laeufe += 1;
    if (laeufe === 1) throw new Error('kurz weg');
    return {stand: 9000};
  });
  await assert.rejects(aktualisiere(700), /kurz weg/);
  assert.deepEqual(await aktualisiere(710), {stand: 9000});
});
