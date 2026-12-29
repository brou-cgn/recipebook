const test = require('node:test');
const assert = require('node:assert/strict');
const {
  acceptInvitations, addRegisteredMember, assertCanInvite, invitationId, recordInvitation,
} = require('./groupInvitations');

class FakeHttpsError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const TS = 'serverTimestamp';
const FieldValue = {
  serverTimestamp: () => TS,
  arrayUnion: (...values) => ({arrayUnion: values}),
};

/** Minimaler Firestore-Ersatz: Pfad -> Daten; where mit ==, Batches. */
const makeDb = (seed = {}) => {
  const store = new Map(Object.entries(seed).map(([path, data]) => [path, structuredClone(data)]));
  const ref = (path) => ({
    path,
    id: path.split('/').pop(),
    get: async () => snapshot(path),
    set: async (data) => {
      store.set(path, applyWrite({}, data));
    },
  });
  const snapshot = (path) => {
    const data = store.get(path);
    return {id: path.split('/').pop(), ref: ref(path), exists: data !== undefined, data: () => data};
  };
  const applyWrite = (current, data) => {
    const next = {...current};
    for (const [key, value] of Object.entries(data)) {
      next[key] = value && value.arrayUnion ? [...new Set([...(next[key] || []), ...value.arrayUnion])] : value;
    }
    return next;
  };
  const docsOf = (collection) => [...store.keys()]
      .filter((path) => path.startsWith(`${collection}/`) && !path.slice(collection.length + 1).includes('/'))
      .sort();
  return {
    store,
    collection: (name) => ({
      doc: (id) => ref(`${name}/${id}`),
      where: (field, op, value) => ({
        get: async () => {
          if (op !== '==') throw new Error(`op ${op}`);
          return {docs: docsOf(name).filter((path) => store.get(path)[field] === value).map(snapshot)};
        },
      }),
    }),
    batch() {
      const ops = [];
      return {
        update: (r, data) => ops.push(() => {
          if (!store.has(r.path)) throw new Error(`update auf fehlendes Dokument ${r.path}`);
          store.set(r.path, applyWrite(store.get(r.path), data));
        }),
        delete: (r) => ops.push(() => store.delete(r.path)),
        commit: async () => ops.forEach((op) => op()),
      };
    },
  };
};

const invitationPath = (groupId, email) => `groupInvitations/${invitationId(groupId, email)}`;

test('assertCanInvite: nur der Eigentümer einer privaten Liste, Admins auch', async () => {
  const db = makeDb({
    'groups/g1': {type: 'private', ownerId: 'anna', memberIds: ['anna', 'ben']},
    'groups/pub': {type: 'public', ownerId: null, memberIds: []},
    'groups/fuerDichEntdeckt_anna': {type: 'private', ownerId: 'anna', systemKey: 'fuerDichEntdeckt'},
  });
  await assert.doesNotReject(assertCanInvite(db, FakeHttpsError, {groupId: 'g1', userId: 'anna', isAdmin: false}));
  await assert.doesNotReject(assertCanInvite(db, FakeHttpsError, {groupId: 'g1', userId: 'admin', isAdmin: true}));
  await assert.rejects(
      assertCanInvite(db, FakeHttpsError, {groupId: 'g1', userId: 'ben', isAdmin: false}),
      {code: 'permission-denied'},
  );
  await assert.rejects(
      assertCanInvite(db, FakeHttpsError, {groupId: 'pub', userId: 'anna', isAdmin: true}),
      {code: 'failed-precondition'},
  );
  await assert.rejects(
      assertCanInvite(db, FakeHttpsError, {groupId: 'fuerDichEntdeckt_anna', userId: 'anna', isAdmin: false}),
      {code: 'failed-precondition'},
  );
  await assert.rejects(
      assertCanInvite(db, FakeHttpsError, {groupId: 'weg', userId: 'anna', isAdmin: false}),
      {code: 'not-found'},
  );
  for (const groupId of [undefined, '', 'a/b', 42]) {
    await assert.rejects(
        assertCanInvite(db, FakeHttpsError, {groupId, userId: 'anna', isAdmin: false}),
        {code: 'invalid-argument'},
    );
  }
});

test('addRegisteredMember: das bestehende Konto steht sofort in der Liste, eine offene Einladung ist erledigt (P23)', async () => {
  const group = {type: 'private', ownerId: 'anna', memberIds: ['anna', 'ben']};
  const db = makeDb({
    'groups/g1': group,
    [invitationPath('g1', 'carla@example.com')]: {groupId: 'g1', email: 'carla@example.com'},
    [invitationPath('g2', 'carla@example.com')]: {groupId: 'g2', email: 'carla@example.com'},
  });
  const nimmAuf = (userId, email) => addRegisteredMember(db, {FieldValue}, {groupId: 'g1', group, userId, email});

  assert.equal(await nimmAuf('carla', 'Carla@example.com'), 'neu');
  assert.deepEqual(db.store.get('groups/g1'), {...group, memberIds: ['anna', 'ben', 'carla'], updatedAt: TS});
  assert.deepEqual([...db.store.keys()], ['groups/g1', invitationPath('g2', 'carla@example.com')]);

  // Mitglieder und der Besitzer gehören schon dazu: Die Liste bleibt, wie sie ist
  const vorher = structuredClone(db.store.get('groups/g1'));
  assert.equal(await nimmAuf('ben', 'ben@example.com'), 'schon');
  assert.equal(await addRegisteredMember(db, {FieldValue}, {
    groupId: 'g1', group: {type: 'private', ownerId: 'anna'}, userId: 'anna', email: 'anna@example.com',
  }), 'schon');
  assert.deepEqual(db.store.get('groups/g1'), vorher);
});

