// Firebase module mocks
let mockFirestoreStore = {};
const resetStore = () => { mockFirestoreStore = {}; };

jest.mock("../firebase", () => ({ db: {} }));
jest.mock("firebase/firestore", () => ({
  doc: jest.fn(),
  getDoc: jest.fn(),
  updateDoc: jest.fn(),
  arrayUnion: jest.fn((...args) => args),
  arrayRemove: jest.fn((...args) => args),
}));

import {
  getUserFavorites,
  getCachedUserFavorites,
  setzeFavorit,
  migrateGlobalFavorites
} from "./userFavorites";

beforeEach(() => {
  resetStore();
  const { doc, getDoc, updateDoc } = require("firebase/firestore");
  doc.mockImplementation((_db, col, id) => ({ _col: col, _id: id, _key: col + "/" + id }));
  getDoc.mockImplementation(async (ref) => {
    const data = mockFirestoreStore[ref._key] || null;
    return { exists: () => !!data, data: () => data };
  });
  updateDoc.mockResolvedValue(undefined);
});

const seedUser = (userId, favoriteRecipes = []) => {
  mockFirestoreStore["users/" + userId] = { favoriteRecipes: [...favoriteRecipes] };
};

describe("userFavorites utility functions", () => {
  describe("getUserFavorites", () => {
    test("returns empty array for user with no favorites", async () => {
      seedUser("user1", []);
      expect(await getUserFavorites("user1")).toEqual([]);
    });

    test("returns empty array when userId is null or undefined", async () => {
      expect(await getUserFavorites(null)).toEqual([]);
      expect(await getUserFavorites(undefined)).toEqual([]);
    });

    test("returns user-specific favorites", async () => {
      seedUser("user1", ["recipe1", "recipe2"]);
      seedUser("user2", ["recipe3"]);
      expect(await getUserFavorites("user1")).toEqual(["recipe1", "recipe2"]);
      expect(await getUserFavorites("user2")).toEqual(["recipe3"]);
    });
  });

  describe("setzeFavorit", () => {
    test("nimmt genau dieses Rezept auf oder heraus, ohne vorher zu lesen", async () => {
      const { getDoc, updateDoc, arrayUnion, arrayRemove } = require("firebase/firestore");
      arrayUnion.mockImplementation((id) => ({ dazu: id }));
      arrayRemove.mockImplementation((id) => ({ weg: id }));
      await setzeFavorit("user1", "recipe1", true);
      expect(updateDoc).toHaveBeenLastCalledWith(expect.objectContaining({ _key: "users/user1" }), { favoriteRecipes: { dazu: "recipe1" } });
      await setzeFavorit("user1", "recipe1", false);
      expect(updateDoc).toHaveBeenLastCalledWith(expect.objectContaining({ _key: "users/user1" }), { favoriteRecipes: { weg: "recipe1" } });
      expect(getDoc).not.toHaveBeenCalled();
    });

    test("scheitert das Speichern, erfährt es der Aufrufer", async () => {
      const { updateDoc } = require("firebase/firestore");
      updateDoc.mockRejectedValueOnce(new Error("offline"));
      await expect(setzeFavorit("user1", "recipe1", true)).rejects.toThrow("offline");
    });
  });

  describe("migrateGlobalFavorites", () => {
    const recipes = [
      { id: "recipe1", title: "Recipe 1" },
      { id: "recipe2", title: "Recipe 2" },
    ];

    test("migrates global favorites from localStorage when user has no Firestore favorites", async () => {
      seedUser("user1", []);
      const oldFavorites = { user1: ["recipe1"] };
      localStorage.setItem("userFavorites", JSON.stringify(oldFavorites));
      await migrateGlobalFavorites("user1", recipes);
      const { updateDoc } = require("firebase/firestore");
      expect(updateDoc).toHaveBeenCalled();
      localStorage.clear();
    });

    test("does not migrate if user already has favorites in Firestore", async () => {
      seedUser("user1", ["recipe2"]);
      const { updateDoc } = require("firebase/firestore");
      updateDoc.mockClear();
      await migrateGlobalFavorites("user1", recipes);
      expect(updateDoc).not.toHaveBeenCalled();
    });

    test("handles null/undefined parameters gracefully", async () => {
      await expect(migrateGlobalFavorites(null, recipes)).resolves.not.toThrow();
      await expect(migrateGlobalFavorites("user1", null)).resolves.not.toThrow();
    });
  });

});

describe("getCachedUserFavorites (Tech-Check P32)", () => {
  test("kennt die Favoriten erst nach dem ersten Lesen und führt Hinzufügen und Entfernen nach", async () => {
    seedUser("cache-user", ["a"]);
    expect(getCachedUserFavorites("cache-user")).toBeNull();
    await getUserFavorites("cache-user");
    expect(getCachedUserFavorites("cache-user")).toEqual(["a"]);
    await setzeFavorit("cache-user", "b", true);
    expect(getCachedUserFavorites("cache-user")).toEqual(["a", "b"]);
    await setzeFavorit("cache-user", "b", true);
    expect(getCachedUserFavorites("cache-user")).toEqual(["a", "b"]);
    await setzeFavorit("cache-user", "a", false);
    expect(getCachedUserFavorites("cache-user")).toEqual(["b"]);
  });

  test("merkt nichts, wenn das Lesen scheitert, und ändert nichts, wenn das Schreiben scheitert", async () => {
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    const { getDoc, updateDoc } = require("firebase/firestore");
    getDoc.mockRejectedValueOnce(new Error("offline"));
    await getUserFavorites("fehler-user");
    expect(getCachedUserFavorites("fehler-user")).toBeNull();

    seedUser("fehler-user", ["a"]);
    await getUserFavorites("fehler-user");
    updateDoc.mockRejectedValueOnce(new Error("offline"));
    await expect(setzeFavorit("fehler-user", "b", true)).rejects.toThrow("offline");
    expect(getCachedUserFavorites("fehler-user")).toEqual(["a"]);
    consoleError.mockRestore();
  });

  test("ohne Nutzer null", () => {
    expect(getCachedUserFavorites(undefined)).toBeNull();
  });
});
