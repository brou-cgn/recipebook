/**
 * User Management Utilities
 * Handles user data storage, authentication, and admin management using Firebase
 */

import { auth, db, functions } from '../firebase';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInAnonymously,
  signOut,
  updatePassword as firebaseUpdatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  sendPasswordResetEmail as firebaseSendPasswordResetEmail,
  onAuthStateChanged,
  deleteUser as firebaseDeleteAuthUser
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  collection,
  getDocs,
  updateDoc,
  deleteDoc,
  writeBatch,
  limit,
  query,
  arrayUnion,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { logAppCall } from './appCallsFirestore';
import { darfZwischenspeicherLoeschen, loescheZwischenspeicher } from './firestoreZwischenspeicher';
import { loescheOfflineBilder } from './offlineBilder';
import { istSprache } from '../i18n/sprachen';
import { erstelleT } from '../i18n/texte';
import anmeldungTexte from '../i18n/texte/anmeldung';

// Meldungen rund um Anmeldung, Registrierung und Passwort (Mehrsprachigkeit PR 6l): Das Ergebnis trägt den
// Schlüssel in src/i18n/texte/anmeldung.js, die Oberfläche zeigt ihn in der geltenden Sprache (ergebnisText).
// `message` bleibt deutsch, aus demselben Wörterbuch, für die Verwaltung und für Logs.
const tAnmeldungDeutsch = erstelleT(anmeldungTexte, 'de');
const mitMeldung = (ergebnis, schluessel) => ({ ...ergebnis, schluessel, message: tAnmeldungDeutsch(schluessel) });

// Permission roles
export const ROLES = {
  ADMIN: 'admin',
  MODERATOR: 'moderator',
  EDIT: 'edit',
  COMMENT: 'comment',
  READ: 'read',
  GUEST: 'guest'
};

// Cache for current user profile data
let currentUserCache = null;

// 16 Mitglieder im Dezember 2026; die Grenze schützt vor einem Ausreißer.
const MAX_NUTZER = 1000;

/**
 * Get all registered users from Firestore
 * @returns {Promise<Array>} Promise resolving to array of user objects
 */
export const getUsers = async () => {
  try {
    // Full profiles (e-mail, role, flags) are readable only by admins - see
    // firestore.rules. Everyone else gets the public subset (vorname,
    // nachname, versteckt, recipe_count) mirrored by the syncPublicProfile
    // Cloud Function.
    const isAdminUser = currentUserCache?.role === ROLES.ADMIN;
    const snapshot = await getDocs(query(collection(db, isAdminUser ? 'users' : 'publicProfiles'), limit(MAX_NUTZER)));
    const users = [];
    snapshot.forEach((doc) => {
      users.push({ id: doc.id, ...doc.data() });
    });
    return users;
  } catch (error) {
    console.error('Error getting users:', error);
    return [];
  }
};

// Keep in sync with PUBLIC_PROFILE_FIELDS in functions/index.js.
const PUBLIC_PROFILE_FIELDS = ['vorname', 'nachname', 'versteckt', 'recipe_count'];

/**
 * Backfill publicProfiles/{uid} for users that have none yet. The
 * syncPublicProfile Cloud Function keeps the collection current, but only
 * fires on writes - users who existed before it was deployed have no public
 * profile until their document changes. Admins call this with the full user
 * list they already loaded, so other users see those names right away.
 * @param {Array<Object>} users - Full user documents (admin view of getUsers)
 * @returns {Promise<number>} Number of profiles written
 */
export const ensurePublicProfiles = async (users) => {
  if (!Array.isArray(users) || users.length === 0) return 0;
  try {
    const existing = await getDocs(query(collection(db, 'publicProfiles'), limit(MAX_NUTZER)));
    const existingIds = new Set(existing.docs.map((d) => d.id));
    const missing = users.filter((u) => u?.id && !existingIds.has(u.id));
    for (let i = 0; i < missing.length; i += 400) {
      const batch = writeBatch(db);
      missing.slice(i, i + 400).forEach((u) => {
        const profile = {};
        PUBLIC_PROFILE_FIELDS.forEach((field) => {
          if (u[field] !== undefined) profile[field] = u[field];
        });
        batch.set(doc(db, 'publicProfiles', u.id), profile);
      });
      await batch.commit();
    }
    return missing.length;
  } catch (error) {
    console.error('Error backfilling public profiles:', error);
    return 0;
  }
};

/**
 * Get user profile from Firestore
 * @param {string} userId - User ID
 * @returns {Promise<Object|null>} User profile data
 */
export const getUserProfile = async (userId) => {
  try {
    const userDoc = await getDoc(doc(db, 'users', userId));
    if (userDoc.exists()) {
      return { id: userDoc.id, ...userDoc.data() };
    }
    return null;
  } catch (error) {
    console.error('Error getting user profile:', error);
    return null;
  }
};

// onAuthStateChange treats a null profile as "not signed in" and the whole app
// tears itself down: currentUser goes null, every page unmounts its listeners,
// and the Events module's events/guests/drinks all disappear at once. But
// getUserProfile() also returns null when the read merely *failed* — offline,
// mid-token-refresh, or served from a cache that has never seen this document,
// all routine on a resumed iOS PWA. Distinguish the two: retry a transient
// failure, and only report "no profile" when the read actually succeeded and
// the document is genuinely absent.
const USER_PROFILE_RETRY_DELAYS_MS = [300, 1000, 3000];

const loadUserProfileForAuth = async (userId) => {
  for (let attempt = 0; ; attempt += 1) {
    const lastAttempt = attempt >= USER_PROFILE_RETRY_DELAYS_MS.length;
    try {
      const userDoc = await getDoc(doc(db, 'users', userId));
      if (userDoc.exists()) {
        return { profile: { id: userDoc.id, ...userDoc.data() }, readFailed: false };
      }
      // A getDoc() answered out of the local cache reports an uncached
      // document as missing without ever raising an error. That is not proof
      // the account is gone, so keep trying before concluding anything.
      if (userDoc.metadata?.fromCache && !lastAttempt) {
        await new Promise((resolve) => setTimeout(resolve, USER_PROFILE_RETRY_DELAYS_MS[attempt]));
        continue;
      }
      return { profile: null, readFailed: false };
    } catch (error) {
      if (lastAttempt) {
        console.error('Error getting user profile:', error);
        return { profile: null, readFailed: true };
      }
      await new Promise((resolve) => setTimeout(resolve, USER_PROFILE_RETRY_DELAYS_MS[attempt]));
    }
  }
};

