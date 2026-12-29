/**
 * Weekly rotation of the personal "Für dich entdeckt" lists.
 *
 * Every list carrying systemKey 'fuerDichEntdeckt' (see
 * src/utils/fuerDichEntdeckt.js) gets, once a week, all of its recipes
 * removed and RECIPES_PER_ROTATION new ones for a current theme assigned.
 *
 * Themes are maintained by admins in Settings (collection `discoverTopics`,
 * see src/utils/discoverTopics.js): rubrik (-> themeLabel), beschreibung
 * (-> list description / tile title), relevante Rezepte (recipeIds) and an
 * optional yearly period (periodStart / periodEnd as 'MM-DD'; may wrap over
 * New Year; both empty = all year). Only topics whose period contains today
 * and that have at least one usable recipe take part in the rotation.
 * `displayDays` of a topic sets how long it stays on a list (default 7 days).
 * `recipeRule` additionally selects recipes by ingredientID, meal category,
 * cuisine, cooking time, number of ingredients, title, own photo, creation
 * date and last cook date (see normalizeRecipeRule, matchesRecipeRule); rule
 * matches are written into the topic's `recipeIds` like hand-picked recipes (see
 * mergeRuleMatches; `autoRecipeIds` marks the ones the rule added). The search runs
 * nightly at 03:30 (refreshDiscoverTopicRuleMatches in index.js, stores
 * `ruleMatchedFor`); the rotation at 04:00 re-runs it for rules changed since.
 * `rotatedAt` on the list document is the clock: a list without it (freshly
 * created) is rotated on the next run, otherwise once the topic's display
 * duration has passed. A list without `themeId` is also due, so a list rotated by an
 * older version switches to the topics on the next run.
 *
 * Recipes with a still valid recipeSwipeFlags 'kandidat' of the list (flag
 * 'kandidat', expiresAt in the future or empty) are not removed by the rotation
 * (getProtectedRecipeIds / pickRotationRecipeIds); they take slots of the 5.
 * Those kept only for their flag are remembered in the list's `carriedRecipeIds`;
 * the daily run removes them from the list once the flag has expired
 * (pruneExpiredCarriedRecipeIds), so they do not fall back into the swipe stack.
 *
 * Pure functions only - the scheduled function in index.js does the I/O.
 */

const {anzahlOhneUeberschriften} = require('./shared/rezeptUeberschriften');
const {pruefeWeinprofilWerte} = require('./shared/weinprofil');

const SYSTEM_KEY = 'fuerDichEntdeckt';
const RECIPES_PER_ROTATION = 5;

// Run is daily; a half-day tolerance keeps "every 7 days" from drifting to 8.
const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_DISPLAY_DAYS = 7;
const RUN_TOLERANCE_MS = 12 * 60 * 60 * 1000;
const ROTATION_INTERVAL_MS = DEFAULT_DISPLAY_DAYS * DAY_MS - RUN_TOLERANCE_MS;

/** Display duration in whole days (>= 1); anything else falls back to 7. */
const getDisplayDays = (topic) => {
  const days = Number(topic && topic.displayDays);
  return Number.isInteger(days) && days >= 1 ? days : DEFAULT_DISPLAY_DAYS;
};

const TIME_ZONE = 'Europe/Berlin';

const toMillis = (value) => {
  if (!value) return null;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (value instanceof Date) return value.getTime();
  return typeof value === 'number' ? value : null;
};

// ISO 8601 as written by toISOString() and the old date import ("2020-11-13T00:00:00.000Z"),
// also without time or with an offset. Other text is not guessed at: Date.parse would
// accept engine-specific formats such as "Nov 13 2020".
const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})?)?$/;

/**
 * A recipe's `createdAt` in ms: Firestore Timestamp, Date, number or ISO text
 * (115 of 277 recipes on 16.12.2026 carry ISO text, which the recipe form still
 * writes for new versions). Invalid or other text gives null. Only for createdAt:
 * rotatedAt and expiresAt are always Timestamps and keep using toMillis.
 */
const createdAtMillis = (value) => {
  if (typeof value !== 'string') return toMillis(value);
  const text = value.trim();
  if (!ISO_DATE.test(text)) return null;
  const ms = Date.parse(text);
  return Number.isNaN(ms) ? null : ms;
};

/**
 * @param {Object} list
 * @param {number} [now]
 * @param {Array<Object>|null} [runningTopics] - topics a list may keep showing
 *   (see getRunningTopics). When given, a list whose current topic (`themeId`)
 *   is no longer among them is due early, so a paused or expired topic does not
 *   linger for the rest of the week. A topic without matches today is still
 *   running: its lists keep their recipes until the display duration ends.
 */
const isRotationDue = (list, now = Date.now(), runningTopics = null) => {
  if (!list || list.systemKey !== SYSTEM_KEY) return false;
  // Lists rotated before topics existed (no themeId) switch over on the next
  // run instead of waiting out the week.
  if (!list.themeId) return true;
  if (runningTopics && !runningTopics.some((topic) => topic.id === list.themeId)) return true;
  const last = toMillis(list.rotatedAt);
  if (last === null) return true;
  const topic = runningTopics && runningTopics.find((t) => t.id === list.themeId);
  const interval = topic ? getDisplayDays(topic) * DAY_MS - RUN_TOLERANCE_MS : ROTATION_INTERVAL_MS;
  return now - last >= interval;
};

/** 'MM-DD' of the given moment in the app's time zone. */
const monthDayOf = (now = Date.now()) => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE, month: '2-digit', day: '2-digit',
  }).formatToParts(new Date(now));
  const get = (type) => parts.find((p) => p.type === type).value;
  return `${get('month')}-${get('day')}`;
};

