// Stand der Anweisung je Ablauf (shared/ablaufStand.js, Tracker docs/vorhaben/abendplaner.md, Paket I): Einordnung der vorhandenen Abläufe
// ohne KI, was „Ablaufprofile nachtragen“ mit einem Rezept macht, Kosten und Dauer. Den Lauf selbst prüft index.ablaufprofil.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {ANWEISUNG_STAND, SCHEMA_VERSION, ABLAUFPROFIL_RESPONSE_SCHEMA, ablaufInputHash, baueAblaufprofilPrompt, pruefeAblaufprofil} =
  require('./shared/ablaufprofil');
const {ERGAENZEN_RESPONSE_SCHEMA, baueErgaenzenPrompt} = require('./shared/ablaufErgaenzen');
const {FALL, RUHT, anweisungStandVon, schonVersucht, fallFuer, schaetzeAufwand} = require('./shared/ablaufStand');

const kurz = (de) => ({de, en: `${de} (en)`, fr: `${de} (fr)`});
const REZEPT = {
  title: 'Linsensuppe', portionen: 4, ingredients: ['200 g Linsen', '1 Zwiebel'],
  steps: ['Zwiebel würfeln.', 'Linsen und Zwiebel 40 Minuten kochen.'],
};
const HASH = ablaufInputHash(REZEPT);
const ABSCHNITT = {
  grad: null, heizart: null, griffStart: null, griffEnde: null, empfindlich: [], heissServiert: true, rezepte: [], schneiden: false, nach: [],
};
const {abschnitte: OHNE_NAMEN} = pruefeAblaufprofil({abschnitte: [
  {...ABSCHNITT, id: 'a1', kurz: kurz('Zwiebel würfeln'), schritte: [1], minuten: 5, haende: true, betreuung: 'dauernd', geraet: 'keins',
    art: 'roh_vorbereitet', quelle: 'geschaetzt', schneiden: true},
  {...ABSCHNITT, id: 'a2', kurz: kurz('Suppe kochen'), schritte: [2], minuten: 40, haende: false, betreuung: 'ab_und_zu', geraet: 'herd',
    nach: ['a1'], art: 'suppe_sud_oder_schmorgericht', quelle: 'rezept'},
]}, REZEPT);
const MIT_NAMEN = OHNE_NAMEN.map((abschnitt) => ({...abschnitt, ergebnis: kurz(abschnitt.id === 'a1' ? 'Zwiebelwürfel' : 'Linsensuppe')}));
// Schritt 2 nennt 40 Minuten: Mit 10 besteht der Ablauf die Prüfung nicht
const REGELWIDRIG = MIT_NAMEN.map((abschnitt) => (abschnitt.id === 'a2' ? {...abschnitt, minuten: 10} : abschnitt));

const teil = (extra) => ({abschnitte: MIT_NAMEN, inputHash: HASH, schemaVersion: SCHEMA_VERSION, ...extra});
const aktuell = (extra) => teil({anweisungStand: ANWEISUNG_STAND, arbeitFehlt: [], ...extra});
const vermerk = (extra) => ({inputHash: HASH, schemaVersion: SCHEMA_VERSION, anweisungStand: ANWEISUNG_STAND, fehler: 'nach', ...extra});

test('anweisungStandVon: ohne Angabe entscheidet, ob es die Prüfung auf fehlende Arbeit schon gab', () => {
  assert.equal(anweisungStandVon({anweisungStand: 7}), 7);
  assert.equal(anweisungStandVon({anweisungStand: 1, arbeitFehlt: []}), 1);
  // Seit dem 25.12.2026 steht die Liste da, auch leer
  assert.equal(anweisungStandVon({arbeitFehlt: []}), 2);
  // Bestätigt nach dem 25.12.2026, geschätzt davor: bestaetigeAblaufprofil schrieb dann null
  assert.equal(anweisungStandVon({arbeitFehlt: null, bestaetigtAm: Date.parse('2026-12-28')}), 1);
  // Aus der ersten Berechnung vom 22.12.2026; Modell und Datum zählen nicht
  assert.equal(anweisungStandVon({modell: 'irgendeins', erstelltAm: Date.parse('2026-12-28')}), 1);
});

