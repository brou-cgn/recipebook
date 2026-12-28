/**
 * Wer Listen (groups) schreiben darf (Tech-Check S31). Bis Dezember 2026 zählte nur die Rolle ab
 * edit: Wer die ID einer fremden privaten Liste kannte (sie steht als groupId an jedem Rezept
 * darin), konnte sich eintragen, sie lesen, umbenennen oder löschen. Jetzt gibt es je Schreibweg
 * der App eine Regel, und je Weg steht hier ein Test:
 * - Anlegen: GroupCreateDialog, Inspirationsliste, neue Zielliste (addGroup), „Für dich entdeckt“
 * - Eigentümer: bearbeiten, Mitglieder ergänzen und entfernen, löschen (GroupDetail)
 * - Mitglieder ab edit: Rezepte ergänzen und herausnehmen (Kachelmenü, Rezeptansicht)
 * - Tagesmenü: aus einer interaktiven Liste in ihre Zielliste übernehmen
 * - jedes Mitglied: Liste verlassen
 */
const test = require('node:test');
const firebase = require('firebase/compat/app');
const { setupEnv, seedUsers, seed, as, assertFails, assertSucceeds } = require('./helpers');

const { FieldValue, FieldPath } = firebase.firestore;
const jetzt = () => FieldValue.serverTimestamp();

let env;
test.before(async () => { env = await setupEnv(); });
test.after(async () => { await env.cleanup(); });
test.beforeEach(async () => {
  await seedUsers(env);
  await seed(env, async (db) => {
    // Eigentümer der Listen ist `editor`; `mitglied` (edit) und `reader` (read) sind Mitglieder,
    // `fremd` hat dieselbe Rolle wie der Eigentümer, aber mit keiner Liste etwas zu tun.
    await db.doc('users/mitglied').set({ role: 'edit', vorname: 'mitglied' });
    await db.doc('users/fremd').set({ role: 'edit', vorname: 'fremd' });
    await db.doc('groups/pub').set({ type: 'public', name: 'Öffentlich', ownerId: null, memberIds: [], memberRoles: {} });
    await db.doc('groups/liste').set({
      type: 'private', name: 'Familie', description: '', ownerId: 'editor', listKind: 'classic',
      memberIds: ['editor', 'mitglied', 'reader'], memberRoles: { mitglied: 'x', reader: 'y' }, recipeIds: ['r1', 'r2'],
    });
    await db.doc('groups/ziel').set({
      type: 'private', name: 'Klassiker', ownerId: 'editor', memberIds: ['editor'], memberRoles: {}, recipeIds: ['alt'],
    });
    await db.doc('groups/interaktiv').set({
      type: 'private', name: 'Inspiration', ownerId: 'editor', listKind: 'interactive', targetListId: 'ziel',
      memberIds: ['editor', 'mitglied', 'reader'], memberRoles: {}, recipeIds: ['r1'],
    });
    await db.doc('groups/andere').set({
      type: 'private', name: 'Andere', ownerId: 'fremd', memberIds: ['fremd'], memberRoles: {}, targetListId: null,
    });
  });
});

const neueListe = (ownerId, mehr = {}) => ({
  type: 'private', name: 'Neu', description: '', ownerId, memberIds: [ownerId], memberRoles: {}, listKind: 'classic',
  createdAt: jetzt(), updatedAt: jetzt(), ...mehr,
});

test('anlegen: ab Rolle edit, privat und auf den eigenen Namen', async () => {
  const editor = as.user(env, 'editor');
  await assertSucceeds(editor.collection('groups').add(neueListe('editor')));
  await assertSucceeds(editor.collection('groups').add(neueListe('editor', {
    memberIds: ['editor', 'mitglied'], listKind: 'interactive', targetListId: 'ziel',
  })));
  await assertFails(editor.collection('groups').add(neueListe('mitglied')));
  await assertFails(editor.collection('groups').add(neueListe(null)));
  await assertFails(as.user(env, 'reader').collection('groups').add(neueListe('reader')));
  await assertFails(as.anonymous(env).collection('groups').add(neueListe('gast1')));
  await assertFails(as.unauth(env).collection('groups').add(neueListe('gast1')));
});

