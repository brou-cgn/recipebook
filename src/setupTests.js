// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom';
import { configure } from '@testing-library/dom';

// findBy… und waitFor warten bis zu fünf Sekunden statt einer: Steht der Prozess länger still (volle CI,
// Speicherbereinigung), läuft die Frist ab, bevor React gezeichnet hat, und ein Test scheitert an Code, der stimmt.
// Wer findet, was er sucht, wartet nicht länger als vorher. Die Frist je Test (testTimeout in jest.config.js) liegt
// darüber, damit im Fehlerfall dasteht, was fehlt, und nicht nur, dass der Test zu lange lief.
configure({ asyncUtilTimeout: 5000 });

// Kein Test erreicht das echte Firebase (config/jest/firebaseSperre.js)
jest.mock('./firebase', () => jest.requireActual('../config/jest/firebaseSperre'));

// jsdom kann nicht scrollen und meldet jeden Aufruf. Wer ihn prüft, setzt eine eigene Funktion
window.scrollTo = () => {};

// Polyfill for setImmediate – required for @grpc/grpc-js compatibility on Node.js 24
// Mit der echten Uhr, auch während ein Test sie stellt (jest.useFakeTimers): Auch React plant sein Zeichnen damit.
// Landete das auf der gestellten Uhr, wartete React nach useRealTimers ewig darauf, und die übrigen Tests der
// Datei sähen keine Änderung mehr.
if (typeof globalThis.setImmediate === 'undefined') {
  const { setTimeout: echterTimer, clearTimeout: echtesClear } = globalThis;
  globalThis.setImmediate = (fn, ...args) => echterTimer(fn, 0, ...args);
  globalThis.clearImmediate = (id) => echtesClear(id);
}

// Mock Firebase environment variables for tests
process.env.REACT_APP_FIREBASE_API_KEY = 'test-api-key';
process.env.REACT_APP_FIREBASE_AUTH_DOMAIN = 'test.firebaseapp.com';
process.env.REACT_APP_FIREBASE_PROJECT_ID = 'test-project';
process.env.REACT_APP_FIREBASE_STORAGE_BUCKET = 'test.firebasestorage.app';
process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID = '123456789';
process.env.REACT_APP_FIREBASE_APP_ID = 'test-app-id';
process.env.REACT_APP_FIREBASE_MEASUREMENT_ID = 'test-measurement-id';

// Unter jsdom 16 (Jest 27) gab es kein globales `crypto`; config/jest/polyfills.js
// stellt diesen Ausgangszustand her. Code, der crypto.randomUUID() ruft, braucht
// aber eine Implementierung: Wir liefern sie hier zentral, solange ein Test kein
// eigenes crypto setzt (faqFirestore.test.js überschreibt es weiterhin selbst).
if (!globalThis.crypto) {
  globalThis.crypto = { randomUUID: () => require('crypto').randomUUID() };
}

// Tests laufen wie in einem deutschen Browser: Seiten ohne Anmeldung nehmen die Sprache des Browsers
// (Mehrsprachigkeit, Entscheidung „Seiten ohne Anmeldung“), jsdom meldet sonst en-US. Tests, die eine andere
// Browsersprache brauchen, überschreiben navigator.language(s) selbst (Getter, damit jest.spyOn(…, 'get') geht).
Object.defineProperty(window.navigator, 'language', { get: () => 'de-DE', configurable: true });
Object.defineProperty(window.navigator, 'languages', { get: () => ['de-DE', 'de'], configurable: true });

// Kategoriebilder lädt die App einmal je Anmeldung und hält sie modulweit (utils/rezeptBilder.js).
// Jeder Test beginnt mit einem geladenen, leeren Stand: Kein Test hängt vom vorigen ab, und keine
// Komponente lädt nebenbei das echte Firebase nach. Tests des Ladens setzen den Stand mit
// _kategorieBilderFuerTests() (ohne Argument) auf „nicht geladen“ zurück.
const { _kategorieBilderFuerTests } = require('./utils/rezeptBilder');
beforeEach(() => _kategorieBilderFuerTests([]));
