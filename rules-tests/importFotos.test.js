const test = require('node:test');
const { Timestamp } = require('firebase/firestore');
const { setupEnv, seedUsers, seed, as, assertFails, assertSucceeds } = require('./helpers');

// Fotos eines Imports neben dem Rezept (Tech-Check S44, src/utils/importFotosFirestore.js, functions/shared/importFotos.js)

let env;
test.before(async () => { env = await setupEnv(); });
test.after(async () => { await env.cleanup(); });

const inTagen = (tage) => Timestamp.fromMillis(Date.now() + tage * 24 * 60 * 60 * 1000);
const foto = (userId, extra = {}) => ({ userId, bild: 'data:image/jpeg;base64,abc', loeschenAb: inTagen(30), ...extra });
const FREMD = 'importFotos/jobB_0';

test.beforeEach(async () => {
  await seedUsers(env);
  await seed(env, async (db) => {
    await db.doc(FREMD).set(foto('admin'));
    await db.doc('importFotos/jobA_0').set(foto('editor'));
  });
});

test('importFotos: ab Rolle edit legt ein Mitglied eigene Fotos an, auch zusammen mit dem Rezept', async () => {
  const db = as.user(env, 'editor');
  await assertSucceeds(db.doc('importFotos/jobC_0').set(foto('editor')));
  const stapel = db.batch();
  stapel.set(db.doc('recipes/jobD'), {
    title: 'Foto-Scan', authorId: 'editor', isTemp: true, importStatus: 'queued', importSource: { type: 'photo', fotos: 2 },
  });
  stapel.set(db.doc('importFotos/jobD_0'), foto('editor'));
  stapel.set(db.doc('importFotos/jobD_1'), foto('editor'));
  await assertSucceeds(stapel.commit());
});

test('importFotos: Rolle read, Gäste und nicht Angemeldete legen nichts an', async () => {
  await assertFails(as.user(env, 'reader').doc('importFotos/jobC_0').set(foto('reader')));
  await assertFails(as.anonymous(env).doc('importFotos/jobC_0').set(foto('anon')));
  await assertFails(as.unauth(env).doc('importFotos/jobC_0').set(foto('editor')));
});

test('importFotos: nicht im Namen anderer, nur mit den drei Feldern und höchstens 31 Tage', async () => {
  const ref = as.user(env, 'editor').doc('importFotos/jobC_0');
  await assertFails(ref.set(foto('admin')));
  await assertFails(ref.set(foto('editor', { titel: 'x' })));
  await assertFails(ref.set({ userId: 'editor', bild: 'data:' }));
  await assertFails(ref.set(foto('editor', { bild: 5 })));
  await assertFails(ref.set(foto('editor', { loeschenAb: '2027-01-27' })));
  await assertFails(ref.set(foto('editor', { loeschenAb: inTagen(32) })));
  await assertFails(as.user(env, 'editor').doc('importFotos/ohneNummer').set(foto('editor')));
});

test('importFotos: lesen und löschen nur, wer sie angelegt hat, auch kein Admin', async () => {
  const db = as.user(env, 'editor');
  await assertSucceeds(db.doc('importFotos/jobA_0').get());
  await assertFails(db.doc(FREMD).get());
  await assertFails(db.doc(FREMD).delete());
  await assertFails(as.user(env, 'admin').doc('importFotos/jobA_0').get());
  await assertFails(as.unauth(env).doc('importFotos/jobA_0').get());
  await assertSucceeds(db.doc('importFotos/jobA_0').delete());
});

test('importFotos: schon gelöschte Fotos zu lesen oder zu löschen ist kein Fehler', async () => {
  const db = as.user(env, 'editor');
  await assertSucceeds(db.doc('importFotos/weg_0').get());
  await assertSucceeds(db.doc('importFotos/weg_0').delete());
});

test('importFotos: niemand listet sie auf oder ändert sie', async () => {
  const db = as.user(env, 'editor');
  await assertFails(db.collection('importFotos').get());
  await assertFails(db.collection('importFotos').where('userId', '==', 'editor').get());
  await assertFails(as.user(env, 'admin').collection('importFotos').get());
  await assertFails(db.doc('importFotos/jobA_0').update({ bild: 'data:neu' }));
});
