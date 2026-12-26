/** Ein Schritt dauert länger oder kürzer als berechnet: Der Rest rückt nach, oder es gibt einen Ausweg. Zufällig geprüft in dauerZufall.test.js. */
import { aendereDauer } from './dauer';
import { planeAblauf } from './planer';
import { pruefePlan } from './pruefer';
import { schluessel } from './schluessel';
import { ab, gericht, uhr } from './__fixtures__/profil';

const gang = (id, zeit, gerichte) => ({ id, art: 'hauptgang', beginn: uhr(zeit), gerichte: Object.entries(gerichte).map(([name, abschnitte]) => gericht(name, abschnitte)) });
const salat = [ab('s1', 'Salat putzen', 15, 'hand', [], 600), ab('s2', 'Anrichten', 5, 'hand', ['s1'], 5)];
const braten = [ab('b1', 'Würzen', 10, 'hand', [], 60), ab('b2', 'Braten', 60, 'ofen180', ['b1'], 10), ab('b3', 'Aufschneiden', 5, 'hand', ['b2'], 5)];
const creme = [ab('c1', 'Creme rühren', 10, 'hand', [], 600), ab('c2', 'Garnieren', 5, 'hand', ['c1'], 10)];
const abend = (mehr) => ({
  gaenge: [gang('g1', '19:00', { salat }), gang('g2', '20:00', { braten }), gang('g3', '21:00', { creme })], regeln: { pufferAnteil: 0 }, fest: [], dauern: [], ereignisse: [], ...mehr,
});
const S1 = { gang: 'g1', gericht: 'salat', abschnitt: 's1' };
const S2 = { gang: 'g1', gericht: 'salat', abschnitt: 's2' };
const B2 = { gang: 'g2', gericht: 'braten', abschnitt: 'b2' };
const B3 = { gang: 'g2', gericht: 'braten', abschnitt: 'b3' };

const plane = (eingabe) => {
  const plan = planeAblauf(eingabe);
  expect(plan.ok).toBe(true);
  return plan;
};
const zeile = (plan, { gericht: id, abschnitt }) => plan.zeilen.find((x) => x.art === 'abschnitt' && x.gericht === id && x.abschnitt === abschnitt);
const mitGaengen = (eingabe, gaenge) => eingabe.gaenge.map((x) => ({ ...x, beginn: gaenge.find(({ id }) => id === x.id).beginn }));
/** Jeder Plan, den er liefert, auch jeder Ausweg, muss den Prüfer bestehen. */
const aendere = (eingabe, bisher, auftrag) => {
  const antwort = aendereDauer({ eingabe, bisher, ...auftrag });
  for (const { zeilen, hinweise, fest, dauern, ereignisse, lockerVor, gaenge } of antwort.ok ? [antwort] : antwort.statt) {
    expect(pruefePlan({ ...eingabe, zeilen, hinweise, fest, dauern, ereignisse, lockerVor, gaenge: mitGaengen(eingabe, gaenge) })).toEqual([]);
  }
  return antwort;
};

