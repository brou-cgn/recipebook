const test = require('node:test');
const { setupEnv, seedUsers, seed, as, assertFails, assertSucceeds } = require('./helpers');

// Aufruf-Protokolle mit Namen (Tech-Check K2, S42; functions/callLogConsolidation.js): Lesen dürfen nur Admins
// und Rollen mit der Berechtigung appCalls. Mitglieder lesen für „Im Trend“ die Zähler ohne Namen
// (rezeptAufrufTage, functions/shared/rezeptAufrufe.js). Zusammenfassungen und Zähler schreiben nur Cloud Functions.

let env;
test.before(async () => { env = await setupEnv(); });
test.after(async () => { await env.cleanup(); });

const AGGREGATE = {
  period: '2026-10', periodType: 'month', year: 2026, month: 10,
  userId: 'reader', isGuest: false, userVorname: 'reader', userNachname: '', count: 3,
};
const DAY = {
  day: '2026-11-03', year: 2026, month: 11, count: 2,
  users: { reader: { userId: 'reader', isGuest: false, userVorname: 'reader', userNachname: '', count: 2 } },
};

test.beforeEach(async () => {
  await seedUsers(env);
  await seed(env, async (db) => {
    await db.doc('rolePermissions/edit').set({ appCalls: true });
    await db.doc('appCallAggregates/2026-10_reader').set(AGGREGATE);
    await db.doc('recipeCallAggregates/2026-10_reader').set({ ...AGGREGATE, recipeCounts: { r1: 3 } });
    await db.doc('appCallDays/2026-11-03').set(DAY);
    await db.doc('recipeCallDays/2026-11-03').set(DAY);
    await db.doc('recipeCalls/c1').set({ recipeId: 'r1', userId: 'reader', userVorname: 'reader' });
    await db.doc('rezeptAufrufTage/2026-11-03').set({ tag: '2026-11-03', rezepte: { r1: 2 } });
  });
});

const ONLY_APP_CALLS_PERMISSION = [
  ['appCallAggregates', '2026-10_reader'],
  ['recipeCallAggregates', '2026-10_reader'],
  ['appCallDays', '2026-11-03'],
  ['recipeCallDays', '2026-11-03'],
];

for (const [collection, id] of [...ONLY_APP_CALLS_PERMISSION, ['recipeCalls', 'c1']]) {
  test(`${collection}: Admins und Rollen mit der Berechtigung appCalls lesen`, async () => {
    await assertSucceeds(as.user(env, 'admin').collection(collection).get());
    await assertSucceeds(as.user(env, 'editor').collection(collection).get());
  });

  test(`${collection}: Mitglieder ohne Berechtigung, Gäste und Abgemeldete lesen nichts, auch nicht das eigene Dokument`, async () => {
    await assertFails(as.user(env, 'reader').doc(`${collection}/${id}`).get());
    await assertFails(as.user(env, 'reader').collection(collection).get());
    await assertFails(as.anonymous(env).collection(collection).get());
    await assertFails(as.unauth(env).collection(collection).get());
  });
}

test('rezeptAufrufTage: Mitglieder lesen die Zähler, auch per Zeitfenster-Abfrage', async () => {
  await assertSucceeds(as.user(env, 'reader').doc('rezeptAufrufTage/2026-11-03').get());
  await assertSucceeds(as.user(env, 'reader').collection('rezeptAufrufTage')
    .where('tag', '>=', '2026-11-01').orderBy('tag', 'desc').limit(31).get());
});

test('rezeptAufrufTage: Gäste und Abgemeldete lesen nichts', async () => {
  await assertFails(as.anonymous(env).collection('rezeptAufrufTage').get());
  await assertFails(as.unauth(env).doc('rezeptAufrufTage/2026-11-03').get());
});

for (const [collection, id] of [...ONLY_APP_CALLS_PERMISSION, ['rezeptAufrufTage', '2026-11-03']]) {
  test(`${collection}: niemand schreibt, auch kein Admin (nur Cloud Functions)`, async () => {
    await assertFails(as.user(env, 'admin').doc(`${collection}/neu`).set({ count: 1 }));
    await assertFails(as.user(env, 'reader').doc(`${collection}/${id}`).update({ count: 99 }));
    await assertFails(as.user(env, 'admin').doc(`${collection}/${id}`).delete());
  });
}
