/** Was vor dem Tag des Essens geschieht: wie sich die Arbeit verteilt, was dort schon getan ist, und was der Kalender dort erlaubt. */
import { fuerPlanung } from '../ablaufprofil/bereinigen';
import { planeAbend } from './planeAbend';
import { planeAblauf } from './planer';
import { pruefePlan } from './pruefer';
import { verschiebe } from './verschieben';
import { fuerKalender, fuerPlaner, mitVortag, nurAmVortag, ohneVortag, planbarAb, tageUebrig, vorschauAufTage, zeilenVergangenerTage, zeilenVomVortag } from './vortag';
import { ab, gericht, uhr } from './__fixtures__/profil';

const mit = (stufe, mehr) => ({ stufe, ...mehr });
const vortagUm = (zeit) => uhr(zeit) - 1440;

const suppe = [
  ab('s1', 'Gemüse schneiden', 20, 'hand', [], 0, mit('kuehl')),
  ab('s2', 'Suppe kochen', 30, 'herd', ['s1'], 0, mit('vortag')),
  ab('s3', 'Pürieren', 10, 'hand', ['s2'], 0, mit('vortag')),
  ab('s4', 'Anrichten', 5, 'hand', ['s3'], 0, mit('sofort')),
];
const braten = [
  ab('b1', 'Würzen', 10, 'hand', [], 0, mit('kuehl')),
  ab('b2', 'Braten', 60, 'ofen180', ['b1'], 0, mit('sofort')),
  ab('b3', 'Sauce rühren', 10, 'hand+herd', [], 0, mit('kurz', { rezepte: ['fond'] })),
];
const fond = [ab('f1', 'Knochen rösten', 15, 'hand+herd', [], 0, mit('kuehl')), ab('f2', 'Fond kochen', 120, 'herd', ['f1'], 0, mit('vortag'))];

const abend = ({ ersterGang = '19:00', personen = 1 } = {}) => ({
  gaenge: [
    { id: 'g1', art: 'vorspeise', beginn: uhr(ersterGang), gerichte: [gericht('suppe', suppe)] },
    { id: 'g2', art: 'hauptgang', beginn: uhr(ersterGang) + 60, gerichte: [gericht('braten', braten)] },
  ],
  verlinkt: [gericht('fond', fond)],
  regeln: { personen },
  fest: [],
  ereignisse: [],
});
/** Nur diese Rezepte dürfen auf die Tage davor, alle anderen bleiben am Tag selbst */
const nur = (eingabe, vortag, tage = 1) => ({
  tage: vortag.length > 0 ? tage : 0,
  amTag: [...eingabe.gaenge.flatMap(({ gerichte }) => gerichte), ...(eingabe.verlinkt ?? [])].map(({ id }) => id).filter((id) => !vortag.includes(id)),
});
/** Rechnet wie die App und hält jeden Plan dem Prüfer hin. `vortag`: siehe `nur` */
const rechne = (eingabe, { vortag = [], zeilen = [], jetzt = null, ...wahl } = {}) => {
  const alles = fuerPlaner(eingabe, { ...nur(eingabe, vortag), ...wahl, zeilen, jetzt });
  const plan = planeAbend(alles, jetzt);
  // Passte nicht alles auf die Tage davor, gilt der Wunsch danach nur noch zum Teil
  if (plan.ok) expect(pruefePlan({ ...(plan.wenigerVorher ? nurAmVortag(alles, []) : alles), ...plan, ereignisse: plan.ereignisse })).toEqual([]);
  return plan;
};
const schritt = (plan, id) => plan.zeilen.find((zeile) => zeile.art === 'abschnitt' && zeile.abschnitt === id);
const amVortag = (plan) => plan.zeilen.filter(({ art, von }) => art === 'abschnitt' && von < 0).map(({ abschnitt }) => abschnitt).sort();

describe('tageUebrig', () => {
  it('ab 22 Uhr zählt der heutige Tag nicht mehr, ohne Uhr stehen alle bevor', () => {
    expect([null, vortagUm('21:59'), vortagUm('22:00'), 600].map((jetzt) => tageUebrig(1, jetzt))).toEqual([1, 1, 0, 0]);
    expect([null, -9999, vortagUm('21:59') - 1440, vortagUm('22:00') - 1440, vortagUm('0:00'), 1439].map((jetzt) => tageUebrig(3, jetzt))).toEqual([3, 3, 2, 1, 1, 0]);
  });

  it('planen lässt sich noch ab heute früh, ab 22 Uhr erst ab morgen, ohne Uhr alles', () => {
    const tageVorher = [null, vortagUm('9:00') - 1440, vortagUm('21:59') - 1440, vortagUm('22:00') - 1440, vortagUm('9:00'), vortagUm('22:00'), 600].map((jetzt) => planbarAb(jetzt) / -1440);
    expect(tageVorher).toEqual([Infinity, 2, 2, 1, 1, 0, 0]);
  });
});

