/**
 * Steht in allen Tests an der Stelle von src/firebase.js (src/setupTests.js), damit keiner das echte Firebase erreicht
 * (Tech-Check T7). Tests, deren Code damit arbeitet, ersetzen das Modul dazwischen oder Firestore im Ganzen.
 *
 * Jede Funktion des SDK liest an dem, was sie bekommt, zuerst `_delegate`: Daran scheitert der Aufruf.
 */
const gesperrt = (name) => Object.defineProperty({}, '_delegate', {
  get: function gelesen() {
    const fehler = new Error(
      `Dieser Test greift auf das echte Firebase zu („${name}“ aus src/firebase.js). Ersetze das Modul, das es benutzt, `
      + 'zum Beispiel jest.mock(\'../utils/groupFirestore\', () => ({ … })), oder nimm ein Firestore ohne Dokumente '
      + '(config/jest/leereDatenbank.js).'
    );
    Error.captureStackTrace(fehler, gelesen); // zeigt auf das Modul, das zugreift, statt hierher
    throw fehler;
  },
});

module.exports = {
  __esModule: true,
  app: gesperrt('app'),
  db: gesperrt('db'),
  auth: gesperrt('auth'),
  functions: gesperrt('functions'),
  firebaseConfig: {},
};