/**
 * Register a new user
 * @param {Object} userData - User data {vorname, nachname, email, password}
 * @returns {Promise<Object>} Promise resolving to { success: boolean, message: string, user?: Object }
 */
export const registerUser = async (userData) => {
  const { vorname, nachname, email, password } = userData;
  
  // Validation
  if (!vorname || !nachname || !email || !password) {
    return mitMeldung({ success: false }, 'fehlerFelderLeer');
  }
  
  let authUser = null;
  try {
    // Create Firebase Auth user (the new user is now signed in after this call)
    const userCredential = await createUserWithEmailAndPassword(
      auth,
      email.toLowerCase().trim(),
      password
    );
    authUser = userCredential.user;

    // Delegate Firestore profile creation to the Cloud Function so that
    // first-user / admin detection is handled atomically server-side,
    // eliminating the client-side race condition.
    const createUserProfileFn = httpsCallable(functions, 'createUserProfile');
    const result = await createUserProfileFn({
      vorname,
      nachname,
      email: email.toLowerCase().trim()
    });

    // Sign out immediately after registration – no automatic login after sign-up
    await signOut(auth);

    return mitMeldung({ success: true, user: result.data.user }, 'registrierungErfolgreich');
  } catch (error) {
    console.error('Registration error:', error);

    // If the Auth account was created but the Firestore profile step failed
    // (network drop, rate limit, cold start...), the account would otherwise be
    // stranded: no Firestore document, yet permanently blocking every future
    // registration attempt for this email with auth/email-already-in-use. Roll
    // the Auth account back so registration can be retried cleanly.
    if (authUser) {
      try {
        await firebaseDeleteAuthUser(authUser);
      } catch (rollbackError) {
        console.error('Failed to roll back orphaned auth user after registration failure:', rollbackError);
      }
    }

    // Handle specific Firebase Auth errors
    if (error.code === 'auth/email-already-in-use') {
      return mitMeldung({ success: false }, 'fehlerEmailVergeben');
    } else if (error.code === 'auth/invalid-email') {
      return mitMeldung({ success: false }, 'fehlerEmailUngueltig');
    } else if (error.code === 'auth/weak-password') {
      return mitMeldung({ success: false }, 'fehlerPasswortSchwach');
    } else if (error.code === 'functions/resource-exhausted') {
      return mitMeldung({ success: false }, 'fehlerZuVieleRegistrierungen');
    }
    
    return mitMeldung({ success: false }, 'fehlerRegistrierung');
  }
};

/**
 * Login user
 * @param {string} email - User email
 * @param {string} password - User password
 * @returns {Promise<Object>} Promise resolving to { success: boolean, message: string, user?: Object, requiresPasswordChange?: boolean }
 */
export const loginUser = async (email, password) => {
  if (!email || !password) {
    return mitMeldung({ success: false }, 'fehlerAnmeldedatenFehlen');
  }
  
  try {
    // Sign in with Firebase Auth
    const userCredential = await signInWithEmailAndPassword(
      auth,
      email.toLowerCase().trim(),
      password
    );
    
    const userId = userCredential.user.uid;
    
    // Get user profile from Firestore
    const userProfile = await getUserProfile(userId);
    
    if (!userProfile) {
      return mitMeldung({ success: false }, 'fehlerProfilFehlt');
    }
    
    const currentUser = { id: userId, ...userProfile };
    currentUserCache = currentUser;
    
    return mitMeldung({
      success: true,
      user: currentUser,
      requiresPasswordChange: userProfile.requiresPasswordChange || false
    }, 'anmeldungErfolgreich');
  } catch (error) {
    console.error('Login error:', error);
    
    // Handle specific Firebase Auth errors
    if (error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
      return mitMeldung({ success: false }, 'fehlerAnmeldedaten');
    } else if (error.code === 'auth/invalid-email') {
      return mitMeldung({ success: false }, 'fehlerEmailUngueltig');
    } else if (error.code === 'auth/too-many-requests') {
      return mitMeldung({ success: false }, 'fehlerZuVieleAnmeldungen');
    }
    
    return mitMeldung({ success: false }, 'fehlerAnmeldung');
  }
};

/**
 * Send a password reset email to the given address
 * @param {string} email - E-mail address of the account to reset
 * @returns {Promise<Object>} Promise resolving to { success: boolean, message: string }
 */
export const sendPasswordResetEmail = async (email) => {
  if (!email) {
    return mitMeldung({ success: false }, 'fehlerEmailFehlt');
  }

  try {
    await firebaseSendPasswordResetEmail(auth, email.toLowerCase().trim());
    return mitMeldung({ success: true }, 'resetVersendet');
  } catch (error) {
    console.error('Password reset error:', error);

    if (error.code === 'auth/invalid-email') {
      return mitMeldung({ success: false }, 'fehlerEmailUngueltig');
    } else if (error.code === 'auth/too-many-requests') {
      return mitMeldung({ success: false }, 'fehlerZuVieleAnfragen');
    }

    return mitMeldung({ success: false }, 'fehlerResetSenden');
  }
};

/**
 * Logout current user. Removes what the app kept on the device for offline use (recipes, lists, images); the page
 * reloads for that, see firestoreZwischenspeicher.js.
 * @returns {Promise<void>}
 */
export const logoutUser = async () => {
  try {
    const darfLoeschen = await darfZwischenspeicherLoeschen();
    await signOut(auth);
    currentUserCache = null;
    await loescheOfflineBilder();
    if (darfLoeschen) await loescheZwischenspeicher();
  } catch (error) {
    console.error('Logout error:', error);
  }
};

/**
 * Get current logged-in user
 * Returns cached user profile or null
 * @returns {Object|null} Current user object or null
 */
export const getCurrentUser = () => {
  return currentUserCache;
};

/**
 * Set up auth state observer
 * @param {Function} callback - Callback function receiving user object or null
 * @returns {Function} Unsubscribe function
 */
