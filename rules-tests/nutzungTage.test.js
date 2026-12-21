const test = require('node:test');
const { setupEnv, seedUsers, seed, as, assertFails, assertSucceeds } = require('./helpers');

// Nutzungszähler (Fahrplan zum Abendplaner, Paket 5, functions/nutzungZaehler.js): ein Dokument je
// Tag mit Summen über alle. Schreiben nur der Nachtlauf und der Trigger auf cookingSessions (Admin
// SDK). Lesen nur Admins, auch nicht Rollen mit der Berechtigung appCalls: Bei wenigen Mitgliedern
// sind auch Summen nicht anonym.

let env;
test.before(async () => { env = await setupEnv(); });
test.after(async () => { await env.cleanup(); });

const TAG = {
  tag: '2026-12-21', version: 1,
  menues: { neu: 2, fuerSpaeter: 1, mitEvent: 0, abDreiGerichten: 1 },
  personen: { aktiv7Tage: 3, planend7Tage: 1 },
};

test.beforeEach(async () => {
  await seedUsers(env);
  await seed(env, async (db) => {
    await db.doc('rolePermissions/edit').set({ appCalls: true });
    await db.doc('users/moderator').set({ role: 'moderator', vorname: 'moderator', email: 'moderator@example.test' });
    await db.doc('nutzungTage/2026-12-21').set(TAG);
  });
});

test('nutzungTage: Admins und Moderatoren lesen, auch per Zeitfenster-Abfrage', async () => {
  for (const uid of ['admin', 'moderator']) {
    await assertSucceeds(as.user(env, uid).doc('nutzungTage/2026-12-21').get());
    await assertSucceeds(as.user(env, uid).collection('nutzungTage')
      .orderBy('tag', 'desc').limit(70).get());
  }
});

test('nutzungTage: Mitglieder, auch mit der Berechtigung appCalls, Gäste und Abgemeldete lesen nichts', async () => {
  await assertFails(as.user(env, 'editor').doc('nutzungTage/2026-12-21').get());
  await assertFails(as.user(env, 'editor').collection('nutzungTage').get());
  await assertFails(as.user(env, 'reader').collection('nutzungTage').get());
  await assertFails(as.anonymous(env).collection('nutzungTage').get());
  await assertFails(as.unauth(env).doc('nutzungTage/2026-12-21').get());
});

test('nutzungTage: niemand schreibt, auch kein Admin oder Moderator (nur Nachtlauf und Trigger)', async () => {
  await assertFails(as.user(env, 'moderator').doc('nutzungTage/2026-12-21').update({ 'menues.neu': 99 }));
  await assertFails(as.user(env, 'admin').doc('nutzungTage/2026-12-22').set({ tag: '2026-12-22' }));
  await assertFails(as.user(env, 'admin').doc('nutzungTage/2026-12-21').update({ 'menues.neu': 99 }));
  await assertFails(as.user(env, 'reader').doc('nutzungTage/2026-12-21').update({ 'menues.neu': 99 }));
  await assertFails(as.user(env, 'admin').doc('nutzungTage/2026-12-21').delete());
});
