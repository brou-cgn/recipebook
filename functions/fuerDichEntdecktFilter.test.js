/**
 * Rezepte-Regel der Themen von „Für dich entdeckt“: Filter Kochdauer, Anzahl
 * Zutaten, Titel enthält und eigenes Foto (docs/vorhaben/entdeckt-filter.md).
 * Je Filter: Treffer, kein Treffer, fehlender Wert, Kombination mit einem alten
 * Filter; dazu: alte Regeln behalten ihre Treffer.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeRecipeRule, hasRecipeRule, matchesRecipeRule, computeRuleMatches, ruleKey,
  hasOwnPhoto, usesCategoryImages,
} = require('./fuerDichEntdecktRotation');

const DAY = 24 * 60 * 60 * 1000;
// Noon UTC keeps the Berlin date identical to the UTC date.
const on = (iso) => Date.parse(`${iso}T12:00:00Z`);
const NOW = on('2026-10-11');
const ts = (iso) => ({toMillis: () => on(iso)});
const OWN = 'https://firebasestorage.googleapis.com/v0/b/x/o/recipes%2Fa.jpg';
const KATEGORIE_HTTP = 'https://firebasestorage.googleapis.com/v0/b/x/o/categoryImages%2Fsalat.jpg';

const matches = (recipe, rule, context) => matchesRecipeRule(recipe, rule, null, NOW, context);

test('normalize: defaults, whole numbers >= 0, title parts like the other filters', () => {
  const r = normalizeRecipeRule({});
  assert.deepEqual(r.cookingTime, {min: null, max: null});
  assert.deepEqual(r.ingredientCount, {min: null, max: null});
  assert.deepEqual(r.titleContains, {include: [], exclude: []});
  assert.equal(r.ownPhoto, false);
  const n = normalizeRecipeRule({
    cookingTime: {min: '10.7', max: 'x'}, ingredientCount: {min: -3, max: ''},
    titleContains: {include: [' Zitron ', 'zitron', ''], exclude: 'Kuchen'}, ownPhoto: 'ja',
  });
  assert.deepEqual(n.cookingTime, {min: 10, max: null});
  assert.deepEqual(n.ingredientCount, {min: 0, max: null});
  assert.deepEqual(n.titleContains, {include: ['zitron'], exclude: ['kuchen']});
  assert.equal(n.ownPhoto, false, 'only true switches the filter on');
  assert.equal(normalizeRecipeRule({ownPhoto: true}).ownPhoto, true);
});

test('hasRecipeRule: each new filter alone is a rule', () => {
  assert.equal(hasRecipeRule({cookingTime: {max: 20}}), true);
  assert.equal(hasRecipeRule({cookingTime: {min: 0}}), true);
  assert.equal(hasRecipeRule({ingredientCount: {min: 3}}), true);
  assert.equal(hasRecipeRule({titleContains: {exclude: ['kuchen']}}), true);
  assert.equal(hasRecipeRule({ownPhoto: true}), true);
  assert.equal(hasRecipeRule({cookingTime: {}, ingredientCount: {min: ''}, titleContains: {include: [' ']}, ownPhoto: false}), false);
});

test('Kochdauer: bounds inclusive; 0, negative or no number counts as missing', () => {
  const rule = {cookingTime: {max: 20}};
  assert.equal(matches({kochdauer: 20}, rule), true);
  assert.equal(matches({kochdauer: 15}, rule), true);
  assert.equal(matches({kochdauer: 21}, rule), false);
  assert.equal(matches({kochdauer: '15'}, rule), true, 'numeric text counts');
  for (const missing of [0, -5, null, undefined, '', 'schnell', NaN]) {
    assert.equal(matches({kochdauer: missing}, rule), false, `kochdauer ${String(missing)}`);
    assert.equal(matches({kochdauer: missing}, {cookingTime: {min: 0}}), false, `min 0, kochdauer ${String(missing)}`);
  }
  assert.equal(matches({kochdauer: 30}, {cookingTime: {min: 20, max: 40}}), true);
  assert.equal(matches({kochdauer: 30}, {cookingTime: {min: 30, max: 30}}), true);
  assert.equal(matches({kochdauer: 45}, {cookingTime: {min: 20, max: 40}}), false);
});

test('Kochdauer combined with meal categories (Abnahme: höchstens 20, Hauptspeisen/Suppen/Salate, ohne Pizzen)', () => {
  const rule = {
    cookingTime: {max: 20},
    mealCategories: {include: ['Hauptspeisen', 'Suppen & Eintöpfe', 'Salate'], exclude: ['Pizzen']},
  };
  assert.equal(matches({kochdauer: 15, speisekategorie: ['Hauptspeisen']}, rule), true);
  assert.equal(matches({kochdauer: 15, speisekategorie: ['Hauptspeisen', 'Pizzen']}, rule), false);
  assert.equal(matches({kochdauer: 15, speisekategorie: ['Desserts']}, rule), false);
  assert.equal(matches({kochdauer: 25, speisekategorie: ['Salate']}, rule), false);
});

test('Anzahl Zutaten: counted without headings; none counts as missing', () => {
  const rule = {ingredientCount: {max: 5}};
  const five = [
    {type: 'heading', text: 'Teig'}, {type: 'ingredient', text: 'Mehl'}, {type: 'ingredient', text: 'Ei'},
    '### Füllung', 'Quark', 'Zucker', {text: 'Zitrone'},
  ];
  assert.equal(matches({ingredients: five}, rule), true);
  assert.equal(matches({ingredients: [...five, 'Salz']}, rule), false);
  assert.equal(matches({ingredients: ['Mehl']}, {ingredientCount: {min: 2}}), false);
  assert.equal(matches({ingredients: ['Mehl', 'Ei']}, {ingredientCount: {min: 2, max: 2}}), true);
  for (const missing of [[], [{type: 'heading', text: 'Teig'}, '### Füllung'], undefined, 'Mehl']) {
    assert.equal(matches({ingredients: missing}, rule), false, JSON.stringify(missing));
    assert.equal(matches({ingredients: missing}, {ingredientCount: {min: 0}}), false, `min 0: ${JSON.stringify(missing)}`);
  }
});

test('Anzahl Zutaten combined with meal categories excluded (Abnahme: höchstens 5, ohne Drinks …)', () => {
  const rule = {ingredientCount: {max: 5}, mealCategories: {exclude: ['Drinks', 'Dips & Saucen']}};
  assert.equal(matches({ingredients: ['Gin', 'Tonic'], speisekategorie: ['Drinks']}, rule), false);
  assert.equal(matches({ingredients: ['Brot', 'Butter'], speisekategorie: ['Frühstück']}, rule), true);
  assert.equal(matches({ingredients: ['Brot', 'Butter']}, rule), true, 'no category passes an exclude, as before');
});

test('Titel enthält: parts of the title, case and Unicode form ignored, OR within include', () => {
  const rule = {titleContains: {include: ['zitron', 'limon', 'lemon']}};
  assert.equal(matches({title: 'Zitronenhuhn'}, rule), true);
  assert.equal(matches({title: 'Hähnchen mit LIMONEN'}, rule), true);
  assert.equal(matches({title: 'Lemon Curd'}, rule), true);
  assert.equal(matches({title: 'Orangenkuchen'}, rule), false);
  // "ü" as u + combining diaeresis (decomposed, e.g. typed on iOS)
  assert.equal(matches({title: 'Kürbissuppe'}, {titleContains: {include: ['Kürbis']}}), true);
});

test('Titel enthält: exclude; a recipe without title fails include and exclude', () => {
  const rule = {titleContains: {exclude: ['kuchen']}};
  assert.equal(matches({title: 'Zitronenkuchen'}, rule), false);
  assert.equal(matches({title: 'Zitronenhuhn'}, rule), true);
  for (const missing of ['', '   ', null, undefined]) {
    assert.equal(matches({title: missing}, rule), false, `exclude, title ${String(missing)}`);
    assert.equal(matches({title: missing}, {titleContains: {include: ['zitron']}}), false);
  }
  const both = {titleContains: {include: ['zitron'], exclude: ['kuchen']}};
  assert.equal(matches({title: 'Zitronenkuchen'}, both), false);
  assert.equal(matches({title: 'Zitronenhuhn'}, both), true);
});

test('Titel enthält: only the original title, not translations', () => {
  const recipe = {title: 'Hähnchen', titleTranslations: {en: 'Lemon chicken'}, translations: {en: {title: 'Lemon chicken'}}};
  assert.equal(matches(recipe, {titleContains: {include: ['lemon']}}), false);
});

test('Titel enthält combined with cuisine', () => {
  const rule = {titleContains: {include: ['zitron']}, cuisines: {include: ['Italienisch']}};
  assert.equal(matches({title: 'Zitronenrisotto', kulinarik: 'Italienisch'}, rule), true);
  assert.equal(matches({title: 'Zitronenhuhn', kulinarik: 'Thailändisch'}, rule), false);
});

test('Eigenes Foto: the default image is an http(s) upload, not a category image', () => {
  const categoryImages = new Set([KATEGORIE_HTTP]);
  assert.equal(hasOwnPhoto({images: [{url: OWN, isDefault: true}]}, categoryImages), true);
  assert.equal(hasOwnPhoto({image: OWN}, categoryImages), true, 'legacy image field');
  assert.equal(hasOwnPhoto({image: 'http://example.com/a.jpg'}), true);
  // default flag wins over the order; without a flag the first image counts
  assert.equal(hasOwnPhoto({images: [{url: OWN}, {url: 'data:image/png;base64,AA', isDefault: true}]}), false);
  assert.equal(hasOwnPhoto({images: [{url: 'data:image/png;base64,AA'}, {url: OWN}]}), false);
  // images array wins over the legacy field, as in getRecipeDefaultImage
  assert.equal(hasOwnPhoto({images: [{url: 'data:image/png;base64,AA'}], image: OWN}), false);
  // category image as http link (after the category image rework, Tech-Check P34)
  assert.equal(hasOwnPhoto({images: [{url: KATEGORIE_HTTP, isDefault: true}]}, categoryImages), false);
});

test('Eigenes Foto: embedded data: images and missing images never count', () => {
  for (const recipe of [
    {image: 'data:image/jpeg;base64,/9j/4AAQ'},
    {images: [{url: 'data:image/png;base64,AA', isDefault: true}]},
    {image: ''}, {images: []}, {images: [{}]}, {images: [null]}, {},
    {image: 'recipes/a.jpg'},
  ]) {
    assert.equal(matches(recipe, {ownPhoto: true}, {categoryImages: new Set()}), false, JSON.stringify(recipe));
  }
});

test('Eigenes Foto combined with meal categories (Abnahme: eigenes Foto, ohne Drinks)', () => {
  const rule = {ownPhoto: true, mealCategories: {exclude: ['Drinks']}};
  const context = {categoryImages: new Set([KATEGORIE_HTTP])};
  assert.equal(matches({image: OWN, speisekategorie: ['Hauptspeisen']}, rule, context), true);
  assert.equal(matches({image: OWN, speisekategorie: ['Drinks']}, rule, context), false);
  assert.equal(matches({image: KATEGORIE_HTTP, speisekategorie: ['Salate']}, rule, context), false);
  assert.equal(usesCategoryImages(rule), true);
  assert.equal(usesCategoryImages({mealCategories: {exclude: ['Drinks']}}), false);
});

test('new filters combine with AND, and with date conditions and scope own', () => {
  const recipe = {
    id: 'a', title: 'Zitronenhuhn', kochdauer: 15, ingredients: ['Huhn', 'Zitrone'], image: OWN,
    authorId: 'u1', createdAt: ts('2020-01-10'),
  };
  const rule = {
    cookingTime: {max: 20}, ingredientCount: {max: 5}, titleContains: {include: ['zitron']}, ownPhoto: true,
    created: {minDays: 1095},
  };
  assert.deepEqual(computeRuleMatches(rule, [recipe], new Map(), NOW), ['a']);
  assert.deepEqual(computeRuleMatches({...rule, cookingTime: {max: 10}}, [recipe], new Map(), NOW), []);
  assert.deepEqual(computeRuleMatches({...rule, created: {maxDays: 30}}, [recipe], new Map(), NOW), []);
  // scope own: the content filters still apply before the actors are looked at
  assert.deepEqual(computeRuleMatches({...rule, scopes: ['own']}, [recipe], new Map(), NOW), ['a']);
  assert.deepEqual(computeRuleMatches({...rule, scopes: ['own'], ownPhoto: true},
      [{...recipe, image: 'data:image/png;base64,AA'}], new Map(), NOW), []);
});

// Old rules (without the new filters) keep their matches: the expected IDs
// were computed with the code before this change on the same recipes.
const RECIPES = [
  {id: 'a', title: 'Zitronenhuhn', kochdauer: 15, speisekategorie: ['Hauptspeisen'], kulinarik: 'Italienisch',
    ingredients: [{type: 'heading', text: 'Huhn'}, {type: 'ingredient', text: 'Huhn', ingredientID: 'Huhn'},
      {type: 'ingredient', text: 'Zitrone', ingredientID: 'Zitrone'}],
    images: [{url: OWN, isDefault: true}], createdAt: ts('2020-01-10'), authorId: 'u1'},
  {id: 'b', title: 'Linsensuppe', kochdauer: 45, speisekategorie: ['Suppen & Eintöpfe'], kulinarik: ['Deutsch'],
    ingredients: ['Linsen', 'Karotte', 'Lauch', 'Brühe', 'Speck', 'Essig'], image: 'data:image/png;base64,AAA',
    createdAt: ts('2019-03-01'), authorId: 'u2'},
  {id: 'c', title: 'Limonade', kochdauer: 0, speisekategorie: ['Drinks'], ingredients: [],
    images: [{url: 'https://example.com/kat.jpg'}], createdAt: ts('2026-10-01'), authorId: 'u1'},
  {id: 'd', title: '', kochdauer: '30', speisekategorie: ['Salate'], kulinarik: 'Italienisch',
    ingredients: [{ingredientID: 'Tomate', text: 'Tomate'}, 'Salz'], createdAt: ts('2025-10-11'), authorId: 'u3'},
  {id: 'e', title: 'Pizza Margherita', kochdauer: 20, speisekategorie: ['Hauptspeisen', 'Pizzen'], kulinarik: 'Italienisch',
    ingredients: ['Teig', {ingredientID: 'Tomate', text: 'Tomate'}, 'Mozzarella'], images: [],
    image: 'https://x/recipes%2Fe.jpg', createdAt: ts('2023-10-11'), authorId: 'u1'},
  {id: 't', title: 'Import', isTemp: true, kochdauer: 10, createdAt: ts('2026-10-10')},
];
const OLD_RULES = [
  [{ingredientIds: {include: ['tomate']}}, ['d', 'e']],
  [{ingredientIds: {exclude: ['Tomate']}, mealCategories: {include: ['Hauptspeisen', 'Salate']}}, ['a']],
  [{mealCategories: {include: ['Hauptspeisen'], exclude: ['Pizzen']}}, ['a']],
  [{cuisines: {include: ['italienisch']}}, ['a', 'd', 'e']],
  [{created: {minDays: 1095}}, ['a', 'b', 'e']],
  [{created: {maxDays: 30}, lastCooked: {minDays: 365, maxDays: 365}, dateMode: 'any'}, ['a', 'c']],
  [{lastCooked: {maxDays: 30}}, ['b']],
  [{created: {minDays: 0}, scopes: ['own']}, ['a', 'b', 'c', 'd', 'e']],
  [{}, []],
];

test('old rules keep their matches', () => {
  const lastCooked = new Map([['a', NOW - 365 * DAY], ['b', NOW - 10 * DAY]]);
  const byUser = new Map([['a', new Map([['u1', NOW - 365 * DAY]])]]);
  for (const [rule, expected] of OLD_RULES) {
    assert.deepEqual(computeRuleMatches(rule, RECIPES, lastCooked, NOW, byUser), expected, JSON.stringify(rule));
    assert.equal(usesCategoryImages(rule), false);
  }
});

test('ruleKey: an unchanged old rule gets the same key every time, new filters change it', () => {
  const rule = {mealCategories: {include: ['Salate']}};
  assert.equal(ruleKey(rule), ruleKey(normalizeRecipeRule(rule)));
  assert.notEqual(ruleKey(rule), ruleKey({...rule, cookingTime: {max: 20}}));
  assert.notEqual(ruleKey(rule), ruleKey({...rule, ownPhoto: true}));
});
