/**
 * Themen für die Kachel "Für dich entdeckt" (Collection `discoverTopics`)
 *
 * Admins pflegen die Themen in den Einstellungen. Der wöchentliche
 * Rotationsjob (functions/fuerDichEntdecktRotation.js) zieht daraus ein
 * aktuell relevantes Thema und befüllt damit die persönlichen Listen:
 *   rubrik       -> kleine Rubrik über dem Titel (themeLabel), z. B. "Saison"
 *   beschreibung -> Thementitel auf der Kachel (Listenbeschreibung)
 *   recipeIds    -> relevante Rezepte, aus denen gezogen wird; die nächtliche
 *     Regelsuche trägt Treffer hier ein (autoRecipeIds merkt, welche)
 *   periodStart / periodEnd -> jährlicher Zeitraum als 'MM-DD' (beide
 *     inklusive; Start > Ende läuft über den Jahreswechsel; beide leer =
 *     ganzjährig)
 *   imageUrl     -> optionales Kachelbild (Storage-URL); leer = Collage aus Rezeptbildern
 *   isActive     -> false nimmt das Thema aus der Rotation
 *   displayDays  -> Anzeige-Dauer in Tagen (leer = 7)
 *   recipeRule   -> Regel, die zusätzlich zu recipeIds Rezepte auswählt:
 *     ingredientIds / mealCategories / cuisines: { include: [], exclude: [] }
 *     created / lastCooked: { minDays, maxDays } = Alter in Tagen (inklusive;
 *       gleiche Werte = "genau vor n Tagen"; null = offen)
 *     lastCooked.includeNever: true = auch nie gekochte Rezepte erfüllen
 *       „Zuletzt gekocht" (ohne Tage: nur nie gekochte); bei 'own' zählt, ob
 *       der Besitzer der Kachel es nie gekocht hat; nicht mit 'followed'
 *     inSeason: true = mindestens eine Zutat hat im aktuellen Monat Hauptsaison,
 *       wie „Saisonale Rezepte" auf der Startseite
 *     tasteProfile: { mainIngredient, preparation: { include, exclude }, minSpice }
 *       – Gericht-Profil der Weinbegleitung (recipe.weinprofil): Werte von
 *       hauptkomponente / zubereitung, Schärfe mindestens 1–3; ohne gültiges
 *       Profil nie erfüllt
 *     dateMode: 'all' | 'any' – gelten beide Datumsbedingungen oder eine
 *     scopes: ['all'] | ['own'] | ['followed'] | ['own', 'followed'] –
 *       Datumsbedingungen für alle Aktionen oder nur die eigenen bzw. die der
 *       Gefolgten: alle Treffer bleiben im Thema, ausgespielt werden sie aber
 *       nur an Nutzer, die das Rezept erstellt bzw. gekocht haben (own) oder
 *       einer Person folgen, die es getan hat (followed). 'all' schließt die
 *       anderen aus; früheres `dateScope: 'own'` gilt als ['own']
 *     Die Auswertung passiert im Rotationsjob (functions/).
 */