test('schonVersucht: je Rezeptinhalt und Stand höchstens ein Versuch', () => {
  for (const art of ['schaetzen', 'ergaenzen', 'benennen']) assert.equal(schonVersucht({fehlversuch: vermerk({art})}, HASH), true, art);
  assert.equal(schonVersucht({fehlversuch: vermerk({anweisungStand: ANWEISUNG_STAND - 1})}, HASH), false);
  assert.equal(schonVersucht({fehlversuch: vermerk({inputHash: 'anderes Rezept'})}, HASH), false);
  assert.equal(schonVersucht({fehlversuch: null}, HASH), false);
  assert.equal(schonVersucht(undefined, HASH), false);
  // Vermerke aus dem Bestand tragen regelStand oder gar nichts
  assert.equal(schonVersucht({fehlversuch: vermerk({anweisungStand: undefined, regelStand: 1})}, HASH), false);
  assert.equal(schonVersucht({fehlversuch: vermerk({anweisungStand: undefined})}, HASH), false);
  // Länger als zwei Tage passt in keine Fassung der Anweisung; gilt ein Ablauf, sagt das Wort nichts über ihn
  const zuLang = vermerk({anweisungStand: undefined, regelStand: 1, fehler: 'minuten'});
  assert.equal(schonVersucht({fehlversuch: zuLang}, HASH), true);
  assert.equal(schonVersucht({fehlversuch: zuLang, ki: teil()}, HASH), false);
});

test('fallFuer: was jedes Rezept braucht', () => {
  const faelle = [
    ['kein Dokument', undefined, FALL.SCHAETZEN],
    ['Rezept geändert', {ki: aktuell({inputHash: 'alt'}), autor: aktuell({inputHash: 'alt'})}, FALL.SCHAETZEN],
    ['Schätzung, älterer Stand', {ki: teil()}, FALL.NEU_SCHAETZEN],
    ['Schätzung, aktueller Stand', {ki: aktuell()}, null, RUHT.AKTUELL],
    ['Schätzung, aktueller Stand, ohne Namen', {ki: aktuell({abschnitte: OHNE_NAMEN})}, FALL.BENENNEN],
    ['bestätigt, älterer Stand', {ki: teil(), autor: teil()}, FALL.ERGAENZEN],
    ['bestätigt, aktueller Stand', {ki: teil(), autor: aktuell()}, null, RUHT.AKTUELL],
    ['bestätigt, die neuere Schätzung daneben zählt nicht', {ki: aktuell(), autor: teil()}, FALL.ERGAENZEN],
    ['gemerkte Minuten, älterer Stand', {ki: teil({minutenGemerktAm: 5})}, FALL.ERGAENZEN],
    ['gemerkte Minuten, aktueller Stand, ohne Namen', {ki: aktuell({minutenGemerktAm: 5, abschnitte: OHNE_NAMEN})}, FALL.BENENNEN],
    ['Schätzung besteht die Prüfung nicht', {ki: aktuell({abschnitte: REGELWIDRIG})}, FALL.NEU_SCHAETZEN],
    ['Bestätigung besteht die Prüfung nicht', {ki: aktuell(), autor: aktuell({abschnitte: REGELWIDRIG})}, null, RUHT.REGELN],
    ['gemerkte Minuten bestehen die Prüfung nicht', {ki: teil({abschnitte: REGELWIDRIG, minutenGemerktAm: 5})}, null, RUHT.REGELN],
    ['verworfen, nichts gilt', {fehlversuch: vermerk()}, null, RUHT.FEHLVERSUCH],
    ['verworfen, der alte gilt', {ki: teil(), fehlversuch: vermerk()}, null, RUHT.BLEIBT],
    ['Namen verworfen', {ki: aktuell({abschnitte: OHNE_NAMEN}), fehlversuch: vermerk({art: 'benennen'})}, null, RUHT.BLEIBT],
    ['verworfen nach einer älteren Anweisung', {fehlversuch: vermerk({anweisungStand: undefined, regelStand: 1})}, FALL.SCHAETZEN],
  ];
  for (const [was, dokument, fall, grund] of faelle) {
    const ergebnis = fallFuer(REZEPT, dokument, HASH);
    assert.deepEqual([ergebnis.fall, ergebnis.grund], [fall, grund], was);
  }
  assert.equal(fallFuer(REZEPT, {ki: teil(), fehlversuch: vermerk()}, HASH, true).fall, FALL.NEU_SCHAETZEN);
  assert.equal(fallFuer({...REZEPT, steps: []}, undefined, HASH).grund, RUHT.KEINE_SCHRITTE);
  assert.equal(fallFuer({...REZEPT, importStatus: 'processing'}, undefined, HASH).grund, RUHT.IMPORT_LAEUFT);
});

