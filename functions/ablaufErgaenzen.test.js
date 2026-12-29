// Vorhandene Abläufe ergänzen (docs/vorhaben/abendplaner.md, Paket A): Fragen an die KI, Prompt, Prüfung der Antwort und das Einsetzen.
// Die gemeinsamen Regeln stehen in ablaufprofil.test.js, der Weg über die Function samt zweitem Versuch in index.ablaufprofil.test.js.

const test = require('node:test');
const assert = require('node:assert/strict');
const {BETREUUNG, ERGEBNIS_ARTEN, KI_GRUPPEN, baueAblaufprofilPrompt, pruefeAblaufprofil} = require('./shared/ablaufprofil');
const {ERGAENZEN_RESPONSE_SCHEMA, baueErgaenzenPrompt, offeneFragen, pruefeErgaenzung} = require('./shared/ablaufErgaenzen');

const kurz = (de) => ({de, en: `${de} (en)`, fr: `${de} (fr)`});
const ALLEIN = {haende: false, betreuung: 'keine'};
const IM_OFEN = {...ALLEIN, geraet: 'ofen', grad: 200, heizart: 'umluft'};
const AM_HERD = {...ALLEIN, geraet: 'herd'};

/** Ein gespeicherter Abschnitt von vor Paket A: ohne Stufe und ohne `schneiden`. */
const abschnitt = (id, name, schritt, minuten, mehr) => ({
  id, kurz: kurz(name), schritte: [schritt], minuten, haende: true, betreuung: 'dauernd', geraet: 'keins', grad: null, heizart: null, nach: [],
  rezepte: [], griffStart: null, griffEnde: null, empfindlich: [], quelle: 'geschaetzt', wartetHoechstens: 30, vorab: false, ...mehr,
});

/** Antwort der KI. `anders`: je id, was von „unverändert, roh vorbereitet“ abweicht. */
const antwort = (abschnitte, {anders = {}, arbeit = [], vermisst = [], laufzeiten = []} = {}) => ({
  vermisst,
  laufzeiten,
  arbeit: arbeit.map(({name, ...mehr}) => ({
    wann: 'davor', enthalten: false, nurZutaten: true, kurz: kurz(name), minuten: 5, geraet: 'keins', schneiden: true, ergebnis: '',
    art: 'roh_vorbereitet', heissServiert: false, empfindlich: [], ...mehr,
  })),
  abschnitte: abschnitte.map(({id, haende, betreuung}) => ({
    id, laeuft: haende ? 'haende' : betreuung, schneiden: false, ergebnis: '', art: 'roh_vorbereitet', heissServiert: false, fleisch: false,
    neuerName: null, ...anders[id],
  })),
});
const ergaenze = (rezept, abschnitte, angaben) =>
  pruefeErgaenzung(antwort(abschnitte, angaben), rezept, abschnitte, offeneFragen(rezept, abschnitte));
const jeId = ({abschnitte, fehler, detail}) => {
  assert.equal(fehler, undefined, `${fehler} ${detail}`);
  return Object.fromEntries(abschnitte.map((a) => [a.id, a]));
};

// Schritt 3 mischt Arbeit und Backen: der Fall vom 24.12.2026.
const SUPPE = {
  title: 'Rote Bete-Schaumsuppe',
  portionen: 6,
  ingredients: ['500 g Rote Bete', '1 Zwiebel', '100 g Parmesan'],
  steps: [
    'Rote Bete und Zwiebel schälen und würfeln.',
    'In der Brühe 25 Minuten kochen.',
    'Den Parmesan fein reiben, in Kreisen auf dem Blech verteilen und 7 Minuten backen.',
    'Die Suppe pürieren und mit den Chips servieren.',
  ],
};
const SUPPE_ABLAUF = [
  abschnitt('a1', 'Gemüse schälen und würfeln', 1, 15),
  abschnitt('a2', 'Suppe kochen', 2, 25, {...AM_HERD, nach: ['a1'], quelle: 'rezept'}),
  abschnitt('a3', 'Parmesanchips backen', 3, 7, {...IM_OFEN, quelle: 'rezept', griffEnde: 'herausnehmen'}),
  abschnitt('a4', 'Suppe pürieren und anrichten', 4, 5, {nach: ['a2', 'a3']}),
];
const SUPPE_ARTEN = {
  a1: {schneiden: true}, a2: {art: 'suppe_sud_oder_schmorgericht', heissServiert: true}, a3: {art: 'trocken'},
  a4: {art: 'heiss_angerichtet', heissServiert: true},
};
const PARMESAN = {bei: 'a3', name: 'Parmesan reiben und auslegen', schritte: [3]};

