import beobachteNeueVersion from './neueVersion';
import { ladeSeiteNeu } from './seiteNeuLaden';

let mockKocht = false;
jest.mock('./seiteNeuLaden', () => ({ ladeSeiteNeu: jest.fn() }));
jest.mock('../hooks/useBildschirmWach', () => ({ istWach: () => mockKocht }));

const warteAufPruefung = () => jest.advanceTimersByTime(2000);

/** Neue Seite: `controller` ist der Service Worker, der sie ausgeliefert hat, null beim ersten Besuch */
const oeffneSeite = ({ controller = {} } = {}) => {
  const serviceWorker = Object.assign(new EventTarget(), { controller });
  Object.defineProperty(navigator, 'serviceWorker', { value: serviceWorker, configurable: true });
  const onUpdate = beobachteNeueVersion();
  return {
    /** @returns {jest.Mock} Nachrichten an den wartenden Service Worker */
    neueVersion: () => {
      const postMessage = jest.fn();
      onUpdate({ waiting: { postMessage } });
      return postMessage;
    },
    uebernimm: () => serviceWorker.dispatchEvent(new Event('controllerchange')),
  };
};

beforeEach(() => {
  jest.useFakeTimers();
  mockKocht = false;
});

afterEach(() => {
  document.body.innerHTML = '';
  delete navigator.serviceWorker;
  jest.useRealTimers();
});

test('gilt sofort, wenn nichts offen ist, und lädt die Seite einmal neu', () => {
  const seite = oeffneSeite();
  expect(seite.neueVersion()).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
  seite.uebernimm();
  seite.uebernimm();
  expect(ladeSeiteNeu).toHaveBeenCalledTimes(1);
});

test('lädt beim ersten Besuch nicht neu, erst mit der nächsten Version', () => {
  const seite = oeffneSeite({ controller: null });
  seite.uebernimm();
  expect(ladeSeiteNeu).not.toHaveBeenCalled();
  seite.uebernimm();
  expect(ladeSeiteNeu).toHaveBeenCalledTimes(1);
});

test.each([
  ['ein Formular, in dem etwas steht', '<form><input value="Kürbissuppe"></form>'],
  ['ein Fenster', '<div role="dialog" aria-modal="true"></div>'],
  ['ein „Rückgängig“', '<div class="undo-snackbar"></div>'],
  ['die Einführung einer Seite', '<div class="seiten-einfuehrung" data-einfuehrung-laeuft=""></div>'],
])('wartet, solange %s offen ist', (_was, html) => {
  const seite = oeffneSeite();
  document.body.innerHTML = html;
  const nachrichten = seite.neueVersion();
  seite.uebernimm(); // in einem anderen Tab
  warteAufPruefung();
  expect(nachrichten).not.toHaveBeenCalled();
  expect(ladeSeiteNeu).not.toHaveBeenCalled();

  document.body.innerHTML = '';
  warteAufPruefung();
  expect(nachrichten).toHaveBeenCalledTimes(1);
  expect(ladeSeiteNeu).toHaveBeenCalledTimes(1);
});

test('wartet auch auf eine Eingabe außerhalb eines Formulars, bis sie weg ist', () => {
  const seite = oeffneSeite();
  document.body.innerHTML = '<textarea></textarea>';
  const feld = document.querySelector('textarea');
  feld.value = 'Notiz';
  feld.dispatchEvent(new Event('input', { bubbles: true }));
  const nachrichten = seite.neueVersion();
  warteAufPruefung();
  expect(nachrichten).not.toHaveBeenCalled();

  feld.value = '';
  warteAufPruefung();
  expect(nachrichten).toHaveBeenCalledTimes(1);
});

test('wartet, solange jemand kocht', () => {
  const seite = oeffneSeite();
  mockKocht = true;
  const nachrichten = seite.neueVersion();
  warteAufPruefung();
  expect(nachrichten).not.toHaveBeenCalled();

  mockKocht = false;
  warteAufPruefung();
  expect(nachrichten).toHaveBeenCalledTimes(1);
});

test('ein leeres Formular hält nichts auf, etwa die Anmeldung', () => {
  const seite = oeffneSeite();
  document.body.innerHTML = '<form><input type="email"><input type="password"><button>Anmelden</button></form>';
  expect(seite.neueVersion()).toHaveBeenCalledTimes(1);
});
