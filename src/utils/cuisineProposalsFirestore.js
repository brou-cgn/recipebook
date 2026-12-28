/**
 * Cuisine Proposals Firestore Utilities
 * Handles creation, editing, release and discarding of user-proposed cuisine types.
 *
 * Data model: cuisineProposals/{proposalId}
 *   - name:         string  – proposed cuisine type name (may be edited before release)
 *   - originalName: string  – name as first submitted; used to detect renames on release
 *   - groupName:    string | null – Kulinarikgruppe the type should be assigned to
 *   - released:     boolean – true once the type has been "freigegeben" (approved)
 *   - createdAt:    serverTimestamp
 *   - createdBy:    string – userId of the proposing user
 *   - source:       string – origin of the proposal ('recipe_form' | 'manual')
 */

import { db } from '../firebase';
import {
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  orderBy,
  serverTimestamp,
  limit,
} from 'firebase/firestore';

// Rund 25 Vorschläge (Dezember 2026); über der Grenze fehlten die ältesten.
const MAX_VORSCHLAEGE = 500;

/**
 * Fetch all non-released cuisine proposals, ordered by creation date (newest first).
 * @returns {Promise<Array>} Array of proposal objects (includes Firestore id)
 */
export const getCuisineProposals = async () => {
  try {
    const q = query(
      collection(db, 'cuisineProposals'),
      where('released', '==', false),
      orderBy('createdAt', 'desc'),
      limit(MAX_VORSCHLAEGE)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (error) {
    console.error('Error fetching cuisine proposals:', error);
    return [];
  }
};

/**
 * Add a new cuisine proposal.
 * @param {Object} proposal - Proposal data
 * @param {string} proposal.name - Cuisine type name
 * @param {string|null} proposal.groupName - Kulinarikgruppe name (optional)
 * @param {string} proposal.createdBy - User ID of the creator
 * @param {string} [proposal.source] - Origin of the proposal ('recipe_form' | 'manual'), defaults to 'manual'
 * @returns {Promise<string>} ID of the created document
 */
export const addCuisineProposal = async ({ name, groupName = null, createdBy, source = 'manual' }) => {
  const trimmedName = name.trim();
  const docRef = await addDoc(collection(db, 'cuisineProposals'), {
    name: trimmedName,
    originalName: trimmedName,
    groupName: groupName || null,
    released: false,
    createdAt: serverTimestamp(),
    createdBy,
    source,
  });
  return docRef.id;
};

/**
 * Update a cuisine proposal (name and/or groupName).
 * @param {string} id - Document ID
 * @param {Object} updates - Fields to update (name, groupName)
 * @returns {Promise<void>}
 */
export const updateCuisineProposal = async (id, updates) => {
  const ref = doc(db, 'cuisineProposals', id);
  await updateDoc(ref, updates);
};

/**
 * Mark a cuisine proposal as released (freigegeben).
 * The caller is responsible for also adding the name to the main cuisineTypes list.
 * @param {string} id - Document ID
 * @returns {Promise<void>}
 */
export const releaseCuisineProposal = async (id) => {
  const ref = doc(db, 'cuisineProposals', id);
  await updateDoc(ref, { released: true });
};

/**
 * Discard (verwerfen) a cuisine proposal by deleting its document.
 * The caller is responsible for also removing the name from the main
 * cuisineTypes list (RecipeForm adds it there when the proposal is created).
 * @param {string} id - Document ID
 * @returns {Promise<void>}
 */
export const discardCuisineProposal = async (id) => {
  await deleteDoc(doc(db, 'cuisineProposals', id));
};
