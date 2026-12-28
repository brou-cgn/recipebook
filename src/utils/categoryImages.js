/**
 * Utility functions for managing category images
 * Each image can be linked to multiple meal categories
 * Each category can only be linked to one image
 */

import { db } from '../firebase';
import { doc, getDoc, updateDoc, collection, getDocs, setDoc, deleteDoc, writeBatch, limit, query } from 'firebase/firestore';
// Die Anzeige hält die Kategoriebilder zwischengespeichert (rezeptBilder.js); nach einer Änderung lädt sie neu
import { vergissKategorieBilder } from './rezeptBilder';

const CATEGORY_IMAGES_COLLECTION = 'categoryImages';
// Ein Bild je Speisekategorie, 15 im Dezember 2026.
const MAX_KATEGORIEBILDER = 200;
let idCounter = 0;

/**
 * Generate a unique ID for an image
 * @returns {string} Unique ID
 */
function generateId() {
  return `${Date.now()}-${idCounter++}`;
}

/**
 * Get all category images from the Firestore collection, in their order
 * @returns {Promise<Array>} Array of image objects with structure: { id, image, categories, order? }; [] on error
 */
export async function getCategoryImages() {
  try {
    const images = [];
    (await getDocs(query(collection(db, CATEGORY_IMAGES_COLLECTION), limit(MAX_KATEGORIEBILDER)))).forEach((doc) => {
      const data = doc.data();
      images.push({
        id: doc.id,
        image: data.image,
        categories: data.categories || [],
        ...(data.order !== undefined ? { order: data.order } : {})
      });
    });
    return images.sort((a, b) => (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER));
  } catch (error) {
    if (error?.code === 'permission-denied') {
      console.warn('Category images skipped: permission denied');
    } else {
      console.error('Error getting category images from Firestore:', error);
    }
    return [];
  }
}

/**
 * Add a new category image
 * @param {string} imageBase64 - Base64 encoded image
 * @param {Array} categories - Array of category names
 * @param {number} [order] - Position among existing category images (e.g. current list length to append)
 * @returns {Promise<Object>} The newly created image object
 */
export async function addCategoryImage(imageBase64, categories = [], order) {
  const orderField = order !== undefined ? { order } : {};
  const newImage = {
    id: generateId(),
    image: imageBase64,
    categories: categories,
    ...orderField
  };

  try {
    await setDoc(doc(db, CATEGORY_IMAGES_COLLECTION, newImage.id), {
      image: newImage.image,
      categories: newImage.categories,
      ...orderField
    });
    vergissKategorieBilder();
    return newImage;
  } catch (error) {
    if (error.code === 'resource-exhausted') {
      throw new Error('Speicherplatz voll. Bitte entfernen Sie einige Kategoriebilder oder verwenden Sie kleinere Bilder.', { cause: error });
    }
    throw error;
  }
}

/**
 * Persist a new display order for category images (drag & drop reordering)
 * @param {Array<string>} orderedIds - Image IDs in their new display order
 * @returns {Promise<boolean>} True if successful, false otherwise
 */
export async function reorderCategoryImages(orderedIds) {
  try {
    const batch = writeBatch(db);
    orderedIds.forEach((id, index) => {
      batch.update(doc(db, CATEGORY_IMAGES_COLLECTION, id), { order: index });
    });
    await batch.commit();
    vergissKategorieBilder();
    return true;
  } catch (error) {
    console.error('Error reordering category images:', error);
    return false;
  }
}

/**
 * Update an existing category image
 * @param {string} id - Image ID
 * @param {Object} updates - Object with fields to update (image, categories)
 * @returns {Promise<boolean>} True if successful, false otherwise
 */
