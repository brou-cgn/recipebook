/**
 * RSVP-Seite "A little Advent Glow": rsvps_adventglow_2026/{uid}.
 * Gäste (anonym) schreiben nur ihr eigenes Dokument, Admins lesen und löschen alles.
 *
 * Anmeldeschluss: 13.12.2026 23:59:59 MEZ (rsvpOpen() in firestore.rules). Er hängt an
 * request.time und lässt sich im Emulator nicht verschieben. Seit er vorbei ist, kann kein
 * Test mehr eine erlaubte Gast-Antwort schreiben (bis dahin taten das drei Tests, die am
 * 14.12.2026 rot wurden). Deshalb prüfen die Tests jetzt:
 *  - dass die Frist greift: Gäste schreiben auch mit gültigen Daten nichts mehr,
 *  - die Feldprüfung (rsvpFieldsValid) und das feste createdAt über den Admin-Pfad, der
 *    Gast-Antworten mit derselben Prüfung ohne Anmeldeschluss ändert.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const firebase = require('firebase/compat/app');
const { setupEnv, seedUsers, seed, as, assertFails, assertSucceeds } = require('./helpers');

const COL = 'rsvps_adventglow_2026';
let env;
test.before(async () => { env = await setupEnv(); });
test.after(async () => { await env.cleanup(); });
test.beforeEach(async () => { await seedUsers(env); });

const ts = () => firebase.firestore.FieldValue.serverTimestamp();
const valid = (over = {}) => ({
  name: 'Lena & Tom', answer: 'yes', people: 2, nonAlcoholic: true, note: 'Kekse',
  eventId: 'advent-glow-2026', createdAt: ts(), updatedAt: ts(), ...over,
});

// Gast-Antwort, wie sie vor dem Anmeldeschluss angelegt wurde (an den Regeln vorbei)
const seedAntwort = (id) => seed(env, (db) => db.doc(`${COL}/${id}`).set({ ...valid(), createdAt: new Date(), updatedAt: new Date() }));

test('Nach dem Anmeldeschluss legt ein Gast keine Antwort mehr an und ändert seine nicht', async () => {
  const a = as.anonymous(env, 'gastA');
  await assertFails(a.doc(`${COL}/gastA`).set(valid()));
  await seedAntwort('gastA');
  const created = (await a.doc(`${COL}/gastA`).get()).data().createdAt; // lesen bleibt erlaubt
  await assertFails(a.doc(`${COL}/gastA`).set(valid({ people: 3, createdAt: created })));
  await assertFails(a.doc(`${COL}/gastA`).update({ people: 3, updatedAt: ts() }));
  await seed(env, async (db) => { assert.equal((await db.collection(COL).get()).size, 1); });
});

test('Ändern darf createdAt nicht ändern', async () => {
  await seedAntwort('gastA');
  const admin = as.user(env, 'admin');
  const created = (await admin.doc(`${COL}/gastA`).get()).data().createdAt;
  await assertFails(admin.doc(`${COL}/gastA`).set(valid())); // createdAt = neue Zeit
  await assertSucceeds(admin.doc(`${COL}/gastA`).set(valid({ people: 3, createdAt: created })));
});

test('Gast A darf B weder lesen noch schreiben', async () => {
  const a = as.anonymous(env, 'gastA');
  await seed(env, (db) => db.doc(`${COL}/gastB`).set({ ...valid(), createdAt: new Date(), updatedAt: new Date() }));
  await assertFails(a.doc(`${COL}/gastB`).get());
  await assertFails(a.doc(`${COL}/gastB`).set(valid()));
  await assertSucceeds(a.doc(`${COL}/gastA`).get()); // eigenes (nicht vorhandenes) Dokument lesbar
});

test('Nicht angemeldet: nichts', async () => {
  const u = as.unauth(env);
  await assertFails(u.doc(`${COL}/gastA`).set(valid()));
  await assertFails(u.doc(`${COL}/gastA`).get());
});

test('Unbekannte Felder, falsche Typen und Längen werden abgelehnt', async () => {
  // Über den Admin-Pfad: dieselbe Feldprüfung wie für den Gast, ohne Anmeldeschluss
  await seedAntwort('gastA');
  const admin = as.user(env, 'admin');
  const created = (await admin.doc(`${COL}/gastA`).get()).data().createdAt;
  const bad = [
    { extra: 1 },
    { name: '' }, { name: '   ' }, { name: 'x'.repeat(81) }, { name: 5 },
    { answer: 'maybe' },
    { people: -1 }, { people: 9 }, { people: 1.5 }, { people: '2' },
    { nonAlcoholic: 'ja' },
    { note: 'x'.repeat(501) }, { note: 5 },
    { eventId: 'other' },
    { updatedAt: new Date('2020-01-01') },
    { createdAt: new Date('2020-01-01') },
  ];
  for (const over of bad) {
    await assertFails(admin.doc(`${COL}/gastA`).set(valid({ createdAt: created, ...over })));
  }
  const { note, ...withoutNote } = valid({ createdAt: created });
  await assertFails(admin.doc(`${COL}/gastA`).set(withoutNote));
  await assertSucceeds(admin.doc(`${COL}/gastA`).set(valid({ name: 'x'.repeat(80), note: 'x'.repeat(500), people: 8, createdAt: created })));
});

test('Auflisten: Admin ja, Gast und Mitglied nein; Löschen nur Admin', async () => {
  await seed(env, (db) => db.doc(`${COL}/gastB`).set({ ...valid(), createdAt: new Date(), updatedAt: new Date() }));
  await assertSucceeds(as.user(env, 'admin').collection(COL).get());
  await assertSucceeds(as.user(env, 'admin').collection(COL).where('eventId', '==', 'advent-glow-2026').limit(500).get());
  await assertFails(as.anonymous(env, 'gastA').collection(COL).get());
  await assertFails(as.user(env, 'editor').collection(COL).get());
  await assertFails(as.unauth(env).collection(COL).get());
  await assertFails(as.anonymous(env, 'gastB').doc(`${COL}/gastB`).delete());
  await assertFails(as.user(env, 'editor').doc(`${COL}/gastB`).delete());
  await assertSucceeds(as.user(env, 'admin').doc(`${COL}/gastB`).delete());
});

test('Lauftext (appSettings/adventGlow): Gast liest, nur Admin schreibt', async () => {
  await seed(env, (db) => db.doc('appSettings/adventGlow').set({ tickerText: 'Hallo' }));
  const a = as.anonymous(env, 'gastA');
  await assertSucceeds(a.doc('appSettings/adventGlow').get());
  await assertFails(a.doc('appSettings/adventGlow').set({ tickerText: 'gekapert' }));
  await assertSucceeds(as.user(env, 'admin').doc('appSettings/adventGlow').set({ tickerText: 'Neu' }));
});

// Nachgetragene Gäste (Ergebnisseite): eigenes Dokument mit Auto-ID, nur Admins.
const manual = (over = {}) => ({
  name: 'Familie Berg', answer: 'yes', people: 3, adults: 2, children: 1, nonAlcoholic: true, note: 'per Telefon',
  eventId: 'advent-glow-2026', manual: true, createdAt: ts(), updatedAt: ts(), ...over,
});

test('Admin trägt einen Gast nach und ändert ihn; Gast und Mitglied nicht', async () => {
  const admin = as.user(env, 'admin');
  await assertSucceeds(admin.doc(`${COL}/nachtrag1`).set(manual()));
  const created = (await admin.doc(`${COL}/nachtrag1`).get()).data().createdAt;
  await assertSucceeds(admin.doc(`${COL}/nachtrag1`).set(manual({ people: 4, children: 2, createdAt: created })));
  await assertSucceeds(admin.doc(`${COL}/nachtrag2`).set(manual({ answer: 'no', people: 0, adults: 0, children: 0, nonAlcoholic: false })));
  await assertSucceeds(admin.doc(`${COL}/nachtrag3`).set(manual({ people: 1, adults: 0, children: 1 })));
  await assertFails(as.user(env, 'editor').doc(`${COL}/nachtrag4`).set(manual()));
  await assertFails(as.anonymous(env, 'gastA').doc(`${COL}/nachtrag4`).set(manual()));
  await assertFails(as.anonymous(env, 'gastA').doc(`${COL}/gastA`).set(manual())); // Gast nicht mit Admin-Feldern
  await assertFails(as.user(env, 'editor').doc(`${COL}/nachtrag1`).set(manual({ createdAt: created })));
});

test('Nachtrag: Felder, Summe und Zusage/Absage werden geprüft', async () => {
  const admin = as.user(env, 'admin');
  const bad = [
    { extra: 1 }, { manual: false }, { manual: 'ja' },
    { name: '' }, { name: '  ' }, { name: 'x'.repeat(81) },
    { answer: 'maybe' },
    { people: 4 },                              // Summe stimmt nicht
    { adults: -1, people: 0 }, { adults: 21, people: 22 }, { adults: 1.5, people: 2.5 },
    { children: '1' }, { children: 21, people: 23 },
    { people: 0, adults: 0, children: 0 },      // Zusage ohne Personen
    { answer: 'no' },                           // Absage mit Personen
    { nonAlcoholic: 'ja' }, { note: 'x'.repeat(501) },
    { eventId: 'other' },
    { updatedAt: new Date('2020-01-01') }, { createdAt: new Date('2020-01-01') },
  ];
  for (const over of bad) {
    await assertFails(admin.doc(`${COL}/nachtrag1`).set(manual(over)));
  }
  const { adults, ...withoutAdults } = manual();
  await assertFails(admin.doc(`${COL}/nachtrag1`).set(withoutAdults));
  await assertSucceeds(admin.doc(`${COL}/nachtrag1`).set(manual({ adults: 20, children: 20, people: 40 })));
});

test('Admin ändert eine Gast-Antwort mit der Feldprüfung des Gasts; Mitglied nicht', async () => {
  await seed(env, (db) => db.doc(`${COL}/gastB`).set({ ...valid(), createdAt: new Date(), updatedAt: new Date() }));
  const admin = as.user(env, 'admin');
  const created = (await admin.doc(`${COL}/gastB`).get()).data().createdAt;
  await assertSucceeds(admin.doc(`${COL}/gastB`).set(valid({ name: 'Lena', people: 1, createdAt: created })));
  await assertSucceeds(admin.doc(`${COL}/gastB`).update({ answer: 'no', people: 0, nonAlcoholic: false, updatedAt: ts() }));
  await assertFails(as.user(env, 'editor').doc(`${COL}/gastB`).update({ name: 'X', updatedAt: ts() }));
  await assertFails(admin.doc(`${COL}/gastB`).set(valid()));                          // createdAt neu
  await assertFails(admin.doc(`${COL}/gastB`).update({ people: 9, updatedAt: ts() }));
  await assertFails(admin.doc(`${COL}/gastB`).update({ name: 'X' }));                  // updatedAt nicht Serverzeit
  // Aus einer Gast-Antwort wird kein Nachtrag
  await assertFails(admin.doc(`${COL}/gastB`).set(manual({ createdAt: created })));
  await assertFails(admin.doc(`${COL}/gastB`).update({ adults: 1, children: 1, updatedAt: ts() }));
  // … und aus einem Nachtrag keine Gast-Antwort
  await assertSucceeds(admin.doc(`${COL}/nachtrag1`).set(manual()));
  const mCreated = (await admin.doc(`${COL}/nachtrag1`).get()).data().createdAt;
  await assertFails(admin.doc(`${COL}/nachtrag1`).set(valid({ createdAt: mCreated })));
});

const SPLIT = 'rsvps_adventglow_2026_einordnung';
const split = (over = {}) => ({ adults: 1, children: 1, people: 2, eventId: 'advent-glow-2026', updatedAt: ts(), ...over });

test('Einordnung einer Gast-Antwort: nur Admin liest und schreibt', async () => {
  const admin = as.user(env, 'admin');
  await assertSucceeds(admin.doc(`${SPLIT}/gastB`).set(split()));
  await assertSucceeds(admin.doc(`${SPLIT}/gastB`).set(split({ adults: 0, children: 2 })));
  await assertSucceeds(admin.collection(SPLIT).where('eventId', '==', 'advent-glow-2026').limit(500).get());
  await assertFails(as.user(env, 'editor').doc(`${SPLIT}/gastB`).get());
  await assertFails(as.user(env, 'editor').doc(`${SPLIT}/gastB`).set(split()));
  await assertFails(as.anonymous(env, 'gastB').doc(`${SPLIT}/gastB`).get());
  await assertFails(as.anonymous(env, 'gastB').doc(`${SPLIT}/gastB`).set(split()));
  await assertFails(as.anonymous(env, 'gastB').collection(SPLIT).get());
  await assertFails(as.unauth(env).doc(`${SPLIT}/gastB`).get());
  await assertFails(as.anonymous(env, 'gastB').doc(`${SPLIT}/gastB`).delete());
  await assertSucceeds(admin.doc(`${SPLIT}/gastB`).delete());
});

test('Einordnung: Felder und Summe werden geprüft', async () => {
  const admin = as.user(env, 'admin');
  const bad = [
    { extra: 1 }, { people: 3 }, { adults: -1, children: 3 }, { adults: '1' }, { children: 1.5, people: 2.5 },
    { adults: 0, children: 0, people: 0 }, { adults: 5, children: 4, people: 9 },
    { eventId: 'other' }, { updatedAt: new Date('2020-01-01') },
  ];
  for (const over of bad) {
    await assertFails(admin.doc(`${SPLIT}/gastB`).set(split(over)));
  }
  await assertSucceeds(admin.doc(`${SPLIT}/gastB`).set(split({ adults: 8, children: 0, people: 8 })));
});