/** Month (1-12) of the given moment in the app's time zone. */
const monthOf = (now = Date.now()) => Number(monthDayOf(now).slice(0, 2));

const MONTH_DAY = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/**
 * Whether `now` lies in the topic's yearly period. Both bounds are inclusive;
 * start > end means the period wraps over New Year (e.g. 12-15 .. 01-06).
 * No period (both empty) = all year; a half-set or malformed period never
 * matches, so a topic that is not finished cannot slip into the rotation.
 */
const isTopicInPeriod = (topic, now = Date.now()) => {
  const start = topic.periodStart || '';
  const end = topic.periodEnd || '';
  if (!start && !end) return true;
  if (!MONTH_DAY.test(start) || !MONTH_DAY.test(end)) return false;
  const today = monthDayOf(now);
  return start <= end ?
    today >= start && today <= end :
    today >= start || today <= end;
};

// NFC: "ü" typed on macOS/iOS or imported can be a decomposed u + U+0308,
// which would not equal the composed character from the settings lists.
const norm = (value) => String(value || '').normalize('NFC').trim().toLowerCase();

const toList = (value) => [...new Set((Array.isArray(value) ? value : value ? [value] : [])
    .map(norm).filter(Boolean))];

const cleanFilter = (filter) => ({
  include: toList(filter && filter.include),
  exclude: toList(filter && filter.exclude),
});

// Whole number >= 0, or null for empty / not a number.
const toBound = (v) => (v === '' || v === null || v === undefined || !Number.isFinite(Number(v)) ?
  null : Math.max(0, Math.floor(Number(v))));

const cleanRange = (range) => ({minDays: toBound(range && range.minDays), maxDays: toBound(range && range.maxDays)});

const cleanBounds = (bounds) => ({min: toBound(bounds && bounds.min), max: toBound(bounds && bounds.max)});

const cleanLastCooked = (range) => ({...cleanRange(range), includeNever: Boolean(range && range.includeNever === true)});

// Schärfe of the wine profile runs 0-3; "at least 0" would only ask for a profile.
const SPICE_LEVELS = [1, 2, 3];
const cleanSpice = (value) => {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const n = Number(value);
  return String(value).trim() !== '' && SPICE_LEVELS.includes(n) ? n : null;
};

const cleanTasteProfile = (profile) => ({
  mainIngredient: cleanFilter(profile && profile.mainIngredient),
  preparation: cleanFilter(profile && profile.preparation),
  minSpice: cleanSpice(profile && profile.minSpice),
});

const SCOPES = ['own', 'followed'];
const MAX_ATTRIBUTION_ACTORS = 3;

const normalizeScopes = (rule) => {
  const raw = rule && Array.isArray(rule.scopes) ? rule.scopes :
    rule && rule.dateScope === 'own' ? ['own'] : [];
  const picked = SCOPES.filter((scope) => raw.includes(scope));
  return picked.length > 0 ? picked : ['all'];
};

/**
 * Normalised copy of a topic's `recipeRule`:
 *   ingredientIds / mealCategories / cuisines: {include: [], exclude: []}
 *     include = recipe has at least one of them, exclude = recipe has none
 *   created / lastCooked: {minDays, maxDays} = age in whole calendar days,
 *     both bounds inclusive, either may be null (open); minDays === maxDays
 *     is "exactly that many days ago". A recipe never cooked has no age and
 *     fails a lastCooked bound.
 *   lastCooked.includeNever: true = a recipe nobody has cooked (scope 'own':
 *     the user has not cooked) also fulfils "Zuletzt gekocht"; without days it
 *     is the only way to fulfil it ("nie gekocht").
 *   dateMode: 'all' (default) = both date conditions must hold, 'any' = one
 *     is enough ("cooked or created exactly a year ago").
 *   cookingTime: {min, max} = recipe.kochdauer in minutes, both bounds
 *     inclusive, either may be null (open).
 *   ingredientCount: {min, max} = number of ingredients without headings.
 *   titleContains: {include, exclude} = parts of the (original) title;
 *     include = the title contains at least one of them, exclude = none.
 *   ownPhoto: true = the recipe's default image is an uploaded photo, not a
 *     category image (see hasOwnPhoto).
 *   inSeason: true = at least one ingredient is in its main season this
 *     month, as "Saisonale Rezepte" on the start page (see isInSeason).
 *   tasteProfile: the dish profile of the wine pairing (recipe.weinprofil):
 *     mainIngredient / preparation {include, exclude} = values of
 *     hauptkomponente / zubereitung (functions/shared/weinprofil.js), minSpice
 *     1-3 = komponenten.schaerfe at least. Any valid profile counts, also one
 *     whose inputHash no longer fits the recipe.
 *     For these six a recipe without the value (no cooking time, no
 *     ingredients, no title, no image, no ingredient with an ID, no valid
 *     profile) fails the condition, also an exclude.
 *   scopes: ['all'] (default, exclusive) = the date conditions look at
 *     anybody's actions. 'own' and 'followed' can be combined: every user is
 *     judged by the actor's own actions - "created" needs recipe.authorId ===
 *     actor, "lastCooked" uses that actor's cook dates. All recipes stay in
 *     the topic, but only users who are the actor ('own') or follow the actor
 *     ('followed', accepted follow) get them handed out (see
 *     recipeAvailableToUser). Legacy `dateScope: 'own'` reads as ['own'].
 */
