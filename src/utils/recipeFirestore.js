/**
 * Recipe Firestore Utilities
 * Handles recipe data storage and real-time sync with Firestore
 */

import { db, auth, functions } from '../firebase';
import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp,
  increment,
  query,
  where,
  deleteField,
  FieldPath,
  runTransaction,
  writeBatch
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { removeUndefinedFields } from './firestoreUtils';
import { istOffenerImport } from './importJobSchreiber';
import { legeImportFotosAb, loescheImportFotos, verwerfeImportFotos } from './importFotosFirestore';
import { merkeKategorieBilder } from './rezeptBilder';

/**
 * Signed-out visitors and anonymous guests may not read /recipes directly
 * (firestore.rules); they go through Cloud Functions instead.
 */
const isUnauthenticatedOrGuest = () => !auth.currentUser || auth.currentUser.isAnonymous;

/**
 * Load the recipes an anonymous guest may see. The filtering (public, no
 * draft, no list-locked recipe) happens server-side in getGuestRecipes, so
 * the guest's browser never receives other recipes. No live updates: the
 * list is fetched once.
 * @param {Function} callback - Receives the recipes array
 * @returns {Function} Cancel function (drops a late response)
 */
export const loadGuestRecipes = (callback) => {
  let cancelled = false;
  httpsCallable(functions, 'getGuestRecipes')()
    .then((result) => {
      if (cancelled) return;
      const recipes = Array.isArray(result?.data?.recipes) ? result.data.recipes : [];
      // Kategoriebilder der Rezepte ohne eigenes Bild, je Bild einmal (rezeptBilder.js)
      merkeKategorieBilder(result?.data?.kategorieBilder);
      callback(recipes.filter((recipe) => !recipe.isTemp));
    })
    .catch((error) => {
      console.error('Error loading guest recipes:', error);
      if (!cancelled) callback([]);
    });
  return () => {
    cancelled = true;
  };
};

/**
 * Decide which recipes the current user may see. Private (draft) recipes are
 * shown only to admins and their authors; group recipes only to members of
 * that group (and admins), unless published to the public list.
 * Kept separate from the listener so a change of the user's groups re-filters
 * the recipes already loaded instead of re-subscribing to the collection.
 * @param {Array} recipes - Recipes as delivered by subscribeToRecipes
 * @param {Object} options
 * @param {string} options.userId - Current user ID
 * @param {boolean} options.isAdmin - Whether current user is an admin
 * @param {string[]} [options.userGroupIds=[]] - IDs of groups the current user belongs to
 * @param {string[]} [options.publicGroupIds=[]] - IDs of groups visible to everyone
 * @returns {Array} The visible recipes, in their original order
 */
export const filterVisibleRecipes = (recipes, { userId, isAdmin, userGroupIds = [], publicGroupIds = [] }) =>
  recipes.filter((recipe) => {
    // Group recipes are only visible to group members (and admins),
    // unless the recipe has been published to the public list.
    if (recipe.groupId && !recipe.publishedToPublic) {
      if (!isAdmin && !userGroupIds.includes(recipe.groupId) && !publicGroupIds.includes(recipe.groupId)) {
        return false;
      }
    }

    // Include recipe if it's public OR if it's private and (user is admin OR recipe author)
    return !recipe.isPrivate || isAdmin || recipe.authorId === userId;
  });

/**
 * Set up real-time listener for recipes.
 * Delivers every recipe except pending background imports (isTemp); which of
 * them the user may see is decided by filterVisibleRecipes.
 * @param {Function} callback - Callback function that receives recipes array
 * @returns {Function} Unsubscribe function
 */
export const subscribeToRecipes = (callback) => {
  const recipesRef = collection(db, 'recipes');

  return onSnapshot(recipesRef, (snapshot) => {
    const recipes = [];
    snapshot.forEach((doc) => {
      const recipe = {
        id: doc.id,
        ...doc.data()
      };

      // Pending background imports (isTemp) are not real recipes yet — they
      // only surface in the "Neues Rezept hinzufügen" pending-imports review
      // list (see subscribeToTempRecipes), never in the main recipe list.
      if (recipe.isTemp) {
        return;
      }

      recipes.push(recipe);
    });
    callback(recipes);
  }, (error) => {
    console.error('Error subscribing to recipes:', error);
    callback([]);
  });
};

