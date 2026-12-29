const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {raeumeKontoAuf, isPublicRecipe, JE_KONTO, MIT_FELD} = require('./accountCleanup');
const {CALL_LOGS} = require('./callLogConsolidation');
const {LOESCHFRISTEN} = require('./shared/loeschfristen');

const ENTFERNE = Symbol('delete');
const ZEIT = Symbol('serverTimestamp');
const DOC_ID = Symbol('documentId');
/** FieldPath und FieldValue, wie sie der Handler aus firebase-admin/firestore hereinreicht */
const fakeFirestore = {
  FieldPath: class {
    constructor(...teile) {
      this.teile = teile;
    }
    static documentId() {
      return DOC_ID;
    }
  },
  FieldValue: {
    delete: () => ENTFERNE,
    serverTimestamp: () => ZEIT,
    arrayRemove: (...werte) => ({ohne: werte}),
  },
};

/** Firestore-Ersatz: Pfad → Daten, mit den Abfragen und Schreibwegen, die das Aufräumen braucht */
const makeDb = (seed) => {
  const store = new Map(Object.entries(seed));
  const batches = [];
  const direktIn = (sammlung) => [...store.keys()]
      .filter((pfad) => pfad.startsWith(`${sammlung}/`) && !pfad.slice(sammlung.length + 1).includes('/'));
  const inJeder = (name) => [...store.keys()].filter((pfad) => pfad.split('/').at(-2) === name);
  const aendere = (pfad, felder) => {
    if (!store.has(pfad)) throw new Error(`update auf fehlendes Dokument ${pfad}`);
    const daten = structuredClone(store.get(pfad));
    for (let i = 0; i < felder.length; i += 2) {
      const teile = typeof felder[i] === 'string' ? [felder[i]] : felder[i].teile;
      const ziel = teile.slice(0, -1).reduce((objekt, teil) => (objekt[teil] ??= {}), daten);
      const feld = teile.at(-1);
      const wert = felder[i + 1];
      if (wert === ENTFERNE) delete ziel[feld];
      else ziel[feld] = wert?.ohne ? (ziel[feld] || []).filter((x) => !wert.ohne.includes(x)) : wert;
    }
    store.set(pfad, daten);
  };
  const doc = (pfad) => ({
    path: pfad,
    id: pfad.split('/').pop(),
    get: async () => ({id: pfad.split('/').pop(), exists: store.has(pfad), data: () => store.get(pfad)}),
    delete: async () => store.delete(pfad),
    update: async (...felder) => aendere(pfad, felder),
    listCollections: async () => [...new Set([...store.keys()]
        .filter((p) => p.startsWith(`${pfad}/`)).map((p) => p.slice(pfad.length + 1).split('/')[0]))]
        .map((name) => ({id: name, path: `${pfad}/${name}`})),
  });
  const passt = (pfad, [feld, op, wert]) => {
    const ist = feld === DOC_ID ? pfad.split('/').pop() :
      (feld.teile || [feld]).reduce((objekt, teil) => objekt?.[teil], store.get(pfad));
    if (op === '==') return ist === wert;
    if (op === 'array-contains') return Array.isArray(ist) && ist.includes(wert);
    if (op === '>=') return ist >= wert;
    if (op === '<') return ist < wert;
    throw new Error(`Operator ${op}`);
  };
  const abfrage = (sammlung, filter = [], felder = null, pfadeIn = direktIn) => ({
    path: sammlung,
    where: (...bedingung) => abfrage(sammlung, [...filter, bedingung], felder, pfadeIn),
    limit: () => abfrage(sammlung, filter, felder, pfadeIn),
    select: (...auswahl) => abfrage(sammlung, filter, auswahl, pfadeIn),
    get: async () => {
      const docs = pfadeIn(sammlung).filter((pfad) => filter.every((f) => passt(pfad, f))).map((pfad) => {
        const daten = store.get(pfad);
        return {
          id: pfad.split('/').pop(),
          ref: doc(pfad),
          data: () => (felder ? Object.fromEntries(felder.filter((f) => f in daten).map((f) => [f, daten[f]])) : daten),
        };
      });
      return {docs, empty: docs.length === 0, size: docs.length};
    },
  });
  return {
    store,
    batches,
    doc,
    collection: (sammlung) => abfrage(sammlung),
    collectionGroup: (name) => abfrage(name, [], null, inJeder),
    recursiveDelete: async ({path: pfad}) => {
      [...store.keys()].filter((p) => p === pfad || p.startsWith(`${pfad}/`)).forEach((p) => store.delete(p));
    },
    batch() {
      const ops = [];
      batches.push(ops);
      return {
        delete: (ref) => ops.push(() => store.delete(ref.path)),
        update: (ref, ...felder) => ops.push(() => aendere(ref.path, felder)),
        commit: async () => ops.forEach((schreibe) => schreibe()),
      };
    },
  };
};