const normalizeRecipeRule = (rule) => ({
  ingredientIds: cleanFilter(rule && rule.ingredientIds),
  mealCategories: cleanFilter(rule && rule.mealCategories),
  cuisines: cleanFilter(rule && rule.cuisines),
  cookingTime: cleanBounds(rule && rule.cookingTime),
  ingredientCount: cleanBounds(rule && rule.ingredientCount),
  titleContains: cleanFilter(rule && rule.titleContains),
  ownPhoto: Boolean(rule && rule.ownPhoto === true),
  inSeason: Boolean(rule && rule.inSeason === true),
  tasteProfile: cleanTasteProfile(rule && rule.tasteProfile),
  created: cleanRange(rule && rule.created),
  lastCooked: cleanLastCooked(rule && rule.lastCooked),
  dateMode: rule && rule.dateMode === 'any' ? 'any' : 'all',
  scopes: normalizeScopes(rule),
});

const filterActive = (f) => f.include.length > 0 || f.exclude.length > 0;
const rangeActive = (r) => r.minDays !== null || r.maxDays !== null;
const boundsActive = (b) => b.min !== null || b.max !== null;
const lastCookedActive = (lc) => rangeActive(lc) || lc.includeNever;
const tasteProfileActive = (tp) => filterActive(tp.mainIngredient) || filterActive(tp.preparation) ||
  tp.minSpice !== null;

const hasRecipeRule = (rule) => {
  const r = normalizeRecipeRule(rule);
  return filterActive(r.ingredientIds) || filterActive(r.mealCategories) ||
    filterActive(r.cuisines) || boundsActive(r.cookingTime) || boundsActive(r.ingredientCount) ||
    filterActive(r.titleContains) || r.ownPhoto || r.inSeason || tasteProfileActive(r.tasteProfile) ||
    rangeActive(r.created) || lastCookedActive(r.lastCooked);
};

const recipeIngredientIds = (recipe) => (Array.isArray(recipe.ingredients) ? recipe.ingredients : [])
    .map((item) => (item && typeof item === 'object' ? norm(item.ingredientID || item.ingredientId) : ''))
    .filter(Boolean);

const passesFilter = (filter, values) => {
  const set = new Set(values);
  if (filter.include.length > 0 && !filter.include.some((v) => set.has(v))) return false;
  return !filter.exclude.some((v) => set.has(v));
};

/** Calendar day number (days since epoch) of a moment in the app's time zone. */
const dayNumber = (ms) => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date(ms));
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  return Math.round(Date.UTC(get('year'), get('month') - 1, get('day')) / DAY_MS);
};

const inAgeRange = (range, thenMs, now) => {
  if (thenMs === null) return false;
  const age = dayNumber(now) - dayNumber(thenMs);
  return (range.minDays === null || age >= range.minDays) &&
    (range.maxDays === null || age <= range.maxDays);
};

