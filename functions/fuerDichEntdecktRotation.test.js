const test = require('node:test');
const assert = require('node:assert/strict');
const {
  matchesRecipeRule, computeRuleMatches, computeRuleResult, recipeAvailableToUser, ruleActorsOfRecipe, buildAttribution, normalizeRecipeRule,
  isRotationDue, isTopicInPeriod, getRunningTopics, getActiveTopics, pickTopic, pickRecipeIds,
  getProtectedRecipeIds, pickRotationRecipeIds, pruneExpiredCarriedRecipeIds, pruneStaleRecipeIds,
  ROTATION_INTERVAL_MS,
} = require('./fuerDichEntdecktRotation');

const DAY = 24 * 60 * 60 * 1000;
const list = (rotatedAt, extra = {}) => ({
  systemKey: 'fuerDichEntdeckt', themeId: 't1', rotatedAt, ...extra,
});
// Noon UTC keeps the Berlin date identical to the UTC date.
const on = (iso) => Date.parse(`${iso}T12:00:00Z`);

test('rotation is due for a new list and after a week, not before', () => {
  const now = 100 * DAY;
  assert.equal(isRotationDue(list(undefined), now), true);
  assert.equal(isRotationDue(list(now - 6 * DAY), now), false);
  assert.equal(isRotationDue(list(now - ROTATION_INTERVAL_MS), now), true);
  assert.equal(isRotationDue({name: 'Andere Liste'}, now), false);
});

test('a list without themeId is due even if rotated recently', () => {
  const now = 100 * DAY;
  const old = {systemKey: 'fuerDichEntdeckt', themeLabel: 'Saison', rotatedAt: now - DAY};
  assert.equal(isRotationDue(old, now), true);
  assert.equal(isRotationDue({...old, themeId: 't1'}, now), false);
});

test('a list whose topic is no longer active is due early', () => {
  const now = 100 * DAY;
  const fresh = list(now - DAY);
  assert.equal(isRotationDue(fresh, now, [{id: 't1'}]), false);
  assert.equal(isRotationDue(fresh, now, [{id: 't2'}]), true);
});

test('rotatedAt may be a Firestore Timestamp', () => {
  const now = 100 * DAY;
  assert.equal(isRotationDue(list({toMillis: () => now - 8 * DAY}), now), true);
});

test('period: inside, outside, bounds inclusive', () => {
  const topic = {periodStart: '09-15', periodEnd: '11-30'};
  assert.equal(isTopicInPeriod(topic, on('2026-10-11')), true);
  assert.equal(isTopicInPeriod(topic, on('2026-09-15')), true);
  assert.equal(isTopicInPeriod(topic, on('2026-11-30')), true);
  assert.equal(isTopicInPeriod(topic, on('2026-09-14')), false);
  assert.equal(isTopicInPeriod(topic, on('2026-12-01')), false);
});

test('period may wrap over New Year', () => {
  const topic = {periodStart: '12-15', periodEnd: '01-06'};
  assert.equal(isTopicInPeriod(topic, on('2026-12-24')), true);
  assert.equal(isTopicInPeriod(topic, on('2027-01-03')), true);
  assert.equal(isTopicInPeriod(topic, on('2026-07-01')), false);
});

test('no period means all year, a half-set or malformed one never matches', () => {
  assert.equal(isTopicInPeriod({}, on('2026-07-01')), true);
  assert.equal(isTopicInPeriod({periodStart: '', periodEnd: ''}, on('2026-07-01')), true);
  assert.equal(isTopicInPeriod({periodStart: '07-01'}, on('2026-07-02')), false);
  assert.equal(isTopicInPeriod({periodStart: '13-01', periodEnd: '14-01'}, on('2026-07-02')), false);
});

test('the period uses the Berlin date, not UTC', () => {
  // 2026-12-31 23:30 UTC is already 1 January in Berlin.
  const now = Date.parse('2026-12-31T23:30:00Z');
  assert.equal(isTopicInPeriod({periodStart: '01-01', periodEnd: '01-01'}, now), true);
});

const recipes = [
  {id: 'a', title: 'Kürbissuppe'},
  {id: 'b', title: 'Kürbisrisotto'},
  {id: 'priv', title: 'Privat', isPrivate: true},
  {id: 'grp', title: 'Gruppe', groupId: 'g1'},
  {id: 'tmp', title: 'Import', isTemp: true},
];

