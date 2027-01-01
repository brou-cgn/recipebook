// ─────────────────────────────────────────────────────────────────────────────
// Firebase module mocks – must be declared before any imports
// ─────────────────────────────────────────────────────────────────────────────

// Shared in-memory state reset between tests
let _authStore = {};       // email -> { uid, password }
let _firestoreStore = {};  // "collection/docId" -> data
let _uidCounter = 0;

const resetFirebaseState = () => {
  require("../firebase").auth.currentUser = null;
  _authStore = {};
  _firestoreStore = {};
  _uidCounter = 0;
};

jest.mock("../firebase", () => ({
  auth: {},
  db: {},
  functions: {},
}));

jest.mock("./firestoreZwischenspeicher", () => ({
  darfZwischenspeicherLoeschen: jest.fn(),
  loescheZwischenspeicher: jest.fn(),
}));

jest.mock("./appCallsFirestore", () => ({
  logAppCall: jest.fn(),
}));

// Helper that creates a Firestore doc snapshot
const makeSnapshot = (data) => ({
  exists: () => !!data,
  data: () => data,
  id: data ? data.id : undefined,
});

// Helper that creates a Firestore collection snapshot from _firestoreStore prefix
const makeCollectionSnapshot = (prefix) => {
  const items = Object.entries(_firestoreStore)
    .filter(([key]) => key.startsWith(prefix + "/"))
    .map(([key, data]) => {
      const id = key.slice(prefix.length + 1);
      return { id, data: () => data };
    });
  return { forEach: (cb) => items.forEach(cb) };
};

jest.mock("firebase/auth", () => ({
  createUserWithEmailAndPassword: jest.fn(),
  signInWithEmailAndPassword: jest.fn(),
  signOut: jest.fn(),
  signInAnonymously: jest.fn(),
  updatePassword: jest.fn(async () => {}),
  reauthenticateWithCredential: jest.fn(async () => {}),
  EmailAuthProvider: { credential: jest.fn(() => ({})) },
  sendPasswordResetEmail: jest.fn(async () => {}),
  onAuthStateChanged: jest.fn(() => jest.fn()),
  deleteUser: jest.fn(),
}));

jest.mock("firebase/firestore", () => ({
  doc: jest.fn(),
  collection: jest.fn(),
  query: jest.fn(),
  limit: jest.fn(),
  getDoc: jest.fn(),
  setDoc: jest.fn(),
  getDocs: jest.fn(),
  updateDoc: jest.fn(),
  deleteDoc: jest.fn(),
  arrayUnion: jest.fn((...items) => ({ _type: "arrayUnion", items })),
  arrayRemove: jest.fn((...items) => ({ _type: "arrayRemove", items })),
}));

jest.mock("firebase/functions", () => ({
  httpsCallable: jest.fn(),
}));

// ─────────────────────────────────────────────────────────────────────────────
// Actual imports (after mocks)
// ─────────────────────────────────────────────────────────────────────────────
import { signOut } from "firebase/auth";
import { darfZwischenspeicherLoeschen, loescheZwischenspeicher } from "./firestoreZwischenspeicher";
import {
  getUsers,
  registerUser,
  loginUser,
  logoutUser,
  getCurrentUser,
  isCurrentUserAdmin,
  getAdminCount,
  loginAsGuest,
  updateUserRole,
  deleteUser,
  canEditRecipes,
  canUseShortcuts,
  updateUserProfile,
  canDeleteRecipes,
  canManageSeasonMatrix,
  canViewRecipeIndex,
  canDeleteRecipe,
  canDirectlyEditRecipe,
  canAssignIngredientIDs,
  canMoveRecipeToPublic,
  canCreateNewVersion,
  canEditMenu,
  canDeleteMenu,
  hasPermission,
  getRoleDisplayName,
  validatePassword,
  updateUserName,
  setTemporaryPassword,
  changePassword,
  ROLES,
  ROLE_PERMISSIONS_DEFAULT,
  updateRolePermission,
  setUserSprache,
  merkeEinfuehrungGesehen,
  vergissEinfuehrungen,
  darfEinfuehrungenTesten,
  setEinfuehrungenImmerZeigen
} from "./userManagement";
import anmeldungTexte from "../i18n/texte/anmeldung";

const VALID_PASSWORD = "SecurePass12!";

// Helper to set up mock implementations (called in beforeEach)
const setupMocks = () => {
  const { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, signInAnonymously, deleteUser } = require("firebase/auth");

  createUserWithEmailAndPassword.mockImplementation(async (_auth, email, password) => {
    const normEmail = email.toLowerCase().trim();
    if (_authStore[normEmail]) {
      const err = new Error("auth/email-already-in-use");
      err.code = "auth/email-already-in-use";
      throw err;
    }
    const uid = "uid-" + (++_uidCounter);
    _authStore[normEmail] = { uid, password };
    return { user: { uid } };
  });

  deleteUser.mockImplementation(async (user) => {
    const entry = Object.entries(_authStore).find(([, record]) => record.uid === user.uid);
    if (entry) delete _authStore[entry[0]];
  });

  signInWithEmailAndPassword.mockImplementation(async (_auth, email, password) => {
    const normEmail = email.toLowerCase().trim();
    const record = _authStore[normEmail];
    if (!record || record.password !== password) {
      const err = new Error("auth/invalid-credential");
      err.code = "auth/invalid-credential";
      throw err;
    }
    require("../firebase").auth.currentUser = { uid: record.uid, email: normEmail };
    return { user: { uid: record.uid } };
  });

  signOut.mockImplementation(async () => {});

  signInAnonymously.mockImplementation(async () => {
    const uid = "guest-uid-" + (++_uidCounter);
    return { user: { uid, isAnonymous: true } };
  });

  const { getDoc, setDoc, getDocs, updateDoc, deleteDoc, doc, collection, query } = require("firebase/firestore");

  doc.mockImplementation((_db, col, id) => ({ _col: col, _id: id, _key: col + "/" + id }));
  collection.mockImplementation((_db, col) => ({ _col: col }));
  query.mockImplementation((ref) => ref);
  getDoc.mockImplementation(async (ref) => {
    const data = _firestoreStore[ref._key] || null;
    return makeSnapshot(data);
  });
  setDoc.mockImplementation(async (ref, data) => {
    _firestoreStore[ref._key] = { ...data };
  });
  // Nicht-Admins lesen publicProfiles (von der Cloud Function gespiegelt). Der
  // Fake spiegelt hier nichts, sondern liefert dieselben Dokumente wie users.
  getDocs.mockImplementation(async (ref) =>
    makeCollectionSnapshot(ref._col === "publicProfiles" ? "users" : ref._col)
  );
  updateDoc.mockImplementation(async (ref, data) => {
    if (_firestoreStore[ref._key]) {
      _firestoreStore[ref._key] = { ..._firestoreStore[ref._key], ...data };
    }
  });
  deleteDoc.mockImplementation(async (ref) => {
    delete _firestoreStore[ref._key];
  });

  const { httpsCallable } = require("firebase/functions");
  httpsCallable.mockImplementation((_functions, fnName) => {
    if (fnName === "createUserProfile") {
      return jest.fn(async ({ vorname, nachname, email }) => {
        const normEmail = email.toLowerCase().trim();
        const uid = _authStore[normEmail] && _authStore[normEmail].uid;
        if (!uid) throw new Error("User not found in auth store");
        const isFirstUser = Object.keys(_firestoreStore).filter(function(k) { return k.startsWith("users/"); }).length === 0;
        const isAdmin = isFirstUser;
        const userData = {
          id: uid,
          vorname: vorname,
          nachname: nachname,
          email: normEmail,
          role: isAdmin ? "admin" : "read",
          createdAt: new Date().toISOString(),
          fotoscan: false,
          requiresPasswordChange: false,
        };
        _firestoreStore["users/" + uid] = userData;
        return { data: { user: userData } };
      });
    }
    if (fnName === "setUserPassword") {
      return jest.fn(async ({ targetUserId }) => {
        const key = "users/" + targetUserId;
        if (!_firestoreStore[key]) {
          const err = new Error("not-found");
          err.code = "functions/not-found";
          throw err;
        }
        _firestoreStore[key] = { ..._firestoreStore[key], requiresPasswordChange: true };
        return { data: {} };
      });
    }
    return jest.fn(async () => ({ data: {} }));
  });
};

