import { kochmodusZiel, rezeptschrittFuer, stelleImKochmodus } from './kochmodusZiel';
import { baueSchritte } from './planAnsicht';

const abschnitt = { kurz: { de: 'Braten' }, minuten: 40, haende: false, betreuung: 'keine', geraet: 'ofen', grad: 200, heizart: 'umluft', schritte: [3, 4, 6] };
const plan = (zeilen, mehr = {}) => ({ rezepte: { reh: { abschnitte: { r1: { ...abschnitt, ...mehr } } } }, zeilen, ereignisse: [], hinweise: [] });
const zeile = (art, mehr) => ({ art, gericht: 'reh', abschnitt: 'r1', von: 0, bis: 40, ...mehr });

describe('rezeptschrittFuer', () => {
  const nummer = (zeilen, mehr) => baueSchritte(plan(zeilen, mehr)).map((schritt) => [schritt.art, rezeptschrittFuer(schritt)]);

  it('öffnet den ersten Schritt des Abschnitts, nur Herausnehmen den letzten', () => {
    expect(nummer([
      zeile('vorheizen', { von: -15, bis: 0 }),
      zeile('abschnitt'),
      zeile('griff', { wann: 'start', griff: 'einschieben', bis: 1 }),
      zeile('griff', { wann: 'ende', griff: 'herausnehmen', von: 39 }),
    ])).toEqual([['vorheizen', 3], ['start', 3], ['ende', 6]]);
    expect(nummer([zeile('abschnitt')], { haende: true, betreuung: 'dauernd' })).toEqual([['arbeit', 3]]);
    expect(nummer([zeile('abschnitt')], { geraet: 'keins' })).toEqual([['laeuft', 3]]);
  });

  it('Aufwärmen öffnet den letzten: Dann ist das Gericht schon fertig', () => {
    expect(nummer([zeile('aufwaermen', { von: 100, bis: 110 })])).toEqual([['laeuft', 6]]);
  });

  it('kennt in einem Plan ohne Rezeptschritte keine Nummer', () => {
    expect(nummer([zeile('abschnitt')], { schritte: undefined })).toEqual([['laeuft', null]]);
    expect(nummer([zeile('abschnitt')], { schritte: [] })).toEqual([['laeuft', null]]);
  });
});

describe('stelleImKochmodus', () => {
  const steps = [
    { type: 'heading', text: 'Suppe' },
    'Rote Bete schälen.',
    '  ',
    { type: 'step', text: 'Zwiebeln anschwitzen.' },
    { type: 'heading', text: 'Schaum' },
    { type: 'step', text: 'Mit Liebe gekocht.', isAuthorSignature: true },
    { type: 'step', text: 'Alles aufschäumen.' },
  ];

  it('übersetzt die Nummer des Plans in die Karte des Kochmodus, der auch Leeres und den Signature-Satz zeigt', () => {
    expect([1, 2, 3].map((nummer) => stelleImKochmodus({ steps }, nummer))).toEqual([0, 2, 4]);
  });

  it('öffnet am Anfang, wenn es keine Nummer gibt oder das Rezept inzwischen kürzer ist', () => {
    expect([null, 4, 0].map((nummer) => stelleImKochmodus({ steps }, nummer))).toEqual([0, 0, 0]);
    expect(stelleImKochmodus({}, 1)).toBe(0);
  });
});

describe('kochmodusZiel', () => {
  const tatar = { id: 'tatar', portionen: 4, steps: ['Fleisch hacken.', 'Abschmecken.'], ingredients: ['400 g Rinderfilet'] };
  const karamell = { id: 'karamell', portionen: 100, portionUnitId: 'ml', steps: ['Zucker schmelzen.'], ingredients: ['100 g Zucker'] };
  const suppe = { id: 'suppe', portionen: 6, steps: ['Kochen.', 'Pürieren.'], ingredients: ['1 kg Rote Bete', '2 #recipe:tatar:Rindertatar'] };
  const creme = { id: 'creme', portionen: 4, steps: ['Rühren.'], ingredients: ['3 Esslöffel #recipe:karamell:Karamell'] };
  const recipes = [suppe, tatar, creme, karamell];
  const menue = { gerichte: [suppe, creme], recipes, portionCounts: { suppe: 15, creme: 15 } };
  const schritt = (gericht, schritte = [2]) => ({ art: 'arbeit', gericht, aufwaermen: false, abschnitt: { schritte } });

  it('nimmt für ein Gericht des Menüs dessen Portionen, ohne eigene Zahl die des Rezepts', () => {
    expect(kochmodusZiel(schritt('suppe'), menue)).toEqual({ rezept: suppe, stepIndex: 1, portionen: 15 });
    expect(kochmodusZiel(schritt('suppe'), { ...menue, portionCounts: undefined }).portionen).toBe(6);
  });

  it('rechnet verlinkte Rezepte wie die Einkaufsliste', () => {
    expect(kochmodusZiel(schritt('tatar'), menue)).toEqual({ rezept: tatar, stepIndex: 1, portionen: 5 });
    // 3 Esslöffel sind 45 ml für 4 Portionen
    expect(kochmodusZiel(schritt('karamell', [1]), menue).portionen).toBeCloseTo(168.75);
  });
});
