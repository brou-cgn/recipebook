/**
 * Zwischenspeicher von Firestore beim Abmelden (Tech-Check S45). Mit echtem Firestore im Browser geprüft wurden
 * zusätzlich: ein Tab, zwei Tabs, offline mit wartender Änderung, ein Tab, der nicht reagiert.
 */
jest.mock('../firebase', () => ({ db: 'die-datenbank' }));
jest.mock('./seiteNeuLaden', () => ({ ladeSeiteNeu: jest.fn() }));
jest.mock('firebase/firestore', () => ({
  clearIndexedDbPersistence: jest.fn(), terminate: jest.fn(), waitForPendingWrites: jest.fn(),
}));

/** Sperren wie im Browser: gemeinsame nebeneinander, eine alleinige erst, wenn keine andere mehr gehalten wird. */
function baueSperren(fremdGehalten = 0) {
  let gehalten = fremdGehalten;
  const wartende = [];
  const pruefe = () => { if (gehalten === 0) wartende.splice(0).forEach((los) => los()); };
  return {
    request: jest.fn((name, optionen, rueckruf) => {
      if (optionen.mode === 'shared') {
        gehalten += 1;
        return rueckruf().then(() => { gehalten -= 1; pruefe(); });
      }
      return new Promise((fertig, abgebrochen) => {
        optionen.signal.addEventListener('abort', () => abgebrochen(optionen.signal.reason));
        wartende.push(() => fertig(rueckruf()));
        pruefe();
      });
    }),
  };
}

const kanaele = [];
const urspruenglich = { BroadcastChannel: globalThis.BroadcastChannel, timeout: AbortSignal.timeout };

/** Lädt das Modul neu, mit den Sperren und Kanälen des Browsers. */
function lade(sperren) {
  jest.resetModules();
  kanaele.length = 0;
  Object.defineProperty(navigator, 'locks', { value: sperren, configurable: true });
  globalThis.BroadcastChannel = class {
    constructor(name) { this.name = name; this.postMessage = jest.fn(); kanaele.push(this); }
  };
  AbortSignal.timeout = (ms) => { const abbruch = new AbortController(); setTimeout(() => abbruch.abort(new Error('zu lange')), ms); return abbruch.signal; };
  const firestore = require('firebase/firestore');
  firestore.waitForPendingWrites.mockResolvedValue(undefined);
  firestore.terminate.mockResolvedValue(undefined);
  firestore.clearIndexedDbPersistence.mockResolvedValue(undefined);
  return { ...require('./firestoreZwischenspeicher'), ...firestore, ladeSeiteNeu: require('./seiteNeuLaden').ladeSeiteNeu };
}

beforeEach(() => { jest.useFakeTimers(); });

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  delete navigator.locks;
  globalThis.BroadcastChannel = urspruenglich.BroadcastChannel;
  AbortSignal.timeout = urspruenglich.timeout;
});

test('löscht den Speicher, sobald Firestore in diesem Tab beendet ist, und lädt dann neu', async () => {
  const m = lade(baueSperren());
  const ablauf = [];
  m.terminate.mockImplementation(async () => { ablauf.push('beendet'); });
  m.clearIndexedDbPersistence.mockImplementation(async () => { ablauf.push('gelöscht'); });
  m.ladeSeiteNeu.mockImplementation(() => { ablauf.push('neu geladen'); });

  await expect(m.darfZwischenspeicherLoeschen()).resolves.toBe(true);
  await m.loescheZwischenspeicher();

  expect(ablauf).toEqual(['beendet', 'gelöscht', 'neu geladen']);
  expect(m.clearIndexedDbPersistence).toHaveBeenCalledWith('die-datenbank');
  expect(kanaele[0].postMessage).toHaveBeenCalledTimes(1);
});

test('ein anderer Tab lädt neu, wenn dieser abmeldet', () => {
  const m = lade(baueSperren());
  expect(m.ladeSeiteNeu).not.toHaveBeenCalled();
  kanaele[0].onmessage();
  expect(m.ladeSeiteNeu).toHaveBeenCalledTimes(1);
});

test('ohne Internet mit wartender Änderung: nicht löschen, sonst wäre sie verloren', async () => {
  const m = lade(baueSperren());
  m.waitForPendingWrites.mockReturnValue(new Promise(() => {}));
  const antwort = m.darfZwischenspeicherLoeschen();
  await jest.advanceTimersByTimeAsync(m.HOECHSTENS_MS);
  await expect(antwort).resolves.toBe(false);

  m.waitForPendingWrites.mockRejectedValue(new Error('abgebrochen'));
  await expect(m.darfZwischenspeicherLoeschen()).resolves.toBe(false);
});

test('hält ein anderer Tab den Speicher fest, bleibt er stehen und die Seite lädt trotzdem neu', async () => {
  const m = lade(baueSperren(1));
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  const fertig = m.loescheZwischenspeicher();
  await jest.advanceTimersByTimeAsync(m.HOECHSTENS_MS);
  await fertig;
  expect(m.clearIndexedDbPersistence).not.toHaveBeenCalled();
  expect(m.ladeSeiteNeu).toHaveBeenCalledTimes(1);
});

test('ohne Web Locks bleibt alles wie bisher: abmelden, nichts löschen', async () => {
  const m = lade(undefined);
  await expect(m.darfZwischenspeicherLoeschen()).resolves.toBe(false);
  expect(m.waitForPendingWrites).not.toHaveBeenCalled();
  expect(kanaele).toHaveLength(0);
});