/** A positive number (also as numeric text), else null. */
const positiveNumber = (value) => {
  const n = typeof value === 'number' ? value :
    typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** Cooking time in minutes; 0, negative or not a number counts as missing. */
const cookingMinutes = (recipe) => positiveNumber(recipe.kochdauer);

/** Number of ingredients without headings; none counts as missing. */
const ingredientCount = (recipe) => anzahlOhneUeberschriften(recipe.ingredients, 'ingredient') || null;

/** A missing value fails an active bound. */
const inBounds = (bounds, value) => {
  if (!boundsActive(bounds)) return true;
  if (value === null) return false;
  return (bounds.min === null || value >= bounds.min) && (bounds.max === null || value <= bounds.max);
};

/** Parts of the title (compared via norm); a recipe without title fails an active filter. */
const passesTitle = (filter, title) => {
  if (!filterActive(filter)) return true;
  const text = norm(title);
  if (!text) return false;
  if (filter.include.length > 0 && !filter.include.some((part) => text.includes(part))) return false;
  return !filter.exclude.some((part) => text.includes(part));
};

/**
 * Default image of a recipe, as the app shows it (getRecipeDefaultImage in
 * src/utils/imageUtils.js): the image flagged isDefault, else the first one,
 * else the legacy `image` field.
 */
const recipeDefaultImage = (recipe) => {
  if (Array.isArray(recipe.images) && recipe.images.length > 0) {
    const image = recipe.images.find((img) => img && img.isDefault) || recipe.images[0];
    return image && typeof image.url === 'string' ? image.url.trim() : '';
  }
  return typeof recipe.image === 'string' ? recipe.image.trim() : '';
};

const HTTP_URL = /^https?:\/\//i;

/**
 * Whether a recipe shows its own photo: the default image is an http(s) URL
 * (an upload in Storage) that is not one of the category images. Embedded
 * data: images are category images copied into the recipe and never count.
 * @param {Object} recipe
 * @param {Set<string>} [categoryImages] - image URLs of `categoryImages`
 */
const hasOwnPhoto = (recipe, categoryImages = new Set()) => {
  const url = recipeDefaultImage(recipe);
  return HTTP_URL.test(url) && !categoryImages.has(url);
};

/**
 * Ingredients as the start page reads them for "Saisonale Rezepte"
 * (getRecipeIngredients in src/utils/recipeSortIndex.js): plain strings and
 * entries of type 'ingredient' with a text; headings and entries without a
 * type are left out.
 */
const seasonIngredientItems = (recipe) => {
  const raw = recipe.ingredients || recipe.zutaten || [];
  return (Array.isArray(raw) ? raw : [])
      .filter((item) => typeof item === 'string' || (item && item.type === 'ingredient'))
      .map((item) => (typeof item === 'string' ?
        {text: item, ingredientID: undefined} :
        {text: item.text || '', ingredientID: item.ingredientID || undefined}))
      .filter((item) => item.text);
};

const seasonFamily = (value) => String(value || '').trim().toLowerCase();

/**
 * IDs of the ingredients in their main season in `month`, by the start page's
 * definition (hasHauptsaisonIngredient in src/utils/recipeSortIndex.js): the
 * nutrition reference is season-relevant and its seasonalFamily names an
 * active season matrix entry (case and outer spaces ignored) whose
 * mainSeasonMonths contain the month. No minimum seasonScore, secondary
 * season does not count. For a duplicate ingredientID the first row counts.
 * @param {Array<Object>} entries - seasonMatrix entries
 * @param {number} month - 1-12
 * @param {Array<Object>} references - nutritionReferences rows ({ingredientID, seasonRelevant, seasonalFamily})
 * @return {Set<string>}
 */
const seasonIngredientIdsOf = (entries, month, references) => {
  const families = new Set((Array.isArray(entries) ? entries : [])
      .filter((e) => e && e.isActive !== false && Array.isArray(e.mainSeasonMonths) &&
        e.mainSeasonMonths.includes(month))
      .map((e) => seasonFamily(e.name))
      .filter(Boolean));
  const ids = new Set();
  const seen = new Set();
  (Array.isArray(references) ? references : []).forEach((ref) => {
    const id = String((ref && ref.ingredientID) || '').trim();
    if (!id || seen.has(id)) return;
    seen.add(id);
    const family = seasonFamily(ref.seasonalFamily);
    if (ref.seasonRelevant === true && family && families.has(family)) ids.add(id);
  });
  return ids;
};

/**
 * Whether at least one ingredient of the recipe is in its main season (see
 * seasonIngredientIdsOf). Ingredients without an ID never count.
 * @param {Object} recipe
 * @param {Set<string>} [seasonIngredientIds]
 */
const isInSeason = (recipe, seasonIngredientIds = new Set()) =>
  seasonIngredientItems(recipe).some((item) => item.ingredientID && seasonIngredientIds.has(item.ingredientID));

/**
 * Taste profile criteria. The profile is the one the wine pairing stored; it is
 * never generated here. A recipe without a valid profile fails every active
 * criterion, also an exclude.
 * @param {Object} tp - normalised rule.tasteProfile
 * @param {Object} recipe
 */
const passesTasteProfile = (tp, recipe) => {
  if (!tasteProfileActive(tp)) return true;
  const profile = pruefeWeinprofilWerte(recipe.weinprofil);
  if (!profile) return false;
  return passesFilter(tp.mainIngredient, [profile.hauptkomponente]) &&
    passesFilter(tp.preparation, [profile.zubereitung]) &&
    (tp.minSpice === null || profile.komponenten.schaerfe >= tp.minSpice);
};

/**
 * Content criteria (ingredient, category, cuisine, cooking time, number of
 * ingredients, title, own photo, in season, taste profile) - independent of
 * any user.
 * @param {Object} recipe
 * @param {Object} r - normalised rule
 * @param {{categoryImages?: Set<string>, seasonIngredientIds?: Set<string>}} [context] - extra data some criteria need
 */
const matchesContentFilters = (recipe, r, context = {}) =>
  passesFilter(r.ingredientIds, recipeIngredientIds(recipe)) &&
  passesFilter(r.mealCategories, toList(recipe.speisekategorie)) &&
  passesFilter(r.cuisines, toList(recipe.kulinarik)) &&
  inBounds(r.cookingTime, cookingMinutes(recipe)) &&
  inBounds(r.ingredientCount, ingredientCount(recipe)) &&
  passesTitle(r.titleContains, recipe.title) &&
  (!r.ownPhoto || hasOwnPhoto(recipe, context.categoryImages)) &&
  (!r.inSeason || isInSeason(recipe, context.seasonIngredientIds)) &&
  passesTasteProfile(r.tasteProfile, recipe);

/** Whether the rule needs the category images (see hasOwnPhoto). */
const usesCategoryImages = (rule) => normalizeRecipeRule(rule).ownPhoto;

/** Whether the rule needs the season matrix and the nutrition references (see isInSeason). */
const usesSeasonData = (rule) => normalizeRecipeRule(rule).inSeason;

/**
 * "Zuletzt gekocht": cooked within the range, or - with includeNever - never
 * cooked (no cook date at all). includeNever without days: only never cooked.
 */
const cookedOk = (lastCooked, lastCookedMs, now) =>
  (rangeActive(lastCooked) && inAgeRange(lastCooked, lastCookedMs, now)) ||
  (lastCooked.includeNever && lastCookedMs === null);

/**
 * Date criteria for one recipe. `createdOk` lets the caller veto the "created"
 * condition (scope 'own': the user must be the author).
 */
const matchesDateCriteria = (recipe, r, lastCookedMs, now, createdOk = true) => {
  const checks = [];
  if (rangeActive(r.created)) {
    checks.push(createdOk && inAgeRange(r.created, createdAtMillis(recipe.createdAt), now));
  }
  if (lastCookedActive(r.lastCooked)) checks.push(cookedOk(r.lastCooked, lastCookedMs, now));
  if (checks.length === 0) return true;
  return r.dateMode === 'any' ? checks.some(Boolean) : checks.every(Boolean);
};

/** Whether the rule's date conditions are judged per actor (needs a date range to matter). */
const isActorScoped = (rule) => {
  const r = normalizeRecipeRule(rule);
  return !r.scopes.includes('all') && (rangeActive(r.created) || lastCookedActive(r.lastCooked));
};

/** Whether recipes of the rule are also handed out to the followers of the actors. */
const usesFollowedScope = (rule) => isActorScoped(rule) && normalizeRecipeRule(rule).scopes.includes('followed');

/**
 * Whether the rule hands out "never cooked" recipes under scope 'own': the
 * rotation then needs the list owner's cook dates (see recipeAvailableToUser).
 */
const usesOwnNeverCooked = (rule) => {
  const r = normalizeRecipeRule(rule);
  return isActorScoped(rule) && r.scopes.includes('own') && r.lastCooked.includeNever;
};

/**
 * Whether a recipe satisfies a topic's rule. Different criteria combine with
 * AND (date criteria per `dateMode`). An empty rule matches nothing, so a
 * topic without rule only uses its hand-picked recipes.
 * @param {Object} recipe
 * @param {Object} rule - raw `recipeRule`
 * @param {number|null} lastCookedMs - latest cook date of the recipe, if any
 * @param {number} [now]
 * @param {{categoryImages?: Set<string>}} [context] - see matchesContentFilters
 */
const matchesRecipeRule = (recipe, rule, lastCookedMs = null, now = Date.now(), context = {}) => {
  if (!hasRecipeRule(rule)) return false;
  const r = normalizeRecipeRule(rule);
  return matchesContentFilters(recipe, r, context) && matchesDateCriteria(recipe, r, lastCookedMs, now);
};

/**
 * Scopes 'own' / 'followed': the actors for whom a recipe satisfies the rule -
 * the author counts for "created", each cook-date owner for "lastCooked". Each
 * actor carries their most recent qualifying action ({kind, ms}).
 * @param {Object} recipe
 * @param {Object} rule - raw `recipeRule`
 * @param {Map<string, number>} lastCookedByUser - userId -> latest cook date (ms) of this recipe
 * @param {number} [now]
 * @param {{categoryImages?: Set<string>}} [context] - see matchesContentFilters
 * @return {Object<string, {kind: string, ms: number}>} userId -> action
 */
const ruleActorsOfRecipe = (recipe, rule, lastCookedByUser = new Map(), now = Date.now(), context = {}) => {
  const r = normalizeRecipeRule(rule);
  const actors = {};
  if (!hasRecipeRule(rule) || !matchesContentFilters(recipe, r, context)) return actors;
  const candidates = new Set(lastCookedByUser.keys());
  if (recipe.authorId) candidates.add(recipe.authorId);
  const createdMs = createdAtMillis(recipe.createdAt);
  candidates.forEach((userId) => {
    const isAuthor = recipe.authorId === userId;
    const cookedMs = lastCookedByUser.get(userId) ?? null;
    if (!matchesDateCriteria(recipe, r, cookedMs, now, isAuthor)) return;
    const actions = [];
    if (rangeActive(r.lastCooked) && inAgeRange(r.lastCooked, cookedMs, now)) {
      actions.push({kind: 'cooked', ms: cookedMs});
    }
    if (isAuthor && rangeActive(r.created) && inAgeRange(r.created, createdMs, now)) {
      actions.push({kind: 'created', ms: createdMs});
    }
    if (actions.length > 0) actors[userId] = actions.sort((a, b) => b.ms - a.ms)[0];
  });
  return actors;
};

/** The user IDs of ruleActorsOfRecipe. */
const ruleOwnersOfRecipe = (recipe, rule, lastCookedByUser = new Map(), now = Date.now()) =>
  Object.keys(ruleActorsOfRecipe(recipe, rule, lastCookedByUser, now));

/**
 * Writes the rule matches into the topic's `recipeIds`, like hand-picked
 * recipes. `autoRecipeIds` remembers which entries the rule added (and did not
 * already exist as hand-picked), so a later run can drop those that no longer
 * match without touching the hand-picked ones. An empty `matches` list (rule
 * removed) removes all earlier automatic entries.
 * @param {Object} topic
 * @param {string[]} matches - recipe IDs matching the rule now
 * @return {{recipeIds: string[], autoRecipeIds: string[]}}
 */
const mergeRuleMatches = (topic, matches) => {
  const previousAuto = new Set(Array.isArray(topic.autoRecipeIds) ? topic.autoRecipeIds : []);
  const manual = (Array.isArray(topic.recipeIds) ? topic.recipeIds : [])
      .filter((id) => !previousAuto.has(id));
  const manualSet = new Set(manual);
  const added = [...new Set(matches)].filter((id) => !manualSet.has(id));
  return {recipeIds: [...manual, ...added], autoRecipeIds: added};
};

/** Stable key of a rule; stored next to its matches to detect stale results. */
const ruleKey = (rule) => JSON.stringify(normalizeRecipeRule(rule));

/**
 * Nightly rule search: IDs of all recipes matching the rule (visibility is
 * irrelevant here, see isAssignable / isVisibleToUser). With scope 'own' or
 * 'followed' a recipe matches when at least one actor qualifies;
 * computeRuleResult also returns those users per recipe (`owners`) and their
 * actions (`actors`, see ruleActorsOfRecipe).
 * @param {Object} rule - raw `recipeRule`
 * @param {Array<Object>} recipes
 * @param {Map<string, number>} lastCookedByRecipe - recipeId -> latest cook date (ms)
 * @param {number} [now]
 * @param {Map<string, Map<string, number>>} [lastCookedByUser] - recipeId -> userId -> latest cook date (ms)
 * @param {{categoryImages?: Set<string>}} [context] - see matchesContentFilters
 * @return {string[]}
 */
const computeRuleMatches = (rule, recipes, lastCookedByRecipe = new Map(), now = Date.now(),
    lastCookedByUser = new Map(), context = {}) =>
  computeRuleResult(rule, recipes, lastCookedByRecipe, now, lastCookedByUser, context).matches;

const computeRuleResult = (rule, recipes, lastCookedByRecipe = new Map(), now = Date.now(),
    lastCookedByUser = new Map(), context = {}) => {
  const assignable = recipes.filter(isAssignable);
  if (!isActorScoped(rule)) {
    return {
      matches: assignable
          .filter((r) => matchesRecipeRule(r, rule, lastCookedByRecipe.get(r.id) ?? null, now, context))
          .map((r) => r.id),
      owners: {},
      actors: {},
      uncooked: [],
    };
  }
  const r = normalizeRecipeRule(rule);
  // "Never cooked" under scope 'own' cannot be listed per user: everybody who
  // has not cooked the recipe qualifies. Such recipes are collected here and
  // checked against the list owner's cook dates at rotation.
  const neverForOwn = r.scopes.includes('own') && r.lastCooked.includeNever;
  const owners = {};
  const actors = {};
  const uncooked = new Set();
  assignable.forEach((recipe) => {
    const found = ruleActorsOfRecipe(recipe, rule, lastCookedByUser.get(recipe.id) || new Map(), now, context);
    const users = Object.keys(found);
    if (users.length > 0) {
      owners[recipe.id] = users.sort();
      actors[recipe.id] = found;
    }
    // A user who neither cooked nor wrote the recipe (no cook date, not the author).
    if (neverForOwn && matchesContentFilters(recipe, r, context) && matchesDateCriteria(recipe, r, null, now, false)) {
      uncooked.add(recipe.id);
    }
  });
  return {
    matches: assignable.map((recipe) => recipe.id).filter((id) => owners[id] || uncooked.has(id)),
    owners,
    actors,
    uncooked: [...uncooked],
  };
};

/**
 * Whether a topic's recipe may be handed to this user. Hand-picked recipes (and
 * every recipe of a rule with scope 'all') are for everybody; a recipe the rule
 * added under scope 'own' only goes to the users in `autoRecipeOwners` - or,
 * if it is in `autoRecipeUncooked` ("never cooked"), to every user who has
 * never cooked it; under 'followed' also to those who follow one of the owners.
 * @param {Object} topic
 * @param {string} recipeId
 * @param {string} userId
 * @param {Set<string>} [followedIds] - users this user follows (accepted)
 * @param {Set<string>|null} [cookedIds] - recipes this user has ever cooked;
 *   null = unknown, then no recipe is handed out as "never cooked"
 */
const recipeAvailableToUser = (topic, recipeId, userId, followedIds = new Set(), cookedIds = null) => {
  if (!isActorScoped(topic.recipeRule)) return true;
  const auto = Array.isArray(topic.autoRecipeIds) ? topic.autoRecipeIds : [];
  if (!auto.includes(recipeId)) return true;
  const owners = (topic.autoRecipeOwners && topic.autoRecipeOwners[recipeId]) || [];
  const {scopes} = normalizeRecipeRule(topic.recipeRule);
  if (scopes.includes('own')) {
    if (owners.includes(userId)) return true;
    const uncooked = Array.isArray(topic.autoRecipeUncooked) ? topic.autoRecipeUncooked : [];
    if (cookedIds && uncooked.includes(recipeId) && !cookedIds.has(recipeId)) return true;
  }
  return scopes.includes('followed') && owners.some((id) => id !== userId && followedIds.has(id));
};

/** Calendar day ('YYYY-MM-DD') of a moment in the app's time zone. */
const dayKey = (ms) => new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date(ms));