/** Führt das Aufräumen für `uid` aus. Liefert, was von `seed` übrig ist, und welche Logins gelöscht wurden. */
const raeume = async (seed, {uid = 'anna', deleteUser, vorher} = {}) => {
  const db = makeDb(seed);
  const logins = [];
  const auth = {deleteUser: deleteUser || (async (id) => logins.push(id))};
  vorher?.(db);
  const ergebnis = await raeumeKontoAuf(fakeFirestore, {db, auth}, uid).then((erledigt) => ({erledigt}), (fehler) => ({fehler}));
  return {...ergebnis, db, logins, uebrig: Object.fromEntries(db.store)};
};

test('löscht alles Private und den Login, lässt stehen, was andere mitbenutzen, und rührt fremde Daten nicht an', async () => {
  const privat = {
    'publicProfiles/anna': {vorname: 'Anna'},
    'profilfotos/anna': {bild: 'data:'},
    'vorrat/anna': {zutaten: ['salz']},
    'cookingSessions/anna': {recipes: []},
    'cookDates/a': {userId: 'anna', recipeId: 'oeffentlich'},
    'importFotos/j1_0': {userId: 'anna', bild: 'data:'},
    'recipeSwipeFlags/anna_l_r': {userID: 'anna', listID: 'geteilt'},
    'cookingTimerAlarms/anna_1': {uid: 'anna', token: 'x'},
    'guests/anna/profiles/oma': {vorname: 'Oma', allergien: ['Nuss']},
    'users/anna/events/fest': {selectedGuestIds: ['oma']},
    'users/anna/favorites/r1': {},
    'users/anna/menuFavorites/m1': {},
    'users/anna/einkaufslisten/menue_1': {haken: []},
    'users/anna/erfahrungswerte/bier': {},
    'users/anna/guestProfiles/alt': {},
    'users/anna/security/shortcutToken': {hash: 'x'},
    'users/anna/kommtSpaeter/x': {},
    'follows/anna_ben': {followerId: 'anna', followeeId: 'ben'},
    'users/ben/followInbox/anna': {},
    'wichtelRunden/w1': {ownerId: 'anna'},
    'wichtelRunden/w1/teilnehmer/t1': {name: 'Cleo'},
    'wichtelRunden/w1/eintraege/e1': {text: 'Buch'},
    'wichtelNeuigkeiten/w1_t1': {rundeId: 'w1'},
    'wichtelErinnerungen/w1_t1': {rundeId: 'w1'},
    'menus/privat': {authorId: 'anna', privat: true},
    'menus/altOhneFeld': {authorId: 'anna'},
    'recipes/entwurf': {authorId: 'anna', isPrivate: true},
  };
  const bleibt = {
    'users/ben': {role: 'edit'},
    'users/anna/customDrinks/schorle': {name: 'Schorle'},
    'menus/oeffentlich': {authorId: 'anna', privat: false},
    'recipes/oeffentlich': {authorId: 'anna'},
    'recipes/oeffentlich/ratings/anna': {rating: 5},
    'publicProfiles/ben': {vorname: 'Ben'},
    'profilfotos/ben': {bild: 'data:'},
    'vorrat/ben': {zutaten: ['zucker']},
    'cookingSessions/ben': {recipes: []},
    'cookDates/b': {userId: 'ben', recipeId: 'oeffentlich'},
    'importFotos/j2_0': {userId: 'ben'},
    'recipeSwipeFlags/ben_l_r': {userID: 'ben', listID: 'geteilt'},
    'cookingTimerAlarms/ben_1': {uid: 'ben'},
    'guests/ben/profiles/opa': {vorname: 'Opa'},
    'users/ben/events/fest': {},
    'users/annabelle/favorites/r1': {},
    'wichtelRunden/w2': {ownerId: 'ben'},
    'wichtelNeuigkeiten/w2_t1': {rundeId: 'w2'},
    'menus/vonBen': {authorId: 'ben', privat: true},
    'recipes/vonBen': {authorId: 'ben', isPrivate: true},
  };
  const {erledigt, uebrig, logins} = await raeume({...privat, ...bleibt});
  assert.equal(erledigt, true);
  assert.deepEqual(uebrig, bleibt);
  assert.deepEqual(logins, ['anna']);
});

