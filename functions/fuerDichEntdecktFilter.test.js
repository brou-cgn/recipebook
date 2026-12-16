/**
 * Rezepte-Regel der Themen von „Für dich entdeckt“: Filter Kochdauer, Anzahl
 * Zutaten, Titel enthält, eigenes Foto, „nie gekocht“, „In Saison“ und
 * Geschmacksprofil (docs/vorhaben/entdeckt-filter.md).
 * Je Filter: Treffer, kein Treffer, fehlender Wert, Kombination mit einem alten
 * Filter; dazu: alte Regeln behalten ihre Treffer.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeRecipeRule, hasRecipeRule, matchesRecipeRule, computeRuleMatches, computeRuleResult, ruleKey,
  hasOwnPhoto, usesCategoryImages, isActorScoped, usesOwnNeverCooked, recipeAvailableToUser,
  usesSeasonData, seasonIngredientIdsOf, isInSeason, monthOf,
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
    assert.deepEqual(computeRuleResult(rule, RECIPES, lastCooked, NOW, byUser).uncooked, [], JSON.stringify(rule));
    assert.equal(usesCategoryImages(rule), false);
    assert.equal(usesOwnNeverCooked(rule), false);
    assert.equal(usesSeasonData(rule), false);
    // includeNever: false written explicitly changes nothing
    const explicit = {...rule, lastCooked: {...rule.lastCooked, includeNever: false}};
    assert.deepEqual(computeRuleMatches(explicit, RECIPES, lastCooked, NOW, byUser), expected, JSON.stringify(explicit));
  }
});

test('ruleKey: an unchanged old rule gets the same key every time, new filters change it', () => {
  const rule = {mealCategories: {include: ['Salate']}};
  assert.equal(ruleKey(rule), ruleKey(normalizeRecipeRule(rule)));
  assert.notEqual(ruleKey(rule), ruleKey({...rule, cookingTime: {max: 20}}));
  assert.notEqual(ruleKey(rule), ruleKey({...rule, ownPhoto: true}));
  assert.equal(ruleKey(rule), ruleKey({...rule, lastCooked: {includeNever: false}}));
  assert.notEqual(ruleKey(rule), ruleKey({...rule, lastCooked: {includeNever: true}}));
});

// Filter 5: „Zuletzt gekocht“ mit „nie gekocht“.
// Cook dates of RECIPES: a by u1 a year ago, b by u2 ten days ago; c, d, e never.
const LAST_COOKED = new Map([['a', NOW - 365 * DAY], ['b', NOW - 10 * DAY]]);
const BY_USER = new Map([['a', new Map([['u1', NOW - 365 * DAY]])], ['b', new Map([['u2', NOW - 10 * DAY]])]]);

test('nie gekocht: normalize and hasRecipeRule', () => {
  assert.deepEqual(normalizeRecipeRule({}).lastCooked, {minDays: null, maxDays: null, includeNever: false});
  assert.equal(normalizeRecipeRule({lastCooked: {includeNever: 'ja'}}).lastCooked.includeNever, false,
      'only true switches it on');
  assert.deepEqual(normalizeRecipeRule({lastCooked: {minDays: '365', includeNever: true}}).lastCooked,
      {minDays: 365, maxDays: null, includeNever: true});
  assert.equal(hasRecipeRule({lastCooked: {includeNever: true}}), true);
  assert.equal(hasRecipeRule({lastCooked: {includeNever: false}}), false);
});

test('nie gekocht without days (scope all): only recipes nobody has cooked', () => {
  const rule = {lastCooked: {includeNever: true}};
  assert.deepEqual(computeRuleMatches(rule, RECIPES, LAST_COOKED, NOW, BY_USER), ['c', 'd', 'e']);
  assert.equal(matchesRecipeRule({}, rule, null, NOW), true, 'no cook date = never cooked');
  assert.equal(matchesRecipeRule({}, rule, NOW - 1000 * DAY, NOW), false, 'cooked long ago is not "never"');
});

test('nie gekocht with days: cooked in the range or never', () => {
  const rule = {lastCooked: {minDays: 365, includeNever: true}};
  assert.deepEqual(computeRuleMatches(rule, RECIPES, LAST_COOKED, NOW, BY_USER), ['a', 'c', 'd', 'e']);
  // without the checkbox the never cooked ones miss the range as before
  assert.deepEqual(computeRuleMatches({lastCooked: {minDays: 365}}, RECIPES, LAST_COOKED, NOW, BY_USER), ['a']);
  // cooked ten days ago: neither in the range nor never
  assert.equal(matchesRecipeRule({}, rule, NOW - 10 * DAY, NOW), false);
});

test('nie gekocht combined with old filters and with "Erstellt" (dateMode)', () => {
  const rule = {lastCooked: {includeNever: true}, cuisines: {include: ['Italienisch']}};
  assert.deepEqual(computeRuleMatches(rule, RECIPES, LAST_COOKED, NOW, BY_USER), ['d', 'e']);
  // all: never cooked AND created at least three years ago
  const created = {lastCooked: {includeNever: true}, created: {minDays: 1095}};
  assert.deepEqual(computeRuleMatches(created, RECIPES, LAST_COOKED, NOW, BY_USER), ['e']);
  // any: never cooked OR created at least three years ago
  assert.deepEqual(computeRuleMatches({...created, dateMode: 'any'}, RECIPES, LAST_COOKED, NOW, BY_USER),
      ['a', 'b', 'c', 'd', 'e']);
});

test('nie gekocht scope own: recipes in autoRecipeUncooked, checked against the owner\'s cook dates', () => {
  const rule = {lastCooked: {minDays: 365, includeNever: true}, scopes: ['own']};
  assert.equal(isActorScoped(rule), true);
  assert.equal(usesOwnNeverCooked(rule), true);
  assert.equal(usesOwnNeverCooked({...rule, scopes: ['all']}), false);
  assert.equal(usesOwnNeverCooked({lastCooked: {minDays: 365}, scopes: ['own']}), false);
  const res = computeRuleResult(rule, RECIPES, LAST_COOKED, NOW, BY_USER);
  // a: u1 cooked it a year ago (actor); every recipe also has users who never cooked it
  assert.deepEqual(res.owners, {a: ['u1']});
  assert.deepEqual(res.uncooked, ['a', 'b', 'c', 'd', 'e']);
  assert.deepEqual(res.matches, ['a', 'b', 'c', 'd', 'e']);
  const topic = {
    recipeRule: rule, recipeIds: res.matches, autoRecipeIds: res.matches,
    autoRecipeOwners: res.owners, autoRecipeUncooked: res.uncooked,
  };
  // u2 cooked b ten days ago: not for u2, but for u1 who never cooked it
  assert.equal(recipeAvailableToUser(topic, 'b', 'u2', new Set(), new Set(['b'])), false);
  assert.equal(recipeAvailableToUser(topic, 'b', 'u1', new Set(), new Set(['a'])), true);
  // u1 cooked a a year ago: via the range
  assert.equal(recipeAvailableToUser(topic, 'a', 'u1', new Set(), new Set(['a'])), true);
  // cook dates unknown (limit hit): no recipe as "never cooked"
  assert.equal(recipeAvailableToUser(topic, 'c', 'u1', new Set(), null), false);
  assert.equal(recipeAvailableToUser(topic, 'c', 'u1'), false);
});

test('nie gekocht scope own without days: the author who never cooked counts, nobody else\'s cooking', () => {
  const rule = {lastCooked: {includeNever: true}, scopes: ['own']};
  const res = computeRuleResult(rule, RECIPES, LAST_COOKED, NOW, BY_USER);
  assert.deepEqual(res.owners, {}, 'nobody acted: "never" is no action');
  assert.deepEqual(res.uncooked, ['a', 'b', 'c', 'd', 'e']);
  const topic = {recipeRule: rule, recipeIds: res.matches, autoRecipeIds: res.matches, autoRecipeUncooked: res.uncooked};
  // u1 wrote a and cooked it; u2 never cooked a
  assert.equal(recipeAvailableToUser(topic, 'a', 'u1', new Set(), new Set(['a'])), false);
  assert.equal(recipeAvailableToUser(topic, 'a', 'u2', new Set(), new Set(['b'])), true);
  // u1 wrote c and never cooked it
  assert.equal(recipeAvailableToUser(topic, 'c', 'u1', new Set(), new Set(['a'])), true);
  // content filters still apply first
  const italian = computeRuleResult({...rule, cuisines: {include: ['Italienisch']}}, RECIPES, LAST_COOKED, NOW, BY_USER);
  assert.deepEqual(italian.uncooked, ['a', 'd', 'e']);
});

test('nie gekocht scope own with "Erstellt": the generic user is no author', () => {
  const rule = {lastCooked: {includeNever: true}, created: {minDays: 1095}, scopes: ['own']};
  const all = computeRuleResult(rule, RECIPES, LAST_COOKED, NOW, BY_USER);
  // all: only the author can fulfil "Erstellt"; u1 cooked a, u2 wrote b and cooked it, e by u1 never cooked
  assert.deepEqual(all.uncooked, []);
  assert.deepEqual(all.owners, {e: ['u1']});
  const any = computeRuleResult({...rule, dateMode: 'any'}, RECIPES, LAST_COOKED, NOW, BY_USER);
  assert.deepEqual(any.uncooked, ['a', 'b', 'c', 'd', 'e']);
});

test('nie gekocht is not handed out through "Gefolgte"', () => {
  const rule = {lastCooked: {includeNever: true}, scopes: ['followed']};
  const res = computeRuleResult(rule, RECIPES, LAST_COOKED, NOW, BY_USER);
  assert.deepEqual(res, {matches: [], owners: {}, actors: {}, uncooked: []});
  assert.equal(usesOwnNeverCooked(rule), false);
});

// Filter 6: „In Saison“ (wie „Saisonale Rezepte“ auf der Startseite).
const SEASON_ENTRIES = [
  {name: 'Spargel', mainSeasonMonths: [4, 5, 6], secondarySeasonMonths: [3]},
  {name: 'Kürbis', mainSeasonMonths: [9, 10, 11], isActive: true},
  {name: 'Erdbeere', mainSeasonMonths: [5, 6], isActive: false},
];
const SEASON_REFERENCES = [
  {ingredientID: 'Spargel weiß', seasonRelevant: true, seasonalFamily: ' spargel '},
  {ingredientID: 'Hokkaido', seasonRelevant: true, seasonalFamily: 'Kürbis'},
  {ingredientID: 'Butternut', seasonRelevant: false, seasonalFamily: 'Kürbis'},
  {ingredientID: 'Erdbeere', seasonRelevant: true, seasonalFamily: 'Erdbeere'},
  {ingredientID: 'Salz', seasonRelevant: true, seasonalFamily: ''},
];
const zutat = (ingredientID, text = ingredientID) => ({type: 'ingredient', text, ingredientID});

test('In Saison: normalize, hasRecipeRule, ruleKey', () => {
  assert.equal(normalizeRecipeRule({}).inSeason, false);
  assert.equal(normalizeRecipeRule({inSeason: 'ja'}).inSeason, false, 'only true switches it on');
  assert.equal(hasRecipeRule({inSeason: true}), true);
  assert.equal(hasRecipeRule({inSeason: false}), false);
  assert.equal(usesSeasonData({inSeason: true}), true);
  assert.equal(ruleKey({cuisines: {include: ['Thai']}}), ruleKey({cuisines: {include: ['Thai']}, inSeason: false}));
  assert.notEqual(ruleKey({}), ruleKey({inSeason: true}));
});

test('In Saison: only the main season of active entries; seasonRelevant and family as on the start page', () => {
  assert.deepEqual([...seasonIngredientIdsOf(SEASON_ENTRIES, 5, SEASON_REFERENCES)], ['Spargel weiß']);
  assert.deepEqual([...seasonIngredientIdsOf(SEASON_ENTRIES, 10, SEASON_REFERENCES)], ['Hokkaido']);
  assert.deepEqual([...seasonIngredientIdsOf(SEASON_ENTRIES, 3, SEASON_REFERENCES)], [], 'secondary season does not count');
  assert.deepEqual([...seasonIngredientIdsOf(SEASON_ENTRIES, 6, SEASON_REFERENCES)], ['Spargel weiß'], 'inactive entry');
  // the first row of a duplicate ingredientID counts
  const dup = [{ingredientID: 'Hokkaido', seasonRelevant: false, seasonalFamily: 'Kürbis'}, ...SEASON_REFERENCES];
  assert.deepEqual([...seasonIngredientIdsOf(SEASON_ENTRIES, 10, dup)], []);
});

test('In Saison: hit, no hit, missing value', () => {
  const ids = seasonIngredientIdsOf(SEASON_ENTRIES, 10, SEASON_REFERENCES);
  assert.equal(isInSeason({ingredients: [zutat('Salz'), zutat('Hokkaido', 'Kürbis')]}, ids), true);
  assert.equal(isInSeason({ingredients: [zutat('Salz'), zutat('Butternut')]}, ids), false);
  // missing value: no ingredients, no IDs, plain text, entries without type or text, headings
  for (const ingredients of [undefined, [], ['Hokkaido'], [{text: 'Hokkaido', ingredientID: 'Hokkaido'}],
    [{type: 'ingredient', text: '', ingredientID: 'Hokkaido'}], [{type: 'heading', text: 'Hokkaido', ingredientID: 'Hokkaido'}],
    [zutat(undefined, 'Hokkaido')]]) {
    assert.equal(isInSeason({ingredients}, ids), false, JSON.stringify(ingredients));
  }
  assert.equal(isInSeason({zutaten: [zutat('Hokkaido')]}, ids), true, 'old field zutaten as on the start page');
  assert.equal(isInSeason({ingredients: [zutat('Hokkaido')]}), false, 'without season data nothing is in season');
});

test('In Saison combined with old and new filters', () => {
  const context = {seasonIngredientIds: seasonIngredientIdsOf(SEASON_ENTRIES, 10, SEASON_REFERENCES)};
  const suppe = {id: 's', title: 'Kürbissuppe', speisekategorie: ['Suppen & Eintöpfe'], kochdauer: 30,
    ingredients: [zutat('Hokkaido'), zutat('Salz')]};
  const kuchen = {id: 'k', title: 'Kürbiskuchen', speisekategorie: ['Desserts'], kochdauer: 90,
    ingredients: [zutat('Hokkaido')]};
  const salat = {id: 'x', title: 'Spargelsalat', speisekategorie: ['Salate'], kochdauer: 15,
    ingredients: [zutat('Spargel weiß')]};
  const all = [suppe, kuchen, salat];
  const match = (rule) => computeRuleMatches(rule, all, new Map(), NOW, new Map(), context);
  assert.deepEqual(match({inSeason: true}), ['s', 'k']);
  assert.deepEqual(match({inSeason: true, mealCategories: {exclude: ['Desserts']}}), ['s']);
  assert.deepEqual(match({inSeason: true, cookingTime: {max: 20}}), []);
  assert.deepEqual(match({cookingTime: {max: 20}}), ['x'], 'without the filter the season plays no role');
});

test('In Saison: the month is the one in Berlin', () => {
  assert.equal(monthOf(Date.parse('2026-11-30T22:30:00Z')), 11);
  assert.equal(monthOf(Date.parse('2026-11-30T23:30:00Z')), 12, 'already 1 December in Berlin');
  assert.equal(monthOf(Date.parse('2026-06-30T22:30:00Z')), 7, 'summer time');
});

// Filter 7: Geschmacksprofil aus recipe.weinprofil (Weinbegleitung).
const profil = (hauptkomponente, zubereitung, schaerfe, extra = {}) => ({
  schemaVersion: 1, inputHash: 'alt', rolle: 'hauptgericht', hauptkomponente, zubereitung, sauce: 'keine',
  intensitaet: 3, konfidenz: 0.8,
  komponenten: {saeure: 1, suesse: 0, salz: 1, fett: 1, schaerfe, bitter: 0, umami: 1}, ...extra,
});
const PROFIL_REZEPTE = [
  {id: 'curry', title: 'Hähnchencurry', speisekategorie: ['Hauptspeisen'], weinprofil: profil('gefluegel', 'geschmort', 2)},
  {id: 'chili', title: 'Chili', speisekategorie: ['Hauptspeisen'], weinprofil: profil('rind_lamm', 'geschmort', 3)},
  {id: 'lachs', title: 'Lachs', speisekategorie: ['Hauptspeisen'], weinprofil: profil('fisch_fett', 'gebraten', 0)},
  {id: 'mousse', title: 'Mousse', speisekategorie: ['Desserts'], weinprofil: profil('dessert_schoko', 'kalt', 0)},
  {id: 'ohne', title: 'Ohne Profil', speisekategorie: ['Hauptspeisen']},
  {id: 'kaputt', title: 'Kaputt', speisekategorie: ['Hauptspeisen'], weinprofil: profil('gefluegel', 'gekocht', 2)},
];
const profilTreffer = (rule) => computeRuleMatches(rule, PROFIL_REZEPTE, new Map(), NOW);

test('Geschmacksprofil: normalize, hasRecipeRule, ruleKey', () => {
  assert.deepEqual(normalizeRecipeRule({}).tasteProfile, {
    mainIngredient: {include: [], exclude: []}, preparation: {include: [], exclude: []}, minSpice: null,
  });
  for (const [raw, expected] of [[2, 2], ['3', 3], [0, null], [4, null], [1.5, null], ['', null], [true, null], ['x', null]]) {
    assert.equal(normalizeRecipeRule({tasteProfile: {minSpice: raw}}).tasteProfile.minSpice, expected, String(raw));
  }
  assert.equal(hasRecipeRule({tasteProfile: {minSpice: 2}}), true);
  assert.equal(hasRecipeRule({tasteProfile: {mainIngredient: {exclude: ['gefluegel']}}}), true);
  assert.equal(hasRecipeRule({tasteProfile: {preparation: {include: ['gebraten']}}}), true);
  assert.equal(hasRecipeRule({tasteProfile: {minSpice: 0}}), false);
  assert.equal(ruleKey({ownPhoto: true}), ruleKey({ownPhoto: true, tasteProfile: {minSpice: null}}));
  assert.notEqual(ruleKey({ownPhoto: true}), ruleKey({ownPhoto: true, tasteProfile: {minSpice: 1}}));
});

test('Geschmacksprofil: Schärfe ab (Abnahme „Schärfe ab 2“)', () => {
  assert.deepEqual(profilTreffer({tasteProfile: {minSpice: 2}}), ['curry', 'chili']);
  assert.deepEqual(profilTreffer({tasteProfile: {minSpice: 3}}), ['chili']);
  assert.deepEqual(profilTreffer({tasteProfile: {minSpice: 1}}), ['curry', 'chili']);
});

test('Geschmacksprofil: Hauptzutat und Zubereitung, include OR, exclude', () => {
  assert.deepEqual(profilTreffer({tasteProfile: {mainIngredient: {include: ['gefluegel', 'fisch_fett']}}}), ['curry', 'lachs']);
  assert.deepEqual(profilTreffer({tasteProfile: {preparation: {include: ['geschmort']}}}), ['curry', 'chili']);
  // exclude: recipes without a valid profile stay out, too
  assert.deepEqual(profilTreffer({tasteProfile: {mainIngredient: {exclude: ['gefluegel']}}}), ['chili', 'lachs', 'mousse']);
  // the criteria within the profile combine with AND
  assert.deepEqual(profilTreffer({tasteProfile: {preparation: {include: ['geschmort']}, minSpice: 3}}), ['chili']);
});

test('Geschmacksprofil: missing or invalid profile fails; an outdated one counts', () => {
  const rule = {tasteProfile: {minSpice: 2}};
  assert.equal(matches({weinprofil: undefined}, rule), false);
  assert.equal(matches({weinprofil: profil('gefluegel', 'gekocht', 2)}, rule), false, 'unknown preparation');
  assert.equal(matches({weinprofil: profil('gefluegel', 'geschmort', 5)}, rule), false, 'spice out of range');
  assert.equal(matches({weinprofil: {...profil('gefluegel', 'geschmort', 2), konfidenz: undefined}}, rule), false);
  assert.equal(matches({title: 'Neu', weinprofil: profil('gefluegel', 'geschmort', 2, {inputHash: 'passt-nicht-mehr'})}, rule),
      true, 'inputHash is not checked');
});

test('Geschmacksprofil combined with old and new filters', () => {
  assert.deepEqual(profilTreffer({tasteProfile: {minSpice: 1}, titleContains: {include: ['chili']}}), ['chili']);
  assert.deepEqual(profilTreffer({tasteProfile: {mainIngredient: {exclude: ['gefluegel']}}, mealCategories: {exclude: ['Desserts']}}),
      ['chili', 'lachs']);
  // without the filter the profile plays no role: also recipes without one match
  assert.deepEqual(profilTreffer({mealCategories: {include: ['Hauptspeisen']}}), ['curry', 'chili', 'lachs', 'ohne', 'kaputt']);
});