test('fallFuer: Was jemand bestätigt oder gemerkt hat, wird in keinem Fall neu geschätzt', () => {
  const vonJemandem = [
    {ki: teil(), autor: teil()}, {ki: teil(), autor: aktuell({abschnitte: REGELWIDRIG})}, {ki: teil({minutenGemerktAm: 5})},
    {ki: aktuell({abschnitte: REGELWIDRIG, minutenGemerktAm: 5})}, {autor: aktuell({abschnitte: OHNE_NAMEN})},
  ];
  for (const dokument of vonJemandem) {
    for (const fehlversuch of [null, vermerk(), vermerk({anweisungStand: 1})]) {
      for (const wiederholen of [false, true]) {
        const {fall, geschuetzt} = fallFuer(REZEPT, {...dokument, fehlversuch}, HASH, wiederholen);
        assert.equal(geschuetzt, true);
        assert.ok([FALL.ERGAENZEN, FALL.BENENNEN, null].includes(fall), fall);
      }
    }
  }
});

test('schaetzeAufwand: rechnet jeden Fall mit seinem Preis, ohne Fälle nichts', () => {
  const preis = {eingabe: 1, ausgabe: 5};
  assert.deepEqual(schaetzeAufwand({}, preis), {dollar: 0, minuten: 0});
  assert.deepEqual(schaetzeAufwand(Object.fromEntries(Object.values(FALL).map((fall) => [fall, 0])), preis), {dollar: 0, minuten: 0});
  const einzeln = Object.values(FALL).map((fall) => schaetzeAufwand({[fall]: 100}, preis));
  for (const {dollar, minuten} of einzeln) assert.ok(dollar > 0 && minuten > 0);
  const alle = schaetzeAufwand(Object.fromEntries(Object.values(FALL).map((fall) => [fall, 100])), preis);
  assert.ok(Math.abs(alle.dollar - einzeln.reduce((summe, {dollar}) => summe + dollar, 0)) < 1e-9);
  assert.ok(Math.abs(schaetzeAufwand({[FALL.ERGAENZEN]: 100}, {eingabe: 2, ausgabe: 10}).dollar - 2 * einzeln[2].dollar) < 1e-9);
});

// Verbessert jemand die Anweisung und lässt den Stand, wie er ist, erreicht das nur neue Rezepte, und niemand merkt es. Deshalb dieser
// Vergleich: Er sagt nicht, ob der Stand steigen muss, nur, dass jemand das entscheiden muss.
test('Anweisung geändert? Dann entscheiden, ob der Stand steigt', () => {
  const mitVerlinktem = {...REZEPT, ingredients: [...REZEPT.ingredients, '100 ml #recipe:fond01:Gemüsefond']};
  const anweisung = JSON.stringify([
    ...[
      baueAblaufprofilPrompt(REZEPT), baueAblaufprofilPrompt(mitVerlinktem), baueErgaenzenPrompt(REZEPT, MIT_NAMEN, {vermisst: [], laufzeiten: []}),
    ].map((prompt) => prompt.split('\n\nREZEPT:\n')[0]),
    ABLAUFPROFIL_RESPONSE_SCHEMA, ERGAENZEN_RESPONSE_SCHEMA,
  ]);
  const fingerabdruck = crypto.createHash('sha256').update(anweisung).digest('hex').slice(0, 12);
  assert.deepEqual({stand: ANWEISUNG_STAND, fingerabdruck}, {stand: 2, fingerabdruck: '606205a3e37f'},
      'Prompt oder Antwortschema haben sich geändert. Verbessert das die Abläufe spürbar? Dann den Eigentümer fragen, ihm die Kosten nennen und ' +
      'ANWEISUNG_STAND (shared/ablaufprofil.js) anheben. Sonst hier nur den Fingerabdruck nachtragen.');
});
