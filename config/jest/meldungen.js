/**
 * Meldungen in der Konsole, die niemand erwartet, lassen einen Test scheitern (Tech-Check T7): Warnungen von React,
 * abgefangene Fehler, Funktionen, die jsdom nicht kennt. Sonst fiele keine neue auf: In der CI gehen sie im Protokoll
 * unter, Agenten zeigt Jest sie bei bestandenen Tests gar nicht.
 *
 * Gehört eine Meldung dazu, weil der Test einen Fehler durchspielt, steht sie an seinem Anfang:
 *   erwarteMeldung('Error sending invitation');   // Text oder regulärer Ausdruck, kommt sie nicht, scheitert er auch
 * Ein eigener Spion (jest.spyOn(console, 'error'), je Test) geht weiterhin, verschluckt aber auch, was nicht dazugehört.
 *
 * „not wrapped in act“ heißt: Der Test läuft weiter, während die Seite noch auf etwas wartet, etwa auf ihre Icons. Auf das
 * Ergebnis warten (`await screen.findByText(…)`) oder am Ende auf alles, was noch kommt (`await act(async () => {})`).
 */
const path = require('path');
const { format } = require('util');

const SRC = path.resolve(__dirname, '../../src');

let unerwartet = [];
let erwartet = [];

const dieserTest = () => expect.getState().currentTestName;
const alsText = (args) => format(...args.map((arg) => (typeof arg?.stack === 'string' ? `${arg.name}: ${arg.message}` : arg)));
const passt = (muster, text) => (typeof muster === 'string' ? text.includes(muster) : muster.test(text));

const fange = (stufe) => (...args) => {
  const text = alsText(args);
  const dazu = erwartet.find(({ muster }) => passt(muster, text));
  if (dazu) {
    dazu.gekommen = true;
    return;
  }
  const stapel = new Error().stack.split('\n').filter((zeile) => zeile.includes(SRC));
  unerwartet.push({ stufe, text, stapel, test: dieserTest() });
};
const waechter = { error: fange('error'), warn: fange('warn') };
Object.assign(console, waechter);

globalThis.erwarteMeldung = (muster) => erwartet.push({ muster, gekommen: false });

// Nicht immer gehört sie dem Test, der daran scheitert: Ein afterEach der Datei läuft erst nach dieser Prüfung
const herkunft = (test) => {
  if (test === dieserTest()) return '';
  return test ? `, noch aus „${test}“` : ', schon vor dem ersten Test';
};

function pruefe() {
  const meldungen = [...new Map(unerwartet.map((meldung) => [meldung.text, meldung])).values()];
  const ausgeblieben = erwartet.filter(({ gekommen }) => !gekommen);
  unerwartet = [];
  erwartet = [];
  if (meldungen.length === 0 && ausgeblieben.length === 0) return;
  const fehler = new Error([
    ...meldungen.map(({ stufe, text, test }) => (
      `Unerwartete Meldung (console.${stufe}${herkunft(test)}, siehe config/jest/meldungen.js): ${text}`
    )),
    ...ausgeblieben.map(({ muster }) => `Die erwartete Meldung kam nicht: ${muster}`),
  ].join('\n\n'));
  // Zeigt auf die Stelle, von der die erste Meldung kommt, statt hierher
  fehler.stack = [`Error: ${fehler.message}`, ...(meldungen[0]?.stapel ?? [])].join('\n');
  throw fehler;
}

// Ein Spion aus dem vorigen Test, den niemand zurückgenommen hat, verschluckte sonst alles, was danach kommt
beforeEach(() => { Object.assign(console, waechter); });
afterEach(pruefe);
afterAll(pruefe);
