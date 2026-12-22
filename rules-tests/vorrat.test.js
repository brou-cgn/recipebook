const test = require('node:test');
const { Timestamp, serverTimestamp } = require('firebase/firestore');
const { setupEnv, seedUsers, seed, as, assertFails, assertSucceeds } = require('./helpers');

// Vorrat je Person für die Einkaufsliste (docs/vorhaben/vorrat.md)

let env;
test.before(async () => { env = await setupEnv(); });
test.after(async () => { await env.cleanup(); });

const gueltig = (extra = {}) => ({ zutaten: ['salz', 'pfeffer'], updatedAt: serverTimestamp(), ...extra });

test.beforeEach(async () => {
  await seedUsers(env);
  await seed(env, (db) => db.doc('vorrat/other').set({ zutaten: ['honig'], updatedAt: Timestamp.now() }));
});

test('vorrat: Mitglied legt den eigenen Vorrat an, liest, ändert und löscht ihn', async () => {
  const ref = as.user(env, 'reader').doc('vorrat/reader');
  await assertSucceeds(ref.get());
  await assertSucceeds(ref.set(gueltig()));
  await assertSucceeds(ref.set(gueltig({ zutaten: [] })));
  await assertSucceeds(ref.get());
  await assertSucceeds(ref.delete());
});

test('vorrat: fremder Vorrat ist weder lesbar noch schreibbar, auch nicht für Admins', async () => {
  for (const uid of ['reader', 'editor', 'admin']) {
    const ref = as.user(env, uid).doc('vorrat/other');
    await assertFails(ref.get());
    await assertFails(ref.set(gueltig()));
    await assertFails(ref.delete());
  }
  await assertFails(as.user(env, 'admin').collection('vorrat').limit(1).get());
});

test('vorrat: Gäste, Unangemeldete und Konten ohne Profil haben keinen', async () => {
  for (const [db, uid] of [[as.anonymous(env, 'gast1'), 'gast1'], [as.user(env, 'ohneProfil'), 'ohneProfil'], [as.unauth(env), 'x']]) {
    await assertFails(db.doc(`vorrat/${uid}`).get());
    await assertFails(db.doc(`vorrat/${uid}`).set(gueltig()));
  }
});

test('vorrat: unbekannte Felder, falsche Typen, zu lange Listen und eine eigene Uhrzeit sind verboten', async () => {
  const ref = as.user(env, 'reader').doc('vorrat/reader');
  await assertFails(ref.set(gueltig({ menge: 1 })));
  await assertFails(ref.set({ zutaten: ['salz'] }));
  await assertFails(ref.set({ updatedAt: serverTimestamp() }));
  await assertFails(ref.set(gueltig({ zutaten: 'salz' })));
  await assertFails(ref.set(gueltig({ updatedAt: Timestamp.fromMillis(0) })));
  await assertFails(ref.set(gueltig({ zutaten: Array.from({ length: 201 }, (_, i) => `z${i}`) })));
  await assertSucceeds(ref.set(gueltig({ zutaten: Array.from({ length: 200 }, (_, i) => `z${i}`) })));
});