describe('Ein Tag davor', () => {
  it('ohne ihn bleibt alles am Tag selbst, auch wenn es dann nicht aufgeht', () => {
    expect(amVortag(rechne(abend()))).toEqual([]);
    const mitPlaetzchen = abend();
    mitPlaetzchen.gaenge[1].gerichte.push(gericht('plaetzchen', [ab('p1', 'Plätzchen backen', 700, 'hand', [], 0, mit('haltbar'))]));
    expect(rechne(mitPlaetzchen)).toMatchObject({ ok: false, bewiesen: true });
    expect(amVortag(rechne(mitPlaetzchen, { vortag: ['plaetzchen'] }))).toEqual(['p1']);
  });

  it('legt vom Rezept dorthin, was sich hält, samt allem davor; der Rest bleibt', () => {
    const plan = rechne(abend(), { vortag: ['suppe'] });
    expect(amVortag(plan)).toEqual(['s1', 's2', 's3']);
    expect(schritt(plan, 's3').bis).toBeLessThanOrEqual(vortagUm('22:00'));
    expect(schritt(plan, 's4').von).toBeGreaterThan(uhr('18:00'));
    expect(plan.hinweise).toContainEqual(expect.objectContaining({ art: 'kalt_stellen', gericht: 'suppe', abschnitt: 's3' }));
  });

  it('gilt nur für das ausgewählte Rezept, nicht für das, was es verlinkt', () => {
    expect(amVortag(rechne(abend(), { vortag: ['braten'] }))).toEqual([]);
    expect(amVortag(rechne(abend(), { vortag: ['fond'] }))).toEqual(['f1', 'f2']);
  });

  it('was das Rezept dafür aus einem verlinkten braucht, hält auch für ein anderes Gericht über Nacht', () => {
    const eingabe = abend();
    eingabe.gaenge[0].gerichte = [gericht('suppe', suppe.map((x) => (x.id === 's2' ? { ...x, rezepte: ['fond'] } : x)))];
    const plan = rechne(eingabe, { vortag: ['suppe', 'fond'] });
    expect(amVortag(plan)).toEqual(['f1', 'f2', 's1', 's2', 's3']);
    expect(schritt(plan, 'b3').von).toBeGreaterThan(uhr('19:00'));
    // Soll das verlinkte erst am Tag selbst dran sein, bleibt auch die Suppe dort
    expect(amVortag(rechne(eingabe, { vortag: ['suppe'] }))).toEqual([]);
  });

  it('von Hand auf den Tag selbst gelegt gilt vor „am Vortag“, auch für alles, was darauf aufbaut', () => {
    const eingabe = { ...abend(), fest: [{ gang: 'g1', gericht: 'suppe', abschnitt: 's2', von: uhr('12:00') }] };
    const plan = rechne(eingabe, { vortag: ['suppe', 'fond'] });
    expect(schritt(plan, 's2').von).toBe(uhr('12:00'));
    expect(schritt(plan, 's3').von).toBeGreaterThanOrEqual(uhr('12:30'));
    expect(amVortag(plan)).toEqual(['f1', 'f2']);
  });

  it('von Hand auf den Vortag gelegt bleibt dort, auch wenn niemand das Rezept ausgewählt hat', () => {
    const fest = [{ gang: 'g1', gericht: 'suppe', abschnitt: 's3', von: vortagUm('20:00') }];
    const plan = rechne({ ...abend(), fest });
    expect(plan.fest).toEqual(fest);
    expect(amVortag(plan)).toEqual(['s1', 's2', 's3']);
  });

  it('reicht der Vorabend nicht mehr für ein Rezept, bleibt es am Tag selbst', () => {
    const eingabe = abend();
    eingabe.gaenge[1].gerichte.push(gericht('nuesse', [ab('n1', 'Nüsse rösten', 10, 'hand+herd', [], 0, mit('haltbar'))]));
    const rechneAb = (zeit) => rechne(eingabe, { tage: 1, amTag: [], jetzt: vortagUm(zeit) });
    // Die Suppe braucht eine gute Stunde, den Fond müsste jemand mitten in der Nacht vom Herd nehmen
    expect(amVortag(rechneAb('20:30'))).toEqual(['n1', 's1', 's2', 's3']);
    expect(amVortag(rechneAb('21:30'))).toEqual(['n1']);
    expect(rechneAb('21:30').zuSpaet).toBeUndefined();
    // Ab 22 Uhr kommt alles auf den Tag selbst
    expect(amVortag(rechneAb('22:00'))).toEqual([]);
  });

  it('geht es auch ohne ihn nicht auf, liegt es nicht an ihm', () => {
    // Um 7 Uhr müsste nachts jemand anrichten
    const plan = rechne(abend({ ersterGang: '7:00' }), { vortag: ['suppe'] });
    expect(plan).toMatchObject({ ok: false, bewiesen: true });
    expect(plan.fehler).toBeUndefined();
  });
});