export const onAuthStateChange = (callback) => {
  return onAuthStateChanged(auth, async (firebaseUser) => {
    if (firebaseUser) {
      // Handle anonymous (guest) users - they have no Firestore profile
      if (firebaseUser.isAnonymous) {
        const guestUser = {
          id: firebaseUser.uid,
          vorname: 'Gast',
          nachname: '',
          email: 'guest@local',
          role: ROLES.GUEST,
          isGuest: true,
          createdAt: new Date().toISOString()
        };
        currentUserCache = guestUser;
        // Log only once per browser session to avoid duplicates on token refresh
        const guestSessionKey = `appCallLogged_${guestUser.id}`;
        if (!sessionStorage.getItem(guestSessionKey)) {
          sessionStorage.setItem(guestSessionKey, '1');
          logAppCall(guestUser);
        }
        callback(guestUser);
        return;
      }

      // Regular user: load Firestore profile
      const { profile: userProfile, readFailed } = await loadUserProfileForAuth(firebaseUser.uid);
      if (!userProfile && readFailed) {
        // The read failed rather than telling us the account is gone. Firebase
        // Auth still has a valid session, so signalling "signed out" here would
        // blank the entire app (and the whole Events module with it) over a
        // network hiccup. Keep whatever user we already had; the next
        // onAuthStateChanged / token refresh retries the read.
        if (currentUserCache) {
          callback(currentUserCache);
          return;
        }
      }
      if (userProfile) {
        const user = { id: firebaseUser.uid, ...userProfile };
        currentUserCache = user;
        // Log only once per browser session to avoid duplicates on token refresh
        const sessionKey = `appCallLogged_${user.id}`;
        if (!sessionStorage.getItem(sessionKey)) {
          sessionStorage.setItem(sessionKey, '1');
          logAppCall(user);
        }
        callback(user);
      } else {
        currentUserCache = null;
        callback(null);
      }
    } else {
      // User is signed out
      currentUserCache = null;
      callback(null);
    }
  });
};

/**
 * Check if current user is admin
 * @returns {boolean}
 */
export const isCurrentUserAdmin = () => {
  const currentUser = getCurrentUser();
  return currentUser ? currentUser.role === ROLES.ADMIN : false;
};

/**
 * Get count of admin users
 * @returns {Promise<number>} Number of admin users
 */
export const getAdminCount = async () => {
  const users = await getUsers();
  return users.filter(u => u.role === ROLES.ADMIN).length;
};

/**
 * Guest login - creates a temporary session without registration
 * @returns {Promise<Object>} Promise resolving to { success: boolean, message: string, user?: Object }
 */
export const loginAsGuest = async () => {
  try {
    // Sign in anonymously with Firebase
    const userCredential = await signInAnonymously(auth);
    
    const guestUser = {
      id: userCredential.user.uid,
      vorname: 'Gast',
      nachname: '',
      email: 'guest@local',
      role: ROLES.GUEST,
      isGuest: true,
      createdAt: new Date().toISOString()
    };
    
    currentUserCache = guestUser;
    
    return mitMeldung({ success: true, user: guestUser }, 'gastAngemeldet');
  } catch (error) {
    console.error('Guest login error:', error);
    return mitMeldung({ success: false }, 'fehlerGast');
  }
};

/**
 * Update user's role/permission
 * @param {string} userId - ID of user to update
 * @param {string} role - New role (from ROLES constant)
 * @returns {Promise<Object>} Promise resolving to { success: boolean, message: string }
 */
export const updateUserRole = async (userId, role) => {
  // Validate role
  if (!Object.values(ROLES).includes(role)) {
    return {
      success: false,
      message: 'Ungültige Berechtigung.'
    };
  }
  
  try {
    const users = await getUsers();
    
    // Find the user
    const user = users.find(u => u.id === userId);
    if (!user) {
      return {
        success: false,
        message: 'Benutzer nicht gefunden.'
      };
    }
    
    // If changing from admin role, check if there's at least one other admin
    if (user.role === ROLES.ADMIN && role !== ROLES.ADMIN) {
      const adminUsers = users.filter(u => u.role === ROLES.ADMIN);
      if (adminUsers.length === 1) {
        return {
          success: false,
          message: 'Es muss mindestens ein Administrator vorhanden sein.'
        };
      }
    }
    
    // Update user in Firestore
    const updateData = { role };
    await updateDoc(doc(db, 'users', userId), updateData);
    
    // Update cache if it's the current user
    if (currentUserCache && currentUserCache.id === userId) {
      currentUserCache = { ...currentUserCache, ...updateData };
    }
    
    return {
      success: true,
      message: 'Berechtigung erfolgreich aktualisiert.'
    };
  } catch (error) {
    console.error('Error updating user role:', error);
    return {
      success: false,
      message: 'Fehler beim Aktualisieren der Berechtigung.'
    };
  }
};

/**
 * Delete a user account. This only removes the profile; everything private that belongs to the account, including its
 * login, is removed by the Cloud Function syncPublicProfile (functions/accountCleanup.js) once the profile is gone.
 * @param {string} userId - ID of user to delete
 * @returns {Promise<Object>} Promise resolving to { success: boolean, message: string }
 */
export const deleteUser = async (userId) => {
  try {
    const users = await getUsers();
    
    // Find the user
    const user = users.find(u => u.id === userId);
    if (!user) {
      return {
        success: false,
        message: 'Benutzer nicht gefunden.'
      };
    }
    
    // If deleting an admin, check if there's at least one other admin
    if (user.role === ROLES.ADMIN) {
      const adminUsers = users.filter(u => u.role === ROLES.ADMIN);
      if (adminUsers.length === 1) {
        return {
          success: false,
          message: 'Der letzte Administrator kann nicht gelöscht werden.'
        };
      }
    }
    
    // Check if trying to delete current user
    const currentUser = getCurrentUser();
    if (currentUser && currentUser.id === userId) {
      return {
        success: false,
        message: 'Sie können sich nicht selbst löschen.'
      };
    }
    
    // Delete user from Firestore
    await deleteDoc(doc(db, 'users', userId));

    return {
      success: true,
      message: 'Benutzer erfolgreich gelöscht.'
    };
  } catch (error) {
    console.error('Error deleting user:', error);
    return {
      success: false,
      message: 'Fehler beim Löschen des Benutzers.'
    };
  }
};

/**
 * Check if user has a specific permission level or higher based on hierarchy
 * Hierarchy: ADMIN > MODERATOR > EDIT > COMMENT > READ > GUEST
 * @param {Object} user - User object
 * @param {string} requiredRole - Required role level
 * @returns {boolean}
 */
