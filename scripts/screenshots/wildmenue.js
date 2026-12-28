/**
 * Wildmenü mit fünf Gerichten für die Bildschirme zum Ablauf des Abends (Abendplaner Paket 10): Rezepte und
 * geschätzte Ablaufprofile, wie sie sonst nur Cloud Functions schreiben. Zeiten wie in den Testmenüs des Planers
 * (src/utils/ablauf/__fixtures__/testmenues.js). Der Salat steht nur in `menue-ablauf-salat` und `menue-ablauf-schneiden` auf dem
 * Menü, die Rehmedaillons nur im zweiten, die Mandeln nur, wo die Vorbereitung über zwei Tage geht: Nur sie halten so lange.
 */
const { ablaufInputHash, SCHEMA_VERSION } = require('../../functions/shared/ablaufprofil');

const TAG_MS = 86400000;
const tagJJJJMMTT = (datum) => datum.toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });

/** Namen zu den Schritten, wie sie die KI nennt (functions/shared/ablaufNamen.js); wo keiner steht, zeigt die Mise en Place, was der Kurztext hergibt */
const heisst = (de) => ({ ergebnis: { de, en: de, fr: de } });
/** Kurzschreibweise: [Text, Minuten, wo, nach, höchste Wartezeit, Wartestufe, mehr]; wo: hand, hand+herd, herd, kalt, ofen200, ofenaus */
function profil(zeilen) {
  return zeilen.map(([de, minuten, wo, nach, wartetHoechstens, stufe, mehr = {}], i) => {
    const haende = wo.startsWith('hand');
    const ort = wo.replace(/^hand\+?/, '');
    const grad = /^ofen(\d+)$/.exec(ort)?.[1];
    return {
      id: `a${i + 1}`, kurz: { de, en: de, fr: de }, schritte: [i + 1], minuten, haende, betreuung: haende ? 'dauernd' : 'keine',
      geraet: { kalt: 'kuehlschrank', herd: 'herd' }[ort] || (ort.startsWith('ofen') ? 'ofen' : 'keins'),
      grad: grad ? Number(grad) : null, heizart: grad ? 'ober_unterhitze' : null, nach: nach.map((nr) => `a${nr}`), rezepte: [],
      wartetHoechstens, stufe, heissWeiter: false, vorab: false, griffStart: null, griffEnde: null, empfindlich: [], quelle: 'geschaetzt', ...mehr,
    };
  });
}

