// Umbenannte und gelöschte Küchentypen und Speisekategorien nachziehen (Tech-Check P61)

const test = require('node:test');
const assert = require('node:assert/strict');
const {ListenFehler, uebernimmListenAenderungen} = require('./listenAenderungen');

const FieldValue = {serverTimestamp: () => 'ZEIT'};

/** Kleine Firestore-Attrappe mit Transaktion. Lesen nach dem ersten Schreiben ist wie bei Firestore ein Fehler. */
function fakeDb(docs) {
  const wert = (daten, feld) => feld.split('.').reduce((teil, name) => teil?.[name], daten);
  const ref = (pfad) => ({pfad, id: pfad.split('/').pop(), get: async () => snap(pfad)});
  const snap = (pfad) => ({
    id: pfad.split('/').pop(), ref: ref(pfad), exists: pfad in docs, data: () => docs[pfad], get: (feld) => wert(docs[pfad], feld),
  });
  const alleIn = (sammlung) => Object.keys(docs).filter((pfad) => pfad.startsWith(`${sammlung}/`)).map(snap);
  const db = {
    versuche: 0,
    doc: ref,
    collection: (sammlung) => ({
      doc: (id) => ref(`${sammlung}/${id}`),
      select: () => ({limit: () => ({docs: () => alleIn(sammlung)})}),
      where: (feld, op, namen) => {
        assert.equal(op, 'array-contains-any');
        assert.ok(namen.length <= 30);
        return {select: () => ({
          docs: () => alleIn(sammlung).filter((doc) => Array.isArray(doc.get(feld)) && doc.get(feld).some((n) => namen.includes(n))),
        })};
      },
    }),
    runTransaction: async (fn) => {
      db.versuche += 1;
      const schreiben = [];
      const lies = (was) => {
        assert.equal(schreiben.length, 0, 'gelesen nach dem ersten Schreiben');
        return was;
      };
      const ergebnis = await fn({
        get: async (abfrage) => lies({docs: abfrage.docs()}),
        getAll: async (...refs) => lies(refs.map(({pfad}) => snap(pfad))),
        set: ({pfad}, daten) => schreiben.push(() => (docs[pfad] = daten)),
        delete: ({pfad}) => schreiben.push(() => delete docs[pfad]),
        update: ({pfad}, felder) => schreiben.push(() => {
          for (const [feld, neu] of Object.entries(felder)) {
            const teile = feld.split('.');
            const letzter = teile.pop();
            teile.reduce((teil, name) => teil[name], docs[pfad])[letzter] = neu;
          }
        }),
      });
      schreiben.forEach((tue) => tue());
      return ergebnis;
    },
  };
  return db;
}

const bestand = () => ({
  'users/mod': {role: 'moderator'},
  'users/adm': {role: 'admin'},
  'users/ed': {role: 'edit'},
  'users/les': {role: 'read'},
  'recipes/r1': {authorId: 'ed', title: 'Curry', kulinarik: ['Thai', 'Vegan'], speisekategorie: ['Suppen']},
  'recipes/r2': {authorId: 'adm', title: 'Pizza', kulinarik: ['Italienisch'], speisekategorie: ['Hauptspeisen', 'Suppen']},
  'recipes/r3': {authorId: 'adm', title: 'Brot'},
  'buttonIcons/cuisineType__Thai': {value: 'hell', updatedAt: 1},
  'buttonIcons/cuisineType__ThaiDark': {value: 'dunkel', updatedAt: 1},
  'buttonIcons/cuisineType__Vegan': {value: 'blatt', updatedAt: 1},
  'categoryImages/b1': {image: 'data:…', categories: ['Suppen', 'Eintöpfe'], order: 0},
  'tutorials/t1': {title: 'Fond kochen', speisekategorie: ['Suppen']},
  'discoverTopics/d1': {recipeRule: {cuisines: {include: ['Thai'], exclude: ['Vegan']}, mealCategories: {include: ['Suppen'], exclude: []}}},
  'discoverTopics/d2': {beschreibung: 'ohne Regel'},
});