describe("User Management Utilities", () => {
  beforeEach(() => {
    resetFirebaseState();
    setupMocks();
  });

  // ─────────────────────────────────────────────────────────────────────
  describe("registerUser", () => {
    test("should register first user as admin", async () => {
      const result = await registerUser({
        vorname: "Max",
        nachname: "Mustermann",
        email: "max@example.com",
        password: VALID_PASSWORD
      });
      expect(result.success).toBe(true);
      expect(result.user.role).toBe(ROLES.ADMIN);
      expect(result.user.vorname).toBe("Max");
      expect(result.user.nachname).toBe("Mustermann");
      expect(result.user.email).toBe("max@example.com");
    });

    test("should register second user as non-admin", async () => {
      await registerUser({ vorname: "First", nachname: "User", email: "first@example.com", password: VALID_PASSWORD });
      const result = await registerUser({ vorname: "Second", nachname: "User", email: "second@example.com", password: VALID_PASSWORD });
      expect(result.success).toBe(true);
      expect('isAdmin' in result.user).toBe(false);
    });

    test("should not allow duplicate email", async () => {
      erwarteMeldung("Registration error: Error: auth/email-already-in-use");
      const userData = { vorname: "Max", nachname: "Mustermann", email: "max@example.com", password: VALID_PASSWORD };
      await registerUser(userData);
      const result = await registerUser(userData);
      expect(result.success).toBe(false);
      expect(result.message).toContain("bereits registriert");
    });

    test("should require all fields", async () => {
      const result = await registerUser({ vorname: "Max", nachname: "", email: "max@example.com", password: VALID_PASSWORD });
      expect(result.success).toBe(false);
      expect(result.message).toContain("müssen ausgefüllt");
    });

    test("should normalize email to lowercase", async () => {
      const result = await registerUser({ vorname: "Max", nachname: "Mustermann", email: "MAX@EXAMPLE.COM", password: VALID_PASSWORD });
      expect(result.success).toBe(true);
      expect(result.user.email).toBe("max@example.com");
    });

    test("should trim whitespace from email", async () => {
      const result = await registerUser({ vorname: "Anna", nachname: "Beispiel", email: "  anna.beispiel@example.com  ", password: VALID_PASSWORD });
      expect(result.success).toBe(true);
      expect(result.user.email).toBe("anna.beispiel@example.com");
    });

    test("should prevent duplicate registration with whitespace-trimmed emails", async () => {
      erwarteMeldung("Registration error: Error: auth/email-already-in-use");
      await registerUser({ vorname: "User1", nachname: "Test", email: "duplicate@example.com", password: VALID_PASSWORD });
      const result = await registerUser({ vorname: "User2", nachname: "Test", email: "  duplicate@example.com  ", password: "AnotherPass12!" });
      expect(result.success).toBe(false);
      expect(result.message).toContain("bereits registriert");
    });

    test("should roll back the Auth account when Firestore profile creation fails, so retrying works", async () => {
      erwarteMeldung("Registration error: Error: internal");
      const { httpsCallable } = require("firebase/functions");
      httpsCallable.mockImplementation((_functions, fnName) => {
        if (fnName === "createUserProfile") {
          return jest.fn(async () => {
            const err = new Error("internal");
            err.code = "internal";
            throw err;
          });
        }
        return jest.fn(async () => ({ data: {} }));
      });

      const failedResult = await registerUser({
        vorname: "Max",
        nachname: "Mustermann",
        email: "max@example.com",
        password: VALID_PASSWORD
      });
      expect(failedResult.success).toBe(false);

      // Without rollback, the Auth account would linger and this would fail
      // with "auth/email-already-in-use" even though no Firestore profile
      // (and thus no usable account) was ever created.
      setupMocks();
      const retryResult = await registerUser({
        vorname: "Max",
        nachname: "Mustermann",
        email: "max@example.com",
        password: VALID_PASSWORD
      });
      expect(retryResult.success).toBe(true);
    });
  });

  describe("loginUser", () => {
    beforeEach(async () => {
      await registerUser({ vorname: "Test", nachname: "User", email: "test@example.com", password: VALID_PASSWORD });
    });

    test("should login with correct credentials", async () => {
      const result = await loginUser("test@example.com", VALID_PASSWORD);
      expect(result.success).toBe(true);
      expect(result.user.email).toBe("test@example.com");
    });

    test("should fail with incorrect password", async () => {
      erwarteMeldung("Login error: Error: auth/invalid-credential");
      const result = await loginUser("test@example.com", "wrongpassword");
      expect(result.success).toBe(false);
      expect(result.message).toContain("Ungültige");
    });

    test("should fail with non-existent email", async () => {
      erwarteMeldung("Login error: Error: auth/invalid-credential");
      const result = await loginUser("nonexistent@example.com", VALID_PASSWORD);
      expect(result.success).toBe(false);
      expect(result.message).toContain("Ungültige");
    });

    test("liefert bei falschen Anmeldedaten den Schlüssel für die Übersetzung (Mehrsprachigkeit PR 6l)", async () => {
      erwarteMeldung("Login error: Error: auth/invalid-credential");
      const result = await loginUser("test@example.com", "wrongpassword");
      expect(result).toMatchObject({ success: false, schluessel: "fehlerAnmeldedaten", message: "Ungültige E-Mail oder Passwort." });
    });

    test("should be case-insensitive for email", async () => {
      const result = await loginUser("TEST@EXAMPLE.COM", VALID_PASSWORD);
      expect(result.success).toBe(true);
    });

    test("should trim whitespace from email during login", async () => {
      const result = await loginUser("  test@example.com  ", VALID_PASSWORD);
      expect(result.success).toBe(true);
      expect(result.user.email).toBe("test@example.com");
    });

    test("should handle whitespace in email for user registered with whitespace", async () => {
      await registerUser({ vorname: "Anna", nachname: "Beispiel", email: "  anna.beispiel@example.com  ", password: VALID_PASSWORD });
      const result1 = await loginUser("anna.beispiel@example.com", VALID_PASSWORD);
      expect(result1.success).toBe(true);
      const result2 = await loginUser("  anna.beispiel@example.com  ", VALID_PASSWORD);
      expect(result2.success).toBe(true);
    });

    test("should set current user on successful login", async () => {
      await loginUser("test@example.com", VALID_PASSWORD);
      const currentUser = getCurrentUser();
      expect(currentUser).not.toBeNull();
      expect(currentUser.email).toBe("test@example.com");
    });
  });

  describe("logoutUser and getCurrentUser", () => {
    test("should clear current user on logout", async () => {
      await registerUser({ vorname: "Test", nachname: "User", email: "test@example.com", password: VALID_PASSWORD });
      await loginUser("test@example.com", VALID_PASSWORD);
      expect(getCurrentUser()).not.toBeNull();
      await logoutUser();
      expect(getCurrentUser()).toBeNull();
    });

    test("löscht beim Abmelden die offline vorgehaltenen Rezeptbilder (Tech-Check M7)", async () => {
      const vorher = global.caches;
      global.caches = { delete: jest.fn().mockResolvedValue(true) };
      await logoutUser();
      expect(global.caches.delete).toHaveBeenCalledWith("rezeptbilder");
      expect(global.caches.delete).toHaveBeenCalledWith("rezept-vorschaubilder");
      global.caches = vorher;
    });

    test("löscht den Zwischenspeicher von Firestore nach dem Abmelden, gefragt wird davor (Tech-Check S45)", async () => {
      const ablauf = [];
      darfZwischenspeicherLoeschen.mockImplementation(async () => { ablauf.push("gefragt"); return true; });
      signOut.mockImplementation(async () => { ablauf.push("abgemeldet"); });
      loescheZwischenspeicher.mockImplementation(async () => { ablauf.push("gelöscht"); });
      await logoutUser();
      expect(ablauf).toEqual(["gefragt", "abgemeldet", "gelöscht"]);
    });

    test("meldet auch ab, wenn der Zwischenspeicher stehen bleiben muss (Tech-Check S45)", async () => {
      darfZwischenspeicherLoeschen.mockResolvedValue(false);
      await logoutUser();
      expect(signOut).toHaveBeenCalled();
      expect(loescheZwischenspeicher).not.toHaveBeenCalled();
    });
  });

  describe("isCurrentUserAdmin", () => {
    test("should return true if current user is admin", async () => {
      await registerUser({ vorname: "Admin", nachname: "User", email: "admin@example.com", password: VALID_PASSWORD });
      await loginUser("admin@example.com", VALID_PASSWORD);
      expect(isCurrentUserAdmin()).toBe(true);
    });

    test("should return false if current user is not admin", async () => {
      await registerUser({ vorname: "Admin", nachname: "User", email: "admin@example.com", password: VALID_PASSWORD });
      await registerUser({ vorname: "Regular", nachname: "User", email: "regular@example.com", password: VALID_PASSWORD });
      await loginUser("regular@example.com", VALID_PASSWORD);
      expect(isCurrentUserAdmin()).toBe(false);
    });

    test("should return false if no user is logged in", () => {
      expect(isCurrentUserAdmin()).toBe(false);
    });
  });

  describe("getAdminCount", () => {
    test("should return 0 when no users exist", async () => {
      expect(await getAdminCount()).toBe(0);
    });

    test("should return 1 for first user", async () => {
      await registerUser({ vorname: "Admin", nachname: "User", email: "admin@example.com", password: VALID_PASSWORD });
      expect(await getAdminCount()).toBe(1);
    });

    test("should return correct count when multiple admins exist", async () => {
      await registerUser({ vorname: "Admin1", nachname: "User", email: "admin1@example.com", password: VALID_PASSWORD });
      const user2 = (await registerUser({ vorname: "User2", nachname: "Name", email: "user2@example.com", password: VALID_PASSWORD })).user;
      await updateUserRole(user2.id, ROLES.ADMIN);
      expect(await getAdminCount()).toBe(2);
    });
  });

  describe("getUsers", () => {
    test("should return empty array when no users exist", async () => {
      expect(await getUsers()).toEqual([]);
    });

    test("should return registered users", async () => {
      await registerUser({ vorname: "User1", nachname: "Name1", email: "user1@example.com", password: VALID_PASSWORD });
      const users = await getUsers();
      expect(users.length).toBe(1);
      expect(users[0].email).toBe("user1@example.com");
    });
  });

  describe("loginAsGuest", () => {
    test("should create guest user session", async () => {
      const result = await loginAsGuest();
      expect(result.success).toBe(true);
      expect(result.user.role).toBe(ROLES.GUEST);
      expect(result.user.isGuest).toBe(true);
      expect('isAdmin' in result.user).toBe(false);
    });

    test("should set guest as current user", async () => {
      await loginAsGuest();
      const currentUser = getCurrentUser();
      expect(currentUser).not.toBeNull();
      expect(currentUser.role).toBe(ROLES.GUEST);
      expect(currentUser.isGuest).toBe(true);
    });

    test("should not save guest to users list", async () => {
      await loginAsGuest();
      const users = await getUsers();
      expect(users.length).toBe(0);
    });
  });

  describe("updateUserRole", () => {
    let adminUser, regularUser;

    beforeEach(async () => {
      adminUser = (await registerUser({ vorname: "Admin", nachname: "User", email: "admin@example.com", password: VALID_PASSWORD })).user;
      regularUser = (await registerUser({ vorname: "Regular", nachname: "User", email: "regular@example.com", password: VALID_PASSWORD })).user;
    });

    test("should update user role to edit", async () => {
      const result = await updateUserRole(regularUser.id, ROLES.EDIT);
      expect(result.success).toBe(true);
      const users = await getUsers();
      const updatedUser = users.find(u => u.id === regularUser.id);
      expect(updatedUser.role).toBe(ROLES.EDIT);
      expect('isAdmin' in updatedUser).toBe(false);
    });

    test("should update user role to admin", async () => {
      const result = await updateUserRole(regularUser.id, ROLES.ADMIN);
      expect(result.success).toBe(true);
      const users = await getUsers();
      const updatedUser = users.find(u => u.id === regularUser.id);
      expect(updatedUser.role).toBe(ROLES.ADMIN);
      expect('isAdmin' in updatedUser).toBe(false);
    });

    test("should not allow removing last admin", async () => {
      const result = await updateUserRole(adminUser.id, ROLES.READ);
      expect(result.success).toBe(false);
      expect(result.message).toContain("mindestens ein Administrator");
      const users = await getUsers();
      expect(users.find(u => u.id === adminUser.id).role).toBe(ROLES.ADMIN);
    });

    test("should reject invalid role", async () => {
      const result = await updateUserRole(regularUser.id, "invalid_role");
      expect(result.success).toBe(false);
      expect(result.message).toContain("Ungültige Berechtigung");
    });

    test("should update current user if they are being modified", async () => {
      await loginUser("admin@example.com", VALID_PASSWORD);
      await updateUserRole(regularUser.id, ROLES.ADMIN);
      await updateUserRole(adminUser.id, ROLES.READ);
      const currentUser = getCurrentUser();
      expect(currentUser.role).toBe(ROLES.READ);
      expect('isAdmin' in currentUser).toBe(false);
    });
  });

  describe("deleteUser", () => {
    let adminUser, regularUser;

    beforeEach(async () => {
      adminUser = (await registerUser({ vorname: "Admin", nachname: "User", email: "admin@example.com", password: VALID_PASSWORD })).user;
      regularUser = (await registerUser({ vorname: "Regular", nachname: "User", email: "regular@example.com", password: VALID_PASSWORD })).user;
    });

    test("should delete regular user", async () => {
      const result = await deleteUser(regularUser.id);
      expect(result.success).toBe(true);
      const users = await getUsers();
      expect(users.length).toBe(1);
      expect(users.find(u => u.id === regularUser.id)).toBeUndefined();
    });

    test("should not allow deleting last admin", async () => {
      const result = await deleteUser(adminUser.id);
      expect(result.success).toBe(false);
      expect(result.message).toContain("letzte Administrator");
      const users = await getUsers();
      expect(users.find(u => u.id === adminUser.id)).toBeDefined();
    });

    test("should not allow user to delete themselves", async () => {
      await updateUserRole(regularUser.id, ROLES.ADMIN);
      await loginUser("regular@example.com", VALID_PASSWORD);
      const result = await deleteUser(regularUser.id);
      expect(result.success).toBe(false);
      expect(result.message).toContain("nicht selbst löschen");
    });

    test("should handle non-existent user", async () => {
      const result = await deleteUser("non-existent-id");
      expect(result.success).toBe(false);
      expect(result.message).toContain("nicht gefunden");
    });
  });

  describe("canEditRecipes", () => {
    test("should return true for admin users", () => { expect(canEditRecipes({ role: ROLES.ADMIN })).toBe(true); });
    test("should return true for moderator users", () => { expect(canEditRecipes({ role: ROLES.MODERATOR })).toBe(true); });
    test("should return true for edit users", () => { expect(canEditRecipes({ role: ROLES.EDIT })).toBe(true); });
    test("should return false for read users", () => { expect(canEditRecipes({ role: ROLES.READ })).toBe(false); });
    test("should return false for guest users", () => { expect(canEditRecipes({ role: ROLES.GUEST })).toBe(false); });
    test("should return false for null user", () => { expect(canEditRecipes(null)).toBe(false); });
  });

  describe("canUseShortcuts", () => {
    test("ab Rolle edit oder mit Freischaltung durch den Admin, sonst nicht", () => {
      const darf = (user) => canUseShortcuts(user);
      expect([ROLES.EDIT, ROLES.MODERATOR, ROLES.ADMIN].map((role) => darf({ role }))).toEqual([true, true, true]);
      expect([ROLES.GUEST, ROLES.READ, ROLES.COMMENT].map((role) => darf({ role }))).toEqual([false, false, false]);
      expect(darf({ role: ROLES.READ, isShortcutUser: true })).toBe(true);
      expect(darf({ role: ROLES.READ, isShortcutUser: "true" })).toBe(false);
      expect(darf(null)).toBe(false);
    });
  });

  // Welche Felder ein Mitglied am eigenen Profil ändern darf, steht in firestore.rules (aendertEigenesProfil)
  describe("updateUserProfile", () => {
    test("schreibt nur die Felder aus dem Formular, nie die E-Mail-Adresse", async () => {
      _firestoreStore["users/u1"] = { vorname: "Alt", nachname: "Name", email: "login@example.com", role: "read" };
      const { updateDoc } = require("firebase/firestore");
      const ergebnis = await updateUserProfile("u1", {
        vorname: "Neu", nachname: "Name", email: "andere@example.com", role: "admin", signatureSatz: "Guten Appetit",
      });
      expect(ergebnis.success).toBe(true);
      expect(updateDoc.mock.calls.at(-1)[1]).toEqual({
        vorname: "Neu", nachname: "Name", signatureSatz: "Guten Appetit", defaultWebImportListId: "", defaultEverydayClassicsListId: "",
      });
      expect(_firestoreStore["users/u1"].email).toBe("login@example.com");
    });

    test("ohne Vor- oder Nachname wird nichts gespeichert", async () => {
      expect((await updateUserProfile("u1", { vorname: "", nachname: "Name" })).schluessel).toBe("fehlerProfilFelderLeer");
    });
  });

  describe("canDeleteRecipes", () => {
    test("should return true for admin users", () => { expect(canDeleteRecipes({ role: ROLES.ADMIN })).toBe(true); });
    test("should return false for moderator users", () => { expect(canDeleteRecipes({ role: ROLES.MODERATOR })).toBe(false); });
    test("should return false for edit users", () => { expect(canDeleteRecipes({ role: ROLES.EDIT })).toBe(false); });
    test("should return false for read users", () => { expect(canDeleteRecipes({ role: ROLES.READ })).toBe(false); });
    test("should return false for null user", () => { expect(canDeleteRecipes(null)).toBe(false); });
  });

  describe("canManageSeasonMatrix", () => {
    test("should return true for admin users", () => { expect(canManageSeasonMatrix({ role: ROLES.ADMIN })).toBe(true); });
    test("should return true for moderator users", () => { expect(canManageSeasonMatrix({ role: ROLES.MODERATOR })).toBe(true); });
    test("should return false for edit users", () => { expect(canManageSeasonMatrix({ role: ROLES.EDIT })).toBe(false); });
    test("should return false for read users", () => { expect(canManageSeasonMatrix({ role: ROLES.READ })).toBe(false); });
    test("should return false for null user", () => { expect(canManageSeasonMatrix(null)).toBe(false); });
  });

  describe("canViewRecipeIndex", () => {
    test("should return true for admin users", () => { expect(canViewRecipeIndex({ role: ROLES.ADMIN })).toBe(true); });
    test("should return true for moderator users", () => { expect(canViewRecipeIndex({ role: ROLES.MODERATOR })).toBe(true); });
    test("should return false for edit users", () => { expect(canViewRecipeIndex({ role: ROLES.EDIT })).toBe(false); });
    test("should return false for read users", () => { expect(canViewRecipeIndex({ role: ROLES.READ })).toBe(false); });
    test("should honor explicit recipeIndex flag when present", () => { expect(canViewRecipeIndex({ role: ROLES.MODERATOR, recipeIndex: false })).toBe(false); });
    test("should allow explicit recipeIndex permission for lower roles", () => { expect(canViewRecipeIndex({ role: ROLES.READ, recipeIndex: true })).toBe(true); });
    test("should return false for null user", () => { expect(canViewRecipeIndex(null)).toBe(false); });
  });

  describe("getRoleDisplayName", () => {
    test("should return correct display names", () => {
      expect(getRoleDisplayName(ROLES.ADMIN)).toBe("Administrator");
      expect(getRoleDisplayName(ROLES.MODERATOR)).toBe("Moderator");
      expect(getRoleDisplayName(ROLES.EDIT)).toBe("Bearbeiten");
      expect(getRoleDisplayName(ROLES.COMMENT)).toBe("Kommentieren");
      expect(getRoleDisplayName(ROLES.READ)).toBe("Lesen");
      expect(getRoleDisplayName(ROLES.GUEST)).toBe("Gast");
    });
    test("should return role itself for unknown role", () => { expect(getRoleDisplayName("unknown")).toBe("unknown"); });
  });

  describe("validatePassword", () => {
    test("should accept valid password with digit", () => {
      const result = validatePassword("SecurePassw0rd");
      expect(result.valid).toBe(true);
      expect(result.message).toBe("");
    });
    test("should accept valid password with special character", () => {
      const result = validatePassword("SecurePassword!");
      expect(result.valid).toBe(true);
    });
    test("should reject password shorter than 12 characters", () => {
      const result = validatePassword("Short1!");
      expect(result.valid).toBe(false);
      expect(result.message).toContain("mindestens 12 Zeichen");
    });
    test("should reject password without digit or special character", () => {
      const result = validatePassword("OnlyLettersHere");
      expect(result.valid).toBe(false);
      expect(result.message).toContain("Zahl oder ein Sonderzeichen");
    });
    test("should reject empty password", () => {
      const result = validatePassword("");
      expect(result.valid).toBe(false);
      expect(result.message).toContain("mindestens 12 Zeichen");
    });
    test("should reject null password", () => { expect(validatePassword(null).valid).toBe(false); });
    test("should reject common passwords", () => { expect(validatePassword("password123").valid).toBe(false); });
    test("liefert Schlüssel und deutschen Text aus anmeldung.js (Mehrsprachigkeit PR 6l)", () => {
      expect(validatePassword("Short1!")).toEqual({
        valid: false,
        schluessel: "passwortZuKurz",
        message: "Das Passwort muss mindestens 12 Zeichen lang sein.",
      });
      expect(validatePassword("password1234")).toMatchObject({ valid: false, schluessel: "passwortZuHaeufig" });
    });
    test("alle Schlüssel der Meldungen stehen in anmeldung.js (Mehrsprachigkeit PR 6l)", () => {
      const quelle = require("fs").readFileSync(require("path").join(__dirname, "userManagement.js"), "utf8");
      const schluessel = [...quelle.matchAll(/mitMeldung\([^;]*?'(\w+)'\)/g)].map((treffer) => treffer[1]);
      expect(schluessel.length).toBeGreaterThan(20);
      schluessel.forEach((name) => expect(anmeldungTexte.de).toHaveProperty(name));
    });
  });

  describe("updateUserName", () => {
    let testUser;

    beforeEach(async () => {
      testUser = (await registerUser({ vorname: "Original", nachname: "Name", email: "test@example.com", password: VALID_PASSWORD })).user;
    });

    test("should update user name", async () => {
      const result = await updateUserName(testUser.id, "New", "Name");
      expect(result.success).toBe(true);
      expect(result.message).toContain("erfolgreich aktualisiert");
      const users = await getUsers();
      const updatedUser = users.find(u => u.id === testUser.id);
      expect(updatedUser.vorname).toBe("New");
      expect(updatedUser.nachname).toBe("Name");
    });

    test("should update current user if they are being modified", async () => {
      await loginUser("test@example.com", VALID_PASSWORD);
      await updateUserName(testUser.id, "Updated", "User");
      const currentUser = getCurrentUser();
      expect(currentUser.vorname).toBe("Updated");
      expect(currentUser.nachname).toBe("User");
    });

    test("should reject empty first name", async () => {
      const result = await updateUserName(testUser.id, "", "Name");
      expect(result.success).toBe(false);
      expect(result.message).toContain("dürfen nicht leer sein");
    });

    test("should reject empty last name", async () => {
      const result = await updateUserName(testUser.id, "Name", "");
      expect(result.success).toBe(false);
      expect(result.message).toContain("dürfen nicht leer sein");
    });

    test("should handle non-existent user", async () => {
      const result = await updateUserName("non-existent-id", "New", "Name");
      expect(result.success).toBe(false);
      expect(result.message).toContain("nicht gefunden");
    });
  });

  describe("setTemporaryPassword", () => {
    let testUser;

    beforeEach(async () => {
      testUser = (await registerUser({ vorname: "Test", nachname: "User", email: "test@example.com", password: VALID_PASSWORD })).user;
    });

    test("should set temporary password", async () => {
      const result = await setTemporaryPassword(testUser.id, "TempPass12!3");
      expect(result.success).toBe(true);
      expect(result.message).toContain("erfolgreich gesetzt");
      const users = await getUsers();
      expect(users.find(u => u.id === testUser.id).requiresPasswordChange).toBe(true);
    });

    test("should reject weak password", async () => {
      const result = await setTemporaryPassword(testUser.id, "12345");
      expect(result.success).toBe(false);
      expect(result.message).toContain("mindestens 12 Zeichen");
    });

    test("should handle non-existent user", async () => {
      erwarteMeldung("Error setting temporary password: Error: not-found");
      const result = await setTemporaryPassword("non-existent-id", "TempPass12!3");
      expect(result.success).toBe(false);
      expect(result.message).toContain("nicht gefunden");
    });
  });

  describe("changePassword", () => {
    let testUser;

    beforeEach(async () => {
      testUser = (await registerUser({ vorname: "Test", nachname: "User", email: "test@example.com", password: VALID_PASSWORD })).user;
    });

    test("should change password successfully", async () => {
      await loginUser("test@example.com", VALID_PASSWORD);
      const result = await changePassword(testUser.id, "NewPassword12!");
      expect(result.success).toBe(true);
      expect(result.message).toContain("erfolgreich geändert");
    });

    test("should remove requiresPasswordChange flag", async () => {
      await setTemporaryPassword(testUser.id, "TempPass12!3");
      await loginUser("test@example.com", VALID_PASSWORD);
      await changePassword(testUser.id, "NewPassword12!");
      const users = await getUsers();
      expect(users.find(u => u.id === testUser.id).requiresPasswordChange).toBe(false);
    });

    test("should reject weak password", async () => {
      await loginUser("test@example.com", VALID_PASSWORD);
      const result = await changePassword(testUser.id, "12345");
      expect(result.success).toBe(false);
      expect(result.message).toContain("mindestens 12 Zeichen");
    });

    test("should handle non-existent user", async () => {
      await loginUser("test@example.com", VALID_PASSWORD);
      const result = await changePassword("non-existent-id", "NewPassword12!");
      expect(result.success).toBe(false);
      expect(result.message).toContain("IDs stimmen nicht überein");
    });
  });

  describe("canDeleteRecipe", () => {
    const adminUser = { id: "admin-1", role: ROLES.ADMIN };
    const editUser = { id: "edit-1", role: ROLES.EDIT };
    const recipe = { id: "1", title: "Test Recipe", authorId: editUser.id };

    test("should allow admin to delete any recipe", () => { expect(canDeleteRecipe(adminUser, recipe)).toBe(true); });
    test("should allow edit user to delete their own non-public recipe", () => { expect(canDeleteRecipe(editUser, recipe, false)).toBe(true); });
    test("should not allow edit user to delete their own public recipe", () => { expect(canDeleteRecipe(editUser, recipe, true)).toBe(false); });
    test("should not allow edit user to delete other users recipes", () => { expect(canDeleteRecipe(editUser, { ...recipe, authorId: adminUser.id }, false)).toBe(false); });
    test("should return false for null user", () => { expect(canDeleteRecipe(null, recipe)).toBe(false); });
    test("should allow admin to delete recipe without author", () => { expect(canDeleteRecipe(adminUser, { id: "2", title: "Sample" })).toBe(true); });
  });

  describe("hasPermission", () => {
    test("should allow admin to access any permission level", () => {
      const adminUser = { role: ROLES.ADMIN };
      expect(hasPermission(adminUser, ROLES.READ)).toBe(true);
      expect(hasPermission(adminUser, ROLES.COMMENT)).toBe(true);
      expect(hasPermission(adminUser, ROLES.EDIT)).toBe(true);
      expect(hasPermission(adminUser, ROLES.ADMIN)).toBe(true);
    });
    test("should allow edit user to access edit, comment, and read", () => {
      const editUser = { role: ROLES.EDIT };
      expect(hasPermission(editUser, ROLES.READ)).toBe(true);
      expect(hasPermission(editUser, ROLES.COMMENT)).toBe(true);
      expect(hasPermission(editUser, ROLES.EDIT)).toBe(true);
      expect(hasPermission(editUser, ROLES.ADMIN)).toBe(false);
    });
    test("should allow comment user to access comment and read", () => {
      const commentUser = { role: ROLES.COMMENT };
      expect(hasPermission(commentUser, ROLES.READ)).toBe(true);
      expect(hasPermission(commentUser, ROLES.COMMENT)).toBe(true);
      expect(hasPermission(commentUser, ROLES.EDIT)).toBe(false);
    });
    test("should allow read user only read access", () => {
      const readUser = { role: ROLES.READ };
      expect(hasPermission(readUser, ROLES.READ)).toBe(true);
      expect(hasPermission(readUser, ROLES.COMMENT)).toBe(false);
    });
    test("should not grant guest user any permissions", () => {
      const guestUser = { role: ROLES.GUEST };
      expect(hasPermission(guestUser, ROLES.READ)).toBe(false);
    });
    test("should return false for null user", () => { expect(hasPermission(null, ROLES.READ)).toBe(false); });
    test("should return false for user without role", () => { expect(hasPermission({ id: "1" }, ROLES.READ)).toBe(false); });
  });

  // Bearbeiten ab der Rolle „Bearbeiten“, Löschen fremder Rezepte nur Admins
  describe("Permission Hierarchy Integration", () => {
    test.each([
      [ROLES.ADMIN, true, true],
      [ROLES.EDIT, true, false],
      [ROLES.COMMENT, false, false],
      [ROLES.READ, false, false],
      [ROLES.GUEST, false, false],
    ])("%s", (role, edit, del) => {
      expect(canEditRecipes({ role })).toBe(edit);
      expect(canDeleteRecipes({ role })).toBe(del);
    });
  });

  describe("Recipe-specific permissions (new versioning)", () => {
    const adminUser = { id: "admin-1", role: ROLES.ADMIN };
    const editUser = { id: "user-1", role: ROLES.EDIT };
    const readUser = { id: "user-2", role: ROLES.READ };
    const recipeByEditUser = { id: "recipe-1", title: "Test Recipe", authorId: "user-1" };
    const recipeByAnotherUser = { id: "recipe-2", title: "Other Recipe", authorId: "other-user" };

    describe("canDirectlyEditRecipe", () => {
      test("should allow admin to directly edit any recipe", () => {
        expect(canDirectlyEditRecipe(adminUser, recipeByEditUser)).toBe(true);
        expect(canDirectlyEditRecipe(adminUser, recipeByAnotherUser)).toBe(true);
      });
      test("should allow author to directly edit their own recipe", () => { expect(canDirectlyEditRecipe(editUser, recipeByEditUser)).toBe(true); });
      test("should not allow user to directly edit other users recipes", () => { expect(canDirectlyEditRecipe(editUser, recipeByAnotherUser)).toBe(false); });
      test("should not allow users without edit permission to directly edit any recipe", () => {
        expect(canDirectlyEditRecipe(readUser, recipeByEditUser)).toBe(false);
        expect(canDirectlyEditRecipe(readUser, recipeByAnotherUser)).toBe(false);
      });
      test("should return false if user or recipe is null", () => {
        expect(canDirectlyEditRecipe(null, recipeByEditUser)).toBe(false);
        expect(canDirectlyEditRecipe(editUser, null)).toBe(false);
        expect(canDirectlyEditRecipe(null, null)).toBe(false);
      });
    });

    describe("canMoveRecipeToPublic (Tech-Check S40: Autor, Listenbesitzer, Admins)", () => {
      const fremdeListe = { id: "l1", type: "private", ownerId: "jemand", memberIds: ["jemand", editUser.id] };
      const eigeneListe = { ...fremdeListe, ownerId: editUser.id };

      test("Autor und Admin aus jeder Liste, der Besitzer der Liste auch fremde Rezepte", () => {
        expect(canMoveRecipeToPublic(editUser, recipeByEditUser, fremdeListe)).toBe(true);
        expect(canMoveRecipeToPublic(adminUser, recipeByAnotherUser, fremdeListe)).toBe(true);
        expect(canMoveRecipeToPublic(editUser, recipeByAnotherUser, eigeneListe)).toBe(true);
      });
      test("andere Mitglieder nicht, ohne Bearbeitungsrecht oder Anmeldung niemand", () => {
        expect(canMoveRecipeToPublic(editUser, recipeByAnotherUser, fremdeListe)).toBe(false);
        expect(canMoveRecipeToPublic(editUser, recipeByAnotherUser, null)).toBe(false);
        expect(canMoveRecipeToPublic(editUser, { id: "ohneAutor" }, { id: "ohneBesitzer" })).toBe(false);
        expect(canMoveRecipeToPublic({ ...editUser, role: "read" }, recipeByEditUser, eigeneListe)).toBe(false);
        expect(canMoveRecipeToPublic(null, recipeByEditUser, eigeneListe)).toBe(false);
      });
    });

    describe("canAssignIngredientIDs (Tech-Check S37: Autor, Moderatoren, Admins)", () => {
      const moderatorUser = { id: "mod-1", role: ROLES.MODERATOR };
      const commentUser = { id: "user-3", role: ROLES.COMMENT };
      test("Autor und Admin wie bei canDirectlyEditRecipe", () => {
        expect(canAssignIngredientIDs(editUser, recipeByEditUser)).toBe(true);
        expect(canAssignIngredientIDs(adminUser, recipeByAnotherUser)).toBe(true);
      });
      test("Moderatoren auch an fremden Rezepten", () => {
        expect(canAssignIngredientIDs(moderatorUser, recipeByAnotherUser)).toBe(true);
      });
      test("Bearbeiten, Kommentieren und Lesen nicht an fremden Rezepten", () => {
        expect(canAssignIngredientIDs(editUser, recipeByAnotherUser)).toBe(false);
        expect(canAssignIngredientIDs(commentUser, recipeByAnotherUser)).toBe(false);
        expect(canAssignIngredientIDs(readUser, recipeByAnotherUser)).toBe(false);
      });
      test("ohne Nutzer oder Rezept false", () => {
        expect(canAssignIngredientIDs(null, recipeByAnotherUser)).toBe(false);
        expect(canAssignIngredientIDs(moderatorUser, null)).toBe(false);
      });
    });

    describe("canCreateNewVersion", () => {
      test("should allow admin to create new versions", () => { expect(canCreateNewVersion(adminUser)).toBe(true); });
      test("should allow users with EDIT permission to create new versions", () => { expect(canCreateNewVersion(editUser)).toBe(true); });
      test("should not allow users with only READ permission to create new versions", () => { expect(canCreateNewVersion(readUser)).toBe(false); });
      test("should not allow users with COMMENT permission to create new versions", () => { expect(canCreateNewVersion({ id: "user-3", role: ROLES.COMMENT })).toBe(false); });
      test("should not allow guest users to create new versions", () => { expect(canCreateNewVersion({ id: "guest-1", role: ROLES.GUEST })).toBe(false); });
      test("should return false if user is null", () => { expect(canCreateNewVersion(null)).toBe(false); });
    });
  });

  describe("Menu-specific permissions", () => {
    const adminUser = { id: "admin-1", role: ROLES.ADMIN };
    const editUser = { id: "user-1", role: ROLES.EDIT };
    const otherUser = { id: "user-2", role: ROLES.EDIT };
    const readUser = { id: "user-3", role: ROLES.READ };
    const privateMenuByEditUser = { id: "menu-1", name: "Test Menu", authorId: "user-1", privat: true };
    const publicMenuByEditUser = { id: "menu-3", name: "Public Menu", authorId: "user-1", privat: false };
    const menuByOtherUser = { id: "menu-2", name: "Other Menu", authorId: "other-user" };

    describe("canEditMenu", () => {
      test("should allow admin to edit any menu", () => {
        expect(canEditMenu(adminUser, privateMenuByEditUser)).toBe(true);
        expect(canEditMenu(adminUser, menuByOtherUser)).toBe(true);
      });
      test("should allow author to edit their own menu", () => { expect(canEditMenu(editUser, privateMenuByEditUser)).toBe(true); });
      test("should not allow non-author edit user to edit other menus", () => { expect(canEditMenu(otherUser, privateMenuByEditUser)).toBe(false); });
      test("should not allow read user to edit any menu", () => { expect(canEditMenu(readUser, privateMenuByEditUser)).toBe(false); });
      test("should return false for null user or menu", () => {
        expect(canEditMenu(null, privateMenuByEditUser)).toBe(false);
        expect(canEditMenu(editUser, null)).toBe(false);
      });
    });

    describe("canDeleteMenu", () => {
      test("should allow admin to delete any menu", () => { expect(canDeleteMenu(adminUser, privateMenuByEditUser)).toBe(true); });
      test("should allow admin to delete public menus too", () => { expect(canDeleteMenu(adminUser, publicMenuByEditUser)).toBe(true); });
      test("should allow author to delete their own private menu", () => { expect(canDeleteMenu(editUser, privateMenuByEditUser)).toBe(true); });
      test("should not allow author to delete their own public menu", () => { expect(canDeleteMenu(editUser, publicMenuByEditUser)).toBe(false); });
      test("should not allow non-author to delete menus", () => { expect(canDeleteMenu(otherUser, privateMenuByEditUser)).toBe(false); });
      test("should not allow read user to delete any menu", () => { expect(canDeleteMenu(readUser, privateMenuByEditUser)).toBe(false); });
      test("should return false for null user or menu", () => {
        expect(canDeleteMenu(null, privateMenuByEditUser)).toBe(false);
        expect(canDeleteMenu(editUser, null)).toBe(false);
      });
    });
  });

  describe("registerUser fotoscan field", () => {
    test("should set fotoscan to false by default", async () => {
      const result = await registerUser({ vorname: "Test", nachname: "User", email: "test@example.com", password: VALID_PASSWORD });
      expect(result.success).toBe(true);
      expect(result.user.fotoscan).toBe(false);
    });
  });

  describe("ROLE_PERMISSIONS_DEFAULT", () => {
    test("should have settingsAccess enabled for admin and moderator", () => {
      expect(ROLE_PERMISSIONS_DEFAULT[ROLES.ADMIN].settingsAccess).toBe(true);
      expect(ROLE_PERMISSIONS_DEFAULT[ROLES.MODERATOR].settingsAccess).toBe(true);
    });
    test("should have settingsAccess disabled for edit/comment/read roles", () => {
      [ROLES.EDIT, ROLES.COMMENT, ROLES.READ].forEach((role) => {
        expect(ROLE_PERMISSIONS_DEFAULT[role].settingsAccess).toBe(false);
      });
    });
    test("should have fotoscan and webimport enabled for admin", () => {
      expect(ROLE_PERMISSIONS_DEFAULT[ROLES.ADMIN].fotoscan).toBe(true);
      expect(ROLE_PERMISSIONS_DEFAULT[ROLES.ADMIN].webimport).toBe(true);
    });
    test("should have fotoscan and webimport disabled for non-admin roles", () => {
      [ROLES.MODERATOR, ROLES.EDIT, ROLES.COMMENT, ROLES.READ].forEach((role) => {
        expect(ROLE_PERMISSIONS_DEFAULT[role].fotoscan).toBe(false);
        expect(ROLE_PERMISSIONS_DEFAULT[role].webimport).toBe(false);
      });
    });
    test("should have versionDictation enabled only for admin", () => {
      expect(ROLE_PERMISSIONS_DEFAULT[ROLES.ADMIN].versionDictation).toBe(true);
      [ROLES.MODERATOR, ROLES.EDIT, ROLES.COMMENT, ROLES.READ].forEach((role) => {
        expect(ROLE_PERMISSIONS_DEFAULT[role].versionDictation).toBe(false);
      });
    });
    test("should have weinprofilEinblick enabled only for admin", () => {
      expect(ROLE_PERMISSIONS_DEFAULT[ROLES.ADMIN].weinprofilEinblick).toBe(true);
      [ROLES.MODERATOR, ROLES.EDIT, ROLES.COMMENT, ROLES.READ].forEach((role) => {
        expect(ROLE_PERMISSIONS_DEFAULT[role].weinprofilEinblick).toBe(false);
      });
    });
    test("should have sprachwahl enabled only for admin (Mehrsprachigkeit, bis die Oberfläche übersetzt ist)", () => {
      expect(ROLE_PERMISSIONS_DEFAULT[ROLES.ADMIN].sprachwahl).toBe(true);
      [ROLES.MODERATOR, ROLES.EDIT, ROLES.COMMENT, ROLES.READ].forEach((role) => {
        expect(ROLE_PERMISSIONS_DEFAULT[role].sprachwahl).toBe(false);
      });
    });
    test("should have sortCarousel enabled for admin", () => { expect(ROLE_PERMISSIONS_DEFAULT[ROLES.ADMIN].sortCarousel).toBe(true); });
    test("should have sortCarousel disabled for non-admin roles", () => {
      [ROLES.MODERATOR, ROLES.EDIT, ROLES.COMMENT, ROLES.READ].forEach((role) => {
        expect(ROLE_PERMISSIONS_DEFAULT[role].sortCarousel).toBe(false);
      });
    });
    test("should have editLists enabled for admin", () => { expect(ROLE_PERMISSIONS_DEFAULT[ROLES.ADMIN].editLists).toBe(true); });
    test("should have editLists disabled for non-admin roles", () => {
      [ROLES.MODERATOR, ROLES.EDIT, ROLES.COMMENT, ROLES.READ].forEach((role) => {
        expect(ROLE_PERMISSIONS_DEFAULT[role].editLists).toBe(false);
      });
    });
    test("should have recipeIndex enabled for admin and moderator", () => {
      expect(ROLE_PERMISSIONS_DEFAULT[ROLES.ADMIN].recipeIndex).toBe(true);
      expect(ROLE_PERMISSIONS_DEFAULT[ROLES.MODERATOR].recipeIndex).toBe(true);
    });
    test("should have recipeIndex disabled for edit/comment/read roles", () => {
      [ROLES.EDIT, ROLES.COMMENT, ROLES.READ].forEach((role) => {
        expect(ROLE_PERMISSIONS_DEFAULT[role].recipeIndex).toBe(false);
      });
    });
    test("should have onboardingTestmode enabled for admin", () => {
      expect(ROLE_PERMISSIONS_DEFAULT[ROLES.ADMIN].onboardingTestmode).toBe(true);
    });
    test("should have onboardingTestmode disabled for non-admin roles", () => {
      [ROLES.MODERATOR, ROLES.EDIT, ROLES.COMMENT, ROLES.READ].forEach((role) => {
        expect(ROLE_PERMISSIONS_DEFAULT[role].onboardingTestmode).toBe(false);
      });
    });
    test("should have addTutorial/editTutorial enabled for admin", () => {
      expect(ROLE_PERMISSIONS_DEFAULT[ROLES.ADMIN].addTutorial).toBe(true);
      expect(ROLE_PERMISSIONS_DEFAULT[ROLES.ADMIN].editTutorial).toBe(true);
    });
    test("should have addTutorial/editTutorial disabled for non-admin roles", () => {
      [ROLES.MODERATOR, ROLES.EDIT, ROLES.COMMENT, ROLES.READ].forEach((role) => {
        expect(ROLE_PERMISSIONS_DEFAULT[role].addTutorial).toBe(false);
        expect(ROLE_PERMISSIONS_DEFAULT[role].editTutorial).toBe(false);
      });
    });
    test("should include all assignable roles", () => {
      [ROLES.ADMIN, ROLES.MODERATOR, ROLES.EDIT, ROLES.COMMENT, ROLES.READ].forEach((role) => {
        expect(ROLE_PERMISSIONS_DEFAULT).toHaveProperty(role);
      });
    });
    test("should not include GUEST role", () => { expect(ROLE_PERMISSIONS_DEFAULT).not.toHaveProperty(ROLES.GUEST); });
  });

  describe("updateRolePermission", () => {
    test("should reject GUEST role", async () => {
      const result = await updateRolePermission(ROLES.GUEST, "fotoscan", true);
      expect(result.success).toBe(false);
      expect(result.message).toBe("Ungültige Berechtigung.");
    });
    test("should reject invalid role", async () => {
      const result = await updateRolePermission("invalid-role", "fotoscan", true);
      expect(result.success).toBe(false);
      expect(result.message).toBe("Ungültige Berechtigung.");
    });
  });

  // ─────────────────────────────────────────────────────────────────────
  describe("setUserSprache (Mehrsprachigkeit)", () => {
    test("speichert die Sprache im Nutzerdokument", async () => {
      _firestoreStore["users/u1"] = { role: "read", vorname: "Anna" };
      await setUserSprache("u1", "fr");
      expect(_firestoreStore["users/u1"]).toEqual({ role: "read", vorname: "Anna", sprache: "fr" });
    });

    test("lehnt unbekannte Sprachen ab und schreibt nichts", async () => {
      _firestoreStore["users/u1"] = { role: "read" };
      await expect(setUserSprache("u1", "es")).rejects.toThrow("Unbekannte Sprache");
      await expect(setUserSprache("u1", "EN")).rejects.toThrow("Unbekannte Sprache");
      expect(_firestoreStore["users/u1"].sprache).toBeUndefined();
    });

    test("ohne Nutzer-ID passiert nichts", async () => {
      const { updateDoc } = require("firebase/firestore");
      await expect(setUserSprache("", "en")).resolves.toBeUndefined();
      expect(updateDoc).not.toHaveBeenCalled();
    });
  });

  // ─────────────────────────────────────────────────────────────────────
  describe("Einführungen der Seiten (Onboarding in der App)", () => {
    test("merkt am Profil, welche Einführung jemand gesehen hat, ohne die anderen zu überschreiben", async () => {
      const { updateDoc, arrayUnion } = require("firebase/firestore");
      arrayUnion.mockImplementation((...items) => ({ _type: "arrayUnion", items }));
      _firestoreStore["users/u1"] = { role: "read" };
      await merkeEinfuehrungGesehen("u1", ["kochbuch"]);
      // arrayUnion: Zwei Geräte, die zugleich speichern, verlieren keinen Eintrag
      expect(updateDoc).toHaveBeenCalledWith(expect.anything(), { einfuehrungenGesehen: { _type: "arrayUnion", items: ["kochbuch"] } });
    });

    test("mehrere Folgen auf einmal (nach „Überspringen“): ein Schreibvorgang", async () => {
      const { updateDoc, arrayUnion } = require("firebase/firestore");
      arrayUnion.mockImplementation((...items) => ({ _type: "arrayUnion", items }));
      _firestoreStore["users/u1"] = { role: "read" };
      await merkeEinfuehrungGesehen("u1", ["kochbuch", "kochbuch-neu"]);
      expect(updateDoc).toHaveBeenCalledTimes(1);
      expect(updateDoc).toHaveBeenCalledWith(expect.anything(), { einfuehrungenGesehen: { _type: "arrayUnion", items: ["kochbuch", "kochbuch-neu"] } });
    });

    test("vergisst sie wieder: Jede Einführung erscheint noch einmal", async () => {
      _firestoreStore["users/u1"] = { role: "read", einfuehrungenGesehen: ["kochbuch"] };
      await vergissEinfuehrungen("u1");
      expect(_firestoreStore["users/u1"]).toEqual({ role: "read", einfuehrungenGesehen: [] });
    });

    test("ohne Nutzer-ID oder Folge passiert nichts", async () => {
      const { updateDoc } = require("firebase/firestore");
      await expect(merkeEinfuehrungGesehen("", ["kochbuch"])).resolves.toBeUndefined();
      await expect(merkeEinfuehrungGesehen("u1", [])).resolves.toBeUndefined();
      await expect(vergissEinfuehrungen("")).resolves.toBeUndefined();
      await expect(setEinfuehrungenImmerZeigen("", true)).resolves.toBeUndefined();
      expect(updateDoc).not.toHaveBeenCalled();
    });

    test("„Einführungen immer zeigen“ (zum Testen, regeln.md R9) haben nur Admins und Moderatoren", () => {
      expect(darfEinfuehrungenTesten({ role: ROLES.ADMIN })).toBe(true);
      expect(darfEinfuehrungenTesten({ role: ROLES.MODERATOR })).toBe(true);
      for (const role of [ROLES.EDIT, ROLES.COMMENT, ROLES.READ, ROLES.GUEST, undefined]) {
        expect(darfEinfuehrungenTesten({ role })).toBe(false);
      }
      expect(darfEinfuehrungenTesten(null)).toBe(false);
    });

    test("der Schalter steht als Ja oder Nein am Profil und lässt alles andere dort stehen", async () => {
      _firestoreStore["users/u1"] = { role: "moderator", einfuehrungenGesehen: ["kochbuch"] };
      await setEinfuehrungenImmerZeigen("u1", true);
      expect(_firestoreStore["users/u1"]).toEqual({ role: "moderator", einfuehrungenGesehen: ["kochbuch"], einfuehrungenImmerZeigen: true });
      await setEinfuehrungenImmerZeigen("u1", undefined);
      expect(_firestoreStore["users/u1"].einfuehrungenImmerZeigen).toBe(false);
    });
  });
});