const ab_und_zu = { betreuung: 'ab_und_zu' };
const schneiden = { schneiden: true };
const rohesFleisch = { empfindlich: ['fleisch'] };
const GERICHTE = [
  { id: 'wild-suppe', hue: 32, title: 'Getrüffelte Maronensuppe', speisekategorie: ['Vorspeise'], profil: profil([
    ['Schalotten und Knoblauch hacken', 8, 'hand', [], 120, 'kuehl', schneiden],
    ['Andünsten, Maronen dazu, ablöschen', 7, 'hand+herd', [1], 0, 'sofort'],
    ['Mit Brühe aufkochen', 10, 'herd', [2], 30, 'kurz'],
    ['Pürieren, Sahne und Trüffelbutter', 8, 'hand', [3], 180, 'vortag', heisst('Maronencremesuppe')],
    ['Erwärmen und anrichten', 6, 'hand+herd', [4], 2, 'sofort'],
  ]) },
  { id: 'wild-reh', hue: 8, title: 'Rehrücken nach Alfred Biolek', speisekategorie: ['Hauptgericht'], profil: profil([
    ['Enthäuten und in die Marinade legen', 25, 'hand', [], 1440, 'vortag', rohesFleisch],
    ['Marinieren, mindestens über Nacht', 720, 'kalt', [1], 720, 'vortag', { ...rohesFleisch, ...heisst('Marinierter Rehrücken') }],
    ['Speck ausbraten, Reh würzen', 15, 'hand+herd', [2], 5, 'kurz'],
    ['Reh braten, ab und zu begießen', 38, 'ofen200', [3], 0, 'sofort', ab_und_zu],
    ['Reh im ausgeschalteten Ofen ruhen lassen', 14, 'ofenaus', [4], 3, 'sofort'],
    ['Sauce einkochen', 12, 'hand+herd', [4], 10, 'kurz'],
  ]) },
  { id: 'wild-kartoffeln', hue: 48, title: 'Fächerkartoffeln mit Thymian-Knoblauch-Butter', speisekategorie: ['Beilage'], profil: profil([
    ['Kartoffeln einschneiden', 20, 'hand', [], 30, 'kuehl', schneiden],
    ['Würzbutter schmelzen', 10, 'hand+herd', [], 90, 'kuehl'],
    ['Kartoffeln backen', 25, 'ofen200', [1, 2], 0, 'sofort'],
    ['Butter nachstreichen', 3, 'hand', [3], 0, 'sofort'],
    ['Kartoffeln fertig backen', 28, 'ofen200', [4], 5, 'sofort'],
    ['Schnittlauch und Zitrone', 5, 'hand', [], 180, 'kuehl', { ...schneiden, ...heisst('Schnittlauchröllchen und Zitronenabrieb') }],
    ['Anrichten', 2, 'hand', [5, 6], 1, 'sofort'],
  ]) },
  { id: 'wild-rotkohl', hue: 330, title: 'Kirsch-Rotkohl mit Vanille', speisekategorie: ['Beilage'], profil: profil([
    ['Rotkohl hobeln, Zwiebel würfeln', 15, 'hand', [], 60, 'kuehl', { ...schneiden, ...heisst('Rotkohl und Zwiebelwürfel') }],
    ['Karamellisieren und ansetzen', 12, 'hand+herd', [1], 0, 'sofort'],
    ['Köcheln', 60, 'herd', [2], 1440, 'vortag', { ...ab_und_zu, vorab: true, ...heisst('Kirsch-Rotkohl') }],
    ['Erhitzen und abschmecken', 5, 'hand+herd', [3], 20, 'kurz'],
  ]) },
  { id: 'wild-creme', hue: 40, title: 'Crème Brûlée', speisekategorie: ['Dessert'], profil: profil([
    ['Vanillesahne kochen, Eigelb einrühren', 15, 'hand+herd', [], 15, 'kurz'],
    ['Förmchen ins Wasserbad', 8, 'hand', [1], 5, 'sofort'],
    ['Im Ofen stocken lassen', 45, 'ofen150', [2], 30, 'kuehl'],
    ['Kalt stellen, mindestens 4 Stunden', 240, 'kalt', [3], 1200, 'kuehl', { vorab: true, ...heisst('Crème Brûlée') }],
    ['Zuckern und abflämmen', 10, 'hand', [4], 5, 'sofort'],
  ]) },
  { id: 'wild-salat', hue: 110, title: 'Feldsalat mit Orangen', speisekategorie: ['Vorspeise'], profil: profil([
    ['Feldsalat putzen, Orangen filetieren', 20, 'hand', [], 60, 'kuehl', schneiden],
    ['Dressing rühren', 5, 'hand', [], 120, 'vortag', { vorab: true }],
    ['Salat anrichten', 10, 'hand', [1], 90, 'bereit'],
    ['Dressing darübergeben', 3, 'hand', [2, 3], 5, 'sofort'],
  ]) },
  { id: 'wild-medaillons', hue: 12, title: 'Rehmedaillons in Wacholderbutter', speisekategorie: ['Hauptgericht'], profil: profil([
    ['Rehrücken in Medaillons schneiden', 15, 'hand', [], 30, 'kuehl', { ...schneiden, ...rohesFleisch }],
    ['Medaillons braten', 12, 'hand+herd', [1], 5, 'sofort'],
  ]) },
  { id: 'wild-mandeln', hue: 25, title: 'Gebrannte Mandeln', speisekategorie: ['Dessert'], profil: profil([
    ['Mandeln karamellisieren', 20, 'hand+herd', [], 5, 'sofort'],
    ['Auf dem Blech auskühlen', 40, 'steht', [1], 2880, 'haltbar', { vorab: true }],
  ]) },
];