test('active topics: in period, enabled, with assigned recipes (visibility ignored)', () => {
  const now = on('2026-10-11');
  const topics = [
    {id: 'ok', recipeIds: ['a', 'priv', 'gone'], periodStart: '09-01', periodEnd: '11-30'},
    {id: 'allYear', recipeIds: ['b']},
    {id: 'summer', recipeIds: ['a'], periodStart: '06-01', periodEnd: '08-31'},
    {id: 'off', recipeIds: ['a'], isActive: false},
    {id: 'onlyPrivate', recipeIds: ['priv', 'grp']},
    {id: 'onlyTemp', recipeIds: ['tmp']},
    {id: 'empty', recipeIds: []},
    {id: 'missing'},
  ];
  const active = getActiveTopics(topics, recipes, now);
  assert.deepEqual(active.map((t) => t.id), ['ok', 'allYear', 'onlyPrivate']);
  assert.deepEqual(active[0].usableRecipeIds, ['a', 'priv']);
});

test('running topics: enabled and in period, also without recipes today (Fehler B)', () => {
  const now = on('2026-10-11');
  const topics = [
    {id: 'ok', recipeIds: ['a', 'gone']},
    {id: 'noHitsToday', recipeIds: []},
    {id: 'onlyTemp', recipeIds: ['tmp']},
    {id: 'missing'},
    {id: 'summer', recipeIds: ['a'], periodStart: '06-01', periodEnd: '08-31'},
    {id: 'off', recipeIds: ['a'], isActive: false},
  ];
  const running = getRunningTopics(topics, recipes, now);
  assert.deepEqual(running.map((t) => t.id), ['ok', 'noHitsToday', 'onlyTemp', 'missing']);
  assert.deepEqual(running.map((t) => t.usableRecipeIds), [['a'], [], [], []]);
  assert.deepEqual(getActiveTopics(topics, recipes, now).map((t) => t.id), ['ok']);
});

test('a list stays on a running topic that has no recipes today, not on a paused one (Fehler B)', () => {
  const now = on('2026-10-11');
  const fresh = list(now - DAY, {themeId: 'tag'});
  // "Vor genau 365 Tagen gekocht": today nothing matches, the topic still runs.
  const today = [{id: 'tag', recipeIds: []}, {id: 'other', recipeIds: ['a']}];
  assert.equal(isRotationDue(fresh, now, getRunningTopics(today, recipes, now)), false);
  // Before the fix the rotation passed the active topics: the list was due early.
  assert.equal(isRotationDue(fresh, now, getActiveTopics(today, recipes, now)), true);
  const paused = [{id: 'tag', recipeIds: ['a'], isActive: false}, {id: 'other', recipeIds: ['a']}];
  assert.equal(isRotationDue(fresh, now, getRunningTopics(paused, recipes, now)), true);
  const ended = [{id: 'tag', recipeIds: ['a'], periodStart: '06-01', periodEnd: '08-31'}];
  assert.equal(isRotationDue(fresh, now, getRunningTopics(ended, recipes, now)), true);
  // The display duration still ends on time.
  const week = list(now - ROTATION_INTERVAL_MS, {themeId: 'tag'});
  assert.equal(isRotationDue(week, now, getRunningTopics(today, recipes, now)), true);
});

test('pickTopic avoids the previous topic when there is a choice', () => {
  const active = [{id: 'x'}, {id: 'y'}];
  for (const r of [0, 0.4, 0.99]) {
    assert.equal(pickTopic(active, 'x', () => r).id, 'y');
  }
  assert.equal(pickTopic([{id: 'x'}], 'x').id, 'x');
  assert.equal(pickTopic([], null), null);
});

const ids = Array.from({length: 7}, (_, i) => `t${i}`);

test('picks at most 5 recipes', () => {
  const picked = pickRecipeIds(ids, [], () => 0.5);
  assert.equal(picked.length, 5);
  assert.equal(new Set(picked).size, 5);
});

test('prefers recipes the list did not hold last week', () => {
  const picked = pickRecipeIds(ids, ['t0', 't1', 't2'], () => 0.5);
  assert.equal(picked.slice(0, 4).some((id) => ['t0', 't1', 't2'].includes(id)), false);
});

test('reuses last week\'s recipes when too few new ones exist', () => {
  const picked = pickRecipeIds(ids.slice(0, 5), ['t0', 't1'], () => 0.5);
  assert.equal(picked.length, 5);
});