test('Listen: allein geführte verschwinden samt Einladungen, geteilte gehen an ein Mitglied, das sie verwalten darf', async () => {
  const {uebrig, erledigt} = await raeume({
    'users/ben': {role: 'read'},
    'users/cleo': {role: 'edit'},
    'groups/allein': {type: 'private', ownerId: 'anna', memberIds: ['anna'], recipeIds: ['r1']},
    'groups/fuerDichEntdeckt_anna': {type: 'private', ownerId: 'anna', memberIds: ['anna'], systemKey: 'fuerDichEntdeckt'},
    // „weg“ gehört zu einem früher gelöschten Konto und zählt nicht als Mitglied
    'groups/nurGeloeschte': {type: 'private', ownerId: 'anna', memberIds: ['weg', 'anna']},
    'groups/geteilt': {type: 'private', ownerId: 'anna', memberIds: ['anna', 'weg', 'ben', 'cleo'], memberRoles: {anna: 'x', ben: 'y'}},
    'groups/nurLeser': {type: 'private', ownerId: 'anna', memberIds: ['anna', 'ben']},
    'groups/vonBen': {type: 'private', ownerId: 'ben', memberIds: ['ben', 'anna']},
    'groups/fremd': {type: 'private', ownerId: 'ben', memberIds: ['ben']},
    'groups/oeffentlich': {type: 'public', ownerId: 'anna', memberIds: []},
    'groupInvitations/1': {groupId: 'allein', email: 'dora@example.com'},
    'groupInvitations/2': {groupId: 'geteilt', email: 'emil@example.com'},
  });
  assert.equal(erledigt, true);
  const listen = Object.fromEntries(Object.entries(uebrig).filter(([pfad]) => pfad.startsWith('group')));
  assert.deepEqual(listen, {
    'groups/geteilt': {type: 'private', ownerId: 'cleo', memberIds: ['weg', 'ben', 'cleo'], memberRoles: {ben: 'y'}, updatedAt: ZEIT},
    'groups/nurLeser': {type: 'private', ownerId: 'ben', memberIds: ['ben'], memberRoles: {}, updatedAt: ZEIT},
    'groups/vonBen': {type: 'private', ownerId: 'ben', memberIds: ['ben'], memberRoles: {}, updatedAt: ZEIT},
    'groups/fremd': {type: 'private', ownerId: 'ben', memberIds: ['ben']},
    'groups/oeffentlich': {type: 'public', ownerId: 'anna', memberIds: [], memberRoles: {}, updatedAt: ZEIT},
    'groupInvitations/2': {groupId: 'geteilt', email: 'emil@example.com'},
  });
});