describe('Vor dem Abend', () => {
  const eingabe = abend();
  const bisher = plane(eingabe);

  it('ist danach noch Luft, bleibt der Beginn, und nur das Ende rückt', () => {
    const lose = plane(eingabe);
    const frueher = lose.zeilen.map((x) => (x.abschnitt === S1.abschnitt && x.gericht === S1.gericht ? { ...x, von: x.von - 30, bis: x.bis - 30 } : x));
    const neu = aendere(eingabe, { ...lose, zeilen: frueher }, { wen: S1, minuten: 30 });
    expect(zeile(neu, S1).von).toBe(zeile(lose, S1).von - 30);
    expect(zeile(neu, S2).von).toBe(zeile(lose, S2).von);
  });

  it('kann, was danach kommt, ein wenig rücken, beginnt er nicht früher', () => {
    const zwei = { ...eingabe, gaenge: [gang('g1', '19:00', { sauce: [ab('d1', 'Sauce rühren', 10, 'hand', [], 240)], salat })] };
    const plan = plane(zwei);
    // Der Salat ist zuerst dran, dann die Sauce, und bis zum Anrichten bleiben zehn Minuten
    const lose = { ...plan, zeilen: plan.zeilen.map((x) => (x.abschnitt === 's2' ? x : { ...x, von: x.von - 10, bis: x.bis - 10 })) };
    const D1 = { gang: 'g1', gericht: 'sauce', abschnitt: 'd1' };
    expect(zeile(lose, D1).von).toBe(zeile(lose, S1).bis);
    const neu = aendere(zwei, lose, { wen: S1, minuten: 20 });
    expect(zeile(neu, S1).von).toBe(zeile(lose, S1).von);
    expect(zeile(neu, D1).von).toBe(zeile(lose, D1).von + 5);
  });

  it('geht es nicht anders, beginnt er früher, und die Uhrzeiten der Gänge bleiben', () => {
    const neu = aendere(eingabe, bisher, { wen: S1, minuten: 30 });
    expect(neu).toMatchObject({ ok: true, dauern: [{ ...S1, minuten: 30 }], lockerVor: null, gaenge: [{ id: 'g1', beginn: uhr('19:00') }, { id: 'g2', beginn: uhr('20:00') }, { id: 'g3', beginn: uhr('21:00') }] });
    const { von, bis } = zeile(neu, S1);
    expect(bis - von).toBe(30);
    expect(bis).toBeLessThanOrEqual(zeile(neu, S2).von);
  });

  it('gilt für jeden Schritt, auch für den Ofen, und ersetzt die vorige Dauer', () => {
    const erst = aendere(eingabe, bisher, { wen: B2, minuten: 75 });
    expect(zeile(erst, B2).bis - zeile(erst, B2).von).toBe(75);
    const dann = aendere({ ...eingabe, dauern: erst.dauern }, erst, { wen: B2, minuten: 45 });
    expect(dann.dauern).toEqual([{ ...B2, minuten: 45 }]);
    expect(zeile(dann, B2).bis - zeile(dann, B2).von).toBe(45);
  });

  it('ohne Minuten gilt wieder das Profil', () => {
    const laenger = aendere(eingabe, bisher, { wen: S1, minuten: 30 });
    const zurueck = aendere({ ...eingabe, dauern: laenger.dauern }, laenger, { wen: S1, minuten: null });
    expect(zurueck.dauern).toEqual([]);
    expect(zeile(zurueck, S1).bis - zeile(zurueck, S1).von).toBe(15);
  });

  it('beginnt auf Wunsch zugleich zu einer anderen Uhrzeit', () => {
    const neu = aendere(eingabe, bisher, { wen: S1, minuten: 25, von: uhr('17:00') });
    expect(neu.fest).toEqual([{ ...S1, von: uhr('17:00') }]);
    expect(zeile(neu, S1)).toMatchObject({ von: uhr('17:00'), bis: uhr('17:25') });
  });

  it('ein eigenes Ereignis dauert auch länger, seine Angaben bleiben sonst', () => {
    const tisch = { id: 'x1', minuten: 10, personen: 1, von: null, bis: uhr('18:00'), unterbrechbar: false };
    const mitTisch = abend({ ereignisse: [tisch] });
    const neu = aendere(mitTisch, plane(mitTisch), { wen: { ereignis: 'x1' }, minuten: 30 });
    expect(neu.ereignisse).toEqual([{ ...tisch, minuten: 30 }]);
    expect(neu.dauern).toEqual([]);
    const { von, bis } = neu.zeilen.find(({ ereignis }) => ereignis === 'x1');
    expect(bis - von).toBe(30);
    expect(bis).toBeLessThanOrEqual(uhr('18:00'));
  });
});

