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
  getUserMenuFavorites,
  setzeMenueFavorit
} from "./menuFavorites";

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

const seedUser = (userId, favoriteMenus = []) => {
  mockFirestoreStore["users/" + userId] = { favoriteMenus: [...favoriteMenus] };
};

describe("menuFavorites utility functions", () => {
  describe("getUserMenuFavorites", () => {
    test("returns empty array for user with no favorites", async () => {
      seedUser("user1", []);
      expect(await getUserMenuFavorites("user1")).toEqual([]);
    });

    test("returns empty array when userId is null or undefined", async () => {
      expect(await getUserMenuFavorites(null)).toEqual([]);
      expect(await getUserMenuFavorites(undefined)).toEqual([]);
    });

    test("returns user-specific favorites", async () => {
      seedUser("user1", ["menu1", "menu2"]);
      seedUser("user2", ["menu3"]);
      expect(await getUserMenuFavorites("user1")).toEqual(["menu1", "menu2"]);
      expect(await getUserMenuFavorites("user2")).toEqual(["menu3"]);
    });
  });

  test("setzeMenueFavorit nimmt genau dieses Menü auf oder heraus; scheitert es, erfährt es der Aufrufer", async () => {
    const { updateDoc, arrayUnion, arrayRemove } = require("firebase/firestore");
    arrayUnion.mockImplementation((id) => ({ dazu: id }));
    arrayRemove.mockImplementation((id) => ({ weg: id }));
    await setzeMenueFavorit("user1", "menu1", true);
    expect(updateDoc).toHaveBeenLastCalledWith(expect.objectContaining({ _key: "users/user1" }), { favoriteMenus: { dazu: "menu1" } });
    await setzeMenueFavorit("user1", "menu1", false);
    expect(updateDoc).toHaveBeenLastCalledWith(expect.objectContaining({ _key: "users/user1" }), { favoriteMenus: { weg: "menu1" } });
    updateDoc.mockRejectedValueOnce(new Error("offline"));
    await expect(setzeMenueFavorit("user1", "menu1", true)).rejects.toThrow("offline");
  });
});
