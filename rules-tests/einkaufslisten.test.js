const test = require('node:test');
const { Timestamp, serverTimestamp } = require('firebase/firestore');
const { setupEnv, seedUsers, seed, as, assertFails, assertSucceeds } = require('./helpers');

// Gemerkte Haken der Einkaufsliste (docs/vorhaben/vorrat.md)

let env;
test.before(async () => { env = await setupEnv(); });
test.after(async () => { await env.cleanup(); });

const pfad = (uid) => `users/${uid}/einkaufslisten/menue_1`;
const gueltig = (extra = {}) => ({
  fingerabdruck: '46-abc', haken: ['1|Salz'], geholt: [], geaendertAm: serverTimestamp(), ...extra,
});

test.beforeEach(async () => {
  await seedUsers(env);
  await seed(env, (db) => db.doc(pfad('other')).set({ ...gueltig(), geaendertAm: Timestamp.now() }));
});

test('einkaufslisten: Mitglied merkt, liest und löscht die eigenen Haken', async () => {
  const ref = as.user(env, 'reader').doc(pfad('reader'));
  await assertSucceeds(ref.get());
  await assertSucceeds(ref.delete());
  await assertSucceeds(ref.set(gueltig()));
  await assertSucceeds(ref.set(gueltig({ haken: [], geholt: ['1|Muskat'] })));
  await assertSucceeds(ref.set(gueltig({ portionen: { r1: 6, 'verlinkt:r2': 0.5 }, vorgabe: '2-abc' })));
  await assertSucceeds(ref.get());
  await assertSucceeds(ref.delete());
});

test('einkaufslisten: fremde Haken sind weder lesbar noch schreibbar, auch nicht für Admins', async () => {
  for (const uid of ['reader', 'editor', 'admin']) {
    const ref = as.user(env, uid).doc(pfad('other'));
    await assertFails(ref.get());
    await assertFails(ref.set(gueltig()));
    await assertFails(ref.delete());
  }
});

test('einkaufslisten: Gäste, Unangemeldete und Konten ohne Profil merken nichts', async () => {
  for (const [db, uid] of [[as.anonymous(env, 'gast1'), 'gast1'], [as.user(env, 'ohneProfil'), 'ohneProfil'], [as.unauth(env), 'x']]) {
    await assertFails(db.doc(pfad(uid)).get());
    await assertFails(db.doc(pfad(uid)).set(gueltig()));
  }
});

test('einkaufslisten: unbekannte oder fehlende Felder, falsche Typen, zu lange Werte und eigene Uhrzeit sind verboten', async () => {
  const ref = as.user(env, 'reader').doc(pfad('reader'));
  await assertFails(ref.set(gueltig({ titel: 'x' })));
  for (const feld of ['fingerabdruck', 'haken', 'geholt', 'geaendertAm']) {
    const daten = gueltig();
    delete daten[feld];
    await assertFails(ref.set(daten));
  }
  await assertFails(ref.set(gueltig({ fingerabdruck: 'x'.repeat(65) })));
  await assertFails(ref.set(gueltig({ haken: 'Salz' })));
  await assertFails(ref.set(gueltig({ geholt: { a: 1 } })));
  await assertFails(ref.set(gueltig({ haken: Array.from({ length: 1001 }, (_, i) => `${i}`) })));
  await assertFails(ref.set(gueltig({ geaendertAm: Timestamp.fromMillis(0) })));
  await assertFails(ref.set(gueltig({ portionen: [6] })));
  await assertFails(ref.set(gueltig({ portionen: Object.fromEntries(Array.from({ length: 201 }, (_, i) => [`r${i}`, 6])) })));
  await assertFails(ref.set(gueltig({ vorgabe: 4 })));
  await assertFails(ref.set(gueltig({ vorgabe: 'x'.repeat(65) })));
});
