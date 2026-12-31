/**
 * Functions mit dem echten Admin SDK gegen die Emulatoren (Tech-Check F15).
 *
 * Die Tests in functions/ ersetzen firebase-admin durch Attrappen. Deshalb blieb die CI am 30.10. und 06.11.2026 grün,
 * obwohl der Sprung auf firebase-admin 14 in der Produktion alle geplanten Jobs samt Mails abstürzen ließ. Hier läuft
 * jeder Zeitplan einmal durch, dazu je ein Weg über Anmeldung und Storage. Braucht `npm ci` in functions/.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');

const PROJEKT = 'demo-recipebook';
process.env.GCLOUD_PROJECT = PROJEKT;
process.env.FIREBASE_CONFIG = JSON.stringify({ projectId: PROJEKT, storageBucket: `${PROJEKT}.appspot.com` });
// Die Recalc-Mail fragt nach einem Google-Zugang. Hier gibt es keinen, und niemand soll danach im Netz suchen.
process.env.METADATA_SERVER_DETECTION = 'none';
Object.assign(process.env, { SMTP_HOST: 'x', SMTP_PORT: '587', SMTP_USER: 'x', SMTP_PASSWORD: 'x', SMTP_FROM: 'app@example.test' });

const ausFunctions = createRequire(require.resolve('../functions/index.js'));
const mails = [];
const nodemailer = ausFunctions.resolve('nodemailer');
require.cache[nodemailer] = {
  id: nodemailer, filename: nodemailer, loaded: true,
  exports: { createTransport: () => ({ sendMail: async (mail) => mails.push(mail), close() {} }) },
};

const functions = ausFunctions('./index.js');
const { getAuth } = ausFunctions('firebase-admin/auth');
const { getFirestore, Timestamp } = ausFunctions('firebase-admin/firestore');
const { getStorage } = ausFunctions('firebase-admin/storage');
const sharp = ausFunctions('sharp');

const db = getFirestore();
const auth = getAuth();
const bucket = getStorage().bucket();
const vorTagen = (tage) => Timestamp.fromMillis(Date.now() - tage * 24 * 60 * 60 * 1000);
const GESTERN = vorTagen(1).toDate().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
const lies = async (pfad) => (await db.doc(pfad).get()).data();
const adresse = (pfad) => `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(pfad)}?alt=media`;
const legeFotoAb = async (pfad) => {
  const jpeg = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#d4820a' } }).jpeg().toBuffer();
  await bucket.file(pfad).save(jpeg, { resumable: false, contentType: 'image/jpeg' });
};
const seed = async (dokumente) => {
  for (const [pfad, daten] of Object.entries(dokumente)) await db.doc(pfad).set(daten);
};

/** Führt `fn` aus und gibt zurück, was dabei als Fehler im Protokoll landet: Viele Jobs fangen Fehler ab und melden sie nur. */
const fehlerBei = async (fn) => {
  const echt = { log: console.log, warn: console.warn, error: console.error };
  const fehler = [];
  Object.assign(console, { log() {}, warn() {}, error: (...teile) => fehler.push(teile.map(String).join(' ')) });
  try {
    await fn();
  } catch (error) {
    fehler.push(String(error.stack));
  } finally {
    Object.assign(console, echt);
  }
  return fehler;
};

test.before(async () => {
  for (const sammlung of await db.listCollections()) await db.recursiveDelete(sammlung);
  await seed({
    'users/chef': { role: 'admin', vorname: 'Chef', email: 'chef@example.test' },
    'settings/app': { inspirationListName: 'Ideen' },
    'recipeSwipeFlags/f1': { flag: 'kandidat', expiresAt: vorTagen(1), calculatedExpiresAt: vorTagen(1) },
    'appCalls/alt': { userId: 'chef', timestamp: vorTagen(20) },
    'bringExports/alt': { items: [], expiresAt: vorTagen(2).toMillis() },
    [`importTage/${GESTERN}`]: { tag: GESTERN, erfolg: { web: { jsonld: 2 } } },
    [`fehlerTage/${GESTERN}`]: { tag: GESTERN, anzahl: 2, faelle: 1, fehler: { absturz: { rezept: 2 } } },
    'fehlerFaelle/gestern': { tag: GESTERN, ansicht: 'rezept', text: 'Error: Testfehler', geraet: 'iPhone', version: '1.2.3', stelle: [], anzahl: 2, loeschenAb: vorTagen(-29) },
    'fehlerFaelle/alt': { tag: '2026-01-01', text: 'Error: alt', loeschenAb: vorTagen(1) },
    'nutritionReferences/moehre': { ingredientID: 'moehre', recalc: true, kalorien: 41 },
    'recipes/suppe': { title: 'Suppe', authorId: 'chef', ingredients: [{ text: '500 g Möhren', ingredientID: 'moehre' }], naehrwerte: { calcCompletedAt: 1000 } },
    'recipes/haengt': { authorId: 'chef', isTemp: true, importStatus: 'processing', importHeartbeatAt: vorTagen(1).toMillis(), importAttempts: 3, importSource: { type: 'web' } },
  });
  await legeFotoAb('recipes/mitOrt.jpg');
});

