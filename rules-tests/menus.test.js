/**
 * Wer Menüs lesen darf (Tech-Check S38): öffentliche Menüs alle mit Rolle, auch anonyme Gäste;
 * private nur Autor und Admins, dazu der Eigentümer eines verknüpften Events. Regeln filtern
 * keine Abfragen: Die App fragt gezielt (subscribeToMenus in src/utils/menuFirestore.js),
 * genau diese Abfragen müssen durchgehen, die ganze Collection nur für Admins.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { setupEnv, seedUsers, seed, as, assertFails, assertSucceeds } = require('./helpers');

let env;
test.before(async () => { env = await setupEnv(); });
test.after(async () => { await env.cleanup(); });
test.beforeEach(async () => {
  await seedUsers(env);
  await seed(env, async (db) => {
    await db.doc('menus/oeffentlich').set({ name: 'Sommerfest', authorId: 'editor', privat: false });
    await db.doc('menus/privat').set({ name: 'Geburtstag', authorId: 'editor', privat: true, shareId: 'teilen-1' });
    await db.doc('menus/fremd').set({ name: 'Jahrestag', authorId: 'other', privat: true });
    // Ein Admin hat ein Menü an das Event des Editors gehängt (MenuForm setzt eventOwnerId).
    await db.doc('menus/amEvent').set({ name: 'Grillabend', authorId: 'admin', privat: true, eventId: 'e1', eventOwnerId: 'editor' });
    // Altbestand ohne Feld privat: galt in der App als öffentlich.
    await db.doc('menus/alt').set({ name: 'Altes Menü', authorId: 'other' });
  });
});

const ids = (snap) => snap.docs.map((d) => d.id).sort();

test('menus (S38): private Menüs liest nur ihr Autor, Admins und der Eigentümer eines verknüpften Events', async () => {
  const reader = as.user(env, 'reader');
  await assertSucceeds(reader.doc('menus/oeffentlich').get());
  await assertFails(reader.doc('menus/privat').get());
  await assertFails(reader.doc('menus/fremd').get());
  await assertFails(reader.doc('menus/amEvent').get());

  const editor = as.user(env, 'editor');
  await assertSucceeds(editor.doc('menus/privat').get());
  await assertSucceeds(editor.doc('menus/amEvent').get());
  await assertFails(editor.doc('menus/fremd').get());

  for (const id of ['oeffentlich', 'privat', 'fremd', 'amEvent', 'alt']) {
    await assertSucceeds(as.user(env, 'admin').doc(`menus/${id}`).get());
  }
});

test('menus (S38): anonyme Gäste lesen öffentliche Menüs, keine privaten; Abgemeldete nichts', async () => {
  const gast = as.anonymous(env);
  await assertSucceeds(gast.doc('menus/oeffentlich').get());
  await assertFails(gast.doc('menus/privat').get());
  await assertFails(as.unauth(env).doc('menus/oeffentlich').get());
  await assertFails(as.unauth(env).doc('menus/privat').get());
});

test('menus (S38): die Abfragen der App gehen durch und liefern nur Lesbares', async () => {
  const reader = as.user(env, 'reader');
  const oeffentlich = await assertSucceeds(reader.collection('menus').where('privat', '==', false).limit(500).get());
  assert.deepEqual(ids(oeffentlich), ['oeffentlich']);
  const eigene = await assertSucceeds(as.user(env, 'editor').collection('menus').where('authorId', '==', 'editor').limit(500).get());
  assert.deepEqual(ids(eigene), ['oeffentlich', 'privat']);
  await assertSucceeds(as.anonymous(env).collection('menus').where('privat', '==', false).limit(500).get());
  await assertSucceeds(as.anonymous(env, 'gast1').collection('menus').where('authorId', '==', 'gast1').limit(500).get());

  // EventForm und guestLinkSync: Menüs am eigenen Event
  const amEvent = await assertSucceeds(as.user(env, 'editor').collection('menus')
    .where('eventId', '==', 'e1').where('eventOwnerId', '==', 'editor').limit(50).get());
  assert.deepEqual(ids(amEvent), ['amEvent']);

  const alle = await assertSucceeds(as.user(env, 'admin').collection('menus').limit(500).get());
  assert.equal(alle.size, 5);
});

test('menus (S38): die ganze Collection und fremde Menüs lassen sich nicht abfragen', async () => {
  const reader = as.user(env, 'reader');
  await assertFails(reader.collection('menus').get());
  await assertFails(reader.collection('menus').limit(500).get());
  await assertFails(reader.collection('menus').where('authorId', '==', 'editor').get());
  await assertFails(reader.collection('menus').where('eventId', '==', 'e1').where('eventOwnerId', '==', 'editor').get());
  await assertFails(as.anonymous(env).collection('menus').get());
});

test('menus (S38): keine Freigabe über die shareId mehr, auch nicht per Bereichsabfrage (Links laufen über getSharedMenuByShareId)', async () => {
  await assertFails(as.unauth(env).doc('menus/privat').get());
  await assertFails(as.unauth(env).collection('menus').where('shareId', '==', 'teilen-1').get());
  await assertFails(as.unauth(env).collection('menus').where('shareId', '>=', '').get());
  await assertFails(as.anonymous(env).collection('menus').where('shareId', '>=', '').get());
  await assertFails(as.user(env, 'reader').collection('menus').where('shareId', '==', 'teilen-1').get());
});

test('menus (S38): Altbestand ohne Feld privat lesen nur Autor und Admins, bis scripts/migrateMenuPrivat.js privat: false nachträgt', async () => {
  await assertFails(as.user(env, 'reader').doc('menus/alt').get());
  await assertSucceeds(as.user(env, 'other').doc('menus/alt').get());
  await assertSucceeds(as.user(env, 'admin').doc('menus/alt').get());
  const vorher = await as.user(env, 'reader').collection('menus').where('privat', '==', false).limit(500).get();
  assert.ok(!ids(vorher).includes('alt'));

  await seed(env, (db) => db.doc('menus/alt').update({ privat: false }));
  await assertSucceeds(as.user(env, 'reader').doc('menus/alt').get());
  const nachher = await as.user(env, 'reader').collection('menus').where('privat', '==', false).limit(500).get();
  assert.deepEqual(ids(nachher), ['alt', 'oeffentlich']);
});
