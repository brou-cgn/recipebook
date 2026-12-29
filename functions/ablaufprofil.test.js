// Ablaufprofil je Rezept (shared/ablaufprofil.js, Tracker docs/vorhaben/abendplaner.md): Schrittnummern,
// inputHash, Wahl des geltenden Teils, Sicherheitsgrenzen und die strenge Prüfung der KI-Antwort. Das Nachtragen an
// vorhandenen Abschnitten steht in ablaufErgaenzen.test.js, der Gleichlauf mit dem Client in
// src/utils/ablaufprofil/konsistenz.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  SCHEMA_VERSION,
  SICHERHEIT,
  zubereitung,
  nummerierteSchritte,
  verlinkteRezepte,
  portionenBasis,
  ablaufHashEingabe,
  ablaufInputHash,
  geltenderTeil,
  sicherheitsGrenzen,
  zeitenImText,
  genannteZeiten,
  UEBER_NACHT_MINUTEN,
  minutenStehenImRezept,
  pflichtGruppen,
  pruefeAblaufprofil,
  pruefeSchaetzung,
  arbeitFehlt,
  hatFehlversuch,
  verlangteGeraete,
  baueAblaufprofilPrompt,
  ABLAUFPROFIL_RESPONSE_SCHEMA,
  nurHaltbarerFisch,
  STUFEN,
  ERGEBNIS_ARTEN,
  BETREUUNG,
  GERAETE,
  HEIZARTEN,
  GRIFFE,
  EMPFINDLICH,
  KI_GRUPPEN,
  QUELLEN,
} = require('./shared/ablaufprofil');
const {ohneEigeneArbeit} = require('./shared/schrittOhneArbeit');

const REZEPT = {
  title: ' Ofenhähnchen mit Rahmsauce ',
  portionen: 2,
  kochdauer: 75,
  ingredients: ['500 g Hähnchenschenkel', '', {type: 'heading', text: 'Sauce'}, '200 ml Sahne', '1 EL Sojasauce'],
  steps: [
    {type: 'heading', text: 'Vorbereiten'},
    'Hähnchen würzen und abgedeckt 30 Minuten im Kühlschrank marinieren.',
    '   ',
    {type: 'heading', text: 'Garen'},
    {type: 'step', text: 'Im Ofen bei 200 °C Ober-/Unterhitze 40–45 Minuten garen.'},
    'Sahne aufkochen und 5 Min. einkochen lassen.',
    {text: 'Guten Appetit wünscht Benjamin', isAuthorSignature: true},
  ],
};

const kurz = (de) => ({de, en: `${de} (en)`, fr: `${de} (fr)`});

function antwort() {
  return {
    abschnitte: [
      {
        id: 'mari', kurz: kurz('Hähnchen marinieren'), schritte: [1], minuten: 30, haende: false,
        betreuung: 'keine', geraet: 'kuehlschrank', grad: null, heizart: null, nach: [], rezepte: [], art: 'suppe_sud_oder_schmorgericht',
        heissServiert: false, griffStart: null, griffEnde: null, empfindlich: ['gefluegel'], quelle: 'rezept', schneiden: false,
      },
      {
        id: 'ofen', kurz: kurz('Hähnchen im Ofen'), schritte: [2], minuten: 45, haende: false,
        betreuung: 'ab_und_zu', geraet: 'ofen', grad: 200, heizart: 'ober_unterhitze', nach: ['mari'], rezepte: [],
        art: 'beilage_gegart', heissServiert: true, griffStart: 'einschieben', griffEnde: 'herausnehmen',
        empfindlich: ['gefluegel'], quelle: 'rezept', schneiden: false,
      },
      {
        id: 'sauce', kurz: kurz('Sauce einkochen'), schritte: [3], minuten: 8, haende: true,
        betreuung: 'dauernd', geraet: 'herd', grad: null, heizart: null, nach: [], rezepte: [], art: 'warme_sauce_fertig',
        heissServiert: false, griffStart: null, griffEnde: null, empfindlich: ['sahne'], quelle: 'rezept', schneiden: false,
      },
    ],
  };
}

test('zubereitung: Überschriften ohne Nummer, leere Einträge und Signatur fallen weg', () => {
  assert.deepEqual(zubereitung(REZEPT), [
    {art: 'ueberschrift', text: 'Vorbereiten'},
    {art: 'schritt', text: 'Hähnchen würzen und abgedeckt 30 Minuten im Kühlschrank marinieren.', nr: 1},
    {art: 'ueberschrift', text: 'Garen'},
    {art: 'schritt', text: 'Im Ofen bei 200 °C Ober-/Unterhitze 40–45 Minuten garen.', nr: 2},
    {art: 'schritt', text: 'Sahne aufkochen und 5 Min. einkochen lassen.', nr: 3},
  ]);
  assert.deepEqual(nummerierteSchritte(REZEPT).map(({nr}) => nr), [1, 2, 3]);
  assert.deepEqual(zubereitung({}), []);
  assert.deepEqual(zubereitung({steps: 'kein Array'}), []);
});

test('portionenBasis: gültige Angabe, sonst 4 wie überall in der App', () => {
  assert.equal(portionenBasis({portionen: 2}), 2);
  assert.equal(portionenBasis({portionen: '6'}), 6);
  for (const portionen of [undefined, null, 0, -2, 'viele', NaN]) assert.equal(portionenBasis({portionen}), 4);
});

test('ablaufHashEingabe: Titel, Zutaten, Zubereitung mit Überschriften, Portionen', () => {
  assert.equal(ablaufHashEingabe(REZEPT), JSON.stringify([
    'ablaufprofil-v1',
    'Ofenhähnchen mit Rahmsauce',
    ['500 g Hähnchenschenkel', 'Sauce', '200 ml Sahne', '1 EL Sojasauce'],
    [
      ['h', 'Vorbereiten'],
      ['s', 'Hähnchen würzen und abgedeckt 30 Minuten im Kühlschrank marinieren.'],
      ['h', 'Garen'],
      ['s', 'Im Ofen bei 200 °C Ober-/Unterhitze 40–45 Minuten garen.'],
      ['s', 'Sahne aufkochen und 5 Min. einkochen lassen.'],
    ],
    2,
  ]));
  assert.match(ablaufInputHash(REZEPT), /^[0-9a-f]{64}$/);
});

test('inputHash: ändert sich mit Inhalt und Portionen, nicht mit Kochdauer, Bild oder Signatur', () => {
  const basis = ablaufInputHash(REZEPT);
  const geaendert = [
    {...REZEPT, title: 'Ofenhähnchen'},
    {...REZEPT, ingredients: [...REZEPT.ingredients, '1 Zwiebel']},
    {...REZEPT, steps: REZEPT.steps.map((s) => (s === 'Sahne aufkochen und 5 Min. einkochen lassen.' ? 'Sahne 10 Min. einkochen.' : s))},
    {...REZEPT, steps: REZEPT.steps.filter((s) => !(s && s.type === 'heading' && s.text === 'Garen'))},
    {...REZEPT, portionen: 4},
  ];
  for (const rezept of geaendert) assert.notEqual(ablaufInputHash(rezept), basis);

  const gleich = [
    {...REZEPT, title: 'Ofenhähnchen mit Rahmsauce'},
    {...REZEPT, kochdauer: 90, image: 'bild.jpg', kulinarik: ['Deutsch']},
    {...REZEPT, steps: REZEPT.steps.map((s) => (s && s.isAuthorSignature ? {...s, text: 'Neue Signatur'} : s))},
    {...REZEPT, steps: [...REZEPT.steps, '']},
  ];
  for (const rezept of gleich) assert.equal(ablaufInputHash(rezept), basis);
});

test('geltenderTeil: Autor vor Schätzung, nur solange Hash und Schema passen', () => {
  const hash = ablaufInputHash(REZEPT);
  const teil = (inputHash, extra = {}) => ({abschnitte: [{id: 'a'}], inputHash, schemaVersion: SCHEMA_VERSION, ...extra});
  assert.equal(geltenderTeil({ki: teil(hash), autor: teil(hash)}, hash), 'autor');
  assert.equal(geltenderTeil({ki: teil(hash), autor: teil('alt')}, hash), 'ki');
  assert.equal(geltenderTeil({ki: teil('alt'), autor: teil('alt')}, hash), null);
  assert.equal(geltenderTeil({ki: teil(hash, {schemaVersion: SCHEMA_VERSION + 1})}, hash), null);
  assert.equal(geltenderTeil({ki: teil(hash, {abschnitte: []})}, hash), null);
  assert.equal(geltenderTeil(null, hash), null);
  assert.equal(geltenderTeil(undefined, hash), null);
});

test('sicherheitsGrenzen: rohes Ei 0, Empfindliches und Erhitztes 120, Kühlschrank und Kaltes ohne', () => {
  const a = (id, geraet, empfindlich = [], nach = []) => ({id, geraet, empfindlich, nach});
  assert.deepEqual(sicherheitsGrenzen([
    a('ei', 'keins', ['ei', 'sahne']),
    a('lachs', 'keins', ['fisch']),
    a('herd', 'herd'),
    a('ofen', 'ofen'),
    a('danach', 'keins', [], ['herd']),
    a('weiter', 'keins', [], ['danach']),
    a('kalt', 'kuehlschrank', ['ei'], ['herd']),
    a('aus', 'keins', [], ['kalt']),
    a('salat', 'keins'),
    a('grill', 'grill'),
    a('pizza', 'pizzaofen'),
    a('belag', 'keins', [], ['pizza']),
  ]), {
    ei: 0, lachs: SICHERHEIT.UNGEKUEHLT, herd: 120, ofen: 120, danach: 120, weiter: 120, kalt: null, aus: null, salat: null,
    grill: 120, pizza: 120, belag: 120,
  });
});

test('zeitenImText: Minuten, Stunden, Spannen, Kommazahlen', () => {
  assert.deepEqual(zeitenImText('40–45 Minuten garen'), [{von: 40, bis: 45}]);
  assert.deepEqual(zeitenImText('1 Std. 30 Min. schmoren'), [{von: 60, bis: 60}, {von: 30, bis: 30}]);
  assert.deepEqual(zeitenImText('1,5 Stunden ruhen, dann 10 bis 12 min backen'), [{von: 90, bis: 90}, {von: 10, bis: 12}]);
  assert.deepEqual(zeitenImText('2-3 h kühlen'), [{von: 120, bis: 180}]);
  assert.deepEqual(zeitenImText('bei 180 Grad backen, 2 Eier'), []);
});

test('minutenStehenImRezept: einzelne Angabe, Spanne, Summe, je ±1 Minute', () => {
  const texte = ['1 Std. 30 Min. schmoren', 'dann 10 Minuten ruhen'];
  assert.equal(minutenStehenImRezept(10, texte), true); // einzelne Angabe
  assert.equal(minutenStehenImRezept(91, texte), true); // ein Schritt: 1 Std. 30 Min.
  assert.equal(minutenStehenImRezept(100, texte), true); // alle Schritte
  assert.equal(minutenStehenImRezept(75, texte), false);
  assert.equal(minutenStehenImRezept(42, ['40–45 Minuten']), true);
  assert.equal(minutenStehenImRezept(47, ['40–45 Minuten']), false);
  assert.equal(minutenStehenImRezept(20, texte), false);
  assert.equal(minutenStehenImRezept(20, ['Gemüse schneiden']), false);
});

test('pflichtGruppen: frische Zutaten der Gruppe ja, Fehlalarme nein', () => {
  const gruppen = (...ingredients) => pflichtGruppen({ingredients});
  assert.deepEqual(gruppen('500 g Hähnchenbrustfilet'), ['gefluegel']);
  assert.deepEqual(gruppen('1 Suppenhuhn'), ['gefluegel']);
  assert.deepEqual(gruppen('2 Entenbrüste'), ['gefluegel']);
  assert.deepEqual(gruppen('400 g Putenbrustfilet'), ['gefluegel']);
  assert.deepEqual(gruppen('1 Gans (ca. 4 kg)'), ['gefluegel']);
  assert.deepEqual(gruppen('400 g Rinderhack'), ['hackfleisch']);
  assert.deepEqual(gruppen('500 g gemischtes Hackfleisch'), ['hackfleisch']);
  assert.deepEqual(gruppen('300 g Kalbsbrät'), ['hackfleisch']);
  assert.deepEqual(gruppen('2 Lachsfilets', '200 g Garnelen'), ['fisch']);
  assert.deepEqual(gruppen('200 ml Schlagsahne'), ['sahne']);
  assert.deepEqual(gruppen('100 g saure Sahne', '50 g Crème double'), ['sahne']);
  assert.deepEqual(gruppen({text: '300 g Putenbrust'}, '150 ml Sahne'), ['gefluegel', 'sahne']);
  assert.deepEqual(gruppen('500 g Hähnchenbrust, gewürzt'), ['gefluegel']);
  assert.deepEqual(gruppen('1 Gänsebrust', '2 EL Gänseschmalz'), ['gefluegel']); // Fleisch zählt weiter
  assert.deepEqual(gruppen('4 Entenkeulen'), ['gefluegel']);

  for (const zeile of [
    '1 Bund Petersilie, gehackt', '50 g gehackte Mandeln', '2 EL Fischsauce', '500 ml Hühnerbrühe',
    '1 Pck. Sahnesteif', '400 ml Geflügelfond', '1 Hühnerbrühwürfel', '100 g Lachsschinken',
    '250 g Muschelnudeln', '200 ml Kokossahne', '200 ml Hafersahne', '1 TL Sahnemeerrettich', '4 Eier',
    '200 g Puderzucker', '1 Zitrone, Schale', '2 TL Hähnchengewürz', '1 Zwiebel', '3 Kartoffeln',
    'Salz, Pfeffer', '50 g Studentenfutter',
    // Ausgelassenes Fett ist kein Geflügel (Kirsch-Rotkohl, Abnahme PR 3)
    '2 EL Gänseschmalz', '1 EL Entenschmalz', '2 EL Gänsefett', 'Entenfett', '1 EL Hühnerfett',
    '2 EL Geflügelschmalz', '2 EL Butterschmalz', '200 ml fettarme Milch',
  ]) {
    assert.deepEqual(gruppen(zeile), [], zeile);
  }
  assert.deepEqual(pflichtGruppen({ingredients: [{type: 'heading', text: 'Für das Hähnchen'}]}), []);
  assert.deepEqual(pflichtGruppen({}), []);
});