/**
 * Who stands behind the recipes of a list under a 'followed' topic (private
 * attribution document of the list's owner): per recipe the followed actors,
 * newest first, at most 3, with the day only. Recipes without followed actors
 * are left out.
 * @param {Object} topic - with `autoRecipeIds` and `autoRecipeActors`
 * @param {string[]} recipeIds - the list's recipes
 * @param {Set<string>} followedIds
 * @return {Object<string, Array<{userId: string, kind: string, day: string}>>}
 */
const buildAttribution = (topic, recipeIds, followedIds) => {
  const result = {};
  if (!usesFollowedScope(topic.recipeRule)) return result;
  const auto = new Set(Array.isArray(topic.autoRecipeIds) ? topic.autoRecipeIds : []);
  recipeIds.forEach((id) => {
    const actors = auto.has(id) && topic.autoRecipeActors && topic.autoRecipeActors[id];
    if (!actors) return;
    const list = Object.entries(actors)
        .filter(([userId, a]) => followedIds.has(userId) && a && Number.isFinite(a.ms))
        .sort((a, b) => b[1].ms - a[1].ms)
        .slice(0, MAX_ATTRIBUTION_ACTORS)
        .map(([userId, a]) => ({userId, kind: a.kind, day: dayKey(a.ms)}));
    if (list.length > 0) result[id] = list;
  });
  return result;
};

