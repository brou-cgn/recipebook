/**
 * Tests for refreshDiscoverTopicRuleMatches (03:30): extra collections are
 * read only when a rule needs them - cook dates for "Zuletzt gekocht" (also
 * "nie gekocht"), the category images for "Eigenes Foto", the latter with
 * where and limit so the embedded data: images are not loaded, and for
 * "In Saison" the season matrix entries of this month and the season-relevant
 * nutrition references, both with where, select and limit.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const {isFirebaseAdminRequest, firebaseAdminModule} = require('./testSupport');

const OWN = 'https://firebasestorage.googleapis.com/v0/b/x/o/recipes%2Fa.jpg';
const KATEGORIE_HTTP = 'https://firebasestorage.googleapis.com/v0/b/x/o/categoryImages%2Fsalat.jpg';

let refresh;
let db; // collection -> { id: data }
let reads; // [{collection, filters, select, limit, orderBy}]
let updates; // topic id -> patch

const marker = (name) => ({__fieldValue: name});

function snapshot(collection, id) {
  return {
    id,
    data: () => db[collection][id],
    ref: {update: async (patch) => {
      updates[id] = patch;
    }},
  };
}

function query(name, state = {filters: [], select: null, limit: null, orderBy: null}) {
  return {
    where: (field, op, value) => query(name, {...state, filters: [...state.filters, [field, op, value]]}),
    orderBy: (...order) => query(name, {...state, orderBy: order}),
    select: (...fields) => query(name, {...state, select: fields}),
    limit: (n) => query(name, {...state, limit: n}),
    get: async () => {
      reads.push({collection: name, ...state});
      const compare = {
        '==': (a, b) => typeof a === typeof b && a === b,
        '>=': (a, b) => typeof a === typeof b && a >= b,
        '<': (a, b) => typeof a === typeof b && a < b,
        'array-contains': (a, b) => Array.isArray(a) && a.includes(b),
      };
      const docs = Object.keys(db[name] || {})
          .filter((id) => state.filters.every(([field, op, value]) => compare[op](db[name][id][field], value)))
          .slice(0, state.limit ?? undefined)
          .map((id) => snapshot(name, id));
      return {docs, size: docs.length};
    },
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
      const firestore = () => ({collection: (name) => query(name)});
      firestore.FieldValue = {serverTimestamp: () => marker('serverTimestamp'), delete: () => marker('delete')};
      return firebaseAdminModule(request, {initializeApp: () => {}, firestore});
    }
    return originalLoad.call(this, request, parent, isMain, ...args);
  };
  refresh = require('./index').refreshDiscoverTopicRuleMatches;
  // Stubs bleiben aktiv: Handler laden sharp/nodemailer erst beim Aufruf (testSupport setzt zurück).
}

test.beforeEach(() => {
  reads = [];
  updates = {};
  db = {
    discoverTopics: {},
    recipes: {
      eigen: {title: 'Zitronenhuhn', kochdauer: 15, image: OWN, speisekategorie: ['Hauptspeisen']},
      kategorieLink: {title: 'Salat', kochdauer: 10, image: KATEGORIE_HTTP, speisekategorie: ['Salate']},
      eingebettet: {title: 'Limonade', kochdauer: 5, image: 'data:image/png;base64,AA', speisekategorie: ['Drinks']},
      lang: {title: 'Linsensuppe', kochdauer: 45, image: OWN, speisekategorie: ['Suppen & Eintöpfe']},
    },
    categoryImages: {
      salat: {image: KATEGORIE_HTTP, categories: ['Salate']},
      drinks: {image: 'data:image/png;base64,AA', categories: ['Drinks']},
    },
    cookDates: {c1: {recipeId: 'eigen', userId: 'u1', date: {toMillis: () => Date.now()}}},
  };
  loadFunction();
});

const readsOf = (name) => reads.filter((r) => r.collection === name);

test('a rule without "Eigenes Foto" or "Zuletzt gekocht" reads neither category images nor cook dates', async () => {
  db.discoverTopics.schnell = {recipeRule: {cookingTime: {max: 20}, titleContains: {exclude: ['suppe']}}};
  await refresh();
  assert.deepEqual(readsOf('categoryImages'), []);
  assert.deepEqual(readsOf('cookDates'), []);
  assert.deepEqual(readsOf('seasonMatrix'), []);
  assert.deepEqual(readsOf('nutritionReferences'), []);
  assert.deepEqual([...updates.schnell.recipeIds].sort(), ['eigen', 'eingebettet', 'kategorieLink']);
  assert.equal(updates.schnell.ruleMatchedFor,
      JSON.stringify(require('./fuerDichEntdecktRotation').normalizeRecipeRule(db.discoverTopics.schnell.recipeRule)));
});

test('"Eigenes Foto" reads only the http category images, with where, select and limit', async () => {
  db.discoverTopics.foto = {recipeRule: {ownPhoto: true}};
  await refresh();
  const [read, ...more] = readsOf('categoryImages');
  assert.deepEqual(more, [], 'read once for all topics');
  assert.deepEqual(read.filters, [['image', '>=', 'http'], ['image', '<', 'http']]);
  assert.deepEqual(read.select, ['image']);
  assert.ok(read.limit > 0);
  assert.deepEqual(readsOf('cookDates'), []);
  // The recipe showing the category image as a link is no own photo.
  assert.deepEqual([...updates.foto.recipeIds].sort(), ['eigen', 'lang']);
});

test('several topics, one with "Eigenes Foto": the category images are read once', async () => {
  db.discoverTopics.foto = {recipeRule: {ownPhoto: true, mealCategories: {exclude: ['Drinks']}}};
  db.discoverTopics.schnell = {recipeRule: {cookingTime: {max: 20}}};
  db.discoverTopics.gekocht = {recipeRule: {lastCooked: {maxDays: 7}}};
  await refresh();
  assert.equal(readsOf('categoryImages').length, 1);
  assert.equal(readsOf('cookDates').length, 1);
  assert.deepEqual([...updates.foto.recipeIds].sort(), ['eigen', 'lang']);
  assert.deepEqual([...updates.schnell.recipeIds].sort(), ['eigen', 'eingebettet', 'kategorieLink']);
  assert.deepEqual(updates.gekocht.recipeIds, ['eigen']);
});

test('"nie gekocht" reads the cook dates; scope own stores the never cooked recipes without user IDs', async () => {
  db.discoverTopics.alle = {recipeRule: {lastCooked: {includeNever: true}, mealCategories: {exclude: ['Drinks']}}};
  db.discoverTopics.eigene = {recipeRule: {lastCooked: {includeNever: true}, scopes: ['own']}};
  await refresh();
  const [read, ...more] = readsOf('cookDates');
  assert.deepEqual(more, [], 'read once for all topics');
  // Tech-Check K6: only the fields needed, newest first, so the limit only cuts off the oldest
  assert.deepEqual(read.select, ['recipeId', 'userId', 'date']);
  assert.deepEqual(read.orderBy, ['date', 'desc']);
  assert.ok(read.limit > 0);
  // scope all: "eigen" was cooked by somebody
  assert.deepEqual([...updates.alle.recipeIds].sort(), ['kategorieLink', 'lang']);
  assert.deepEqual(updates.alle.autoRecipeUncooked, marker('delete'));
  // scope own: every recipe is never cooked by somebody; who that is, is decided at the rotation
  assert.deepEqual([...updates.eigene.autoRecipeUncooked].sort(), ['eigen', 'eingebettet', 'kategorieLink', 'lang']);
  assert.deepEqual(updates.eigene.autoRecipeOwners, marker('delete'));
});

test('"In Saison" reads only this month\'s season entries and season-relevant references, with select and limit', async () => {
  const {monthOf} = require('./fuerDichEntdecktRotation');
  const month = monthOf(Date.now());
  const other = (month % 12) + 1;
  db.seasonMatrix = {
    zitrus: {name: 'Zitrone', mainSeasonMonths: [month], seasonScore: 80},
    linse: {name: 'Linse', mainSeasonMonths: [other]},
    aus: {name: 'Huhn', mainSeasonMonths: [month], isActive: false},
  };
  db.nutritionReferences = {
    'Zitrone': {seasonRelevant: true, seasonalFamily: 'Zitrone'},
    'Linsen': {ingredientID: 'Linsen', seasonRelevant: true, seasonalFamily: 'Linse'},
    'Huhn': {ingredientID: 'Huhn', seasonRelevant: true, seasonalFamily: 'Huhn'},
    'Salz': {ingredientID: 'Salz', seasonRelevant: false, seasonalFamily: 'Zitrone'},
  };
  const zutat = (id) => ({type: 'ingredient', text: id, ingredientID: id});
  db.recipes.eigen.ingredients = [zutat('Huhn'), zutat('Zitrone')];
  db.recipes.lang.ingredients = [zutat('Linsen')];
  db.recipes.kategorieLink.ingredients = [zutat('Salz')];
  db.discoverTopics.saison = {recipeRule: {inSeason: true}};
  await refresh();
  const [entries, ...moreEntries] = readsOf('seasonMatrix');
  const [references, ...moreReferences] = readsOf('nutritionReferences');
  assert.deepEqual([moreEntries, moreReferences], [[], []], 'read once');
  assert.deepEqual(entries.filters, [['mainSeasonMonths', 'array-contains', month]]);
  assert.deepEqual(entries.select, ['name', 'mainSeasonMonths', 'isActive']);
  assert.ok(entries.limit > 0);
  assert.deepEqual(references.filters, [['seasonRelevant', '==', true]]);
  assert.deepEqual(references.select, ['ingredientID', 'seasonalFamily', 'seasonRelevant']);
  assert.ok(references.limit > 0);
  assert.deepEqual(readsOf('cookDates'), []);
  // Zitrone is in season (ID from the document ID); Linse is not this month, Huhn inactive, Salz not relevant
  assert.deepEqual(updates.saison.recipeIds, ['eigen']);
});
