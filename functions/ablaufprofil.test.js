// Ablaufprofil je Rezept (shared/ablaufprofil.js, Tracker docs/vorhaben/abendplaner.md): Schrittnummern,
// inputHash, Wahl des geltenden Teils, Sicherheitsgrenzen und die strenge Prüfung der KI-Antwort. Der
// Gleichlauf mit dem Client steht in src/utils/ablaufprofil/konsistenz.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  SCHEMA_VERSION,
  SICHERHEIT,
  zubereitung,
  nummerierteSchritte,
  portionenBasis,
  ablaufHashEingabe,
  ablaufInputHash,
  geltenderTeil,
  sicherheitsGrenzen,
  zeitenImText,
  minutenStehenImRezept,
  pflichtGruppen,
  pruefeAblaufprofil,
  hatFehlversuch,
  baueAblaufprofilPrompt,
  ABLAUFPROFIL_RESPONSE_SCHEMA,
  BETREUUNG,
  GERAETE,
  HEIZARTEN,
  GRIFFE,
  EMPFINDLICH,
  QUELLEN,
} = require('./shared/ablaufprofil');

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
        betreuung: 'keine', geraet: 'kuehlschrank', grad: null, heizart: null, nach: [], wartetHoechstens: 720,
        vorab: true, griffStart: null, griffEnde: null, empfindlich: ['gefluegel'], quelle: 'rezept',
      },
      {
        id: 'ofen', kurz: kurz('Hähnchen im Ofen'), schritte: [2], minuten: 45, haende: false,
        betreuung: 'ab_und_zu', geraet: 'ofen', grad: 200, heizart: 'ober_unterhitze', nach: ['mari'],
        wartetHoechstens: 240, vorab: false, griffStart: 'einschieben', griffEnde: 'herausnehmen',
        empfindlich: ['gefluegel'], quelle: 'rezept',
      },
      {
        id: 'sauce', kurz: kurz('Sauce einkochen'), schritte: [3], minuten: 8, haende: true,
        betreuung: 'dauernd', geraet: 'herd', grad: null, heizart: null, nach: [], wartetHoechstens: 30,
        vorab: false, griffStart: null, griffEnde: null, empfindlich: ['sahne'], quelle: 'rezept',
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
  ]), {ei: 0, lachs: SICHERHEIT.UNGEKUEHLT, herd: 120, ofen: 120, danach: 120, weiter: 120, kalt: null, aus: null, salat: null});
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
  assert.deepEqual(abschnitte.map((a) => [a.id, a.wartetHoechstens, a.quelle]), [
    ['mari', 720, 'rezept'], // Kühlschrank: keine Grenze
    ['ofen', 120, 'rezept'], // erhitzt: höchstens 120
    ['sauce', 30, 'geschaetzt'], // 8 Minuten stehen nicht im Schritt („5 Min.“)
  ]);
  assert.deepEqual(Object.keys(abschnitte[1]), [
    'id', 'kurz', 'schritte', 'minuten', 'haende', 'betreuung', 'geraet', 'grad', 'heizart', 'nach',
    'wartetHoechstens', 'vorab', 'griffStart', 'griffEnde', 'empfindlich', 'quelle',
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
    [mit(0, {kurz: kurz('x'.repeat(41))}), 'kurz'],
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
    [mit(1, {grad: null}), 'grad'],
    [mit(1, {heizart: 'heissluft'}), 'heizart'],
    [ohne(1, 'nach'), 'nach'],
    [mit(1, {nach: ['gibtsnicht']}), 'nach'],
    [mit(1, {nach: ['ofen']}), 'nach'],
    [mit(0, {wartetHoechstens: -1}), 'warten'],
    [mit(0, {wartetHoechstens: null}), 'warten'],
    [mit(0, {vorab: 'ja'}), 'vorab'],
    [mit(1, {griffEnde: 'anrichten'}), 'griff'],
    [mit(2, {griffStart: 'umruehren'}), 'griff_mit_haenden'],
    [mit(0, {empfindlich: ['rind']}), 'empfindlich'],
    [ohne(0, 'empfindlich'), 'empfindlich'],
    [mit(0, {quelle: 'ki'}), 'quelle'],
    [mit(2, {id: 'mari'}), 'id_doppelt'],
    [mit(0, {nach: ['ofen']}), 'schleife'],
  ];
  for (const [roh, fehler] of faelle) {
    assert.deepEqual(pruefeAblaufprofil(roh, REZEPT), {fehler}, `${fehler}: ${JSON.stringify(roh)}`);
  }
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
  assert.match(prompt, /Vorheizen ist kein eigener Abschnitt/);
  assert.match(prompt, /die Grenze setzt das Programm/);
  assert.doesNotMatch(prompt, /Guten Appetit/); // Signatur nicht
  const lang = baueAblaufprofilPrompt({title: 'X', steps: ['a'.repeat(2000)]});
  assert.match(lang, /"text":"a{1500}…"/);
});

test('Antwortschema: dieselben Listen und Felder in derselben Reihenfolge wie die geprüfte Ausgabe', () => {
  const abschnitt = ABLAUFPROFIL_RESPONSE_SCHEMA.properties.abschnitte.items;
  const {abschnitte} = pruefeAblaufprofil(antwort(), REZEPT);
  assert.deepEqual(abschnitt.propertyOrdering, Object.keys(abschnitte[0]));
  assert.deepEqual(abschnitt.required, Object.keys(abschnitte[0]));
  assert.deepEqual(Object.keys(abschnitt.properties), Object.keys(abschnitte[0]));
  assert.deepEqual(abschnitt.properties.betreuung.enum, BETREUUNG);
  assert.deepEqual(abschnitt.properties.geraet.enum, GERAETE);
  assert.deepEqual(abschnitt.properties.heizart.enum, HEIZARTEN);
  assert.equal(abschnitt.properties.heizart.nullable, true);
  assert.deepEqual(abschnitt.properties.griffStart.enum, GRIFFE);
  assert.deepEqual(abschnitt.properties.griffEnde.enum, GRIFFE);
  assert.deepEqual(abschnitt.properties.empfindlich.items.enum, EMPFINDLICH);
  assert.deepEqual(abschnitt.properties.quelle.enum, QUELLEN);
  assert.deepEqual(abschnitt.properties.kurz.required, ['de', 'en', 'fr']);
});
