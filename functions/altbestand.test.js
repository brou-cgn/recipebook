/**
 * Altbestand (Tech-Check P63, F9, P67): Altfelder der Einstellungen, die Kurzform „Deutsch“ und fremde Speisekategorien
 * gehen einmal weg, alles andere bleibt.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const {FieldValue} = require('firebase-admin/firestore');
const {ALTFELDER, raeumeAltbestandAuf} = require('./shared/altbestand');

function fakeDb(dokumente) {
  const geschrieben = [];
  const ref = (pfad) => ({
    path: pfad,
    update: async (felder, bedingung) => {
      assert.ok(dokumente[pfad], `${pfad} gibt es nicht`);
      geschrieben.push({pfad, bedingung});
      Object.entries(felder).forEach(([feld, wert]) => {
        if (FieldValue.delete().isEqual(wert)) delete dokumente[pfad][feld];
        else dokumente[pfad][feld] = wert;
      });
    },
  });
  const stand = (pfad) => ({
    ref: ref(pfad), exists: Boolean(dokumente[pfad]), updateTime: `Stand ${pfad}`, get: (feld) => dokumente[pfad]?.[feld],
  });
  return {
    dokumente,
    geschrieben,
    doc: ref,
    getAll: async ({path}, {fieldMask}) => {
      assert.ok(fieldMask.length > 0, 'nur die Altfelder laden, settings/images ist groß');
      return [stand(path)];
    },
    collection: (name) => ({
      where: (feld, op, wert) => ({
        limit: () => ({
          get: async () => {
            assert.equal(op, 'array-contains');
            const docs = Object.keys(dokumente)
                .filter((pfad) => pfad.startsWith(`${name}/`) && [].concat(dokumente[pfad][feld]).includes(wert)).map(stand);
            return {size: docs.length, docs};
          },
        }),
      }),
    }),
  };
}

test('Altfelder gehen, auch leere; gepflegte Einstellungen bleiben', async () => {
  const db = fakeDb({
    'settings/images': {appLogoImage: 'data:logo', faviconImage: 'data:icon', timelineMenuDefaultImage: 'data:alt', timelineRecipeDefaultImage: null},
    'settings/app': {units: ['g'], customUnits: [], recipesSeeded: true},
  });

  assert.deepEqual(await raeumeAltbestandAuf({db}), {felder: 3, rezepte: 0});

  assert.deepEqual(db.dokumente, {
    'settings/images': {appLogoImage: 'data:logo', faviconImage: 'data:icon'},
    'settings/app': {units: ['g'], recipesSeeded: true},
  });
});

test('„Deutsch“ wird zu „Deutsche Küche“, ohne Dublette und an derselben Stelle', async () => {
  const db = fakeDb({
    'recipes/a': {kulinarik: ['Deutsch', 'Vegetarisch']},
    'recipes/b': {kulinarik: ['Deutsch', 'Deutsche Küche']},
    'recipes/c': {kulinarik: ['Italienische Küche']},
  });

  assert.deepEqual(await raeumeAltbestandAuf({db}), {felder: 0, rezepte: 2});

  assert.deepEqual(db.dokumente['recipes/a'].kulinarik, ['Deutsche Küche', 'Vegetarisch']);
  assert.deepEqual(db.dokumente['recipes/b'].kulinarik, ['Deutsche Küche']);
  // Nur auf den Stand, der gelesen wurde
  assert.deepEqual(db.geschrieben.map(({bedingung}) => bedingung.lastUpdateTime), ['Stand recipes/a', 'Stand recipes/b']);
});

test('Fremde Speisekategorien gehen, die gewählte bleibt', async () => {
  const db = fakeDb({
    'settings/app': {mealCategories: ['Desserts', 'Gebäcke & Teige']},
    'recipes/a': {speisekategorie: ['Dessert', 'Gebäcke & Teige']},
    'recipes/b': {speisekategorie: ['Snack', 'Side Dish', 'Desserts']},
    'recipes/allein': {speisekategorie: ['Hauptgericht']},
    'recipes/c': {speisekategorie: ['Desserts']},
  });

  assert.deepEqual(await raeumeAltbestandAuf({db}), {felder: 0, rezepte: 3});

  assert.deepEqual(db.dokumente['recipes/a'].speisekategorie, ['Gebäcke & Teige']);
  assert.deepEqual(db.dokumente['recipes/b'].speisekategorie, ['Desserts']);
  assert.deepEqual(db.dokumente['recipes/allein'].speisekategorie, ['Hauptgericht'], 'ohne Kategorie fände es kein Filter');
  assert.deepEqual([...new Set(db.geschrieben.map(({pfad}) => pfad))].sort(), ['recipes/a', 'recipes/b']);
  assert.ok(db.geschrieben.every(({pfad, bedingung}) => bedingung.lastUpdateTime === `Stand ${pfad}`));
});

test('Eine Kategorie, die inzwischen in der Liste steht, bleibt an den Rezepten', async () => {
  const db = fakeDb({
    'settings/app': {mealCategories: ['Desserts', 'Snack']},
    'recipes/a': {speisekategorie: ['Snack', 'Desserts']},
  });
  assert.deepEqual(await raeumeAltbestandAuf({db}), {felder: 0, rezepte: 0});
  assert.deepEqual(db.dokumente['recipes/a'].speisekategorie, ['Snack', 'Desserts']);
});

test('Ist nichts mehr da, wird nichts geschrieben', async () => {
  const db = fakeDb({'settings/images': {appLogoImage: 'data:logo'}, 'recipes/c': {kulinarik: ['Deutsche Küche']}});
  assert.deepEqual(await raeumeAltbestandAuf({db}), {felder: 0, rezepte: 0});
  assert.deepEqual(db.geschrieben, []);
});

test('Kein Altfeld steht noch in den Einstellungen der App', () => {
  const vorgaben = require('node:fs').readFileSync(require('node:path').join(__dirname, '../src/utils/settingsDefaults.js'), 'utf8');
  Object.values(ALTFELDER).flat().forEach((feld) => {
    assert.ok(!new RegExp(`\\b${feld}\\b`).test(vorgaben), `${feld} steht in settingsDefaults.js`);
  });
});
