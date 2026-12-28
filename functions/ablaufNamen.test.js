// Namen der Teilerzeugnisse für die Mise en Place (shared/ablaufNamen.js). Wann gefragt und was gespeichert wird, prüft
// index.ablaufprofil.test.js.

const test = require('node:test');
const assert = require('node:assert/strict');
const {NAMEN_RESPONSE_SCHEMA, baueNamenPrompt, brauchtNamen, pruefeNamen} = require('./shared/ablaufNamen');
const {pruefeErgaenzung} = require('./shared/ablaufErgaenzen');
const {pruefeAblaufprofil} = require('./shared/ablaufprofil');

const kurz = (de, en = `${de} (en)`, fr = `${de} (fr)`) => ({de, en, fr});
const REZEPT = {title: 'Rote-Bete-Suppe', portionen: 4, ingredients: ['50 g Parmesan', '2 l Brühe'], steps: ['Parmesan backen.', 'Sud einkochen.']};
const abschnitt = (id, de, schritt, nach = []) => ({
  id, kurz: kurz(de), schritte: [schritt], minuten: 10, haende: true, betreuung: 'dauernd', geraet: 'keins', grad: null, heizart: null, nach, rezepte: [],
  griffStart: null, griffEnde: null, empfindlich: [], quelle: 'geschaetzt', schneiden: false, stufe: 'bereit', heissWeiter: false, wartetHoechstens: 720, vorab: true,
});
const ABSCHNITTE = [abschnitt('a1', 'Parmesanchips entfetten', 1), abschnitt('a2', 'Sud einkochen lassen', 2, ['a1'])];
const namen = (...eintraege) => ({namen: eintraege.map(([id, ...texte]) => ({id, ...kurz(...texte)}))});
const GUT = namen(['a1', 'Parmesanchips'], ['a2', 'Suppensud']);

test('Der Prompt nennt Rezept und Abschnitte; jeder Name braucht alle drei Sprachen', () => {
  const prompt = baueNamenPrompt(REZEPT, ABSCHNITTE);
  assert.match(prompt, /"titel":"Rote-Bete-Suppe"/);
  assert.match(prompt, /"abschnitte":\[\{"id":"a1","text":"Parmesanchips entfetten","schritte":\[1\],"nach":\[\]\}/);
  assert.deepEqual(NAMEN_RESPONSE_SCHEMA.properties.namen.items.required, ['id', 'de', 'en', 'fr']);
});

test('Namen kommen an ihren Abschnitt, sonst ändert sich nichts', () => {
  const {abschnitte, maengel} = pruefeNamen(namen(['a2', ' suppensud ', 'Soup base', 'Fond de soupe'], ['a1', 'Parmesanchips'], ['a9', 'Zuviel']), ABSCHNITTE);
  assert.deepEqual(maengel, []);
  assert.deepEqual(abschnitte, [
    {...ABSCHNITTE[0], ergebnis: kurz('Parmesanchips')}, {...ABSCHNITTE[1], ergebnis: kurz('Suppensud', 'Soup base', 'Fond de soupe')},
  ]);
  assert.deepEqual([brauchtNamen(ABSCHNITTE), brauchtNamen([abschnitte[0], ABSCHNITTE[1]]), brauchtNamen(abschnitte)], [true, true, false]);
});

test('Fehlt ein Name oder ist er unbrauchbar, gilt keiner, und die Nachfrage nennt den Abschnitt', () => {
  const zweiter = (...texte) => namen(['a1', 'Parmesanchips'], ['a2', ...texte]);
  for (const antwort of [null, {}, {namen: 'x'}, {namen: [null]}]) assert.deepEqual(pruefeNamen(antwort, ABSCHNITTE).detail, ['a1', 'a2']);
  for (const antwort of [namen(['a1', 'Parmesanchips']), zweiter('Sud', ' '), zweiter('Sud', 5), zweiter('S'.repeat(61)), zweiter('Sud\nmit'), zweiter('Br%C3%BChe')]) {
    const {abschnitte, fehler, detail, maengel} = pruefeNamen(antwort, ABSCHNITTE);
    assert.deepEqual([abschnitte, fehler, detail], [undefined, 'ergebnis', ['a2']]);
    assert.match(maengel[0], /a2\.$/);
  }
});

test('„Vorbereitete Zutaten“ sagt nicht, was daliegt: gilt zur Not, aber die KI bekommt eine zweite Chance', () => {
  for (const de of ['Zutaten', 'Vorbereitete Zutaten', 'Gehackte Zutaten']) {
    const {abschnitte, maengel} = pruefeNamen(namen(['a1', de], ['a2', 'Suppensud']), ABSCHNITTE);
    assert.equal(abschnitte.length, 2);
    assert.match(maengel[0], new RegExp(`^a1: "${de}"`));
  }
  assert.deepEqual(pruefeNamen(namen(['a1', 'Zutatenbrühe'], ['a2', 'Suppensud']), ABSCHNITTE).maengel, []);
});

test('Gespeicherte Namen überstehen die Prüfung des Ablaufs; ein beschädigter fällt weg, der Ablauf gilt weiter', () => {
  const {abschnitte} = pruefeNamen(GUT, ABSCHNITTE);
  const geprueft = (liste) => pruefeAblaufprofil({abschnitte: liste}, REZEPT, {gespeichert: true}).abschnitte.map(({ergebnis}) => ergebnis?.de);
  assert.deepEqual(geprueft(abschnitte), ['Parmesanchips', 'Suppensud']);
  assert.deepEqual(geprueft([abschnitte[0], {...abschnitte[1], ergebnis: {de: 'Suppensud'}}]), ['Parmesanchips', undefined]);
  assert.deepEqual(geprueft(ABSCHNITTE), [undefined, undefined]);
});

test('Beim Ergänzen verliert ein Abschnitt, der geteilt wird, seinen Namen, die anderen behalten ihn', () => {
  const {abschnitte} = pruefeNamen(GUT, ABSCHNITTE);
  const dazu = {schneiden: false, ergebnis: '', art: 'roh_vorbereitet', heissServiert: false};
  const antwort = {
    vermisst: [], laufzeiten: [],
    arbeit: [{...dazu, bei: 'a2', wann: 'davor', enthalten: true, nurZutaten: true, kurz: kurz('Brühe abmessen'), schritte: [2], minuten: 4, geraet: 'keins', empfindlich: []}],
    abschnitte: ['a1', 'a2'].map((id) => ({...dazu, id, laeuft: 'haende', fleisch: false, neuerName: null})),
  };
  const ergaenzt = pruefeErgaenzung(antwort, REZEPT, abschnitte, {vermisst: [], laufzeiten: []}).abschnitte;
  assert.deepEqual(ergaenzt.map(({id, ergebnis}) => [id, ergebnis?.de]), [['a1', 'Parmesanchips'], ['n1', undefined], ['a2', undefined]]);
});