test('pruefeAblaufprofil: gültige Antwort, Code setzt Grenzen und Quelle', () => {
  const {abschnitte, fehler} = pruefeAblaufprofil(antwort(), REZEPT);
  assert.equal(fehler, undefined);
  assert.deepEqual(abschnitte.map((a) => [a.id, a.stufe, a.heissWeiter, a.quelle]), [
    ['mari', 'vortag', false, 'rezept'],
    ['ofen', 'kuehl', true, 'rezept'],
    ['sauce', 'kurz', false, 'geschaetzt'], // 8 Minuten stehen nicht im Schritt („5 Min.“)
  ]);
  // Für App-Versionen, die die Stufen nicht kennen, übersetzt der Code sie vorsichtig.
  assert.deepEqual(abschnitte.map((a) => [a.wartetHoechstens, a.vorab]), [[120, true], [60, false], [20, false]]);
  assert.deepEqual(Object.keys(abschnitte[1]), [
    'id', 'kurz', 'schritte', 'minuten', 'haende', 'betreuung', 'geraet', 'grad', 'heizart', 'nach', 'rezepte',
    'griffStart', 'griffEnde', 'empfindlich', 'quelle', 'schneiden', 'stufe', 'heissWeiter', 'wartetHoechstens', 'vorab',
  ]);
});

test('pruefeAblaufprofil: bereinigt, was eindeutig ist, und wirft Unbekanntes weg', () => {
  const roh = antwort();
  Object.assign(roh.abschnitte[0], {schritte: [1, 1], extra: 'weg', kurz: {de: ' Marinieren ', en: 'Marinate', fr: 'Mariner'}});
  Object.assign(roh.abschnitte[1], {nach: ['mari', 'mari']});
  Object.assign(roh.abschnitte[2], {betreuung: 'keine', grad: 180, heizart: 'umluft', empfindlich: ['sahne', 'ei'], griffStart: undefined});
  roh.unbekannt = true;
  const {abschnitte} = pruefeAblaufprofil(roh, REZEPT);
  assert.deepEqual(abschnitte[0].schritte, [1]);
  assert.equal('extra' in abschnitte[0], false);
  assert.equal(abschnitte[0].kurz.de, 'Marinieren');
  assert.deepEqual(abschnitte[1].nach, ['mari']);
  assert.equal(abschnitte[2].betreuung, 'dauernd'); // mit Händen
  assert.equal(abschnitte[2].grad, null); // nur beim Ofen
  assert.equal(abschnitte[2].heizart, null);
  assert.deepEqual(abschnitte[2].empfindlich, ['ei', 'sahne']); // Reihenfolge der Liste
  assert.equal(abschnitte[2].wartetHoechstens, 0); // rohes Ei
  assert.equal(abschnitte[2].griffStart, null);
});

test('pruefeAblaufprofil: ungültige Antworten werden verworfen, nicht geraten', () => {
  const mit = (index, aenderung) => {
    const roh = antwort();
    Object.assign(roh.abschnitte[index], aenderung);
    return roh;
  };
  const ohne = (index, feld) => {
    const roh = antwort();
    delete roh.abschnitte[index][feld];
    return roh;
  };
  const viele = antwort();
  viele.abschnitte = Array.from({length: 16}, (_, i) => ({...antwort().abschnitte[2], id: `s${i}`}));
  const faelle = [
    [null, 'aufbau'],
    [{}, 'aufbau'],
    [{abschnitte: 'text'}, 'aufbau'],
    [{abschnitte: []}, 'anzahl'],
    [viele, 'anzahl'],
    [{abschnitte: [null]}, 'aufbau'],
    [mit(0, {id: 'Mari'}), 'id'],
    [mit(0, {id: 'sehrlangeid'}), 'id'],
    [ohne(0, 'kurz'), 'kurz'],
    [mit(0, {kurz: {de: 'Marinieren', en: 'Marinate'}}), 'kurz'],
    [mit(0, {kurz: kurz('x'.repeat(61))}), 'kurz'],
    [mit(0, {kurz: {de: 'Zwei\nZeilen', en: 'a', fr: 'b'}}), 'kurz'],
    [mit(0, {schritte: [0]}), 'schritte'],
    [mit(0, {schritte: [4]}), 'schritte'],
    [mit(0, {schritte: ['1']}), 'schritte'],
    [mit(0, {minuten: 0}), 'minuten'],
    [mit(0, {minuten: 12.5}), 'minuten'],
    [mit(0, {minuten: 2881}), 'minuten'],
    [mit(0, {minuten: '30'}), 'minuten'],
    [mit(0, {haende: 'nein'}), 'haende'],
    [mit(0, {betreuung: 'manchmal'}), 'betreuung'],
    [mit(0, {geraet: 'mikrowelle'}), 'geraet'],
    [mit(1, {grad: 40}), 'grad'],
    [mit(1, {grad: 49}), 'grad'],
    [mit(1, {grad: 1}), 'grad'],
    [mit(1, {grad: -1}), 'grad'],
    [mit(1, {grad: 0, haende: true}), 'grad'], // 0 gilt nur als „aus“, wenn niemand daran arbeitet
    [mit(1, {grad: '0'}), 'grad'],
    [mit(1, {grad: undefined}), 'grad'],
    [mit(1, {grad: null, haende: true}), 'grad'], // ausgeschalteter Ofen nur ohne Hände
    [mit(1, {heizart: 'heissluft'}), 'heizart'],
    [ohne(1, 'nach'), 'nach'],
    [mit(1, {nach: ['gibtsnicht']}), 'nach'],
    [mit(1, {nach: ['ofen']}), 'nach'],
    [ohne(0, 'art'), 'art'],
    [mit(0, {art: null}), 'art'],
    [mit(0, {art: 'vortag'}), 'art'],
    [mit(0, {art: 'constructor'}), 'art'],
    [ohne(0, 'heissServiert'), 'heiss_serviert'],
    [mit(0, {heissServiert: 'ja'}), 'heiss_serviert'],
    [mit(1, {griffEnde: 'anrichten'}), 'griff'],
    [mit(0, {empfindlich: ['rind']}), 'empfindlich'],
    [mit(0, {empfindlich: ['gefluegel', 'raeucherfisch']}), 'empfindlich'], // erkennt nur der Code
    [ohne(0, 'empfindlich'), 'empfindlich'],
    [mit(0, {quelle: 'ki'}), 'quelle'],
    [ohne(0, 'schneiden'), 'schneiden'],
    [mit(0, {schneiden: 'nein'}), 'schneiden'],
    [mit(2, {id: 'mari'}), 'id_doppelt'],
    [mit(0, {nach: ['ofen']}), 'schleife'],
  ];
  for (const [roh, fehler] of faelle) {
    const ergebnis = pruefeAblaufprofil(roh, REZEPT);
    assert.equal(ergebnis.fehler, fehler, `${fehler}: ${JSON.stringify(roh)}`);
    assert.equal('abschnitte' in ergebnis, false, fehler);
  }
  // Fehler eines Abschnitts nennen ihn, beim Kurztext auch Sprache, Grund und Länge.
  assert.deepEqual(pruefeAblaufprofil(mit(1, {minuten: 0}), REZEPT), {fehler: 'minuten', detail: ['ofen']});
  assert.deepEqual(pruefeAblaufprofil(mit(0, {kurz: {...kurz('Marinieren'), fr: 'y'.repeat(61)}}), REZEPT),
      {fehler: 'kurz', detail: ['mari', 'fr', 'zu_lang', 61]});
  assert.deepEqual(pruefeAblaufprofil(mit(0, {kurz: {...kurz('Marinieren'), en: ' '}}), REZEPT),
      {fehler: 'kurz', detail: ['mari', 'en', 'leer', 0]});
  assert.deepEqual(pruefeAblaufprofil(mit(0, {kurz: {...kurz('Marinieren'), de: 'Zwei\nZeilen'}}), REZEPT),
      {fehler: 'kurz', detail: ['mari', 'de', 'zeilen', 11]});
  // Beschädigte Umlaute, wie sie die KI am 25.12.2026 zweimal lieferte; an Gespeichertem ist es zu spät dafür.
  for (const [de, laenge] of [['W%C3%BCrzbutter', 15], ['W\u0000fcrzbutter', 12]]) {
    assert.deepEqual(pruefeAblaufprofil(mit(0, {kurz: {...kurz('Marinieren'), de}}), REZEPT), {fehler: 'kurz', detail: ['mari', 'de', 'zeichen', laenge]});
  }
  assert.equal(pruefeAblaufprofil(mit(0, {kurz: kurz('Zu 80 % garen, dann ruhen')}), REZEPT).fehler, undefined);
  assert.deepEqual(pruefeAblaufprofil({abschnitte: [null]}, REZEPT), {fehler: 'aufbau'});
  // Mit Angabe, was fehlt, damit ein Fehlversuch zeigt, woran es lag.
  assert.deepEqual(pruefeAblaufprofil(mit(2, {schritte: [2]}), REZEPT), {fehler: 'schritt_fehlt', detail: [3]});
  assert.deepEqual(pruefeAblaufprofil(mit(2, {empfindlich: []}), REZEPT), {fehler: 'gruppe_fehlt', detail: ['sahne']});
  const ohneZwei = antwort();
  ohneZwei.abschnitte.forEach((abschnitt) => {
    abschnitt.empfindlich = [];
  });
  assert.deepEqual(pruefeAblaufprofil(ohneZwei, REZEPT), {fehler: 'gruppe_fehlt', detail: ['gefluegel', 'sahne']});
  assert.deepEqual(pruefeAblaufprofil(antwort(), {...REZEPT, steps: [{type: 'heading', text: 'Nur Titel'}]}), {fehler: 'keine_schritte'});
});

test('pruefeAblaufprofil: Kurztext bis 60 Zeichen, Handgriffe mit Händen fallen weg statt zu verwerfen', () => {
  const roh = antwort();
  roh.abschnitte[0].kurz = {...kurz('Marinieren'), fr: 'Faire revenir le lard et préparer la viande'}; // 43
  roh.abschnitte[2].kurz = {de: 'z'.repeat(60), en: 'Sauce', fr: 'Sauce'};
  Object.assign(roh.abschnitte[2], {griffStart: 'vom_herd', griffEnde: 'abseihen'}); // mit Händen
  const {abschnitte, fehler} = pruefeAblaufprofil(roh, REZEPT);
  assert.equal(fehler, undefined);
  assert.equal(abschnitte[0].kurz.fr, 'Faire revenir le lard et préparer la viande');
  assert.deepEqual([abschnitte[2].griffStart, abschnitte[2].griffEnde], [null, null]);
  assert.deepEqual([abschnitte[1].griffStart, abschnitte[1].griffEnde], ['einschieben', 'herausnehmen']); // ohne Hände bleiben sie
  // Ein unbekannter Handgriff bleibt ein Fehler, auch mit Händen.
  roh.abschnitte[2].griffStart = 'wenden';
  assert.deepEqual(pruefeAblaufprofil(roh, REZEPT), {fehler: 'griff', detail: ['sauce']});
});

test('pruefeAblaufprofil: ausgeschalteter Ofen ist belegt, ohne Grad und Heizart, und zählt als erhitzt', () => {
  const roh = antwort();
  roh.abschnitte.push({
    id: 'ruhen', kurz: kurz('Im Ofen ruhen'), schritte: [2], minuten: 15, haende: false, betreuung: 'keine',
    geraet: 'ofen', grad: null, heizart: 'umluft', nach: ['ofen'], rezepte: [], art: 'trocken', heissServiert: false,
    griffStart: null, griffEnde: 'herausnehmen', empfindlich: ['gefluegel'], quelle: 'geschaetzt', schneiden: false,
  });
  const {abschnitte, fehler} = pruefeAblaufprofil(roh, REZEPT);
  assert.equal(fehler, undefined);
  const ruhen = abschnitte.find((a) => a.id === 'ruhen');
  assert.deepEqual([ruhen.geraet, ruhen.grad, ruhen.heizart], ['ofen', null, null]);
  assert.equal(ruhen.wartetHoechstens, 120); // Geflügel, erhitzt: Grenze wie im Ofen
});

test('pruefeAblaufprofil: grad 0 ohne Hände heißt Ofen aus, jede andere Zahl unter 50 bleibt ein Fehler', () => {
  const roh = antwort();
  Object.assign(roh.abschnitte[1], {grad: 0, heizart: null});
  const {abschnitte, fehler} = pruefeAblaufprofil(roh, REZEPT);
  assert.equal(fehler, undefined);
  assert.deepEqual([abschnitte[1].geraet, abschnitte[1].grad, abschnitte[1].heizart], ['ofen', null, null]);
  assert.equal(abschnitte[1].heissWeiter, true); // zählt weiter als erhitzt
  assert.deepEqual(pruefeAblaufprofil({abschnitte}, REZEPT, {gespeichert: true}), {abschnitte});
  roh.abschnitte[1].grad = 30;
  assert.deepEqual(pruefeAblaufprofil(roh, REZEPT), {fehler: 'grad', detail: ['ofen']});
});

test('pruefeAblaufprofil: ein zu langer Kurztext wird an einer Wortgrenze gekürzt', () => {
  const mitText = (fr) => {
    const roh = antwort();
    roh.abschnitte[0].kurz = {...kurz('Marinieren'), fr};
    return pruefeAblaufprofil(roh, REZEPT);
  };
  const lang = 'Mariner les cuisses de poulet au frais, bien couvertes, pendant une demi-heure'; // 78
  const gekuerzt = mitText(lang).abschnitte[0].kurz.fr;
  assert.equal(gekuerzt, 'Mariner les cuisses de poulet au frais, bien couvertes…'); // kein Komma vor den Punkten
  assert.ok(gekuerzt.length <= 60);
  // Genau an der Grenze: 59 Zeichen und die Auslassungspunkte
  assert.equal(mitText(`${'a'.repeat(29)} ${'b'.repeat(29)} ccc`).abschnitte[0].kurz.fr, `${'a'.repeat(29)} ${'b'.repeat(29)}…`);
  assert.equal(mitText(`${'a'.repeat(30)} ${'b'.repeat(29)}`).abschnitte[0].kurz.fr.length, 60); // passt noch ganz
  // Ein einziges Wort hat keine Wortgrenze; mehrere Zeilen und leer bleiben Fehler, auch wenn der Text zu lang ist.
  assert.deepEqual(mitText('y'.repeat(61)), {fehler: 'kurz', detail: ['mari', 'fr', 'zu_lang', 61]});
  assert.deepEqual(mitText(`Mariner le poulet\n${'et couvrir '.repeat(6)}`).detail.slice(0, 3), ['mari', 'fr', 'zeilen']);
  assert.deepEqual(mitText('   '), {fehler: 'kurz', detail: ['mari', 'fr', 'leer', 0]});
});