test('jeder Zeitplan läuft ohne Fehler durch', async (t) => {
  // dailyAiImporterTest fragt Gemini und öffnet fremde Seiten.
  const zeitplaene = Object.keys(functions).filter((name) => functions[name].__endpoint?.scheduleTrigger && name !== 'dailyAiImporterTest');
  assert.ok(zeitplaene.length > 10, `nur ${zeitplaene.length} Zeitpläne gefunden`);
  for (const name of zeitplaene) {
    await t.test(name, async () => {
      assert.deepEqual(await fehlerBei(() => functions[name].run({ scheduleTime: new Date().toISOString() })), []);
    });
  }
  await t.test('und hat gearbeitet', async () => {
    assert.equal((await lies('recipeSwipeFlags/f1')).flag, null);
    assert.equal(await lies('appCalls/alt'), undefined);
    assert.equal(await lies('bringExports/alt'), undefined);
    assert.equal(await lies('fehlerFaelle/alt'), undefined);
    assert.equal((await lies('nutritionReferences/moehre')).recalc, false);
    assert.equal((await lies('recipes/suppe')).naehrwerte.kalorien, 205);
    assert.equal((await lies('recipes/haengt')).importStatus, 'error');
    assert.equal((await db.collection('nutzungTage').get()).size, 7);
    assert.equal((await bucket.file('recipes/mitOrt.jpg').getMetadata())[0].metadata.ohneMetadaten, '1');
  });
  await t.test('die Recalc-Mail nennt Gerätefehler, Importe und Bestand', () => {
    const [mail] = mails;
    assert.equal(mail?.bcc, 'chef@example.test');
    assert.match(mail.subject, / · ⚠️ 2 Gerätefehler /);
    assert.match(mail.text, /Ansicht abgestürzt \| Rezept \| 2 \| 2\n[^]*2× Error: Testfehler\n {3}Rezept · iPhone · v1\.2\.3\n/);
    assert.match(mail.text, /Suppe/);
    assert.match(mail.text, /Webseite \| Rezeptdaten der Seite \| 2 \| 2\n/);
    assert.match(mail.text, /nutritionReferences/);
  });
});

test('ein Fehler auf einem Gerät: gezählt und bereinigt gespeichert, ohne Anmeldung', async () => {
  const melde = async (text) => {
    const antwort = {};
    await functions.meldeFehler({
      method: 'POST', headers: { 'user-agent': 'iPhone', 'x-forwarded-for': '80.187.1.2' },
      rawBody: Buffer.from(JSON.stringify({ art: 'zugriff', ansicht: 'recipes', text, version: '1.2.3' })),
    }, {
      status(code) { antwort.status = code; return this; },
      send(inhalt) { antwort.inhalt = inhalt; },
    });
    assert.deepEqual(antwort, { status: 204, inhalt: '' });
  };
  assert.deepEqual(await fehlerBei(async () => {
    await melde('Error: recipes/8fKq2LmZpX0aBcDeFgHi: permission-denied');
    await melde('Error: recipes/8fKq2LmZpX0aBcDeFgHi: permission-denied');
    await melde('kein Fehler'.repeat(1000));
  }), []);
  const tage = await db.collection('fehlerTage').where('anzahl', '==', 2).where('fehler.zugriff.recipes', '==', 2).get();
  assert.equal(tage.size, 1);
  const faelle = await db.collection('fehlerFaelle').where('tag', '==', tage.docs[0].id).get();
  const [{ text, anzahl, geraet, loeschenAb }] = faelle.docs.map((fall) => fall.data());
  assert.deepEqual([faelle.size, text, anzahl, geraet], [1, 'Error: recipes/[ID]: permission-denied', 2, 'iPhone']);
  assert.ok(loeschenAb.toMillis() > Date.now());
});