export const hasPermission = (user, requiredRole) => {
  if (!user || !user.role) return false;
  
  // Define role hierarchy (higher number = more permissions)
  const roleHierarchy = {
    [ROLES.GUEST]: 1,
    [ROLES.READ]: 2,
    [ROLES.COMMENT]: 3,
    [ROLES.EDIT]: 4,
    [ROLES.MODERATOR]: 5,
    [ROLES.ADMIN]: 6
  };
  
  const userLevel = roleHierarchy[user.role] || 0;
  const requiredLevel = roleHierarchy[requiredRole] || 0;
  
  return userLevel >= requiredLevel;
};

/**
 * Check if user has permission to edit recipes (general permission)
 * Admins and users with EDIT role can edit recipes.
 * Edit permission includes Comment and Read permissions.
 * @param {Object} user - User object
 * @returns {boolean}
 */
export const canEditRecipes = (user) => {
  if (!user) return false;
  return hasPermission(user, ROLES.EDIT);
};

/**
 * Check if user may use the Kurzbefehl endpoints and create the personal key for them: from the EDIT role on, or
 * accounts an admin has marked with isShortcutUser. The server decides (functions/shortcutToken.js); this only hides
 * what it would refuse.
 * @param {Object} user - User object
 * @returns {boolean}
 */
export const canUseShortcuts = (user) => canEditRecipes(user) || user?.isShortcutUser === true;

/**
 * Check if user has permission to delete recipes (general permission)
 * Only administrators can delete recipes.
 * @param {Object} user - User object
 * @returns {boolean}
 */
export const canDeleteRecipes = (user) => {
  if (!user) return false;
  return user.role === ROLES.ADMIN;
};

/**
 * Check if user may manage the Saisonmatrix in the admin area.
 * Moderators and administrators may create, read, update and delete entries.
 * @param {Object} user - User object
 * @returns {boolean}
 */
export const canManageSeasonMatrix = (user) => {
  if (!user) return false;
  return hasPermission(user, ROLES.MODERATOR);
};

/**
 * Check if user may manage the Getraenke-Gewichtungsmatrizen (Erwachsene + Kinder)
 * in the admin area. Moderators and administrators may edit entries.
 * @param {Object} user - User object
 * @returns {boolean}
 */
export const canManageDrinkWeights = (user) => {
  if (!user) return false;
  return hasPermission(user, ROLES.MODERATOR);
};

/**
 * Check if user may view the recipe index field in recipe detail.
 * If role-based feature permissions are loaded, use the dedicated recipeIndex flag.
 * Otherwise fall back to moderators/administrators by hierarchy.
 * @param {Object} user - User object
 * @returns {boolean}
 */
export const canViewRecipeIndex = (user) => {
  if (!user) return false;
  if (typeof user.recipeIndex === 'boolean') return user.recipeIndex;
  return hasPermission(user, ROLES.MODERATOR);
};

/**
 * Check if user can delete a specific recipe
 * Administrators may delete any recipe.
 * Authors may delete their own recipe as long as it is not in the public list.
 * @param {Object} user - User object
 * @param {Object} recipe - Recipe object with authorId field
 * @param {boolean} [isPublicRecipe=false] - Whether the recipe is assigned to the public list
 * @returns {boolean}
 */
export const canDeleteRecipe = (user, recipe, isPublicRecipe = false) => {
  if (!user) return false;
  // Admins can delete any recipe
  if (user.role === ROLES.ADMIN) return true;
  // Authors can delete their own non-public recipe
  if (!isPublicRecipe && recipe && recipe.authorId === user.id) return true;
  return false;
};

/**
 * Check if user can directly edit a specific recipe (overwrite it)
 * Only admins and the original author can directly edit a recipe.
 * This is a stricter check than canEditRecipe.
 * @param {Object} user - User object
 * @param {Object} recipe - Recipe object with authorId field
 * @returns {boolean}
 */
export const canDirectlyEditRecipe = (user, recipe) => {
  if (!user || !recipe) return false;
  // Admins can directly edit any recipe
  if (user.role === ROLES.ADMIN) return true;
  // Original author can directly edit their own recipe
  if (recipe.authorId === user.id) return true;
  return false;
};

/**
 * Check if user may take a recipe out of the private list it belongs to (recipe.groupId). Das Rezept
 * kommt dabei in die öffentliche Liste und wird für alle sichtbar, deshalb nur der Autor, der Besitzer
 * der Liste und Admins, und nur nach einer Rückfrage (Entscheidung des Eigentümers, 28.12.2026,
 * Tech-Check S40). Dieselbe Grenze ziehen die Regeln (darfListeWechseln in firestore.rules).
 * @param {Object} user - User object
 * @param {Object} recipe - Recipe object with authorId field
 * @param {Object} list - Liste, zu der das Rezept über groupId gehört, mit ownerId
 * @returns {boolean}
 */
export const canMoveRecipeToPublic = (user, recipe, list) => {
  if (!hasPermission(user, ROLES.EDIT)) return false;
  return canDirectlyEditRecipe(user, recipe) || Boolean(list?.ownerId && list.ownerId === user.id);
};

/**
 * Check if user may save the ingredientID assignment of a specific recipe
 * („IDs zuordnen“ im Küchenbetrieb, Zuordnung beim Nährwerte-Berechnen in der Rezeptansicht).
 * Autor und Admins wie bei canDirectlyEditRecipe, dazu Moderatoren auch an fremden Rezepten
 * (Entscheidung des Eigentümers, 21.12.2026, Tech-Check S37). Die Zutaten fremder Rezepte
 * schreiben Moderatoren nicht direkt (firestore.rules), sondern über die Cloud Function
 * ordneZutatenIdsZu, die nur die IDs setzt (Tech-Check S43, src/utils/zutatenIdsZuordnen.js).
 * @param {Object} user - User object
 * @param {Object} recipe - Recipe object with authorId field
 * @returns {boolean}
 */
export const canAssignIngredientIDs = (user, recipe) => {
  if (!user || !recipe) return false;
  return canDirectlyEditRecipe(user, recipe) || hasPermission(user, ROLES.MODERATOR);
};

/**
 * Check if user can create a new version of a recipe
 * Users with EDIT permission or higher can create new versions.
 * @param {Object} user - User object
 * @returns {boolean}
 */
