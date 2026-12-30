const test = require('node:test');
const assert = require('node:assert/strict');
const {bereiteStandardlistenVor} = require('./shared/standardlisten');

const ZEIT = Symbol('serverTimestamp');
const firestore = {FieldValue: {serverTimestamp: () => ZEIT}};

/** Firestore-Ersatz: settings/app lesen und neue Verweise in groups vergeben */
const makeDb = (leseEinstellungen) => {
  let naechste = 1;
  return {
    collection: (name) => ({
      doc: (id) => {
        if (name === 'settings' && id === 'app') return {get: async () => ({data: leseEinstellungen})};
        assert.deepEqual([name, id], ['groups', undefined]);
        return {id: `liste${naechste++}`};
      },
    }),
  };
};
const bereiteVor = async (leseEinstellungen) => {
  const {profilfelder, listen} = await bereiteStandardlistenVor(makeDb(leseEinstellungen), firestore, 'anna');
  const nachId = Object.fromEntries(listen.map(({ref, daten}) => [ref.id, daten]));
  return {
    profilfelder,
    listen,
    inspiration: nachId[profilfelder.defaultWebImportListId],
    klassiker: nachId[profilfelder.defaultEverydayClassicsListId],
  };
};

test('Das Profil zeigt auf zwei private Listen, die Klassiker sind das Ziel der Inspirationssammlung', async () => {
  const {profilfelder, listen, inspiration, klassiker} = await bereiteVor(() => ({
    inspirationListName: 'Ideen',
    inspirationListDescription: 'Zum Wischen',
    inspirationTargetListName: 'Alltagsrezepte',
    inspirationTargetListDescription: 'Bewährtes',
  }));
  const eigene = {type: 'private', ownerId: 'anna', memberIds: ['anna'], memberRoles: {}, createdAt: ZEIT, updatedAt: ZEIT};
  assert.equal(listen.length, 2);
  assert.deepEqual(inspiration, {
    ...eigene, name: 'Ideen', description: 'Zum Wischen', listKind: 'interactive', targetListId: profilfelder.defaultEverydayClassicsListId,
  });
  assert.deepEqual(klassiker, {...eigene, name: 'Alltagsrezepte', description: 'Bewährtes', listKind: 'classic'});
});

test('Ohne gepflegte Namen gelten die Vorgaben', async () => {
  for (const einstellungen of [undefined, {}, {inspirationListName: '  ', inspirationTargetListName: null}]) {
    const {inspiration, klassiker} = await bereiteVor(() => einstellungen);
    assert.deepEqual([inspiration.name, klassiker.name], ['Inspirationen', 'Für jeden Tag']);
    assert.deepEqual([inspiration.description, klassiker.description], ['', '']);
  }
});

test('Sind die Einstellungen nicht lesbar, scheitert die Registrierung nicht daran', async (t) => {
  const gemeldet = t.mock.method(console, 'error', () => {});
  const {inspiration} = await bereiteVor(() => {
    throw new Error('nicht erreichbar');
  });
  assert.equal(inspiration.name, 'Inspirationen');
  assert.equal(gemeldet.mock.callCount(), 1);
});