test('„Parmesan reiben“ steht als eigene Handarbeit vor dem Backen; vorhandene Minuten, Namen und Reihenfolge bleiben', () => {
  assert.deepEqual(offeneFragen(SUPPE, SUPPE_ABLAUF), {vermisst: [{schritt: 3, woerter: ['reiben', 'verteilen']}], laufzeiten: []});
  const vermisst = [{schritt: 3, antwort: 'neue_arbeit', abschnitt: null}];
  const ergebnis = ergaenze(SUPPE, SUPPE_ABLAUF, {anders: SUPPE_ARTEN, arbeit: [PARMESAN], vermisst});
  assert.deepEqual([ergebnis.arbeitFehlt, ergebnis.handgriffe, ergebnis.maengel], [[], [], []]);
  assert.deepEqual(ergebnis.abschnitte.map(({id, minuten, haende, betreuung, stufe, schneiden, nach}) =>
    [id, minuten, haende, betreuung, stufe, schneiden, nach]), [
    ['a1', 15, true, 'dauernd', 'kuehl', true, []],
    ['a2', 25, false, 'keine', 'vortag', false, ['a1']],
    ['n1', 5, true, 'dauernd', 'kuehl', true, []],
    ['a3', 7, false, 'keine', 'haltbar', false, ['n1']],
    ['a4', 5, true, 'dauernd', 'sofort', false, ['a2', 'a3']],
  ]);
  const {n1, ...vorhandene} = jeId(ergebnis);
  assert.deepEqual([n1.kurz, n1.schritte, n1.quelle, n1.neu, 'geteiltAus' in n1], [kurz('Parmesan reiben und auslegen'), [3], 'geschaetzt', true, false]);
  assert.deepEqual([n1.wartetHoechstens, n1.vorab], [60, false]); // für ältere App-Versionen, aus der Stufe
  // Vorhandene Abschnitte bekommen nur Stufe und Schneiden dazu; bei a3 ändert sich, worauf er wartet.
  const ohneNeues = ({stufe: _stufe, heissWeiter: _heiss, schneiden: _schneiden, ...rest}) => rest;
  assert.deepEqual(Object.values(vorhandene).map(ohneNeues), SUPPE_ABLAUF.map(ohneNeues).map((a) => (a.id === 'a3' ? {...a, nach: ['n1']} : a)));
  assert.equal(Object.values(vorhandene).some((a) => 'neu' in a), false);
  // Was herauskommt, übersteht das Bestätigen unverändert.
  assert.deepEqual(pruefeAblaufprofil({abschnitte: ergebnis.abschnitte}, SUPPE, {gespeichert: true}), {abschnitte: ergebnis.abschnitte});
});

test('Fehlt die Arbeit weiter, bleibt sie gemeldet; „Handgriff“ gilt nur für Kleines, nie fürs Reiben', () => {
  const ohne = ergaenze(SUPPE, SUPPE_ABLAUF, {anders: SUPPE_ARTEN});
  assert.deepEqual(ohne.arbeitFehlt, [{schritt: 3, woerter: ['reiben', 'verteilen']}]);
  assert.equal(ohne.abschnitte.length, 4); // die übrigen Angaben gelten trotzdem
  assert.equal(ohne.maengel.length, 1);
  assert.match(ohne.maengel[0], /^Schritt 3 \("reiben, verteilen"\): Dazu gehört noch immer kein Abschnitt mit Händen\. Ein Handgriff ist das nicht\./);
  const handgriff = {vermisst: [{schritt: 3, antwort: 'handgriff', abschnitt: null}]};
  assert.deepEqual(ergaenze(SUPPE, SUPPE_ABLAUF, handgriff).arbeitFehlt, ohne.arbeitFehlt);

  const nurVerteilen = {...SUPPE, steps: SUPPE.steps.with(2, 'Die Parmesanflocken auf dem Blech verteilen und 7 Minuten backen.')};
  const erklaert = ergaenze(nurVerteilen, SUPPE_ABLAUF, handgriff);
  assert.deepEqual([erklaert.arbeitFehlt, erklaert.handgriffe, erklaert.maengel], [[], [{schritt: 3, woerter: ['verteilen']}], []]);
});

test('„schon enthalten“: Der genannte Abschnitt mit Händen bekommt den Schritt dazu, aber nur einen, nach dem gefragt war', () => {
  const steht = (schritt, id) => ({vermisst: [{schritt, antwort: 'schon_enthalten', abschnitt: id}]});
  const ergebnis = ergaenze(SUPPE, SUPPE_ABLAUF, steht(3, 'a1'));
  assert.deepEqual([jeId(ergebnis).a1.schritte, ergebnis.arbeitFehlt], [[1, 3], []]);
  assert.deepEqual(ergaenze(SUPPE, SUPPE_ABLAUF, steht(3, 'a2')).arbeitFehlt.length, 1); // a2 hat keine Hände
  assert.deepEqual(jeId(ergaenze(SUPPE, SUPPE_ABLAUF, steht(4, 'a1'))).a1.schritte, [1]);
});

// „Orangensirup einkochen“ galt ganz als Handarbeit, obwohl er fünf Minuten allein kocht.
const SIRUP = {
  title: 'Orangen-Vanillen-Crème',
  portionen: 4,
  ingredients: ['2 Orangen', '80 g Zucker'],
  steps: ['Orangenschale abreiben, Saft auspressen und beides mit dem Zucker etwa 5 Min. sirupartig einkochen.', 'Den Sirup auf die Creme geben.'],
};
const SIRUP_ABLAUF = [abschnitt('a1', 'Orangensirup einkochen', 1, 10, {geraet: 'herd'}), abschnitt('a2', 'Creme anrichten', 2, 3, {nach: ['a1']})];
const ORANGE = {bei: 'a1', name: 'Orange abreiben und auspressen', schritte: [1], minuten: 4, enthalten: true};
const SIRUP_ALLEIN = {a1: {laeuft: 'ab_und_zu', art: 'karamell_oder_sirup'}, a2: {art: 'creme_oder_schichtdessert'}};