const rufe = (docs, liste, aenderungen, uid = 'mod') => {
  const db = fakeDb(docs);
  return uebernimmListenAenderungen({db, FieldValue, uid, data: {liste, aenderungen}});
};
const mitCode = (code) => (err) => err instanceof ListenFehler && err.code === code;

test('ein Moderator benennt einen Küchentyp um: Rezepte, Symbol und Thema tragen den neuen Namen', async () => {
  const docs = bestand();
  const geaendert = await rufe(docs, 'cuisineTypes', [{von: 'Thai', nach: 'Thailändische Küche'}]);

  assert.deepEqual(geaendert, {rezepte: 1, themen: 1, symbole: 2, kochschule: 0, bilder: 0});
  assert.deepEqual(docs['recipes/r1'], {
    authorId: 'ed', title: 'Curry', kulinarik: ['Thailändische Küche', 'Vegan'], speisekategorie: ['Suppen'], updatedAt: 'ZEIT',
  });
  assert.deepEqual(docs['recipes/r2'], bestand()['recipes/r2']);
  assert.deepEqual(docs['buttonIcons/cuisineType__Thailändische Küche'], {value: 'hell', updatedAt: 'ZEIT'});
  assert.deepEqual(docs['buttonIcons/cuisineType__Thailändische KücheDark'], {value: 'dunkel', updatedAt: 'ZEIT'});
  assert.equal(docs['buttonIcons/cuisineType__Thai'], undefined);
  assert.equal(docs['buttonIcons/cuisineType__ThaiDark'], undefined);
  assert.deepEqual(docs['discoverTopics/d1'].recipeRule.cuisines, {include: ['Thailändische Küche'], exclude: ['Vegan']});
});

test('gelöschter Küchentyp: weg aus Rezepten und Symbolen, die Regel eines Themas bleibt', async () => {
  const docs = bestand();
  const geaendert = await rufe(docs, 'cuisineTypes', [{von: 'Thai', nach: null}]);

  assert.deepEqual(geaendert, {rezepte: 1, themen: 0, symbole: 2, kochschule: 0, bilder: 0});
  assert.deepEqual(docs['recipes/r1'].kulinarik, ['Vegan']);
  assert.equal(docs['buttonIcons/cuisineType__Thai'], undefined);
  // Ohne den Namen passte die Regel auf alle Rezepte
  assert.deepEqual(docs['discoverTopics/d1'], bestand()['discoverTopics/d1']);
});

test('Speisekategorie: Rezepte, Kategoriebild, Kochschule und Themen', async () => {
  const docs = bestand();
  const geaendert = await rufe(docs, 'mealCategories', [{von: 'Suppen', nach: 'Suppen & Eintöpfe'}, {von: 'Eintöpfe', nach: null}]);

  assert.deepEqual(geaendert, {rezepte: 2, themen: 1, symbole: 0, kochschule: 1, bilder: 1});
  assert.deepEqual(docs['recipes/r2'].speisekategorie, ['Hauptspeisen', 'Suppen & Eintöpfe']);
  assert.deepEqual(docs['categoryImages/b1'], {image: 'data:…', categories: ['Suppen & Eintöpfe'], order: 0});
  assert.deepEqual(docs['tutorials/t1'].speisekategorie, ['Suppen & Eintöpfe']);
  assert.deepEqual(docs['discoverTopics/d1'].recipeRule.mealCategories.include, ['Suppen & Eintöpfe']);
});

test('mehrere Umbenennungen gelten auf einmal, auch wenn ein Name den Platz eines anderen einnimmt', async () => {
  const docs = bestand();
  await rufe(docs, 'cuisineTypes', [{von: 'Thai', nach: 'Vegan'}, {von: 'Vegan', nach: 'Rein pflanzlich'}]);
  assert.deepEqual(docs['recipes/r1'].kulinarik, ['Vegan', 'Rein pflanzlich']);
  assert.equal(docs['buttonIcons/cuisineType__Vegan'].value, 'hell');
  assert.equal(docs['buttonIcons/cuisineType__Rein pflanzlich'].value, 'blatt');
  assert.deepEqual(docs['discoverTopics/d1'].recipeRule.cuisines, {include: ['Vegan'], exclude: ['Rein pflanzlich']});
});