/**
 * Get all recipes (one-time fetch)
 * Filters private (draft) recipes to only show to admins and recipe authors
 * @param {string} userId - Current user ID (to filter private recipes)
 * @param {boolean} isAdmin - Whether current user is an admin
 * @returns {Promise<Array>} Promise resolving to array of recipes
 */
export const getRecipes = async (userId, isAdmin) => {
  try {
    const recipesRef = collection(db, 'recipes');
    const snapshot = await getDocs(recipesRef);
    const recipes = [];
    snapshot.forEach((doc) => {
      const recipe = {
        id: doc.id,
        ...doc.data()
      };

      // Pending background imports (isTemp) are not real recipes yet.
      if (recipe.isTemp) {
        return;
      }

      // Include recipe if it's public OR if it's private and (user is admin OR recipe author)
      if (!recipe.isPrivate || isAdmin || recipe.authorId === userId) {
        recipes.push(recipe);
      }
    });
    return recipes;
  } catch (error) {
    console.error('Error getting recipes:', error);
    return [];
  }
};

/**
 * Set up a real-time listener for the current user's pending background
 * imports (recipes saved with isTemp:true, awaiting review on the "Neues
 * Rezept hinzufügen" page).
 * @param {string} userId - Current user ID (only their own temp imports are returned)
 * @param {Function} callback - Callback function that receives the temp recipes array
 * @returns {Function} Unsubscribe function
 */
export const subscribeToTempRecipes = (userId, callback) => {
  if (!userId) {
    callback([]);
    return () => {};
  }

  const recipesRef = collection(db, 'recipes');
  const q = query(recipesRef, where('authorId', '==', userId), where('isTemp', '==', true));

  return onSnapshot(q, (snapshot) => {
    const recipes = [];
    snapshot.forEach((doc) => {
      recipes.push({ id: doc.id, ...doc.data() });
    });
    callback(recipes);
  }, (error) => {
    console.error('Error subscribing to temp recipes:', error);
    callback([]);
  });
};

/** Import-Job und seine Fotos in einem Schreibvorgang: entweder beides oder nichts. */
const legeImportMitFotosAn = async (rezept, authorId, fotos) => {
  const rezeptRef = doc(collection(db, 'recipes'));
  const stapel = writeBatch(db);
  legeImportFotosAb(stapel, rezeptRef.id, authorId, fotos);
  stapel.set(rezeptRef, rezept);
  await stapel.commit();
  return rezeptRef;
};

/**
 * Add a new recipe to Firestore
 * @param {Object} recipe - Recipe object
 * @param {string} authorId - ID of the user creating the recipe
 * @param {Object} [optionen]
 * @param {string[]} [optionen.importFotos] - Fotos eines Import-Jobs; sie werden im selben
 *   Schreibvorgang neben dem Rezept abgelegt (importFotosFirestore.js)
 * @returns {Promise<Object>} Promise resolving to the created recipe with ID
 */