test('Teilen: Aus 10 Minuten werden 4 mit und 6 ohne Hände, nie weniger, als das Rezept dafür nennt', () => {
  const teile = (arbeit) => {
    const {a1, n1} = jeId(ergaenze(SIRUP, SIRUP_ABLAUF, {anders: SIRUP_ALLEIN, arbeit: [{...ORANGE, ...arbeit}]}));
    return [n1.minuten, n1.geteiltAus, a1.minuten, a1.haende, a1.betreuung, a1.stufe];
  };
  assert.deepEqual(teile({}), [4, 'a1', 6, false, 'ab_und_zu', 'haltbar']);
  assert.deepEqual(teile({minuten: 5}), [5, 'a1', 5, false, 'ab_und_zu', 'haltbar']); // das Rezept nennt 5
  // Mehr passt nicht hinein, oder sie war laut KI nicht mitgezählt: Dann kommt die Arbeit dazu, der Abschnitt behält seine Minuten.
  assert.deepEqual(teile({minuten: 6}), [6, undefined, 10, false, 'ab_und_zu', 'haltbar']);
  assert.deepEqual(teile({enthalten: false}), [4, undefined, 10, false, 'ab_und_zu', 'haltbar']);
  // Nennt das Rezept keine Zeit, bleiben mindestens 2 Minuten übrig, die Summe bleibt.
  const rest = (gesamt, minuten) => {
    const rezept = {...SIRUP, steps: ['Zwiebel schneiden und anbraten.', 'Anrichten.']};
    const ablauf = [abschnitt('a1', 'Zwiebel schneiden und anbraten', 1, gesamt), abschnitt('a2', 'Anrichten', 2, 3, {nach: ['a1']})];
    const {n1, a1} = jeId(ergaenze(rezept, ablauf, {arbeit: [{bei: 'a1', name: 'Zwiebel schneiden', schritte: [1], enthalten: true, minuten}]}));
    return [n1.minuten, a1.minuten, n1.geteiltAus];
  };
  assert.deepEqual([rest(5, 3), rest(5, 4), rest(3, 2)], [[3, 2, 'a1'], [3, 2, 'a1'], [1, 2, 'a1']]);
  assert.deepEqual([rest(5, 5), rest(2, 1)], [[5, 5, undefined], [1, 2, undefined]]); // zum Teilen ist nichts übrig
  // Back- und Kochzeiten werden nie kürzer, auch wenn die KI „enthalten“ sagt und das Rezept keine Zeit nennt.
  const ohneZeit = {...SUPPE, steps: SUPPE.steps.with(2, 'Den Parmesan reiben, auf dem Blech verteilen und goldbraun backen.')};
  for (const rezept of [SUPPE, ohneZeit]) {
    const {n1, a3} = jeId(ergaenze(rezept, SUPPE_ABLAUF, {arbeit: [{...PARMESAN, enthalten: true, minuten: 3}]}));
    assert.deepEqual([n1.minuten, a3.minuten, 'geteiltAus' in n1], [3, 7, false]);
  }
});

test('Teilen: Der Abschnitt behält seine Hände, wenn die KI ihn laufen lässt, ohne die Arbeit zu nennen', () => {
  const ohne = ergaenze(SIRUP, SIRUP_ABLAUF, {anders: SIRUP_ALLEIN});
  assert.deepEqual([jeId(ohne).a1.haende, jeId(ohne).a1.betreuung, jeId(ohne).a1.minuten], [true, 'dauernd', 10]);
  assert.match(ohne.maengel.join('\n'), /"Orangensirup einkochen" \(a1, 10 Minuten\) hat "haende": true, du sagst ab_und_zu\. Löse seine Handarbeit/);
  // Nennen weder Name noch Schritt Arbeit, wird er ohne Weiteres frei.
  const ruhen = {...SIRUP, steps: ['Den Teig 5 Minuten ruhen lassen.', 'Servieren.']};
  const ablauf = [abschnitt('a1', 'Teig ruhen lassen', 1, 5), abschnitt('a2', 'Servieren', 2, 3, {nach: ['a1']})];
  const frei = ergaenze(ruhen, ablauf, {anders: {a1: {laeuft: 'keine'}}, laufzeiten: [{abschnitt: 'a1', antwort: 'laeuft'}]});
  assert.deepEqual([jeId(frei).a1.haende, jeId(frei).a1.betreuung, frei.maengel], [false, 'keine', []]);
});

