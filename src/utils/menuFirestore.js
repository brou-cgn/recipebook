/**
 * Menu Firestore Utilities
 * Handles menu data storage and real-time sync with Firestore
 */

import { db, functions } from '../firebase';
import {
  collection,
  doc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp,
  query,
  where,
  limit,
  deleteField,
  FieldPath
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { aboFehler } from './aboFehler';
import { removeUndefinedFields } from './firestoreUtils';

/**
 * Validate that gridImage is a Firebase Storage URL, not a Base64 data-URL.
 * Base64 strings must never be persisted to Firestore to avoid document size limits.
 *
 * @param {string|null|undefined} gridImage - The gridImage value to validate
 * @returns {boolean} True if valid (Storage URL or empty), false if invalid (Base64 or unknown)
 */
export function isValidGridImage(gridImage) {
  if (!gridImage) return true; // null/undefined/empty is OK

  // Reject Base64 data-URLs
  if (gridImage.startsWith('data:image/')) {
    console.error('[menuFirestore] gridImage is a Base64 string - refusing to save to Firestore');
    return false;
  }

  // Accept Firebase Storage URLs
  if (gridImage.startsWith('https://firebasestorage.googleapis.com/')) {
    return true;
  }

  console.warn('[menuFirestore] gridImage has an unexpected format:', gridImage.substring(0, 100));
  return false;
}

/**
 * Sanitize menu data before writing to Firestore.
 * Clears any gridImage that is not a Firebase Storage URL and drops `textUebersetzung`: the
 * translated name and description are written by the Cloud Function uebersetzeMenueTexte only
 * (Mehrsprachigkeit PR 6u, firestore.rules), so a copied menu must not bring one along.
 *
 * @param {Object} menuData - Raw menu data
 * @returns {Object} Sanitized menu data safe to persist
 */
function sanitizeMenuData(menuData) {
  // eslint-disable-next-line no-unused-vars
  const { textUebersetzung, ...daten } = menuData;
  if (!isValidGridImage(daten.gridImage)) {
    console.error('[menuFirestore] Invalid gridImage detected - setting to null before save');
    return { ...daten, gridImage: null };
  }
  return daten;
}

// Obergrenze je Abfrage (AGENTS.md, Datenzugriff: nie eine ganze Collection lesen).
// Heute sind es wenige Dutzend Menüs; die Grenze schützt vor einem Ausreißer.
export const MAX_MENUES = 500;
// Menüs, die an einem Event hängen: in der App eines oder wenige.
const MAX_MENUES_JE_EVENT = 50;

/**
 * Set up real-time listener for menus
 * Fragt gezielt ab, was der Nutzer lesen darf (Tech-Check S38, firestore.rules):
 * Admins alle Menüs, alle anderen die öffentlichen (privat == false) und die eigenen.
 * Private Menüs anderer erreichen den Browser nicht mehr. Ein Menü ohne Feld privat
 * fände die Abfrage nicht; der Altbestand hat es seit dem 21.12.2026.
 * @param {string} userId - Current user ID
 * @param {boolean} isAdmin - Whether current user is an admin
 * @param {Function} callback - Callback function that receives menus array
 * @returns {Function} Unsubscribe function
 */
export const subscribeToMenus = (userId, isAdmin, callback) => {
  const menusRef = collection(db, 'menus');
  const abfragen = isAdmin
    ? [query(menusRef, limit(MAX_MENUES))]
    : [
      query(menusRef, where('privat', '==', false), limit(MAX_MENUES)),
      ...(userId ? [query(menusRef, where('authorId', '==', userId), limit(MAX_MENUES))] : []),
    ];

  // Je Abfrage das letzte Ergebnis; gemeldet wird erst, wenn jede einmal geantwortet hat,
  // damit die Liste nicht erst halb und dann vollständig erscheint.
  const teile = abfragen.map(() => null);
  const melde = () => {
    if (teile.some((teil) => teil === null)) return;
    const nachId = new Map();
    teile.forEach((teil) => teil.forEach((menu) => nachId.set(menu.id, menu)));
    callback([...nachId.values()]);
  };

  const abmelden = abfragen.map((abfrage, index) => onSnapshot(abfrage, (snapshot) => {
    const menus = [];
    snapshot.forEach((doc) => {
      menus.push({ id: doc.id, ...doc.data() });
    });
    teile[index] = menus;
    melde();
  }, aboFehler('menus', (error) => {
    console.error('Error subscribing to menus:', error);
    teile[index] = [];
    melde();
  })));

  return () => abmelden.forEach((abmelde) => abmelde());
};

/**
 * Add a new menu to Firestore
 * Der Freigabe-Link (shareId) entsteht gleich mit, wie bei neuen Rezepten, im selben Schreibvorgang. Immer ein frischer:
 * Eine mitgebrachte shareId würde zwei Menüs unter denselben Link stellen.
 * @param {Object} menu - Menu object
 * @param {string} authorId - ID of the user creating the menu
 * @returns {Promise<Object>} Promise resolving to the created menu with ID
 */
export const addMenu = async (menu, authorId) => {
  try {
    const menuData = {
      ...sanitizeMenuData(menu),
      authorId,
      privat: true,
      shareId: crypto.randomUUID(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    
    // Remove undefined fields before sending to Firestore
    const cleanedData = removeUndefinedFields(menuData);
    
    const docRef = await addDoc(collection(db, 'menus'), cleanedData);
    
    return {
      id: docRef.id,
      ...cleanedData
    };
  } catch (error) {
    console.error('Error adding menu:', error);
    throw error;
  }
};

/**
 * Update an existing menu in Firestore
 * @param {string} menuId - ID of the menu to update
 * @param {Object} updates - Object containing fields to update
 * @returns {Promise<void>}
 */
export const updateMenu = async (menuId, updates) => {
  try {
    const menuRef = doc(db, 'menus', menuId);
    const updateData = {
      ...sanitizeMenuData(updates),
      updatedAt: serverTimestamp()
    };
    
    // Remove undefined fields before sending to Firestore
    const cleanedData = removeUndefinedFields(updateData);
    
    await updateDoc(menuRef, cleanedData);
  } catch (error) {
    console.error('Error updating menu:', error);
    throw error;
  }
};

/**
 * Weinbegleitung eines Menüs speichern (Snapshot, Tracker docs/vorhaben/weinbegleitung.md).
 * Schreibt nur das Feld `weinbegleitung`; `updatedAt` bleibt, damit die Menüliste nicht
 * umsortiert. Rules: wie jedes Menü-Update ab Rolle edit.
 * @param {string} menuId
 * @param {Object} snapshot - Ergebnis von erstelleSnapshot (src/utils/weinbegleitung/menue.js)
 * @returns {Promise<void>}
 */
export const saveMenuWeinbegleitung = async (menuId, snapshot) => {
  const menuRef = doc(db, 'menus', menuId);
  await updateDoc(menuRef, { weinbegleitung: snapshot });
};

/**
 * Uhrzeit je Gang speichern (Abendplaner Paket 10, src/utils/ablauf/gangZeiten.js). Schreibt nur das Feld
 * `gangZeiten`; `updatedAt` bleibt wie bei der Weinbegleitung. Rules: nur Autor und Admin.
 * Ohne Netz bleibt das Promise offen, bis die Verbindung wieder da ist; der lokale Stand gilt sofort.
 * @param {string} menuId
 * @param {Array<{sektionName: string, beginn: number}>|null} gangZeiten - null entfernt das Feld
 * @returns {Promise<void>}
 */
export const saveMenuGangZeiten = async (menuId, gangZeiten) => {
  const menuRef = doc(db, 'menus', menuId);
  await updateDoc(menuRef, { gangZeiten: gangZeiten ?? deleteField() });
};

/**
 * Ablauf des Abends als Momentaufnahme speichern (Abendplaner Paket 10, Aufbau: erstellePlan in
 * src/utils/ablauf/menuePlan.js). Schreibt nur das Feld `ablauf`, sonst wie saveMenuGangZeiten. Rückt dabei ein Gang nach
 * hinten, steht seine Uhrzeit im selben Schreibvorgang: Einzeln gälte der Plan dazwischen als veraltet.
 * @param {string} menuId
 * @param {Object} ablauf
 * @param {Array<{sektionName: string, beginn: number}>} [gangZeiten]
 * @returns {Promise<void>}
 */
export const saveMenuAblauf = async (menuId, ablauf, gangZeiten) => {
  await updateDoc(doc(db, 'menus', menuId), { ablauf, ...(gangZeiten ? { gangZeiten } : {}) });
};

/**
 * Einen Schritt im Ablauf abhaken oder den Haken wegnehmen (Aufbau: src/utils/ablauf/haken.js). Schreibt nur diesen einen
 * Haken, damit sich zwei Geräte nicht überschreiben, sonst wie saveMenuGangZeiten.
 * @param {string} menuId
 * @param {string} kennung - des Schritts, darf jedes Zeichen enthalten
 * @param {{am: number, fuer: string}|null} haken - null nimmt ihn weg
 * @returns {Promise<void>}
 */
export const saveMenuAblaufHaken = async (menuId, kennung, haken) => {
  await updateDoc(doc(db, 'menus', menuId), new FieldPath('ablaufHaken', kennung), haken ?? deleteField());
};

/**
 * Delete a menu from Firestore
 * @param {string} menuId - ID of the menu to delete
 * @returns {Promise<void>}
 */
export const deleteMenu = async (menuId) => {
  try {
    const menuRef = doc(db, 'menus', menuId);
    await deleteDoc(menuRef);
  } catch (error) {
    console.error('Error deleting menu:', error);
    throw error;
  }
};

/**
 * Get all menus linked to a given event (one-time fetch).
 * @param {string} eventOwnerId - uid of the event's owner (menu.eventOwnerId)
 * @param {string} eventId - ID of the linked event (menu.eventId)
 * @returns {Promise<Array>} Promise resolving to the linked menus
 */
export const getMenusByEventId = async (eventOwnerId, eventId) => {
  try {
    const menusRef = collection(db, 'menus');
    const q = query(
      menusRef,
      where('eventId', '==', eventId),
      where('eventOwnerId', '==', eventOwnerId),
      limit(MAX_MENUES_JE_EVENT),
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
  } catch (error) {
    console.error('Error getting menus by eventId:', error);
    return [];
  }
};

/**
 * Get a menu by its shareId (public access, no authentication required)
 * Läuft für alle über die Cloud Function getSharedMenuByShareId (Tech-Check S38): Ein
 * geteiltes Menü kann privat sein, und private Menüs anderer lesen Mitglieder nicht direkt.
 * @param {string} shareId - The shareId of the menu
 * @returns {Promise<Object|null>} Promise resolving to the menu or null if not found
 */
export const getMenuByShareId = async (shareId) => {
  try {
    const getSharedMenu = httpsCallable(functions, 'getSharedMenuByShareId');
    const result = await getSharedMenu({ shareId });
    return result?.data?.menu || null;
  } catch (error) {
    if (error?.code === 'functions/not-found') {
      return null;
    }
    console.error('Error getting menu by shareId:', error);
    return null;
  }
};

/**
 * Weine und Sekt eines geteilten Menüs für die Weinbegleitung auf der Freigabe-Seite
 * (Callable getSharedMenuWeine): `event` aus dem verknüpften Event, `menue` aus den Abschnitten.
 * Gäste ohne Anmeldung lesen keine Getränke-Bibliothek, das Event darf nur sein Besitzer lesen.
 * Je Wein nur id, name, photoUrl, kategorie, rebsorten und geschmacksprofil. Schlägt der Abruf
 * fehl, bleiben beide Listen leer: Die Seite bleibt bedienbar und zeigt die Weinstile.
 * @param {string} shareId - shareId des Menüs
 * @returns {Promise<{event: Object[], menue: Object[]}>}
 */
export const getSharedMenuWeine = async (shareId) => {
  const leer = { event: [], menue: [] };
  if (!shareId) return leer;
  try {
    const abrufen = httpsCallable(functions, 'getSharedMenuWeine');
    const result = await abrufen({ shareId });
    const daten = result?.data || {};
    return {
      event: Array.isArray(daten.event) ? daten.event : [],
      menue: Array.isArray(daten.menue) ? daten.menue : [],
    };
  } catch (error) {
    console.error('Error getting wines of shared menu:', error);
    return leer;
  }
};

/**
 * Enable sharing for a menu by generating a shareId
 * @param {string} menuId - ID of the menu
 * @returns {Promise<string>} Promise resolving to the generated shareId
 */
export const enableMenuSharing = async (menuId) => {
  const shareId = crypto.randomUUID();
  await updateMenu(menuId, { shareId });
  return shareId;
};

/**
 * Disable sharing for a menu by removing the shareId
 * @param {string} menuId - ID of the menu
 * @returns {Promise<void>}
 */
export const disableMenuSharing = async (menuId) => {
  try {
    const menuRef = doc(db, 'menus', menuId);
    await updateDoc(menuRef, { shareId: deleteField(), updatedAt: serverTimestamp() });
  } catch (error) {
    console.error('Error disabling menu sharing:', error);
    throw error;
  }
};

/**
 * Update the portion count for a specific recipe in a menu
 * @param {string} menuId - ID of the menu
 * @param {string} recipeId - ID of the recipe
 * @param {number} portionCount - Number of portions to store
 * @returns {Promise<void>}
 */
export const updateMenuPortionCount = async (menuId, recipeId, portionCount) => {
  try {
    const menuRef = doc(db, 'menus', menuId);
    await updateDoc(menuRef, {
      [`portionCounts.${recipeId}`]: portionCount,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    console.error('Error updating menu portion count:', error);
    throw error;
  }
};