test('fewer than 5 candidates gives all of them, duplicates removed', () => {
  assert.deepEqual(pickRecipeIds(['a', 'a', 'b'], [], () => 0.5).sort(), ['a', 'b']);
});

// ---- displayDays ----
test('displayDays of the list\'s topic sets the rotation interval', () => {
  const now = 100 * DAY;
  const l = list(now - 2 * DAY);
  assert.equal(isRotationDue(l, now, [{id: 't1', displayDays: 3}]), false);
  assert.equal(isRotationDue(l, now, [{id: 't1', displayDays: 2}]), true);
  assert.equal(isRotationDue(l, now, [{id: 't1', displayDays: 1}]), true);
  assert.equal(isRotationDue(list(now - 6 * DAY), now, [{id: 't1'}]), false);
  assert.equal(isRotationDue(list(now - 7 * DAY), now, [{id: 't1', displayDays: 'x'}]), true);
});

// ---- recipeRule ----
const NOW = on('2026-10-11');
const recipe = (extra = {}) => ({
  id: 'r', ingredients: [{ingredientID: 'Spargel', text: 'Spargel'}, 'Salz'],
  speisekategorie: ['Salate'], kulinarik: 'Weihnachtliche Küche',
  createdAt: {toMillis: () => on('2025-10-11')}, ...extra,
});

test('rule: ingredient include/exclude, case-insensitive', () => {
  assert.equal(matchesRecipeRule(recipe(), {ingredientIds: {include: ['spargel']}}, null, NOW), true);
  assert.equal(matchesRecipeRule(recipe(), {ingredientIds: {include: ['Tomate']}}, null, NOW), false);
  assert.equal(matchesRecipeRule(recipe(), {ingredientIds: {exclude: ['Spargel']}}, null, NOW), false);
  assert.equal(matchesRecipeRule(recipe(), {ingredientIds: {exclude: ['Tomate']}}, null, NOW), true);
});

test('rule: criteria combine with AND', () => {
  const rule = {ingredientIds: {include: ['Spargel']}, mealCategories: {include: ['Salate']}};
  assert.equal(matchesRecipeRule(recipe(), rule, null, NOW), true);
  assert.equal(matchesRecipeRule(recipe({speisekategorie: ['Desserts']}), rule, null, NOW), false);
  const dessert = {mealCategories: {include: ['Desserts']}, cuisines: {include: ['Weihnachtliche Küche']}};
  assert.equal(matchesRecipeRule(recipe({speisekategorie: 'Desserts'}), dessert, null, NOW), true);
  assert.equal(matchesRecipeRule(recipe(), dessert, null, NOW), false);
});

test('rule: not cooked for more than 180 and less than 400 days', () => {
  const rule = {lastCooked: {minDays: 181, maxDays: 399}};
  assert.equal(matchesRecipeRule(recipe(), rule, NOW - 200 * DAY, NOW), true);
  assert.equal(matchesRecipeRule(recipe(), rule, NOW - 100 * DAY, NOW), false);
  assert.equal(matchesRecipeRule(recipe(), rule, NOW - 500 * DAY, NOW), false);
  assert.equal(matchesRecipeRule(recipe(), rule, null, NOW), false);
});

test('rule: exactly a year ago, cooked or created', () => {
  const rule = {created: {minDays: 365, maxDays: 365}, lastCooked: {minDays: 365, maxDays: 365}, dateMode: 'any'};
  assert.equal(matchesRecipeRule(recipe(), rule, null, NOW), true); // created 2025-10-11
  assert.equal(matchesRecipeRule(recipe({createdAt: null}), rule, on('2025-10-11'), NOW), true);
  assert.equal(matchesRecipeRule(recipe({createdAt: null}), rule, on('2025-10-12'), NOW), false);
  assert.equal(matchesRecipeRule(recipe(), {...rule, dateMode: 'all'}, null, NOW), false);
});

