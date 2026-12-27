/** Rechnung zur Tagesansicht auf dem Tablet: Tage, was über Nacht steht, Namen neben den Balken, wie lange noch. */
import { baueEintraege, zeitraum } from './kalender';
import { ausblick, bereichAmTag, danach, handarbeitAm, legeSchilder, plantage, tagesleiste, tagVonSelbst, ueberNacht } from './tagesansicht';

const TAG = 1440;
const HAND = { haende: true, betreuung: 'dauernd', geraet: 'keins' };
const allein = (geraet) => ({ haende: false, betreuung: 'keine', geraet });
const schritt = (gericht, abschnitt, von, bis, mehr = {}) => ({ art: 'abschnitt', gang: 'g1', gericht, abschnitt, von, bis, ...mehr });
/** Am Vortag ab 20 Uhr Suppe, um 17:40 Uhr aufwärmen, um 18:30 Uhr essen */
const plan = (mehr = {}) => ({
  gaenge: [{ id: 'g1', name: 'Vorspeise', beginn: 1110, tischBis: 1130 }, { id: 'g2', name: 'Dessert', beginn: 1200, tischBis: 1220 }],
  rezepte: {
    suppe: { gang: 'g1', abschnitte: { a: HAND, b: allein('herd'), c: HAND, d: allein('herd') } },
    teig: { gang: 'g1', abschnitte: { a: HAND, ruht: allein('keins'), kalt: allein('kuehlschrank'), e: HAND } },
  },
  hinweise: [],
  zeilen: [schritt('suppe', 'a', -240, -220), schritt('suppe', 'b', -220, -190), schritt('suppe', 'c', -190, -120, { puffer: 5 }), schritt('suppe', 'd', 1060, 1070), schritt('teig', 'e', 1000, 1030)],
  ...mehr,
});
const eintraegeVon = (mehr) => baueEintraege(plan(mehr));
const ANGEFANGEN = -230;

describe('Tage', () => {
  it('zwei Tage im Plan, nach Mitternacht zählt zum Tag des Essens', () => {
    expect(plantage(zeitraum(plan()))).toEqual([-1, 0]);
    expect(plantage({ von: 480, bis: TAG + 60 })).toEqual([0]);
  });

  it('jeder Tag hat seinen Ausschnitt; wer spät noch etwas beginnt, sieht auch dessen Ende', () => {
    const bereich = zeitraum(plan());
    expect(bereichAmTag(bereich, eintraegeVon(), -1)).toEqual({ von: -1080, bis: 0 });
    expect(bereichAmTag(bereich, eintraegeVon(), 0)).toEqual({ von: 360, bis: 1380 });
    const spaet = { zeilen: [schritt('suppe', 'a', -30, 20), schritt('teig', 'e', 300, 330)] };
    expect(bereichAmTag(zeitraum(plan(spaet)), eintraegeVon(spaet), -1).bis).toBe(60);
    expect(bereichAmTag(zeitraum(plan(spaet)), eintraegeVon(spaet), 0).von).toBe(240);
  });

  it('zeigt heute, wenn heute etwas zu tun ist, sonst den nächsten Tag mit etwas', () => {
    const eintraege = eintraegeVon();
    expect(tagVonSelbst(eintraege, null)).toBe(-1);
    expect(tagVonSelbst(eintraege, -5000)).toBe(-1);
    expect(tagVonSelbst(eintraege, -10)).toBe(-1); // für heute alles getan
    expect(tagVonSelbst(eintraege, 5)).toBe(0);
    expect(tagVonSelbst(eintraege, 3 * TAG)).toBe(0);
    expect(tagVonSelbst(eintraegeVon({ zeilen: [schritt('teig', 'e', 1000, 1030)] }), -100)).toBe(0);
  });

  it('die Leiste ist die Woche des Essens; liegt der Vortag davor, beginnt sie mit ihm', () => {
    const woche = tagesleiste('2026-12-24', [-1, 0]);
    expect(woche.map(({ datum }) => datum.slice(8))).toEqual(['21', '22', '23', '24', '25', '26', '27']);
    expect(woche.filter(({ imPlan }) => imPlan).map(({ datum, tag }) => [datum, tag])).toEqual([['2026-12-23', -1], ['2026-12-24', 0]]);
    const montag = tagesleiste('2026-12-28', [-1, 0]);
    expect(montag[0]).toEqual({ datum: '2026-12-27', tag: -1, imPlan: true });
    expect(montag).toHaveLength(7);
    expect(tagesleiste('2026-12-28', [0])[0].datum).toBe('2026-12-28');
  });
});

