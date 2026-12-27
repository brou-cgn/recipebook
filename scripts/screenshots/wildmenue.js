/**
 * Wildmenü mit fünf Gerichten für die Bildschirme zum Ablauf des Abends (Abendplaner Paket 10): Rezepte und
 * geschätzte Ablaufprofile, wie sie sonst nur Cloud Functions schreiben. Zeiten wie in den Testmenüs des Planers
 * (src/utils/ablauf/__fixtures__/testmenues.js). Der Salat steht nur in `menue-ablauf-salat` und `menue-ablauf-schneiden` auf dem
 * Menü, die Rehmedaillons nur im zweiten, die Mandeln nur, wo die Vorbereitung über zwei Tage geht: Nur sie halten so lange.
 */
const { ablaufInputHash, SCHEMA_VERSION } = require('../../functions/shared/ablaufprofil');

const TAG_MS = 86400000;
const tagJJJJMMTT = (datum) => datum.toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });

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
    ['Pürieren, Sahne und Trüffelbutter', 8, 'hand', [3], 180, 'vortag'],
    ['Erwärmen und anrichten', 6, 'hand+herd', [4], 2, 'sofort'],
  ]) },
  { id: 'wild-reh', hue: 8, title: 'Rehrücken nach Alfred Biolek', speisekategorie: ['Hauptgericht'], profil: profil([
    ['Enthäuten und in die Marinade legen', 25, 'hand', [], 1440, 'vortag', rohesFleisch],
    ['Marinieren, mindestens über Nacht', 720, 'kalt', [1], 720, 'vortag', rohesFleisch],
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
    ['Schnittlauch und Zitrone', 5, 'hand', [], 180, 'kuehl', schneiden],
    ['Anrichten', 2, 'hand', [5, 6], 1, 'sofort'],
  ]) },
  { id: 'wild-rotkohl', hue: 330, title: 'Kirsch-Rotkohl mit Vanille', speisekategorie: ['Beilage'], profil: profil([
    ['Rotkohl hobeln, Zwiebel würfeln', 15, 'hand', [], 60, 'kuehl', schneiden],
    ['Karamellisieren und ansetzen', 12, 'hand+herd', [1], 0, 'sofort'],
    ['Köcheln', 60, 'herd', [2], 1440, 'vortag', { ...ab_und_zu, vorab: true }],
    ['Erhitzen und abschmecken', 5, 'hand+herd', [3], 20, 'kurz'],
  ]) },
  { id: 'wild-creme', hue: 40, title: 'Crème Brûlée', speisekategorie: ['Dessert'], profil: profil([
    ['Vanillesahne kochen, Eigelb einrühren', 15, 'hand+herd', [], 15, 'kurz'],
    ['Förmchen ins Wasserbad', 8, 'hand', [1], 5, 'sofort'],
    ['Im Ofen stocken lassen', 45, 'ofen150', [2], 30, 'kuehl'],
    ['Kalt stellen, mindestens 4 Stunden', 240, 'kalt', [3], 1200, 'kuehl', { vorab: true }],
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

const rezeptVon = ({ id, hue, title, speisekategorie, profil: abschnitte }) => ({
  id, hue, title, speisekategorie, kulinarik: ['Deutsch'], portionen: 4, kochdauer: 60, schwierigkeit: 3,
  ingredients: ['Zutaten nach Rezept'], steps: abschnitte.map((abschnitt) => abschnitt.kurz.de),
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