test('Bewertungen und Aufrufe bleiben und zählen weiter, der Name verschwindet daraus', async () => {
  const name = {userVorname: 'Anna', userNachname: 'Alt'};
  const ben = {userId: 'ben', userVorname: 'Ben', userNachname: 'Bauer', count: 2};
  const {erledigt, uebrig} = await raeume({
    'recipes/r1/ratings/anna': {userId: 'anna', raterName: 'Anna', rating: 4, comment: 'Mehr Salz'},
    'recipes/r1/ratings/ben': {userId: 'ben', raterName: 'Ben', rating: 5},
    'recipes/r2/ratings/guest_1': {userId: null, raterName: 'Anna', rating: 3},
    'appCalls/1': {userId: 'anna', isGuest: false, ...name},
    'appCalls/2': {userId: 'ben', isGuest: false, userVorname: 'Ben', userNachname: 'Bauer'},
    'recipeCalls/1': {userId: 'anna', recipeId: 'r1', recipeTitle: 'Suppe', ...name},
    'appCallDays/2026-12-01': {day: '2026-12-01', count: 5, users: {anna: {userId: 'anna', count: 3, ...name}, ben}},
    'recipeCallDays/2026-12-01': {count: 1, users: {anna: {userId: 'anna', count: 1, recipeCounts: {r1: 1}, ...name}}},
    'recipeCallDays/2026-12-02': {count: 2, users: {ben}},
    'appCallAggregates/2026-10_anna': {period: '2026-10', userId: 'anna', count: 9, ...name},
    'recipeCallAggregates/2025_anna': {period: '2025', userId: 'anna', count: 7, recipeCounts: {r1: 7}, ...name},
  });
  assert.equal(erledigt, true);
  assert.deepEqual(uebrig, {
    'recipes/r1/ratings/anna': {userId: 'anna', rating: 4, comment: 'Mehr Salz'},
    'recipes/r1/ratings/ben': {userId: 'ben', raterName: 'Ben', rating: 5},
    'recipes/r2/ratings/guest_1': {userId: null, raterName: 'Anna', rating: 3},
    'appCalls/1': {userId: 'anna', isGuest: false},
    'appCalls/2': {userId: 'ben', isGuest: false, userVorname: 'Ben', userNachname: 'Bauer'},
    'recipeCalls/1': {userId: 'anna', recipeId: 'r1', recipeTitle: 'Suppe'},
    'appCallDays/2026-12-01': {day: '2026-12-01', count: 5, users: {anna: {userId: 'anna', count: 3}, ben}},
    'recipeCallDays/2026-12-01': {count: 1, users: {anna: {userId: 'anna', count: 1, recipeCounts: {r1: 1}}}},
    'recipeCallDays/2026-12-02': {count: 2, users: {ben}},
    'appCallAggregates/2026-10_anna': {period: '2026-10', userId: 'anna', count: 9},
    'recipeCallAggregates/2025_anna': {period: '2025', userId: 'anna', count: 7, recipeCounts: {r1: 7}},
  });
});

test('die Suche über alle Bewertungen hat ihren Index: Der Emulator verlangt keinen, die Produktion schon', () => {
  const {fieldOverrides} = JSON.parse(fs.readFileSync(path.join(__dirname, '../firestore.indexes.json'), 'utf8'));
  const {indexes} = fieldOverrides.find((o) => o.collectionGroup === 'ratings' && o.fieldPath === 'userId');
  assert.ok(indexes.some((index) => index.queryScope === 'COLLECTION_GROUP' && index.order === 'ASCENDING'));
});

