// Wortlisten für Handarbeit (docs/vorhaben/abendplaner.md, Paket A). Die Beispiele sind Sätze, an denen sich die Listen am 25.12.2026 im
// Bestand bewährt haben oder zuerst gescheitert sind. Was die Prüfung daraus macht, steht in ablaufprofil.test.js.

const test = require('node:test');
const assert = require('node:assert/strict');
const {NIE_HANDGRIFF, arbeitsWoerter, istAndereArbeit, istZuSchneiden, kannSchneidenSein} = require('./shared/handarbeit');

test('arbeitsWoerter: nennt Arbeit mit den Händen, jedes Wort einmal, auch gebeugt und mit Umlaut', () => {
  for (const [text, erwartet] of [
    ['Den Parmesan fein reiben und in Kreisen auf dem Blech verteilen, dann 7 Minuten backen.', ['reiben', 'verteilen']],
    ['Kartoffeln mit der Butter bestreichen und weitere 25 Minuten backen. Dabei noch einmal bestreichen.', ['bestreichen']],
    ['Würfle die Zwiebel und schäle den Ingwer.', ['Würfle', 'schäle']],
    ['Den Teig kneten, dann zu Kugeln formen und ausrollen.', ['kneten', 'formen', 'ausrollen']],
    ['Die Masse in die gefettete Form füllen.', ['füllen']],
    ['Ofen auf 200 °C vorheizen und den Braten 60 Minuten garen.', []],
    ['Zugedeckt köcheln lassen, bis die Sauce andickt.', []],
    ['', []],
    [undefined, []],
  ]) assert.deepEqual(arbeitsWoerter(text), erwartet, text);
});

test('arbeitsWoerter: Zweck, Handgriff und schon Getanes zählen nicht', () => {
  for (const text of [
    'Etwas Butter zum Bestreichen beiseitestellen.',
    'Das Fleisch in Frischhaltefolie wickeln und kühlen.',
    'Ein Blech mit Backpapier auslegen.',
    'Einen Topf mit Wasser: Fülle den Topf und bringe ihn zum Kochen.',
    'Vor dem Anschneiden 10 Minuten ruhen lassen.',
    'Die geschnittenen Zwiebeln 5 Minuten dünsten.',
    'Zum Schluss die Sahne unterrühren.',
    'Rühren, bis sich ein Tropfen zwischen den Fingern reiben lässt.',
  ]) assert.deepEqual(arbeitsWoerter(text), [], text);
});

test('istZuSchneiden: Zutaten, die jemand schneiden muss, aber nicht, was man so kauft', () => {
  for (const zutat of ['1 Zwiebel, gewürfelt', '2 Knoblauchzehen, fein gehackt', '1 Möhre, in dünne Scheiben geschnitten', '1 Bund Petersilie, abgezupft']) {
    assert.equal(istZuSchneiden(zutat), true, zutat);
  }
  for (const zutat of [
    '1 Zwiebel', '1 Dose gehackte Tomaten', '50 g gehackte Haselnüsse', '30 g gehobelte Mandeln', '100 g geriebener Käse', '50 g Parmesan, gerieben',
    '100 g Speck in dünnen Scheiben', '2 EL Zitronensaft, frisch gepresst',
  ]) assert.equal(istZuSchneiden(zutat), false, zutat);
});

test('Kurztexte: Wo kann geschnitten werden, und wo nennt der Name nur andere Arbeit?', () => {
  for (const [kurz, schneiden, andere] of [
    ['Zwiebeln würfeln', true, false],
    ['Gemüse vorbereiten', true, false], // „Vorbereiten“ zählt mit
    ['Kartoffeln waschen und einschneiden', true, false],
    ['Orange abreiben und auspressen', true, false],
    ['Gemüse schneiden und anrichten', true, false], // Schneiden kommt vor, also kein Einspruch
    ['Anrichten und servieren', false, true],
    ['Teig kneten', false, true],
    ['Suppe kochen', false, true],
    ['Kürbis', false, false],
  ]) assert.deepEqual([kannSchneidenSein(kurz), istAndereArbeit(kurz)], [schneiden, andere], kurz);
});

test('NIE_HANDGRIFF: Schneiden, Reiben, Kneten, Formen und Füllen kann die KI nicht wegerklären, Verteilen schon', () => {
  const erklaerbar = (text) => {
    const woerter = arbeitsWoerter(text);
    assert.notDeepEqual(woerter, [], text);
    return !NIE_HANDGRIFF.test(woerter.join(' '));
  };
  for (const text of [
    'Zwiebeln schneiden.', 'Kräuter hacken.', 'Möhren würfeln.', 'Käse reiben.', 'Schokolade raspeln.', 'Gurke hobeln.', 'Kartoffeln schälen.', 'Teig kneten.',
    'Knödel formen.', 'Teig ausrollen.', 'Thymian zupfen.', 'Zitrone auspressen.', 'Eier schlagen.', 'Äpfel vierteln.', 'In Gläser füllen.',
    'Rouladen wickeln.', 'Käse reiben und verteilen.',
  ]) assert.equal(erklaerbar(text), false, text);
  for (const text of ['Butterflocken darauf verteilen.', 'Mit Ei bestreichen.', 'Mit Kräutern garnieren.']) assert.equal(erklaerbar(text), true, text);
});

test('Feindlich lange Texte bremsen die Wortlisten nicht aus', () => {
  const start = Date.now();
  for (const text of ['in '.repeat(20000), 'mit backpapier '.repeat(4000), 'zum formen '.repeat(5000), 'a'.repeat(60000), 'geschnittene'.repeat(5000)]) {
    arbeitsWoerter(text);
    istZuSchneiden(text);
    istAndereArbeit(text);
    kannSchneidenSein(text);
  }
  assert.ok(Date.now() - start < 2000, `${Date.now() - start} ms`);
});