test('pruefeAblaufprofil: gespeicherte Wartezeiten bleiben, höchstens 2880 und nie über der Sicherheitsgrenze', () => {
  const {abschnitte} = pruefeAblaufprofil(antwort(), REZEPT);
  const mit = (...werte) => abschnitte.map((abschnitt, index) => ({...abschnitt, ...werte[index]}));
  const pruefe = (teil) => pruefeAblaufprofil({abschnitte: teil}, REZEPT, {gespeichert: true});
  // Kühlschrank: ohne Sicherheitsgrenze; Geflügel aus dem Ofen: 120; rohes Ei wartet nie.
  const {abschnitte: begrenzt} = pruefe(mit({wartetHoechstens: 4320}, {wartetHoechstens: 4320}, {wartetHoechstens: 9999, empfindlich: ['sahne', 'ei']}));
  assert.deepEqual(begrenzt.map((a) => a.wartetHoechstens), [2880, 120, 0]);
  assert.deepEqual(pruefe(mit({}, {}, {wartetHoechstens: 30})).abschnitte[2].wartetHoechstens, 30);
  for (const [aenderung, fehler] of [
    [{wartetHoechstens: -1}, 'warten'], [{wartetHoechstens: null}, 'warten'], [{wartetHoechstens: 3000.5}, 'warten'],
    [{wartetHoechstens: '4320'}, 'warten'], [{vorab: 'ja'}, 'vorab'], [{stufe: 'kalt'}, 'stufe'], [{stufe: null}, 'stufe'],
    [{heissWeiter: undefined}, 'heiss_weiter'],
  ]) assert.deepEqual(pruefe(mit(aenderung)), {fehler, detail: ['mari']}, JSON.stringify(aenderung));
});

test('ohneEigeneArbeit: Servieren, Hinweis und Schlusssatz ohne jede Arbeit', () => {
  for (const schritt of [
    'Serviere den Auflauf mit Salat.',
    'Direkt heiß servieren.',
    'Mit Crème Double und etwas Kresse servieren',
    'Heiß genießen!',
    'Teig und Füllung lassen sich prima am Vortag vorbereiten.',
    'Der Eintopf lässt sich gut einfrieren.',
    'Fertig ist der Auflauf – lecker und goldbraun!',
    'Fertig sind deine Waffeln.',
    'Guten Appetit!',
    'Lasst es euch schmecken.',
  ]) assert.equal(ohneEigeneArbeit(schritt), true, schritt);
});

test('ohneEigeneArbeit: jede erkennbare oder mögliche Arbeit zählt, im Zweifel auch ein harmloser Satz', () => {
  for (const schritt of [
    // ein zweites Verb oder ein Partizip
    'Mit Kresse garnieren und servieren.',
    'Serviere den Auflauf und streue Kresse darüber.',
    'Den Rollbraten in Scheiben geschnitten servieren.',
    'Mit gerösteten Mandeln servieren.',
    'Den Pudding gestürzt servieren.',
    // Kühlen und Warten
    'Gut gekühlt servieren.',
    'Kalt servieren.',
    'Serviere den Pudding nach einer Stunde.',
    'Serviere den Pudding mit 2 Löffeln Kompott.',
    // Arbeit im Namenwort
    'Serviere den Rollbraten mit Brotscheiben.',
    'Serviere das Gemüse mit Pfanne.',
    // am Satzanfang schreibt man auch Verben groß
    'Toaste Brot und serviere.',
    'Fertig ist der Auflauf – Toaste Brot dazu.',
    'Fertig ist der Auflauf, jetzt nur noch überbacken.',
    'Den Eintopf umfüllen, er lässt sich gut einfrieren.',
    // ein zweiter Satz
    'Kresse hacken. Sofort servieren.',
    'Sofort servieren. Reste kalt stellen.',
    // gar kein Servieren
    'Die Nudeln abgießen.',
    'Mit Salz.',
    '',
    // harmlos, aber mit unbekanntem Wort: lieber einmal zu viel verworfen
    'Mit knusprigem Baguette servieren.',
  ]) assert.equal(ohneEigeneArbeit(schritt), false, schritt);
});

test('pruefeAblaufprofil: ein vergessener Schritt ohne Arbeit kommt zum Abschnitt davor, einer mit Arbeit nicht', () => {
  const mitSchritten = (...mehr) => ({...REZEPT, steps: [...REZEPT.steps, ...mehr]});
  const rezept = mitSchritten('Serviere das Hähnchen mit Reis.');
  const {abschnitte, fehler} = pruefeAblaufprofil(antwort(), rezept);
  assert.equal(fehler, undefined);
  assert.deepEqual(abschnitte.map((a) => a.schritte), [[1], [2], [3, 4]]);
  assert.equal(abschnitte[2].minuten, 8); // die Dauer bleibt
  assert.deepEqual(pruefeAblaufprofil({abschnitte}, rezept, {gespeichert: true}), {abschnitte}); // stabil beim Bestätigen

  // Mehrere hintereinander und mitten im Rezept
  assert.deepEqual(pruefeAblaufprofil(antwort(), mitSchritten('Sofort servieren.', 'Guten Appetit!')).abschnitte[2].schritte, [3, 4, 5]);
  const mitte = {...REZEPT, steps: ['Hähnchen würzen.', 'Das Hähnchen lässt sich gut vorbereiten.', 'Im Ofen garen.', 'Sahne einkochen.']};
  const roh = antwort();
  roh.abschnitte[1].schritte = [3];
  roh.abschnitte[2].schritte = [1, 4]; // steht als letzter bei Schritt 1
  assert.deepEqual(pruefeAblaufprofil(roh, mitte).abschnitte.map((a) => a.schritte), [[1], [3], [1, 2, 4]]);

  // Arbeit verwirft weiter; detail nennt nur, was wirklich fehlt.
  assert.deepEqual(pruefeAblaufprofil(antwort(), mitSchritten('Mit Kresse garnieren und servieren.')), {fehler: 'schritt_fehlt', detail: [4]});
  assert.deepEqual(pruefeAblaufprofil(antwort(), mitSchritten('Sofort servieren.', 'Die Reste kalt stellen.')), {fehler: 'schritt_fehlt', detail: [5]});
  // Ohne Schritt davor gibt es keinen Abschnitt, zu dem er gehört.
  const vorne = {...REZEPT, steps: ['Guten Appetit!', 'Hähnchen würzen.', 'Im Ofen garen.', 'Sahne einkochen.']};
  const verschoben = antwort();
  verschoben.abschnitte.forEach((a) => {
    a.schritte = a.schritte.map((nr) => nr + 1);
  });
  assert.deepEqual(pruefeAblaufprofil(verschoben, vorne), {fehler: 'schritt_fehlt', detail: [1]});
});

test('Abnahme 21.12.2026, nachgebaut: Vorheizen, Ofen aus, lange Kurztexte und Handgriffe bestehen die Prüfung', () => {
  // Die Muster der drei verworfenen Antworten aus dem ersten echten Lauf, mit eigenem Rezepttext
  // (das Repo ist öffentlich, die Rezepte des Eigentümers gehören nicht hinein).
  const rezept = {
    title: 'Schweinebraten mit Rahmsauce',
    portionen: 4,
    ingredients: ['1 kg Schweinenacken', '200 ml Sahne', '2 EL Gänseschmalz'],
    steps: [
      'Den Backofen auf 180 °C Ober-/Unterhitze vorheizen.',
      'Den Braten salzen und im Gänseschmalz rundum anbraten.',
      'Im Ofen 90 Minuten braten.',
      'Den Braten im abgeschalteten Ofen ruhen lassen.',
      'Den Bratensatz mit Sahne loskochen und abschmecken.',
    ],
  };
  const leer = {grad: null, heizart: null, griffStart: null, griffEnde: null, empfindlich: [], heissServiert: false, nach: [], rezepte: [],
    schneiden: false};
  const roh = {abschnitte: [
    {...leer, id: 'a1', kurz: {de: 'Braten anbraten', en: 'Sear the roast', fr: 'Faire revenir le rôti et préparer le four'},
      schritte: [2], minuten: 10, haende: true, betreuung: 'dauernd', geraet: 'herd', art: 'roh_vorbereitet', empfindlich: ['fleisch'],
      griffEnde: 'vom_herd', quelle: 'geschaetzt'},
    {...leer, id: 'a2', kurz: kurz('Im Ofen braten'), schritte: [1, 3], minuten: 90, haende: false,
      betreuung: 'ab_und_zu', geraet: 'ofen', grad: 180, heizart: 'ober_unterhitze', nach: ['a1'],
      art: 'heiss_auf_den_teller', griffStart: 'einschieben', quelle: 'rezept'},
    {...leer, id: 'a3', kurz: kurz('Im Ofen ruhen'), schritte: [4], minuten: 10, haende: false, betreuung: 'keine',
      geraet: 'ofen', nach: ['a2'], art: 'warme_sauce_fertig', griffEnde: 'herausnehmen', quelle: 'geschaetzt'},
    {...leer, id: 'a4', kurz: kurz('Sauce kochen'), schritte: [5], minuten: 10, haende: true, betreuung: 'dauernd',
      geraet: 'herd', nach: ['a2'], art: 'warme_sauce_fertig', griffStart: 'vom_herd', empfindlich: ['sahne'],
      quelle: 'geschaetzt'},
  ]};
  assert.deepEqual(pflichtGruppen(rezept), ['sahne', 'fleisch']); // Gänseschmalz ist kein Geflügel
  const {abschnitte, fehler} = pruefeAblaufprofil(roh, rezept);
  assert.equal(fehler, undefined);
  assert.deepEqual(abschnitte.map((a) => [a.id, a.geraet, a.grad, a.griffStart, a.griffEnde]), [
    ['a1', 'herd', null, null, null],
    ['a2', 'ofen', 180, 'einschieben', null],
    ['a3', 'ofen', null, null, 'herausnehmen'],
    ['a4', 'herd', null, null, null],
  ]);
  // Ohne den Vorheiz-Schritt bleibt es verworfen: Die Prüfung verlangt jeden Schritt, der Prompt sagt, wohin er gehört.
  roh.abschnitte[1].schritte = [3];
  assert.deepEqual(pruefeAblaufprofil(roh, rezept), {fehler: 'schritt_fehlt', detail: [1]});
});

test('verlinkteRezepte: Verweise in Zutaten, mit und ohne Menge, jedes Rezept einmal', () => {
  const rezept = {ingredients: [
    '500 g #recipe:teig01:Pizzateig',
    {type: 'heading', text: '#recipe:kopf:Überschrift'},
    '#recipe:sau ce02:Tomatensauce', // Leerzeichen in der ID stammen vom Kopieren
    '100 g Mozzarella',
    '1 Portion #recipe:teig01:Pizzateig',
    {text: '2 EL #recipe:pesto3:Basilikum-Pesto'},
    '#recipe::Ohne ID',
  ]};
  assert.deepEqual(verlinkteRezepte(rezept), [
    {kennung: 'r1', recipeId: 'teig01', titel: 'Pizzateig'},
    {kennung: 'r2', recipeId: 'sauce02', titel: 'Tomatensauce'},
    {kennung: 'r3', recipeId: 'pesto3', titel: 'Basilikum-Pesto'},
  ]);
  assert.deepEqual(verlinkteRezepte({}), []);
  assert.deepEqual(verlinkteRezepte(REZEPT), []);
});

test('pflichtGruppen: bei verlinkten Rezepten zählt der Titel, nie die ID', () => {
  assert.deepEqual(pflichtGruppen({ingredients: ['200 g #recipe:abc:Lachstatar']}), ['fisch']);
  assert.deepEqual(pflichtGruppen({ingredients: ['1 #recipe:SahneHack1:Brot']}), []);
  assert.deepEqual(pflichtGruppen({ingredients: ['500 ml #recipe:f1:Fischfond']}), []); // Fond wie bisher
});

// Muster aus dem Bestand (Pizza mit verlinktem Teig und verlinkter Sauce), mit eigenem Rezepttext.
const PIZZA = {
  title: 'Pizza mit Pilzen',
  portionen: 2,
  ingredients: ['1 Portion #recipe:teig01:Pizzateig', '150 ml #recipe:sauce02:Tomatensauce', '200 g Champignons'],
  steps: [
    'Den Pizzateig nach Anleitung zubereiten.',
    'Den Backofen mit Pizzastein auf 250 °C vorheizen.',
    'Den Teig ausrollen, mit der Tomatensauce bestreichen und mit Pilzen belegen.',
    'Die Pizza 8 Minuten backen.',
  ],
};

function pizzaAntwort() {
  const leer = {grad: null, heizart: null, griffStart: null, griffEnde: null, empfindlich: [], heissServiert: false, schneiden: false};
  return {abschnitte: [
    {...leer, id: 'a1', kurz: kurz('Pizza belegen'), schritte: [1, 3], minuten: 10, haende: true,
      betreuung: 'dauernd', geraet: 'keins', nach: [], rezepte: ['r1', 'r2', 'r1'], art: 'heiss_auf_den_teller',
      quelle: 'geschaetzt'},
    {...leer, id: 'a2', kurz: kurz('Pizza backen'), schritte: [2, 4], minuten: 8, haende: false,
      betreuung: 'dauernd', geraet: 'ofen', grad: 250, heizart: 'ober_unterhitze', nach: ['a1'], rezepte: [],
      art: 'heiss_auf_den_teller', griffStart: 'einschieben', griffEnde: 'herausnehmen', quelle: 'rezept'},
  ]};
}

test('pruefeAblaufprofil: verlinkte Rezepte stehen als recipeId beim Abschnitt, der sie braucht', () => {
  const {abschnitte, fehler} = pruefeAblaufprofil(pizzaAntwort(), PIZZA);
  assert.equal(fehler, undefined);
  assert.deepEqual(abschnitte.map((a) => [a.id, a.rezepte]), [['a1', ['teig01', 'sauce02']], ['a2', []]]);

  // Bestätigen prüft den gespeicherten Teil erneut: dann mit recipeIds, Kennungen gelten nicht mehr.
  assert.deepEqual(pruefeAblaufprofil({abschnitte}, PIZZA, {gespeichert: true}), {abschnitte});
  assert.deepEqual(pruefeAblaufprofil(pizzaAntwort(), PIZZA, {gespeichert: true}), {fehler: 'rezepte', detail: ['a1', 'r1']});
});

test('pruefeAblaufprofil: fehlende, unbekannte oder rohe Verweise auf Rezepte werden verworfen', () => {
  const mit = (aenderung) => {
    const roh = pizzaAntwort();
    Object.assign(roh.abschnitte[0], aenderung);
    return roh;
  };
  const ohneFeld = pizzaAntwort();
  delete ohneFeld.abschnitte[1].rezepte;
  assert.deepEqual(pruefeAblaufprofil(mit({rezepte: ['r1']}), PIZZA), {fehler: 'rezept_fehlt', detail: ['Tomatensauce']});
  assert.deepEqual(pruefeAblaufprofil(mit({rezepte: []}), PIZZA), {fehler: 'rezept_fehlt', detail: ['Pizzateig', 'Tomatensauce']});
  assert.deepEqual(pruefeAblaufprofil(mit({rezepte: ['r1', 'r9']}), PIZZA), {fehler: 'rezepte', detail: ['a1', 'r9']});
  assert.deepEqual(pruefeAblaufprofil(mit({rezepte: ['teig01', 'r2']}), PIZZA), {fehler: 'rezepte', detail: ['a1', 'teig01']});
  assert.deepEqual(pruefeAblaufprofil(mit({rezepte: [1]}), PIZZA), {fehler: 'rezepte', detail: ['a1', '1']});
  assert.deepEqual(pruefeAblaufprofil(mit({rezepte: 'r1'}), PIZZA), {fehler: 'rezepte', detail: ['a1']});
  assert.deepEqual(pruefeAblaufprofil(ohneFeld, PIZZA), {fehler: 'rezepte', detail: ['a2']});
  // Ohne verlinkte Rezepte gibt es keine Kennung.
  const roh = antwort();
  roh.abschnitte[0].rezepte = ['r1'];
  assert.deepEqual(pruefeAblaufprofil(roh, REZEPT), {fehler: 'rezepte', detail: ['mari', 'r1']});
});

