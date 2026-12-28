const test = require('node:test');
const assert = require('node:assert/strict');
const {
  deleteCookDatesOfUser, deleteVorratOfUser, deleteProfilfotoOfUser, deleteImportFotosOfUser, deleteNonPublicRecipesOfUser,
  isPublicRecipe,
} = require('./accountCleanup');

const makeDb = (seed) => {
  const store = new Map(Object.entries(seed));
  const batches = [];
  return {
    store,
    batches,
    collection: (name) => ({
      path: name,
      where: (field, op, value) => {
        const treffer = () => [...store.entries()]
            .filter(([path, data]) => path.startsWith(`${name}/`) && !path.slice(name.length + 1).includes('/') &&
              op === '==' && data[field] === value)
            .map(([path, data]) => ({id: path.split('/').pop(), ref: {path}, data: () => data}));
        return {
          get: async () => ({docs: treffer()}),
          select: () => ({get: async () => ({docs: treffer().map(({id, ref}) => ({id, ref, data: () => ({})}))})}),
        };
      },
    }),
    doc: (path) => ({
      get: async () => ({exists: store.has(path), data: () => store.get(path)}),
      delete: async () => store.delete(path),
    }),
    recursiveDelete: async (ref) => {
      [...store.keys()].filter((p) => p === ref.path || p.startsWith(`${ref.path}/`)).forEach((p) => store.delete(p));
    },
    batch() {
      const ops = [];
      batches.push(ops);
      return {delete: (ref) => ops.push(ref.path), commit: async () => ops.forEach((p) => store.delete(p))};
    },
  };
};

test('löscht nur die Einträge des Mitglieds', async () => {
  const db = makeDb({
    'cookDates/1': {userId: 'anna', recipeId: 'r1'},
    'cookDates/2': {userId: 'anna', recipeId: 'r2'},
    'cookDates/3': {userId: 'ben', recipeId: 'r1'},
  });
  assert.equal(await deleteCookDatesOfUser(db, 'anna'), 2);
  assert.deepEqual([...db.store.keys()], ['cookDates/3']);
});

test('ungültige UID: nichts gelöscht', async () => {
  const db = makeDb({'cookDates/1': {userId: 'anna'}});
  assert.equal(await deleteCookDatesOfUser(db, ''), 0);
  assert.equal(await deleteCookDatesOfUser(db, 'a/b'), 0);
  assert.equal(db.store.size, 1);
});

test('löscht nur Vorrat und Einkaufslisten des Mitglieds, ungültige UID löscht nichts', async () => {
  const db = makeDb({
    'vorrat/anna': {zutaten: ['salz']}, 'vorrat/ben': {zutaten: ['zucker']},
    'users/anna/einkaufslisten/menue_1': {haken: []}, 'users/ben/einkaufslisten/menue_1': {haken: []},
  });
  await deleteVorratOfUser(db, 'a/b');
  await deleteVorratOfUser(db, '');
  assert.equal(db.store.size, 4);
  await deleteVorratOfUser(db, 'anna');
  assert.deepEqual([...db.store.keys()], ['vorrat/ben', 'users/ben/einkaufslisten/menue_1']);
});

test('löscht nur das Profilfoto des Mitglieds, ungültige UID löscht nichts', async () => {
  const db = makeDb({'profilfotos/anna': {bild: 'data:'}, 'profilfotos/ben': {bild: 'data:'}});
  await deleteProfilfotoOfUser(db, 'a/b');
  await deleteProfilfotoOfUser(db, '');
  assert.equal(db.store.size, 2);
  await deleteProfilfotoOfUser(db, 'anna');
  assert.deepEqual([...db.store.keys()], ['profilfotos/ben']);
});

test('löscht nur die Importfotos des Mitglieds, ungültige UID löscht nichts', async () => {
  const db = makeDb({
    'importFotos/j1_0': {userId: 'anna', bild: 'data:'}, 'importFotos/j1_1': {userId: 'anna', bild: 'data:'},
    'importFotos/j2_0': {userId: 'ben', bild: 'data:'},
  });
  assert.equal(await deleteImportFotosOfUser(db, ''), 0);
  assert.equal(await deleteImportFotosOfUser(db, 'a/b'), 0);
  assert.equal(await deleteImportFotosOfUser(db, 'anna'), 2);
  assert.deepEqual([...db.store.keys()], ['importFotos/j2_0']);
});

