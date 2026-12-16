/**
 * Tests for rotateFuerDichEntdecktLists (daily 04:00): a list keeps the
 * recipes its rotation drew until the display duration ends, also on a day
 * its topic has no matches (Fehler B: the tile used to be emptied, or the list
 * rotated early to another topic with a push).
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const {isFirebaseAdminRequest, firebaseAdminModule} = require('./testSupport');

const DAY = 24 * 60 * 60 * 1000;

let rotateLists;
let db; // { discoverTopics, recipes, groups, users, recipeSwipeFlags } -> { id: data }
let updates; // [{ collection, id, data }]
let pushes;

const serverTimestamp = {__serverTimestamp: true};
const rotatedDaysAgo = (days) => ({toMillis: () => Date.now() - days * DAY});

function snapshot(collection, id) {
  const data = db[collection][id];
  return {
    id,
    exists: data !== undefined,
    data: () => data,
    ref: {update: async (patch) => {
      updates.push({collection, id, data: patch});
      db[collection][id] = {...db[collection][id], ...patch};
    }},
  };
}

// Equality filters only, which is all the rotation uses.
function query(name, filters = []) {
  return {
    where: (field, op, value) => {
      assert.equal(op, '==');
      return query(name, [...filters, [field, value]]);
    },
    get: async () => ({
      docs: Object.keys(db[name] || {})
          .filter((id) => filters.every(([field, value]) => db[name][id][field] === value))
          .map((id) => snapshot(name, id)),
    }),
  };
}

function loadFunction() {
  require('./testSupport').purgeFunctionsCache();
  const Module = require('module');
  const originalLoad = Module._load;
  Module._load = function(request, parent, isMain, ...args) {
    if (request === 'firebase-functions/v2/https') {
      return {onCall: (_o, h) => h, onRequest: (_o, h) => h, HttpsError: class extends Error {}};
    }
    if (request === 'firebase-functions/v2/firestore') {
      return {onDocumentCreated: (_o, h) => h, onDocumentWritten: (_o, h) => h};
    }
    if (request === 'firebase-functions/v2/scheduler') return {onSchedule: (_o, h) => h};
    if (request === 'firebase-functions/params') return {defineSecret: () => ({value: () => ''})};
    if (isFirebaseAdminRequest(request, parent)) {
      const firestore = () => ({
        collection: (name) => ({
          ...query(name),
          doc: (id) => ({get: async () => snapshot(name, id), set: async () => {}}),
        }),
      });
      firestore.FieldValue = {serverTimestamp: () => serverTimestamp, delete: () => null};
      const messaging = () => ({sendEachForMulticast: async (msg) => {
        pushes.push(msg);
        return {responses: []};
      }});
      return firebaseAdminModule(request, {initializeApp: () => {}, firestore, messaging});
    }
    return originalLoad.call(this, request, parent, isMain, ...args);
  };
  rotateLists = require('./index').rotateFuerDichEntdecktLists;
  // Stubs bleiben aktiv: Handler laden sharp/nodemailer erst beim Aufruf (testSupport setzt zurück).
}

const fuerDichList = (extra) => ({
  systemKey: 'fuerDichEntdeckt', ownerId: 'u1', type: 'private', themeId: 'tag', ...extra,
});

test.beforeEach(() => {
  updates = [];
  pushes = [];
  db = {
    discoverTopics: {
      // Rule-like topic whose matches change daily: today none of yesterday's.
      tag: {isActive: true, beschreibung: 'Vor einem Jahr gekocht', recipeIds: []},
      other: {isActive: true, beschreibung: 'Kürbiszeit', recipeIds: ['r3']},
    },
    recipes: {
      r1: {title: 'Hokkaido-Suppe'},
      r2: {title: 'Butternut-Curry'},
      r3: {title: 'Pilzpfanne'},
    },
    groups: {},
    users: {u1: {role: 'edit', backgroundUpdatesEnabled: true, fcmTokens: ['token-u1']}},
    recipeSwipeFlags: {},
  };
  loadFunction();
});

test('a list keeps its drawn recipes on a day its topic has no matches (Fehler B)', async () => {
  db.groups.l1 = fuerDichList({
    recipeIds: ['r1', 'r2'], rotationRecipeIds: ['r1', 'r2'], carriedRecipeIds: [], rotatedAt: rotatedDaysAgo(1),
  });
  await rotateLists();
  assert.deepEqual(updates, []);
  assert.deepEqual(pushes, []);
});

test('a list keeps its drawn recipes when the rule matches other recipes today (Fehler B)', async () => {
  db.discoverTopics.tag.recipeIds = ['r3'];
  db.groups.l1 = fuerDichList({
    recipeIds: ['r1', 'r2'], rotationRecipeIds: ['r1', 'r2'], carriedRecipeIds: [], rotatedAt: rotatedDaysAgo(1),
  });
  await rotateLists();
  assert.deepEqual(updates, []);
});

test('a list rotated before the fix keeps its recipes, too (recipeIds minus carried)', async () => {
  db.groups.l1 = fuerDichList({recipeIds: ['r1', 'r2'], carriedRecipeIds: [], rotatedAt: rotatedDaysAgo(1)});
  await rotateLists();
  assert.deepEqual(updates, []);
});

test('a deleted recipe still leaves the list', async () => {
  delete db.recipes.r2;
  db.groups.l1 = fuerDichList({
    recipeIds: ['r1', 'r2'], rotationRecipeIds: ['r1', 'r2'], carriedRecipeIds: [], rotatedAt: rotatedDaysAgo(1),
  });
  await rotateLists();
  assert.deepEqual(updates, [{collection: 'groups', id: 'l1', data: {recipeIds: ['r1'], carriedRecipeIds: []}}]);
});

test('after the display duration the list rotates and records what it drew', async () => {
  db.groups.l1 = fuerDichList({
    recipeIds: ['r1', 'r2'], rotationRecipeIds: ['r1', 'r2'], carriedRecipeIds: [], rotatedAt: rotatedDaysAgo(8),
  });
  await rotateLists();
  assert.equal(updates.length, 1);
  const {data} = updates[0];
  assert.equal(data.themeId, 'other');
  assert.deepEqual(data.recipeIds, ['r3']);
  assert.deepEqual(data.rotationRecipeIds, ['r3']);
  assert.deepEqual(data.carriedRecipeIds, []);
  assert.equal(pushes.length, 1);
});

test('a paused topic still ends early: the list rotates to another topic', async () => {
  db.discoverTopics.tag.isActive = false;
  db.groups.l1 = fuerDichList({
    recipeIds: ['r1', 'r2'], rotationRecipeIds: ['r1', 'r2'], carriedRecipeIds: [], rotatedAt: rotatedDaysAgo(1),
  });
  await rotateLists();
  assert.equal(updates.length, 1);
  assert.equal(updates[0].data.themeId, 'other');
});