describe('Mehrere Tage davor', () => {
  const festessen = () => ({
    gaenge: [
      { id: 'v', art: 'vorspeise', beginn: uhr('19:00'), gerichte: [gericht('suppe', [
        ab('s1', 'Gemüse schneiden', 15, 'hand', [], 0, mit('kuehl')),
        ab('s2', 'Suppe kochen', 25, 'hand+herd', ['s1'], 0, mit('vortag', { rezepte: ['fond'] })),
        ab('s3', 'Anrichten', 5, 'hand', ['s2'], 0, mit('sofort')),
      ])] },
      { id: 'h', art: 'hauptgang', beginn: uhr('20:00'), gerichte: [
        gericht('gulasch', [
          ab('g1', 'Fleisch schneiden', 25, 'hand', [], 0, mit('kuehl', { empfindlich: ['fleisch'] })),
          ab('g2', 'Anbraten', 25, 'hand+herd', ['g1'], 0, mit('sofort')),
          ab('g3', 'Schmoren', 150, 'herd', ['g2'], 0, mit('vortag')),
          ab('g4', 'Abschmecken', 5, 'hand+herd', ['g3'], 0, mit('sofort')),
        ]),
        gericht('knoedel', [ab('n1', 'Teig kneten', 20, 'hand', [], 0, mit('kuehl')), ab('n2', 'Kochen', 20, 'herd', ['n1'], 0, mit('sofort'))]),
      ] },
      { id: 'd', art: 'dessert', beginn: uhr('21:00'), gerichte: [gericht('creme', [
        ab('c1', 'Krokant kochen', 20, 'hand+herd', [], 0, mit('haltbar')),
        ab('c2', 'Creme kochen', 25, 'hand+herd', [], 0, mit('vortag')),
        ab('c3', 'Anrichten', 8, 'hand', ['c1', 'c2'], 0, mit('sofort')),
      ])] },
    ],
    verlinkt: [gericht('fond', [ab('f1', 'Fond ansetzen', 20, 'hand+herd', [], 0, mit('sofort')), ab('f2', 'Köcheln', 180, 'herd', ['f1'], 0, mit('vortag'))])],
    regeln: { personen: 1 },
    fest: [],
    ereignisse: [],
  });
  const jeTag = (plan) => {
    const tage = {};
    for (const { art, von, abschnitt } of plan.zeilen) if (art === 'abschnitt') (tage[Math.floor(von / 1440)] ??= []).push(abschnitt);
    return Object.fromEntries(Object.entries(tage).map(([tag, ids]) => [tag, ids.sort().join(' ')]));
  };
  const plane = (mehr) => rechne(festessen(), { amTag: [], ...mehr });

  it('legt so viel wie möglich auf den Vortag, und nur, was ihn füllt, noch weiter nach vorn', () => {
    expect(jeTag(plane({ tage: 0 }))).toEqual({ 0: 'c1 c2 c3 f1 f2 g1 g2 g3 g4 n1 n2 s1 s2 s3' });
    expect(jeTag(plane({ tage: 1 }))).toEqual({ '-1': 'c1 c2 f1 f2 g1 g2 g3 s1 s2', 0: 'c3 g4 n1 n2 s3' });
    expect(jeTag(plane({ tage: 2 }))).toEqual({ '-2': 'c1 f1 f2', '-1': 'c2 g1 g2 g3 s1 s2', 0: 'c3 g4 n1 n2 s3' });
  });

  it('ein weiterer Tag kommt nur dazu, wenn der andere davon spürbar leerer wird', () => {
    const dessert = (...trocken) => ({
      ...festessen(),
      verlinkt: [],
      gaenge: [{ id: 'd', art: 'dessert', beginn: uhr('20:00'), gerichte: [gericht('creme', [
        ...trocken.map((minuten, i) => ab(`c${i + 1}`, 'Krokant kochen', minuten, 'hand+herd', [], 0, mit('haltbar'))),
        ab('k1', 'Teig kühlen', 480, 'kalt', [], 0, mit('haltbar')),
        ab('z', 'Anrichten', 8, 'hand', ['k1', ...trocken.map((_, i) => `c${i + 1}`)], 0, mit('sofort')),
      ])] }],
    });
    // Es blieben nur zwei Griffe übrig
    expect(jeTag(rechne(dessert(20), { tage: 2, amTag: [] }))).toEqual({ '-1': 'c1 k1', 0: 'z' });
    expect(jeTag(rechne(dessert(20, 3), { tage: 2, amTag: [] }))).toEqual({ '-1': 'c1 c2 k1', 0: 'z' });
    expect(jeTag(rechne(dessert(20, 10), { tage: 2, amTag: [] }))).toEqual({ '-2': 'c1', '-1': 'c2 k1', 0: 'z' });
  });

  it('ein dritter Tag ändert nichts, wenn sich nichts so lange hält', () => {
    expect(plane({ tage: 3 }).zeilen).toEqual(plane({ tage: 2 }).zeilen);
  });

  it('Rezepte, die am Tag selbst bleiben sollen, bleiben dort, samt dem, was ohne sie nicht ginge', () => {
    expect(jeTag(plane({ tage: 2, amTag: ['gulasch'] }))[0]).toContain('g1 g2 g3 g4');
    // Ohne Fond keine Suppe
    expect(jeTag(plane({ tage: 2, amTag: ['fond'] }))[0]).toBe('c3 f1 f2 g4 n1 n2 s1 s2 s3');
  });

  it('nutzt nur die Tage, die noch kommen', () => {
    expect(jeTag(plane({ tage: 2, jetzt: vortagUm('10:00') }))).toEqual(jeTag(plane({ tage: 1 })));
    expect(jeTag(plane({ tage: 2, jetzt: vortagUm('22:00') }))).toEqual(jeTag(plane({ tage: 0 })));
  });

  it('was der erste Tag geschafft hat, steht am zweiten genau so da', () => {
    const vorher = plane({ tage: 2 });
    const jetzt = vortagUm('10:00');
    const plan = plane({ tage: 2, zeilen: vorher.zeilen, jetzt });
    const ersterTag = (zeilen) => zeilenVergangenerTage(zeilen, jetzt);
    expect(ersterTag(vorher.zeilen).map(({ abschnitt }) => abschnitt)).toEqual(expect.arrayContaining(['c1', 'f1', 'f2']));
    expect(ersterTag(plan.zeilen)).toEqual(ersterTag(vorher.zeilen));
    expect(jeTag(plan)).toEqual(jeTag(vorher));
    // Ist der Krokant nichts geworden, kommt nur er auf den zweiten
    const ohneKrokant = plane({ tage: 2, zeilen: vorher.zeilen.filter(({ abschnitt }) => abschnitt !== 'c1'), jetzt });
    expect(jeTag(ohneKrokant)).toEqual({ '-2': 'f1 f2', '-1': 'c1 c2 g1 g2 g3 s1 s2', 0: 'c3 g4 n1 n2 s3' });
  });

  it('ist am Vortag wenig Zeit, kommt nur dorthin, was noch hineinpasst', () => {
    const termin = { id: 'x', minuten: 720, personen: 1, von: vortagUm('8:00'), bis: null, unterbrechbar: false };
    const plan = rechne({ ...festessen(), ereignisse: [termin] }, { tage: 2, amTag: [] });
    expect(plan).toMatchObject({ ok: true, geloest: [] });
    // Das Gulasch müsste sonst jemand mitten in der Nacht vom Herd nehmen, und noch einen Tag früher hielte es nicht bis zum Essen
    expect(jeTag(plan)).toEqual({ '-2': 'c1 f1 f2', '-1': 'c2 s1 s2', 0: 'c3 g1 g2 g3 g4 n1 n2 s3' });
  });

  const trocknen = (...grade) => ({
    ...festessen(),
    verlinkt: [],
    gaenge: [{
      id: 'h',
      art: 'hauptgang',
      beginn: uhr('20:00'),
      gerichte: grade.map((grad, i) => ['a', 'b', 'c'][i]).map((id, i) => (
        gericht(id, [ab(`${id}1`, 'Vorbereiten', 20, 'hand', [], 0, mit('kuehl')), ab(`${id}2`, 'Trocknen', 420, `ofen${grade[i]}`, [`${id}1`], 0, mit('haltbar'))]))),
    }],
  });

  it('reicht der Platz im Ofen nicht für alles, bleibt ein Teil am Tag selbst, statt weiter vorn zu liegen als eingestellt', () => {
    const plan = rechne(trocknen(120, 160), { tage: 1, amTag: [] });
    expect(plan).toMatchObject({ ok: true, wenigerVorher: true });
    expect(jeTag(plan)).toEqual({ '-1': 'a1 a2', 0: 'b1 b2' });
    // Mit einem zweiten Tag hat beides Platz
    const zwei = rechne(trocknen(120, 160), { tage: 2, amTag: [] });
    expect(zwei.wenigerVorher).toBeUndefined();
    expect(jeTag(zwei)).toEqual({ '-2': 'a1 a2', '-1': 'b1 b2' });
  });

  it('kommt alles auf denselben Tag nicht unter, rückt es auf einen anderen der eingestellten, und mehr werden es nie', () => {
    // `verteile` kennt den Ofen nicht: Zwei der drei Backbleche sollen auf den Vortag
    const drei = trocknen(120, 160, 200);
    expect(jeTag(rechne(drei, { tage: 2, amTag: [] }))).toEqual({ '-2': 'b1 b2', '-1': 'a1 a2', 0: 'c1 c2' });
    const plan = rechne(drei, { tage: 1, amTag: [] });
    expect(plan).toMatchObject({ ok: false, bewiesen: true });
    // Die Begründung ist dieselbe wie ohne Vortag
    expect(plan.konflikte).toEqual(rechne(drei).konflikte);
  });

  it('was länger braucht oder jemand selbst dorthin gelegt hat, liegt weiter vorn als eingestellt', () => {
    const eingabe = festessen();
    eingabe.gaenge[1].gerichte.push(gericht('sauerbraten', [
      ab('m1', 'Einlegen', 15, 'hand', [], 0, mit('kuehl')),
      ab('m2', 'Marinieren', 2160, 'kalt', ['m1'], 0, mit('vortag')),
      ab('m3', 'Schmoren', 120, 'herd', ['m2'], 0, mit('sofort')),
    ]));
    const plan = rechne(eingabe, { tage: 1, amTag: [] });
    expect(jeTag(plan)).toEqual({ '-2': 'm1 m2', '-1': 'c1 c2 f1 f2 g1 g2 g3 s1 s2', 0: 'c3 g4 m3 n1 n2 s3' });
    const fest = [{ gang: 'd', gericht: 'creme', abschnitt: 'c1', von: vortagUm('21:00') - 1440 }];
    expect(jeTag(rechne({ ...festessen(), fest }, { tage: 1, amTag: [] }))).toEqual({ '-2': 'c1', '-1': 'c2 f1 f2 g1 g2 g3 s1 s2', 0: 'c3 g4 n1 n2 s3' });
  });

  it('passt etwas von Hand Festgelegtes nicht mehr, verteilt sich der Rest trotzdem', () => {
    // So früh gekocht hält der Krokant nicht bis zum Essen
    const fest = [{ gang: 'd', gericht: 'creme', abschnitt: 'c1', von: vortagUm('12:00') - 1440 }, { gang: 'd', gericht: 'creme', abschnitt: 'c2', von: vortagUm('9:00') }];
    const plan = rechne({ ...festessen(), fest }, { tage: 1, amTag: [] });
    expect(plan).toMatchObject({ ok: true, fest: [fest[1]], geloest: [{ gang: 'd', gericht: 'creme', abschnitt: 'c1' }] });
    expect(plan.wenigerVorher).toBeUndefined();
    expect(jeTag(plan)).toEqual({ '-1': 'c1 c2 f1 f2 g1 g2 g3 s1 s2', 0: 'c3 g4 n1 n2 s3' });
    // Zwölf Stunden anrichten müsste schon in der Nacht beginnen
    const dauern = [{ gang: 'v', gericht: 'suppe', abschnitt: 's3', minuten: 720 }];
    const ohneDauer = rechne({ ...festessen(), dauern }, { tage: 1, amTag: [] });
    expect(ohneDauer).toMatchObject({ ok: true, dauern: [], geloesteDauern: dauern });
    expect(jeTag(ohneDauer)).toEqual(jeTag(plan));
  });

  it('der Prüfer merkt, wenn etwas weiter vorn liegt', () => {
    const alles = fuerPlaner(festessen(), { tage: 1, amTag: [], zeilen: [], jetzt: null });
    const plan = plane({ tage: 2 });
    expect(alles.gaenge.flatMap(({ gerichte }) => gerichte).map(({ vorher }) => vorher)).toEqual([-1440, -1440, -1440, -1440]);
    expect(pruefePlan({ ...alles, ...plan }).filter(({ regel }) => regel === 'vorlauf').map(({ abschnitt }) => abschnitt).sort()).toEqual(['c1', 'f1', 'f2']);
  });

  it('was jemand auf eine Uhrzeit gelegt hat, geht vor', () => {
    const fest = [{ gang: 'h', gericht: 'gulasch', abschnitt: 'g3', von: uhr('12:00') }, { gang: 'd', gericht: 'creme', abschnitt: 'c1', von: vortagUm('9:00') }];
    const plan = rechne({ ...festessen(), fest }, { tage: 2, amTag: [] });
    expect(plan).toMatchObject({ fest: expect.arrayContaining(fest), geloest: [] });
    expect(jeTag(plan)).toEqual({ '-2': 'f1 f2', '-1': 'c1 c2 s1 s2', 0: 'c3 g1 g2 g3 g4 n1 n2 s3' });
  });
});