/**
 * Topics that are running right now: enabled and in period, whether or not
 * they have a recipe today. A list keeps its topic and recipes while the topic
 * runs (see isRotationDue, pruneStaleRecipeIds). Each result carries the usable
 * recipe IDs: the topic's `recipeIds` (hand-picked plus those the rule added)
 * that exist and are no pending import; possibly none.
 */
const getRunningTopics = (topics, recipes, now = Date.now()) => {
  const visible = new Set(recipes.filter(isAssignable).map((r) => r.id));
  return (topics || [])
      .filter((topic) => topic && topic.isActive !== false && isTopicInPeriod(topic, now))
      .map((topic) => {
        // Rule matches are already part of recipeIds (see mergeRuleMatches).
        const picked = (Array.isArray(topic.recipeIds) ? topic.recipeIds : [])
            .filter((id) => visible.has(id));
        return {...topic, usableRecipeIds: [...new Set(picked)]};
      });
};

/**
 * Topics that may be rotated in right now: running (see getRunningTopics) and
 * with at least one recipe assigned to them (visibility is NOT checked here -
 * it depends on the user, see isVisibleToUser).
 */
const getActiveTopics = (topics, recipes, now = Date.now()) =>
  getRunningTopics(topics, recipes, now).filter((topic) => topic.usableRecipeIds.length > 0);