test('createdAtMillis reads Timestamp, Date, number and ISO text, nothing else', () => {
  const {createdAtMillis} = require('./fuerDichEntdecktRotation');
  const ms = Date.parse('2020-11-13T00:00:00.000Z');
  assert.equal(createdAtMillis({toMillis: () => ms}), ms);
  assert.equal(createdAtMillis(new Date(ms)), ms);
  assert.equal(createdAtMillis(ms), ms);
  assert.equal(createdAtMillis('2020-11-13T00:00:00.000Z'), ms);
  assert.equal(createdAtMillis(' 2020-11-13T00:00:00.000Z '), ms);
  assert.equal(createdAtMillis('2020-11-13'), ms);
  assert.equal(createdAtMillis('2020-11-13T01:00:00+01:00'), ms);
  for (const invalid of ['', '13.11.2020', 'Nov 13 2020', 'gestern', '2020-13-45', '2020-11-13T25:99:00Z']) {
    assert.equal(createdAtMillis(invalid), null, invalid);
  }
  assert.equal(createdAtMillis(null), null);
  assert.equal(createdAtMillis(undefined), null);
  assert.equal(createdAtMillis({seconds: 1}), null);
});

test('rule "created": ISO text counts like a Timestamp (Fehler A)', () => {
  const rule = {created: {minDays: 1095}};
  const iso = recipe({createdAt: '2020-11-13T00:00:00.000Z'});
  const ts = recipe({createdAt: {toMillis: () => Date.parse('2020-11-13T00:00:00.000Z')}});
  assert.equal(matchesRecipeRule(iso, rule, null, NOW), true);
  assert.equal(matchesRecipeRule(ts, rule, null, NOW), true);
  assert.equal(matchesRecipeRule(recipe({createdAt: '2026-10-01T09:00:00.000Z'}), rule, null, NOW), false);
  // invalid or missing text: no age, the condition fails as before
  assert.equal(matchesRecipeRule(recipe({createdAt: '13.11.2020'}), rule, null, NOW), false);
  assert.equal(matchesRecipeRule(recipe({createdAt: undefined}), rule, null, NOW), false);
  // with an old criterion: both must hold
  const both = {...rule, mealCategories: {include: ['Salate']}};
  assert.equal(matchesRecipeRule(iso, both, null, NOW), true);
  assert.equal(matchesRecipeRule({...iso, speisekategorie: ['Desserts']}, both, null, NOW), false);
});

test('rule "created": ISO text is aged by the Berlin calendar day', () => {
  // 23:30 UTC on 10.10.2025 is already 11.10.2025 in Berlin (CEST): exactly 365 days before NOW
  const rule = {created: {minDays: 365, maxDays: 365}};
  assert.equal(matchesRecipeRule(recipe({createdAt: '2025-10-10T23:30:00.000Z'}), rule, null, NOW), true);
  assert.equal(matchesRecipeRule(recipe({createdAt: '2025-10-10T21:30:00.000Z'}), rule, null, NOW), false);
});

test('scope own: the author of a recipe with ISO createdAt is an actor', () => {
  const rule = {created: {minDays: 365}, scopes: ['own']};
  const r = recipe({id: 'r1', authorId: 'u1', createdAt: '2020-11-13T00:00:00.000Z'});
  const actors = ruleActorsOfRecipe(r, rule, new Map(), NOW);
  assert.deepEqual(actors, {u1: {kind: 'created', ms: Date.parse('2020-11-13T00:00:00.000Z')}});
  assert.deepEqual(computeRuleResult(rule, [r], new Map(), NOW).owners, {r1: ['u1']});
});

test('an empty rule matches nothing', () => {
  assert.equal(matchesRecipeRule(recipe(), {}, null, NOW), false);
  assert.equal(matchesRecipeRule(recipe(), undefined, null, NOW), false);
});

test('computeRuleMatches ignores visibility but not pending imports', () => {
  const recipes = [recipe({id: 'a'}), recipe({id: 'b', isPrivate: true}), recipe({id: 'c', groupId: 'g1'}), recipe({id: 'd', isTemp: true})];
  assert.deepEqual(computeRuleMatches({ingredientIds: {include: ['Spargel']}}, recipes, new Map(), NOW), ['a', 'b', 'c']);
});

test('mergeRuleMatches adds matches like hand-picked recipes and drops stale ones', () => {
  const {mergeRuleMatches} = require('./fuerDichEntdecktRotation');
  // first run: hand-picked h, rule finds a, b (b is also hand-picked -> not "auto")
  let t = {recipeIds: ['h', 'b']};
  let r = mergeRuleMatches(t, ['a', 'b']);
  assert.deepEqual(r, {recipeIds: ['h', 'b', 'a'], autoRecipeIds: ['a']});
  // next run: a no longer matches, c does; hand-picked untouched
  t = {...r};
  r = mergeRuleMatches(t, ['c', 'b']);
  assert.deepEqual(r, {recipeIds: ['h', 'b', 'c'], autoRecipeIds: ['c']});
  // rule removed: all automatic entries go
  r = mergeRuleMatches({...r}, []);
  assert.deepEqual(r, {recipeIds: ['h', 'b'], autoRecipeIds: []});
  assert.deepEqual(mergeRuleMatches({}, ['x']), {recipeIds: ['x'], autoRecipeIds: ['x']});
});