describe('Am Vortag getan', () => {
  const vorher = rechne(abend(), { vortag: ['suppe', 'fond'] });
  const weiter = (jetzt, mehr) => rechne(abend(), { vortag: ['suppe', 'fond'], zeilen: vorher.zeilen, jetzt, ...mehr });

  it('steht am Tag selbst genau so da, und der Rest wird neu gerechnet', () => {
    const plan = weiter(uhr('10:00'));
    expect(zeilenVomVortag(plan.zeilen)).toEqual(zeilenVomVortag(vorher.zeilen));
    expect(amVortag(plan)).toEqual(['f1', 'f2', 's1', 's2', 's3']);
    expect(plan.zeilen.filter(({ von }) => von >= 0).every(({ von }) => von >= uhr('10:00'))).toBe(true);
  });

  it('noch am Vorabend: Begonnenes bleibt, der Rest kommt danach', () => {
    const jetzt = schritt(vorher, 's2').von + 5;
    const plan = weiter(jetzt);
    expect(['s1', 's2'].map((id) => schritt(plan, id))).toEqual(['s1', 's2'].map((id) => schritt(vorher, id)));
    expect(schritt(plan, 's3').von).toBeGreaterThanOrEqual(schritt(vorher, 's2').bis);
  });

  it('was nicht geschafft ist, kommt mit allem, was darauf aufbaut, auf den Tag selbst', () => {
    const ohneFond = weiter(uhr('10:00'), { zeilen: vorher.zeilen.filter(({ gericht: id }) => id !== 'fond') });
    expect(amVortag(ohneFond)).toEqual(['s1', 's2', 's3']);
    // Fehlt nur der erste Schritt, kann auch die Suppe nicht fertig sein
    const ohneSchneiden = weiter(uhr('10:00'), { zeilen: vorher.zeilen.filter(({ abschnitt }) => abschnitt !== 's1') });
    expect(amVortag(ohneSchneiden)).toEqual(['f1', 'f2']);
  });

  it('wartet weiter nur, so lange es darf: Verschiebt sich das Essen zu weit, muss jemand sagen, dass es neu gemacht wird', () => {
    const spaeter = abend();
    spaeter.gaenge.forEach((gang) => { gang.beginn += 1440; });
    const jetzt = uhr('10:00');
    const alles = fuerPlaner(spaeter, { ...nur(spaeter, ['suppe']), zeilen: vorher.zeilen, jetzt });
    expect(planeAbend(alles, jetzt)).toEqual({ ok: false, fehler: 'vortag' });
    // Die Begründung kennt nur Regeln für das, was noch kommt
    expect(planeAblauf(alles)).toMatchObject({ ok: false, konflikte: [] });
  });

  it('mitten in der Vorarbeit neu gerechnet, bleibt es stehen, und der Rest beginnt ab jetzt', () => {
    const jetzt = schritt(vorher, 'b1').von + 3;
    const fest = [{ gang: 'g1', gericht: 'suppe', abschnitt: 's3', von: schritt(vorher, 's3').von }];
    const plan = rechne({ ...abend(), fest }, { vortag: ['suppe', 'fond'], zeilen: vorher.zeilen, jetzt });
    expect(plan).toMatchObject({ ok: true, fest, geloest: [] });
    expect(plan.zuSpaet).toBeUndefined();
    expect(amVortag(plan)).toEqual(['f1', 'f2', 's1', 's2', 's3']);
    expect(schritt(plan, 'b1').von).toBeGreaterThanOrEqual(jetzt);
  });

  const aufgewaermt = (plan) => plan.zeilen.filter(({ art }) => art === 'aufwaermen');
  const rotkohl = gericht('rotkohl', [ab('r1', 'Rotkohl kochen', 60, 'herd', [], 0, mit('vortag', { heissWeiter: true }))]);

  it('aufgewärmt wird erst zum Essen, und nur einmal', () => {
    const eingabe = abend();
    eingabe.gaenge[1].gerichte.push(rotkohl);
    const gestern = rechne(eingabe, { vortag: ['rotkohl'] });
    expect(aufgewaermt(gestern)).toEqual([expect.objectContaining({ gericht: 'rotkohl' })]);
    const heute = rechne(eingabe, { vortag: ['rotkohl'], zeilen: gestern.zeilen, jetzt: uhr('10:00') });
    expect(schritt(heute, 'r1').von).toBe(schritt(gestern, 'r1').von);
    expect(aufgewaermt(heute)).toEqual([expect.objectContaining({ gericht: 'rotkohl' })]);
    expect(aufgewaermt(heute)[0].von).toBeGreaterThan(uhr('19:00'));
  });

  it('fehlt am Tag selbst die Zeit, auch Frisches noch einmal zu wärmen, bleibt nur dieses warm', () => {
    const eintopf = gericht('eintopf', [ab('e1', 'Eintopf kochen', 20, 'hand+herd', [], 0, mit('kuehl', { heissWeiter: true })), ab('e2', 'Anrichten', 5, 'hand', ['e1'], 0, mit('sofort'))]);
    const eingabe = { ...abend(), gaenge: [{ id: 'g', art: 'hauptgang', beginn: uhr('20:00'), gerichte: [eintopf, rotkohl] }], verlinkt: [] };
    const gestern = rechne(eingabe, { vortag: ['rotkohl'] });
    const heute = rechne(eingabe, { vortag: ['rotkohl'], zeilen: gestern.zeilen, jetzt: uhr('19:30') });
    expect(heute.zuSpaet).toBeUndefined();
    expect(schritt(heute, 'e1').von).toBeGreaterThanOrEqual(uhr('19:30'));
    expect(aufgewaermt(heute).map((zeile) => zeile.gericht)).toEqual(['rotkohl']);
  });

  it('was schon am Vortag aufgewärmt wurde, steht weiter da und braucht heute nichts', () => {
    // Zwischen Kochen und Pürieren vergingen Stunden
    const fest = [['s2', '15:00'], ['s3', '20:00']].map(([abschnitt, zeit]) => ({ gang: 'g1', gericht: 'suppe', abschnitt, von: vortagUm(zeit) }));
    const eingabe = { ...abend(), fest };
    eingabe.gaenge[0].gerichte = [gericht('suppe', suppe.map((x) => (x.id === 's2' ? { ...x, heissWeiter: true } : x)))];
    const gestern = rechne(eingabe);
    expect(aufgewaermt(gestern)).toEqual([expect.objectContaining({ gericht: 'suppe', abschnitt: 's2' })]);
    expect(aufgewaermt(gestern)[0].bis).toBeLessThanOrEqual(vortagUm('20:00'));
    const heute = rechne(eingabe, { zeilen: gestern.zeilen, jetzt: uhr('10:00') });
    expect(heute.fest).toEqual(fest);
    expect(aufgewaermt(heute)).toEqual(aufgewaermt(gestern));
  });

  it('das Aufwärmen von heute zählt nie als getan, auch wenn die Uhrzeit dafür vorbei ist', () => {
    const eingabe = abend();
    eingabe.gaenge[1].gerichte.push(rotkohl);
    const { zeilen } = rechne(eingabe, { vortag: ['rotkohl'] });
    const [warm] = zeilen.filter(({ art }) => art === 'aufwaermen');
    const { getan } = fuerPlaner(eingabe, { ...nur(eingabe, ['rotkohl']), zeilen, jetzt: warm.bis });
    expect(getan).toMatchObject([{ gericht: 'rotkohl', laeuft: false }]);
    expect(getan[0].zeilen).toEqual(zeilen.filter(({ gericht: id, von }) => id === 'rotkohl' && von < 0));
  });

  it('warm bleibt es auch nach der Reserve noch 20 Minuten, erst danach muss es noch einmal auf den Herd', () => {
    const samtsuppe = gericht('samtsuppe', [ab('x1', 'Suppe rühren', 40, 'hand+herd', [], 0, mit('vortag', { heissWeiter: true })), ab('x2', 'Pürieren', 10, 'hand', ['x1'], 0, mit('vortag'))]);
    const eingabe = { ...abend(), gaenge: [{ id: 'g', art: 'vorspeise', beginn: uhr('19:00'), gerichte: [samtsuppe] }], verlinkt: [] };
    const gestern = rechne(eingabe, { vortag: ['samtsuppe'] });
    const { von, bis, puffer } = schritt(gestern, 'x1');
    expect(puffer).toBe(12);
    const pueriereNach = (minuten) => {
      const fest = [{ gang: 'g', gericht: 'samtsuppe', abschnitt: 'x2', von: bis + puffer + minuten }];
      return aufgewaermt(rechne({ ...eingabe, fest }, { vortag: [], zeilen: gestern.zeilen, jetzt: von + 5 }));
    };
    expect([20, 21].map((minuten) => pueriereNach(minuten).length)).toEqual([0, 1]);
  });

  it('was eben erst fertig wurde, ist noch heiß genug, auch wenn die Zeit fehlt, es noch einmal zu wärmen', () => {
    const suppen = [gericht('suppe', [ab('x1', 'Suppe kochen', 30, 'herd', [], 0, mit('vortag', { heissWeiter: true })), ab('x2', 'Pürieren', 10, 'hand', ['x1'], 0, mit('vortag'))])];
    const eingabe = { ...abend(), gaenge: [{ id: 'g', art: 'vorspeise', beginn: uhr('19:00'), gerichte: suppen }], verlinkt: [] };
    const gekocht = { art: 'abschnitt', gang: 'g', gericht: 'suppe', abschnitt: 'x1', von: vortagUm('21:05'), bis: vortagUm('21:35') };
    const jetzt = vortagUm('21:45');
    const plan = planeAblauf({ ...fuerPlaner(eingabe, { ...nur(eingabe, ['suppe']), zeilen: [gekocht], jetzt }), fruehestens: jetzt });
    expect(aufgewaermt(plan)).toEqual([]);
    expect(schritt(plan, 'x2').von).toBeLessThanOrEqual(vortagUm('21:50'));
  });

  it('ein Ofen, der gerade für etwas anderes heizt, hilft nur bei derselben Temperatur', () => {
    const brot = { ...abend(), gaenge: [{ id: 'g', art: 'dessert', beginn: uhr('19:00'), gerichte: [gericht('brot', [ab('b', 'Backen', 30, 'ofen220', [], 0, mit('haltbar'))])] }], verlinkt: [] };
    const um = (grad) => planeAblauf({
      ...fuerPlaner(brot, { ...nur(brot, ['brot']), zeilen: [], jetzt: null }),
      heizt: [{ art: 'vorheizen', geraet: 'ofen', grad, heizart: 'ober_unterhitze', von: vortagUm('21:05'), bis: vortagUm('21:20') }],
      fruehestens: vortagUm('21:19'),
    });
    // Neu geheizt wäre das Brot erst um 21:34 Uhr drin und nicht vor der Nachtruhe fertig
    expect(um(220).ok).toBe(true);
    // Der Planer beweist es selbst und muss sich nicht erst vom Prüfer berichtigen lassen
    expect(um(180)).toMatchObject({ ok: false, bewiesen: true });
  });

  it('was in Folie statt im Ofen ruht, tut das weiter; der Ofen gehört so lange dem, was darin ist', () => {
    const pastete = gericht('pastete', [ab('p', 'Backen', 30, 'ofen200', [], 0, mit('sofort')), ab('r', 'Ruhen', 40, 'ofenaus', ['p'], 0, mit('haltbar'))]);
    const brot = gericht('brot', [ab('b', 'Backen', 60, 'ofen200', [], 0, mit('haltbar'))]);
    const eingabe = { ...abend(), gaenge: [{ id: 'g', art: 'vorspeise', beginn: uhr('19:00'), gerichte: [pastete, brot] }], verlinkt: [] };
    const vortag = ['pastete', 'brot'];
    const gestern = rechne(eingabe, { vortag, jetzt: vortagUm('20:35') });
    const { von, bis, ersatz } = schritt(gestern, 'r');
    expect(ersatz).toBe('folie');
    expect(schritt(gestern, 'b').bis).toBeGreaterThan(von + 5);
    for (const jetzt of [von + 5, bis + 5, uhr('10:00')]) expect([jetzt, rechne(eingabe, { vortag, zeilen: gestern.zeilen, jetzt }).zeilen]).toEqual([jetzt, gestern.zeilen]);
  });

  it('braucht kein Gerät mehr, auch wenn die Rezepte inzwischen etwas anderes sagen', () => {
    const backe = (grad) => {
      const eingabe = abend();
      eingabe.gaenge[1].gerichte.push(...[['kekse', 180], ['brot', grad]].map(([id, hitze]) => gericht(id, [ab(id, 'Backen', 40, `ofen${hitze}`, [], 0, mit('haltbar'))])));
      return eingabe;
    };
    const vortag = ['kekse', 'brot'];
    const gestern = rechne(backe(180), { vortag });
    const [kekse, brot] = vortag.map((id) => schritt(gestern, id));
    expect(Math.max(kekse.von, brot.von)).toBeLessThan(Math.min(kekse.bis, brot.bis)); // beide zugleich im Ofen
    const heute = rechne(backe(220), { vortag, zeilen: gestern.zeilen, jetzt: uhr('10:00') });
    expect(vortag.map((id) => schritt(heute, id).von)).toEqual([kekse.von, brot.von]);
  });

  it('bindet niemanden mehr: Zur selben Zeit passt etwas anderes', () => {
    const { von } = schritt(vorher, 's1');
    const jetzt = von + 1;
    const ereignis = { id: 'x', minuten: 10, personen: 1, von: schritt(vorher, 's1').bis + 1, bis: null, unterbrechbar: false };
    const eingabe = { ...abend(), ereignisse: [ereignis] };
    // Der Schritt läuft noch und braucht seine Person, danach ist sie frei
    expect(rechne(eingabe, { vortag: ['suppe'], zeilen: vorher.zeilen, jetzt }).ok).toBe(true);
    const mitten = { ...ereignis, von: von + 5 };
    const waehrend = rechne({ ...abend(), ereignisse: [mitten] }, { vortag: ['suppe'], zeilen: vorher.zeilen, jetzt });
    expect(waehrend.geloest ?? 'kein Plan').not.toEqual([]);
    const danach = rechne({ ...abend(), ereignisse: [mitten] }, { vortag: ['suppe'], zeilen: vorher.zeilen, jetzt: uhr('10:00') });
    expect(danach).toMatchObject({ ok: true, geloest: [] });
  });
});