test('Neuer Name nur für einen Abschnitt, aus dem Arbeit herausgelöst wurde', () => {
  const zwiebeln = {
    title: 'Zwiebeln', portionen: 4, ingredients: ['3 Zwiebeln'], steps: ['Zwiebeln schneiden und unter Rühren anbraten.', 'Anrichten.'],
  };
  const ablauf = [
    abschnitt('a1', 'Zwiebeln schneiden und anbraten', 1, 8, {geraet: 'herd'}), abschnitt('a2', 'Anrichten', 2, 2, {nach: ['a1']})];
  const anders = {a1: {neuerName: kurz('Zwiebeln anbraten')}, a2: {neuerName: kurz('Teller füllen')}};
  const arbeit = [{bei: 'a1', name: 'Zwiebeln schneiden', schritte: [1], enthalten: true}];
  const mit = jeId(ergaenze(zwiebeln, ablauf, {anders, arbeit}));
  // Schneiden und Arbeit am Herd getrennt; gebraten wird weiter mit Händen.
  assert.deepEqual(['n1', 'a1', 'a2'].map((id) => [mit[id].kurz.de, mit[id].minuten, mit[id].haende, mit[id].schneiden]), [
    ['Zwiebeln schneiden', 5, true, true], ['Zwiebeln anbraten', 3, true, false], ['Anrichten', 2, true, false],
  ]);
  assert.equal(jeId(ergaenze(zwiebeln, ablauf, {anders})).a1.kurz.de, 'Zwiebeln schneiden und anbraten');
  // Fehlt ihm eine Sprache, bleibt der alte.
  for (const neuerName of [{en: 'Fry onions'}, kurz(''), 'Zwiebeln anbraten']) {
    assert.equal(jeId(ergaenze(zwiebeln, ablauf, {anders: {a1: {neuerName}}, arbeit})).a1.kurz.de, 'Zwiebeln schneiden und anbraten');
  }
});

// Fragen zu längeren Zeiten in Abschnitten mit Händen
test('offeneFragen: nennt den Satz mit der Zeit; bei Köcheln und kleiner Hitze entscheidet der Code', () => {
  const frage = (satz, mehr, minuten = 7) => offeneFragen({title: 'X', ingredients: [], steps: [`Butter schmelzen. ${satz} Ca. 2 Zweige dazu.`]},
      [abschnitt('a1', 'Arbeit', 1, minuten, {geraet: 'herd', ...mehr})]).laufzeiten;
  const WUERZBUTTER = 'Knoblauch und Thymian zugeben und bei kleiner Hitze etwa 5 Minuten sanft erwärmen.';
  assert.deepEqual(frage(WUERZBUTTER), [{abschnitt: 'a1', schritt: 1, minuten: 5, satz: WUERZBUTTER, antwort: 'laeuft'}]);
  for (const [satz, antwortDazu] of [
    ['Die Sauce 10 Minuten köcheln lassen.', 'laeuft'],
    ['Auf ein Drittel einkochen, das dauert 15 Minuten.', 'laeuft'],
    ['Unter Rühren 10 Minuten köcheln.', undefined], // hier arbeitet jemand, das soll die KI sagen
    ['Den Teig 10 Minuten kneten.', undefined],
    ['Bei mittlerer Hitze 10 Minuten braten.', undefined],
  ]) assert.deepEqual(frage(satz).map((eintrag) => eintrag.antwort), [antwortDazu], satz);
  assert.deepEqual(frage('Die Sauce 4 Minuten köcheln.'), []); // unter 5 Minuten fragt niemand
  assert.deepEqual(frage(WUERZBUTTER, AM_HERD), []); // läuft schon allein
  assert.equal(frage(`${'Butter und '.repeat(60)}Öl 5 Minuten köcheln.`)[0].satz.length, 300);
});

test('offeneFragen: je Schritt der längste Abschnitt mit Händen, je Abschnitt die längste Zeit', () => {
  const rezept = {title: 'X', ingredients: [], steps: ['Alles 10 Minuten kneten.', '20 Minuten rühren.', '30 Minuten backen.']};
  const ablauf = [
    abschnitt('a1', 'Abwiegen', 1, 3), abschnitt('a2', 'Kneten und rühren', 1, 30, {schritte: [1, 2]}), abschnitt('a3', 'Formen', 3, 4),
    abschnitt('a4', 'Backen', 3, 30, IM_OFEN)];
  assert.deepEqual(offeneFragen(rezept, ablauf).laufzeiten.map(({abschnitt: id, schritt, minuten}) => [id, schritt, minuten]), [['a2', 2, 20]]);
});

test('Antwortet die KI nicht auf eine Laufzeit oder widerspricht sie sich, sagt der zweite Versuch es ihr', () => {
  const rezept = {title: 'X', portionen: 4, ingredients: ['Mehl'], steps: ['Teig rühren und 30 Minuten gehen lassen.', 'Servieren.']};
  const ablauf = [abschnitt('a1', 'Teig rühren', 1, 40), abschnitt('a2', 'Servieren', 2, 2, {nach: ['a1']})];
  const maengel = (laufzeiten, anders) => ergaenze(rezept, ablauf, {laufzeiten, anders}).maengel;
  assert.deepEqual(maengel([]), ['Unter "laufzeiten" fehlt die Antwort zu a1 (Schritt 1, 30 Minuten).']);
  assert.deepEqual(maengel([{abschnitt: 'a1', antwort: 'arbeit'}]), []);
  assert.match(maengel([{abschnitt: 'a1', antwort: 'laeuft'}])[0], /^a1: Die 30 Minuten in Schritt 1 laufen allein, unter "abschnitte" steht aber haende\./);
  // Wo der Code es schon weiß, zählt die Antwort der KI nicht.
  const koecheln = {...rezept, steps: ['Zwiebeln schneiden und 30 Minuten köcheln.', 'Servieren.']};
  const widerspruch = ergaenze(koecheln, ablauf, {laufzeiten: [{abschnitt: 'a1', antwort: 'arbeit'}]});
  assert.match(widerspruch.maengel[0], /^a1: Die 30 Minuten in Schritt 1 laufen allein/);
});