export const canCreateNewVersion = (user) => {
  if (!user) return false;
  // Users with EDIT permission or higher (including admins) can create new versions
  return hasPermission(user, ROLES.EDIT);
};

/**
 * Check if user can edit a specific menu
 * Only admins and the original author can edit a menu.
 * @param {Object} user - User object
 * @param {Object} menu - Menu object with authorId field
 * @returns {boolean}
 */
export const canEditMenu = (user, menu) => {
  if (!user || !menu) return false;
  // Admins can edit any menu
  if (user.role === ROLES.ADMIN) return true;
  // Original author can edit their own menu
  if (menu.authorId === user.id) return true;
  return false;
};

/**
 * Check if user can delete a specific menu
 * Admins can delete any menu.
 * Non-admin authors can only delete their own private menus (privat === true).
 * @param {Object} user - User object
 * @param {Object} menu - Menu object with authorId and privat fields
 * @returns {boolean}
 */
export const canDeleteMenu = (user, menu) => {
  if (!user || !menu) return false;
  // Admins can delete any menu
  if (user.role === ROLES.ADMIN) return true;
  // Original author can only delete their own private menus
  if (menu.authorId === user.id && menu.privat === true) return true;
  return false;
};

/**
 * Get display name for a role
 * @param {string} role - Role constant
 * @returns {string}
 */
export const getRoleDisplayName = (role) => {
  const roleNames = {
    [ROLES.ADMIN]: 'Administrator',
    [ROLES.MODERATOR]: 'Moderator',
    [ROLES.EDIT]: 'Bearbeiten',
    [ROLES.COMMENT]: 'Kommentieren',
    [ROLES.READ]: 'Lesen',
    [ROLES.GUEST]: 'Gast'
  };
  return roleNames[role] || role;
};

// Blacklist of commonly used weak passwords (all lowercase for case-insensitive comparison).
const COMMON_PASSWORDS = [
  '123456', 'password', '12345678', 'qwerty', 'abc123', '111111',
  '123456789', '1234567890', 'iloveyou', 'admin123', 'letmein',
  'welcome', 'monkey', 'dragon', 'master', 'sunshine', 'princess',
  'qwerty123', 'superman', 'shadow', 'baseball', 'football',
  'charlie', 'donald', 'starwars', 'passw0rd', 'trustno1',
  'password123', 'password1234', 'password12345'
];

/**
 * Validate password strength
 * @param {string} password - Password to validate
 * @returns {Object} { valid: boolean, message: string }
 */
export const validatePassword = (password) => {
  if (!password || password.length < 12) {
    return mitMeldung({ valid: false }, 'passwortZuKurz');
  }
  if (!/[0-9]/.test(password) && !/[^a-zA-Z0-9]/.test(password)) {
    return mitMeldung({ valid: false }, 'passwortOhneZahl');
  }
  if (COMMON_PASSWORDS.includes(password.toLowerCase())) {
    return mitMeldung({ valid: false }, 'passwortZuHaeufig');
  }
  return { valid: true, message: '' };
};

/**
 * Update user's name (first and last name)
 * @param {string} userId - ID of user to update
 * @param {string} vorname - New first name
 * @param {string} nachname - New last name
 * @returns {Promise<Object>} Promise resolving to { success: boolean, message: string }
 */
export const updateUserName = async (userId, vorname, nachname) => {
  // Validation
  if (!vorname || !nachname) {
    return {
      success: false,
      message: 'Vorname und Nachname dürfen nicht leer sein.'
    };
  }

  try {
    // Read the one profile directly: getUsers() only returns public profiles
    // for non-admins, and a user renaming themselves may not have one yet.
    const user = await getUserProfile(userId);
    if (!user) {
      return {
        success: false,
        message: 'Benutzer nicht gefunden.'
      };
    }
    
    // Update user in Firestore
    await updateDoc(doc(db, 'users', userId), { vorname, nachname });
    
    // Update cache if it's the current user
    if (currentUserCache && currentUserCache.id === userId) {
      currentUserCache = { ...currentUserCache, vorname, nachname };
    }
    
    return {
      success: true,
      message: 'Name erfolgreich aktualisiert.'
    };
  } catch (error) {
    console.error('Error updating user name:', error);
    return {
      success: false,
      message: 'Fehler beim Aktualisieren des Namens.'
    };
  }
};

/**
 * Update personal profile data for the current user. The e-mail address is not part of it: it belongs to the login,
 * and firestore.rules accepts no other one. New fields must be added to the list there (aendertEigenesProfil).
 * @param {string} userId - ID of user to update
 * @param {Object} profileData - { vorname, nachname, signatureSatz, defaultWebImportListId, defaultEverydayClassicsListId }
 * @returns {Promise<Object>} Promise resolving to { success: boolean, message: string }
 */
export const updateUserProfile = async (userId, profileData) => {
  const { vorname, nachname, signatureSatz, defaultWebImportListId, defaultEverydayClassicsListId } = profileData;

  if (!vorname || !nachname) {
    return mitMeldung({ success: false }, 'fehlerProfilFelderLeer');
  }

  try {
    const updates = {
      vorname,
      nachname,
      signatureSatz: signatureSatz || '',
      defaultWebImportListId: defaultWebImportListId || '',
      defaultEverydayClassicsListId: defaultEverydayClassicsListId || ''
    };

    await updateDoc(doc(db, 'users', userId), updates);

    if (currentUserCache && currentUserCache.id === userId) {
      currentUserCache = { ...currentUserCache, ...updates };
    }

    return mitMeldung({ success: true }, 'profilAktualisiert');
  } catch (error) {
    console.error('Error updating user profile:', error);
    return mitMeldung({ success: false }, 'fehlerProfilAktualisieren');
  }
};

/**
 * Set a temporary password for a user
 * Uses a Firebase Cloud Function to update the password via the Admin SDK.
 * Also sets the requiresPasswordChange flag in Firestore so the user is
 * prompted to choose a new password on next login.
 * @param {string} userId - ID of user to update
 * @param {string} tempPassword - Temporary password (plain text, min 6 chars)
 * @returns {Promise<Object>} Promise resolving to { success: boolean, message: string }
 */
