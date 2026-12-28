const test = require('node:test');
const { setupEnv, seedUsers, seed, as, assertFails, assertSucceeds } = require('./helpers');

// Profilfotos (src/utils/profilfotoFirestore.js): sichtbar für Mitglieder, nicht für Gäste; ändern nur das eigene

let env;
test.before(async () => { env = await setupEnv(); });
test.after(async () => { await env.cleanup(); });

const FOTO = { bild: 'data:image/jpeg;base64,/9j/4AAQ+Zg==' };
const EIGENES = 'profilfotos/reader';

test.beforeEach(async () => {
  await seedUsers(env);
  await seed(env, (db) => db.doc(EIGENES).set(FOTO));
});

test('profilfotos: jedes Mitglied legt sein Foto an, ersetzt und löscht es, auch mit der Rolle read', async () => {
  for (const uid of ['other', 'editor', 'admin']) {
    await assertSucceeds(as.user(env, uid).doc(`profilfotos/${uid}`).set(FOTO));
  }
  const ref = as.user(env, 'reader').doc(EIGENES);
  await assertSucceeds(ref.set({ bild: 'data:image/jpeg;base64,abcd' }));
  await assertSucceeds(ref.delete());
});

test('profilfotos: niemand setzt das Foto eines anderen, auch kein Admin', async () => {
  for (const uid of ['other', 'editor', 'admin']) {
    await assertFails(as.user(env, uid).doc(EIGENES).set(FOTO));
  }
});

test('profilfotos: ein fremdes Foto löscht nur ein Admin', async () => {
  await assertFails(as.user(env, 'other').doc(EIGENES).delete());
  await assertFails(as.user(env, 'editor').doc(EIGENES).delete());
  await assertSucceeds(as.user(env, 'admin').doc(EIGENES).delete());
});

test('profilfotos: Mitglieder lesen einzelne Fotos, auch ein fehlendes; auflisten kann sie niemand', async () => {
  const db = as.user(env, 'other');
  await assertSucceeds(db.doc(EIGENES).get());
  await assertSucceeds(db.doc('profilfotos/editor').get());
  await assertFails(db.collection('profilfotos').get());
  await assertFails(as.user(env, 'admin').collection('profilfotos').get());
});

test('profilfotos: Gäste, nicht Angemeldete und Konten ohne Profil lesen und schreiben nichts', async () => {
  const faelle = [
    [as.anonymous(env, 'gast1'), 'gast1'],
    [as.unauth(env), 'gast2'],
    [as.user(env, 'ohneProfil'), 'ohneProfil'],
  ];
  for (const [db, uid] of faelle) {
    await assertFails(db.doc(EIGENES).get());
    await assertFails(db.doc(`profilfotos/${uid}`).set(FOTO));
  }
});

test('profilfotos: nur ein JPEG als Data-URL, höchstens 200.000 Zeichen, kein weiteres Feld', async () => {
  const ref = as.user(env, 'reader').doc(EIGENES);
  const kopf = 'data:image/jpeg;base64,';
  await assertSucceeds(ref.set({ bild: kopf + 'A'.repeat(200000 - kopf.length) }));
  await assertFails(ref.set({ bild: kopf + 'A'.repeat(200001 - kopf.length) }));
  await assertFails(ref.set({ bild: 'https://example.test/foto.jpg' }));
  await assertFails(ref.set({ bild: 'data:image/svg+xml;base64,PHN2Zz4=' }));
  await assertFails(ref.set({ bild: 5 }));
  await assertFails(ref.set({}));
  await assertFails(ref.set({ ...FOTO, name: 'x' }));
});