test('Schneiden wartet auf nichts, außer auf einen Vorgänger mit derselben Zutat; andere Arbeit auf alle', () => {
  const rezept = {
    title: 'Risotto', portionen: 4, ingredients: ['30 g getrocknete Steinpilze', '1 Zwiebel', '300 g Reis'],
    steps: ['Steinpilze 30 Minuten einweichen.', 'Zwiebel andünsten.', 'Alles 20 Minuten kochen, die gehackten Pilze dazu.'],
  };
  const ablauf = [
    abschnitt('a1', 'Steinpilze einweichen', 1, 30, ALLEIN),
    abschnitt('a2', 'Zwiebel andünsten', 2, 5, {geraet: 'herd'}),
    abschnitt('a3', 'Risotto kochen', 3, 20, {...AM_HERD, nach: ['a1', 'a2']}),
  ];
  const nach = (arbeit) => {
    const {n1, a3} = jeId(ergaenze(rezept, ablauf, {arbeit: [{bei: 'a3', schritte: [3], ...arbeit}]}));
    return [n1.nach, a3.nach];
  };
  assert.deepEqual(nach({name: 'Steinpilze hacken'}), [['a1'], ['a2', 'n1']]);
  assert.deepEqual(nach({name: 'Petersilie hacken'}), [[], ['a1', 'a2', 'n1']]);
  // Braucht sie laut KI mehr als Zutaten, oder ist es kein Schneiden, wartet sie wie der Abschnitt selbst.
  assert.deepEqual(nach({name: 'Petersilie hacken', nurZutaten: false}), [['a1', 'a2'], ['n1']]);
  assert.deepEqual(nach({name: 'Zutaten in den Topf geben', schneiden: false, art: 'vorgegart'}), [['a1', 'a2'], ['n1']]);
});

test('Arbeit danach: mehrere in der genannten Reihenfolge, und was folgte, wartet auf die letzte', () => {
  const rezept = {
    title: 'Kuchen', portionen: 8, ingredients: ['200 g Mehl', '200 g Marmelade'],
    steps: ['Teig rühren.', '40 Minuten backen, stürzen, halbieren und mit Marmelade bestreichen.', 'Servieren.'],
  };
  const ablauf = [
    abschnitt('a1', 'Teig rühren', 1, 10), abschnitt('a2', 'Kuchen backen', 2, 40, {...IM_OFEN, nach: ['a1'], quelle: 'rezept'}),
    abschnitt('a3', 'Servieren', 3, 2, {nach: ['a2']})];
  const danach = {bei: 'a2', wann: 'danach', schritte: [2], schneiden: false, nurZutaten: false, art: 'trocken'};
  const {abschnitte} = ergaenze(rezept, ablauf, {arbeit: [{...danach, name: 'Kuchen halbieren'}, {...danach, name: 'Kuchen bestreichen'}]});
  assert.deepEqual(abschnitte.map(({id, kurz: {de}, nach}) => [id, de, nach]), [
    ['a1', 'Teig rühren', []], ['a2', 'Kuchen backen', ['a1']], ['n1', 'Kuchen halbieren', ['a2']], ['n2', 'Kuchen bestreichen', ['n1']],
    ['a3', 'Servieren', ['n2']],
  ]);
  // Ein zweiter Lauf zählt weiter und lässt die Kennzeichnung stehen, bis jemand bestätigt.
  const zweiter = ergaenze(rezept, abschnitte, {arbeit: [{bei: 'a2', name: 'Form einfetten', schritte: [2], schneiden: false, nurZutaten: false}]});
  assert.deepEqual(zweiter.abschnitte.filter(({neu}) => neu).map(({id}) => id), ['n3', 'n1', 'n2']);
});

test('Ein verlinktes Rezept wandert zu der Arbeit, die es zuerst braucht, und nie in den Prompt', () => {
  const rezept = {
    title: 'Tarte', portionen: 8, ingredients: ['1 Portion #recipe:teig01:Mürbeteig', '500 g Äpfel'],
    steps: ['Äpfel schälen.', 'Den Teig in die Form drücken, belegen und 40 Minuten backen.'],
  };
  const ablauf = [
    abschnitt('a1', 'Äpfel schälen', 1, 10), abschnitt('a2', 'Tarte backen', 2, 40, {...IM_OFEN, nach: ['a1'], rezepte: ['teig01'], quelle: 'rezept'})];
  const rezepte = (arbeit) => {
    const {n1, a2} = jeId(ergaenze(rezept, ablauf, {arbeit: [{bei: 'a2', schritte: [2], ...arbeit}]}));
    return [n1.rezepte, a2.rezepte];
  };
  assert.deepEqual(rezepte({name: 'Tarte belegen', schneiden: false, nurZutaten: false}), [['teig01'], []]);
  assert.deepEqual(rezepte({name: 'Mandeln hacken'}), [[], ['teig01']]); // zum Schneiden braucht es niemand
  const prompt = baueErgaenzenPrompt(rezept, ablauf, offeneFragen(rezept, ablauf));
  assert.doesNotMatch(prompt, /teig01/);
  assert.match(prompt, /1 Portion Mürbeteig \(eigenes Rezept r1\)/);
});