test('getActiveTopics uses recipeIds only (rule matches live there)', () => {
  const recipes = [{id: 'a'}, {id: 'c', isTemp: true}];
  const topic = {id: 't', recipeIds: ['a', 'c', 'gone'], autoRecipeIds: ['a']};
  assert.deepEqual(getActiveTopics([topic], recipes, NOW)[0].usableRecipeIds, ['a']);
});

test('explainTopicExclusion names the reason', () => {
  const {explainTopicExclusion} = require('./fuerDichEntdecktRotation');
  assert.equal(explainTopicExclusion({isActive: false}, recipes), 'inactive');
  assert.equal(explainTopicExclusion({recipeIds: []}, recipes), 'no recipeIds and no recipeRule');
  assert.match(explainTopicExclusion({recipeIds: ['tmp', 'gone']}, recipes), /0\/2 hand-picked/);
  const rule = {cuisines: {include: ['italienisch']}};
  assert.match(explainTopicExclusion({recipeRule: rule, recipeIds: []}, recipes), /rule set, but no matching recipe/);
});

test('isVisibleToUser mirrors the client: group members, public groups, drafts', () => {
  const {isVisibleToUser} = require('./fuerDichEntdecktRotation');
  const groups = new Map([
    ['mine', {type: 'private', memberIds: ['u1']}],
    ['other', {type: 'private', memberIds: ['u2']}],
    ['pub', {type: 'public', memberIds: []}],
  ]);
  const u1 = {id: 'u1'};
  assert.equal(isVisibleToUser({id: 'r', groupId: 'mine'}, u1, groups), true);
  assert.equal(isVisibleToUser({id: 'r', groupId: 'other'}, u1, groups), false);
  assert.equal(isVisibleToUser({id: 'r', groupId: 'other'}, {id: 'u1', isAdmin: true}, groups), true);
  assert.equal(isVisibleToUser({id: 'r', groupId: 'other', publishedToPublic: true}, u1, groups), true);
  assert.equal(isVisibleToUser({id: 'r', groupId: 'pub'}, u1, groups), true);
  assert.equal(isVisibleToUser({id: 'r'}, u1, groups), true);
  assert.equal(isVisibleToUser({id: 'r', isPrivate: true}, u1, groups), false);
  assert.equal(isVisibleToUser({id: 'r', isPrivate: true, authorId: 'u1'}, u1, groups), true);
  assert.equal(isVisibleToUser({id: 'r', isTemp: true}, u1, groups), false);
});

test('rule matching is insensitive to Unicode composition (decomposed umlauts)', () => {
  const rule = {cuisines: {include: ['Weihnachtliche Küche']}};
  const r = {id: 'x', kulinarik: ['Weihnachtliche Küche']};
  assert.deepEqual(computeRuleMatches(rule, [r], new Map(), NOW), ['x']);
});

test('scope "own": every user is judged by their own cook dates and authorship', () => {
  const rule = {lastCooked: {minDays: 365, maxDays: 365}, dateScope: 'own'};
  const r = recipe({id: 'a', authorId: 'anna'});
  // anna cooked a year ago, ben yesterday; globally the latest date (yesterday) would miss
  const cooked = new Map([['a', new Map([['anna', NOW - 365 * DAY], ['ben', NOW - DAY]])]]);
  const res = computeRuleResult(rule, [r], new Map([['a', NOW - DAY]]), NOW, cooked);
  assert.deepEqual(res, {
    matches: ['a'], owners: {a: ['anna']}, actors: {a: {anna: {kind: 'cooked', ms: NOW - 365 * DAY}}}, uncooked: [],
  });
  // scope "all" keeps the global behaviour
  assert.deepEqual(computeRuleMatches({...rule, dateScope: 'all'}, [r], new Map([['a', NOW - DAY]]), NOW), []);
});