describe('Läuft am Vorabend alles nach Plan', () => {
  // Der Teig darf nur kurz stehen, die Kekse kommen in den heißen Ofen, und der Sirup will zwischendurch vom Herd.
  const backabend = {
    gaenge: [{ id: 'g', art: 'dessert', beginn: uhr('19:00'), gerichte: [
      gericht('kuchen', [ab('k1', 'Teig rühren', 40, 'hand', [], 0, mit('sofort')), ab('k2', 'Kuchen backen', 60, 'ofen180', ['k1'], 0, mit('haltbar'))]),
      gericht('kekse', [ab('p1', 'Kekse ausstechen', 30, 'hand', [], 0, mit('kuehl')), ab('p2', 'Kekse backen', 15, 'ofen180', ['p1'], 0, mit('haltbar'))]),
      gericht('sirup', [ab('z1', 'Sirup kochen', 25, 'herd', [], 0, mit('haltbar'))]),
    ] }],
    regeln: { personen: 1 },
    fest: [],
    ereignisse: [],
  };
  const vortag = ['kuchen', 'kekse', 'sirup'];
  const gestern = rechne(backabend, { vortag });
  const um = (jetzt, mehr) => rechne(backabend, { vortag, zeilen: gestern.zeilen, jetzt, ...mehr });
  const heizen = ({ zeilen }) => zeilen.filter(({ art }) => art === 'vorheizen');

  it('kommt darin alles vor, woran eine neue Rechnung hängen bleiben kann', () => {
    expect(amVortag(gestern)).toEqual(['k1', 'k2', 'p1', 'p2', 'z1']);
    expect(schritt(gestern, 'k2').von - schritt(gestern, 'k1').bis).toBeGreaterThan(10);
    expect(heizen(gestern)).toHaveLength(1);
    expect(gestern.zeilen.some(({ unterbricht }) => unterbricht)).toBe(true);
  });

  it('geht jede neue Rechnung wieder auf, zu jeder Minute', () => {
    const beginn = Math.min(...gestern.zeilen.map(({ von }) => von));
    for (let jetzt = beginn; jetzt <= vortagUm('22:00'); jetzt++) expect([jetzt, um(jetzt).ok, um(jetzt).zuSpaet]).toEqual([jetzt, true, undefined]);
  });

  it('muss ein Ofen, der gerade heizt oder schon heiß ist, nicht noch einmal heizen', () => {
    const [an] = heizen(gestern);
    const heizt = um(an.von + 5);
    expect(heizen(heizt)).toEqual([an]);
    expect(schritt(heizt, 'k2').von).toBe(schritt(gestern, 'k2').von);
    const heiss = um(schritt(gestern, 'k2').von + 5);
    expect(heizen(heiss)).toEqual([an]);
    expect(schritt(heiss, 'p2').von).toBe(schritt(gestern, 'p2').von);
    // Vorher und danach heizt er nicht
    const heizend = (jetzt) => fuerPlaner(backabend, { ...nur(backabend, vortag), zeilen: gestern.zeilen, jetzt }).heizt;
    expect([an.von, an.von + 1, an.bis, an.bis + 1].map(heizend)).toEqual([[], [an], [an], []]);
  });

  it('kommt mittendrin noch ein Rezept dazu, gehen die Kekse trotzdem in den heißen Ofen', () => {
    const mehr = { ...backabend, gaenge: [{ ...backabend.gaenge[0], gerichte: [...backabend.gaenge[0].gerichte, gericht('glasur', [ab('g1', 'Glasur rühren', 10, 'hand', [], 0, mit('haltbar'))])] }] };
    // Wer ihn jetzt erst einschaltet, ist vor der Nachtruhe nicht mehr fertig
    const jetzt = schritt(gestern, 'p2').von - 6;
    const plan = rechne(mehr, { vortag: [...vortag, 'glasur'], zeilen: gestern.zeilen, jetzt });
    expect(amVortag(plan)).toEqual(['g1', 'k1', 'k2', 'p1', 'p2', 'z1']);
    expect(schritt(plan, 'p2').von).toBeLessThan(jetzt + 15);
  });

  it('darf Teig, der nicht warten kann, dorthin, wo schon etwas anderes backt oder gerade gebacken hat', () => {
    const backe = (id, minuten, grad, davor = []) => gericht(id, [...davor, ab(`${id}2`, 'Backen', minuten, `ofen${grad}`, davor.map((x) => x.id), 0, mit('haltbar'))]);
    const teig = (id, minuten) => ab(`${id}1`, 'Kneten', minuten, 'hand', [], 0, mit('sofort'));
    const zeile = (id, nr, von, bis, mehr) => ({ art: 'abschnitt', gang: 'g', gericht: id, abschnitt: id + nr, von: vortagUm(von), bis: vortagUm(bis), ...mehr });
    const plane = (gerichte, zeilen, um) => planeAblauf({
      ...fuerPlaner({ ...backabend, gaenge: [{ ...backabend.gaenge[0], gerichte }], regeln: { personen: 2 } }, { tage: 1, amTag: [], zeilen, jetzt: vortagUm(um) }),
      fruehestens: vortagUm(um),
    });
    const kekse = zeile('kekse', 2, '21:00', '21:20');
    // Selbst geheizt wäre der Ofen um 21:21 Uhr heiß, der Teig muss aber bis 21:14 Uhr hinein
    const brot = plane([backe('kekse', 20, 180), backe('brot', 50, 180, [teig('brot', 16)])], [kekse, zeile('brot', 1, '20:48', '21:04', { puffer: 5 })], '21:06');
    expect(schritt(brot, 'brot2').von).toBeLessThanOrEqual(vortagUm('21:10'));
    // Die Kekse sind um 21:20 Uhr fertig, bis 21:35 Uhr ist der Ofen noch heiß. Für die Brötchen hält ihn dann nur das Baguette so.
    const reihe = plane([backe('kekse', 20, 180), backe('baguette', 20, 190), backe('broetchen', 10, 200, [teig('broetchen', 20)])], [kekse, zeile('broetchen', 1, '21:16', '21:36')], '21:34');
    expect(schritt(reihe, 'baguette2').von).toBeLessThanOrEqual(vortagUm('21:35'));
    expect(schritt(reihe, 'broetchen2').von).toBeLessThanOrEqual(vortagUm('21:46'));
    // „Bei 220 Grad anbacken, dann bei 160 Grad fertig“: Den Wechsel gibt das Rezept vor, auch wenn der erste Teil schon läuft
    const zweimal = gericht('laib', [ab('laib1', 'Anbacken', 20, 'ofen220', [], 0, mit('sofort')), ab('laib2', 'Fertig backen', 40, 'ofen160', ['laib1'], 0, mit('haltbar'))]);
    const laib = plane([zweimal], [zeile('laib', 1, '20:30', '20:50')], '20:45');
    expect(schritt(laib, 'laib2').von).toBeLessThanOrEqual(vortagUm('21:00'));
    expect(heizen(laib)).toEqual([]);
  });

  it('darf ein kurzer Griff auch das unterbrechen, was gerade läuft, und der letzte Griff kommt noch', () => {
    const griff = gestern.zeilen.find(({ unterbricht }) => unterbricht);
    const plan = um(griff.von);
    expect(plan.zeilen).toContainEqual(griff);
    const { von, bis } = schritt(gestern, 'k2');
    expect(um(von + 5).zeilen).toContainEqual(expect.objectContaining({ art: 'griff', abschnitt: 'k2', griff: 'herausnehmen', bis }));
  });

  it('kommt ein letzter Griff, der schon begonnen hat, nicht noch einmal', () => {
    const langsam = { ...backabend, regeln: { personen: 1, griffMinuten: 3 } };
    const plan = rechne(langsam, { vortag });
    const jetzt = schritt(plan, 'k2').bis - 1;
    const herausnehmen = (zeilen) => zeilen.filter(({ abschnitt, griff }) => abschnitt === 'k2' && griff === 'herausnehmen');
    expect(herausnehmen(rechne(langsam, { vortag, zeilen: plan.zeilen, jetzt }).zeilen)).toEqual(herausnehmen(plan.zeilen));
  });

  it('wartet das Ergebnis von etwas, das noch läuft, höchstens so lange wie sonst, gezählt nach der Reserve', () => {
    const { von, bis, puffer } = schritt(gestern, 'k1');
    const backeNach = (minuten) => {
      const fest = [{ gang: 'g', gericht: 'kuchen', abschnitt: 'k2', von: bis + puffer + minuten }];
      const plan = planeAblauf(fuerPlaner({ ...backabend, fest }, { ...nur(backabend, vortag), zeilen: gestern.zeilen, jetzt: von + 5 }));
      return plan.ok && plan.hinweise.filter(({ art }) => art === 'warten').map(({ abschnitt, minuten: gewartet }) => [abschnitt, gewartet]);
    };
    // Ein Teig, der sofort weiter muss: 5 Minuten, mit Hinweis 10
    expect([5, 6, 10, 11].map(backeNach)).toEqual([[], [['k1', 6]], [['k1', 10]], false]);
  });
});

