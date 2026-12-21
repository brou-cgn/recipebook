const test = require('node:test');
const { setupEnv, seedUsers, seed, as, assertFails, assertSucceeds } = require('./helpers');

// Import-Protokoll ohne Personenbezug (Fahrplan zum Abendplaner, Paket 4, PR 3;
// functions/shared/importProtokoll.js): Tageszähler in importTage, Fehlschläge mit Link in Grundform in
// importFehlschlaege. Schreiben nur die Functions (Admin SDK), lesen nur Admins. failedWebImports ist
// abgelöst: Ohne Regel darf dort niemand mehr etwas anlegen oder lesen.

let env;
test.before(async () => { env = await setupEnv(); });
test.after(async () => { await env.cleanup(); });

const TAG = { tag: '2026-12-21', version: 1, erfolg: { web: { jsonld: 3 } }, fehler: { instagram: { anmeldung: 1 } } };
const FEHLSCHLAG = {
  tag: '2026-12-21', quelle: 'instagram', ursache: 'anmeldung', code: 'not-found',
  link: 'https://www.instagram.com/reel/ABC/',
};

test.beforeEach(async () => {
  await seedUsers(env);
  await seed(env, async (db) => {
    await db.doc('importTage/2026-12-21').set(TAG);
    await db.doc('importFehlschlaege/f1').set(FEHLSCHLAG);
    await db.doc('failedWebImports/alt').set({ url: 'https://x.de', userId: 'editor' });
  });
});

test('importTage und importFehlschlaege: Admins lesen, auch als Abfrage', async () => {
  await assertSucceeds(as.user(env, 'admin').doc('importTage/2026-12-21').get());
  await assertSucceeds(as.user(env, 'admin').collection('importTage').orderBy('tag', 'desc').limit(30).get());
  await assertSucceeds(as.user(env, 'admin').collection('importFehlschlaege').limit(50).get());
});

test('importTage und importFehlschlaege: Mitglieder, Gäste und Abgemeldete lesen nichts', async () => {
  for (const pfad of ['importTage/2026-12-21', 'importFehlschlaege/f1']) {
    await assertFails(as.user(env, 'editor').doc(pfad).get());
    await assertFails(as.user(env, 'reader').doc(pfad).get());
    await assertFails(as.anonymous(env).doc(pfad).get());
    await assertFails(as.unauth(env).doc(pfad).get());
  }
  await assertFails(as.user(env, 'editor').collection('importFehlschlaege').get());
});

test('importTage und importFehlschlaege: niemand schreibt, auch kein Admin (nur die Functions)', async () => {
  await assertFails(as.user(env, 'admin').doc('importTage/2026-12-22').set(TAG));
  await assertFails(as.user(env, 'admin').doc('importTage/2026-12-21').update({ 'erfolg.web.jsonld': 99 }));
  await assertFails(as.user(env, 'editor').collection('importFehlschlaege').add(FEHLSCHLAG));
  await assertFails(as.user(env, 'admin').doc('importFehlschlaege/f1').delete());
});

test('failedWebImports ist abgelöst: kein Anlegen, kein Lesen mehr', async () => {
  await assertFails(as.user(env, 'editor').collection('failedWebImports').add({ url: 'https://x.de', userId: 'editor' }));
  await assertFails(as.anonymous(env).collection('failedWebImports').add({ url: 'https://x.de' }));
  await assertFails(as.user(env, 'admin').doc('failedWebImports/alt').get());
});