test('große Mengen in Batches bis 400', async () => {
  const seed = {};
  for (let i = 0; i < 950; i++) seed[`cookDates/${i}`] = {userId: 'anna'};
  const db = makeDb(seed);
  assert.equal(await deleteCookDatesOfUser(db, 'anna'), 950);
  assert.ok(db.batches.every((ops) => ops.length <= 400));
  assert.equal(db.store.size, 0);
});

const recipeSeed = () => ({
  'groups/g-public': {type: 'public'},
  'groups/g-private': {type: 'private', memberIds: ['anna', 'ben']},
  'recipes/draft': {authorId: 'anna', isPrivate: true},
  'recipes/privateList': {authorId: 'anna', groupId: 'g-private'},
  'recipes/privateList/ratings/ben': {value: 5},
  'recipes/orphanList': {authorId: 'anna', groupId: 'g-gone'},
  'recipes/published': {authorId: 'anna', groupId: 'g-private', publishedToPublic: true},
  'recipes/inPublicList': {authorId: 'anna', groupId: 'g-public'},
  'recipes/plain': {authorId: 'anna'},
  'recipes/foreign': {authorId: 'ben', groupId: 'g-private'},
  'cookDates/c1': {userId: 'ben', recipeId: 'privateList'},
  'cookDates/c2': {userId: 'ben', recipeId: 'plain'},
});

test('isPublicRecipe: Entwurf, unbestätigter Import und private Liste sind nicht öffentlich', () => {
  const groups = new Map([['g-public', {type: 'public'}], ['g-private', {type: 'private'}]]);
  assert.equal(isPublicRecipe({isPrivate: true}, groups), false);
  assert.equal(isPublicRecipe({isPrivate: true, groupId: 'g-public'}, groups), false);
  assert.equal(isPublicRecipe({isTemp: true, importStatus: 'error'}, groups), false);
  assert.equal(isPublicRecipe({isTemp: true, groupId: 'g-public'}, groups), false);
  assert.equal(isPublicRecipe({groupId: 'g-private'}, groups), false);
  assert.equal(isPublicRecipe({groupId: 'g-gone'}, groups), false);
  assert.equal(isPublicRecipe({groupId: 'g-private', publishedToPublic: true}, groups), true);
  assert.equal(isPublicRecipe({groupId: 'g-public'}, groups), true);
  assert.equal(isPublicRecipe({groupId: 'x', groupType: 'public'}, groups), true);
  assert.equal(isPublicRecipe({}, groups), true);
});

test('löscht Entwürfe und Rezepte in privaten Listen, öffentliche und fremde bleiben', async () => {
  const db = makeDb(recipeSeed());
  assert.deepEqual(await deleteNonPublicRecipesOfUser(db, 'anna'), {deleted: 3, kept: 3});
  for (const gone of ['recipes/draft', 'recipes/privateList', 'recipes/privateList/ratings/ben', 'recipes/orphanList']) {
    assert.equal(db.store.has(gone), false, gone);
  }
  for (const kept of ['recipes/published', 'recipes/inPublicList', 'recipes/plain', 'recipes/foreign']) {
    assert.equal(db.store.has(kept), true, kept);
  }
});

test('räumt fremde cookDates auf den gelöschten Rezepten auf', async () => {
  const db = makeDb(recipeSeed());
  await deleteNonPublicRecipesOfUser(db, 'anna');
  assert.equal(db.store.has('cookDates/c1'), false);
  assert.equal(db.store.has('cookDates/c2'), true);
});

test('Rezepte anderer Autoren und ungültige UID bleiben unberührt', async () => {
  const db = makeDb(recipeSeed());
  assert.deepEqual(await deleteNonPublicRecipesOfUser(db, 'a/b'), {deleted: 0, kept: 0});
  assert.deepEqual(await deleteNonPublicRecipesOfUser(db, 'zoe'), {deleted: 0, kept: 0});
  assert.equal(db.store.has('recipes/foreign'), true);
});

test('unlesbare Liste: Fehler statt Raten, nichts gelöscht', async () => {
  const db = makeDb(recipeSeed());
  db.doc = () => ({get: async () => { throw new Error('unavailable'); }});
  await assert.rejects(deleteNonPublicRecipesOfUser(db, 'anna'), /unavailable/);
  assert.equal(db.store.has('recipes/draft'), true);
});