describe('Kalender', () => {
  const eingabe = abend();
  const heute = rechne(eingabe);
  const lege = (abschnitt, von, { jetzt = null, stand = heute } = {}) => {
    const wen = { gang: abschnitt.startsWith('f') ? null : abschnitt.startsWith('s') ? 'g1' : 'g2', gericht: { s: 'suppe', b: 'braten', f: 'fond' }[abschnitt[0]], abschnitt };
    const alles = fuerKalender(eingabe, stand.zeilen, jetzt);
    const ergebnis = verschiebe({ ...alles, fest: stand.fest, ereignisse: [] }, stand, wen, von, { jetzt });
    if (ergebnis.ok) expect(pruefePlan({ ...alles, ...ergebnis })).toEqual([]);
    return ergebnis;
  };

  it('jeder Schritt darf auf den Vortag, dessen Ergebnis sich so lange hält; was davor kommt, geht mit', () => {
    const plan = lege('s3', vortagUm('21:00'));
    expect(schritt(plan, 's3').von).toBe(vortagUm('21:00'));
    expect(amVortag(plan)).toEqual(['s1', 's2', 's3']);
    // Sonst rückt nichts
    for (const id of ['s4', 'b1', 'b2', 'b3', 'f1', 'f2']) expect(schritt(plan, id).von).toBe(schritt(heute, id).von);
  });

  it('hält es sich nicht so lange, sagt er, dass es dann zu lange steht', () => {
    for (const id of ['b1', 'b3', 's4']) expect(lege(id, vortagUm('21:00'))).toMatchObject({ ok: false, grund: 'wartet' });
  });

  it('am Tag selbst ist der Vortag vorbei', () => {
    expect(lege('s3', vortagUm('21:00'), { jetzt: uhr('10:00') })).toMatchObject({ ok: false, grund: 'jetzt' });
  });

  it('hinter einem Schritt, der gerade läuft, ist keine Reserve mehr nötig', () => {
    const stand = rechne(eingabe, { vortag: ['suppe'] });
    const s1 = schritt(stand, 's1');
    expect(s1.puffer).toBeGreaterThan(0);
    expect(schritt(lege('s2', s1.bis, { jetzt: s1.von + 5, stand }), 's2').von).toBe(s1.bis);
  });

  it('niemand muss dafür etwas auswählen, und von selbst kommt nichts dorthin', () => {
    const alles = fuerKalender(eingabe, heute.zeilen, null);
    expect(alles.gaenge.flatMap(({ gerichte }) => gerichte).every((x) => x.vorher && !x.vortag)).toBe(true);
    expect(mitVortag(alles)).toEqual([]);
  });
});