test('anlegen: die öffentliche Systemliste nur durch Admins', async () => {
  const oeffentlich = { type: 'public', name: 'Öffentlich', ownerId: null, memberIds: [], memberRoles: {}, createdAt: jetzt() };
  await assertFails(as.user(env, 'editor').collection('groups').add(oeffentlich));
  await assertFails(as.user(env, 'editor').collection('groups').add({ ...oeffentlich, ownerId: 'editor' }));
  await assertSucceeds(as.user(env, 'admin').collection('groups').add(oeffentlich));
});

test('„Für dich entdeckt“: jedes Mitglied legt seine eigene an und stellt die Zielliste um, keine fremde', async () => {
  const eigene = (uid) => ({
    type: 'private', name: 'Für dich entdeckt', ownerId: uid, memberIds: [uid], memberRoles: {},
    listKind: 'interactive', targetListId: null, systemKey: 'fuerDichEntdeckt', createdAt: jetzt(), updatedAt: jetzt(),
  });
  const reader = as.user(env, 'reader');
  await assertSucceeds(reader.doc('groups/fuerDichEntdeckt_reader').set(eigene('reader'), { merge: true }));
  await assertSucceeds(reader.doc('groups/fuerDichEntdeckt_reader').update({ targetListId: 'liste', updatedAt: jetzt() }));
  await assertSucceeds(as.user(env, 'editor').doc('groups/fuerDichEntdeckt_editor').set(eigene('editor'), { merge: true }));
  await assertFails(as.user(env, 'editor').doc('groups/fuerDichEntdeckt_other').set(eigene('other')));
  await assertFails(as.user(env, 'editor').doc('groups/fuerDichEntdeckt_other').set(eigene('editor')));
  await assertFails(as.user(env, 'fremd').doc('groups/fuerDichEntdeckt_reader').update({ targetListId: null }));
});

test('Eigentümer: Eigenschaften, Mitglieder und Rezepte ändern, Liste löschen', async () => {
  const editor = as.user(env, 'editor');
  const liste = editor.doc('groups/liste');
  await assertSucceeds(liste.update({ name: 'Wir', description: 'Alles', listKind: 'interactive', targetListId: 'ziel', updatedAt: jetzt() }));
  await assertSucceeds(liste.update({ memberIds: ['editor', 'mitglied', 'reader', 'other'], updatedAt: jetzt() }));
  await assertSucceeds(liste.update('memberIds', FieldValue.arrayRemove('other'), new FieldPath('memberRoles', 'other'), FieldValue.delete(), 'updatedAt', jetzt()));
  await assertSucceeds(liste.update({ recipeIds: FieldValue.arrayUnion('r3'), updatedAt: jetzt() }));
  await assertSucceeds(liste.update({ recipeIds: FieldValue.arrayRemove('r1'), updatedAt: jetzt() }));
  await assertSucceeds(liste.delete());
});

test('Eigentümer: Eigentum und Sichtbarkeit wechselt nur ein Admin', async () => {
  const liste = as.user(env, 'editor').doc('groups/liste');
  await assertFails(liste.update({ ownerId: 'mitglied' }));
  await assertFails(liste.update({ type: 'public' }));
  await assertFails(liste.update({ systemKey: 'fuerDichEntdeckt' }));
  await assertSucceeds(as.user(env, 'admin').doc('groups/liste').update({ ownerId: 'mitglied' }));
});

test('Mitglied ab edit: ergänzt und entfernt Rezepte, sonst nichts', async () => {
  const liste = as.user(env, 'mitglied').doc('groups/liste');
  await assertSucceeds(liste.update({ recipeIds: FieldValue.arrayUnion('r3'), updatedAt: jetzt() }));
  await assertSucceeds(liste.update({ recipeIds: FieldValue.arrayRemove('r1'), updatedAt: jetzt() }));
  await assertFails(liste.update({ name: 'Meine' }));
  await assertFails(liste.update({ description: 'Meine' }));
  await assertFails(liste.update({ targetListId: 'andere' }));
  await assertFails(liste.update({ memberIds: FieldValue.arrayUnion('other') }));
  await assertFails(liste.update({ memberIds: FieldValue.arrayRemove('reader') }));
  await assertFails(liste.update({ ownerId: 'mitglied' }));
  await assertFails(liste.delete());
});

