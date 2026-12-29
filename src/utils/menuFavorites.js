/**
 * Menu Favorites Utilities
 * Handles user-specific favorite menus storage and management using Firestore
 */

import { db } from '../firebase';
import { doc, getDoc, updateDoc, arrayUnion, arrayRemove } from 'firebase/firestore';

/**
 * Get favorite menu IDs for a specific user from Firestore
 * @param {string} userId - User ID
 * @returns {Promise<Array>} Promise resolving to array of menu IDs that are favorites for this user
 */
export const getUserMenuFavorites = async (userId) => {
  if (!userId) return [];
  
  try {
    const userDoc = await getDoc(doc(db, 'users', userId));
    if (userDoc.exists()) {
      return userDoc.data().favoriteMenus || [];
    }
    return [];
  } catch (error) {
    console.error('Error getting user menu favorites:', error);
    return [];
  }
};

/**
 * Merkt sich ein Menü als Favorit oder nimmt es wieder heraus. Scheitert das Speichern, bekommt der Aufrufer den Fehler.
 * @param {string} userId - User ID
 * @param {string} menuId - Menu ID
 * @param {boolean} favorit - ob es danach einer ist
 * @returns {Promise<void>}
 */
export const setzeMenueFavorit = (userId, menuId, favorit) => updateDoc(doc(db, 'users', userId), {
  favoriteMenus: favorit ? arrayUnion(menuId) : arrayRemove(menuId)
});
