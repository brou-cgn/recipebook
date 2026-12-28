const test = require('node:test');
const { setupEnv, seedUsers, seed, as, assertFails, assertSucceeds } = require('./helpers');

let env;

const bis = new Date('2027-01-31T00:00:00Z');
const eintrag = (userID) => ({
  userID, userName: userID, listID: 'atelier', recipeID: 'r1', recipeTitle: 'Linsensuppe', flag: 'kandidat', expiresAt: bis,
  calculatedFlag: 'kandidat', calculatedExpiresAt: bis,
});
const entscheidung = (flag, ablauf) => ({ flag, expiresAt: ablauf, calculatedFlag: flag, calculatedExpiresAt: ablauf });

/** Der Eintrag von „reader“, gesehen von jemand anderem */
const fremder = (db) => db.doc('recipeSwipeFlags/reader_atelier_r1');

test.before(async () => { env = await setupEnv(); });
test.after(async () => { await env.cleanup(); });
test.beforeEach(async () => {
  await seedUsers(env);
  await seed(env, async (db) => {
    await db.doc('groups/atelier').set({ type: 'private', listKind: 'interactive', ownerId: 'editor', memberIds: ['editor', 'reader'], recipeIds: ['r1'] });
    await db.doc('recipeSwipeFlags/editor_atelier_r1').set(eintrag('editor'));
    await fremder(db).set(eintrag('reader'));
  });
});

test('Stimmen einer Liste lesen nur ihre Mitglieder', async () => {
  const lies = (db) => db.collection('recipeSwipeFlags').where('listID', '==', 'atelier').limit(10).get();
  await assertSucceeds(lies(as.user(env, 'editor')));
  await assertSucceeds(lies(as.user(env, 'reader')));
  for (const db of [as.user(env, 'other'), as.anonymous(env), as.unauth(env)]) await assertFails(lies(db));
});

test('abstimmen kann man nur für sich', async () => {
  const stimmeAb = (als, fuer) => (
    as.user(env, als).doc(`recipeSwipeFlags/${fuer}_atelier_r2`).set({ ...eintrag(fuer), recipeID: 'r2' })
  );
  await assertFails(stimmeAb('editor', 'reader'));
  await assertSucceeds(stimmeAb('reader', 'reader'));
});

test('das Ergebnis der Liste tragen Mitglieder auch bei den anderen nach', async () => {
  const ergebnis = { calculatedFlag: 'archiv', calculatedExpiresAt: null };
  await assertSucceeds(fremder(as.user(env, 'editor')).update(ergebnis));
  await assertFails(fremder(as.user(env, 'other')).update(ergebnis));
});

test('im Kachelmenü entscheidet ein Mitglied für die ganze Liste (Tech-Check P68)', async () => {
  const db = as.user(env, 'editor');
  await assertSucceeds(fremder(db).update(entscheidung('archiv', bis)));
  await assertSucceeds(fremder(db).update(entscheidung('geparkt', null)));
  for (const andere of [as.user(env, 'other'), as.anonymous(env), as.unauth(env)]) {
    await assertFails(fremder(andere).update(entscheidung('archiv', bis)));
  }
});

test('mehr als diese Entscheidung ändert niemand an fremden Stimmen', async () => {
  const db = as.user(env, 'editor');
  const verboten = {
    'Stimme ohne Ergebnis': { flag: 'archiv' },
    'Stimme und Ergebnis verschieden': { ...entscheidung('archiv', bis), calculatedFlag: 'geparkt' },
    'Ablauf verschieden': { ...entscheidung('archiv', bis), calculatedExpiresAt: null },
    'als Kandidat': entscheidung('kandidat', null),
    'anderer Titel dazu': { ...entscheidung('archiv', bis), recipeTitle: 'Anders' },
    'anderer Eigentümer dazu': { ...entscheidung('archiv', bis), userID: 'editor' },
    'andere Liste dazu': { ...entscheidung('archiv', bis), listID: 'andere' },
  };
  for (const [fall, felder] of Object.entries(verboten)) {
    await assertFails(fremder(db).update(felder)).catch((error) => { throw new Error(`${fall}: ${error.message}`); });
  }
});

test('zieht das Rezept um, löscht ein Mitglied alle Stimmen dazu, sonst nur Eigentümer und Admin', async () => {
  for (const andere of [as.user(env, 'other'), as.anonymous(env), as.unauth(env)]) await assertFails(fremder(andere).delete());
  await assertSucceeds(fremder(as.user(env, 'editor')).delete());
  await assertSucceeds(as.user(env, 'admin').doc('recipeSwipeFlags/editor_atelier_r1').delete());
});