describe('Ein Gerät einrichten', () => {
  const fisch = fuerPlanung([
    ab('g1', 'Grill einrichten', 15, 'hand+grill', [], 30, mit('kurz')),
    ab('g2', 'Fisch salzen', 5, 'hand', [], 0, mit('vortag')),
    ab('g3', 'Fisch grillen', 10, 'grill', ['g1', 'g2'], 0, mit('sofort')),
  ]);
  const eingabe = { ...abend(), gaenge: [abend().gaenge[0], { id: 'g', art: 'hauptgang', beginn: uhr('21:00'), gerichte: [gericht('fisch', fisch, 16)] }] };
  const ziehe = (stand, von) => {
    const alles = fuerKalender(eingabe, stand.zeilen, null);
    const plan = verschiebe({ ...alles, fest: stand.fest, ereignisse: [] }, stand, { gang: 'g', gericht: 'fisch', abschnitt: 'g1' }, von);
    expect(plan.ok && pruefePlan({ ...alles, ...plan })).toEqual([]);
    return plan;
  };
  const fertigUm = (plan) => plan.hinweise.find(({ art }) => art === 'vorarbeit_fertig')?.bis;

  it('kommt nie von selbst auf einen Tag davor', () => {
    const plan = rechne(eingabe, { vortag: ['fisch'] });
    expect(amVortag(plan)).toEqual(['g2']);
    expect(schritt(plan, 'g1').bis).toBeLessThanOrEqual(uhr('18:00'));
    expect(fertigUm(plan)).toBe(uhr('18:00'));
  });

  it('von Hand geht es am Vortag; wieder frei, bleibt es dort, bis neu gerechnet wird', () => {
    const heute = rechne(eingabe);
    const gezogen = ziehe(heute, vortagUm('20:00'));
    expect(amVortag(gezogen)).toEqual(['g1']);
    expect(schritt(rechne({ ...eingabe, fest: gezogen.fest }), 'g1').von).toBe(vortagUm('20:00'));
    const frei = ziehe(gezogen, null);
    expect(frei.fest).toEqual([]);
    expect(schritt(frei, 'g1').von).toBe(vortagUm('20:00'));
    expect([heute, gezogen, frei].map(fertigUm)).toEqual(Array(3).fill(uhr('18:00')));
    expect(schritt(rechne({ ...eingabe, fest: frei.fest }), 'g1').von).toBe(schritt(heute, 'g1').von);
  });
});

