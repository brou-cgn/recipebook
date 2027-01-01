/**
 * Wer welche Felder am Profil users/{uid} schreibt (Tech-Check S54, S56): Mitglieder eine Positivliste am eigenen,
 * Admins alles, Gäste und Fremde nichts. Angelegt wird ein Profil nur von der Cloud Function createUserProfile.
 *
 * SCHREIBWEGE nennt jeden Weg der App. Speichert die App ein neues Feld am Profil, gehört es hierher und in
 * aendertEigenesProfil (firestore.rules).
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const firebase = require('firebase/compat/app');
const { setupEnv, seedUsers, seed, as, assertFails, assertSucceeds, USERS } = require('./helpers');

const { arrayUnion, arrayRemove, increment, serverTimestamp, delete: entfernen } = firebase.firestore.FieldValue;

const SCHREIBWEGE = {
  'persönliche Daten (updateUserProfile)': {
    vorname: 'Neu', nachname: 'Name', signatureSatz: 'Guten Appetit', defaultWebImportListId: 'liste', defaultEverydayClassicsListId: '',
  },
  'Sprache (setUserSprache)': { sprache: 'en' },
  'Passwort geändert (changePassword)': { requiresPasswordChange: false },
  'Push-Token (saveFcmToken)': { fcmTokens: arrayUnion('token') },
  'Push-Token für Timer (saveTimerPushToken)': { timerPushTokens: arrayUnion('token') },
  'Hintergrundaktualisierung (setBackgroundUpdatesEnabled)': { backgroundUpdatesEnabled: true },
  'Rezept merken (setzeFavorit)': { favoriteRecipes: arrayUnion('r1') },
  'Rezept nicht mehr merken (setzeFavorit)': { favoriteRecipes: arrayRemove('r1') },
  'Menü merken (setzeMenueFavorit)': { favoriteMenus: arrayUnion('m1') },
  'Rezept angelegt (addRecipe)': { recipe_count: increment(1) },
  'Rezept gelöscht (deleteRecipe)': { recipe_count: increment(-1) },
  'Einführung gesehen (merkeEinfuehrungGesehen)': { einfuehrungenGesehen: arrayUnion('kochbuch') },
  'Einführungen übersprungen, mehrere Folgen auf einmal (merkeEinfuehrungGesehen)': { einfuehrungenGesehen: arrayUnion('kochbuch', 'kochbuch-neu') },
  'Einführungen wieder zeigen (vergissEinfuehrungen)': { einfuehrungenGesehen: [] },
  'Einführungen immer zeigen, zum Testen (setEinfuehrungenImmerZeigen)': { einfuehrungenImmerZeigen: true },
};

// Schreiben nur Admins oder Cloud Functions
const GESPERRT = [
  { role: 'admin' }, { role: 'moderator' }, { role: entfernen() },
  { isShortcutUser: true }, { fotoscan: true }, { versteckt: true }, { isTestAccount: true },
  { shortcutTokenEnabled: true }, { shortcutTokenCreatedAt: serverTimestamp() },
  { requiresPasswordChange: true },
  { createdAt: '2020-01-01' }, { unbekannt: 1 },
];

let env;
test.before(async () => { env = await setupEnv(); });
test.after(async () => { await env.cleanup(); });
test.beforeEach(async () => { await seedUsers(env); });

/** Mitglied mit der Adresse seiner Anmeldung im Token */
const mitglied = (uid, email = `${uid}@example.test`) => env.authenticatedContext(uid, { email }).firestore();

for (const [weg, felder] of Object.entries(SCHREIBWEGE)) {
  test(`eigenes Profil: ${weg} geht mit den Rollen read, edit und admin`, async () => {
    for (const uid of ['reader', 'editor', 'admin']) await assertSucceeds(mitglied(uid).doc(`users/${uid}`).update(felder));
  });
}

test('eigenes Profil: alles andere bleibt für read und edit gesperrt, auch zusammen mit Erlaubtem', async () => {
  const durchgelassen = [];
  for (const uid of ['reader', 'editor']) {
    for (const felder of GESPERRT) {
      for (const daten of [felder, { vorname: 'Neu', ...felder }]) {
        await assertFails(mitglied(uid).doc(`users/${uid}`).update(daten))
          .catch(() => durchgelassen.push(`${uid}: ${JSON.stringify(daten)}`));
      }
    }
  }
  assert.deepEqual(durchgelassen, []);
});