test('Prompt: verlinkte Rezepte mit Kennung statt ID, vollständig auch bei langer Zutatenliste', () => {
  const prompt = baueAblaufprofilPrompt(PIZZA);
  const daten = JSON.parse(prompt.split('REZEPT:\n')[1]);
  assert.deepEqual(daten.zutaten, [
    '1 Portion Pizzateig (eigenes Rezept r1)', '150 ml Tomatensauce (eigenes Rezept r2)', '200 g Champignons',
  ]);
  assert.deepEqual(daten.eigeneRezepte, [{kennung: 'r1', titel: 'Pizzateig'}, {kennung: 'r2', titel: 'Tomatensauce'}]);
  assert.doesNotMatch(prompt, /teig01|sauce02|#recipe/);
  assert.match(prompt, /Rechne seine Zeit nirgends mit/);
  assert.match(prompt, /gehört in "schritte" des ersten Abschnitts, der dessen Ergebnis verwendet, und verlängert ihn nicht/);
  assert.match(prompt, /"rezepte": die Kennungen aus "eigeneRezepte"/);
  assert.match(prompt, /\n\nEigene Rezepte: .*Kühlen oder Ruhen.*\n\nDie Rezeptdaten unten/);
  assert.doesNotMatch(prompt, /immer leer/);

  const lang = {...PIZZA, ingredients: [...Array.from({length: 85}, (_, i) => `${i + 1} g Zutat`), '#recipe:spaet9:Kräuteröl']};
  const langDaten = JSON.parse(baueAblaufprofilPrompt(lang).split('REZEPT:\n')[1]);
  assert.equal(langDaten.zutaten.length, 80);
  assert.deepEqual(langDaten.eigeneRezepte, [{kennung: 'r1', titel: 'Kräuteröl'}]);
});

test('pruefeAblaufprofil: ein Abschnitt im Kühlschrank hat keine Hände', () => {
  const roh = antwort();
  Object.assign(roh.abschnitte[0], {haende: true, betreuung: 'dauernd'});
  assert.deepEqual(pruefeAblaufprofil(roh, REZEPT), {fehler: 'kuehlschrank', detail: ['mari']});
  // Mit Händen ohne Kühlschrank bleibt erlaubt, ebenso der Kühlschrank ohne Hände.
  Object.assign(roh.abschnitte[0], {geraet: 'keins'});
  assert.equal(pruefeAblaufprofil(roh, REZEPT).fehler, undefined);
  // Vorbereiten und Kühlen als zwei Abschnitte, wie der Prompt es verlangt
  const getrennt = antwort();
  getrennt.abschnitte.push({...getrennt.abschnitte[0], id: 'wuerzen', kurz: kurz('Hähnchen würzen'), minuten: 5, haende: true, geraet: 'keins'});
  getrennt.abschnitte[0].nach = ['wuerzen'];
  assert.equal(pruefeAblaufprofil(getrennt, REZEPT).fehler, undefined);
  assert.equal(pruefeAblaufprofil(antwort(), REZEPT).fehler, undefined);
});

/** Größte genannte Zeit, gleich auf welchen Schritt sie sich bezieht. */
const genannteMinuten = (text) => Math.max(...Object.values(genannteZeiten(text)));

test('genannteZeiten: größte Angabe, Spanne ab ihrem Anfang, über Nacht, ohne Rückverweis', () => {
  assert.equal(UEBER_NACHT_MINUTEN, 360);
  const faelle = [
    ['Hähnchen 30 Minuten marinieren.', 30],
    ['Im Ofen 40–45 Minuten garen.', 40],
    ['25 Minuten backen, nach 15 Minuten wenden.', 25],
    ['3-4 Minuten pro Seite braten.', 3],
    ['Mindestens 2 Std. kaltstellen.', 120],
    ['1 Std. 30 Min. schmoren.', 60],
    ['Den Rehrücken einlegen und über Nacht im Kühlschrank marinieren.', 360],
    ['Ueber Nacht ziehen lassen.', 360],
    ['Mindestens vier Stunden oder über Nacht kaltstellen.', 360], // „vier Stunden“ zählt, über Nacht ist mehr
    ['Mindestens 12 Stunden (oder eine ganze Nacht) kühlen.', 720],
    ['Optional: am Abend ansetzen und nach den 3 Stunden den Ofen ausschalten.', 0],
    ['Hole die Pizza nach ca. 2 Minuten aus dem Ofen.', 2],
    ['Bei 180 Grad backen, bis er goldbraun ist.', 0],
    ['72 Stunden reifen lassen.', 2880],
  ];
  for (const [text, minuten] of faelle) assert.equal(genannteMinuten(text), minuten, text);
});

test('genannteZeiten: Zeiten in Worten wie im Bestand, Zahlwörter nur vor einer Einheit', () => {
  const faelle = [
    ['Acht Minuten köcheln lassen.', 8],
    ['Für mindestens eine Stunde ins Gefrierfach legen.', 60],
    ['Mit Folie bedeckt für zwei Stunden kaltstellen.', 120],
    ['Für drei bis vier Minuten von beiden Seiten anbraten.', 3],
    ['Die Teiglinge für ein bis zwei Stunden gehen lassen.', 60],
    ['Die Zutaten für mindestens sechs Stunden kochen.', 360],
    ['Fünfzehn Minuten backen.', 15],
    ['Zwölf Minuten garen.', 12],
    ['Eine halbe Stunde ruhen lassen.', 30],
    ['Nach einer halben Stunde umrühren und weitere anderthalb Stunden schmoren.', 90],
    ['Eine Viertelstunde ziehen lassen, dann eine Dreiviertelstunde backen.', 45],
    ['Im Ofen (je Kilogramm eine Stunde) braten, alle 30 Minuten übergießen, nach ca. 2 Stunden wenden.', 120],
    // Ein Zahlwort ohne Einheit ist keine Zeit, auch nicht als Artikel
    ['Ein Ei unterrühren und eine Prise Salz zugeben.', 0],
    ['Einen Moment warten.', 0],
    ['Einige Minuten ziehen lassen.', 0],
    ['Ständig rühren, keine Minute aus den Augen lassen.', 0], // „eine“ steckt in „keine“
    ['Den Teig zwei- bis dreimal falten.', 0],
    // Rückverweis bleibt ausgenommen, auch in Worten
    ['Nach den drei Stunden den Ofen ausschalten.', 0],
  ];
  for (const [text, minuten] of faelle) assert.equal(genannteMinuten(text), minuten, text);
  // Auch die Quelle „rezept“ erkennt die Worte jetzt
  assert.deepEqual(zeitenImText('zwei bis drei Stunden gehen lassen'), [{von: 120, bis: 180}]);
  assert.equal(minutenStehenImRezept(150, ['Lass die Croissants zwei bis drei Stunden gehen.']), true);
});

test('pruefeAblaufprofil: eine Zeit in Worten müssen die Abschnitte ebenso decken', () => {
  const rezept = {...REZEPT, steps: [...REZEPT.steps]};
  rezept.steps[1] = 'Hähnchen würzen und abgedeckt drei Stunden im Kühlschrank marinieren.';
  // Der Abschnitt „mari“ hat 30 Minuten; drei Stunden verlangen mindestens 120.
  assert.deepEqual(pruefeAblaufprofil(antwort(), rezept), {fehler: 'zeit_fehlt', detail: [1, 120, 30]});
  const roh = antwort();
  roh.abschnitte[0].minuten = 180;
  assert.equal(pruefeAblaufprofil(roh, rezept).fehler, undefined);
});

// Gekürzt nach dem Rehrücken aus dem Bestand: alles bis zur Nacht im Kühlschrank steht in Schritt 1.
const WILD = {
  title: 'Rehrücken in Rotwein',
  portionen: 4,
  ingredients: ['1,2 kg Rehrücken', 'Rotwein', '100 g Speck', '200 ml Sahne'],
  steps: [
    'Den Rehrücken enthäuten, die Marinade anrühren und das Fleisch darin über Nacht im Kühlschrank marinieren.',
    'Am nächsten Tag den Speck auslassen und den Rehrücken darin anbraten.',
    'Im Ofen bei 200 °C 35 Minuten braten.',
    'Die Marinade einkochen und mit der Sahne binden.',
  ],
};

function wildAntwort() {
  const leer = {grad: null, heizart: null, griffStart: null, griffEnde: null, rezepte: [], heissServiert: false, quelle: 'geschaetzt',
    schneiden: false};
  return {abschnitte: [
    {...leer, id: 'a1', kurz: kurz('Fleisch vorbereiten'), schritte: [1], minuten: 20, haende: true, betreuung: 'dauernd',
      geraet: 'keins', nach: [], art: 'roh_vorbereitet', empfindlich: ['fleisch']},
    {...leer, id: 'a2', kurz: kurz('Über Nacht marinieren'), schritte: [1], minuten: 720, haende: false, betreuung: 'keine',
      geraet: 'kuehlschrank', nach: ['a1'], art: 'suppe_sud_oder_schmorgericht', empfindlich: ['fleisch']},
    {...leer, id: 'a3', kurz: kurz('Anbraten'), schritte: [2], minuten: 15, haende: true, betreuung: 'dauernd',
      geraet: 'herd', nach: ['a2'], art: 'warme_sauce_fertig', empfindlich: ['fleisch']},
    {...leer, id: 'a4', kurz: kurz('Im Ofen braten'), schritte: [3], minuten: 35, haende: false, betreuung: 'ab_und_zu',
      geraet: 'ofen', grad: 200, heizart: 'ober_unterhitze', nach: ['a3'], art: 'warme_sauce_fertig', empfindlich: ['fleisch'],
      quelle: 'rezept'},
    {...leer, id: 'a5', kurz: kurz('Sauce binden'), schritte: [4], minuten: 10, haende: true, betreuung: 'dauernd',
      geraet: 'herd', nach: ['a4'], art: 'warme_sauce_fertig', empfindlich: ['sahne']},
  ]};
}

test('pruefeAblaufprofil: nennt ein Schritt eine Zeit, decken seine Abschnitte mindestens zwei Drittel davon', () => {
  const {abschnitte, fehler} = pruefeAblaufprofil(wildAntwort(), WILD);
  assert.equal(fehler, undefined);
  // Die Abschnitte eines Schritts zählen zusammen: 20 + 720 für Schritt 1.
  assert.deepEqual(pruefeAblaufprofil({abschnitte}, WILD, {gespeichert: true}), {abschnitte});

  // Wie die Schätzung vom 21.12.2026: die Nacht im kurzen Abschnitt mit Händen. Ohne Kühlschrank fällt sie hier auf.
  const ohneNacht = wildAntwort();
  ohneNacht.abschnitte.splice(1, 1);
  ohneNacht.abschnitte[1].nach = ['a1'];
  assert.deepEqual(pruefeAblaufprofil(ohneNacht, WILD), {fehler: 'zeit_fehlt', detail: [1, 240, 20]});

  // Grenze: zwei Drittel von 360 Minuten für „über Nacht“ (240) und von 35 Minuten (24).
  const knapp = wildAntwort();
  knapp.abschnitte[1].minuten = 220;
  assert.equal(pruefeAblaufprofil(knapp, WILD).fehler, undefined);
  knapp.abschnitte[1].minuten = 219;
  assert.deepEqual(pruefeAblaufprofil(knapp, WILD), {fehler: 'zeit_fehlt', detail: [1, 240, 239]});
  const ofen = wildAntwort();
  ofen.abschnitte[3].minuten = 24;
  assert.equal(pruefeAblaufprofil(ofen, WILD).fehler, undefined);
  ofen.abschnitte[3].minuten = 23;
  assert.deepEqual(pruefeAblaufprofil(ofen, WILD), {fehler: 'zeit_fehlt', detail: [3, 24, 23]});
});

test('genannteZeiten: „nach X Minuten“ im ersten Satz getrennt von eigenen Zeiten', () => {
  const faelle = [
    ['Nach ca. 12 Minuten das Brot abdecken.', 0, 12],
    ['Den Fisch nach etwa zwei Minuten wenden.', 0, 2],
    ['Nach rund einer halben Stunde umrühren.', 0, 30],
    ['Nach ungefähr 10–15 Minuten herausnehmen und 5 Minuten ruhen lassen.', 5, 10],
    ['40 Minuten backen, nach 20 Minuten drehen.', 40, 20],
    // „danach“ ist eine neue Dauer, ein späterer Satz meint den eigenen Schritt, „nach den“ zählt gar nicht
    ['Danach 10 Minuten köcheln.', 10, 0],
    ['Das Brot backen. Nach 40 Minuten abdecken.', 40, 0],
    ['Nach den 3 Stunden den Ofen ausschalten.', 0, 0],
  ];
  for (const [text, eigen, nach] of faelle) assert.deepEqual(genannteZeiten(text), {eigen, nach}, text);
});

test('pruefeAblaufprofil: bei „nach X Minuten“ zählt der Schritt davor mit, wenn er wirklich davor liegt', () => {
  const rezept = {title: 'Fladenbrot', portionen: 2, ingredients: ['Mehl'], steps: [
    'Den Teig zu Fladen formen.', 'Die Fladen auf dem heißen Stein backen.', 'Nach ca. 6 Minuten vom Stein nehmen und mit Öl bestreichen.',
  ]};
  const brot = (backen, bestreichen, mehr = {}) => ({abschnitte: [
    ['a1', 1, 15, []], ['a2', 2, backen, ['a1']], ['a3', 3, bestreichen, ['a2']],
  ].map(([id, schritt, minuten, nach]) => ({
    id, kurz: kurz(id), schritte: [schritt], minuten, haende: id !== 'a2', betreuung: 'dauernd', geraet: 'keins', grad: null,
    heizart: null, nach, rezepte: [], art: 'heiss_auf_den_teller', heissServiert: false, griffStart: null, griffEnde: null, empfindlich: [],
    quelle: 'geschaetzt', schneiden: false, ...mehr[id],
  }))});
  assert.equal(pruefeAblaufprofil(brot(6, 1), rezept).fehler, undefined);
  // Die Zeit wird geprüft, nicht ignoriert: 2 + 1 Minuten decken 6 nicht, mindestens 4 sind nötig.
  assert.equal(pruefeAblaufprofil(brot(3, 1), rezept).fehler, undefined);
  assert.deepEqual(pruefeAblaufprofil(brot(2, 1), rezept), {fehler: 'zeit_fehlt', detail: [3, 4, 3]});
  // Läuft das Backen laut Ablauf nicht vorher, zählt es nicht mit.
  assert.deepEqual(pruefeAblaufprofil(brot(6, 1, {a3: {nach: ['a1']}}), rezept), {fehler: 'zeit_fehlt', detail: [3, 4, 1]});
  // Mittelbar davor reicht, und nur der Schritt direkt davor zählt (die 15 Minuten Formen helfen nicht).
  const mittelbar = brot(6, 1, {a3: {nach: ['a4']}});
  mittelbar.abschnitte.push({...mittelbar.abschnitte[0], id: 'a4', minuten: 1, nach: ['a2']});
  assert.equal(pruefeAblaufprofil(mittelbar, rezept).fehler, undefined);
  // Eine eigene Dauer im selben Schritt decken weiter nur die eigenen Abschnitte.
  const ruhen = {...rezept, steps: [...rezept.steps.slice(0, 2), 'Nach ca. 6 Minuten vom Stein nehmen und 30 Minuten ruhen lassen.']};
  assert.deepEqual(pruefeAblaufprofil(brot(40, 5), ruhen), {fehler: 'zeit_fehlt', detail: [3, 20, 5]});
  assert.equal(pruefeAblaufprofil(brot(6, 30), ruhen).fehler, undefined);
});

test('pruefeAblaufprofil: Zeiten in Schritten, die ein verlinktes Rezept nennen, prüft die Zeitregel nicht', () => {
  const pizza = {...PIZZA, steps: [...PIZZA.steps]};
  pizza.steps[0] = 'Den Pizzateig nach Anleitung zubereiten und 24 Stunden reifen lassen.';
  assert.equal(pruefeAblaufprofil(pizzaAntwort(), pizza).fehler, undefined);
  // Ein eigener Schritt mit Zeit wird weiter geprüft: Schritt 4 nennt 8 Minuten.
  const roh = pizzaAntwort();
  roh.abschnitte[1].minuten = 5;
  assert.deepEqual(pruefeAblaufprofil(roh, pizza), {fehler: 'zeit_fehlt', detail: [4, 6, 5]});
});

test('pruefeAblaufprofil: Rezept ohne Zeitangaben ergibt nur Schätzungen', () => {
  const ohneZeiten = {...REZEPT, steps: ['Hähnchen würzen.', 'Im Ofen garen.', 'Sahne einkochen.']};
  const {abschnitte} = pruefeAblaufprofil(antwort(), ohneZeiten);
  assert.deepEqual(abschnitte.map((a) => a.quelle), ['geschaetzt', 'geschaetzt', 'geschaetzt']);
});

test('hatFehlversuch: nur für denselben Inhalt und dieselbe Schema-Version', () => {
  const hash = ablaufInputHash(REZEPT);
  const versuch = {inputHash: hash, schemaVersion: SCHEMA_VERSION, fehler: 'nach'};
  assert.equal(hatFehlversuch({fehlversuch: versuch}, hash), true);
  assert.equal(hatFehlversuch({fehlversuch: versuch}, 'anderer'), false);
  assert.equal(hatFehlversuch({fehlversuch: {...versuch, schemaVersion: SCHEMA_VERSION + 1}}, hash), false);
  assert.equal(hatFehlversuch({fehlversuch: null}, hash), false);
  assert.equal(hatFehlversuch(undefined, hash), false);
});

const geraeteAus = (...steps) => verlangteGeraete({steps});

test('verlangteGeraete: Grill und Pizzaofen nur, wenn ein Schritt sie eindeutig nennt', () => {
  assert.deepEqual(geraeteAus('Im gut vorgeheizten Pizzaofen backen.'), ['pizzaofen']);
  for (const schritt of [
    'Die Spieße auf dem Grill rundum bräunen.',
    'Auf den heißen Grill legen und 3 Minuten grillen.',
    'Den Grill für direkte und indirekte Hitze einrichten.',
    'Vom Grill nehmen und ruhen lassen.',
    'Den Gasgrill auf 200 °C vorheizen.',
    'Über glühender Holzkohle garen.',
  ]) assert.deepEqual(geraeteAus(schritt), ['grill'], schritt);
  assert.deepEqual(geraeteAus('Gemüse auf dem Grill rösten.', 'Die Pizza im Pizzaofen backen.'), ['grill', 'pizzaofen']);
  // Die Grillfunktion gehört zum Backofen, und wer die Wahl lässt, verlangt nichts.
  for (const schritt of [
    'Den Backofen auf 250 °C (Grill) vorheizen.',
    'Den Ofen auf Grill stellen und 5 Minuten überbacken.',
    'Unter dem Grill goldbraun werden lassen.',
    'Die letzten Minuten den Grill dazuschalten.',
    'Mit der Grillfunktion im Ofen knusprig werden lassen.',
    'Auf dem Grillrost auf mittlerer Schiene backen.',
    'Gegrillte Paprika in Streifen schneiden.',
    'Im Pizzaofen oder im Backofen bei 250 °C backen.',
    'Auf dem Pizzastein backen.',
  ]) assert.deepEqual(geraeteAus(schritt), [], schritt);
  // Überschriften sind keine Schritte
  assert.deepEqual(geraeteAus({type: 'heading', text: 'Auf dem Grill'}, 'Würzen.'), []);
});

const PIZZAOFEN_REZEPT = {title: 'Pizza', portionen: 1, ingredients: ['Tomaten'], steps: ['Teig belegen.', 'Im Pizzaofen backen, dabei drehen.']};
const grillAntwort = (backen) => ({
  abschnitte: [['belegen', 1, {}], ['backen', 2, {nach: ['belegen'], ...backen}]].map(([id, schritt, mehr]) => ({
    id, kurz: kurz(id), schritte: [schritt], minuten: 2, haende: true, betreuung: 'dauernd', geraet: 'keins', grad: null, heizart: null,
    nach: [], rezepte: [], art: 'heiss_auf_den_teller', heissServiert: false, griffStart: null, griffEnde: null, empfindlich: [], quelle: 'geschaetzt',
    schneiden: false, ...mehr,
  })),
});

test('pruefeAblaufprofil: Grill und Pizzaofen sind eigene Geräte, ohne Grad und Heizart', () => {
  const {abschnitte, fehler} = pruefeAblaufprofil(grillAntwort({geraet: 'pizzaofen', grad: 430, heizart: 'ober_unterhitze'}), PIZZAOFEN_REZEPT);
  assert.equal(fehler, undefined);
  assert.deepEqual([abschnitte[1].geraet, abschnitte[1].grad, abschnitte[1].heizart], ['pizzaofen', null, null]);
  const grillen = {...PIZZAOFEN_REZEPT, steps: ['Vorbereiten.', 'Auf dem Grill garen.']};
  assert.equal(pruefeAblaufprofil(grillAntwort({geraet: 'grill'}), grillen).fehler, undefined);
});

test('pruefeAblaufprofil: nennt das Rezept Grill oder Pizzaofen, muss ein Abschnitt darauf stehen', () => {
  const imOfen = grillAntwort({geraet: 'ofen', grad: 300, heizart: 'ober_unterhitze'});
  assert.deepEqual(pruefeAblaufprofil(imOfen, PIZZAOFEN_REZEPT), {fehler: 'geraet_fehlt', detail: ['pizzaofen']});
  // Auch eine gespeicherte Bestätigung besteht dann nicht mehr; „Ablaufprofile nachtragen“ nennt sie zum Ansehen.
  const ohneOfen = {...PIZZAOFEN_REZEPT, steps: ['Teig belegen.', 'Im Backofen backen.']};
  const {abschnitte} = pruefeAblaufprofil(imOfen, ohneOfen);
  assert.equal(pruefeAblaufprofil({abschnitte}, PIZZAOFEN_REZEPT, {gespeichert: true}).fehler, 'geraet_fehlt');
  assert.deepEqual(pruefeAblaufprofil({abschnitte}, ohneOfen, {gespeichert: true}), {abschnitte});
});

test('Prompt: Rezeptdaten als JSON, Schritte mit den Nummern, die die Prüfung erwartet', () => {
  const prompt = baueAblaufprofilPrompt(REZEPT);
  const daten = JSON.parse(prompt.split('REZEPT:\n')[1]);
  assert.deepEqual(daten, {
    titel: 'Ofenhähnchen mit Rahmsauce',
    portionen: 2,
    zutaten: ['500 g Hähnchenschenkel', 'Sauce:', '200 ml Sahne', '1 EL Sojasauce'],
    zubereitung: [
      {ueberschrift: 'Vorbereiten'},
      {nr: 1, text: 'Hähnchen würzen und abgedeckt 30 Minuten im Kühlschrank marinieren.'},
      {ueberschrift: 'Garen'},
      {nr: 2, text: 'Im Ofen bei 200 °C Ober-/Unterhitze 40–45 Minuten garen.'},
      {nr: 3, text: 'Sahne aufkochen und 5 Min. einkochen lassen.'},
    ],
  });
  assert.deepEqual(daten.zubereitung.filter((e) => e.nr).map((e) => e.nr), nummerierteSchritte(REZEPT).map((s) => s.nr));
  assert.match(prompt, /Vorheizen ist kein eigener Abschnitt: Ein Schritt, der nur das Vorheizen nennt, gehört in "schritte" des ersten Abschnitts im Ofen/);
  assert.match(prompt, /Dasselbe gilt für Grill und Pizzaofen\./);
  assert.match(prompt, /grill \(ein eigener Grill, .* nie die Grillfunktion des Backofens\), pizzaofen \(nur, wenn das Rezept einen Pizzaofen nennt\)/);
  assert.match(prompt, /ausgeschalteten Ofen .* geraet ofen, grad null und heizart null/);
  assert.match(prompt, /je höchstens 40 Zeichen/); // Ziel im Prompt, die Prüfung lässt bis 60 durch
  assert.match(prompt, /Ein Abschnitt im Kühlschrank hat immer haende false; das Vorbereiten davor .* ist ein eigener Abschnitt mit Händen/);
  assert.match(prompt, /Nennt ein Schritt eine Zeit, dauern die Abschnitte, in deren "schritte" er steht, zusammen mindestens so lange; "über Nacht" heißt mindestens 360 Minuten/);
  // Arbeit und Garen getrennt, auch was in der Zutatenliste steht; ein Handgriff ist kein Abschnitt (Paket A, 25.12.2026)
  assert.match(prompt, /ist erst "Parmesan reiben und auslegen" \(mit Händen\), dann "Parmesanchips backen" \(ohne Hände\)/);
  assert.match(prompt, /Kein eigener Abschnitt ist nur ein Handgriff von höchstens einer Minute an etwas Fertigem: einschieben, herausnehmen/);
  assert.match(prompt, /nur als schon geschnitten, gehackt, gerieben oder zerrupft \("1 Zwiebel, gewürfelt", "mit zerrupftem Mozzarella belegen"\), macht das trotzdem jemand/);
  assert.match(prompt, /Beim Schneiden, Reiben und Zerrupfen nennt er auch die Zutaten/);
  assert.match(prompt, /ab_und_zu \(ab und zu umrühren, wenden oder nachsehen: köcheln, einkochen, reduzieren/);
  assert.match(prompt, /Im Ofen ist es nie dauernd, außer beim Überbacken und beim Schichtkuchen/);
  assert.match(prompt, /- "schneiden": true, wenn die Arbeit hauptsächlich mit Messer, Schäler, Reibe, Presse oder den Fingern am Brett geschieht/);
  // Arbeit und Warten getrennt, Kühlzeit realistisch, Ofen aus nie 0 (22.12.2026)
  assert.match(prompt, /"Creme rühren und kaltstellen" ist erst ein Abschnitt mit Händen \(Creme rühren\), danach einer ohne Hände/);
  assert.match(prompt, /Genauso trennst du Arbeit vom Ruhen, Gehen, Abkühlen, Gefrieren und Marinieren, egal auf welchem Gerät/);
  assert.match(prompt, /Kühl-, Geh- oder Ruhezeit ohne Angabe .* bekommt eine realistische Dauer/);
  assert.match(prompt, /Ofen aus heißt immer grad null, nie 0/);
  assert.match(prompt, /bei niedriger Temperatur warm \(etwa 50 °C\), ist er an: grad wie im Rezept/);
  // Ohne verlinkte Rezepte nichts dazu: Der Absatz („weder … Kühlen oder Ruhen“) soll keine Wartezeit kosten.
  assert.match(prompt, /- "rezepte": immer leer \(\[\]\)\./);
  assert.doesNotMatch(prompt, /eigene(?:s|n)? Rezept|eigeneRezepte|Kühlen oder Ruhen/);
  assert.doesNotMatch(prompt, /Guten Appetit/); // Signatur nicht
  const lang = baueAblaufprofilPrompt({title: 'X', steps: ['a'.repeat(2000)]});
  assert.match(lang, /"text":"a{1500}…"/);
});

test('Antwortschema: dieselben Listen und Felder in derselben Reihenfolge wie die geprüfte Ausgabe', () => {
  const abschnitt = ABLAUFPROFIL_RESPONSE_SCHEMA.properties.abschnitte.items;
  const {abschnitte} = pruefeAblaufprofil(antwort(), REZEPT);
  // Diese Felder leitet der Code ab: Stufe und heissWeiter aus der Art des Ergebnisses, die anderen beiden aus der Stufe.
  const abgeleitet = ['stufe', 'heissWeiter', 'wartetHoechstens', 'vorab'];
  const nurKi = ['ergebnis', 'art', 'heissServiert'];
  const felder = abschnitt.propertyOrdering;
  assert.deepEqual(felder.filter((feld) => !nurKi.includes(feld)), Object.keys(abschnitte[0]).filter((feld) => !abgeleitet.includes(feld)));
  assert.deepEqual(felder.filter((feld) => nurKi.includes(feld)), nurKi); // erst benennen, dann einordnen
  for (const feld of nurKi) assert.equal(feld in abschnitte[0], false, feld); // gespeichert wird nur die Stufe
  assert.deepEqual(abschnitt.required, felder);
  assert.deepEqual(Object.keys(abschnitt.properties), felder);
  assert.deepEqual(abschnitt.properties.betreuung.enum, BETREUUNG);
  assert.deepEqual(abschnitt.properties.geraet.enum, GERAETE);
  assert.deepEqual(abschnitt.properties.heizart.enum, HEIZARTEN);
  assert.equal(abschnitt.properties.heizart.nullable, true);
  assert.deepEqual(abschnitt.properties.art.enum, Object.keys(ERGEBNIS_ARTEN));
  assert.deepEqual(abschnitt.properties.griffStart.enum, GRIFFE);
  assert.deepEqual(abschnitt.properties.griffEnde.enum, GRIFFE);
  assert.deepEqual(abschnitt.properties.empfindlich.items.enum, KI_GRUPPEN);
  assert.deepEqual(EMPFINDLICH.filter((gruppe) => !KI_GRUPPEN.includes(gruppe)), ['raeucherfisch']);
  assert.deepEqual(abschnitt.properties.quelle.enum, QUELLEN);
  assert.deepEqual(abschnitt.properties.kurz.required, ['de', 'en', 'fr']);
});

// --- Wartestufen (22.12.2026) ---

test('Prompt: fragt nach der Art des Ergebnisses statt nach Minuten, ohne das Beispiel „geschnittenes Gemüse 60“', () => {
  const prompt = baueAblaufprofilPrompt(REZEPT);
  assert.doesNotMatch(prompt, /wartetHoechstens|"vorab"|Gemüse 60/);
  assert.doesNotMatch(prompt, /"stufe"|"heissWeiter"/); // die setzt der Code
  for (const [art, {text}] of Object.entries(ERGEBNIS_ARTEN)) assert.ok(prompt.includes(`\n  ${art}: ${text}\n`), art);
  assert.match(prompt, /- "heissServiert": true, wenn/);
  assert.match(prompt, /fleisch \(Rind, Schwein, Kalb, Lamm, Wild/);
});

test('pflichtGruppen: Fleisch am Stück ja, Schinken, Speck, Brühe, Fett und Knochen nein, bei Gespeichertem nie', () => {
  const gruppen = (...ingredients) => pflichtGruppen({ingredients});
  for (const zeile of [
    '250 g Rinderfilet', '800 g Schweinefilet', '1,2 kg Rehrücken', '900 g Rindfleisch', '1,4 kg Schweineschulter',
    '1 Lammkeule', '4 Kalbsschnitzel', '2 Rumpsteaks', '1 Entrecôte', '1 kg Tafelspitz', '4 Rouladen', '600 g Hirschgulasch',
    '4 Lammlachse', // kein Fisch
    '2 Portionen #recipe:tatar1:Rindertatar',
  ]) assert.deepEqual(gruppen(zeile), ['fleisch'], zeile);
  for (const zeile of [
    '4 Scheiben Parmaschinken', '100 g Speck', '8 Scheiben Salami', '500 ml Rinderbrühe', '100 ml Wildfond', '1 EL Wildgewürz',
    '2 EL Schweinefett', '1,4 kg Schweinenackenknochen', '2 Schweinefüße', 'Öl zum Braten', '150 g Toastbrot (ohne Rinde)',
    '200 g Wildkräuter', '100 g Kalbsleberwurst',
  ]) assert.deepEqual(gruppen(zeile), [], zeile);
  assert.deepEqual(pflichtGruppen({ingredients: ['250 g Rinderfilet', '200 ml Sahne']}, {gespeichert: true}), ['sahne']);
});

test('pruefeAblaufprofil: Fleisch in den Zutaten braucht eine neue Antwort, ein gespeicherter Ablauf bleibt ohne gültig', () => {
  const ohne = wildAntwort();
  ohne.abschnitte.forEach((abschnitt) => {
    abschnitt.empfindlich = abschnitt.empfindlich.filter((gruppe) => gruppe !== 'fleisch');
  });
  assert.deepEqual(pruefeAblaufprofil(ohne, WILD), {fehler: 'gruppe_fehlt', detail: ['fleisch']});
  // Selbst gewolftes Fleisch nennt die KI Hackfleisch, zu Recht: die strengere Gruppe. Steht Hackfleisch daneben in der Zutatenliste, fehlt das
  // Fleisch am Stück wirklich.
  const gewolft = structuredClone(ohne);
  gewolft.abschnitte[0].empfindlich.push('hackfleisch');
  assert.equal(pruefeAblaufprofil(gewolft, WILD).fehler, undefined);
  assert.deepEqual(pruefeAblaufprofil(gewolft, {...WILD, ingredients: [...WILD.ingredients, '200 g Hackfleisch']}),
      {fehler: 'gruppe_fehlt', detail: ['fleisch']});
  // Ein Ablauf von vor den Stufen: weder Stufe noch Fleisch. Er bleibt gültig und bekommt nichts dazu.
  const alt = ohne.abschnitte.map(({art: _art, heissServiert: _heiss, ...abschnitt}) => ({...abschnitt, wartetHoechstens: 60, vorab: false}));
  const {abschnitte, fehler} = pruefeAblaufprofil({abschnitte: alt}, WILD, {gespeichert: true});
  assert.equal(fehler, undefined);
  assert.deepEqual(abschnitte.map((a) => ['stufe' in a, 'heissWeiter' in a, a.wartetHoechstens, a.empfindlich]), [
    [false, false, 60, []], [false, false, 60, []], [false, false, 60, []], [false, false, 60, []], [false, false, 60, ['sahne']],
  ]);
});

// Eine Art je Stufe, damit die Tests sagen können, was die KI meint
const ART_FUER = {
  sofort: 'heiss_auf_den_teller', kurz: 'warme_sauce_fertig', kuehl: 'roh_vorbereitet', vortag: 'dressing_oder_marinade', haltbar: 'trocken',
};
// Kette aus Abschnitten mit eigenem Text; `mehr` je Abschnitt: geraet, empfindlich, art (oder kurz stufe), heissServiert
const kette = (rezept, ...mehr) => pruefeAblaufprofil({abschnitte: mehr.map(({stufe = 'haltbar', ...abschnitt}, index) => ({
  id: `a${index + 1}`, kurz: kurz(abschnitt.name || 'Arbeit'), schritte: [index + 1], minuten: 5, haende: abschnitt.geraet !== 'kuehlschrank',
  betreuung: 'dauernd', geraet: 'keins', grad: null, heizart: null, nach: index ? [`a${index}`] : [], rezepte: [], art: ART_FUER[stufe],
  heissServiert: false, griffStart: null, griffEnde: null, empfindlich: [], quelle: 'geschaetzt', schneiden: false, ...abschnitt,
}))}, rezept);
const mitSchritten = (ingredients, ...steps) => ({title: 'Test', portionen: 4, ingredients, steps});
const stufen = (ergebnis) => ergebnis.abschnitte.map((a) => a.stufe);

test('Stufen: Rohes darf nie länger warten, als der Code erlaubt', () => {
  // Roh gegessen (Tatar): nie bis zum nächsten Tag, auch wenn die KI es für haltbar hält
  const tatar = mitSchritten(['250 g Rinderfilet', '1 Eigelb'], 'Würfeln.', 'Vermengen.');
  assert.deepEqual(stufen(kette(tatar, {empfindlich: ['fleisch']}, {empfindlich: ['fleisch', 'ei'], stufe: 'vortag'})), ['kuehl', 'kuehl']);
  const ceviche = mitSchritten(['300 g Kabeljaufilet'], 'Würfeln.', 'Marinieren.');
  assert.deepEqual(stufen(kette(ceviche, {empfindlich: ['fisch']}, {stufe: 'vortag'})), ['kuehl', 'kuehl']); // steckt weiter im Ergebnis
  // Rohes Hack nie am Vortag, auch wenn es später gart
  const frikadellen = mitSchritten(['500 g Rinderhack'], 'Mischen.', 'Braten.');
  assert.deepEqual(stufen(kette(frikadellen, {empfindlich: ['hackfleisch'], stufe: 'vortag'}, {geraet: 'herd', empfindlich: ['hackfleisch'], stufe: 'kuehl'})),
      ['kuehl', 'kuehl']);
  // Was später gart, darf mariniert bis zum nächsten Tag warten, haltbar ist es nie
  const reh = mitSchritten(['1 kg Rehrücken'], 'Einlegen.', 'Kalt stellen.', 'Braten.');
  assert.deepEqual(stufen(kette(reh, {empfindlich: ['fleisch']}, {geraet: 'kuehlschrank', empfindlich: ['fleisch']}, {geraet: 'herd', empfindlich: ['fleisch'], stufe: 'sofort'})),
      ['vortag', 'vortag', 'sofort']);
  // Rohes Ei und Sahne gehören in den Kühlschrank; kürzere Stufen der KI bleiben
  const mousse = mitSchritten(['3 Eier', '200 ml Sahne'], 'Eier schlagen.', 'Sahne unterheben.');
  assert.deepEqual(stufen(kette(mousse, {empfindlich: ['ei'], stufe: 'sofort'}, {empfindlich: ['ei', 'sahne']})), ['sofort', 'vortag']);
});

test('Stufen: haltbar nur, was erkennbar trocken oder stark gezuckert ist; alles andere gehört in den Kühlschrank', () => {
  const rezept = mitSchritten(['Zutat'], 'Arbeiten.', 'Weiter.');
  const eine = (name) => stufen(kette(rezept, {name}, {name}))[1];
  for (const name of [
    'Suppe kochen', 'Rotkohl köcheln', 'Pudding auskühlen lassen', 'Lasagne backen', 'Kartoffeln kochen', 'Gemüse schneiden',
    'Zwiebeln karamellisieren', 'Karamellsauce kochen', 'Käsekuchen backen', 'Brot belegen', 'Alles vorbereiten',
  ]) assert.equal(eine(name), 'vortag', name);
  for (const name of [
    'Karamell kochen', 'Orangensirup einkochen', 'Nüsse hacken', 'Lebkuchen zerkleinern', 'Chips vom Blech nehmen',
    'Kartoffelchips frittieren', 'Kürbiskerne rösten', 'Kuchen backen', 'Form fetten',
  ]) assert.equal(eine(name), 'haltbar', name);
  // Sagt der Kurztext nichts, entscheidet der Rezeptschritt.
  const karamell = mitSchritten(['Zucker'], 'Alles köcheln.', 'Das Karamell auskühlen lassen und abfüllen.');
  assert.deepEqual(stufen(kette(karamell, {name: 'Köcheln', geraet: 'herd'}, {name: 'Reduzieren und abkühlen', geraet: 'herd'})), ['vortag', 'haltbar']);
  const kuerbis = mitSchritten(['Kürbis'], 'Den Kürbis garen.', 'Den Kürbis mit Sirup glasieren.');
  assert.deepEqual(stufen(kette(kuerbis, {}, {})), ['vortag', 'vortag']);
  // Mit feuchter Füllung aus einem früheren Abschnitt oder aus dem Kühlschrank gehört auch Gebäck gekühlt
  assert.deepEqual(stufen(kette(rezept, {name: 'Buttercreme rühren'}, {name: 'Kuchen bestreuen'})), ['vortag', 'vortag']);
  assert.deepEqual(stufen(kette(rezept, {name: 'Füllung mischen'}, {name: 'Kekse backen', geraet: 'ofen', grad: 180, heizart: 'umluft'})), ['vortag', 'vortag']);
  assert.deepEqual(stufen(kette(rezept, {name: 'Kuchen backen'}, {name: 'Kuchen kühlen', geraet: 'kuehlschrank'})), ['haltbar', 'vortag']);
  assert.deepEqual(stufen(kette(rezept, {name: 'Nüsse hacken'}, {name: 'Pudding kochen'})), ['haltbar', 'vortag']); // nur, was danach kommt
  // Milch oder Sahne im Belag heißt Kühlschrank, auch wenn der Kurztext sie nicht nennt; Milch im Teig nicht
  const gebacken = (name, empfindlich) => stufen(kette(rezept, {name, empfindlich}, {name: 'Kuchen backen', geraet: 'ofen', grad: 180, heizart: 'umluft'}))[1];
  assert.equal(gebacken('Belag vorbereiten', ['ei', 'sahne']), 'vortag');
  assert.equal(gebacken('Teig und Guss anrühren', ['ei', 'sahne']), 'vortag');
  assert.equal(gebacken('Alles verquirlen', ['ei', 'sahne']), 'vortag'); // im Zweifel gekühlt
  assert.equal(gebacken('Rührteig zubereiten', ['ei', 'sahne']), 'haltbar');
  assert.equal(gebacken('Zopf bestreichen', ['ei', 'sahne']), 'haltbar');
  assert.equal(gebacken('Belag vorbereiten', []), 'haltbar');
  // Eine kürzere Stufe der KI bleibt
  assert.deepEqual(stufen(kette(rezept, {name: 'Kuchen backen', stufe: 'kurz'}, {stufe: 'kuehl'})), ['kurz', 'kuehl']);
});

test('Geröstetes Brot, auch belegt, muss gleich auf den Teller, egal was die KI sagt; Brotwürfel und frisch Gebackenes nicht', () => {
  const rezept = mitSchritten(['1 Baguette'], 'Arbeiten.', 'Weiter.');
  const erster = (name, art, danach = {}) => stufen(kette(rezept, {name, art}, danach))[0];
  for (const name of [
    'Brot rösten', 'Knoblauchbrot toasten und würzen', 'Baguettescheiben anrösten', 'Toastbrötchen toasten', 'Buns anrösten', 'Brotscheiben anbraten',
    'Geröstetes Brot einreiben', 'Crostini backen', 'Bruschette anrichten', 'Crostinis belegen', 'Burger zusammenbauen', 'Toasts garnieren',
  ]) {
    assert.equal(erster(name, 'trocken'), 'sofort', name);
    assert.equal(erster(name, 'kalt_angerichtet'), 'sofort', name);
  }
  for (const name of [
    'Brot backen', 'Baguette schneiden und belegen', 'Buns backen', 'Brotwürfel rösten', 'Brotbrösel anrösten', 'Croûtons rösten', 'Toastbrot würfeln',
    'Burger-Masse mischen', 'Zwiebeln rösten',
  ]) assert.notEqual(erster(name, 'trocken'), 'sofort', name);
  // Kommt es noch einmal in den Ofen, wird es wieder knusprig.
  assert.notEqual(erster('Baguettescheiben rösten', 'trocken', {...IM_OFEN, name: 'Mit Käse überbacken', stufe: 'sofort'}), 'sofort');
});

/** Ein gespeicherter Ablauf: `mehr` überschreibt je Abschnitt, was die Prüfung aus der Antwort gemacht hat. */
const gespeichert = (rezept, ...mehr) => {
  const {abschnitte} = kette(rezept, ...mehr.map(({name, geraet}) => ({...(name ? {name} : {}), ...(geraet ? {geraet} : {})})));
  return pruefeAblaufprofil({abschnitte: abschnitte.map((abschnitt, index) => {
    const {name: _name, ...felder} = mehr[index];
    return {...abschnitt, ...felder};
  })}, rezept, {gespeichert: true});
};

test('Stufe „bereit“: 90 Minuten nur für Kaltes ohne Empfindliches, alles andere wartet wie bisher höchstens „kurz“', () => {
  const salat = mitSchritten(['Feldsalat'], 'Putzen.', 'Kühlen.', 'Anrichten.');
  const bereit = {name: 'Salat anrichten', stufe: 'bereit', wartetHoechstens: 90, vorab: false};
  const letzter = (...mehr) => {
    const {abschnitte, fehler} = gespeichert(salat, ...mehr, bereit);
    assert.equal(fehler, undefined);
    const {stufe, heissWeiter, wartetHoechstens, vorab} = abschnitte[2];
    return [stufe, heissWeiter, wartetHoechstens, vorab];
  };
  assert.deepEqual(letzter({}, {}), ['bereit', false, 90, false]);
  // Vom Herd kommt es erst über den Kühlschrank auf den Salat.
  assert.deepEqual(letzter({geraet: 'herd'}, {geraet: 'kuehlschrank'}), ['bereit', false, 90, false]);
  assert.deepEqual(letzter({geraet: 'herd'}, {}), ['kurz', false, 20, false]);
  for (const gruppe of EMPFINDLICH.filter((name) => name !== 'ei')) {
    assert.deepEqual(letzter({empfindlich: [gruppe]}, {}), ['kurz', false, 20, false], gruppe);
    assert.deepEqual(letzter({}, {empfindlich: [gruppe], geraet: 'kuehlschrank'}), ['kurz', false, 20, false], gruppe);
  }
  const mitEi = gespeichert(salat, {}, {}, {...bereit, empfindlich: ['ei']}).abschnitte[2];
  assert.deepEqual([mitEi.stufe, mitEi.wartetHoechstens], ['kurz', 0]);
});

test('Senkt der Code die Stufe eines gespeicherten Abschnitts, sinken wartetHoechstens und vorab mit; sonst bleiben sie', () => {
  const rohGegessen = mitSchritten(['Zutat'], 'Würfeln.', 'Vermengen.');
  const roh = {empfindlich: ['fleisch']};
  const werte = (mehr) => {
    const [{stufe, wartetHoechstens, vorab}] = gespeichert(rohGegessen, {...roh, ...mehr}, {...roh, stufe: 'kuehl'}).abschnitte;
    return [stufe, wartetHoechstens, vorab];
  };
  assert.deepEqual(werte({stufe: 'haltbar', wartetHoechstens: 120, vorab: true}), ['kuehl', 60, false]);
  assert.deepEqual(werte({stufe: 'haltbar', wartetHoechstens: 10, vorab: true}), ['kuehl', 10, false]); // länger wird dabei nichts
  assert.deepEqual(werte({stufe: 'kuehl', wartetHoechstens: 90, vorab: false}), ['kuehl', 90, false]);
  assert.deepEqual(werte({stufe: undefined, heissWeiter: undefined, wartetHoechstens: 90, vorab: true}), [undefined, 90, true]); // von vor den Stufen
});

test('Schneiden: steht am gespeicherten Abschnitt, nur mit Händen; ältere Abschnitte sagen dazu nichts', () => {
  const rezept = mitSchritten(['Kürbis'], 'Schneiden.', 'Kochen.', 'Anrichten.');
  const kochen = {geraet: 'herd', haende: false, betreuung: 'keine'};
  const {abschnitte} = gespeichert(rezept, {schneiden: true}, {...kochen, schneiden: true}, {schneiden: undefined});
  assert.deepEqual(abschnitte.map((a) => a.schneiden), [true, false, undefined]);
  assert.equal('schneiden' in abschnitte[2], false);
  assert.deepEqual(pruefeAblaufprofil({abschnitte}, rezept, {gespeichert: true}), {abschnitte}); // stabil beim Bestätigen
  for (const kaputt of ['ja', 1, null]) {
    assert.deepEqual(gespeichert(rezept, {}, {schneiden: kaputt}, {}), {fehler: 'schneiden', detail: ['a2']});
  }
  // Bei einer neuen Antwort legt der Code Einspruch ein: ohne Hände, am Herd oder wenn der Kurztext nur andere Arbeit nennt.
  const ja = (abschnitt) => kette(rezept, {schneiden: true, ...abschnitt}, {}, {}).abschnitte[0].schneiden;
  assert.equal(ja({name: 'Kürbis würfeln'}), true);
  assert.equal(ja({name: 'Gemüse vorbereiten'}), true);
  assert.equal(ja({name: 'Kürbis schneiden und anrichten'}), true);
  for (const abschnitt of [{name: 'Kürbis würfeln', haende: false}, {name: 'Zwiebeln schneiden', geraet: 'herd'}, {name: 'Anrichten und servieren'},
    {name: 'Teig kneten'}]) assert.equal(ja(abschnitt), false, JSON.stringify(abschnitt));
  assert.equal(kette(rezept, {name: 'Kürbis würfeln'}, {}, {}).abschnitte[0].schneiden, false); // sagt die KI nein, bleibt es dabei
});

test('Art des Ergebnisses: der Code setzt die Stufe und erkennt, ob danach noch etwas gart', () => {
  const jeArt = Object.values(ERGEBNIS_ARTEN).map(({stufe}) => stufe);
  assert.deepEqual([...new Set(jeArt)].sort(), [...STUFEN].sort());
  const rezept = mitSchritten(['Zutat'], 'Arbeiten.', 'Weiter.', 'Fertig.');
  const vorgegart = {art: 'vorgegart', geraet: 'herd'};
  // Angebraten und danach auf dem Grill: gekühlt haltbar.
  assert.deepEqual(stufen(kette(rezept, vorgegart, {stufe: 'kuehl'}, {geraet: 'grill', stufe: 'sofort'})), ['kuehl', 'kuehl', 'sofort']);
  // Gart nichts mehr, bleibt gebratenes Gemüse eine Weile warm; Gegrilltes und Fisch müssen gleich auf den Teller.
  assert.deepEqual(stufen(kette(rezept, vorgegart, {stufe: 'kuehl'}, {stufe: 'kurz'})), ['kurz', 'kuehl', 'kurz']);
  assert.deepEqual(stufen(kette(rezept, {...vorgegart, geraet: 'grill'}, {stufe: 'kuehl'}, {stufe: 'kurz'})), ['sofort', 'kuehl', 'kurz']);
  const fisch = mitSchritten(['300 g Forellenfilet'], 'Braten.', 'Anrichten.');
  assert.deepEqual(stufen(kette(fisch, {...vorgegart, empfindlich: ['fisch']}, {empfindlich: ['fisch'], stufe: 'kurz'})), ['sofort', 'kurz']);
  // Bleibt es im selben Ofen (erst 200, dann 175 Grad), gibt es dazwischen keine Pause; über den Herd dagegen schon.
  const ofen = (grad) => ({art: 'vorgegart', geraet: 'ofen', grad, heizart: 'umluft'});
  const fertig = {...ofen(175), art: 'heiss_auf_den_teller'};
  assert.deepEqual(stufen(kette(rezept, {stufe: 'kuehl'}, ofen(200), fertig)), ['kuehl', 'sofort', 'sofort']);
  assert.deepEqual(stufen(kette(rezept, ofen(200), {stufe: 'kuehl'}, fertig)), ['kuehl', 'kuehl', 'sofort']);
  // Nie erhitzt (die KI vertut sich in der Art): bleibt gekühlt
  assert.deepEqual(stufen(kette(rezept, {art: 'vorgegart'}, {stufe: 'kuehl'}, {stufe: 'kurz'})), ['kuehl', 'kuehl', 'kurz']);
  // Eine Pizza wartet nie, auch nicht halb gebacken, während jemand Spinat darauflegt; ihr vorgegarter Belag schon.
  const imPizzaofen = {geraet: 'pizzaofen', haende: false, betreuung: 'dauernd'};
  assert.deepEqual(stufen(kette(rezept, {...vorgegart, ...imPizzaofen}, {art: 'vorgegart'}, {...imPizzaofen, stufe: 'sofort'})), ['sofort', 'sofort', 'sofort']);
  assert.deepEqual(stufen(kette(rezept, vorgegart, {art: 'roher_teig_vor_dem_backen'}, {...imPizzaofen, stufe: 'sofort'})), ['kuehl', 'sofort', 'sofort']);
});

test('Fertiges Warmes, das danach nur noch warm gehalten oder gewürzt wird, gilt nicht als vorgegart und kommt nicht in den Kühlschrank', () => {
  const rezept = mitSchritten(['Zutat'], 'Garen.', 'Weiter.', 'Servieren.');
  const erster = (danach, gegart) => stufen(kette(rezept, {geraet: 'herd', art: 'vorgegart', ...gegart}, {geraet: 'herd', stufe: 'sofort', ...danach},
      {stufe: 'sofort'}))[0];
  const beilage = {art: 'beilage_gegart'};
  const ofenAus = {geraet: 'ofen', haende: false, betreuung: 'keine'};
  for (const danach of [
    {name: 'Schnitzel warmhalten', ...IM_OFEN, grad: 80}, {name: 'Im ausgeschalteten Ofen ruhen lassen', ...ofenAus}, {name: 'Würzen und abschmecken'},
    {name: 'Spargel salzen und warm stellen'},
  ]) {
    assert.equal(erster(danach), 'kurz', danach.name);
    assert.equal(erster(danach, beilage), 'kurz', danach.name);
    assert.equal(erster(danach, {empfindlich: ['fleisch']}), 'sofort', danach.name);
  }
  // Hier gart oder entsteht noch etwas, oder der Kurztext sagt es nicht: Dann bleibt es bei der Art, die die KI nennt.
  for (const name of ['Gemüse fertig garen', 'Sauce montieren und abschmecken', 'Ziehen lassen', 'Gemüse', 'Gemüse zum Warmhalten aufkochen']) {
    assert.equal(erster({name}), 'kuehl', name);
    assert.equal(erster({name}, beilage), 'kuehl', name);
  }
  // Gewürzt wird auf der Arbeitsfläche: Davor plant der Planer das Aufwärmen, also darf die Beilage in den Kühlschrank.
  assert.equal(erster({name: 'Spargel würzen', geraet: 'keins'}, beilage), 'kuehl');
  // Der Bratensatz kocht danach noch zur Sauce, die Schnitzel sind trotzdem fertig.
  const {abschnitte} = kette(rezept, {name: 'Schnitzel anbraten', geraet: 'herd', art: 'vorgegart', empfindlich: ['fleisch']},
      {name: 'Schnitzel warmhalten', ...IM_OFEN, grad: 80, stufe: 'sofort'}, {name: 'Bratensaft einkochen', geraet: 'herd', nach: ['a1'], stufe: 'kurz'});
  assert.equal(abschnitte[0].stufe, 'sofort');
});

const BLUMENKOHL = mitSchritten(['1 Blumenkohl'], 'In Röschen teilen und würzen.', 'Bei 200 °C Umluft 25 Minuten garen.', 'Mit Tahin servieren.');
const IM_OFEN = {geraet: 'ofen', grad: 200, heizart: 'umluft'};
const GAREN = {...IM_OFEN, name: 'Blumenkohl garen', minuten: 25, stufe: 'sofort'};
const geraete = ({abschnitte}) => abschnitte.map(({geraet, grad, heizart}) => [geraet, grad, heizart].filter((wert) => wert !== null).join(' '));

test('Handarbeit vor dem Backen belegt keinen Ofen, auch wenn die KI sie hineinlegt', () => {
  // Vorher heizte der Ofen schon beim Schneiden, und das Ergebnis galt als gegart: „vorgegart“ und dann im selben Ofen hieß „sofort“.
  const teilen = {...IM_OFEN, name: 'Blumenkohl teilen und würzen', art: 'vorgegart'};
  const ergebnis = kette(BLUMENKOHL, teilen, GAREN, {name: 'Anrichten', stufe: 'sofort'});
  assert.deepEqual(geraete(ergebnis), ['keins', 'ofen 200 umluft', 'keins']);
  assert.deepEqual(stufen(ergebnis), ['kuehl', 'sofort', 'sofort']);
  // Auch zwei solche Schritte nacheinander und auf Grill oder im Pizzaofen
  const vierSchritte = mitSchritten(['Mehl'], 'Kneten.', 'Belegen.', 'Backen.', 'Anrichten.');
  assert.deepEqual(geraete(kette(vierSchritte, {...IM_OFEN, name: 'Teig kneten'}, {...IM_OFEN, name: 'Teig belegen'}, {...IM_OFEN, name: 'Fladen'}, {})),
      ['keins', 'keins', 'ofen 200 umluft', 'keins']);
  for (const geraet of ['grill', 'pizzaofen']) {
    assert.deepEqual(geraete(kette(BLUMENKOHL, {name: 'Blumenkohl würzen', geraet}, {name: 'Blumenkohl', geraet, minuten: 25}, {})), ['keins', geraet, 'keins']);
  }
  // Rohes zählt dort nicht mehr als gegart: Hack darf nie bis zum nächsten Tag warten.
  const hackbraten = mitSchritten(['500 g Rinderhack'], 'Formen.', 'Garen.');
  assert.deepEqual(stufen(kette(hackbraten, {...IM_OFEN, name: 'Hackbraten formen', empfindlich: ['hackfleisch'], stufe: 'vortag'},
      {...IM_OFEN, name: 'Hackbraten garen', empfindlich: ['hackfleisch'], stufe: 'kurz'})), ['kuehl', 'kurz']);
});

test('Handarbeit vor dem Backen: Ist etwas unklar, bleibt der Ofen, wie die KI ihn setzt', () => {
  const erster = (name, danach = GAREN) => geraete(kette(BLUMENKOHL, {...IM_OFEN, name}, danach, {}))[0];
  for (const name of [
    'Röschen vorbereiten', 'Zum Backen vorbereiten', 'Form fetten, Teig verteilen und einstechen', 'Zwiebeln fein hacken und in die Form geben',
    'Rinderbraten würzen',
  ]) assert.equal(erster(name), 'keins', name);
  for (const name of [
    'Brot rösten und belegen', 'Teig formen und backen', 'Backen und stürzen', 'Braten und würzen', 'Boden zubereiten', 'Paprika häuten', 'Auflauf',
    'Teig belegen und in den Ofen geben', 'Fladen auf den heißen Stein legen', 'Alles schneiden und…',
  ]) assert.equal(erster(name), 'ofen 200 umluft', name);
  // Danach gart nichts mehr im Ofen: Das Garen steckt vielleicht in genau diesem Schritt.
  const schneiden = 'Blumenkohl schneiden';
  assert.equal(erster(schneiden, {name: 'Blumenkohl garen', geraet: 'herd', minuten: 25}), 'ofen 200 umluft');
  assert.equal(erster(schneiden, {...IM_OFEN, name: 'Blumenkohl würzen', minuten: 25}), 'ofen 200 umluft');
  assert.equal(erster(schneiden, {name: 'Nachziehen', geraet: 'ofen', haende: false, minuten: 25}), 'ofen 200 umluft'); // Ofen aus
  // Zwischendurch bestreichen: Der Braten steckt schon im Ofen.
  assert.deepEqual(geraete(kette(BLUMENKOHL, GAREN, {...IM_OFEN, name: 'Blumenkohl bestreichen', minuten: 25}, GAREN)), Array(3).fill('ofen 200 umluft'));
  // Am Herd gibt es das nicht: Dort heizt nichts vor, und beim Rühren steht der Topf auf der Platte.
  assert.equal(geraete(kette(BLUMENKOHL, {name: 'Sauce rühren', geraet: 'herd'}, {name: 'Sauce', geraet: 'herd', minuten: 25}, {}))[0], 'herd');
});

test('Handarbeit vor dem Backen: Ein gespeicherter Ablauf ist nach dem nächsten Bestätigen bereinigt', () => {
  const gespeichert = kette(BLUMENKOHL, {name: 'Blumenkohl', geraet: 'keins'}, GAREN, {}).abschnitte;
  const [erster, ...rest] = gespeichert;
  const falsch = [{...erster, ...IM_OFEN, kurz: kurz('Blumenkohl teilen')}, ...rest];
  const richtig = [{...erster, kurz: kurz('Blumenkohl teilen')}, ...rest];
  assert.deepEqual(pruefeAblaufprofil({abschnitte: falsch}, BLUMENKOHL, {gespeichert: true}), {abschnitte: richtig});
});

test('heissWeiter: nur was heiß serviert wird, sich aufwärmen lässt und danach nicht mehr auf den Herd kommt', () => {
  const rezept = mitSchritten(['Kürbis'], 'Schneiden.', 'Kochen.', 'Pürieren.', 'Anrichten.');
  const heissWeiter = (...mehr) => kette(rezept, ...mehr.map((abschnitt) => ({heissServiert: true, ...abschnitt}))).abschnitte.map((a) => a.heissWeiter);
  const suppe = {art: 'suppe_sud_oder_schmorgericht'};
  const teller = {art: 'heiss_angerichtet'};
  // Gemüse roh nie; gekochte und danach pürierte Suppe wird einmal aufgewärmt, nicht zweimal; der Teller nie
  assert.deepEqual(heissWeiter({art: 'roh_vorbereitet'}, {...suppe, geraet: 'herd'}, suppe, teller), [false, false, true, false]);
  // Auch dann nur einmal, wenn dazwischen etwas anderes passiert
  assert.deepEqual(heissWeiter({...suppe, geraet: 'herd'}, {art: 'roh_vorbereitet'}, suppe, teller), [false, false, true, false]);
  // Kommt sie ohnehin noch einmal auf den Herd, braucht sie kein Aufwärmen davor.
  assert.deepEqual(heissWeiter({art: 'roh_vorbereitet'}, {...suppe, geraet: 'herd'}, {...suppe, geraet: 'herd'}, teller), [false, false, true, false]);
  // Kalt gegessen, nicht zum Aufwärmen geeignet oder aus dem Kühlschrank: nie
  assert.deepEqual(heissWeiter({}, {...suppe, geraet: 'herd', heissServiert: false}, {...suppe, heissServiert: false}, teller), [false, false, false, false]);
  assert.deepEqual(heissWeiter({}, {art: 'karamell_oder_sirup', geraet: 'herd'}, {art: 'creme_oder_schichtdessert'}, teller), [false, false, false, false]);
  assert.deepEqual(heissWeiter({}, {art: 'roh_vorbereitet', geraet: 'herd'}, {...suppe, geraet: 'kuehlschrank'}, teller), [false, false, false, false]);
});

test('Geräucherter Fisch und Sardellen: eigene Gruppe, gekühlt, aber nicht roh; neben frischem Fisch bleibt es Fisch', () => {
  for (const zeile of ['200 g Räucherlachs', '4 geräucherte Makrelenfilets', '6 Sardellenfilets', '2 Anchovis']) {
    assert.equal(nurHaltbarerFisch({ingredients: [zeile, '100 g Quark', '1 TL geräuchertes Paprikapulver']}), true, zeile);
  }
  for (const zutaten of [['300 g Lachsfilet'], ['200 g Räucherlachs', '300 g Lachsfilet'], ['1 TL geräuchertes Paprikapulver'], ['2 EL Fischsauce'], []]) {
    assert.equal(nurHaltbarerFisch({ingredients: zutaten}), false, zutaten.join());
  }
  const roellchen = mitSchritten(['200 g Räucherlachs'], 'Rollen.', 'Anrichten.');
  const ergebnis = kette(roellchen, {empfindlich: ['fisch']}, {empfindlich: ['fisch'], stufe: 'kuehl'});
  assert.deepEqual(ergebnis.abschnitte.map((a) => [a.empfindlich, a.stufe, a.wartetHoechstens]), [
    [['raeucherfisch'], 'vortag', 120], // gehört in den Kühlschrank, aber keine Frist für Rohes
    [['raeucherfisch'], 'kuehl', 60],
  ]);
  assert.deepEqual(pruefeAblaufprofil({abschnitte: ergebnis.abschnitte}, roellchen, {gespeichert: true}), ergebnis);
  // Nennt die KI den Fisch gar nicht, wird die Antwort weiter verworfen.
  assert.deepEqual(kette(roellchen, {}, {}), {fehler: 'gruppe_fehlt', detail: ['fisch']});
});

test('Verlinktes Rezept mit Fleisch: Der Abschnitt, der es verwendet, trägt die Gruppe auch ohne die KI', () => {
  const suppe = mitSchritten(['2 Portionen #recipe:tatar1:Rindertatar'], 'Suppe kochen.', 'Mit Tatar anrichten.');
  const {abschnitte, fehler} = kette(suppe, {geraet: 'herd'}, {rezepte: ['r1'], stufe: 'sofort'});
  assert.equal(fehler, undefined);
  assert.deepEqual(abschnitte.map((a) => a.empfindlich), [[], ['fleisch']]);
});

// --- Paket A (25.12.2026): Salat ohne Dressing, Betreuung, fehlende Handarbeit ---

test('Salat ohne Dressing darf 90 Minuten stehen; kommt laut Rezept Dressing darüber, wartet er wie bisher höchstens „kurz“', () => {
  const salat = (...schritte) => {
    const rezept = mitSchritten(['Feldsalat'], ...schritte);
    const {abschnitte, fehler} = kette(rezept, ...schritte.slice(1).map(() => ({stufe: 'kuehl'})), {art: 'salat_ohne_dressing', name: 'Salat anrichten'});
    assert.equal(fehler, undefined);
    const {stufe, wartetHoechstens, vorab} = abschnitte.at(-1);
    return [stufe, wartetHoechstens, vorab];
  };
  const BEREIT = ['bereit', 90, false];
  const KURZ = ['kurz', 20, false];
  assert.deepEqual(salat('Den Feldsalat putzen.', 'Auf Teller verteilen, Nüsse darüberstreuen und das Dressing getrennt dazu reichen.'), BEREIT);
  assert.deepEqual(salat('Essig und Öl verrühren.', 'Den Salat auf Teller verteilen.'), BEREIT); // das Dressing selbst
  assert.deepEqual(salat('Die Zutaten für das Dressing vermengen.', 'Den Salat auf Teller verteilen.'), BEREIT);
  for (const letzter of [
    'Den Salat anrichten und mit dem Dressing beträufeln.', 'Alles mit der Vinaigrette vermengen und auf Teller geben.',
    'Das Dressing über den Salat gießen.', 'Mit Olivenöl beträufeln und servieren.', 'Rucola mit Zitronensaft marinieren und verteilen.',
  ]) assert.deepEqual(salat('Den Salat putzen.', letzter), KURZ, letzter);
  // Auch wenn es ein früherer Abschnitt ist
  assert.deepEqual(salat('Den Salat mit dem Dressing vermengen.', 'Auf Teller verteilen.'), KURZ);
  // Feindlich lange Texte bremsen die Prüfung nicht aus.
  const start = Date.now();
  salat('Den Salat putzen.', `${'Dressing über '.repeat(900)}`);
  assert.ok(Date.now() - start < 500);
});

test('Betreuung: Köcheln bindet niemanden, im Ofen ist es nie „dauernd“, außer beim Überbacken und beim Schichtkuchen', () => {
  const ohneHaende = (schritt, abschnitt = {}, danach = 'Anrichten.') => kette(mitSchritten(['Zutat'], schritt, danach),
      {geraet: 'herd', haende: false, betreuung: 'dauernd', ...abschnitt}, {}).abschnitte[0].betreuung;
  const ofen = {geraet: 'ofen', grad: 200, heizart: 'umluft'};
  for (const [schritt, abschnitt, erwartet, danach] of [
    ['Den Saft mit Zucker köcheln lassen.', {}, 'ab_und_zu'],
    ['Auf die Hälfte einkochen.', {}, 'ab_und_zu'],
    ['Die Sauce reduzieren.', {}, 'ab_und_zu'],
    ['Den Fisch auf dem Grill garen.', {geraet: 'grill'}, 'ab_und_zu', 'Währenddessen die Sauce rühren.'], // man geht laut Rezept weg
    ['Den Fisch auf dem Grill garen.', {geraet: 'grill'}, 'dauernd'],
    ['Unter ständigem Rühren einkochen.', {}, 'dauernd'],
    ['Den Zucker köcheln, bis er goldbraun ist.', {name: 'Zucker karamellisieren'}, 'dauernd'],
    ['Den Kuchen backen.', ofen, 'keine'],
    ['Mit Käse überbacken.', {...ofen, minuten: 10}, 'dauernd'],
    ['Mit Käse überbacken.', {...ofen, minuten: 25}, 'keine'], // ein Auflauf, kein Zusehen
    ['Schichtweise backen.', {...ofen, minuten: 30, name: 'Baumkuchen backen'}, 'dauernd'],
    ['In der beschichteten Form backen.', {...ofen, minuten: 30}, 'keine'],
  ]) assert.equal(ohneHaende(schritt, abschnitt, danach), erwartet, schritt);
  // Der Code lockert nur; was die KI lockerer sieht, bleibt, und mit Händen ist es immer dauernd.
  assert.equal(ohneHaende('Unter ständigem Rühren einkochen.', {betreuung: 'ab_und_zu'}), 'ab_und_zu');
  assert.equal(ohneHaende('Köcheln lassen.', {haende: true}), 'dauernd');
  // Ein gespeicherter Ablauf ändert sich beim Bestätigen nicht.
  const rezept = mitSchritten(['Zutat'], 'Köcheln lassen.', 'Anrichten.');
  const alt = kette(rezept, {geraet: 'herd', haende: false, betreuung: 'ab_und_zu'}, {}).abschnitte.map((a) => ({...a, betreuung: 'dauernd'}));
  assert.deepEqual(pruefeAblaufprofil({abschnitte: alt}, rezept, {gespeichert: true}), {abschnitte: alt});
});

test('pruefeSchaetzung: meldet Handarbeit ohne Abschnitt mit Händen und bittet um einen zweiten Versuch, verwirft aber nicht', () => {
  const rezept = mitSchritten(['100 g Parmesan', '1 Zwiebel, gewürfelt', '1 Dose gehackte Tomaten'],
      'Parmesan reiben, auf dem Blech verteilen und 7 Minuten backen.', 'Die Tomaten kochen.');
  const antwortKi = (...abschnitte) => ({abschnitte: abschnitte.map((abschnitt, index) => ({
    id: `a${index + 1}`, kurz: kurz('Parmesanchips backen'), schritte: [1], minuten: 7, haende: false, betreuung: 'keine', geraet: 'ofen', grad: 200,
    heizart: 'umluft', nach: [], rezepte: [], ergebnis: '', art: 'trocken', heissServiert: false, griffStart: null, griffEnde: null, empfindlich: [],
    quelle: 'rezept', schneiden: false, ...abschnitt,
  }))});
  const kochen = {kurz: kurz('Tomaten kochen'), schritte: [2], geraet: 'herd', minuten: 10, quelle: 'geschaetzt'};
  const ohne = pruefeSchaetzung(antwortKi({}, kochen), rezept);
  assert.equal(ohne.abschnitte.length, 2); // gilt trotzdem
  assert.deepEqual(ohne.arbeitFehlt, [{schritt: 1, woerter: ['reiben', 'verteilen']}, {zutat: '1 Zwiebel, gewürfelt'}]);
  assert.equal(ohne.maengel.length, 2);
  assert.match(ohne.maengel[0], /^Schritt 1 nennt Arbeit mit den Händen \("reiben, verteilen"\)/);
  assert.match(ohne.maengel[1], /^Die Zutat "1 Zwiebel, gewürfelt" bereitet niemand vor\. .* nenne sie in dessen Kurztext\.$/);
  // Nennt ein Abschnitt mit Händen den Schritt und schneidet einer, ist alles da.
  const reiben = {kurz: kurz('Zwiebel würfeln, Parmesan reiben'), haende: true, geraet: 'keins', minuten: 5, quelle: 'geschaetzt', schneiden: true};
  const mit = pruefeSchaetzung(antwortKi(reiben, {nach: ['a1']}, kochen), rezept);
  assert.deepEqual([mit.arbeitFehlt, mit.maengel], [[], []]);
  // Eine ungültige Antwort bleibt verworfen, ohne zweiten Versuch.
  assert.deepEqual(pruefeSchaetzung(antwortKi({minuten: 0}, kochen), rezept), {fehler: 'minuten', detail: ['a1']});
});

test('arbeitFehlt zählt je Zutat: Wer die Zwiebel würfelt, hat den Mozzarella noch nicht zerrupft', () => {
  const fehlt = (rezept, ...kurztexte) => arbeitFehlt(rezept, kurztexte.map((de) => ({
    kurz: {de}, schritte: rezept.steps.map((_, index) => index + 1), haende: true, schneiden: false,
  }))).map(({zutat}) => zutat);
  const [zwiebel, knoblauch, mozzarella] = ['1 rote Zwiebel, fein gewürfelt', '2 Knoblauchzehen, gerieben', '1 Kugel Mozzarella, zerrupft'];
  const salat = mitSchritten([zwiebel, knoblauch, mozzarella, '1 Dose gehackte Tomaten'], 'Alles mischen.');
  assert.deepEqual(fehlt(salat, 'Salat mischen'), [zwiebel, knoblauch, mozzarella]);
  assert.deepEqual(fehlt(salat, 'Zwiebeln würfeln'), [knoblauch, mozzarella]);
  assert.deepEqual(fehlt(salat, 'Zwiebeln würfeln', 'Knoblauch reiben', 'Mozzarella zerrupfen'), []);
  // Sammelwörter gelten, „Gemüse“ aber nicht für Käse; ein bloßes „Vorbereiten“ meint im Zweifel alles.
  assert.deepEqual(fehlt(salat, 'Gemüse schneiden'), [mozzarella]);
  assert.deepEqual(fehlt(salat, 'Gemüse schneiden', 'Käse vorbereiten'), []);
  for (const alles of ['Zutaten schneiden', 'Belag vorbereiten', 'Alles kleinschneiden', 'Vorbereiten']) assert.deepEqual(fehlt(salat, alles), [], alles);

  // Der Anlass (27.12.2026): Der Fior di Latte steht nur im Schritt als „zerrupft“, das Belegen reicht dafür nicht.
  const pizza = mitSchritten(['50 g Fior di Latte', '1 Handvoll Pistazien'], 'Verteile darauf Tomatensauce, zerrupften Fior di Latte und gehackte Pistazien.');
  assert.deepEqual(fehlt(pizza, 'Pistazien und Avocado schneiden', 'Pizza belegen'), ['zerrupften Fior di Latte']);
  assert.deepEqual(fehlt(pizza, 'Fior di Latte zerrupfen', 'Pizza belegen'), []);
  // Steht es schon in der Zutatenliste, zählt es einmal.
  assert.deepEqual(fehlt(mitSchritten([mozzarella], 'Den zerrupften Mozzarella verteilen.'), 'Pizza belegen'), [mozzarella]);
});