test('Konto: anlegen, Einladung einlösen, Passwort setzen, löschen samt Login', async () => {
  await auth.createUser({ uid: 'anna', email: 'anna@example.test', password: 'geheim-1234' });
  // Die Adresse kommt aus der Anmeldung, nicht aus der Anfrage (Tech-Check S56)
  const registriere = () => functions.createUserProfile.run({
    auth: { uid: 'anna', token: { email: 'anna@example.test', firebase: { sign_in_provider: 'password' } } },
    rawRequest: { headers: {}, ip: '127.0.0.1' },
    data: { vorname: 'Anna', nachname: 'Test', email: 'andere@example.test' },
  });
  await registriere();
  const { role, email, defaultWebImportListId, defaultEverydayClassicsListId } = await lies('users/anna');
  assert.deepEqual({ role, email }, { role: 'read', email: 'anna@example.test' });

  // Inspirationssammlung und Alltagsklassiker sind gleich da, und ein zweiter Aufruf legt keine weiteren an
  await registriere();
  const eigeneListen = () => db.collection('groups').where('ownerId', '==', 'anna').get();
  assert.deepEqual((await eigeneListen()).docs.map(({ id }) => id).sort(), [defaultWebImportListId, defaultEverydayClassicsListId].sort());
  const inspiration = await lies(`groups/${defaultWebImportListId}`);
  assert.deepEqual([inspiration.name, inspiration.listKind, inspiration.targetListId], ['Ideen', 'interactive', defaultEverydayClassicsListId]);
  const klassiker = await lies(`groups/${defaultEverydayClassicsListId}`);
  assert.deepEqual([klassiker.name, klassiker.listKind, klassiker.memberIds], ['Für jeden Tag', 'classic', ['anna']]);

  await seed({
    'groups/familie': { type: 'private', ownerId: 'chef', memberIds: ['chef'] },
    'groupInvitations/familie': { groupId: 'familie', email: 'anna@example.test' },
    'groupInvitations/geloescht': { groupId: 'gibtEsNicht', email: 'anna@example.test' },
  });
  assert.deepEqual(await fehlerBei(() => functions.processGroupInvitationsOnUserRegistration.run({
    params: { userId: 'anna' }, data: { data: () => ({ email: 'Anna@example.test' }) },
  })), []);
  assert.deepEqual((await lies('groups/familie')).memberIds, ['chef', 'anna']);
  assert.equal((await db.collection('groupInvitations').get()).size, 0);

  const alsChef = (data) => functions.setUserPassword.run({ auth: { uid: 'chef', token: {} }, data });
  await alsChef({ targetUserId: 'anna', newPassword: 'Ganz-Neu-98765' });
  assert.equal((await lies('users/anna')).requiresPasswordChange, true);
  // Ein Login ohne Profil bekommt keines (Tech-Check S54)
  await auth.createUser({ uid: 'ohneProfil', email: 'ohne@example.test', password: 'geheim-1234' });
  for (const targetUserId of ['niemand', 'ohneProfil']) {
    await assert.rejects(alsChef({ targetUserId, newPassword: 'Ganz-Neu-98765' }), { code: 'not-found' });
    assert.equal(await lies(`users/${targetUserId}`), undefined);
  }

  const name = { userVorname: 'Anna', userNachname: 'Test' };
  await seed({
    'users/anna/events/fest': { eventName: 'Fest' },
    'guests/anna/profiles/oma': { vorname: 'Oma' },
    'recipes/suppe/ratings/anna': { userId: 'anna', raterName: 'Anna', rating: 4 },
    'appCalls/anna': { userId: 'anna', isGuest: false, timestamp: vorTagen(1), ...name },
    'recipeCallDays/2026-12-01': { count: 3, users: { anna: { userId: 'anna', count: 2, ...name }, chef: { userId: 'chef', count: 1, userVorname: 'Chef' } } },
    'appCallAggregates/2026-10_anna': { userId: 'anna', count: 9, ...name },
  });
  await db.doc('users/anna').delete();
  await functions.syncPublicProfile.run({ params: { userId: 'anna' }, data: { after: { exists: false } } });
  assert.equal(await lies('users/anna/events/fest'), undefined);
  assert.equal(await lies('guests/anna/profiles/oma'), undefined);
  assert.equal((await eigeneListen()).size, 0);
  await assert.rejects(auth.getUser('anna'), { code: 'auth/user-not-found' });
  // Bewertungen und Aufrufe zählen weiter, ohne den Namen (Tech-Check S50)
  assert.deepEqual(await lies('recipes/suppe/ratings/anna'), { userId: 'anna', rating: 4 });
  assert.deepEqual(Object.keys(await lies('appCalls/anna')).sort(), ['isGuest', 'timestamp', 'userId']);
  assert.deepEqual(await lies('recipeCallDays/2026-12-01'), { count: 3, users: { anna: { userId: 'anna', count: 2 }, chef: { userId: 'chef', count: 1, userVorname: 'Chef' } } });
  assert.deepEqual(await lies('appCallAggregates/2026-10_anna'), { userId: 'anna', count: 9 });
});