test('trägt ein Rezept den neuen Namen schon, steht er danach nur einmal da', async () => {
  const docs = bestand();
  await rufe(docs, 'mealCategories', [{von: 'Suppen', nach: 'Hauptspeisen'}]);
  assert.deepEqual(docs['recipes/r2'].speisekategorie, ['Hauptspeisen']);
});

test('ein zweiter Aufruf nach einem verlorenen Ergebnis ändert nichts mehr', async () => {
  const docs = bestand();
  await rufe(docs, 'cuisineTypes', [{von: 'Thai', nach: 'Thailändisch'}]);
  const danach = structuredClone(docs);
  const geaendert = await rufe(docs, 'cuisineTypes', [{von: 'Thai', nach: 'Thailändisch'}]);
  assert.deepEqual(geaendert, {rezepte: 0, themen: 0, symbole: 0, kochschule: 0, bilder: 0});
  assert.deepEqual(docs, danach);
});

test('viele Änderungen auf einmal teilen sich auf Abfragen zu je 30 Namen auf', async () => {
  const docs = bestand();
  const andere = Array.from({length: 40}, (_, i) => ({von: `Typ ${i}`, nach: null}));
  assert.equal((await rufe(docs, 'cuisineTypes', [...andere, {von: 'Thai', nach: null}, {von: 'Vegan', nach: null}])).rezepte, 1);
  assert.deepEqual(docs['recipes/r1'].kulinarik, []);
});

test('ein „/“ im Namen steht im Schlüssel des Symbols als „_“', async () => {
  const docs = bestand();
  await rufe(docs, 'cuisineTypes', [{von: 'Vegan', nach: 'Vegan/Rohkost'}]);
  assert.equal(docs['buttonIcons/cuisineType__Vegan_Rohkost'].value, 'blatt');
  await rufe(docs, 'cuisineTypes', [{von: 'Vegan/Rohkost', nach: null}]);
  assert.equal(docs['buttonIcons/cuisineType__Vegan_Rohkost'], undefined);
});

test('nur Moderatoren und Admins, mit dem Recht auf den Küchenbetrieb auch „Bearbeiten“', async () => {
  const aenderung = [{von: 'Thai', nach: null}];
  for (const uid of ['ed', 'les', 'unbekannt']) {
    const docs = bestand();
    await assert.rejects(rufe(docs, 'cuisineTypes', aenderung, uid), mitCode('permission-denied'), uid);
    assert.deepEqual(docs, bestand());
  }
  await rufe(bestand(), 'cuisineTypes', aenderung, 'adm');
  for (const recht of ['appCalls', 'kuecheFab']) {
    await rufe({...bestand(), 'rolePermissions/edit': {[recht]: true}}, 'cuisineTypes', aenderung, 'ed');
  }
  await assert.rejects(
      rufe({...bestand(), 'rolePermissions/read': {appCalls: true}}, 'cuisineTypes', aenderung, 'les'), mitCode('permission-denied'));
});

test('lehnt ungültige Anfragen ab', async () => {
  const lang = 'x'.repeat(101);
  for (const [liste, aenderungen] of [
    ['units', [{von: 'g', nach: 'kg'}]],
    ['toString', [{von: 'A', nach: 'B'}]],
    [undefined, [{von: 'A', nach: 'B'}]],
    ['cuisineTypes', []],
    ['cuisineTypes', undefined],
    ['cuisineTypes', Array.from({length: 101}, (_, i) => ({von: `Typ ${i}`, nach: null}))],
    ['cuisineTypes', [{von: ' ', nach: 'B'}]],
    ['cuisineTypes', [{von: 'A', nach: ''}]],
    ['cuisineTypes', [{von: 'A', nach: {}}]],
    ['cuisineTypes', [{von: lang, nach: 'B'}]],
    ['cuisineTypes', [{von: 'A', nach: lang}]],
    ['cuisineTypes', [null]],
    ['cuisineTypes', [{von: 'A', nach: 'B'}, {von: 'A', nach: null}]],
  ]) {
    await assert.rejects(rufe(bestand(), liste, aenderungen), mitCode('invalid-argument'), JSON.stringify([liste, aenderungen]));
  }
});
