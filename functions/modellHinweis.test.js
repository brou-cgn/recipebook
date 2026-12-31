// KI-Modelle in der täglichen Recalc-Mail (Tech-Check F29): Abschaltdatum und Prüfdatum je Modell,
// Warnung ab 60 Tagen vor der Abschaltung oder wenn die letzte Prüfung älter als 90 Tage ist.
const test = require('node:test');
const assert = require('node:assert/strict');

const {GEMINI_MODELLE} = require('./shared/geminiConfig');
const {
  WARNUNG_TAGE_VOR_ABSCHALTUNG,
  PRUEFUNG_HOECHSTENS_TAGE,
  modellHinweise,
  buildModellHinweisSection,
} = require('./shared/modellHinweis');

// Mittag in Berlin, damit die Zeitzone den Tag nicht verschiebt
const am = (iso) => Date.parse(`${iso}T12:00:00+01:00`);
const modell = (felder) => ({
  text: {name: 'gemini-test', denkstufe: 'MINIMAL', abschaltung: null, geprueftAm: '2026-12-21', zweck: 'Tests', ...felder},
});

test('Grenzen: 60 Tage vor der Abschaltung, Prüfung höchstens 90 Tage alt', () => {
  assert.equal(WARNUNG_TAGE_VOR_ABSCHALTUNG, 60);
  assert.equal(PRUEFUNG_HOECHSTENS_TAGE, 90);
});

test('nicht angekündigt und frisch geprüft: keine Warnung', () => {
  const [hinweis] = modellHinweise(am('2026-12-21'), modell());
  assert.deepEqual(hinweis, {
    aufgabe: 'text', name: 'gemini-test', zweck: 'Tests', abschaltung: null, geprueftAm: '2026-12-21', warnungen: [],
  });
  const abschnitt = buildModellHinweisSection(am('2026-12-21'), modell());
  assert.equal(abschnitt.betreff, undefined);
  assert.match(abschnitt.text, /- Tests: gemini-test – Abschaltung: nicht angekündigt \(geprüft am 21\.12\.2026\)/);
  assert.match(abschnitt.html, /<h3>KI-Modelle<\/h3>/);
  assert.doesNotMatch(abschnitt.text, /⚠️/);
});

test('Abschaltung: ab 60 Tagen vorher Warnung, davor nicht, danach „abgeschaltet“', () => {
  const daten = modell({abschaltung: '2027-03-01', geprueftAm: '2026-12-30'});
  // 2027-03-01 minus 61 Tage = 2026-12-30
  assert.deepEqual(modellHinweise(am('2026-12-30'), daten)[0].warnungen, []);
  assert.match(modellHinweise(am('2026-12-31'), daten)[0].warnungen[0],
      /wird am 01\.03\.2027 abgeschaltet \(in 60 Tagen\)/);
  assert.match(modellHinweise(am('2027-02-28'), daten)[0].warnungen[0], /\(morgen\)/);
  assert.match(modellHinweise(am('2027-03-01'), daten)[0].warnungen[0], /\(heute\)/);
  assert.match(modellHinweise(am('2027-03-02'), daten)[0].warnungen[0], /seit 01\.03\.2027 abgeschaltet/);

  const abschnitt = buildModellHinweisSection(am('2027-01-15'), daten);
  assert.equal(abschnitt.betreff, '⚠️ KI-Modell prüfen');
  assert.match(abschnitt.text, /Abschaltung: 01\.03\.2027/);
  assert.match(abschnitt.text, /\n {2}⚠️ wird am 01\.03\.2027 abgeschaltet/);
  assert.match(abschnitt.html, /color:#c62828">⚠️ wird am 01\.03\.2027 abgeschaltet/);
});

test('Prüfdatum: nach mehr als 90 Tagen Warnung, auch ohne angekündigte Abschaltung', () => {
  const daten = modell({geprueftAm: '2026-12-21'});
  assert.deepEqual(modellHinweise(am('2027-03-21'), daten)[0].warnungen, [], 'genau 90 Tage');
  const [warnung] = modellHinweise(am('2027-03-22'), daten)[0].warnungen;
  assert.match(warnung, /zuletzt vor 91 Tagen geprüft/);
  assert.equal(buildModellHinweisSection(am('2027-03-22'), daten).betreff, '⚠️ KI-Modell prüfen');
});

test('ungültige Daten: Warnung statt Absturz', () => {
  const [kaputt] = modellHinweise(am('2026-12-21'), modell({abschaltung: '01.03.2027', geprueftAm: '2026-02-30'}));
  assert.equal(kaputt.abschaltung, null);
  assert.equal(kaputt.geprueftAm, null);
  assert.equal(kaputt.warnungen.length, 2);
  assert.match(kaputt.warnungen[0], /kein Datum/);
  assert.match(kaputt.warnungen[1], /Prüfdatum fehlt/);
});

test('HTML maskiert Text aus der Konfiguration', () => {
  const abschnitt = buildModellHinweisSection(am('2026-12-21'), modell({zweck: '<b>Tests</b>'}));
  assert.match(abschnitt.html, /&lt;b&gt;Tests&lt;\/b&gt;/);
});

test('die eingestellten Modelle: alle in der Mail, heute ohne Warnung', () => {
  const abschnitt = buildModellHinweisSection(am('2026-12-21'));
  for (const {name} of Object.values(GEMINI_MODELLE)) assert.ok(abschnitt.text.includes(name), name);
  assert.equal(abschnitt.betreff, undefined);
});