test('scope "own": "created" needs authorship, dateMode any combines per user', () => {
  const rule = {
    created: {minDays: 365, maxDays: 365}, lastCooked: {minDays: 365, maxDays: 365},
    dateMode: 'any', dateScope: 'own',
  };
  const r = recipe({id: 'a', authorId: 'anna'}); // created 2025-10-11 = exactly a year ago
  const cooked = new Map([['a', new Map([['ben', NOW - 365 * DAY], ['cara', NOW - DAY]])]]);
  assert.deepEqual(computeRuleResult(rule, [r], new Map(), NOW, cooked).owners, {a: ['anna', 'ben']});
  const strict = computeRuleResult({...rule, dateMode: 'all'}, [r], new Map(), NOW, cooked);
  assert.deepEqual(strict.matches, []); // nobody satisfies both
});

test('scope "own" without a date range behaves like "all"', () => {
  const rule = {ingredientIds: {include: ['Spargel']}, dateScope: 'own'};
  assert.deepEqual(computeRuleResult(rule, [recipe({id: 'a'})], new Map(), NOW),
      {matches: ['a'], owners: {}, actors: {}, uncooked: []});
});

test('recipeAvailableToUser hands rule-added recipes only to their owners', () => {
  const topic = {
    recipeRule: {lastCooked: {minDays: 1}, dateScope: 'own'},
    recipeIds: ['hand', 'a'], autoRecipeIds: ['a'], autoRecipeOwners: {a: ['anna']},
  };
  assert.equal(recipeAvailableToUser(topic, 'hand', 'ben'), true);
  assert.equal(recipeAvailableToUser(topic, 'a', 'anna'), true);
  assert.equal(recipeAvailableToUser(topic, 'a', 'ben'), false);
  assert.equal(recipeAvailableToUser({...topic, recipeRule: {lastCooked: {minDays: 1}}}, 'a', 'ben'), true);
});

test('scopes: legacy dateScope "own" still reads as own', () => {
  assert.deepEqual(normalizeRecipeRule({dateScope: 'own'}).scopes, ['own']);
  assert.deepEqual(normalizeRecipeRule({scopes: ['followed', 'own']}).scopes, ['own', 'followed']);
  assert.deepEqual(normalizeRecipeRule({scopes: ['all', 'followed']}).scopes, ['followed']);
  assert.deepEqual(normalizeRecipeRule({}).scopes, ['all']);
});

test('scope "followed": recipe goes to followers of the actor, not to strangers or the actor alone', () => {
  const topic = {
    recipeRule: {lastCooked: {minDays: 1}, scopes: ['followed']},
    recipeIds: ['hand', 'a'], autoRecipeIds: ['a'], autoRecipeOwners: {a: ['anna']},
  };
  const follows = new Set(['anna']);
  assert.equal(recipeAvailableToUser(topic, 'hand', 'ben', follows), true);
  assert.equal(recipeAvailableToUser(topic, 'a', 'ben', follows), true);
  assert.equal(recipeAvailableToUser(topic, 'a', 'ben', new Set()), false);
  assert.equal(recipeAvailableToUser(topic, 'a', 'ben'), false);
  // own is not part of 'followed': anna herself gets nothing, even if she follows herself
  assert.equal(recipeAvailableToUser(topic, 'a', 'anna', new Set(['anna'])), false);
  const both = {...topic, recipeRule: {lastCooked: {minDays: 1}, scopes: ['own', 'followed']}};
  assert.equal(recipeAvailableToUser(both, 'a', 'anna'), true);
  assert.equal(recipeAvailableToUser(both, 'a', 'ben', follows), true);
  assert.equal(recipeAvailableToUser(both, 'a', 'cara', follows), true);
  assert.equal(recipeAvailableToUser(both, 'a', 'cara'), false);
});

test('ruleActorsOfRecipe: most recent qualifying action decides kind and time', () => {
  const rule = {
    created: {minDays: 0, maxDays: 400}, lastCooked: {minDays: 0, maxDays: 400}, dateMode: 'any',
    scopes: ['followed'],
  };
  const r = recipe({id: 'a', authorId: 'anna'}); // created 2025-10-11
  const cooked = new Map([['anna', NOW - 10 * DAY], ['ben', NOW - 3 * DAY]]);
  assert.deepEqual(ruleActorsOfRecipe(r, rule, cooked, NOW), {
    anna: {kind: 'cooked', ms: NOW - 10 * DAY},
    ben: {kind: 'cooked', ms: NOW - 3 * DAY},
  });
  // author did not cook: falls back to creation
  const created = ruleActorsOfRecipe(r, rule, new Map(), NOW);
  assert.equal(created.anna.kind, 'created');
});