test('eigenes Profil: ein gesperrtes Feld, das schon dasteht, stört das Speichern nicht', async () => {
  await seed(env, (db) => db.doc('users/reader').update({ isShortcutUser: true, shortcutTokenEnabled: true, fotoscan: false }));
  await assertSucceeds(mitglied('reader').doc('users/reader').update({ vorname: 'Neu', isShortcutUser: true }));
  await assertFails(mitglied('reader').doc('users/reader').update({ isShortcutUser: entfernen() }));
});

test('eigenes Profil: der verlangte Passwortwechsel lässt sich abhaken, aber nicht löschen', async () => {
  await seed(env, (db) => db.doc('users/reader').update({ requiresPasswordChange: true }));
  await assertFails(mitglied('reader').doc('users/reader').update({ requiresPasswordChange: entfernen() }));
  await assertSucceeds(mitglied('reader').doc('users/reader').update({ requiresPasswordChange: false }));
});

test('eigenes Profil: gesehene Einführungen sind eine kurze Liste, nichts anderes', async () => {
  const lang = Array.from({ length: 51 }, (_, i) => `seite${i}`);
  for (const wert of ['kochbuch', { kochbuch: true }, true, lang]) {
    await assertFails(mitglied('reader').doc('users/reader').update({ einfuehrungenGesehen: wert }));
  }
  await assertSucceeds(mitglied('reader').doc('users/reader').update({ einfuehrungenGesehen: lang.slice(0, 50) }));
});

test('eigenes Profil: „Einführungen immer zeigen“ ist ein Ja oder Nein, nichts anderes', async () => {
  for (const wert of ['ja', 1, ['kochbuch'], { an: true }, null]) {
    await assertFails(mitglied('reader').doc('users/reader').update({ einfuehrungenImmerZeigen: wert }));
  }
  await assertSucceeds(mitglied('reader').doc('users/reader').update({ einfuehrungenImmerZeigen: true }));
  await assertSucceeds(mitglied('reader').doc('users/reader').update({ einfuehrungenImmerZeigen: false }));
});

test('eigenes Profil: die Adresse ist nur die der Anmeldung', async () => {
  await assertFails(mitglied('reader').doc('users/reader').update({ email: 'andere@example.test' }));
  await assertSucceeds(mitglied('reader', 'neu@example.test').doc('users/reader').update({ email: 'neu@example.test' }));
  // Weicht die gespeicherte ab, bleibt das Speichern der übrigen Felder möglich (ältere App-Stände schicken sie mit)
  await assertSucceeds(mitglied('reader', 'login@example.test').doc('users/reader').update({ vorname: 'Neu', email: 'neu@example.test' }));
  // Eine Anmeldung ohne Adresse setzt keine
  await assertFails(as.user(env, 'reader').doc('users/reader').update({ email: 'andere@example.test' }));
});

test('Gäste ändern kein Profil, auch nicht, wenn für sie ein Dokument da ist', async () => {
  await seed(env, (db) => db.doc('users/gast1').set({ shortcutTokenEnabled: true }));
  for (const felder of [...Object.values(SCHREIBWEGE), ...GESPERRT]) {
    await assertFails(as.anonymous(env, 'gast1').doc('users/gast1').update(felder));
  }
});

test('fremde Profile ändert nur ein Admin, dort jedes Feld', async () => {
  for (const felder of [{ vorname: 'X' }, { role: 'edit' }, { isShortcutUser: true }, { versteckt: true }, { recipe_count: 3 }]) {
    await assertFails(as.unauth(env).doc('users/other').update(felder));
    await assertFails(as.anonymous(env).doc('users/other').update(felder));
    for (const uid of ['reader', 'editor']) await assertFails(mitglied(uid).doc('users/other').update(felder));
    await assertSucceeds(mitglied('admin').doc('users/other').update(felder));
  }
});

test('kein Client legt ein Profil an', async () => {
  const profil = { role: 'read', vorname: 'Neu', nachname: 'Name', email: 'neu@example.test' };
  await assertFails(as.unauth(env).doc('users/neu').set(profil));
  await assertFails(as.anonymous(env, 'neu').doc('users/neu').set(profil));
  await assertFails(mitglied('neu').doc('users/neu').set(profil));
  for (const uid of Object.keys(USERS)) await assertFails(mitglied(uid).doc('users/neu').set(profil));
});

test('löschen kann ein Profil nur ein Admin', async () => {
  await assertFails(as.unauth(env).doc('users/other').delete());
  await assertFails(as.anonymous(env).doc('users/other').delete());
  for (const uid of ['reader', 'editor']) await assertFails(mitglied(uid).doc(`users/${uid}`).delete());
  await assertSucceeds(mitglied('admin').doc('users/other').delete());
});
