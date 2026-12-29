/**
 * User Favorites Utilities
 * Handles user-specific favorite recipes storage and management using Firestore
 */

import { db } from '../firebase';
import { doc, getDoc, updateDoc, arrayUnion, arrayRemove } from 'firebase/firestore';

// Zuletzt gelesene Favoriten je Nutzer (Tech-Check P32): Die Startseite sortiert damit beim nächsten Besuch sofort
// richtig, statt erst nach dem Lesen umzusortieren. getUserFavorites liest trotzdem immer aus Firestore und trägt das
// Ergebnis hier ein; setzeFavorit und die Migration führen den Eintrag nach.
const favoritenCache = new Map();

const favoritenMerken = (userId, ids) => {
  favoritenCache.set(userId, Array.isArray(ids) ? [...ids] : []);
};

/**
 * Zuletzt gelesene Favoriten eines Nutzers aus dieser Sitzung, ohne Firestore zu fragen.
 * @param {string} userId - User ID
 * @returns {Array<string>|null} Rezept-IDs, oder null, solange in dieser Sitzung noch nicht gelesen
 */
export const getCachedUserFavorites = (userId) => (
  userId && favoritenCache.has(userId) ? favoritenCache.get(userId) : null
);

/**
 * Get favorite recipe IDs for a specific user from Firestore
 * @param {string} userId - User ID
 * @returns {Promise<Array>} Promise resolving to array of recipe IDs that are favorites for this user
 */
export const getUserFavorites = async (userId) => {
  if (!userId) return [];
  
  try {
    const userDoc = await getDoc(doc(db, 'users', userId));
    const favoriten = userDoc.exists() ? (userDoc.data().favoriteRecipes || []) : [];
    favoritenMerken(userId, favoriten);
    return favoriten;
  } catch (error) {
    console.error('Error getting user favorites:', error);
    return [];
  }
};

/**
 * Merkt sich ein Rezept als Favorit oder nimmt es wieder heraus. Scheitert das Speichern, bekommt der Aufrufer den Fehler.
 * @param {string} userId - User ID
 * @param {string} recipeId - Recipe ID
 * @param {boolean} favorit - ob es danach einer ist
 * @returns {Promise<void>}
 */
export const setzeFavorit = async (userId, recipeId, favorit) => {
  await updateDoc(doc(db, 'users', userId), {
    favoriteRecipes: favorit ? arrayUnion(recipeId) : arrayRemove(recipeId)
  });
  const bisher = getCachedUserFavorites(userId);
  if (bisher) favoritenMerken(userId, [...bisher.filter((id) => id !== recipeId), ...(favorit ? [recipeId] : [])]);
};

/**
 * Migrate old localStorage favorites to Firestore (one-time migration)
 * This function migrates favorites from the old localStorage-based storage to Firestore.
 * It checks the 'userFavorites' key in localStorage for user-specific favorites.
 * @param {string} userId - User ID to migrate favorites to
 * @param {Array} recipes - Array of recipe objects (not used in current implementation but kept for API compatibility)
 */
export const migrateGlobalFavorites = async (userId, recipes) => {
  if (!userId || !recipes || !Array.isArray(recipes)) return;
  
  try {
    // Check if user already has favorites in Firestore
    const currentFavorites = await getUserFavorites(userId);
    if (currentFavorites.length > 0) {
      // Already migrated
      return;
    }
    
    // Check localStorage for old favorites
    const oldFavoritesJson = localStorage.getItem('userFavorites');
    if (!oldFavoritesJson) return;
    
    const oldFavorites = JSON.parse(oldFavoritesJson);
    const userOldFavorites = oldFavorites[userId] || [];
    
    if (userOldFavorites.length === 0) return;
    
    // Migrate to Firestore
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, {
      favoriteRecipes: userOldFavorites
    });
    favoritenMerken(userId, userOldFavorites);
    
    console.info(`Migrated ${userOldFavorites.length} favorites for user ${userId}`);
  } catch (error) {
    console.error('Error migrating favorites:', error);
  }
};
