/**
 * Meldungen über Fehler auf den Geräten (Tech-Check M29): was mitgeht, was nicht, und die Bremse je Gerät. Was der Server daraus macht,
 * prüfen functions/fehlerProtokoll.test.js und functions/fehlerText.test.js.
 */
let melde;
let merkeAnsicht;
const zuhoerer = [];

const gesendet = () => fetch.mock.calls.map(([, { body }]) => JSON.parse(body));
const kurz = () => gesendet().map(({ art, text }) => `${art} ${text}`);
const sende = (name, felder) => window.dispatchEvent(Object.assign(new Event(name), felder));

beforeEach(() => {
  process.env.NODE_ENV = 'production';
  localStorage.clear();
  global.fetch = jest.fn(() => Promise.resolve());
  const echt = window.addEventListener;
  jest.spyOn(window, 'addEventListener').mockImplementation((...args) => {
    zuhoerer.push(args);
    echt.apply(window, args);
  });
  jest.isolateModules(() => { ({ melde, merkeAnsicht } = require('./fehlerMeldung')); });
  window.addEventListener.mockRestore();
});

afterEach(() => {
  process.env.NODE_ENV = 'test';
  zuhoerer.splice(0).forEach((args) => window.removeEventListener(...args));
  delete global.fetch;
  jest.useRealTimers();
});

test('mit gehen Art, Ansicht, Text, Stelle und Version, aber weder Cookie noch Adresse der Seite', () => {
  window.history.pushState({}, '', '/share/geheim');
  merkeAnsicht('rezept');
  const fehler = new TypeError('kaputt');
  fehler.stack = 'TypeError: kaputt\n  at a (https://broubook.web.app/assets/RecipeDetail-DjK3x9_a.js:1:48213)\n  at b (<anonymous>)';
  melde('absturz', fehler);
  expect(fetch).toHaveBeenCalledTimes(1);
  const [adresse, anfrage] = fetch.mock.calls[0];
  expect(adresse).toBe('https://us-central1-test-project.cloudfunctions.net/meldeFehler');
  expect(anfrage).toMatchObject({ method: 'POST', mode: 'no-cors', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true });
  expect(gesendet()).toEqual([
    { art: 'absturz', ansicht: 'rezept', text: 'TypeError: kaputt', stelle: ['RecipeDetail-DjK3x9_a.js:1:48213'], finger: false },
  ]);
  expect(anfrage.body).not.toMatch(/geheim|https/);
  window.history.pushState({}, '', '/');
});

test('hört auf unbehandelte Fehler, abgelehnte Promises und fehlende Teile der App', () => {
  sende('error', { error: new Error('eins'), message: 'Uncaught Error: eins' });
  sende('error', { error: null, message: 'zwei' });
  sende('unhandledrejection', { reason: new Error('drei') });
  sende('unhandledrejection', { reason: 'vier' });
  sende('vite:preloadError', { payload: new TypeError('fünf') });
  expect(kurz()).toEqual(['skript Error: eins', 'skript Error: zwei', 'versprechen Error: drei', 'versprechen Error: vier', 'ladefehler TypeError: fünf']);
});

test('Abgebrochenes, fremde Skripte und der ResizeObserver zählen nicht', () => {
  sende('unhandledrejection', { reason: new DOMException('weg', 'AbortError') });
  sende('error', { error: null, message: 'Script error.' });
  sende('error', { error: null, message: 'ResizeObserver loop completed with undelivered notifications.' });
  expect(fetch).not.toHaveBeenCalled();
});

test('Verstöße gegen die Content-Security-Policy: Regel, Host und Stelle, nie die Adresse (Tech-Check M5)', () => {
  const verstoss = (effectiveDirective, blockedURI, sourceFile = '', lineNumber = 0, columnNumber = 0) => (
    sende('securitypolicyviolation', { effectiveDirective, blockedURI, sourceFile, lineNumber, columnNumber }));
  const app = 'https://broubook.web.app/assets/RecipeDetail-DjK3x9_a.js';
  verstoss('img-src', 'https://bilder.example.com:8443/omas-suppe.jpg?nutzer=1', app, 1, 48213);
  verstoss('script-src-elem', 'inline', 'https://broubook.web.app/share/geheim', 3, 7);
  // Manche Browser nennen bei data: den ganzen Inhalt
  verstoss('font-src', 'data:font/woff2;base64,d09GMg//AB/x');
  expect(gesendet()).toEqual([
    { art: 'richtlinie', ansicht: 'start', text: 'img-src bilder.example.com', stelle: ['RecipeDetail-DjK3x9_a.js:1:48213'], finger: false },
    { art: 'richtlinie', ansicht: 'start', text: 'script-src-elem inline', finger: false },
    { art: 'richtlinie', ansicht: 'start', text: 'font-src data', finger: false },
  ]);
  expect(JSON.stringify(gesendet())).not.toMatch(/suppe|nutzer|geheim|d09/);
});

test('Erweiterungen des Browsers verstoßen auch gegen die Richtlinie, das meldet die App nicht', () => {
  [['chrome-extension', ''], ['moz-extension://1f2e/x.js', ''], ['safari-web-extension', ''], ['inline', 'chrome-extension://abc/inject.js']]
    .forEach(([blockedURI, sourceFile]) => sende('securitypolicyviolation', { effectiveDirective: 'script-src', blockedURI, sourceFile }));
  expect(fetch).not.toHaveBeenCalled();
});

test('derselbe Fehler auf zwei Wegen ist eine Meldung, der gleiche am selben Tag auch', () => {
  const fehler = new TypeError('Teil fehlt');
  sende('vite:preloadError', { payload: fehler });
  melde('absturz', fehler);
  melde('ladefehler', new TypeError('Teil fehlt'));
  expect(kurz()).toEqual(['ladefehler TypeError: Teil fehlt']);
});

test('höchstens drei je Fehlerart und zehn am Tag, am nächsten geht es weiter', () => {
  jest.useFakeTimers({ now: new Date('2026-12-31T12:00:00') });
  for (let i = 0; i < 20; i += 1) melde('versprechen', new Error(`Flut ${i}`));
  melde('absturz', new Error('trotzdem'));
  expect(kurz()).toEqual(['versprechen Error: Flut 0', 'versprechen Error: Flut 1', 'versprechen Error: Flut 2', 'absturz Error: trotzdem']);
  ['absturz', 'skript', 'zugriff', 'ladefehler'].forEach((art) => {
    for (let i = 0; i < 5; i += 1) melde(art, new Error(`noch ${i}`));
  });
  expect(fetch).toHaveBeenCalledTimes(10);
  jest.setSystemTime(new Date('2027-01-01T00:01:00'));
  melde('absturz', new Error('neuer Tag'));
  expect(fetch).toHaveBeenCalledTimes(11);
});

test('bei vollem oder gesperrtem Speicher gilt die Bremse je Seite', () => {
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('voll', 'QuotaExceededError'); });
  jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new DOMException('gesperrt', 'SecurityError'); });
  for (let i = 0; i < 9; i += 1) melde('skript', new Error(`x${i}`));
  expect(fetch).toHaveBeenCalledTimes(3);
  jest.restoreAllMocks();
});

test('nur die gebaute App meldet, und ein Fehler beim Senden fällt nicht auf', async () => {
  fetch.mockImplementation(() => Promise.reject(new TypeError('Failed to fetch')));
  melde('skript', new Error('offline'));
  await Promise.resolve();
  process.env.NODE_ENV = 'development';
  melde('skript', new Error('lokal'));
  expect(kurz()).toEqual(['skript Error: offline']);
});