test('Mitglied mit Leserecht: weder Rezepte noch Eigenschaften', async () => {
  const liste = as.user(env, 'reader').doc('groups/liste');
  await assertFails(liste.update({ recipeIds: FieldValue.arrayUnion('r3') }));
  await assertFails(liste.update({ name: 'Meine' }));
  await assertFails(liste.delete());
});

const verlassen = (db, uid, id = 'liste') => db.doc(`groups/${id}`).update(
  'memberIds', FieldValue.arrayRemove(uid), new FieldPath('memberRoles', uid), FieldValue.delete(), 'updatedAt', jetzt(),
);

test('verlassen: jedes Mitglied trägt sich selbst aus, gleich welcher Rolle', async () => {
  await assertSucceeds(verlassen(as.user(env, 'mitglied'), 'mitglied'));
  await assertSucceeds(verlassen(as.user(env, 'reader'), 'reader'));
  // danach ist die Liste nicht mehr lesbar
  await assertFails(as.user(env, 'mitglied').doc('groups/liste').get());
});

test('verlassen: eine ältere App-Version schickt die ganze Mitgliederliste mit', async () => {
  const liste = as.user(env, 'mitglied').doc('groups/liste');
  await assertSucceeds(liste.update({ memberIds: ['editor', 'reader'], memberRoles: { reader: 'y' }, updatedAt: jetzt() }));
});

test('verlassen: niemand trägt dabei andere aus, ein oder um, der Eigentümer bleibt', async () => {
  await assertFails(verlassen(as.user(env, 'mitglied'), 'reader'));
  await assertFails(verlassen(as.user(env, 'reader'), 'mitglied'));
  await assertFails(verlassen(as.user(env, 'fremd'), 'mitglied'));
  const liste = as.user(env, 'mitglied').doc('groups/liste');
  await assertFails(liste.update({ memberIds: ['editor'], updatedAt: jetzt() }));
  await assertFails(liste.update({ memberIds: ['editor', 'other'], updatedAt: jetzt() }));
  await assertFails(liste.update({ memberIds: ['editor', 'reader'], memberRoles: {}, updatedAt: jetzt() }));
  await assertFails(liste.update({ memberIds: ['editor', 'reader'], name: 'Zerstört', updatedAt: jetzt() }));
});

test('fremde Liste (gleiche Rolle, ID bekannt): weder eintragen noch lesen, ändern oder löschen', async () => {
  // Früher „BEKANNTE LÜCKE, Tech-Check S31“ in access.test.js.
  const liste = as.user(env, 'fremd').doc('groups/liste');
  await assertFails(liste.get());
  await assertFails(liste.update({ memberIds: ['editor', 'mitglied', 'reader', 'fremd'] }));
  await assertFails(liste.update({ memberIds: FieldValue.arrayUnion('fremd') }));
  await assertFails(liste.update({ name: 'Übernommen' }));
  await assertFails(liste.update({ recipeIds: FieldValue.arrayUnion('r9') }));
  await assertFails(liste.update({ recipeIds: [] }));
  await assertFails(liste.update({ ownerId: 'fremd' }));
  await assertFails(liste.delete());
  await assertFails(as.user(env, 'fremd').doc('groups/pub').update({ name: 'Gekapert' }));
  await assertFails(as.user(env, 'fremd').doc('groups/pub').delete());
});

test('Tagesmenü: aus der interaktiven Liste in ihre Zielliste, auch ohne dort Mitglied zu sein', async () => {
  const ziel = as.user(env, 'mitglied').doc('groups/ziel');
  await assertFails(ziel.get());
  await assertSucceeds(ziel.update({ recipeIds: FieldValue.arrayUnion('r1'), uebernommenAus: 'interaktiv', updatedAt: jetzt() }));
  // ein zweites Rezept, das Feld steht jetzt schon da
  await assertSucceeds(ziel.update({ recipeIds: FieldValue.arrayUnion('r5'), uebernommenAus: 'interaktiv', updatedAt: jetzt() }));
  // schon enthalten: kein Fehler
  await assertSucceeds(ziel.update({ recipeIds: FieldValue.arrayUnion('r5'), uebernommenAus: 'interaktiv', updatedAt: jetzt() }));
  // Eigentümer beider Listen auf demselben Weg
  await assertSucceeds(as.user(env, 'editor').doc('groups/ziel').update({ recipeIds: FieldValue.arrayUnion('r7'), uebernommenAus: 'interaktiv', updatedAt: jetzt() }));
});