describe('ueberNacht', () => {
  const kalt = (minuten) => ({ art: 'kalt_stellen', gang: 'g1', gericht: 'suppe', abschnitt: 'c', minuten });

  it('nennt, was der Planer in den Kühlschrank stellt, und ab wann es jemand braucht', () => {
    const hinweise = [kalt(1175)];
    const [suppe, ...mehr] = ueberNacht(plan({ hinweise }), eintraegeVon({ hinweise }), -1);
    expect(mehr).toEqual([]);
    expect(suppe).toMatchObject({ kuehl: true, von: -120, bis: 1060, eintrag: { gericht: 'suppe' } });
  });

  it('nichts, was vor Mitternacht wieder herauskommt oder ganz am Tag des Essens liegt', () => {
    expect(ueberNacht(plan({ hinweise: [kalt(60)] }), eintraegeVon(), -1)).toEqual([]);
    const amTag = { hinweise: [{ ...kalt(100), gericht: 'teig', abschnitt: 'e' }] };
    expect(ueberNacht(plan(amTag), eintraegeVon(amTag), -1)).toEqual([]);
  });

  it('was im Kühlschrank fertig ist, bleibt dort, bis es weitergeht; was draußen ruht, steht ohne Kühlschrank da', () => {
    const zeilen = [schritt('teig', 'a', -200, -180), schritt('teig', 'kalt', -180, -60), schritt('teig', 'e', 600, 630)];
    expect(ueberNacht(plan({ zeilen }), eintraegeVon({ zeilen }), -1)).toMatchObject([{ kuehl: true, von: -180, bis: 600 }]);
    const ruht = [schritt('teig', 'a', -200, -180), schritt('teig', 'ruht', -180, 500), schritt('teig', 'e', 600, 630)];
    expect(ueberNacht(plan({ zeilen: ruht }), eintraegeVon({ zeilen: ruht }), -1)).toMatchObject([{ kuehl: false, von: -180, bis: 500 }]);
  });

  it('je Gericht einmal, bis zum frühesten, was jemand davon braucht', () => {
    const hinweise = [kalt(1175), { ...kalt(1200), abschnitt: 'a' }];
    expect(ueberNacht(plan({ hinweise }), eintraegeVon({ hinweise }), -1).map(({ von, bis }) => [von, bis])).toEqual([[-220, 980]]);
  });
});

describe('legeSchilder', () => {
  const schild = (id, y, mehr = {}) => ({ id, y, zeilen: 1, vorbei: false, ...mehr });
  const lagen = (liste, optionen = {}) => legeSchilder(liste, { zeile: 17, ...optionen }).map(({ id, oben, zeilen }) => [id, oben, zeilen]);

  it('jeder Name steht auf der Höhe seines Beginns und rückt nach, wo es eng wird', () => {
    expect(lagen([schild('b', 104), schild('a', 100), schild('c', 200)])).toEqual([['a', 93, 1], ['b', 110, 1], ['c', 193, 1]]);
  });

  it('nie über dem oberen Rand, und zwei Zeilen nur mit Platz darunter', () => {
    expect(lagen([schild('a', 0, { zeilen: 2 }), schild('b', 30, { zeilen: 2 })])).toEqual([['a', 0, 1], ['b', 23, 2]]);
  });

  it('drei Zeilen, so weit bis zum nächsten Namen Platz ist', () => {
    const drei = (id, y) => schild(id, y, { zeilen: 3 });
    expect(lagen([drei('a', 100), drei('b', 151), drei('c', 185), drei('d', 187)])).toEqual([['a', 93, 3], ['b', 144, 2], ['c', 178, 1], ['d', 195, 3]]);
  });

  it('kein Name steht auf der Linie der Uhrzeit', () => {
    const linie = 100;
    const lage = lagen([schild('vorbei', 95, { vorbei: true }), schild('laeuft', 98), schild('gleich', 103)], { linie });
    expect(lage).toEqual([['vorbei', 79, 1], ['laeuft', 104, 1], ['gleich', 121, 1]]);
    for (const [, oben] of lage) expect(oben + 17 <= linie || oben >= linie).toBe(true);
  });
});

describe('ausblick', () => {
  const art = (jetzt, mehr) => ausblick(plan(mehr), eintraegeVon(mehr), jetzt);

  it('vor dem Beginn, am Vortag, danach und am Tag des Essens', () => {
    expect(art(null)).toBeNull();
    expect(art(-3000)).toEqual({ art: 'beginnt', um: -240 });
    expect(art(ANGEFANGEN)).toEqual({ art: 'getan', minuten: 110 });
    expect(art(-60)).toEqual({ art: 'weiter', um: 1000 });
    expect(art(1010)).toMatchObject({ art: 'gang', gang: { id: 'g1' }, minuten: 100 });
    expect(art(1110)).toMatchObject({ art: 'gang', gang: { id: 'g2' }, minuten: 90 });
    expect(art(1201)).toEqual({ art: 'serviert' });
  });

  it('ohne Vortag beginnt es am Tag des Essens', () => {
    expect(art(600, { zeilen: [schritt('teig', 'e', 1000, 1030)] })).toEqual({ art: 'beginnt', um: 1000 });
  });
});

describe('danach und Handarbeit am Tag', () => {
  it('die nächsten Handgriffe eines Tages, ohne was schon anderswo steht', () => {
    const ids = (jetzt, mehr) => danach(eintraegeVon(), jetzt, { ohne: new Set(), anzahl: 4, ...mehr }).map(({ id }) => id);
    expect(ids(null)).toEqual(['g1|suppe|a', 'g1|suppe|c']);
    expect(ids(ANGEFANGEN)).toEqual(['g1|suppe|c']);
    expect(ids(ANGEFANGEN, { ohne: new Set(['g1|suppe|c']) })).toEqual(['g1|teig|e']);
    expect(ids(null, { anzahl: 1 })).toEqual(['g1|suppe|a']);
    expect(ids(1050)).toEqual([]);
  });

  it('wann es losgeht und wie viel zu tun ist', () => {
    expect(handarbeitAm(eintraegeVon(), -1)).toEqual({ ab: -240, minuten: 90 });
    expect(handarbeitAm(eintraegeVon(), 0)).toEqual({ ab: 1000, minuten: 30 });
    expect(handarbeitAm(eintraegeVon(), -2)).toBeNull();
  });
});