export const setTemporaryPassword = async (userId, tempPassword) => {
  // Validate password
  const validation = validatePassword(tempPassword);
  if (!validation.valid) {
    return {
      success: false,
      message: validation.message
    };
  }

  try {
    const setUserPassword = httpsCallable(functions, 'setUserPassword');
    await setUserPassword({ targetUserId: userId, newPassword: tempPassword });

    return {
      success: true,
      message: 'Temporäres Passwort erfolgreich gesetzt. Der Benutzer wird beim nächsten Login aufgefordert, ein neues Passwort zu vergeben.'
    };
  } catch (error) {
    console.error('Error setting temporary password:', error);

    if (error.code === 'functions/permission-denied') {
      return {
        success: false,
        message: 'Keine Berechtigung. Nur Administratoren können Passwörter zurücksetzen.'
      };
    } else if (error.code === 'functions/not-found') {
      return {
        success: false,
        message: 'Benutzer nicht gefunden.'
      };
    } else if (error.code === 'functions/invalid-argument') {
      return {
        success: false,
        message: error.message || 'Ungültige Eingabe.'
      };
    }

    return {
      success: false,
      message: 'Fehler beim Setzen des temporären Passworts.'
    };
  }
};

/**
 * Change user's own password
 * @param {string} userId - ID of user
 * @param {string} newPassword - New password (plain text)
 * @returns {Promise<Object>} Promise resolving to { success: boolean, message: string }
 */
export const changePassword = async (userId, newPassword, currentPassword) => {
  // Validate new password
  const validation = validatePassword(newPassword);
  if (!validation.valid) {
    return mitMeldung({ success: false }, validation.schluessel);
  }

  try {
    const user = auth.currentUser;
    if (!user || user.uid !== userId) {
      return mitMeldung({ success: false }, 'fehlerNichtAngemeldet');
    }

    // Reauthenticate with current password if provided
    if (currentPassword) {
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, credential);
    }
    
    // Update password in Firebase Auth
    await firebaseUpdatePassword(user, newPassword);
    
    // Update Firestore to remove temporary password flag
    await updateDoc(doc(db, 'users', userId), { requiresPasswordChange: false });
    
    // Update cache
    if (currentUserCache && currentUserCache.id === userId) {
      currentUserCache = { ...currentUserCache, requiresPasswordChange: false };
    }
    
    return mitMeldung({ success: true }, 'passwortGeaendert');
  } catch (error) {
    console.error('Error changing password:', error);
    
    if (error.code === 'auth/requires-recent-login') {
      return mitMeldung({ success: false }, 'fehlerErneutAnmelden');
    }

    if (error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
      return mitMeldung({ success: false }, 'fehlerAktuellesPasswort');
    }
    
    return mitMeldung({ success: false }, 'fehlerPasswortAendern');
  }
};

/**
 * Update user's versteckt (hidden) setting
 * @param {string} userId - ID of user to update
 * @param {boolean} versteckt - New versteckt value
 * @returns {Promise<Object>} Promise resolving to { success: boolean, message: string }
 */
export const updateUserHidden = async (userId, versteckt) => {
  try {
    // See updateUserName: read the single profile instead of getUsers().
    const user = await getUserProfile(userId);
    if (!user) {
      return {
        success: false,
        message: 'Benutzer nicht gefunden.'
      };
    }

    // Update user in Firestore
    await updateDoc(doc(db, 'users', userId), { versteckt });

    // Update cache if it's the current user
    if (currentUserCache && currentUserCache.id === userId) {
      currentUserCache = { ...currentUserCache, versteckt };
    }

    return {
      success: true,
      message: versteckt ? 'Benutzer wird in Auswahllisten versteckt.' : 'Benutzer wird in Auswahllisten angezeigt.'
    };
  } catch (error) {
    console.error('Error updating versteckt:', error);
    return {
      success: false,
      message: 'Fehler beim Aktualisieren der Sichtbarkeitseinstellung.'
    };
  }
};

/**
 * Get the current daily AI-OCR scan count for a user
 * Uses MEZ (Europe/Berlin) timezone to match server-side counter reset at 0 Uhr MEZ
 * @param {string} userId - User ID
 * @returns {Promise<number>} Number of AI-OCR scans today
 */
export const getUserAiOcrScanCount = async (userId) => {
  try {
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' }); // YYYY-MM-DD
    const docRef = doc(db, 'aiScanLimits', `${userId}_${today}`);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return docSnap.data().count || 0;
    }
    return 0;
  } catch (error) {
    console.error('Error getting AI OCR scan count:', error);
    return 0;
  }
};

/**
 * Save an FCM push token for the given user.
 * The token is stored under `users/{userId}.fcmTokens` as an array so that
 * a user with multiple devices is covered.
 *
 * @param {string} userId - ID of the user
 * @param {string} token  - FCM registration token
 * @returns {Promise<void>}
 */
export const saveFcmToken = async (userId, token) => {
  if (!userId || !token) return;
  try {
    const { arrayUnion } = await import('firebase/firestore');
    await updateDoc(doc(db, 'users', userId), {
      fcmTokens: arrayUnion(token)
    });
  } catch (error) {
    console.error('Error saving FCM token:', error);
  }
};

/**
 * Enable or disable push-driven background updates for a user — e.g. the OS
 * app-icon badge reflecting pending recipe-import reviews even while
 * brouBook is closed (see functions/index.js sendImportStatusPush and
 * public/firebase-messaging-sw.js). Requires the user to also have a saved
 * FCM token; the caller is responsible for requesting notification
 * permission first.
 *
 * @param {string} userId
 * @param {boolean} enabled
 * @returns {Promise<void>}
 */
export const setBackgroundUpdatesEnabled = async (userId, enabled) => {
  if (!userId) return;
  await updateDoc(doc(db, 'users', userId), {
    backgroundUpdatesEnabled: !!enabled
  });
  if (currentUserCache && currentUserCache.id === userId) {
    currentUserCache = { ...currentUserCache, backgroundUpdatesEnabled: !!enabled };
  }
};

/**
 * Speichert die Sprache aus den persönlichen Einstellungen (`users/{uid}.sprache`,
 * docs/vorhaben/mehrsprachigkeit.md). firestore.rules lässt nur die Sprachen der App zu.
 *
 * @param {string} userId
 * @param {string} sprache - 'de', 'en' oder 'fr'
 * @returns {Promise<void>}
 */
export const setUserSprache = async (userId, sprache) => {
  if (!userId) return;
  if (!istSprache(sprache)) throw new Error(`Unbekannte Sprache: ${sprache}`);
  await updateDoc(doc(db, 'users', userId), { sprache });
  if (currentUserCache && currentUserCache.id === userId) {
    currentUserCache = { ...currentUserCache, sprache };
  }
};

