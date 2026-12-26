/** Was am Vortag geschieht: die Auswahl je Rezept, was dort schon getan ist, und was der Kalender dort erlaubt. */
import { fuerPlanung } from '../ablaufprofil/bereinigen';
import { planeAbend } from './planeAbend';
import { planeAblauf } from './planer';
import { pruefePlan } from './pruefer';
import { verschiebe } from './verschieben';
import { auswahlFuerVortag, fuerKalender, fuerPlaner, hatVortag, ohneVortag, vortagVorbei, zeilenVomVortag } from './vortag';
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
/** Rechnet wie die App und hält jeden Plan dem Prüfer hin */
const rechne = (eingabe, { vortag = [], zeilen = [], jetzt = null } = {}) => {
  const alles = fuerPlaner(eingabe, { vortag, zeilen, jetzt });
  const plan = planeAbend(alles, jetzt);
  if (plan.ok) expect(pruefePlan({ ...alles, ...plan, ereignisse: plan.ereignisse })).toEqual([]);
  return plan;
};
const schritt = (plan, id) => plan.zeilen.find((zeile) => zeile.art === 'abschnitt' && zeile.abschnitt === id);
const amVortag = (plan) => plan.zeilen.filter(({ art, von }) => art === 'abschnitt' && von < 0).map(({ abschnitt }) => abschnitt).sort();

describe('vortagVorbei', () => {
  it('ab 22 Uhr am Vorabend, ohne Uhr nie', () => {
    expect([null, vortagUm('21:59'), vortagUm('22:00'), 600].map(vortagVorbei)).toEqual([false, false, true, true]);
  });
});