test('Kurzbefehl-Schlüssel: Mitglied ab edit erzeugt und widerruft, ein Gast bekommt weder Schlüssel noch Profil (Tech-Check S54)', async () => {
  await seed({ 'users/bea': { role: 'edit', vorname: 'Bea' } });
  const bea = { uid: 'bea', token: { firebase: { sign_in_provider: 'password' } } };
  const { token } = await functions.createShortcutToken.run({ auth: bea });
  assert.match(token, /^rbk\.bea\./);
  assert.ok((await lies('users/bea/security/shortcutToken')).hash);
  assert.equal((await lies('users/bea')).shortcutTokenEnabled, true);
  await functions.revokeShortcutToken.run({ auth: bea });
  assert.equal(await lies('users/bea/security/shortcutToken'), undefined);
  assert.deepEqual(await lies('users/bea'), { role: 'edit', vorname: 'Bea', shortcutTokenEnabled: false });

  const gast = { uid: 'gast', token: { firebase: { sign_in_provider: 'anonymous' } } };
  await assert.rejects(functions.createShortcutToken.run({ auth: gast }), { code: 'permission-denied' });
  assert.equal(await lies('users/gast'), undefined);
  assert.equal(await lies('users/gast/security/shortcutToken'), undefined);
});

test('Bewertung: Schnitt und Anzahl stehen am Rezept, ohne Bewertung sind sie leer', async () => {
  await seed({
    'recipes/salat': { title: 'Salat' },
    'recipes/salat/ratings/anna': { rating: 5 },
    'recipes/salat/ratings/bea': { rating: 4 },
    'recipes/salat/ratings/chef': { rating: 4 },
  });
  const zaehle = () => fehlerBei(() => functions.aggregateRecipeRating.run({ params: { recipeId: 'salat', raterKey: 'anna' } }));
  assert.deepEqual(await zaehle(), []);
  assert.deepEqual(await lies('recipes/salat'), { title: 'Salat', ratingAvg: 4.3, ratingCount: 3 });
  for (const wer of ['anna', 'bea', 'chef']) await db.doc(`recipes/salat/ratings/${wer}`).delete();
  assert.deepEqual(await zaehle(), []);
  assert.deepEqual(await lies('recipes/salat'), { title: 'Salat', ratingAvg: null, ratingCount: 0 });
});

test('Nährwert-Referenz geändert: Die Uhrzeit der letzten Änderung wird nachgeführt', async () => {
  const vorher = Date.now();
  assert.deepEqual(await fehlerBei(() => functions.onNutritionReferenceChanged.run({ params: { refId: 'moehre' } })), []);
  assert.ok((await lies('appConfig/nutritionReferences')).lastUpdatedAt.toMillis() >= vorher - 1000);
});

test('Foto: fällt es am Rezept weg, verschwindet die Datei', async () => {
  await Promise.all([legeFotoAb('recipes/a.jpg'), legeFotoAb('recipes/b.jpg')]);
  await seed({ 'recipes/kuchen': { title: 'Kuchen', images: [{ url: adresse('recipes/a.jpg') }] } });
  await fehlerBei(() => functions.raeumeRezeptFotosAuf.run({
    params: { recipeId: 'kuchen' },
    data: {
      before: { exists: true, data: () => ({ images: [{ url: adresse('recipes/a.jpg') }, { url: adresse('recipes/b.jpg') }] }) },
      after: { exists: true, data: () => ({ images: [{ url: adresse('recipes/a.jpg') }] }) },
    },
  }));
  assert.deepEqual(await bucket.file('recipes/a.jpg').exists(), [true]);
  assert.deepEqual(await bucket.file('recipes/b.jpg').exists(), [false]);
});