test('Tagesmenü: der Weg über die Zielliste gibt nicht mehr her als ein Rezept zu ergänzen', async () => {
  const ziel = as.user(env, 'mitglied').doc('groups/ziel');
  await assertFails(ziel.update({ recipeIds: FieldValue.arrayUnion('r1'), updatedAt: jetzt() }));
  await assertFails(ziel.update({ recipeIds: FieldValue.arrayUnion('r1'), uebernommenAus: 'liste', updatedAt: jetzt() }));
  await assertFails(ziel.update({ recipeIds: FieldValue.arrayUnion('r1'), uebernommenAus: 'gibtsnicht', updatedAt: jetzt() }));
  await assertFails(ziel.update({ recipeIds: FieldValue.arrayRemove('alt'), uebernommenAus: 'interaktiv', updatedAt: jetzt() }));
  await assertFails(ziel.update({ recipeIds: ['alt', 'r1', 'r2'], uebernommenAus: 'interaktiv', updatedAt: jetzt() }));
  await assertFails(ziel.update({ name: 'X', uebernommenAus: 'interaktiv' }));
  await assertFails(ziel.update({ memberIds: ['editor', 'mitglied'], uebernommenAus: 'interaktiv' }));
  // wer nicht in der interaktiven Liste ist, kommt so nicht hinein; Leser auch nicht
  await assertFails(as.user(env, 'fremd').doc('groups/ziel').update({ recipeIds: FieldValue.arrayUnion('r1'), uebernommenAus: 'interaktiv', updatedAt: jetzt() }));
  await assertFails(as.user(env, 'reader').doc('groups/ziel').update({ recipeIds: FieldValue.arrayUnion('r1'), uebernommenAus: 'interaktiv', updatedAt: jetzt() }));
  // eine eigene interaktive Liste, die auf eine fremde Zielliste zeigt, reicht dafür: das Ziel wählt
  // die App nur aus den eigenen Listen, aber die Regel kann es nicht prüfen. Mehr als ein Rezept
  // ergänzen geht auch damit nicht (siehe docs/architecture/security.md).
  await assertSucceeds(as.user(env, 'fremd').doc('groups/andere').update({ targetListId: 'ziel' }));
  await assertSucceeds(as.user(env, 'fremd').doc('groups/ziel').update({ recipeIds: FieldValue.arrayUnion('r8'), uebernommenAus: 'andere', updatedAt: jetzt() }));
  await assertFails(as.user(env, 'fremd').doc('groups/ziel').get());
});

test('Rezept umhängen: aus der interaktiven Liste in ihre Zielliste, nicht in eine andere fremde', async () => {
  await seed(env, (db) => db.doc('recipes/r1').set({ title: 'Risotto', authorId: 'editor', groupId: 'interaktiv' }));
  const mitglied = as.user(env, 'mitglied');
  await assertFails(mitglied.doc('recipes/r1').update({ groupId: 'andere', updatedAt: jetzt() }));
  await assertFails(as.user(env, 'fremd').doc('recipes/r1').update({ groupId: 'ziel', updatedAt: jetzt() }));
  await assertSucceeds(mitglied.doc('recipes/r1').update({ groupId: 'ziel', updatedAt: jetzt() }));
});

test('Admin: darf alles an jeder Liste', async () => {
  const admin = as.user(env, 'admin');
  await assertSucceeds(admin.doc('groups/liste').update({ name: 'Geändert', memberIds: ['editor', 'other'] }));
  await assertSucceeds(admin.doc('groups/pub').update({ name: 'Alle' }));
  await assertSucceeds(admin.doc('groups/liste').delete());
});