describe('Auswahl für den Vortag', () => {
  it('ohne sie bleibt alles am Tag selbst, auch wenn es dann nicht aufgeht', () => {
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
    const plan = rechne(eingabe, { vortag: ['suppe'] });
    expect(amVortag(plan)).toEqual(['f1', 'f2', 's1', 's2', 's3']);
    expect(schritt(plan, 'b3').von).toBeGreaterThan(uhr('19:00'));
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

  it('reicht der Vorabend nicht mehr, hilft nur eine andere Auswahl', () => {
    const spaet = { jetzt: vortagUm('21:30') };
    expect(rechne(abend(), { vortag: ['suppe'], ...spaet })).toEqual({ ok: false, fehler: 'vortag' });
    expect(rechne(abend(), { vortag: [], ...spaet }).ok).toBe(true);
    // Ab 22 Uhr zählt die Auswahl nicht mehr, dann kommt alles auf den Tag selbst
    expect(amVortag(rechne(abend(), { vortag: ['suppe'], jetzt: vortagUm('22:00') }))).toEqual([]);
  });

  it('geht es auch ohne Vortag nicht auf, liegt es nicht an ihm', () => {
    // Um 7 Uhr müsste nachts jemand anrichten
    const plan = rechne(abend({ ersterGang: '7:00' }), { vortag: ['suppe'] });
    expect(plan).toMatchObject({ ok: false, bewiesen: true });
    expect(plan.fehler).toBeUndefined();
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

  it('wartet weiter nur, so lange es darf: Verschiebt sich das Essen zu weit, hilft nur eine andere Auswahl', () => {
    const spaeter = abend();
    spaeter.gaenge.forEach((gang) => { gang.beginn += 1440; });
    const jetzt = uhr('10:00');
    const alles = fuerPlaner(spaeter, { vortag: ['suppe'], zeilen: vorher.zeilen, jetzt });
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
    const { getan } = fuerPlaner(eingabe, { vortag: ['rotkohl'], zeilen, jetzt: warm.bis });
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
    const plan = planeAblauf({ ...fuerPlaner(eingabe, { vortag: ['suppe'], zeilen: [gekocht], jetzt }), fruehestens: jetzt });
    expect(aufgewaermt(plan)).toEqual([]);
    expect(schritt(plan, 'x2').von).toBeLessThanOrEqual(vortagUm('21:50'));
  });

  it('ein Ofen, der gerade für etwas anderes heizt, hilft nur bei derselben Temperatur', () => {
    const brot = { ...abend(), gaenge: [{ id: 'g', art: 'dessert', beginn: uhr('19:00'), gerichte: [gericht('brot', [ab('b', 'Backen', 30, 'ofen220', [], 0, mit('haltbar'))])] }], verlinkt: [] };
    const um = (grad) => planeAblauf({
      ...fuerPlaner(brot, { vortag: ['brot'], zeilen: [], jetzt: null }),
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
    const heizend = (jetzt) => fuerPlaner(backabend, { vortag, zeilen: gestern.zeilen, jetzt }).heizt;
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
      ...fuerPlaner({ ...backabend, gaenge: [{ ...backabend.gaenge[0], gerichte }], regeln: { personen: 2 } }, { vortag: gerichte.map(({ id }) => id), zeilen, jetzt: vortagUm(um) }),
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
      const plan = planeAblauf(fuerPlaner({ ...backabend, fest }, { vortag, zeilen: gestern.zeilen, jetzt: von + 5 }));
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
    expect(hatVortag(alles)).toBe(false);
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

  it('bleibt bei der Auswahl für den Vortag am Tag selbst', () => {
    expect(auswahlFuerVortag(eingabe).find(({ id }) => id === 'fisch').arbeit.map(({ abschnitt }) => abschnitt.id)).toEqual(['g2']);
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

describe('auswahlFuerVortag', () => {
  const kurz = (liste) => liste.map(({ id, arbeit }) => [id, arbeit.map(({ abschnitt, minuten }) => `${abschnitt.id} ${minuten}`)]);

  it('nennt je Rezept die Handarbeit, in der Reihenfolge des Menüs, verlinkte nach ihrem Gericht', () => {
    expect(kurz(auswahlFuerVortag(abend()))).toEqual([['suppe', ['s1 20', 's3 10']], ['braten', []], ['fond', ['f1 15']]]);
  });

  it('rechnet mit den Portionen und zählt mit, was aus einem verlinkten Rezept dafür nötig ist', () => {
    const eingabe = abend();
    eingabe.gaenge[0].gerichte = [gericht('suppe', suppe.map((x) => (x.id === 's2' ? { ...x, rezepte: ['fond'] } : x)), 8)];
    const [erstes, zweites] = auswahlFuerVortag(eingabe);
    expect(erstes.arbeit.map(({ kennung }) => kennung)).toEqual(['g1|suppe|s1', 'g1|suppe|s3', 'null|fond|f1']);
    expect(erstes.arbeit[0].minuten).toBeGreaterThan(20);
    expect(zweites.id).toBe('fond');
  });

  it('zählt eine eigene Dauer', () => {
    const dauern = [{ gang: 'g1', gericht: 'suppe', abschnitt: 's1', minuten: 35 }];
    expect(kurz(auswahlFuerVortag({ ...abend(), dauern }))[0]).toEqual(['suppe', ['s1 35', 's3 10']]);
  });

  it('lässt weg, was niemand braucht', () => {
    expect(kurz(auswahlFuerVortag({ ...abend(), verlinkt: [gericht('fond', fond), gericht('dressing', [ab('d1', 'Rühren', 5, 'hand', [], 0, mit('vortag'))])] })).map(([id]) => id)).toEqual(['suppe', 'braten', 'fond']);
  });
});

it('ohneVortag nimmt alles davon heraus', () => {
  const zeilen = rechne(abend(), { vortag: ['suppe'] }).zeilen;
  const alles = fuerPlaner({ ...abend(), fest: [{ gang: 'g1', gericht: 'suppe', abschnitt: 's1', von: -200 }, { gang: 'g2', gericht: 'braten', abschnitt: 'b1', von: 900 }] }, { vortag: ['suppe'], zeilen, jetzt: 600 });
  expect(hatVortag(alles)).toBe(true);
  const ohne = ohneVortag(alles);
  expect(hatVortag(ohne)).toBe(false);
  expect(ohne.fest).toEqual([{ gang: 'g2', gericht: 'braten', abschnitt: 'b1', von: 900 }]);
});