/**
 * Why a topic is not part of the rotation (for the log): inactive, outside its
 * period, no recipes, or recipes that do not exist / are pending imports. Call only for topics that getActiveTopics dropped.
 */
const explainTopicExclusion = (topic, recipes, now = Date.now()) => {
  if (topic.isActive === false) return 'inactive';
  if (!isTopicInPeriod(topic, now)) return `outside period ${topic.periodStart || '?'}..${topic.periodEnd || '?'}`;
  const visible = new Set(recipes.filter(isAssignable).map((r) => r.id));
  const picked = Array.isArray(topic.recipeIds) ? topic.recipeIds : [];
  const ruled = hasRecipeRule(topic.recipeRule);
  if (picked.length === 0 && !ruled) return 'no recipeIds and no recipeRule';
  const parts = [];
  if (picked.length > 0) {
    parts.push(`${picked.filter((id) => visible.has(id)).length}/${picked.length} hand-picked recipes exist`);
  }
  if (ruled) parts.push('rule set, but no matching recipe');
  return parts.join(', ');
};

/**
 * Draws one topic at random. The list's previous topic is skipped when there
 * is an alternative, so consecutive weeks differ.
 * @return {Object|null}
 */
const pickTopic = (activeTopics, previousTopicId = null, random = Math.random) => {
  if (activeTopics.length === 0) return null;
  const others = activeTopics.filter((t) => t.id !== previousTopicId);
  const pool = others.length > 0 ? others : activeTopics;
  return pool[Math.floor(random() * pool.length)];
};

/**
 * Recipes that may be assigned to a topic: everything except pending imports.
 * Public/private/group status is deliberately ignored here.
 */
const isAssignable = (recipe) => Boolean(recipe) && !recipe.isTemp;

/**
 * Whether one user may see a recipe - same rules as the client
 * (subscribeToRecipes in src/utils/recipeFirestore.js): a recipe locked to a
 * group is visible to the group's members and to everybody once it is
 * published or lives in a public group; drafts (`isPrivate`) only to their
 * author and admins.
 * @param {Object} recipe
 * @param {{id: string, isAdmin?: boolean}} user
 * @param {Map<string, {type: string, memberIds: string[]}>} groupsById
 */
const isVisibleToUser = (recipe, user, groupsById = new Map()) => {
  if (!isAssignable(recipe)) return false;
  if (recipe.groupId && !recipe.publishedToPublic && !user.isAdmin) {
    const group = groupsById.get(recipe.groupId);
    const member = Boolean(group) && Array.isArray(group.memberIds) && group.memberIds.includes(user.id);
    const publicGroup = (group && group.type === 'public') || recipe.groupType === 'public';
    if (!member && !publicGroup) return false;
  }
  return !recipe.isPrivate || Boolean(user.isAdmin) || recipe.authorId === user.id;
};

const shuffle = (items, random) => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

/**
 * Picks the recipe IDs for one list from a topic's usable recipes, in random
 * order. Recipes the list held last week are only used if there are not
 * enough others.
 * @param {string[]} candidateIds - the topic's usable recipe IDs
 * @param {string[]} previousIds - last week's recipeIds of this list
 * @param {function(): number} [random] - injectable for tests
 * @return {string[]}
 */
const pickRecipeIds = (candidateIds, previousIds = [], random = Math.random) => {
  const previous = new Set(previousIds);
  const unique = [...new Set(candidateIds)];
  const fresh = shuffle(unique.filter((id) => !previous.has(id)), random);
  const repeat = shuffle(unique.filter((id) => previous.has(id)), random);
  return [...fresh, ...repeat].slice(0, RECIPES_PER_ROTATION);
};

/**
 * Recipe IDs a rotation must not remove from a list: those with a
 * recipeSwipeFlags document of this list that has flag 'kandidat' and whose
 * validity (expiresAt) has not run out. No expiresAt = never expires, so the
 * recipe stays until the document is deleted or its flag changes.
 * @param {Array<Object>} flagDocs - recipeSwipeFlags data of ONE list
 * @param {number} [now]
 * @return {string[]}
 */
const getProtectedRecipeIds = (flagDocs, now = Date.now()) => {
  const ids = new Set();
  (flagDocs || []).forEach((data) => {
    if (!data || data.flag !== 'kandidat' || !data.recipeID) return;
    const expiresAt = toMillis(data.expiresAt);
    if (expiresAt !== null && expiresAt <= now) return;
    ids.add(data.recipeID);
  });
  return [...ids];
};

/**
 * Recipe IDs of a rotation: protected recipes stay (even beyond the usual
 * RECIPES_PER_ROTATION), the remaining slots are filled with new picks.
 * @param {string[]} candidateIds - the topic's usable recipe IDs
 * @param {string[]} previousIds - the list's current recipeIds
 * @param {string[]} protectedIds - from getProtectedRecipeIds
 * @param {function(): number} [random]
 * @return {string[]}
 */
const pickRotationRecipeIds = (candidateIds, previousIds = [], protectedIds = [], random = Math.random) => {
  const previous = new Set(previousIds);
  const kept = [...new Set(protectedIds)].filter((id) => previous.has(id));
  const slots = Math.max(0, RECIPES_PER_ROTATION - kept.length);
  const keptSet = new Set(kept);
  const picked = pickRecipeIds(candidateIds.filter((id) => !keptSet.has(id)), previousIds, random)
      .slice(0, slots);
  return [...kept, ...picked];
};