const recipeSeed = () => ({
  'users/ben': {role: 'edit'},
  'groups/g-public': {type: 'public', ownerId: null},
  'groups/g-private': {type: 'private', ownerId: 'ben', memberIds: ['anna', 'ben']},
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

test('Rezepte: Entwürfe und solche nur in privaten Listen verschwinden samt Bewertungen und fremden cookDates darauf', async () => {
  const {uebrig} = await raeume(recipeSeed());
  assert.deepEqual(Object.keys(uebrig).filter((pfad) => pfad.startsWith('recipes/') || pfad.startsWith('cookDates/')), [
    'recipes/published', 'recipes/inPublicList', 'recipes/plain', 'recipes/foreign', 'cookDates/c2',
  ]);
});

test('große Mengen in Batches bis 400', async () => {
  const seed = {};
  for (let i = 0; i < 950; i++) seed[`cookDates/${i}`] = {userId: 'anna'};
  const {db, uebrig} = await raeume(seed);
  assert.ok(db.batches.every((ops) => ops.length <= 400));
  assert.deepEqual(uebrig, {});
});

test('ungültige uid oder wieder vorhandenes Konto: nichts passiert', async () => {
  const seed = {'users/anna': {role: 'read'}, 'vorrat/anna': {}, 'cookDates/1': {userId: 'anna'}};
  for (const uid of ['anna', '', 'a/b', null]) {
    const {erledigt, uebrig, logins} = await raeume(seed, {uid});
    assert.equal(erledigt, false, String(uid));
    assert.deepEqual(uebrig, seed);
    assert.deepEqual(logins, []);
  }
});

test('fehlt der Login schon, ist das kein Fehler', async () => {
  const fehlt = Object.assign(new Error('weg'), {code: 'auth/user-not-found'});
  const {erledigt} = await raeume({}, {deleteUser: async () => { throw fehlt; }});
  assert.equal(erledigt, true);
});

test('ein gescheiterter Schritt hält die übrigen nicht auf und wird am Ende gemeldet', async () => {
  const {fehler, uebrig} = await raeume(recipeSeed(), {
    deleteUser: async () => { throw new Error('keine Berechtigung'); },
    // unlesbare Liste: im Zweifel kein Rezept löschen
    vorher: (db) => {
      const doc = db.doc;
      db.doc = (pfad) => (pfad.startsWith('groups/') ? {get: async () => { throw new Error('unavailable'); }} : doc(pfad));
      db.store.set('vorrat/anna', {});
    },
  });
  assert.match(fehler.message, /Login: keine Berechtigung; recipes: unavailable/);
  assert.equal('recipes/draft' in uebrig, true);
  assert.equal('vorrat/anna' in uebrig, false);
});

/**
 * Jede Sammlung mit einer Regel ist hier eingeordnet. Wer eine neue anlegt, entscheidet: Gehört sie zu einem Konto, räumt
 * accountCleanup.js sie auf, sonst steht sie in dieser Liste. Was von selbst abläuft (LOESCHFRISTEN), braucht keinen Eintrag.
 */
const EIGENE_SCHRITTE = [
  'users', 'guests', 'recipes', 'menus', 'groups', 'groupInvitations', 'follows', 'followCooldowns', 'followLimits',
  'wichtelRunden', 'wichtelNeuigkeiten', 'wichtelErinnerungen',
];
const GEMEINSAM = [
  'seasonMatrix', 'discoverTopics', 'drinkWeights', 'drinkWeightsChildren', 'nutritionReferences', 'appConfig', 'commonTerms', 'faqs',
  'tutorials', 'rolePermissions', 'appSettings', 'settings', 'buttonIcons', 'customLists', 'categoryImages', 'rezeptUebersetzungen',
  'ablaufprofile', 'kalibrierungsSnapshots', 'nutzungTage', 'importTage', 'jobRequests', 'cuisineProposals', 'shoppingLists',
];
// Aufruf-Protokolle für Admins: Die Einträge bleiben, der Name geht (Tech-Check S50)
const PROTOKOLLE = CALL_LOGS.flatMap(({source, days, target}) => [source, days, target]);

test('jede Sammlung aus firestore.rules ist eingeordnet', () => {
  const regeln = fs.readFileSync(path.join(__dirname, '../firestore.rules'), 'utf8');
  const sammlungen = [...new Set([...regeln.matchAll(/^ {4}match \/(\w+)\//gm)].map(([, name]) => name))];
  const eingeordnet = [...JE_KONTO, ...Object.keys(MIT_FELD), ...EIGENE_SCHRITTE, ...GEMEINSAM, ...PROTOKOLLE];
  const laeuftAb = LOESCHFRISTEN.map(({sammlung}) => sammlung);
  assert.deepEqual(sammlungen.filter((name) => ![...eingeordnet, ...laeuftAb].includes(name)), []);
  assert.deepEqual(eingeordnet.filter((name) => !sammlungen.includes(name)), []);
});