/** Zutaten und Rezepttexte, je Abschnitt des Profils ein Schritt: Daraus liest die Mise en Place, was bereitstehen muss (src/utils/ablauf/miseListe.js) */
const TEXTE = {
  'wild-suppe': [
    ['3 Schalotten', '1 Knoblauchzehe', '2 EL Butter', '400 g gegarte Maronen', '100 ml Weißwein', '800 ml Geflügelbrühe', '200 ml Sahne', '20 g Trüffelbutter', 'Salz und Pfeffer', '1 Kästchen Kresse'],
    ['Die Schalotten und den Knoblauch schälen und fein hacken.', 'Beides in der Butter andünsten, die Maronen zugeben und mit dem Weißwein ablöschen.', 'Die Brühe angießen und alles zehn Minuten kochen.',
      'Die Suppe pürieren, Sahne und Trüffelbutter unterrühren, mit Salz und Pfeffer abschmecken.', 'Vorsichtig erwärmen und mit der Kresse anrichten.'],
  ],
  'wild-reh': [
    ['1,2 kg Rehrücken', '500 ml Buttermilch', '6 Wacholderbeeren', '150 g Speck', '200 ml Rotwein', '400 ml Wildfond', '100 g Crème fraîche', '1 EL Preiselbeeren', 'Salz und Pfeffer'],
    ['Den Rehrücken enthäuten und mit den zerdrückten Wacholderbeeren in die Buttermilch legen.', 'Über Nacht im Kühlschrank marinieren.', 'Den Speck ausbraten. Das Reh trocken tupfen, salzen und pfeffern.',
      'Den Rehrücken im Ofen braten und ab und zu mit dem Speckfett begießen.', 'Im ausgeschalteten Ofen ruhen lassen.', 'Den Bratensatz mit Rotwein und Wildfond einkochen, Crème fraîche und Preiselbeeren unterrühren.'],
  ],
  'wild-kartoffeln': [
    ['1 kg festkochende Kartoffeln', '80 g Butter', '4 Zweige Thymian', '2 Knoblauchzehen', '1 TL grobes Meersalz', '1 Bund Schnittlauch', '1 Zitrone'],
    ['Die Kartoffeln schälen und fächerförmig einschneiden.', 'Die Butter mit Thymian und Knoblauch schmelzen.', 'Die Kartoffeln mit der Hälfte der Würzbutter bestreichen, salzen und backen.', 'Mit der restlichen Butter bestreichen.',
      'Goldbraun fertig backen.', 'Den Schnittlauch in Röllchen schneiden, die Schale der Zitrone abreiben.', 'Mit Schnittlauch und Zitrone bestreut anrichten.'],
  ],
  'wild-rotkohl': [
    ['1 kleiner Rotkohl', '2 Zwiebeln', '2 EL Zucker', '2 EL Butterschmalz', '350 g Sauerkirschen', '1 Vanilleschote', '100 ml Rotweinessig', 'Salz und Pfeffer'],
    ['Den Rotkohl fein hobeln, die Zwiebeln würfeln.', 'Den Zucker im Butterschmalz karamellisieren, Zwiebeln, Rotkohl, Kirschen und Vanille zugeben, mit dem Essig ablöschen.', 'Zugedeckt eine Stunde köcheln lassen.', 'Erhitzen und mit Salz und Pfeffer abschmecken.'],
  ],
  'wild-creme': [
    ['500 ml Sahne', '1 Vanilleschote', '6 Eigelb', '80 g Zucker', '4 EL brauner Zucker'],
    ['Die Sahne mit der Vanille und dem Zucker aufkochen und unter das Eigelb rühren.', 'In Förmchen füllen und ins Wasserbad stellen.', 'Im Ofen stocken lassen.', 'Mindestens vier Stunden kalt stellen.', 'Mit dem braunen Zucker bestreuen und abflämmen.'],
  ],
  'wild-salat': [
    ['200 g Feldsalat', '2 Orangen', '3 EL Walnussöl', '2 EL Sherryessig', '1 TL Honig', '50 g Walnüsse', 'Salz und Pfeffer'],
    ['Den Feldsalat putzen, die Orangen filetieren.', 'Aus Walnussöl, Essig, Honig, Salz und Pfeffer ein Dressing rühren.', 'Salat und Orangen auf Tellern anrichten und mit den Walnüssen bestreuen.', 'Das Dressing darübergeben.'],
  ],
  'wild-medaillons': [
    ['800 g ausgelöster Rehrücken', '60 g Butter', '8 Wacholderbeeren', 'Salz und Pfeffer'],
    ['Den Rehrücken in Medaillons schneiden.', 'Die Medaillons salzen, pfeffern und in der Butter mit den Wacholderbeeren braten.'],
  ],
  'wild-mandeln': [
    ['200 g Mandeln', '150 g Zucker', '1 TL Zimt'],
    ['Die Mandeln mit Zucker und Zimt karamellisieren.', 'Auf dem Blech auskühlen lassen.'],
  ],
};

const rezeptVon = ({ id, hue, title, speisekategorie }) => ({
  id, hue, title, speisekategorie, kulinarik: ['Deutsch'], portionen: 4, kochdauer: 60, schwierigkeit: 3,
  ingredients: TEXTE[id][0], steps: TEXTE[id][1],
});

/** Dokumente der Rezepte (ohne Bild und Autor) und ihrer Profile, das Reh vom Autor bestätigt. */
const REZEPTE = GERICHTE.map(rezeptVon);
const PROFILE = Object.fromEntries(GERICHTE.map((gericht) => {
  const teil = { abschnitte: gericht.profil, inputHash: ablaufInputHash(rezeptVon(gericht)), portionenBasis: 4, schemaVersion: SCHEMA_VERSION };
  return [gericht.id, gericht.id === 'wild-reh' ? { autor: teil } : { ki: { ...teil, modell: 'testdaten', modellAntwort: null, erstelltAm: 0 }, fehlversuch: null }];
}));

/** Menü am übernächsten Samstag: Heute liegt so immer vor dem ersten Handgriff. */
function menue(authorId, { vorspeise = 'wild-suppe', fleisch = 'wild-reh', mandeln = false } = {}) {
  const heute = new Date();
  const samstag = new Date(heute.getTime() + ((6 - heute.getDay() + 7) % 7 + 7) * TAG_MS);
  const sections = [
    { name: 'Vorspeise', recipeIds: [vorspeise] },
    { name: 'Hauptspeise', recipeIds: [fleisch, 'wild-kartoffeln', 'wild-rotkohl'] },
    { name: 'Dessert', recipeIds: ['wild-creme', ...(mandeln ? ['wild-mandeln'] : [])] },
  ];
  return {
    name: 'Wildmenü', description: 'Fünf Gerichte in drei Gängen', authorId, privat: false, menuDate: tagJJJJMMTT(samstag), sections,
    createdAt: heute.toISOString(),
    gangZeiten: sections.map(({ name }, i) => ({ sektionName: name, beginn: [1170, 1215, 1275][i] })),
  };
}

module.exports = { REZEPTE, PROFILE, menue };