const SALAT = {title: 'Feldsalat', portionen: 4, ingredients: ['200 g Feldsalat'], steps: ['Salat putzen.', 'Auf Teller verteilen, Dressing extra reichen.']};
const SALAT_ABLAUF = [
  abschnitt('a1', 'Salat putzen', 1, 5, {stufe: 'kuehl', heissWeiter: false, wartetHoechstens: 60}),
  abschnitt('a2', 'Salat anrichten', 2, 5, {nach: ['a1'], stufe: 'kurz', heissWeiter: false, wartetHoechstens: 20}),
];

test('Vorhandene Stufen bleiben; nur angerichteter Salat ohne Dressing darf jetzt 90 Minuten stehen', () => {
  const stufen = (anders, ablauf = SALAT_ABLAUF, rezept = SALAT) =>
    ergaenze(rezept, ablauf, {anders}).abschnitte.map(({stufe, wartetHoechstens}) => [stufe, wartetHoechstens]);
  assert.deepEqual(stufen({a1: {art: 'trocken'}, a2: {art: 'salat_ohne_dressing'}}), [['kuehl', 60], ['bereit', 90]]);
  assert.deepEqual(stufen({a2: {art: 'salat_mit_dressing'}}), [['kuehl', 60], ['kurz', 20]]);
  assert.deepEqual(stufen({a2: {art: 'trocken'}}), [['kuehl', 60], ['kurz', 20]]);
  // Kommt laut Rezept Dressing darüber, bleibt es bei 20 Minuten, egal was die KI sagt.
  const angemacht = {...SALAT, steps: SALAT.steps.with(1, 'Auf Teller verteilen und mit dem Dressing beträufeln.')};
  assert.deepEqual(stufen({a2: {art: 'salat_ohne_dressing'}}, SALAT_ABLAUF, angemacht), [['kuehl', 60], ['kurz', 20]]);
  // Ohne Stufe setzt sie der Code aus der Art.
  const ohneStufe = SALAT_ABLAUF.map(({stufe: _stufe, heissWeiter: _heiss, ...rest}) => rest);
  assert.deepEqual(stufen({a2: {art: 'salat_ohne_dressing'}}, ohneStufe), [['kuehl', 60], ['bereit', 90]]);
});

test('Ein zweiter Lauf nimmt `schneiden` nicht zurück, außer der Abschnitt wird geteilt', () => {
  const ablauf = SUPPE_ABLAUF.with(0, {...SUPPE_ABLAUF[0], schneiden: true});
  const schneiden = (angaben) => jeId(ergaenze(SUPPE, ablauf, angaben)).a1.schneiden;
  assert.equal(schneiden(), true);
  assert.equal(schneiden({arbeit: [{bei: 'a1', name: 'Zwiebel schälen', schritte: [1], enthalten: true}]}), false);
  // Wo noch keins stand, gilt die KI.
  assert.equal(jeId(ergaenze(SUPPE, SUPPE_ABLAUF)).a1.schneiden, false);
});

test('Betreuung: Köcheln wird ab_und_zu, der Kuchen im Ofen bindet niemanden; Handarbeit nimmt die KI nicht zurück', () => {
  const rezept = {title: 'X', portionen: 4, ingredients: ['Zucker'], steps: ['Den Karamell 60 Minuten köcheln.', '55 Minuten backen.', 'Anrichten.']};
  const ablauf = [
    abschnitt('a1', 'Karamell köcheln', 1, 60, {...AM_HERD, betreuung: 'dauernd'}),
    abschnitt('a2', 'Kuchen backen', 2, 55, {...IM_OFEN, betreuung: 'dauernd'}),
    abschnitt('a3', 'Anrichten', 3, 5, {nach: ['a1', 'a2']}),
  ];
  // Auch wenn die KI bei „dauernd“ bleibt oder von Händen spricht
  for (const laeuft of ['dauernd', 'haende']) {
    const {a1, a2, a3} = jeId(ergaenze(rezept, ablauf, {anders: {a1: {laeuft}, a2: {laeuft}}}));
    assert.deepEqual([a1.betreuung, a2.betreuung, a3.betreuung], ['ab_und_zu', 'keine', 'dauernd'], laeuft);
    assert.deepEqual([a1.haende, a2.haende, a1.minuten, a2.minuten], [false, false, 60, 55]);
  }
});

