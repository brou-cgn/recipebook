// Wortlisten für Handarbeit (docs/vorhaben/abendplaner.md, Pakete A und I). Die Beispiele sind Sätze, an denen sich die Listen am 25.12.2026 im
// Bestand bewährt haben oder zuerst gescheitert sind. Was die Prüfung daraus macht, steht in ablaufprofil.test.js.

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  NIE_HANDGRIFF, arbeitsWoerter, istAndereArbeit, istZuSchneiden, kannSchneidenSein, nenntDasselbe, nurAlsEigenschaft, schneidetAuch,
} = require('./shared/handarbeit');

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
  for (const zutat of [
    '1 Zwiebel, gewürfelt', '2 Knoblauchzehen, fein gehackt', '1 Möhre, in dünne Scheiben geschnitten', '1 Bund Petersilie, abgezupft',
    '1 Kugel Mozzarella, zerrupft', '1 Kugel Mozzarella, in Stücke gerissen', '1 Bund Dill, feingehackt', '4 Knoblauchzehen (zerdrückt)',
  ]) assert.equal(istZuSchneiden(zutat), true, zutat);
  for (const zutat of [
    '1 Zwiebel', '1 Dose gehackte Tomaten', '50 g gehackte Haselnüsse', '30 g gehobelte Mandeln', '100 g geriebener Käse', '50 g Parmesan, gerieben',
    '100 g Speck in dünnen Scheiben', '2 EL Zitronensaft, frisch gepresst', '100 g geriebener Parmigiano', '1 Prise geriebene Tonkabohne',
    '1 Burrata, in Stücke gerissen', // reißt man erst auf dem Teller auf
  ]) assert.equal(istZuSchneiden(zutat), false, zutat);
});

test('nurAlsEigenschaft: Vorbereitung, die in keinem Schritt als Arbeit steht, jedes Lebensmittel einmal', () => {
  for (const [schritte, erwartet] of [
    [['Den zerrupften Fior di Latte verteilen.', 'Zum Schluss mehr zerrupften Fior di Latte.'], ['zerrupften Fior di Latte']],
    [['Mit gehackter frischer Petersilie und geriebenem Ingwer bestreuen.'], ['gehackter frischer Petersilie', 'geriebenem Ingwer']],
    // Als Arbeit genannt, davor oder danach, auch in Einzahl oder als Teil eines Worts
    [['Die Knoblauchzehen hacken.', 'Den gehackten Knoblauch anbraten.'], []],
    [['Die geschnittenen Zwiebeln dünsten.', 'Schneide dafür eine Zwiebel.'], []],
    // So gekauft, schon verarbeitet oder ohne Lebensmittel
    [['Geriebenen Parmesan, gehobelte Mandeln und frisch gepressten Orangensaft zugeben.'], []],
    [['Die geriebene Masse ausdrücken und die geschnittenen Zutaten zugeben.', 'Die halbierten Kugeln glatt streichen.'], []],
    [['Den Teig kneten.'], []],
    [[], []],
  ]) assert.deepEqual(nurAlsEigenschaft(schritte), erwartet, schritte.join(' '));
});

test('Dieselbe Zutat? Mehrzahl, Umlaut und zusammengesetzte Wörter zählen, Maße nicht', () => {
  for (const [a, b] of [
    ['Zwiebeln würfeln', '1 rote Zwiebel, gewürfelt'], ['Knoblauch reiben', '2 Knoblauchzehen, gerieben'], ['Brezeln hacken', '100 g Salzbrezeln, grob gehackt'],
    ['Äpfel schälen', '1 Apfel, gerieben'], ['Fior di Latte zerrupfen', 'zerrupften Fior di Latte'],
  ]) assert.equal(nenntDasselbe(a, b), true, `${a} / ${b}`);
  assert.equal(nenntDasselbe('Chili in Ringe schneiden', '2 Zwiebeln in Ringen'), false);
  assert.equal(nenntDasselbe('Bund Kräuter', '1 Bund Petersilie'), false);
  assert.equal(schneidetAuch('Kräuter hacken', '1 Bund Petersilie, gehackt'), true);
  assert.equal(schneidetAuch('Kräuter hacken', '1 Kugel Mozzarella, zerrupft'), false);
  assert.equal(schneidetAuch('Käse reiben', 'zerrupften Fior di Latte'), true);
  assert.equal(schneidetAuch('Tomaten schneiden', '1 Bund Petersilie, gehackt'), false);
});

test('Kurztexte: Wo kann geschnitten werden, und wo nennt der Name nur andere Arbeit?', () => {
  for (const [kurz, schneiden, andere] of [
    ['Zwiebeln würfeln', true, false],
    ['Gemüse vorbereiten', true, false], // „Vorbereiten“ zählt mit
    ['Kartoffeln waschen und einschneiden', true, false],
    ['Orange abreiben und auspressen', true, false],
    ['Gemüse schneiden und anrichten', true, false], // Schneiden kommt vor, also kein Einspruch
    ['Mozzarella zerrupfen und mischen', true, false],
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
    'Rouladen wickeln.', 'Käse reiben und verteilen.', 'Mozzarella zerrupfen.', 'Feta zerpflücken.',
  ]) assert.equal(erklaerbar(text), false, text);
  for (const text of ['Butterflocken darauf verteilen.', 'Mit Ei bestreichen.', 'Mit Kräutern garnieren.']) assert.equal(erklaerbar(text), true, text);
});

test('Feindlich lange Texte bremsen die Wortlisten nicht aus', () => {
  const start = Date.now();
  const viele = Array.from({length: 8000}, (_, index) => `X${index.toString(36).replace(/\d/g, (ziffer) => 'äöüßéèáà-_'[ziffer])}`);
  for (const text of [
    'in '.repeat(20000), 'mit backpapier '.repeat(4000), 'zum formen '.repeat(5000), 'a'.repeat(60000), 'geschnittene'.repeat(5000),
    'gehackte '.repeat(8000), 'gehackte und '.repeat(6000), `Schneide ${viele.join(' und ')}. ${viele.map((wort) => `gehackte ${wort}`).join(' ')}`,
  ]) {
    arbeitsWoerter(text);
    istZuSchneiden(text);
    istAndereArbeit(text);
    kannSchneidenSein(text);
    nurAlsEigenschaft([text]);
    schneidetAuch(text, text);
  }
  assert.ok(Date.now() - start < 2000, `${Date.now() - start} ms`);
});