describe('vorschauAufTage', () => {
  const optionen = { tage: 1, amTag: [], zeilen: [], jetzt: null };
  const kurz = (liste) => liste.map(({ id, zurWahl, arbeit }) => [id, zurWahl, arbeit.map(({ abschnitt, minuten, tag }) => `${abschnitt.id} ${minuten} am ${tag}`)]);

  it('nennt je Rezept, wann seine Handarbeit dran ist, in der Reihenfolge des Menüs, verlinkte nach ihrem Gericht', () => {
    expect(kurz(vorschauAufTage(abend(), optionen))).toEqual([
      ['suppe', true, ['s1 20 am -1', 's3 10 am -1', 's4 5 am 0']],
      ['braten', false, ['b1 10 am 0', 'b3 10 am 0']],
      ['fond', true, ['f1 15 am -1']],
    ]);
  });

  it('auch wer ein Rezept am Tag selbst lässt, sieht, dass es früher ginge', () => {
    const [suppen] = vorschauAufTage(abend(), { ...optionen, amTag: ['suppe'] });
    expect(kurz([suppen])).toEqual([['suppe', true, ['s1 20 am 0', 's3 10 am 0', 's4 5 am 0']]]);
    // Am Tag selbst gibt es nichts mehr zu wählen
    expect(vorschauAufTage(abend(), { ...optionen, jetzt: 600 }).some(({ zurWahl }) => zurWahl)).toBe(false);
  });

  it('was gar nicht anders geht, steht nicht zur Wahl', () => {
    const eingabe = abend();
    eingabe.gaenge[1].gerichte = [gericht('braten', [ab('m1', 'Einlegen', 15, 'hand', [], 0, mit('vortag')), ab('m2', 'Marinieren', 1200, 'kalt', ['m1'], 0, mit('vortag'))])];
    expect(kurz(vorschauAufTage({ ...eingabe, verlinkt: [] }, { ...optionen, tage: 0 }))[1]).toEqual(['braten', false, ['m1 15 am -1']]);
  });

  it('rechnet mit den Portionen und mit einer eigenen Dauer', () => {
    const eingabe = { ...abend(), dauern: [{ gang: 'g1', gericht: 'suppe', abschnitt: 's3', minuten: 35 }] };
    eingabe.gaenge[0].gerichte = [gericht('suppe', suppe, 8)];
    const [{ arbeit }] = vorschauAufTage(eingabe, optionen);
    expect(arbeit[0].minuten).toBeGreaterThan(20);
    expect(arbeit[1].minuten).toBe(35);
  });

  it('lässt weg, was schon getan ist und was niemand braucht', () => {
    const { zeilen } = rechne(abend(), { vortag: ['suppe', 'fond'] });
    const mehr = { ...abend(), verlinkt: [gericht('fond', fond), gericht('dressing', [ab('d1', 'Rühren', 5, 'hand', [], 0, mit('vortag'))])] };
    expect(kurz(vorschauAufTage(mehr, { ...optionen, zeilen, jetzt: 600 }))).toEqual([['suppe', false, ['s4 5 am 0']], ['braten', false, ['b1 10 am 0', 'b3 10 am 0']], ['fond', false, []]]);
  });

  it('steht ein Rezept in zwei Gängen, gibt es dafür nur eine Zeile', () => {
    const eingabe = abend();
    eingabe.gaenge[1].gerichte.push(gericht('suppe', suppe));
    expect(vorschauAufTage(eingabe, optionen).map(({ id, arbeit }) => [id, arbeit.length])).toEqual([['suppe', 6], ['braten', 2], ['fond', 1]]);
  });

  it('ohne ein lesbares Profil bleibt sie leer, statt abzubrechen', () => {
    expect(vorschauAufTage({ gaenge: [{ id: 'g', beginn: 1000, gerichte: [] }], verlinkt: [], regeln: { personen: 1 } }, optionen)).toEqual([]);
  });
});

it('ohneVortag nimmt alles davon heraus', () => {
  const { zeilen } = rechne(abend(), { vortag: ['suppe'] });
  const fest = [{ gang: 'g1', gericht: 'suppe', abschnitt: 's1', von: -200 }, { gang: 'g2', gericht: 'braten', abschnitt: 'b1', von: 900 }];
  const alles = fuerPlaner({ ...abend(), fest }, { tage: 1, amTag: [], zeilen, jetzt: vortagUm('18:00') });
  expect(mitVortag(alles)).toEqual([{ gang: 'g1', gericht: 'suppe', tage: 1 }, { gang: null, gericht: 'fond', tage: 1 }]);
  expect(fuerPlaner({ ...abend(), fest }, { tage: 1, amTag: [], zeilen, jetzt: 600 }).getan).toHaveLength(3);
  const ohne = ohneVortag(alles);
  expect([mitVortag(ohne), ohne.getan, ohne.heizt]).toEqual([[], [], []]);
  expect(ohne.gaenge.flatMap(({ gerichte }) => gerichte).some(({ vorher }) => vorher)).toBe(false);
  expect(ohne.fest).toEqual([fest[1]]);
});
