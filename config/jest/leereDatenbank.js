/**
 * Firestore ohne ein einziges Dokument, für Tests, denen egal ist, was darin steht (Tech-Check T7):
 *   jest.mock('firebase/firestore', () => jest.requireActual('../../config/jest/leereDatenbank'));
 * Lesen findet nichts, Schreiben gelingt und ändert nichts, Abos melden sich nicht. Prüft ein Test, was die App liest oder
 * schreibt, ersetzt er die Funktionen dafür selbst.
 */
const verweis = () => ({});
const fertig = () => Promise.resolve();
const keinDokument = { exists: () => false, data: () => undefined };
const keineDokumente = { docs: [], size: 0, empty: true, forEach: () => {} };

module.exports = {
  doc: verweis,
  collection: verweis,
  query: verweis,
  where: verweis,
  orderBy: verweis,
  limit: verweis,
  serverTimestamp: verweis,
  getDoc: () => Promise.resolve(keinDokument),
  getDocs: () => Promise.resolve(keineDokumente),
  onSnapshot: () => () => {},
  setDoc: fertig,
  updateDoc: fertig,
  deleteDoc: fertig,
};