import { db } from '../firebase';
import { HAUPTKOMPONENTE_TEXT, ZUBEREITUNG_TEXT } from './weinbegleitung/profilTexte';
import {
  collection,
  doc,
  addDoc,
  setDoc,
  deleteDoc,
  getDoc,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { removeUndefinedFields } from './firestoreUtils';

const COLLECTION = 'discoverTopics';

export const MONTH_NAMES = [
  'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
];

const MONTH_DAY = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

// Tage je Monat in einem Schaltjahr: 29.02. ist gültig, weil der Zeitraum jedes Jahr gilt.
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export const isValidMonthDay = (value) => {
  if (!MONTH_DAY.test(value || '')) return false;
  const [month, day] = value.split('-').map(Number);
  return day <= DAYS_IN_MONTH[month - 1];
};

export const toMonthDay = (month, day) =>
  `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

/** 'MM-DD' -> '15. Oktober'; leere/ungültige Werte -> ''. */
export const formatMonthDay = (value) => {
  if (!isValidMonthDay(value)) return '';
  const [month, day] = value.split('-').map(Number);
  return `${day}. ${MONTH_NAMES[month - 1]}`;
};

/** Zeitraum für die Listenansicht, z. B. "15. September – 30. November". */
export const formatPeriod = (topic) => {
  const start = formatMonthDay(topic?.periodStart);
  const end = formatMonthDay(topic?.periodEnd);
  if (!topic?.periodStart && !topic?.periodEnd) return 'Ganzjährig';
  if (!start || !end) return 'Unvollständig';
  return `${start} – ${end}`;
};

export const DEFAULT_DISPLAY_DAYS = 7;

// Ein einzelner Wert statt einer Liste zählt wie eine Liste mit diesem Wert (wie in functions/).
const cleanValues = (values) => [...new Set((Array.isArray(values) ? values : values ? [values] : [])
  .map((v) => String(v).trim()).filter(Boolean))];
const cleanFilter = (filter) => ({ include: cleanValues(filter?.include), exclude: cleanValues(filter?.exclude) });
const toDays = (value) => {
  if (value === '' || value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? Math.floor(n) : NaN;
};
const cleanRange = (range) => ({ minDays: toDays(range?.minDays), maxDays: toDays(range?.maxDays) });
const cleanBounds = (bounds) => ({ min: toDays(bounds?.min), max: toDays(bounds?.max) });
const cleanLastCooked = (range) => ({ ...cleanRange(range), includeNever: range?.includeNever === true });

// Schärfe im Weinprofil läuft von 0 bis 3; „mindestens 0" verlangte nur ein Profil.
export const SPICE_LEVELS = [1, 2, 3];
const cleanSpice = (value) => {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const n = Number(value);
  return String(value).trim() !== '' && SPICE_LEVELS.includes(n) ? n : null;
};
const cleanTasteProfile = (profile) => ({
  mainIngredient: cleanFilter(profile?.mainIngredient),
  preparation: cleanFilter(profile?.preparation),
  minSpice: cleanSpice(profile?.minSpice),
});

export const RULE_SCOPES = ['own', 'followed'];

const cleanScopes = (rule) => {
  const raw = Array.isArray(rule?.scopes) ? rule.scopes : rule?.dateScope === 'own' ? ['own'] : [];
  const picked = RULE_SCOPES.filter((scope) => raw.includes(scope));
  return picked.length > 0 ? picked : ['all'];
};

/** Schaltet einen Bereich um: 'all' schließt 'own'/'followed' aus; leer fällt auf 'all' zurück. */
export const toggleScope = (scopes, value) => {
  if (value === 'all') return ['all'];
  const set = new Set(scopes.filter((s) => s !== 'all'));
  if (set.has(value)) set.delete(value); else set.add(value);
  return cleanScopes({ scopes: [...set] });
};

export const emptyRecipeRule = () => ({
  ingredientIds: { include: [], exclude: [] },
  mealCategories: { include: [], exclude: [] },
  cuisines: { include: [], exclude: [] },
  cookingTime: { min: null, max: null },
  ingredientCount: { min: null, max: null },
  titleContains: { include: [], exclude: [] },
  ownPhoto: false,
  inSeason: false,
  tasteProfile: {
    mainIngredient: { include: [], exclude: [] },
    preparation: { include: [], exclude: [] },
    minSpice: null,
  },
  created: { minDays: null, maxDays: null },
  lastCooked: { minDays: null, maxDays: null, includeNever: false },
  dateMode: 'all',
  scopes: ['all'],
});

/**
 * Bereinigte Kopie der Regel (getrimmt, ohne Duplikate, Tage/Minuten/Anzahl als Zahl oder null).
 * Muss alles behalten, was functions/fuerDichEntdecktRotation.js auswertet: gespeichert wird
 * genau diese Form (geprüft in discoverTopicsKonsistenz.test.js).
 */
export const normalizeRecipeRule = (rule) => ({
  ingredientIds: cleanFilter(rule?.ingredientIds),
  mealCategories: cleanFilter(rule?.mealCategories),
  cuisines: cleanFilter(rule?.cuisines),
  cookingTime: cleanBounds(rule?.cookingTime),
  ingredientCount: cleanBounds(rule?.ingredientCount),
  titleContains: cleanFilter(rule?.titleContains),
  ownPhoto: rule?.ownPhoto === true,
  inSeason: rule?.inSeason === true,
  tasteProfile: cleanTasteProfile(rule?.tasteProfile),
  created: cleanRange(rule?.created),
  lastCooked: cleanLastCooked(rule?.lastCooked),
  dateMode: rule?.dateMode === 'any' ? 'any' : 'all',
  scopes: cleanScopes(rule),
});

const filterActive = (f) => f.include.length > 0 || f.exclude.length > 0;
const rangeActive = (r) => r.minDays !== null || r.maxDays !== null;
const boundsActive = (b) => b.min !== null || b.max !== null;
const lastCookedActive = (lc) => rangeActive(lc) || lc.includeNever;
const tasteProfileCriteria = (tp) =>
  [filterActive(tp.mainIngredient), filterActive(tp.preparation), tp.minSpice !== null].filter(Boolean).length;

export const hasRecipeRule = (rule) => {
  const r = normalizeRecipeRule(rule);
  return filterActive(r.ingredientIds) || filterActive(r.mealCategories) || filterActive(r.cuisines)
    || boundsActive(r.cookingTime) || boundsActive(r.ingredientCount) || filterActive(r.titleContains)
    || r.ownPhoto || r.inSeason || tasteProfileCriteria(r.tasteProfile) > 0
    || rangeActive(r.created) || lastCookedActive(r.lastCooked);
};

/** Wie viele Kriterien einer Gruppe gesetzt sind (Editor: geöffnete Gruppen, „2 gesetzt"). */
export const countRuleCriteria = (rule) => {
  const r = normalizeRecipeRule(rule);
  return {
    inhalt: [r.ingredientIds, r.mealCategories, r.cuisines, r.titleContains].filter(filterActive).length,
    merkmale: [boundsActive(r.cookingTime), boundsActive(r.ingredientCount), r.ownPhoto, r.inSeason]
      .filter(Boolean).length + tasteProfileCriteria(r.tasteProfile),
    zeit: [rangeActive(r.created), lastCookedActive(r.lastCooked)].filter(Boolean).length,
  };
};

const describeRange = (label, { minDays, maxDays }) => {
  if (minDays !== null && minDays === maxDays) return `${label} vor genau ${minDays} Tagen`;
  if (minDays !== null && maxDays !== null) return `${label} vor ${minDays}–${maxDays} Tagen`;
  if (minDays !== null) return `${label} vor mind. ${minDays} Tagen`;
  return `${label} vor höchstens ${maxDays} Tagen`;
};

// „nie gekocht" bzw. „gekocht vor mind. 365 Tagen oder nie"
const describeLastCooked = (lastCooked) => {
  if (!rangeActive(lastCooked)) return lastCooked.includeNever ? 'nie gekocht' : '';
  const range = describeRange('gekocht', lastCooked);
  return lastCooked.includeNever ? `${range} oder nie` : range;
};

const describeFilter = (label, f, text = (v) => v) => [
  f.include.length ? `${label}: ${f.include.map(text).join(' / ')}` : '',
  f.exclude.length ? `${label} nicht: ${f.exclude.map(text).join(' / ')}` : '',
].filter(Boolean);

// Deutscher Name eines Profilwerts, Unbekanntes unverändert
export const mainIngredientText = (value) => HAUPTKOMPONENTE_TEXT[value] || value;
export const preparationText = (value) => ZUBEREITUNG_TEXT[value] || value;

// z. B. „höchstens 20 Min.", „10–30 Min.", „genau 5 Zutaten", „mind. 1 Zutat"
const describeBounds = ({ min, max }, singular, plural = singular) => {
  if (min === null && max === null) return '';
  const unit = (max ?? min) === 1 ? singular : plural;
  if (min !== null && min === max) return `genau ${min} ${unit}`;
  if (min !== null && max !== null) return `${min}–${max} ${unit}`;
  if (min !== null) return `mind. ${min} ${unit}`;
  return `höchstens ${max} ${unit}`;
};

/** Kurzfassung der Regel für die Listenansicht; '—' wenn keine Regel gesetzt ist. */
export const formatRecipeRule = (rule) => {
  if (!hasRecipeRule(rule)) return '—';
  const r = normalizeRecipeRule(rule);
  const dates = [
    rangeActive(r.created) ? describeRange('erstellt', r.created) : '',
    describeLastCooked(r.lastCooked),
  ].filter(Boolean).join(r.dateMode === 'any' ? ' oder ' : ' und ');
  const ownScope = dates && !r.scopes.includes('all') ?
    ` (${r.scopes.map((s) => (s === 'own' ? 'eigene' : 'Gefolgte')).join(' + ')})` : '';
  return [
    ...describeFilter('Zutat', r.ingredientIds),
    ...describeFilter('Kategorie', r.mealCategories),
    ...describeFilter('Küche', r.cuisines),
    ...describeFilter('Titel', r.titleContains),
    describeBounds(r.cookingTime, 'Min.'),
    describeBounds(r.ingredientCount, 'Zutat', 'Zutaten'),
    r.ownPhoto ? 'eigenes Foto' : '',
    r.inSeason ? 'in Saison' : '',
    ...describeFilter('Hauptzutat', r.tasteProfile.mainIngredient, mainIngredientText),
    ...describeFilter('Zubereitung', r.tasteProfile.preparation, preparationText),
    r.tasteProfile.minSpice !== null ? `Schärfe ab ${r.tasteProfile.minSpice}` : '',
    `${dates}${ownScope}`,
  ].filter(Boolean).join(' · ');
};

/** Anzeige-Dauer für die Listenansicht, z. B. "7 Tage". */
export const formatDisplayDays = (topic) => {
  const days = Number(topic?.displayDays);
  const value = Number.isInteger(days) && days >= 1 ? days : DEFAULT_DISPLAY_DAYS;
  return value === 1 ? '1 Tag' : `${value} Tage`;
};

/**
 * Prüft ein Thema vor dem Speichern.
 * @returns {string} Fehlermeldung oder '' wenn gültig
 */
export const validateTopic = (topic) => {
  if (!String(topic?.rubrik || '').trim()) return 'Bitte eine Rubrik angeben.';
  if (!String(topic?.beschreibung || '').trim()) return 'Bitte eine Beschreibung angeben.';
  const hasStart = Boolean(topic.periodStart);
  const hasEnd = Boolean(topic.periodEnd);
  if (hasStart !== hasEnd) return 'Bitte Beginn und Ende des Zeitraums angeben – oder beides leer lassen (ganzjährig).';
  if (hasStart && (!isValidMonthDay(topic.periodStart) || !isValidMonthDay(topic.periodEnd))) {
    return 'Der Zeitraum enthält ein ungültiges Datum.';
  }
  const days = toDays(topic.displayDays);
  if (days !== null && (!Number.isInteger(days) || days < 1)) {
    return 'Die Anzeige-Dauer muss mindestens 1 Tag betragen.';
  }
  const rule = normalizeRecipeRule(topic.recipeRule);
  for (const [name, what, { min, max }] of [
    ['Erstellt am', 'Tage müssen', { min: rule.created.minDays, max: rule.created.maxDays }],
    ['Zuletzt gekocht', 'Tage müssen', { min: rule.lastCooked.minDays, max: rule.lastCooked.maxDays }],
    ['Kochdauer', 'Minuten müssen', rule.cookingTime],
    ['Anzahl Zutaten', 'die Anzahl muss', rule.ingredientCount],
  ]) {
    if ([min, max].some((v) => v !== null && (Number.isNaN(v) || v < 0))) {
      return `${name}: ${what} eine Zahl ab 0 sein.`;
    }
    if (min !== null && max !== null && min > max) {
      return `${name}: „Mindestens" darf nicht größer sein als „Höchstens".`;
    }
  }
  if (rule.lastCooked.includeNever && rule.scopes.includes('followed')) {
    return '„Nie gekochte einschließen" lässt sich nicht mit „Aktionen der Gefolgten" kombinieren.';
  }
  return '';
};

/** Themen nach Zeitraum-Beginn (ganzjährige zuletzt), dann nach Rubrik. */
export const sortTopics = (topics) =>
  [...topics].sort((a, b) => {
    const aStart = a.periodStart || '99-99';
    const bStart = b.periodStart || '99-99';
    if (aStart !== bStart) return aStart < bStart ? -1 : 1;
    return String(a.rubrik || '').localeCompare(String(b.rubrik || ''), 'de');
  });

export const subscribeToDiscoverTopics = (callback) =>
  onSnapshot(collection(db, COLLECTION), (snapshot) => {
    callback(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
  }, (error) => {
    if (error?.code === 'permission-denied') {
      console.warn('Discover topics subscription skipped: permission denied');
    } else {
      console.error('Error subscribing to discover topics:', error);
    }
    callback([]);
  });

const toDocData = (topic, updatedBy) => removeUndefinedFields({
  rubrik: String(topic.rubrik).trim(),
  beschreibung: String(topic.beschreibung).trim(),
  imageUrl: String(topic.imageUrl || '').trim(),
  recipeIds: [...new Set(topic.recipeIds || [])],
  periodStart: topic.periodStart || '',
  periodEnd: topic.periodEnd || '',
  isActive: topic.isActive !== false,
  displayDays: toDays(topic.displayDays),
  recipeRule: normalizeRecipeRule(topic.recipeRule),
  updatedAt: serverTimestamp(),
  updatedBy,
});

/** Legt ein Thema an (ohne `id`) oder überschreibt es (mit `id`). */
export const saveDiscoverTopic = async (topic, updatedBy) => {
  const error = validateTopic(topic);
  if (error) throw new Error(error);
  const data = toDocData(topic, updatedBy);
  if (topic.id) {
    await setDoc(doc(db, COLLECTION, topic.id), data, { merge: true });
    return topic.id;
  }
  const ref = await addDoc(collection(db, COLLECTION), { ...data, createdAt: serverTimestamp() });
  return ref.id;
};

/** Kachelbild eines Themas (Einzel-Lesezugriff); '' ohne Bild oder bei Fehlern. */
const INFO_CACHE_KEY = 'discoverTopicInfo';

/** Zuletzt gesehene Themen-Infos (Titel, Bild) – lässt die Kachel beim nächsten App-Start sofort stehen. */
export const readCachedDiscoverTopicInfo = (topicId) => {
  try {
    const info = JSON.parse(localStorage.getItem(INFO_CACHE_KEY) || '{}')[topicId];
    return info ? { imageUrl: info.imageUrl || '', beschreibung: info.beschreibung || '' } : null;
  } catch {
    return null;
  }
};

const writeCachedDiscoverTopicInfo = (topicId, info) => {
  try {
    localStorage.setItem(INFO_CACHE_KEY, JSON.stringify({ [topicId]: info }));
  } catch { /* Cache ist nur Komfort */ }
};

export const getDiscoverTopicInfo = async (topicId) => {
  const empty = { imageUrl: '', beschreibung: '' };
  if (!topicId) return empty;
  try {
    const snap = await getDoc(doc(db, COLLECTION, topicId));
    if (!snap.exists()) return empty;
    const { imageUrl, beschreibung } = snap.data();
    const info = {
      imageUrl: typeof imageUrl === 'string' ? imageUrl.trim() : '',
      beschreibung: typeof beschreibung === 'string' ? beschreibung.trim() : '',
    };
    writeCachedDiscoverTopicInfo(topicId, info);
    return info;
  } catch (error) {
    console.warn('Discover topic not loaded:', error?.code || error);
    return empty;
  }
};

export const getDiscoverTopicImage = async (topicId) => (await getDiscoverTopicInfo(topicId)).imageUrl;

export const deleteDiscoverTopic = (id) => deleteDoc(doc(db, COLLECTION, id));