/**
 * Carried-over recipes (kept by a rotation only because of their 'kandidat'
 * flag, not part of the new topic) whose protection has run out are dropped
 * from the list completely, instead of falling back into the swipe stack.
 * @param {Object} list - with `recipeIds` and `carriedRecipeIds`
 * @param {Array<Object>} flagDocs - recipeSwipeFlags data of ONE list
 * @param {number} [now]
 * @return {{recipeIds: string[], carriedRecipeIds: string[]}|null} null = nothing to change
 */
const pruneExpiredCarriedRecipeIds = (list, flagDocs, now = Date.now()) => {
  const carried = Array.isArray(list && list.carriedRecipeIds) ? list.carriedRecipeIds : [];
  if (carried.length === 0) return null;
  const stillProtected = new Set(getProtectedRecipeIds(flagDocs, now));
  const expired = new Set(carried.filter((id) => !stillProtected.has(id)));
  if (expired.size === 0) return null;
  return {
    recipeIds: (list.recipeIds || []).filter((id) => !expired.has(id)),
    carriedRecipeIds: carried.filter((id) => !expired.has(id)),
  };
};

/**
 * Recipes the list's current rotation drew from its topic. They stay on the
 * list until the display duration ends, even when the rule no longer matches
 * them ("cooked exactly 365 days ago" matches other recipes tomorrow).
 * `rotationRecipeIds` is written by the rotation. A list rotated before that
 * field existed but after `carriedRecipeIds` did holds exactly the drawn
 * recipes plus the carried ones; older lists have neither and are cleaned up
 * against the topic as before (their carry-overs may have lost their flags).
 */
const drawnRecipeIds = (list, topic) => {
  if (!list || !topic || !list.themeId || list.themeId !== topic.id) return [];
  if (Array.isArray(list.rotationRecipeIds)) return list.rotationRecipeIds;
  if (!Array.isArray(list.carriedRecipeIds) || !Array.isArray(list.recipeIds)) return [];
  const carried = new Set(list.carriedRecipeIds);
  return list.recipeIds.filter((id) => !carried.has(id));
};

/**
 * Cleans up a list against its current topic, independent of
 * `carriedRecipeIds` (lists rotated before that field existed carry stale
 * recipes that field does not know, and their swipe flag documents may be gone).
 * A recipe stays if it belongs to the list's current topic, was drawn by the
 * current rotation (drawnRecipeIds) or still has a valid 'kandidat' flag;
 * everything else leaves the list. `carriedRecipeIds` is rewritten to the
 * protected recipes that stay only for their flag.
 * @param {Object} list - with `recipeIds`, optionally `carriedRecipeIds`,
 *   `rotationRecipeIds` and `themeId`
 * @param {Object|null} topic - the list's current topic (`id`, `usableRecipeIds`);
 *   null = unknown, then nothing is removed
 * @param {Array<Object>} flagDocs - recipeSwipeFlags data of ONE list
 * @param {number} [now]
 * @param {function(string): boolean} [isAssignableId] - whether a recipe still
 *   exists and is no pending import; a drawn recipe that fails it leaves the list
 * @return {{recipeIds: string[], carriedRecipeIds: string[]}|null} null = nothing to change
 */
const pruneStaleRecipeIds = (list, topic, flagDocs, now = Date.now(), isAssignableId = () => true) => {
  if (!list || !topic || !Array.isArray(topic.usableRecipeIds)) return null;
  const recipeIds = Array.isArray(list.recipeIds) ? list.recipeIds : [];
  const topicIds = new Set(topic.usableRecipeIds);
  const drawn = new Set(drawnRecipeIds(list, topic).filter((id) => isAssignableId(id)));
  const protectedIds = new Set(getProtectedRecipeIds(flagDocs, now));
  const kept = recipeIds.filter((id) => topicIds.has(id) || drawn.has(id) || protectedIds.has(id));
  const carried = kept.filter((id) => protectedIds.has(id) && !topicIds.has(id) && !drawn.has(id));
  const oldCarried = Array.isArray(list.carriedRecipeIds) ? list.carriedRecipeIds : [];
  const same = kept.length === recipeIds.length && carried.length === oldCarried.length &&
    carried.every((id) => oldCarried.includes(id));
  return same ? null : {recipeIds: kept, carriedRecipeIds: carried};
};

module.exports = {
  SYSTEM_KEY,
  createdAtMillis,
  pruneStaleRecipeIds,
  getProtectedRecipeIds,
  pruneExpiredCarriedRecipeIds,
  pickRotationRecipeIds,
  RECIPES_PER_ROTATION,
  ROTATION_INTERVAL_MS,
  isRotationDue,
  isAssignable,
  isVisibleToUser,
  isTopicInPeriod,
  getRunningTopics,
  getDisplayDays,
  DEFAULT_DISPLAY_DAYS,
  normalizeRecipeRule,
  hasRecipeRule,
  matchesRecipeRule,
  hasOwnPhoto,
  usesCategoryImages,
  usesSeasonData,
  seasonIngredientIdsOf,
  isInSeason,
  monthOf,
  ruleKey,
  computeRuleMatches,
  computeRuleResult,
  isActorScoped,
  usesFollowedScope,
  usesOwnNeverCooked,
  ruleActorsOfRecipe,
  ruleOwnersOfRecipe,
  buildAttribution,
  recipeAvailableToUser,
  mergeRuleMatches,
  getActiveTopics,
  explainTopicExclusion,
  pickTopic,
  pickRecipeIds,
};
