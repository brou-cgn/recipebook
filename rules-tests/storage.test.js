const test = require('node:test');
const assert = require('node:assert/strict');
const {
  setupStorageEnv, seedUsers, storageAs, assertFails, assertSucceeds,
} = require('./helpers');

// Getränkefotos in Storage (Tech-Check S25): Ablage unter drinks/{uid}/,
// hochladen nur Mitglieder in den eigenen Ordner, löschen Eigentümer oder Admin.
// Rezeptfotos und Vorschaubilder (Tech-Check S47): hochladen ab der Rolle edit, nie über ein vorhandenes,
// löschen nur, was gerade erst hochgeladen wurde. Gespeichertes löscht der Server.

let env;
test.before(async () => { env = await setupStorageEnv(); });
test.after(async () => { await env.cleanup(); });
test.beforeEach(async () => {
  await seedUsers(env);
  await env.clearStorage();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const storage = ctx.storage();
    await storage.ref('drinks/reader/bier.png').put(PNG, IMAGE);
    await storage.ref('drinks/alt.png').put(PNG, IMAGE);
  });
});

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
const IMAGE = { contentType: 'image/png' };
const upload = (storage, path, data = PNG, meta = IMAGE) => storage.ref(path).put(data, meta).then();

test('drinks: Mitglied lädt in den eigenen Ordner hoch, nicht in fremde', async () => {
  const reader = storageAs.user(env, 'reader');
  await assertSucceeds(upload(reader, 'drinks/reader/neu.png'));
  await assertFails(upload(reader, 'drinks/other/neu.png'));
  await assertFails(upload(reader, 'drinks/neu.png'));
});

test('drinks: anonyme Gäste und Abgemeldete laden nichts hoch', async () => {
  await assertFails(upload(storageAs.anonymous(env, 'gast1'), 'drinks/gast1/neu.png'));
  await assertFails(upload(storageAs.unauth(env), 'drinks/reader/neu.png'));
  // Konto ohne Profil-Dokument (keine Rolle)
  await assertFails(upload(storageAs.user(env, 'ohneProfil'), 'drinks/ohneProfil/neu.png'));
});

test('drinks: nur Bilder bis 5 MB', async () => {
  const reader = storageAs.user(env, 'reader');
  await assertFails(upload(reader, 'drinks/reader/text.txt', PNG, { contentType: 'text/plain' }));
  await assertFails(upload(reader, 'drinks/reader/gross.png', new Uint8Array(5 * 1024 * 1024)));
});

test('drinks: löschen dürfen Eigentümer und Admin, sonst niemand', async () => {
  await assertFails(storageAs.user(env, 'other').ref('drinks/reader/bier.png').delete());
  await assertFails(storageAs.anonymous(env).ref('drinks/reader/bier.png').delete());
  await assertFails(storageAs.unauth(env).ref('drinks/reader/bier.png').delete());
  await assertSucceeds(storageAs.user(env, 'reader').ref('drinks/reader/bier.png').delete());

  await env.withSecurityRulesDisabled((ctx) => ctx.storage().ref('drinks/reader/bier.png').put(PNG, IMAGE).then());
  await assertSucceeds(storageAs.user(env, 'admin').ref('drinks/reader/bier.png').delete());
});

test('drinks: Fotos sind öffentlich lesbar', async () => {
  await assertSucceeds(storageAs.unauth(env).ref('drinks/reader/bier.png').getMetadata());
  await assertSucceeds(storageAs.unauth(env).ref('drinks/alt.png').getMetadata());
});

test('drinks: Altbestand direkt unter drinks/ löscht nur ein Admin', async () => {
  await assertFails(storageAs.user(env, 'reader').ref('drinks/alt.png').delete());
  await assertFails(storageAs.anonymous(env).ref('drinks/alt.png').delete());
  await assertSucceeds(storageAs.user(env, 'admin').ref('drinks/alt.png').delete());
});

const FOTOS = ['recipes/foto.png', 'thumbnails/karte-r1.png', 'recipes/menu-grid-m1.jpg'];
const legeFotosAn = () => env.withSecurityRulesDisabled(async (ctx) => {
  for (const pfad of FOTOS) await ctx.storage().ref(pfad).put(PNG, IMAGE);
});

test('Rezeptfotos: hochladen ab der Rolle edit, nur Bilder unter 20 MB', async () => {
  const editor = storageAs.user(env, 'editor');
  for (const ordner of ['recipes', 'thumbnails']) {
    await assertSucceeds(upload(editor, `${ordner}/neu.png`));
    await assertFails(upload(storageAs.user(env, 'reader'), `${ordner}/leser.png`));
    await assertFails(upload(storageAs.anonymous(env), `${ordner}/gast.png`));
    await assertFails(upload(storageAs.unauth(env), `${ordner}/ohne.png`));
    await assertFails(upload(editor, `${ordner}/seite.html`, PNG, { contentType: 'text/html' }));
    await assertFails(upload(editor, `${ordner}/gross.png`, new Uint8Array(20 * 1024 * 1024)));
  }
});

test('Rezeptfotos: ein vorhandenes ersetzt niemand, nur Menübilder entstehen neu', async () => {
  await legeFotosAn();
  for (const wer of ['editor', 'admin']) {
    await assertFails(upload(storageAs.user(env, wer), 'recipes/foto.png'));
    await assertFails(upload(storageAs.user(env, wer), 'thumbnails/karte-r1.png'));
  }
  await assertSucceeds(upload(storageAs.user(env, 'editor'), 'recipes/menu-grid-m1.jpg'));
  await assertFails(upload(storageAs.user(env, 'reader'), 'recipes/menu-grid-m1.jpg'));
});

test('Rezeptfotos: gerade Hochgeladenes löscht, wer bearbeiten darf', async () => {
  await legeFotosAn();
  for (const pfad of FOTOS) {
    await assertFails(storageAs.user(env, 'reader').ref(pfad).delete());
    await assertFails(storageAs.anonymous(env).ref(pfad).delete());
    await assertFails(storageAs.unauth(env).ref(pfad).delete());
    await assertSucceeds(storageAs.user(env, 'editor').ref(pfad).delete());
  }
});

test('Rezeptfotos: nach einem Tag löschen nur noch Admins, Menübilder weiter ab edit', async () => {
  const frist = "duration.value(1, 'd')";
  env = await setupStorageEnv((regeln) => {
    assert.equal(regeln.split(frist).length, 2);
    return regeln.replace(frist, "duration.value(0, 's')");
  });
  try {
    await legeFotosAn();
    const editor = storageAs.user(env, 'editor');
    await assertFails(editor.ref('recipes/foto.png').delete());
    await assertFails(editor.ref('thumbnails/karte-r1.png').delete());
    await assertSucceeds(editor.ref('recipes/menu-grid-m1.jpg').delete());
    await assertSucceeds(storageAs.user(env, 'admin').ref('recipes/foto.png').delete());
    await assertSucceeds(storageAs.user(env, 'admin').ref('thumbnails/karte-r1.png').delete());
  } finally {
    env = await setupStorageEnv();
  }
});
