/**
 * Getraenke-Gewichtungsmatrizen (Erwachsene + Kinder) Firestore Utilities.
 * Speichert die admin-editierbaren Basiswerte, die functions/drinkRates.js
 * fuer die Event-Getraenkekalkulation laedt (Collections 'drinkWeights' und
 * 'drinkWeightsChildren', Dokument-ID = Kategorie-ID, siehe
 * DEFAULT_DRINK_WEIGHTS / DEFAULT_CHILDREN_DRINK_WEIGHTS fuer die Vorbelegung).
 */
import { db } from '../firebase';
import {
  collection,
  doc,
  setDoc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  limit,
  query,
} from 'firebase/firestore';
import { aboFehler } from './aboFehler';
import { removeUndefinedFields } from './firestoreUtils';

export const DRINK_WEIGHTS_COLLECTION = 'drinkWeights';
export const CHILDREN_DRINK_WEIGHTS_COLLECTION = 'drinkWeightsChildren';

// Eine Zeile je Getränkekategorie, elf im Dezember 2026.
const MAX_KATEGORIEN = 200;
// Ein Dokument je abgeschlossenem Event.
const MAX_KALIBRIERUNGEN = 500;

const snapshotToMap = (snapshot) => {
  const entries = {};
  snapshot.forEach((entryDoc) => {
    entries[entryDoc.id] = entryDoc.data();
  });
  return entries;
};

const subscribeToCollection = (collectionName, callback) => {
  return onSnapshot(query(collection(db, collectionName), limit(MAX_KATEGORIEN)), (snapshot) => {
    callback(snapshotToMap(snapshot));
  }, aboFehler(collectionName, (error) => {
    if (error?.code === 'permission-denied') {
      console.warn(`${collectionName} subscription skipped: permission denied`);
    } else {
      console.error(`Error subscribing to ${collectionName}:`, error);
    }
    callback({});
  }));
};

const setCollectionEntry = async (collectionName, categoryId, data, updatedBy) => {
  const entryRef = doc(db, collectionName, categoryId);
  const payload = removeUndefinedFields({
    ...data,
    updatedAt: serverTimestamp(),
    updatedBy: updatedBy ?? data?.updatedBy
  });
  await setDoc(entryRef, payload, { merge: true });
};

/** Subscribe to the adults drink weight matrix in realtime. */
export const subscribeToDrinkWeights = (callback) => subscribeToCollection(DRINK_WEIGHTS_COLLECTION, callback);

/** Subscribe to the children drink weight matrix in realtime. */
export const subscribeToChildrenDrinkWeights = (callback) => subscribeToCollection(CHILDREN_DRINK_WEIGHTS_COLLECTION, callback);

/**
 * Create or update one category entry of the adults drink weight matrix.
 * @param {string} categoryId Category id (document id).
 * @param {Object} data Fields to write (basis, winter, sommer, nachmittag).
 * @param {string} [updatedBy] Optional user name / email for the audit field.
 */
export const setDrinkWeightEntry = (categoryId, data, updatedBy) =>
  setCollectionEntry(DRINK_WEIGHTS_COLLECTION, categoryId, data, updatedBy);

/**
 * Create or update one category entry of the children drink weight matrix.
 * @param {string} categoryId Category id (document id).
 * @param {Object} data Fields to write (basis, winter, sommer, nachmittag).
 * @param {string} [updatedBy] Optional user name / email for the audit field.
 */
export const setChildrenDrinkWeightEntry = (categoryId, data, updatedBy) =>
  setCollectionEntry(CHILDREN_DRINK_WEIGHTS_COLLECTION, categoryId, data, updatedBy);

/**
 * Load all calibration snapshots (actual vs. calculated consumption per
 * finished event). Readable per firestore.rules for admins and roles with the
 * eventplanung permission; returns [] on failure.
 */
export const getKalibrierungsSnapshotsOnce = async () => {
  try {
    const snapshot = await getDocs(query(collection(db, 'kalibrierungsSnapshots'), limit(MAX_KALIBRIERUNGEN)));
    return snapshot.docs.map((d) => ({ eventId: d.id, ...d.data() }));
  } catch (error) {
    console.error('Error loading kalibrierungsSnapshots:', error);
    return [];
  }
};