test('recordInvitation: ein Dokument je Liste und Adresse, Adresse normalisiert, nicht in der Liste', async () => {
  const group = {type: 'private', ownerId: 'anna', memberIds: ['anna']};
  const db = makeDb({'groups/g1': group});
  await recordInvitation(db, {FieldValue}, {groupId: 'g1', email: ' Neu@Example.com ', invitedBy: 'anna'});
  await recordInvitation(db, {FieldValue}, {groupId: 'g1', email: 'neu@example.com', invitedBy: 'anna'});
  const invitations = [...db.store.keys()].filter((path) => path.startsWith('groupInvitations/'));
  assert.deepEqual(invitations, [invitationPath('g1', 'neu@example.com')]);
  assert.deepEqual(db.store.get(invitations[0]),
      {groupId: 'g1', email: 'neu@example.com', invitedBy: 'anna', createdAt: TS});
  assert.deepEqual(db.store.get('groups/g1'), group);
});

test('invitationId verträgt Zeichen, die in einer Dokument-ID nicht gehen', () => {
  const id = invitationId('g1', 'a/b@example.com');
  assert.match(id, /^[0-9a-f]{64}$/);
  assert.notEqual(id, invitationId('g2', 'a/b@example.com'));
});

test('acceptInvitations: nimmt in alle eingeladenen Listen auf und löscht die Einladungen', async () => {
  const db = makeDb({
    'groups/g1': {type: 'private', ownerId: 'anna', memberIds: ['anna']},
    'groups/g2': {type: 'private', ownerId: 'ben', memberIds: ['ben']},
    'groups/g3': {type: 'private', ownerId: 'cleo', memberIds: ['cleo']},
    [invitationPath('g1', 'neu@example.com')]: {groupId: 'g1', email: 'neu@example.com'},
    [invitationPath('g2', 'neu@example.com')]: {groupId: 'g2', email: 'neu@example.com'},
    // Liste inzwischen gelöscht: Einladung wird trotzdem entfernt, ohne Fehler im Batch.
    [invitationPath('weg', 'neu@example.com')]: {groupId: 'weg', email: 'neu@example.com'},
    [invitationPath('g3', 'andere@example.com')]: {groupId: 'g3', email: 'andere@example.com'},
  });
  const result = await acceptInvitations(db, {FieldValue}, {userId: 'neu', email: 'Neu@Example.com'});
  assert.deepEqual(result, {groups: 2, invitations: 3});
  assert.deepEqual(db.store.get('groups/g1').memberIds, ['anna', 'neu']);
  assert.deepEqual(db.store.get('groups/g2').memberIds, ['ben', 'neu']);
  assert.deepEqual(db.store.get('groups/g3').memberIds, ['cleo']);
  assert.equal(db.store.get('groups/g1').updatedAt, TS);
  assert.equal(db.store.has(invitationPath('g1', 'neu@example.com')), false);
  assert.equal(db.store.has(invitationPath('weg', 'neu@example.com')), false);
  assert.equal(db.store.has(invitationPath('g3', 'andere@example.com')), true);
  assert.equal(db.store.has('groups/weg'), false);
});

test('acceptInvitations: ohne Einladung oder ohne Adresse passiert nichts', async () => {
  const db = makeDb({'groups/g1': {type: 'private', ownerId: 'anna', memberIds: ['anna']}});
  assert.deepEqual(await acceptInvitations(db, {FieldValue}, {userId: 'neu', email: 'neu@example.com'}),
      {groups: 0, invitations: 0});
  assert.deepEqual(await acceptInvitations(db, {FieldValue}, {userId: 'neu', email: ''}), {groups: 0, invitations: 0});
  assert.deepEqual(db.store.get('groups/g1').memberIds, ['anna']);
});

test('Ende zu Ende: Einladung, danach Registrierung nimmt in die Liste auf', async () => {
  const db = makeDb({'groups/g1': {type: 'private', ownerId: 'anna', memberIds: ['anna']}});
  await recordInvitation(db, {FieldValue}, {groupId: 'g1', email: 'Neu@Example.com', invitedBy: 'anna'});
  assert.deepEqual(await acceptInvitations(db, {FieldValue}, {userId: 'neu', email: 'neu@example.com'}),
      {groups: 1, invitations: 1});
  assert.deepEqual([...db.store], [
    ['groups/g1', {type: 'private', ownerId: 'anna', memberIds: ['anna', 'neu'], updatedAt: TS}],
  ]);
});