export const addRecipe = async (recipe, authorId, { importFotos = [] } = {}) => {
  try {
    // ratingAvg/ratingCount, weinprofil und titelUebersetzung schreiben nur Cloud Functions
    // (Tech-Check S29, Mehrsprachigkeit); firestore.rules lehnt sie beim Anlegen ab. Exportierte
    // Rezepte im Sammelimport und Rezeptversionen bringen sie mit – ein neues Rezept startet
    // ohne Bewertung, Profil und Übersetzung (die übersetzt dann der Trigger).
    // authorName (Name als Text aus dem alten CSV-Import) liest die App nicht, sie löst authorId
    // auf; ein exportiertes Rezept bringt ihn nicht wieder ins Rezept (Tech-Check S39).
    const { ratingAvg, ratingCount, weinprofil, titelUebersetzung, authorName, ...ohneFunctionFelder } = recipe;
    const recipeData = {
      ...ohneFunctionFelder,
      authorId,
      createdAt: recipe.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    
    // Remove undefined fields before sending to Firestore
    const cleanedData = removeUndefinedFields(recipeData);
    
    const docRef = importFotos.length > 0
      ? await legeImportMitFotosAn(cleanedData, authorId, importFotos)
      : await addDoc(collection(db, 'recipes'), cleanedData);

    // Increment recipe_count for the author
    if (authorId) {
      try {
        await updateDoc(doc(db, 'users', authorId), { recipe_count: increment(1) });
      } catch (countError) {
        // Log but do not re-throw: the recipe has already been saved successfully.
        console.error('Error incrementing recipe count for author:', countError);
      }
    }

    return {
      id: docRef.id,
      ...cleanedData
    };
  } catch (error) {
    console.error('Error adding recipe:', error);
    throw error;
  }
};

/**
 * Felder, die beim Speichern eines bestehenden Rezepts aus dem Formular
 * gelöscht werden (als deleteField()-Sentinels für updateRecipe).
 *
 * - isTemp, kulinarikVorschlag: dienen nur der Prüfung eines Imports und
 *   fallen beim Bestätigen weg.
 * - importSource: Schnappschuss der Importquelle, nur zum Neustart eines
 *   unfertigen Imports nötig (bei Foto-Importen die Fotos selbst, teils mit
 *   GPS). Er fällt beim Bestätigen weg und ebenso beim Bearbeiten eines älteren
 *   Rezepts, das ihn noch trägt (Tech-Check S33). Den Link daraus übernimmt das
 *   Formular vorher nach sourceUrl (quellenLinkAusImport).
 * @param {Object} recipe - Das Rezept, wie es ins Formular geladen wurde
 * @returns {Object}
 */
export const importFelderZumLoeschen = (recipe) => ({
  ...(recipe?.isTemp ? { isTemp: deleteField(), kulinarikVorschlag: deleteField() } : {}),
  ...(recipe?.importSource !== undefined ? { importSource: deleteField() } : {}),
});

// Felder, die im Formular leer ankommen können. Ein leeres Feld lässt das Formular
// weg (portionen, kochdauer und notizen als undefined, sourceUrl ganz); updateRecipe filtert
// undefined heraus. Ohne Löschung bliebe beim Bearbeiten der alte Wert stehen.
// sourceUrl hat derzeit kein Eingabefeld und kommt unverändert zurück; es steht
// hier, damit ein leer ankommender Link nicht still stehen bleibt.
const LEERBARE_FORMULARFELDER = Object.freeze(['portionen', 'kochdauer', 'sourceUrl', 'notizen']);
const istGesetzt = (wert) => wert !== undefined && wert !== null && wert !== '';

/**
 * Felder, die beim Speichern eines bestehenden Rezepts im Formular geleert
 * wurden (als deleteField()-Sentinels für updateRecipe): portionen, kochdauer,
 * sourceUrl und notizen werden gelöscht, wenn sie vorher gesetzt waren und jetzt fehlen.
 * Gilt beim Bearbeiten und beim Bestätigen eines Imports. Neue Rezepte und
 * Versionen brauchen das nicht, dort fehlt ein leeres Feld ohnehin.
 * @param {Object} vorher - Das Rezept, wie es ins Formular geladen wurde
 * @param {Object} updates - Die Formulardaten beim Speichern
 * @returns {Object}
 */
export const geleerteFelderZumLoeschen = (vorher, updates) => Object.fromEntries(
  LEERBARE_FORMULARFELDER
    .filter((feld) => istGesetzt(vorher?.[feld]) && !istGesetzt(updates?.[feld]))
    .map((feld) => [feld, deleteField()]),
);

/**
 * Schreibt einen Import-Job (RecipeImportQueueContext) nur, solange das Rezept
 * noch ein unfertiger Import ist (istOffenerImport), geprüft in einer
 * Transaktion. So landet ein später Erfolg oder Fehler nicht in einem Rezept,
 * das inzwischen bestätigt wurde (Tech-Check F26): Ohne Prüfung setzte ein
 * später Erfolg isTemp zurück und überschrieb die geprüften Inhalte, ein später
 * Fehler hinterließ importStatus 'error' im fertigen Rezept.
 *
 * Mit dem Ergebnis (nurLaufend: false) gehen die abgelegten Fotos des Imports
 * (importFotosFirestore.js), falls der Server sie nicht schon gelöscht hat.
 * @param {string} recipeId - ID des Import-Jobs (recipes/{id})
 * @param {Object} updates - Zu schreibende Felder, wie bei updateRecipe
 * @param {{nurLaufend?: boolean}} [optionen] - siehe istOffenerImport
 * @returns {Promise<boolean>} true, wenn geschrieben wurde; false, wenn das
 *   Rezept kein unfertiger Import mehr ist
 */
export const aktualisiereOffenenImport = async (recipeId, updates, optionen) => {
  const recipeRef = doc(db, 'recipes', recipeId);
  const daten = removeUndefinedFields({ ...updates, updatedAt: serverTimestamp() });
  return runTransaction(db, async (transaction) => {
    const snap = await transaction.get(recipeRef);
    const job = snap.exists() ? snap.data() : null;
    if (!istOffenerImport(job, optionen)) return false;
    transaction.update(recipeRef, daten);
    if (optionen?.nurLaufend === false) loescheImportFotos(transaction, recipeId, job.importSource);
    return true;
  });
};

/**
 * Eine Zeile der Mise en Place umbenennen, entfernen oder zurückholen (Aufbau: src/utils/ablauf/miseZeilen.js). Schreibt nur diesen
 * einen Eintrag, damit sich zwei Geräte nicht überschreiben. `updatedAt` bleibt: Am Rezept selbst ändert sich nichts.
 * @param {string} recipeId
 * @param {string} schluessel - der Zeile, darf jedes Zeichen enthalten
 * @param {{text?: string, menge?: {faktor: number, zeile: string}, rest?: string, weg?: true}|null} eintrag - null: alles wie von selbst
 * @returns {Promise<void>}
 */
export const saveRecipeMiseZeile = async (recipeId, schluessel, eintrag) => {
  await updateDoc(doc(db, 'recipes', recipeId), new FieldPath('miseZeilen', schluessel), eintrag ?? deleteField());
};

/**
 * Update an existing recipe in Firestore
 * @param {string} recipeId - ID of the recipe to update
 * @param {Object} updates - Object containing fields to update
 * @param {string} [previousAuthorId] - The author ID before the update (to detect author changes)
 * @returns {Promise<void>}
 */
export const updateRecipe = async (recipeId, updates, previousAuthorId) => {
  try {
    const recipeRef = doc(db, 'recipes', recipeId);
    const updateData = {
      ...updates,
      updatedAt: serverTimestamp()
    };
    
    // Remove undefined fields before sending to Firestore
    const cleanedData = removeUndefinedFields(updateData);
    
    await updateDoc(recipeRef, cleanedData);

    // Handle author change: update recipe counts if author changed
    const newAuthorId = updates.authorId;
    if (previousAuthorId && newAuthorId && previousAuthorId !== newAuthorId) {
      try {
        await updateDoc(doc(db, 'users', previousAuthorId), { recipe_count: increment(-1) });
        await updateDoc(doc(db, 'users', newAuthorId), { recipe_count: increment(1) });
      } catch (countError) {
        // Log but do not re-throw: the recipe has already been saved successfully.
        // Author count is a secondary stat that can be corrected later.
        console.error('Error updating recipe counts after author change:', countError);
      }
    }
  } catch (error) {
    console.error('Error updating recipe:', error);
    throw error;
  }
};

/**
 * Delete a recipe from Firestore
 * @param {string} recipeId - ID of the recipe to delete
 * @returns {Promise<void>}
 */
export const deleteRecipe = async (recipeId) => {
  try {
    // Read the recipe first so we know which author to update, but
    // delete the document itself right away — UI that reacts to the recipe
    // being gone (e.g. onSnapshot listeners) is only unblocked once this
    // deleteDoc lands, so the import cleanup and the recipe_count
    // decrement (both slower, unrelated network calls) must not sit in
    // front of it or the UI appears to hang/ignore the delete.
    // Seine Fotos löscht der Server, wenn kein anderes Rezept sie zeigt (functions/shared/rezeptFotos.js).
    const recipeRef = doc(db, 'recipes', recipeId);
    const recipeSnap = await getDoc(recipeRef);
    await deleteDoc(recipeRef);

    if (recipeSnap.exists()) {
      const recipeData = recipeSnap.data();

      // Verworfener Import: seine Fotos gehen mit. Bleiben sie liegen, löscht sie der Server nach 30 Tagen.
      await verwerfeImportFotos(recipeId, recipeData.importSource).catch((fotoFehler) => {
        console.error('Fehler beim Löschen der Import-Fotos:', fotoFehler);
      });

      // Decrement recipe_count for the author
      if (recipeData.authorId) {
        await updateDoc(doc(db, 'users', recipeData.authorId), { recipe_count: increment(-1) });
      }
    }
  } catch (error) {
    console.error('Error deleting recipe:', error);
    throw error;
  }
};

/**
 * Get multiple recipes by their IDs (for use in shared views)
 * @param {string[]} recipeIds - Array of recipe IDs
 * @returns {Promise<Array>} Promise resolving to array of recipes (only those that exist and are accessible)
 */
export const getRecipesByIds = async (recipeIds, { shareId } = {}) => {
  if (!recipeIds || recipeIds.length === 0) return [];
  try {
    if (isUnauthenticatedOrGuest() && shareId) {
      const getSharedRecipes = httpsCallable(functions, 'getSharedRecipesByIds');
      const result = await getSharedRecipes({ shareId, recipeIds });
      merkeKategorieBilder(result?.data?.kategorieBilder);
      return Array.isArray(result?.data?.recipes) ? result.data.recipes : [];
    }

    const promises = recipeIds.map(id => getDoc(doc(db, 'recipes', id)));
    const snaps = await Promise.all(promises);
    return snaps
      .filter(snap => snap.exists())
      .map(snap => ({ id: snap.id, ...snap.data() }));
  } catch (error) {
    console.error('Error getting recipes by IDs:', error);
    return [];
  }
};

/**
 * Get a recipe by its shareId (public access, no authentication required)
 * @param {string} shareId - The shareId of the recipe
 * @returns {Promise<Object|null>} Promise resolving to the recipe or null if not found
 */
export const getRecipeByShareId = async (shareId) => {
  try {
    if (isUnauthenticatedOrGuest()) {
      const getSharedRecipe = httpsCallable(functions, 'getSharedRecipeByShareId');
      const result = await getSharedRecipe({ shareId });
      merkeKategorieBilder(result?.data?.kategorieBilder);
      return result?.data?.recipe || null;
    }

    const recipesRef = collection(db, 'recipes');
    const q = query(recipesRef, where('shareId', '==', shareId));
    const snapshot = await getDocs(q);
    if (snapshot.empty) return null;
    const recipeDoc = snapshot.docs[0];
    return { id: recipeDoc.id, ...recipeDoc.data() };
  } catch (error) {
    if (error?.code === 'functions/not-found') {
      return null;
    }
    console.error('Error getting recipe by shareId:', error);
    return null;
  }
};

/**
 * Verlinkte Rezepte eines geteilten Rezepts (Zutaten „#recipe:…“) für die
 * Freigabe-Seite, auch mehrstufig. Läuft für alle über die Cloud Function
 * getSharedLinkedRecipes: Sie entscheidet, was der Link mit freigibt
 * (kein Entwurf, öffentlich oder in der Liste des geteilten Rezepts), für
 * Gäste wie für angemeldete Mitglieder gleich.
 * Ohne Antwort (Fehler, Function noch nicht deployt) eine leere Liste: Das
 * Rezept selbst bleibt lesbar, nur die Verlinkungen öffnen dann nicht.
 * @param {string} shareId - The shareId of the shared recipe
 * @returns {Promise<Array>} Linked recipes (with id)
 */
export const getSharedLinkedRecipes = async (shareId) => {
  try {
    const getLinkedRecipes = httpsCallable(functions, 'getSharedLinkedRecipes');
    const result = await getLinkedRecipes({ shareId });
    merkeKategorieBilder(result?.data?.kategorieBilder);
    return Array.isArray(result?.data?.recipes) ? result.data.recipes : [];
  } catch (error) {
    // Unbekannter Link: Das meldet schon getRecipeByShareId (Seite „nicht gefunden“)
    if (error?.code !== 'functions/not-found') {
      console.error('Error loading linked recipes for share:', error);
    }
    return [];
  }
};

/**
 * Enable sharing for a recipe by generating a shareId
 * @param {string} recipeId - ID of the recipe
 * @returns {Promise<string>} Promise resolving to the generated shareId
 */
export const enableRecipeSharing = async (recipeId) => {
  const shareId = crypto.randomUUID();
  await updateRecipe(recipeId, { shareId });
  return shareId;
};

/**
 * Disable sharing for a recipe by removing the shareId
 * @param {string} recipeId - ID of the recipe
 * @returns {Promise<void>}
 */
export const disableRecipeSharing = async (recipeId) => {
  try {
    const recipeRef = doc(db, 'recipes', recipeId);
    await updateDoc(recipeRef, { shareId: deleteField(), updatedAt: serverTimestamp() });
  } catch (error) {
    console.error('Error disabling recipe sharing:', error);
    throw error;
  }
};

/**
 * Reset the WhatsApp thumbnail for a recipe by deleting the imageThumbnail field.
 * The next time the recipe is shared via WhatsApp, a new thumbnail will be generated.
 * @param {string} recipeId - ID of the recipe
 * @returns {Promise<void>}
 */
export const resetRecipeThumbnail = async (recipeId) => {
  try {
    const recipeRef = doc(db, 'recipes', recipeId);
    await updateDoc(recipeRef, { imageThumbnail: deleteField(), updatedAt: serverTimestamp() });
  } catch (error) {
    console.error('Error resetting recipe thumbnail:', error);
    throw error;
  }
};

/**
 * Recalculate the recipe_count field for all users from the existing recipes.
 * addRecipe/updateRecipe/deleteRecipe keep the counts current, so this is
 * only a manual repair (Benutzerverwaltung) for counts that have drifted.
 * Reads the whole recipes and users collections; writes only users whose
 * count differs. Safe to run multiple times as it sets (not increments) the count.
 * @returns {Promise<number>} Number of user documents corrected
 */
export const initializeRecipeCounts = async () => {
  try {
    // Fetch all recipes
    const recipesRef = collection(db, 'recipes');
    const recipesSnap = await getDocs(recipesRef);

    // Count recipes per author
    const countsByAuthor = {};
    recipesSnap.forEach((recipeDoc) => {
      const { authorId } = recipeDoc.data();
      if (authorId) {
        countsByAuthor[authorId] = (countsByAuthor[authorId] || 0) + 1;
      }
    });

    // Fetch all users
    const usersRef = collection(db, 'users');
    const usersSnap = await getDocs(usersRef);

    // Update recipe_count only where it differs, so unchanged users trigger
    // no write (and no syncPublicProfile run)
    const updates = [];
    usersSnap.forEach((userDoc) => {
      const count = countsByAuthor[userDoc.id] || 0;
      if (userDoc.data().recipe_count !== count) {
        updates.push(updateDoc(doc(db, 'users', userDoc.id), { recipe_count: count }));
      }
    });

    await Promise.all(updates);
    return updates.length;
  } catch (error) {
    console.error('Error initializing recipe counts:', error);
    throw error;
  }
};

/**
 * Seed sample recipes if none exist
 * Uses a flag in Firestore settings to ensure seeding only happens once
 * @param {string} authorId - ID of the user to set as author
 * @returns {Promise<void>}
 */
export const seedSampleRecipes = async (authorId) => {
  try {
    // Check if seeding has already been done
    const { doc: firestoreDoc, getDoc, setDoc } = await import('firebase/firestore');
    const { db } = await import('../firebase');
    
    const settingsRef = firestoreDoc(db, 'settings', 'app');
    const settingsSnap = await getDoc(settingsRef);
    
    // If settings exist and recipesSeeded flag is true, skip seeding
    if (settingsSnap.exists() && settingsSnap.data().recipesSeeded) {
      return;
    }
    
    // Double-check recipes collection is empty
    // Use admin access (true) to check all recipes, including private ones
    const recipes = await getRecipes(null, true);
    if (recipes.length > 0) {
      // Recipes exist, set the flag and return
      if (settingsSnap.exists()) {
        await import('firebase/firestore').then(({ updateDoc }) =>
          updateDoc(settingsRef, { recipesSeeded: true })
        );
      } else {
        await setDoc(settingsRef, { recipesSeeded: true });
      }
      return;
    }
    
    // Seed sample recipes
    const sampleRecipes = getSampleRecipes();
    
    for (const recipe of sampleRecipes) {
      await addRecipe(recipe, authorId);
    }
    
    // Set the seeded flag
    if (settingsSnap.exists()) {
      await import('firebase/firestore').then(({ updateDoc }) =>
        updateDoc(settingsRef, { recipesSeeded: true })
      );
    } else {
      await setDoc(settingsRef, { recipesSeeded: true });
    }
  } catch (error) {
    console.error('Error seeding sample recipes:', error);
  }
};

/**
 * Get sample recipes data
 * @returns {Array} Array of sample recipe objects
 */
function getSampleRecipes() {
  return [
    {
      title: 'Spaghetti Carbonara',
      image: 'https://images.unsplash.com/photo-1612874742237-6526221588e3?w=400',
      portionen: 4,
      kulinarik: 'Italian',
      schwierigkeit: 3,
      kochdauer: 30,
      speisekategorie: 'Main Course',
      ingredients: [
        '400g Spaghetti',
        '200g Pancetta or Guanciale',
        '4 egg yolks',
        '100g Pecorino Romano cheese',
        'Black pepper',
        'Salt'
      ],
      steps: [
        'Cook spaghetti in salted boiling water according to package instructions.',
        'While pasta cooks, cut pancetta into small pieces and fry until crispy.',
        'In a bowl, mix egg yolks with grated Pecorino Romano and black pepper.',
        'Drain pasta, reserving 1 cup of pasta water.',
        'Add hot pasta to pancetta pan, remove from heat.',
        'Quickly mix in egg mixture, adding pasta water to create a creamy sauce.',
        'Serve immediately with extra cheese and black pepper.'
      ]
    },
    {
      title: 'Classic Margherita Pizza',
      image: 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=400',
      portionen: 2,
      kulinarik: 'Italian',
      schwierigkeit: 2,
      kochdauer: 25,
      speisekategorie: 'Main Course',
      ingredients: [
        '500g Pizza dough',
        '200g San Marzano tomatoes',
        '200g Fresh mozzarella',
        'Fresh basil leaves',
        '2 tbsp Olive oil',
        'Salt',
        'Oregano'
      ],
      steps: [
        'Preheat oven to 250°C (480°F).',
        'Roll out pizza dough to desired thickness.',
        'Crush tomatoes and spread evenly on dough, leaving a border.',
        'Season with salt and oregano.',
        'Tear mozzarella and distribute over the pizza.',
        'Drizzle with olive oil.',
        'Bake for 10-12 minutes until crust is golden.',
        'Top with fresh basil leaves before serving.'
      ]
    },
    {
      title: 'Chocolate Chip Cookies',
      image: 'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?w=400',
      portionen: 24,
      kulinarik: 'American',
      schwierigkeit: 1,
      kochdauer: 40,
      speisekategorie: 'Dessert',
      ingredients: [
        '200g Butter, softened',
        '150g Brown sugar',
        '100g White sugar',
        '2 Eggs',
        '2 tsp Vanilla extract',
        '300g All-purpose flour',
        '1 tsp Baking soda',
        '1/2 tsp Salt',
        '300g Chocolate chips'
      ],
      steps: [
        'Preheat oven to 180°C (350°F).',
        'Cream together butter and both sugars until fluffy.',
        'Beat in eggs and vanilla extract.',
        'In separate bowl, mix flour, baking soda, and salt.',
        'Gradually blend dry ingredients into wet mixture.',
        'Fold in chocolate chips.',
        'Drop spoonfuls of dough onto baking sheets.',
        'Bake for 10-12 minutes until edges are golden.',
        'Cool on baking sheet for 5 minutes before transferring.'
      ]
    }
  ];
}