describe('Am Abend selbst', () => {
  const eingabe = abend();
  const bisher = plane(eingabe);
  const { von, bis } = zeile(bisher, S2);

  it('dauert der letzte Schritt länger, bietet er den Gang so viel später an wie nötig, und alle danach rücken mit', () => {
    const { ok, statt } = aendere(eingabe, bisher, { wen: S2, minuten: 8, jetzt: von + 3 });
    expect(ok).toBe(false);
    expect(statt[0]).toMatchObject({ um: 5, gang: 'g1', beginn: uhr('19:05'), laenger: [] });
    expect(statt[0].gaenge.map(({ beginn }) => beginn)).toEqual([uhr('19:05'), uhr('20:05'), uhr('21:05')]);
    expect(zeile(statt[0], S2)).toMatchObject({ von, bis: von + 8 });
  });

  it('der Gang davor bleibt, wo er ist', () => {
    const { statt } = aendere(eingabe, bisher, { wen: B3, minuten: 9, jetzt: zeile(bisher, B3).von + 2 });
    expect(statt[0]).toMatchObject({ gang: 'g2' });
    expect(statt[0].gaenge[0]).toEqual({ id: 'g1', beginn: uhr('19:00') });
  });

  it('was noch kommt, geht mit den Gängen mit, statt am alten Platz fertig zu werden und herumzustehen', () => {
    const { statt } = aendere(eingabe, bisher, { wen: B3, minuten: 9, jetzt: zeile(bisher, B3).von + 2 });
    const C2 = { gericht: 'creme', abschnitt: 'c2' };
    expect(statt[0].um).toBeGreaterThan(0);
    expect(zeile(statt[0], C2).von).toBe(zeile(bisher, C2).von + statt[0].um);
  });

  it('was schon fertig ist, darf mit Hinweis länger warten, und die Ausnahme gilt nur für vorher Begonnenes', () => {
    // Der Braten ist gleich fertig und darf zehn Minuten stehen, aber der Salat braucht noch zwanzig
    const eng = abend({ gaenge: [gang('g1', '19:00', { fleisch: [ab('f1', 'Braten', 30, 'herd', [], 0)], salat: [ab('s2', 'Anrichten', 5, 'hand', [], 5)] })] });
    const plan = plane(eng);
    const wen = { gang: 'g1', gericht: 'salat', abschnitt: 's2' };
    const jetzt = zeile(plan, { gericht: 'salat', abschnitt: 's2' }).von + 1;
    const { ok, statt } = aendere(eng, plan, { wen, minuten: 20, jetzt });
    expect(ok).toBe(false);
    expect(statt[0].laenger).toEqual([expect.objectContaining({ art: 'warten', gericht: 'fleisch', abschnitt: 'f1' })]);
    expect(statt[0].lockerVor).toBe(jetzt);
    expect(statt[0].laenger[0].minuten).toBeLessThanOrEqual(120);
  });

  // Nach S1 kommen Würzen, Braten und S2
  const danach = [{ gang: 'g2', gericht: 'braten', abschnitt: 'b1' }, B2, S2].map(schluessel);

  it('nichts Vergangenes bewegt sich; nur was noch wartet, kommt nach „jetzt“', () => {
    const s1 = zeile(bisher, S1);
    const jetzt = von + 3;
    const auftrag = { wen: S1, minuten: jetzt - s1.von + 5, jetzt };
    const { statt } = aendere(eingabe, bisher, { ...auftrag, wartetNoch: danach });
    expect(statt[0]).toMatchObject({ gang: 'g1' });
    expect(zeile(statt[0], S1)).toMatchObject({ von: s1.von, bis: jetzt + 5 });
    [S2, B2, B3].forEach((wen) => expect(zeile(statt[0], wen).von).toBeGreaterThanOrEqual(jetzt + 5));
    // Ohne diese Angabe läuft es schon, und S1 kann nicht mehr davor fertig sein
    expect(aendere(eingabe, bisher, auftrag)).toEqual({ ok: false, statt: [] });
  });

  it('ist es laut Uhr schon Zeit zum Servieren, kommt trotzdem dieser Gang später', () => {
    const jetzt = bis + 2;
    const { statt } = aendere(eingabe, bisher, { wen: S2, minuten: jetzt - von + 5, jetzt });
    expect(statt[0]).toMatchObject({ um: 10, gang: 'g1', beginn: uhr('19:10') });
  });

  it('auch, wenn der Schritt zu einem anderen Gang gehört und nur jemand darauf wartet', () => {
    const jetzt = bis + 2;
    const b1 = { gang: 'g2', gericht: 'braten', abschnitt: 'b1' };
    const { statt } = aendere(eingabe, bisher, { wen: b1, minuten: jetzt - zeile(bisher, b1).von + 3, jetzt, wartetNoch: danach.slice(1) });
    expect(statt[0]).toMatchObject({ gang: 'g1' });
    expect(zeile(statt[0], S2).von).toBeGreaterThanOrEqual(jetzt + 3);
  });

  it('nach dem letzten Gang gibt es keinen Ausweg', () => {
    expect(aendere(eingabe, bisher, { wen: S1, minuten: 500, jetzt: uhr('21:30') })).toEqual({ ok: false, statt: [] });
  });
});
