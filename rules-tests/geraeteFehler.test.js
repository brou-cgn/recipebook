const test = require('node:test');
const { setupEnv, seedUsers, seed, as, assertFails, assertSucceeds } = require('./helpers');

// Fehler auf den Geräten ohne Personenbezug (Tech-Check M29; functions/shared/fehlerProtokoll.js). Die App meldet sie an die Function
// meldeFehler. Direkt schreibt niemand, sonst liefe eine Meldung an Bereinigung und Grenzen vorbei.

let env;
test.before(async () => { env = await setupEnv(); });
test.after(async () => { await env.cleanup(); });

const TAG = { tag: '2026-12-30', version: 1, anzahl: 1, faelle: 1, fehler: { absturz: { rezept: 1 } } };
const FALL = { tag: '2026-12-30', art: 'absturz', ansicht: 'rezept', text: 'Error: x', anzahl: 1 };
const PFADE = ['fehlerTage/2026-12-30', 'fehlerFaelle/f1'];

test.beforeEach(async () => {
  await seedUsers(env);
  await seed(env, async (db) => {
    await db.doc('fehlerTage/2026-12-30').set(TAG);
    await db.doc('fehlerFaelle/f1').set(FALL);
  });
});

test('Admins lesen Zähler und Fälle, auch als Abfrage', async () => {
  for (const pfad of PFADE) await assertSucceeds(as.user(env, 'admin').doc(pfad).get());
  await assertSucceeds(as.user(env, 'admin').collection('fehlerFaelle').where('tag', '==', '2026-12-30').limit(50).get());
});

test('Mitglieder, Gäste und Abgemeldete lesen nichts', async () => {
  for (const pfad of PFADE) {
    await assertFails(as.user(env, 'editor').doc(pfad).get());
    await assertFails(as.user(env, 'reader').doc(pfad).get());
    await assertFails(as.anonymous(env).doc(pfad).get());
    await assertFails(as.unauth(env).doc(pfad).get());
  }
});

test('niemand schreibt, auch kein Admin', async () => {
  await assertFails(as.user(env, 'admin').doc('fehlerTage/2026-12-31').set(TAG));
  await assertFails(as.user(env, 'admin').doc('fehlerFaelle/f1').delete());
  await assertFails(as.user(env, 'editor').collection('fehlerFaelle').add(FALL));
  await assertFails(as.unauth(env).collection('fehlerFaelle').add(FALL));
});