test('buildAttribution: only followed actors, newest first, at most 3, day only', () => {
  const topic = {
    recipeRule: {lastCooked: {minDays: 1}, scopes: ['followed']},
    autoRecipeIds: ['a', 'b'],
    autoRecipeActors: {
      a: {
        u1: {kind: 'cooked', ms: NOW - 5 * DAY}, u2: {kind: 'created', ms: NOW - 1 * DAY},
        u3: {kind: 'cooked', ms: NOW - 3 * DAY}, u4: {kind: 'cooked', ms: NOW - 2 * DAY},
        stranger: {kind: 'cooked', ms: NOW},
      },
      b: {stranger: {kind: 'cooked', ms: NOW}},
    },
  };
  const result = buildAttribution(topic, ['a', 'b', 'hand'], new Set(['u1', 'u2', 'u3', 'u4']));
  assert.deepEqual(Object.keys(result), ['a']);
  assert.deepEqual(result.a.map((x) => x.userId), ['u2', 'u4', 'u3']);
  assert.match(result.a[0].day, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(result.a[0].kind, 'created');
  assert.deepEqual(buildAttribution({...topic, recipeRule: {lastCooked: {minDays: 1}}}, ['a'], new Set(['u1'])), {});
});

test('getProtectedRecipeIds: only kandidat docs whose validity has not run out', () => {
  const now = Date.now();
  const ts = (ms) => ({toMillis: () => ms});
  const ids = getProtectedRecipeIds([
    {recipeID: 'a', flag: 'kandidat', expiresAt: ts(now + DAY)},
    {recipeID: 'b', flag: 'kandidat', expiresAt: ts(now - 1)},
    {recipeID: 'c', flag: 'kandidat', expiresAt: null},
    {recipeID: 'd', flag: 'archiv', expiresAt: ts(now + DAY)},
    {recipeID: 'e', flag: null, expiresAt: null},
  ], now);
  assert.deepEqual(ids.sort(), ['a', 'c']);
});

test('pickRotationRecipeIds: protected recipes stay, free slots are filled', () => {
  const candidates = ['p', 'q', 'r', 's', 't', 'u', 'v'];
  const picked = pickRotationRecipeIds(candidates, ['x', 'y'], ['x'], () => 0.5);
  assert.equal(picked.length, 5);
  assert.equal(picked[0], 'x');
  assert.ok(!picked.includes('y'));
});

test('pickRotationRecipeIds: more than 5 protected recipes are all kept, nothing new', () => {
  const prev = ['a', 'b', 'c', 'd', 'e', 'f'];
  assert.deepEqual(pickRotationRecipeIds(['p', 'q'], prev, prev, () => 0.5), prev);
});

test('pickRotationRecipeIds: protected id that is not on the list is ignored', () => {
  const picked = pickRotationRecipeIds(['p', 'q'], ['a'], ['zzz'], () => 0.5);
  assert.ok(!picked.includes('zzz'));
});

test('pruneExpiredCarriedRecipeIds: expired carried recipes leave the list, valid ones stay', () => {
  const now = Date.now();
  const list = {recipeIds: ['n1', 'old', 'keep'], carriedRecipeIds: ['old', 'keep']};
  const flags = [
    {recipeID: 'keep', flag: 'kandidat', expiresAt: new Date(now + 1000)},
    {recipeID: 'old', flag: 'kandidat', expiresAt: new Date(now - 1000)},
  ];
  assert.deepStrictEqual(pruneExpiredCarriedRecipeIds(list, flags, now),
      {recipeIds: ['n1', 'keep'], carriedRecipeIds: ['keep']});
});

test('pruneExpiredCarriedRecipeIds: nothing to do without carried or expired recipes', () => {
  assert.strictEqual(pruneExpiredCarriedRecipeIds({recipeIds: ['a']}, []), null);
  const flags = [{recipeID: 'a', flag: 'kandidat', expiresAt: null}];
  assert.strictEqual(pruneExpiredCarriedRecipeIds({recipeIds: ['a'], carriedRecipeIds: ['a']}, flags), null);
});

test('pruneStaleRecipeIds: legacy carry-over without carriedRecipeIds and without flag document leaves', () => {
  const list = {recipeIds: ['t1', 't2', 'legacy', 'keep']};
  const topic = {usableRecipeIds: ['t1', 't2', 't3']};
  const now = Date.now();
  const flags = [{recipeID: 'keep', flag: 'kandidat', expiresAt: new Date(now + 1000)}];
  assert.deepStrictEqual(pruneStaleRecipeIds(list, topic, flags, now),
      {recipeIds: ['t1', 't2', 'keep'], carriedRecipeIds: ['keep']});
});

test('pruneStaleRecipeIds: expired flag outside the topic leaves, topic recipes stay despite expired flag', () => {
  const now = Date.now();
  const list = {recipeIds: ['t1', 'old'], carriedRecipeIds: ['old']};
  const flags = [
    {recipeID: 'old', flag: 'kandidat', expiresAt: new Date(now - 1000)},
    {recipeID: 't1', flag: 'kandidat', expiresAt: new Date(now - 1000)},
  ];
  assert.deepStrictEqual(pruneStaleRecipeIds(list, {usableRecipeIds: ['t1']}, flags, now),
      {recipeIds: ['t1'], carriedRecipeIds: []});
});

test('pruneStaleRecipeIds: recipes the rotation drew stay when the rule no longer matches them (Fehler B)', () => {
  // Drawn yesterday as "cooked exactly 365 days ago"; today the rule matches other recipes.
  const list = {themeId: 't1', recipeIds: ['d1', 'd2', 'keep'], rotationRecipeIds: ['d1', 'd2'],
    carriedRecipeIds: ['keep']};
  const now = Date.now();
  const flags = [{recipeID: 'keep', flag: 'kandidat', expiresAt: new Date(now + 1000)}];
  assert.strictEqual(pruneStaleRecipeIds(list, {id: 't1', usableRecipeIds: ['n1', 'n2']}, flags, now), null);
  // A running topic without any match today leaves the list as it is, too.
  assert.strictEqual(pruneStaleRecipeIds(list, {id: 't1', usableRecipeIds: []}, flags, now), null);
});

test('pruneStaleRecipeIds: a drawn recipe with a flag is not carried; one that was deleted leaves', () => {
  const now = Date.now();
  const flags = [{recipeID: 'd1', flag: 'kandidat', expiresAt: new Date(now + 1000)}];
  const list = {themeId: 't1', recipeIds: ['d1', 'd2'], rotationRecipeIds: ['d1', 'd2'], carriedRecipeIds: []};
  const topic = {id: 't1', usableRecipeIds: ['n1']};
  assert.strictEqual(pruneStaleRecipeIds(list, topic, flags, now), null);
  assert.deepStrictEqual(pruneStaleRecipeIds(list, topic, [], now, (id) => id !== 'd2'),
      {recipeIds: ['d1'], carriedRecipeIds: []});
});

test('pruneStaleRecipeIds: a list rotated before rotationRecipeIds keeps what it drew (recipeIds minus carried)', () => {
  const now = Date.now();
  const flags = [{recipeID: 'keep', flag: 'kandidat', expiresAt: new Date(now + 1000)}];
  const list = {themeId: 't1', recipeIds: ['d1', 'd2', 'keep'], carriedRecipeIds: ['keep']};
  assert.strictEqual(pruneStaleRecipeIds(list, {id: 't1', usableRecipeIds: ['n1']}, flags, now), null);
  // Its carried recipe still leaves once the flag has expired.
  assert.deepStrictEqual(pruneStaleRecipeIds(list, {id: 't1', usableRecipeIds: ['n1']}, [], now),
      {recipeIds: ['d1', 'd2'], carriedRecipeIds: []});
});

test('pruneStaleRecipeIds: drawn recipes of another topic do not count', () => {
  // rotationRecipeIds belong to the topic named in themeId only.
  const list = {themeId: 'alt', recipeIds: ['d1', 't1'], rotationRecipeIds: ['d1']};
  assert.deepStrictEqual(pruneStaleRecipeIds(list, {id: 't1', usableRecipeIds: ['t1']}, []),
      {recipeIds: ['t1'], carriedRecipeIds: []});
});

test('pruneStaleRecipeIds: nothing to do when the list matches, or the topic is unknown', () => {
  assert.strictEqual(pruneStaleRecipeIds({recipeIds: ['t1']}, {usableRecipeIds: ['t1']}, []), null);
  assert.strictEqual(pruneStaleRecipeIds({recipeIds: ['x']}, null, []), null);
});