/**
 * Merkt am eigenen Profil, welche Folgen der Einführungen jemand gesehen hat (`users/{uid}.einfuehrungenGesehen`,
 * docs/vorhaben/onboarding-videos.md). Sie erscheinen dann auf keinem seiner Geräte noch einmal.
 *
 * @param {string} userId
 * @param {string[]} folgen - Namen der Folgen (components/einfuehrung/folgen.js), z. B. ['kochbuch']
 * @returns {Promise<void>}
 */
export const merkeEinfuehrungGesehen = async (userId, folgen) => {
  if (!userId || !folgen?.length) return;
  await updateDoc(doc(db, 'users', userId), { einfuehrungenGesehen: arrayUnion(...folgen) });
  if (currentUserCache && currentUserCache.id === userId) {
    const bisher = currentUserCache.einfuehrungenGesehen || [];
    currentUserCache = { ...currentUserCache, einfuehrungenGesehen: [...new Set([...bisher, ...folgen])] };
  }
};

/**
 * Vergisst, welche Einführungen jemand gesehen hat: Jede erscheint beim nächsten Öffnen ihrer Seite wieder (zum Testen,
 * Einstellungen › Allgemein).
 *
 * @param {string} userId
 * @returns {Promise<void>}
 */
export const vergissEinfuehrungen = async (userId) => {
  if (!userId) return;
  await updateDoc(doc(db, 'users', userId), { einfuehrungenGesehen: [] });
  if (currentUserCache && currentUserCache.id === userId) {
    currentUserCache = { ...currentUserCache, einfuehrungenGesehen: [] };
  }
};

/**
 * Wer die Einführungen für sich auf „immer zeigen“ stellen darf, und bei wem der Schalter wirkt: Admins und Moderatoren
 * (.claude/skills/onboarding-videos/regeln.md, R9). Beides hängt an derselben Frage: Wer die Rolle wechselt, sieht den Schalter nicht
 * mehr und könnte ihn nicht mehr ausschalten.
 *
 * @param {object} user
 * @returns {boolean}
 */
export const darfEinfuehrungenTesten = (user) => hasPermission(user, ROLES.MODERATOR);

/**
 * Schalter „Einführungen immer zeigen“ aus den persönlichen Daten (`users/{uid}.einfuehrungenImmerZeigen`): zum Testen. Solange er an
 * ist, gilt für das Konto keine Einführung als gesehen (app/useSeitenEinfuehrung.js).
 *
 * @param {string} userId
 * @param {boolean} an
 * @returns {Promise<void>}
 */
export const setEinfuehrungenImmerZeigen = async (userId, an) => {
  if (!userId) return;
  await updateDoc(doc(db, 'users', userId), { einfuehrungenImmerZeigen: !!an });
  if (currentUserCache && currentUserCache.id === userId) {
    currentUserCache = { ...currentUserCache, einfuehrungenImmerZeigen: !!an };
  }
};

/**
 * Default role permissions for settingsAccess, fotoscan, webimport, appCalls, appCallsMenu, recipeImport, deleteRating, sortCarousel, editLists, tagesmenuTestmode, themeToggle, printRecipe, recipeIndex, startseite, kuecheFab, onboardingTestmode, addTutorial, editTutorial, fuerDichEntdeckt, eventplanung, versionDictation, parallelKochen, weinprofilEinblick and sprachwahl features.
 * Admins get all features enabled by default; printRecipe is enabled for all roles by default; recipeIndex defaults to true for admin/moderator; all other features start with all disabled for non-admin roles.
 *
 * addTutorial/editTutorial steuern die beiden Longpress-Einstiege rund um
 * Tutorials: der lange Druck auf "Rezept hinzufügen" (RecipeList.js) öffnet
 * "Neues Tutorial hinzufügen", der lange Druck auf eine Tutorialkarte
 * (TutorialCard.js) öffnet "Tutorial bearbeiten". Ohne die jeweilige
 * Berechtigung bleibt die kurze Geste (Rezept anlegen bzw. Video abspielen)
 * erhalten, der Longpress passiert schlicht nichts.
 *
 * fuerDichEntdeckt steuert die Kachel "Für dich entdeckt" auf der Startseite
 * und zugleich die Sichtbarkeit der gleichnamigen persönlichen Liste
 * (utils/fuerDichEntdeckt.js). Für alle Rollen standardmäßig aus.
 *
 * eventplanung steuert die Kachel "Eventplanung" auf Chefkoch & mehr (Soll-vs.-Ist-
 * Auswertung der Getränkeverbräuche). Standardmäßig nur für Admins an. Dieselbe
 * Berechtigung steuert in firestore.rules (canSeeEventplanung) den Lesezugriff auf
 * die zugrunde liegenden kalibrierungsSnapshots.
 *
 * versionDictation schaltet bei "Eigene Version erstellen" (fremdes Rezept) den
 * vorgeschalteten Schritt frei, in dem die Abwandlung frei beschrieben (getippt
 * oder diktiert) und per KI ins Formular eingearbeitet wird, und ebenso das
 * Bearbeiten mit KI im Formular "Rezept bearbeiten" (runder Button, solange nichts
 * geändert ist; RecipeForm). Die Cloud Function applyRecipeVersionChanges prüft
 * dasselbe Flag serverseitig.
 * Standardmäßig nur für Admins an.
 *
 * parallelKochen schaltet im Kochmodus (Handy, Hochformat) die Titelzeile mit
 * „+ Rezept“ frei: ein weiteres Rezept dazunehmen, das bisherige parkt in der
 * Kochsitzung (docs/vorhaben/parallel-kochen.md). Für alle Rollen standardmäßig
 * aus, bis die Rezept-Leiste zum Zurückholen fertig ist.
 *
 * weinprofilEinblick zeigt im Sheet „Wein dazu“ eines Rezepts aufklappbar, wie die
 * KI das Gericht eingeschätzt hat, und die Punkte der besten Weinstile samt
 * Aufschlüsselung (docs/vorhaben/weinbegleitung.md, W1). Nur Anzeige: Die Werte
 * stehen ohnehin im Rezeptdokument, deshalb keine Regel in firestore.rules.
 * Standardmäßig nur für Admins an.
 *
 * sprachwahl zeigt die Zeile „Sprache“ in den persönlichen Daten und die Sprachwahl
 * im Header-Menü (docs/vorhaben/mehrsprachigkeit.md). Ohne die Berechtigung gilt
 * Deutsch, auch wenn im Profil eine andere Sprache steht. Standardmäßig nur für
 * Admins an, bis die Oberfläche übersetzt ist (PR 6 im Tracker).
 */