export async function updateCategoryImage(id, updates) {
  try {
    const ref = doc(db, CATEGORY_IMAGES_COLLECTION, id);
    const imageDoc = await getDoc(ref);
    if (!imageDoc.exists()) return false;

    // Nur die geänderten Felder schreiben: order (Reihenfolge in „Bilder & Icons“) und alle
    // übrigen Felder bleiben erhalten (Tech-Check P35; vorher setDoc ohne merge).
    const changes = {};
    if (updates.image !== undefined) changes.image = updates.image;
    if (updates.categories !== undefined) changes.categories = updates.categories;
    if (Object.keys(changes).length > 0) await updateDoc(ref, changes);
    vergissKategorieBilder();
    return true;
  } catch (error) {
    console.error('Error updating category image:', error);
    return false;
  }
}

/**
 * Remove a category image
 * @param {string} id - Image ID to remove
 * @returns {Promise<boolean>} True if successful, false otherwise
 */
export async function removeCategoryImage(id) {
  try {
    await deleteDoc(doc(db, CATEGORY_IMAGES_COLLECTION, id));
    vergissKategorieBilder();
    return true;
  } catch (error) {
    console.error('Error removing category image:', error);
    return false;
  }
}

/**
 * Get the image for a specific category
 * @param {string} categoryName - Name of the meal category
 * @returns {Promise<string|null>} Base64 image string or null if not found
 */
export async function getImageForCategory(categoryName) {
  const images = await getCategoryImages();
  const image = images.find(img => img.categories.includes(categoryName));
  return image ? image.image : null;
}

/**
 * Check if a category is already assigned to an image
 * @param {string} categoryName - Name of the category
 * @param {string} excludeImageId - Optional image ID to exclude from check (for editing)
 * @returns {Promise<boolean>} True if category is already assigned
 */
export async function isCategoryAssigned(categoryName, excludeImageId = null) {
  const images = await getCategoryImages();
  return images.some(img => 
    img.id !== excludeImageId && img.categories.includes(categoryName)
  );
}

/**
 * Validate that categories can be assigned to an image
 * Returns array of categories that are already assigned to other images
 * @param {Array} categories - Array of category names to validate
 * @param {string} excludeImageId - Optional image ID to exclude from check
 * @returns {Promise<Array>} Array of category names that are already assigned
 */
export async function getAlreadyAssignedCategories(categories, excludeImageId = null) {
  const assigned = [];
  for (const category of categories) {
    if (await isCategoryAssigned(category, excludeImageId)) {
      assigned.push(category);
    }
  }
  return assigned;
}

/**
 * Carries a meal category's assigned image over to its new name, so renaming a
 * meal category in "Listen & Kategorien" doesn't orphan the image configured
 * for it in "Bilder & Icons" (mirrors renameCuisineTypeIcon for cuisine types).
 * @param {string} oldName
 * @param {string} newName
 * @returns {Promise<void>}
 */
export async function renameMealCategoryInImages(oldName, newName) {
  if (!oldName || !newName || oldName === newName) return;
  try {
    const images = await getCategoryImages();
    const affected = images.filter(img => img.categories.includes(oldName));
    await Promise.all(affected.map((img) => {
      const categories = img.categories.includes(newName)
        ? img.categories.filter(c => c !== oldName)
        : img.categories.map(c => (c === oldName ? newName : c));
      return updateCategoryImage(img.id, { categories });
    }));
  } catch (error) {
    console.error('Error renaming meal category in category images:', error);
  }
}

/**
 * Removes a meal category from any image it is assigned to, called when the
 * meal category itself is removed in "Listen & Kategorien" (mirrors
 * deleteCuisineTypeIcon for cuisine types).
 * @param {string} categoryName
 * @returns {Promise<void>}
 */
export async function removeMealCategoryFromImages(categoryName) {
  if (!categoryName) return;
  try {
    const images = await getCategoryImages();
    const affected = images.filter(img => img.categories.includes(categoryName));
    await Promise.all(affected.map((img) =>
      updateCategoryImage(img.id, { categories: img.categories.filter(c => c !== categoryName) })
    ));
  } catch (error) {
    console.error('Error removing meal category from category images:', error);
  }
}