test('Fleisch: Nennt die KI es nirgends, wird die Antwort verworfen; hält sie Rohes für haltbar, senkt der Code alles auf gekühlt', () => {
  const tatar = {title: 'Tatar', portionen: 4, ingredients: ['400 g Rinderfilet', '1 Eigelb'], steps: ['Filet würfeln.', 'Vermengen und anrichten.']};
  const ablauf = [
    abschnitt('a1', 'Filet würfeln', 1, 10, {wartetHoechstens: 120, vorab: true}),
    abschnitt('a2', 'Tatar anrichten', 2, 5, {nach: ['a1'], empfindlich: ['ei'], wartetHoechstens: 0}),
  ];
  const trocken = {fleisch: true, art: 'trocken'};
  const arbeit = [{bei: 'a1', name: 'Filet parieren', schritte: [1], art: 'trocken', empfindlich: ['fleisch']}];
  const mit = ergaenze(tatar, ablauf, {anders: {a1: trocken, a2: trocken}, arbeit});
  // „trocken“ hieße haltbar. Roh gegessen bleibt es am selben Tag, auch in App-Versionen, die noch `vorab` lesen.
  assert.deepEqual(mit.abschnitte.map(({id, empfindlich, stufe, wartetHoechstens, vorab}) => [id, empfindlich, stufe, wartetHoechstens, vorab]), [
    ['n1', ['fleisch'], 'kuehl', 60, false], ['a1', ['fleisch'], 'kuehl', 60, false], ['a2', ['ei', 'fleisch'], 'kuehl', 0, false],
  ]);
  const ohne = ergaenze(tatar, ablauf);
  assert.deepEqual([ohne.fehler, ohne.detail, ohne.abschnitte], ['gruppe_fehlt', ['fleisch'], undefined]);
  assert.deepEqual(ohne.maengel, ['Die Prüfung verwirft das Ergebnis: gruppe_fehlt (fleisch).']);
});

test('Eine ungültige Antwort wird ganz verworfen, mit Grund und einem Satz für den zweiten Versuch', () => {
  const mit = (aendere) => {
    const ki = antwort(SUPPE_ABLAUF, {anders: SUPPE_ARTEN, arbeit: [PARMESAN]});
    aendere(ki);
    const {fehler, detail, abschnitte, maengel} = pruefeErgaenzung(ki, SUPPE, SUPPE_ABLAUF, offeneFragen(SUPPE, SUPPE_ABLAUF));
    assert.equal(abschnitte, undefined);
    assert.equal(maengel.length, 1);
    return [fehler, detail];
  };
  for (const [aendere, erwartet] of [
    [(ki) => delete ki.vermisst, ['aufbau', undefined]],
    [(ki) => ki.arbeit.push(null), ['aufbau', undefined]],
    [(ki) => ki.abschnitte.pop(), ['abschnitte', ['a4']]],
    [(ki) => ki.abschnitte.push({...ki.abschnitte[0]}), ['abschnitte', ['a1']]],
    [(ki) => ki.abschnitte.push({...ki.abschnitte[0], id: 'a9'}), ['abschnitte', ['a9']]],
    [(ki) => delete ki.abschnitte[1].art, ['feld', ['a2', 'art']]],
    [(ki) => Object.assign(ki.abschnitte[1], {laeuft: 'allein'}), ['feld', ['a2', 'laeuft']]],
    [(ki) => Object.assign(ki.abschnitte[2], {fleisch: 'nein'}), ['feld', ['a3', 'fleisch']]],
    [(ki) => Object.assign(ki.arbeit[0], {bei: 'a9'}), ['feld', ['arbeit 1', 'bei']]],
    [(ki) => Object.assign(ki.arbeit[0], {geraet: 'ofen'}), ['feld', ['arbeit 1', 'geraet']]],
    [(ki) => Object.assign(ki.arbeit[0], {empfindlich: ['nuss']}), ['feld', ['arbeit 1', 'empfindlich']]],
    [(ki) => delete ki.arbeit[0].kurz, ['feld', ['arbeit 1', 'kurz']]],
    [(ki) => delete ki.arbeit[0].kurz.de, ['feld', ['arbeit 1', 'kurz']]],
    [(ki) => Object.assign(ki.arbeit[0].kurz, {fr: ' '}), ['feld', ['arbeit 1', 'kurz']]],
    [(ki) => Object.assign(ki.arbeit[0], {kurz: kurz('K%C3%A4se reiben')}), ['kurz', ['arbeit 1', 'de', 'zeichen', 16]]],
    // Ab hier dieselbe Prüfung wie bei einer Schätzung
    [(ki) => Object.assign(ki.arbeit[0], {minuten: 0}), ['minuten', ['n1']]],
    [(ki) => Object.assign(ki.arbeit[0], {schritte: [9]}), ['schritte', ['n1']]],
    [(ki) => ki.arbeit.push(...Array.from({length: 11}, () => ({...ki.arbeit[0]}))), ['anzahl', undefined]],
  ]) assert.deepEqual(mit(aendere), erwartet, aendere.toString());
  for (const kaputt of [null, [], 'x', {}]) assert.equal(pruefeErgaenzung(kaputt, SUPPE, SUPPE_ABLAUF, {vermisst: [], laufzeiten: []}).fehler, 'aufbau');
});