export const ROLE_PERMISSIONS_DEFAULT = {
  [ROLES.ADMIN]: { settingsAccess: true, fotoscan: true, webimport: true, appCalls: true, appCallsMenu: true, recipeImport: true, deleteRating: true, sortCarousel: true, editLists: true, tagesmenuTestmode: true, themeToggle: true, printRecipe: true, recipeIndex: true, startseite: false, kuecheFab: false, onboardingTestmode: true, addTutorial: true, editTutorial: true, fuerDichEntdeckt: false, follow: false, eventplanung: true, versionDictation: true, parallelKochen: false, weinprofilEinblick: true, sprachwahl: true },
  [ROLES.MODERATOR]: { settingsAccess: true, fotoscan: false, webimport: false, appCalls: false, appCallsMenu: false, recipeImport: false, deleteRating: false, sortCarousel: false, editLists: false, tagesmenuTestmode: false, themeToggle: false, printRecipe: true, recipeIndex: true, startseite: false, kuecheFab: false, onboardingTestmode: false, addTutorial: false, editTutorial: false, fuerDichEntdeckt: false, follow: false, eventplanung: false, versionDictation: false, parallelKochen: false, weinprofilEinblick: false, sprachwahl: false },
  [ROLES.EDIT]: { settingsAccess: false, fotoscan: false, webimport: false, appCalls: false, appCallsMenu: false, recipeImport: false, deleteRating: false, sortCarousel: false, editLists: false, tagesmenuTestmode: false, themeToggle: false, printRecipe: true, recipeIndex: false, startseite: false, kuecheFab: false, onboardingTestmode: false, addTutorial: false, editTutorial: false, fuerDichEntdeckt: false, follow: false, eventplanung: false, versionDictation: false, parallelKochen: false, weinprofilEinblick: false, sprachwahl: false },
  [ROLES.COMMENT]: { settingsAccess: false, fotoscan: false, webimport: false, appCalls: false, appCallsMenu: false, recipeImport: false, deleteRating: false, sortCarousel: false, editLists: false, tagesmenuTestmode: false, themeToggle: false, printRecipe: true, recipeIndex: false, startseite: false, kuecheFab: false, onboardingTestmode: false, addTutorial: false, editTutorial: false, fuerDichEntdeckt: false, follow: false, eventplanung: false, versionDictation: false, parallelKochen: false, weinprofilEinblick: false, sprachwahl: false },
  [ROLES.READ]: { settingsAccess: false, fotoscan: false, webimport: false, appCalls: false, appCallsMenu: false, recipeImport: false, deleteRating: false, sortCarousel: false, editLists: false, tagesmenuTestmode: false, themeToggle: false, printRecipe: true, recipeIndex: false, startseite: false, kuecheFab: false, onboardingTestmode: false, addTutorial: false, editTutorial: false, fuerDichEntdeckt: false, follow: false, eventplanung: false, versionDictation: false, parallelKochen: false, weinprofilEinblick: false, sprachwahl: false },
};

/**
 * Get role-based feature permissions (settingsAccess, fotoscan, webimport, appCalls, appCallsMenu, recipeImport, deleteRating, sortCarousel, editLists, tagesmenuTestmode, themeToggle, printRecipe, recipeIndex, startseite, kuecheFab, onboardingTestmode, addTutorial, editTutorial, fuerDichEntdeckt) from Firestore.
 * Falls back to ROLE_PERMISSIONS_DEFAULT if no Firestore data exists.
 * @returns {Promise<Object>} Map of role -> { settingsAccess: boolean, fotoscan: boolean, webimport: boolean, appCalls: boolean, appCallsMenu: boolean, recipeImport: boolean, deleteRating: boolean, sortCarousel: boolean, editLists: boolean, tagesmenuTestmode: boolean, themeToggle: boolean, printRecipe: boolean, recipeIndex: boolean, startseite: boolean, kuecheFab: boolean, onboardingTestmode: boolean, addTutorial: boolean, editTutorial: boolean, fuerDichEntdeckt: boolean }
 */
export const getRolePermissions = async () => {
  try {
    // Ein Dokument je Rolle
    const snapshot = await getDocs(query(collection(db, 'rolePermissions'), limit(20)));
    const perms = JSON.parse(JSON.stringify(ROLE_PERMISSIONS_DEFAULT));
    snapshot.forEach((docSnap) => {
      const role = docSnap.id;
      if (perms[role] !== undefined) {
        perms[role] = { ...perms[role], ...docSnap.data() };
      }
    });
    return perms;
  } catch (error) {
    console.error('Error getting role permissions:', error);
    return JSON.parse(JSON.stringify(ROLE_PERMISSIONS_DEFAULT));
  }
};

/**
 * Update a feature permission for a specific role.
 * @param {string} role - Role constant (from ROLES, excluding GUEST)
 * @param {string} feature - Feature name ('settingsAccess', 'fotoscan', 'webimport', 'appCalls', 'appCallsMenu', 'recipeImport', 'deleteRating', 'sortCarousel', 'editLists', 'tagesmenuTestmode', 'themeToggle', 'printRecipe', 'recipeIndex', 'startseite', 'kuecheFab', 'onboardingTestmode', 'addTutorial', 'editTutorial' or 'fuerDichEntdeckt')
 * @param {boolean} value - New boolean value
 * @returns {Promise<{success: boolean, message: string}>} Result object
 */
export const updateRolePermission = async (role, feature, value) => {
  if (!Object.values(ROLES).includes(role) || role === ROLES.GUEST) {
    return { success: false, message: 'Ungültige Berechtigung.' };
  }
  try {
    const docRef = doc(db, 'rolePermissions', role);
    await setDoc(docRef, { [feature]: value }, { merge: true });
    return { success: true, message: 'Berechtigung erfolgreich aktualisiert.' };
  } catch (error) {
    console.error('Error updating role permission:', error);
    return { success: false, message: 'Fehler beim Aktualisieren der Berechtigung.' };
  }
};
