/**
 * Recipe Cook Dates Utilities
 * Handles storing and retrieving the dates when users cooked specific recipes.
 *
 * Data model: stored in cookDates/{cookDateId} global Firestore collection
 *   userId: string (who cooked)
 *   recipeId: string (which recipe)
 *   date: timestamp (when cooked)
 *   createdAt: timestamp (when recorded)
 */

import { db } from '../firebase';
import { collection, addDoc, query, where, orderBy, limit, getDocs, onSnapshot, Timestamp, doc, deleteDoc } from 'firebase/firestore';
import { meldeKochdatenGeaendert } from './kochdatenEreignis';

/**
 * Set the cook date for a recipe for a user.
 * Stores a new document in the global cookDates collection.
 * @param {string} userId - User ID
 * @param {string} recipeId - Recipe ID
 * @param {Date} date - The date to record
 * @returns {Promise<boolean>} true if saved successfully
 */
export const setCookDate = async (userId, recipeId, date) => {
  if (!userId || !recipeId || !date) return false;
  try {
    await addDoc(collection(db, 'cookDates'), {
      userId,
      recipeId,
      date: Timestamp.fromDate(date instanceof Date ? date : new Date(date)),
      createdAt: Timestamp.now(),
    });
    meldeKochdatenGeaendert();
    return true;
  } catch (error) {
    console.error('Error setting cook date:', error);
    return false;
  }
};

/**
 * Get all cook dates for a specific recipe across all users.
 * @param {string} recipeId - Recipe ID
 * @returns {Promise<Array<{id: string, userId: string, recipeId: string, date: Date, createdAt: Date}>>}
 */
export const getAllCookDates = async (recipeId) => {
  if (!recipeId) return [];
  try {
    const q = query(
      collection(db, 'cookDates'),
      where('recipeId', '==', recipeId)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          userId: data.userId,
          recipeId: data.recipeId,
          date: data.date?.toDate ? data.date.toDate() : new Date(data.date),
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt),
        };
      })
      .sort((a, b) => b.date - a.date);
  } catch (error) {
    console.error('Error getting all cook dates:', error);
    return [];
  }
};

/**
 * Get all cook dates for a specific user across all their recipes.
 * Loads all entries in a single Firestore query.
 * @param {string} userId - User ID
 * @returns {Promise<Map<string, number>>} Map of recipeId → latest cook date in milliseconds
 */
export const getAllCookDatesForUser = async (userId) => {
  if (!userId) return new Map();
  try {
    const q = query(
      collection(db, 'cookDates'),
      where('userId', '==', userId)
    );
    const snapshot = await getDocs(q);
    const latestByRecipe = new Map();
    snapshot.docs.forEach((docSnap) => {
      const data = docSnap.data();
      const { recipeId } = data;
      if (!recipeId) return;
      const ms = data.date?.toDate ? data.date.toDate().getTime() : new Date(data.date).getTime();
      if (Number.isNaN(ms)) {
        console.warn('Invalid cook date for recipe:', recipeId, data.date);
        return;
      }
      if (!latestByRecipe.has(recipeId) || ms > latestByRecipe.get(recipeId)) {
        latestByRecipe.set(recipeId, ms);
      }
    });
    return latestByRecipe;
  } catch (error) {
    console.error('Error getting cook dates for user:', error);
    return new Map();
  }
};

/**
 * IDs of the recipes a user cooked most recently, newest first, without duplicates.
 * Reads at most `maxEntries` cook dates (where + orderBy + limit, see the cookDates
 * index in firestore.indexes.json), never all of them.
 * @param {string} userId - User ID
 * @param {number} [maxEntries=20] - Upper bound of cook dates read
 * @returns {Promise<string[]>} Recipe IDs; empty on error or without a user
 */
export const getRecentlyCookedRecipeIds = async (userId, maxEntries = 20) => {
  if (!userId) return [];
  try {
    const q = query(
      collection(db, 'cookDates'),
      where('userId', '==', userId),
      orderBy('date', 'desc'),
      limit(maxEntries)
    );
    const snapshot = await getDocs(q);
    const ids = [];
    snapshot.docs.forEach((docSnap) => {
      const { recipeId } = docSnap.data();
      if (recipeId && !ids.includes(recipeId)) ids.push(recipeId);
    });
    return ids;
  } catch (error) {
    console.error('Error getting recently cooked recipes:', error);
    return [];
  }
};

/**
 * Delete a cook date entry by its document ID.
 * @param {string} cookDateId - The Firestore document ID of the cook date to delete
 * @returns {Promise<boolean>} true if deleted successfully
 */
export const deleteCookDate = async (cookDateId) => {
  if (!cookDateId) return false;
  try {
    await deleteDoc(doc(db, 'cookDates', cookDateId));
    meldeKochdatenGeaendert();
    return true;
  } catch (error) {
    console.error('Error deleting cook date:', error);
    return false;
  }
};

/**
 * Subscribe to real-time cook date updates for a specific recipe.
 * Uses Firestore onSnapshot for live updates.
 * @param {string} recipeId - Recipe ID
 * @param {Function} callback - Called with the current array of cook date objects whenever data changes
 * @returns {Function} Unsubscribe function to stop listening
 */
export const subscribeCookDates = (recipeId, callback) => {
  if (!recipeId) {
    callback([]);
    return () => {};
  }
  const q = query(collection(db, 'cookDates'), where('recipeId', '==', recipeId));
  const unsubscribe = onSnapshot(
    q,
    (snapshot) => {
      const dates = snapshot.docs
        .map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            userId: data.userId,
            recipeId: data.recipeId,
            date: data.date?.toDate ? data.date.toDate() : new Date(data.date),
            createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt),
          };
        })
        .sort((a, b) => b.date - a.date);
      callback(dates);
    },
    (error) => {
      console.error('Error subscribing to cook dates:', error);
      callback([]);
    }
  );
  return unsubscribe;
};