test('Prompt: Abschnitte mit dem, was danach kommt, die offenen Fragen und dieselben Sätze wie bei der Schätzung', () => {
  const prompt = baueErgaenzenPrompt(SUPPE, SUPPE_ABLAUF, offeneFragen(SUPPE, SUPPE_ABLAUF));
  const daten = JSON.parse(prompt.split('REZEPT:\n')[1]);
  assert.deepEqual(daten.abschnitte[2], {
    id: 'a3', name: 'Parmesanchips backen', schritte: [3], minuten: 7, haende: false, betreuung: 'keine', geraet: 'ofen', danach: ['a4'],
  });
  assert.equal('betreuung' in daten.abschnitte[0], false); // bei Handarbeit immer dauernd
  assert.deepEqual(daten.vermisst, [{schritt: 3, wort: 'reiben, verteilen'}]);
  assert.equal('laufzeiten' in daten, false); // ohne Fragen kein leeres Feld
  assert.equal(daten.zubereitung.length, 4);
  const mitZutat = {...SUPPE, ingredients: ['1 Zwiebel, gewürfelt'], steps: ['Alles kochen.']};
  const kochen = [abschnitt('a1', 'Suppe kochen', 1, 25, AM_HERD)];
  assert.deepEqual(JSON.parse(baueErgaenzenPrompt(mitZutat, kochen, offeneFragen(mitZutat, kochen)).split('REZEPT:\n')[1]).vermisst,
      [{schritt: 0, zutat: '1 Zwiebel, gewürfelt'}]);
  // Genauso, was nur ein Schritt als schon getan nennt.
  const pizza = {...SUPPE, ingredients: ['1 Mozzarella'], steps: ['Mit zerrupftem Mozzarella belegen.', 'Backen.']};
  const backen = [abschnitt('a1', 'Pizza belegen', 1, 4), abschnitt('a2', 'Pizza backen', 2, 10, {...IM_OFEN, nach: ['a1']})];
  assert.deepEqual(offeneFragen(pizza, backen).vermisst, [{zutat: 'zerrupftem Mozzarella'}]);
  // Backen, das nur Handarbeit davor ist, belegt auch hier keinen Ofen (geraetErstZumGaren).
  const vorDemBacken = [SUPPE_ABLAUF[0], {...SUPPE_ABLAUF[2], id: 'a2', kurz: kurz('Parmesan verteilen'), haende: true, betreuung: 'dauernd', griffEnde: null},
    {...SUPPE_ABLAUF[2], nach: ['a2']}];
  assert.deepEqual(JSON.parse(baueErgaenzenPrompt(SUPPE, vorDemBacken, {vermisst: [], laufzeiten: []}).split('REZEPT:\n')[1]).abschnitte.map((a) => a.geraet),
      ['keins', 'keins', 'ofen']);

  const gross = baueAblaufprofilPrompt(SUPPE);
  const feld = (text, name) => text.slice(text.indexOf(`- "${name}": `)).split(/\n(?=- "|\n)/)[0];
  for (const name of ['ergebnis', 'heissServiert']) assert.equal(feld(prompt, name), feld(gross, name), name);
  for (const [art, {text}] of Object.entries(ERGEBNIS_ARTEN)) assert.ok(prompt.includes(`\n  ${art}: ${text}\n`), art);
  for (const satz of [
    /"Parmesan reiben, in Kreisen aufs Blech geben und 7 Minuten backen" ist erst/, /Kein eigener Abschnitt ist nur ein Handgriff/,
    /macht das trotzdem jemand: .*"Mozzarella zerrupfen"/, /Im Ofen ist es nie dauernd, außer beim Überbacken/, /- "schneiden": true, wenn die Arbeit hauptsächlich mit Messer/,
  ]) for (const text of [prompt, gross]) assert.match(text, satz);
});

test('Antwortschema: jedes Feld ist Pflicht, in fester Reihenfolge, und die Listen sind dieselben wie bei der Schätzung', () => {
  const pruefeObjekt = ({type, items, properties, required, propertyOrdering}, wo) => {
    if (type === 'ARRAY') return items && pruefeObjekt(items, wo);
    if (type !== 'OBJECT') return undefined;
    assert.deepEqual(required, Object.keys(properties), wo);
    assert.deepEqual(propertyOrdering, required, wo);
    return Object.entries(properties).forEach(([name, schema]) => pruefeObjekt(schema, `${wo}.${name}`));
  };
  pruefeObjekt(ERGAENZEN_RESPONSE_SCHEMA, 'antwort');
  const {arbeit, abschnitte} = ERGAENZEN_RESPONSE_SCHEMA.properties;
  const felder = abschnitte.items.properties;
  assert.deepEqual(felder.laeuft.enum, ['haende', ...BETREUUNG]);
  assert.deepEqual(felder.art.enum, Object.keys(ERGEBNIS_ARTEN));
  assert.ok(abschnitte.items.required.indexOf('ergebnis') < abschnitte.items.required.indexOf('art')); // erst benennen, dann einordnen
  assert.equal(felder.neuerName.nullable, true);
  assert.deepEqual(arbeit.items.properties.empfindlich.items.enum, KI_GRUPPEN);
});
