/**
 * Recipe Calls Firestore Utilities
 * Handles logging and retrieval of individual recipe view records for auditing purposes.
 *
 * Data model: recipeCalls/{callId}
 *   - recipeId: string
 *   - recipeTitle: string
 *   - userId: string
 *   - userVorname: string
 *   - userNachname: string
 *   - isGuest: boolean  (true for anonymous/guest sessions, false for registered users)
 *   - timestamp: serverTimestamp
 *
 * Tech-Check K2: every night the Cloud Function nightlyCallLogConsolidation
 * consolidates and deletes the raw documents (same levels as appCalls, see
 * appCallsFirestore.js):
 *   - older than 14 days: recipeCallDays/{YYYY-MM-DD}, one document per day:
 *     day, year, month, count, users: { [userKey]: { userId, isGuest, userVorname,
 *     userNachname, count, recipeCounts: { [recipeId]: number } } }
 *   - days before the previous month: recipeCallAggregates/{period}_{user}, per user
 *     and month or year, with recipeCounts: { [recipeId]: number }
 * All of these name the user, so only admins and roles with the appCalls
 * permission read them (page Küchenbetrieb).
 *
 * Everyone else reads rezeptAufrufTage/{YYYY-MM-DD} (Tech-Check S42): views per
 * recipe and Berlin day without names, `tag` and `rezepte: { [recipeId]: number }`,
 * written by the Cloud Function zaehleRezeptAufruf on every call. „Im Trend“, Küche
 * and Meine Küchenstars use it.
 */

import { db } from '../firebase';
import {
  collection,
  addDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  where
} from 'firebase/firestore';

/**
 * Log a recipe call (recipe view) to Firestore
 * @param {Object} user - User object with id, vorname, nachname, email, isGuest
 * @param {Object} recipe - Recipe object with id, title
 * @returns {Promise<void>}
 */
export const logRecipeCall = async (user, recipe) => {
  if (!user || !user.id || !recipe || !recipe.id) return;
  try {
    await addDoc(collection(db, 'recipeCalls'), {
      recipeId: recipe.id,
      recipeTitle: recipe.title || '',
      userId: user.id,
      userVorname: user.vorname || '',
      userNachname: user.nachname || '',
      // No e-mail here: AppCallsPage shows it to admins from the user profiles.
      isGuest: user.isGuest === true,
      timestamp: serverTimestamp()
    });
  } catch (error) {
    console.error('Error logging recipe call:', error);
  }
};

/**
 * Upper bound for getRecipeCalls (page Küchenbetrieb), see APP_CALLS_LIMIT in
 * appCallsFirestore.js: no time window, because which days are still raw
 * depends on the nightly consolidation.
 */
export const RECIPE_CALLS_LIMIT = 5000;

/** Upper bound for the day documents and day counters read at once: more than a year of days. */
export const RECIPE_CALL_DAYS_LIMIT = 400;

/** Upper bound for getRecipeCallAggregates: one document per user and month or year. */
export const RECIPE_CALL_AGGREGATES_LIMIT = 2000;

/**
 * Fetch the recipe calls not yet consolidated, newest first, at most RECIPE_CALLS_LIMIT.
 * @returns {Promise<Array>} Array of recipe call objects
 */
export const getRecipeCalls = async () => {
  try {
    const q = query(collection(db, 'recipeCalls'), orderBy('timestamp', 'desc'), limit(RECIPE_CALLS_LIMIT));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error('Error fetching recipe calls:', error);
    return [];
  }
};

/**
 * Fetch the day documents of consolidated recipe calls (older than 14 days),
 * newest day first.
 * @returns {Promise<Array>} Array of day objects
 */
export const getRecipeCallDays = async () => {
  try {
    const q = query(collection(db, 'recipeCallDays'), orderBy('day', 'desc'), limit(RECIPE_CALL_DAYS_LIMIT));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error('Error fetching recipe call days:', error);
    return [];
  }
};

/**
 * Fetch the consolidated recipe calls (one entry per user and month or year),
 * newest period first.
 * @returns {Promise<Array>} Array of aggregate objects
 */
export const getRecipeCallAggregates = async () => {
  try {
    const q = query(
      collection(db, 'recipeCallAggregates'),
      orderBy('period', 'desc'),
      limit(RECIPE_CALL_AGGREGATES_LIMIT)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error('Error fetching recipe call aggregates:', error);
    return [];
  }
};

/**
 * Berlin calendar day as in rezeptAufrufTage.
 * @param {number} [daysAgo]
 * @returns {string} YYYY-MM-DD
 */
export const aufrufTag = (daysAgo = 0) => {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  return date.toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
};

/**
 * Views per recipe and day of the last N days, without names. Whole Berlin days:
 * the oldest day of the window counts completely. Days without views are missing.
 * @param {number} days - Number of days to look back
 * @returns {Promise<Array<{tag: string, rezepte: Object<string, number>}>>}
 */
export const getRezeptAufrufTage = async (days = 30) => {
  try {
    const q = query(
      collection(db, 'rezeptAufrufTage'),
      where('tag', '>=', aufrufTag(days)),
      orderBy('tag', 'desc'),
      limit(RECIPE_CALL_DAYS_LIMIT)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => doc.data());
  } catch (error) {
    console.error('Error fetching recipe view counters:', error);
    return [];
  }
};

/**
 * Sum of views per recipe.
 * @param {Array<{rezepte: Object<string, number>}>} tage - see getRezeptAufrufTage
 * @returns {Map<string, number>} recipeId -> number of views
 */
export const aufrufeJeRezept = (tage) => {
  const counts = new Map();
  tage.forEach(({ rezepte }) => Object.entries(rezepte || {}).forEach(([recipeId, n]) => {
    counts.set(recipeId, (counts.get(recipeId) || 0) + n);
  }));
  return counts;
};

/**
 * Views per recipe in the last N days ("Im Trend").
 * @param {number} days - Number of days to look back
 * @returns {Promise<Map<string, number>>} recipeId -> number of views
 */
export const getRecentRecipeViewCounts = async (days = 30) => aufrufeJeRezept(await getRezeptAufrufTage(days));
