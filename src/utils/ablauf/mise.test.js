/** Die Mise en Place: wie lange, in welchem Plan, und wo nach allen Vorbereitungen der Abend beginnt. Zufällig geprüft in miseZufall.test.js. */
import { ankerVon } from './bezug';
import { aendereDauer } from './dauer';
import { miseMinuten, mitMise } from './mise';
import { planeAbend } from './planeAbend';
import { planeAblauf } from './planer';
import { pruefePlan } from './pruefer';
import { REGEL_STAND } from './regeln';
import { planeMitFestem, verschiebe } from './verschieben';
import { fuerPlaner } from './vortag';
import { ab, gericht, uhr } from './__fixtures__/profil';

const KOCHBEGINN = { lage: 'vor', abstand: 0, kochbeginn: true };
const MISE = { id: 'mise', minuten: 20, personen: 1, von: null, bis: null, unterbrechbar: true, bezug: KOCHBEGINN };
const rezept = (id, zutaten) => ({ id, ingredients: Array(zutaten).fill('1 Ei'), steps: ['Kochen'] });

describe('Wie lange sie dauert', () => {
  it('eine halbe Minute je Zutat oder Teil, auf fünf Minuten aufgerundet, zu zweit die Hälfte', () => {
    expect([10, 11, 31].map((anzahl) => miseMinuten(anzahl, 1))).toEqual([5, 10, 20]);
    expect(miseMinuten(31, 2)).toBe(10);
  });

  it('mindestens fünf und höchstens dreißig Minuten', () => {
    expect([0, 200].map((anzahl) => miseMinuten(anzahl, 1))).toEqual([5, 30]);
  });
});

describe('In welchem Plan sie steht', () => {
  const tisch = { id: 'x1', name: 'Tisch decken', minuten: 15, personen: 1, von: null, bis: 1100, unterbrechbar: true };
  const profile = new Map(['a', 'b'].map((id) => [id, { abschnitte: [ab('k', 'Kochen', 20, 'hand+herd', [], 5)] }]));
  const menue = (mehr) => ({ vorher: null, gaenge: [{ gerichte: [{ rezept: rezept('a', 20), portionen: 4 }] }], verlinkt: [{ rezept: rezept('b', 11), portionen: 4 }], profile, personen: 1, ...mehr });
  const neue = { id: 'mise', name: 'Mise en Place', minuten: 20, personen: 1, von: null, bis: null, unterbrechbar: true, bezug: KOCHBEGINN, automatisch: true };

  it('jeder neue bekommt sie, und einer aus der Zeit davor, sobald neu gerechnet wird', () => {
    for (const vorher of [null, {}, { regelStand: 2 }]) expect(mitMise([tisch], menue({ vorher }))).toEqual([neue, tisch]);
  });

  it('hat jemand sie gelöscht oder schon selbst eine angelegt, kommt keine dazu', () => {
    // Auch wenn inzwischen neuere Regeln gelten
    for (const regelStand of [3, REGEL_STAND]) expect(mitMise([tisch], menue({ vorher: { regelStand } }))).toEqual([tisch]);
    const eigene = { ...tisch, name: ' mise en place ' };
    expect(mitMise([eigene], menue())).toEqual([eigene]);
  });

  it('solange niemand ihre Dauer geändert hat, richtet sie sich nach Rezepten und Personen', () => {
    const vorher = { regelStand: REGEL_STAND };
    expect(mitMise([neue], menue({ vorher, personen: 2 }))).toEqual([{ ...neue, minuten: 10, personen: 2 }]);
    const { automatisch, ...geaendert } = { ...neue, minuten: 45 };
    expect(mitMise([geaendert], menue({ vorher, personen: 2 }))).toEqual([geaendert]);
  });

  it('dasselbe Rezept in zwei Gängen zählt einmal, eines, das es nicht mehr gibt, gar nicht, und keines ohne Ablauf', () => {
    const gerichte = [{ rezept: rezept('a', 20), portionen: 4 }, { rezept: null }, { rezept: rezept('c', 40), portionen: 4 }];
    expect(mitMise([], menue({ gaenge: [{ gerichte }, { gerichte }], verlinkt: [] }))[0].minuten).toBe(10);
  });

  it('was in etwas Vorbereitetem steckt, steht nicht mehr einzeln bereit', () => {
    const [vorher, abends] = ['kuehl', 'sofort'].map((stufe) => new Map([['a', { abschnitte: [ab('v', 'Teig', 20, 'hand', [], 0, { stufe }), ab('k', 'Backen', 20, 'hand', ['v'], 5, { schritte: [2] })] }]]));
    const gerichte = [{ rezept: { ...rezept('a', 30), steps: ['Die Eier verrühren', 'Backen'] }, portionen: 4 }];
    const minuten = (seine) => mitMise([], menue({ gaenge: [{ gerichte }], verlinkt: [], profile: seine }))[0].minuten;
    expect([abends, vorher].map(minuten)).toEqual([15, 5]);
  });
});

describe('Kochbeginn', () => {
  /** `v…` ist Vorbereitung, alles andere gehört zum Abend */
  const zeile = (abschnitt, zeit, minuten, haende = true) => ({ art: 'abschnitt', gericht: 'a', abschnitt, von: uhr(zeit), bis: uhr(zeit) + minuten, ...(haende ? { puffer: 0 } : {}) });
  const amVortag = (x) => ({ ...x, von: x.von - 1440, bis: x.bis - 1440 });
  const beginn = (...zeilen) => ankerVon({
    gaenge: [{ id: 'g2', beginn: uhr('20:00') }, { id: 'g1', beginn: uhr('19:00') }], zeilen,
    rezepte: { a: { abschnitte: Object.fromEntries(zeilen.map(({ abschnitt }) => [abschnitt, abschnitt?.startsWith('v') ? { vorarbeit: true } : {}])) } },
  }, { kochbeginn: true }).von;

  it('ist der erste Schritt nach der letzten Vorbereitung', () => {
    expect(beginn(zeile('v1', '15:00', 30), zeile('v2', '17:00', 15), zeile('k1', '17:30', 10), zeile('k2', '18:00', 20))).toBe(uhr('17:30'));
    // Was dazwischen schon dran war, ändert daran nichts
    expect(beginn(zeile('k1', '16:30', 10), zeile('v1', '17:00', 15), zeile('k2', '18:00', 20))).toBe(uhr('18:00'));
  });

  it('gehört nichts zur Vorbereitung, der erste überhaupt; Vorheizen und Aufgaben zählen nicht', () => {
    expect(beginn(zeile('k1', '17:30', 10), zeile('k2', '17:00', 15), zeile('k3', '16:40', 30, false))).toBe(uhr('16:40'));
    expect(beginn({ ...zeile('x', '16:00', 15), art: 'vorheizen' }, { ...zeile('x', '16:10', 15), art: 'ereignis' }, zeile('k1', '17:00', 15))).toBe(uhr('17:00'));
  });

  it('was vorbereitet wird und allein läuft, hält niemanden auf', () => {
    expect(beginn(zeile('v1', '16:00', 120, false), zeile('k1', '17:00', 30))).toBe(uhr('17:00'));
  });

  it('kommt nach einem Schritt des Abends zwei Stunden lang nichts, beginnt er erst danach', () => {
    const anbraten = zeile('k1', '14:00', 10);
    expect(beginn(anbraten, zeile('k2', '16:09', 30))).toBe(uhr('14:00'));
    expect(beginn(anbraten, zeile('k2', '16:10', 30))).toBe(uhr('16:10'));
    // Der Braten im Ofen überbrückt die Pause nicht
    expect(beginn(anbraten, zeile('k2', '14:10', 240, false), zeile('k3', '17:00', 30))).toBe(uhr('17:00'));
  });

  it('liegt nie an einem Tag davor oder in der Nacht und nie nach dem ersten Gang', () => {
    expect(beginn(amVortag(zeile('k1', '17:00', 60)), zeile('k2', '18:00', 5))).toBe(uhr('18:00'));
    expect(beginn(zeile('k1', '06:00', 60), zeile('k2', '09:00', 5))).toBe(uhr('09:00'));
    expect(beginn()).toBe(uhr('19:00'));
    expect(beginn(zeile('v1', '18:00', 30), zeile('k1', '19:30', 30))).toBe(uhr('19:00'));
  });
});

const gang = (id, art, zeit, gerichte) => ({ id, art, beginn: uhr(zeit), gerichte: Object.entries(gerichte).map(([name, abschnitte]) => gericht(name, abschnitte)) });
// Nur das Schneiden ist Vorbereitung, der Abend beginnt mit dem Kochen der Suppe
const suppe = [ab('s1', 'Schneiden', 15, 'hand', [], 600), ab('s2', 'Kochen', 40, 'herd', ['s1'], 60), ab('s3', 'Anrichten', 5, 'hand', ['s2'], 5)];
const braten = [ab('b1', 'Würzen', 10, 'hand', [], 60), ab('b2', 'Braten', 60, 'ofen180', ['b1'], 10), ab('b3', 'Aufschneiden', 5, 'hand', ['b2'], 5)];
const S2 = { gang: 'g1', gericht: 'suppe', abschnitt: 's2' };
const abend = (mehr) => ({
  gaenge: [gang('g1', 'vorspeise', '19:00', { suppe }), gang('g2', 'hauptgang', '20:00', { braten })], regeln: { pufferAnteil: 0 }, fest: [], dauern: [], ereignisse: [MISE], ...mehr,
});
const ihre = (plan) => plan.zeilen.find(({ art }) => art === 'ereignis');
const schritt = (plan, id) => plan.zeilen.find((x) => x.art === 'abschnitt' && x.abschnitt === id);
const gerichte = (plan) => plan.zeilen.filter(({ art }) => art !== 'ereignis');
/** Hält jeden Plan dem Prüfer hin */
const gueltig = (eingabe, plan) => {
  expect(plan.ok).toBe(true);
  expect(pruefePlan({ ...eingabe, ...plan, gaenge: eingabe.gaenge })).toEqual([]);
  return plan;
};
const plane = (eingabe, jetzt) => gueltig(eingabe, planeAbend(eingabe, jetzt));
const ohneSie = (eingabe) => ({ ...eingabe, ereignisse: [] });

describe('Im Plan', () => {
  it('liegt nach allen Vorbereitungen direkt vor dem Abend; dafür rückt nur die Vorbereitung nach vorn', () => {
    const plan = plane(abend());
    const ohne = plane(ohneSie(abend()));
    expect(ihre(plan)).toMatchObject({ von: uhr('17:54'), bis: uhr('18:14') });
    expect(schritt(ohne, 's1')).toMatchObject({ von: uhr('17:59'), bis: uhr('18:14') });
    expect(schritt(plan, 's1').bis).toBe(uhr('17:54'));
    const abends = (seiner) => gerichte(seiner).filter(({ abschnitt }) => abschnitt !== 's1');
    expect(abends(plan)[0]).toMatchObject({ abschnitt: 's2', von: uhr('18:14') });
    expect(abends(plan)).toEqual(abends(ohne));
    expect(plan.ereignisse).toEqual([MISE]);
  });

  it('bindet zu zweit beide', () => {
    const plan = plane(abend({ ereignisse: [{ ...MISE, personen: 2 }], regeln: { personen: 2, pufferAnteil: 0 } }));
    expect(ihre(plan)).toMatchObject({ personen: 2, bis: schritt(plan, 's2').von });
    expect(schritt(plan, 's1').bis).toBeLessThanOrEqual(ihre(plan).von);
  });

  it('schmort schon seit dem Morgen etwas, ist das noch nicht der Abend', () => {
    const schmorbraten = [ab('b1', 'Anbraten', 10, 'hand+herd', [], 60), ab('b2', 'Schmoren', 540, 'ofen100', ['b1'], 60), ab('b3', 'Aufschneiden', 5, 'hand', ['b2'], 5)];
    const plan = plane(abend({ gaenge: [gang('g1', 'hauptgang', '18:00', { schmorbraten })] }));
    expect(schritt(plan, 'b1').von).toBeLessThan(uhr('10:00'));
    expect(ihre(plan).bis).toBeLessThanOrEqual(schritt(plan, 'b3').von);
    expect(ihre(plan).von).toBeGreaterThan(uhr('17:00'));
  });

  it('ist davor kein Platz, fehlt nur sie, und mit ihr, was an ihr hängt', () => {
    const danach = { ...MISE, id: 'danach', bezug: { lage: 'nach', abstand: 0, ereignis: 'mise' } };
    const eingabe = abend({ ereignisse: [danach, { ...MISE, minuten: 300 }], fruehestens: uhr('15:00') });
    const plan = planeMitFestem(eingabe);
    expect(plan).toMatchObject({ ok: true, ereignisse: [], geloest: [{ ereignis: 'mise' }, { ereignis: 'danach' }] });
    expect(gerichte(plan)).toEqual(gerichte(planeAblauf(ohneSie(eingabe))));
  });

  /** Die Suppe wird am Vortag gekocht, am Tag des Essens ist kaum etwas zu tun */
  const amVortag = (jetzt, mehr) => {
    const vorbereitet = suppe.map((x) => ({ ...x, stufe: x.id === 's3' ? 'sofort' : 'vortag' }));
    return fuerPlaner(abend({ gaenge: [gang('g1', 'vorspeise', '19:00', { suppe: vorbereitet })], ...mehr }), { tage: 1, amTag: [], zeilen: [], jetzt });
  };

  it('ist alles am Vortag dran, liegt sie trotzdem erst vor dem Abend', () => {
    const eingabe = amVortag(null);
    const plan = plane(eingabe);
    expect(schritt(plan, 's2').von).toBeLessThan(0);
    expect(ihre(plan).bis).toBe(schritt(plan, 's3').von);
    // Der Prüfer lässt sie nur bis zum ersten Gang zu
    const um = (von) => pruefePlan({ ...eingabe, ...plan, ereignisse: [{ ...MISE, personen: 0 }], zeilen: [...gerichte(plan), { ...ihre(plan), personen: 0, von, bis: von + 20 }] });
    expect(um(uhr('18:40'))).toEqual([]);
    expect(um(uhr('18:41'))).toEqual([{ regel: 'bezug', ereignis: 'mise' }]);
  });

  it('wird es am Vorabend knapp, nimmt sie der Vorarbeit dort nichts weg', () => {
    const beginn = schritt(plane(amVortag(null)), 's1').von;
    const plan = plane(amVortag(beginn - 5), beginn - 5);
    expect(plan).toMatchObject({ ereignisse: [MISE], geloest: [] });
    expect(plan).not.toHaveProperty('wenigerVorher');
    expect(schritt(plan, 's1').von).toBe(beginn);
    // Eine eigene Aufgabe geht dagegen vor: Was für sie keinen Platz ließe, bleibt am Tag selbst
    const eigene = { ...MISE, id: 'x1', minuten: 60, bezug: undefined, bis: -120 };
    const mitEigener = planeAbend(amVortag(beginn - 5, { ereignisse: [eigene] }), beginn - 5);
    expect(mitEigener).toMatchObject({ ereignisse: [{ id: 'x1' }], geloest: [], wenigerVorher: true });
    expect(schritt(mitEigener, 's1').von).toBeGreaterThan(0);
  });
});

describe('Im Kalender', () => {
  const eingabe = abend();
  const bisher = plane(eingabe);
  const war = ihre(bisher).von;
  const abendbeginn = schritt(bisher, 's2').von;

  it('rückt die Vorbereitung nach vorn, bleibt sie vor dem Abend', () => {
    const plan = gueltig(eingabe, verschiebe(eingabe, bisher, { ...S2, abschnitt: 's1' }, war - 75));
    expect(ihre(plan)).toMatchObject({ von: war, bis: abendbeginn });
  });

  it('geht mit, wenn der Abend früher beginnt', () => {
    const plan = gueltig(eingabe, verschiebe(eingabe, bisher, S2, abendbeginn - 5));
    expect(ihre(plan)).toMatchObject({ von: war - 5, bis: abendbeginn - 5 });
    expect(schritt(plan, 's1').bis).toBeLessThanOrEqual(war - 5);
    expect(plan.ereignisse).toEqual([MISE]);
  });

  /** Um zehn vor sechs schneidet schon jemand; vor dem Kochen ist dann kein Platz mehr für sie */
  const zuFrueh = (seine = eingabe) => gueltig(seine, verschiebe(seine, bisher, S2, war + 2, { jetzt: war - 4 }));

  it('hält den Abend nie fest: Ist davor kein Platz mehr, kommt sie währenddessen', () => {
    const plan = zuFrueh();
    expect(schritt(plan, 's2').von).toBe(war + 2);
    expect(ihre(plan).von).toBeGreaterThanOrEqual(schritt(plan, 's1').bis);
    expect(ihre(plan).bis).toBeGreaterThan(schritt(plan, 's2').von);
    expect(plan.ereignisse).toEqual([MISE]);
  });

  it('auch dann hängt sie weiter am Kochbeginn, wenn sie länger dauert', () => {
    const danach = zuFrueh();
    const seine = { ...eingabe, fest: danach.fest };
    const plan = gueltig(seine, aendereDauer({ eingabe: seine, bisher: danach, wen: { ereignis: 'mise' }, minuten: 25, jetzt: war - 2 }));
    expect(ihre(plan).von).toBe(ihre(danach).von);
    expect(plan.ereignisse).toEqual([{ ...MISE, minuten: 25 }]);
  });

  it('selbst verschoben, ändert sich nur der Abstand, auch vor die Vorbereitung; hinter den Kochbeginn gezogen, gilt die Uhrzeit', () => {
    expect(gueltig(eingabe, verschiebe(eingabe, bisher, { ereignis: 'mise' }, war - 20)).ereignisse).toEqual([{ ...MISE, bezug: { ...KOCHBEGINN, abstand: 20 } }]);
    const { bezug, ...frei } = MISE;
    expect(gueltig(eingabe, verschiebe(eingabe, bisher, { ereignis: 'mise' }, abendbeginn + 1)).ereignisse).toEqual([{ ...frei, von: abendbeginn + 1 }]);
  });

  it('dauert sie länger, fängt sie früher an, und der Abend bleibt, wo er ist', () => {
    for (const minuten of [10, 30]) {
      const plan = gueltig(eingabe, aendereDauer({ eingabe, bisher, wen: { ereignis: 'mise' }, minuten }));
      expect(ihre(plan)).toMatchObject({ von: abendbeginn - minuten, bis: abendbeginn });
      expect(schritt(plan, 's2')).toEqual(schritt(bisher, 's2'));
      expect(schritt(plan, 's1').bis).toBeLessThanOrEqual(ihre(plan).von);
      expect(plan.ereignisse).toEqual([{ ...MISE, minuten }]);
    }
  });

  it('hat sie schon begonnen, bleibt ihr Beginn; dauert sie zu lang, kommt der Gang später', () => {
    const laenger = (minuten) => aendereDauer({ eingabe, bisher, wen: { ereignis: 'mise' }, minuten, jetzt: war + 2, wartetNoch: ['g1|suppe|s2'] });
    expect(ihre(gueltig(eingabe, laenger(32))).von).toBe(war);
    const { ok, statt: [weg] } = laenger(50);
    expect(ok).toBe(false);
    expect(weg).toMatchObject({ gang: 'g1', um: 5 });
    expect(ihre(weg).von).toBe(war);
    expect(weg.ereignisse).toEqual([{ ...MISE, minuten: 50 }]);
  });
});

describe('Kurz vor dem Essen geplant', () => {
  const eingabe = abend();

  it('ist davor nicht mehr genug Zeit, kommt sie trotzdem nach der Vorbereitung, und der Abend beginnt währenddessen', () => {
    const plan = plane(eingabe, uhr('17:45'));
    expect(ihre(plan).von).toBeGreaterThanOrEqual(schritt(plan, 's1').bis);
    expect(ihre(plan).von).toBeLessThan(schritt(plan, 's2').von);
    expect(ihre(plan).bis).toBeGreaterThan(schritt(plan, 's2').von);
  });

  it('reicht die Zeit nur noch für die Gerichte, fällt sie weg', () => {
    const plan = plane(eingabe, uhr('18:00'));
    expect(plan).toMatchObject({ ereignisse: [], geloest: [{ ereignis: 'mise' }] });
    expect(plan.zuSpaet).toBe(undefined);
    expect(schritt(plan, 's1').von).toBe(uhr('18:00'));
  });

  it('liegt nie in der Vergangenheit, und ihretwegen ist es nie zu spät', () => {
    for (let jetzt = uhr('17:20'); jetzt <= uhr('18:10'); jetzt += 5) {
      const plan = planeAbend(eingabe, jetzt);
      expect([jetzt, plan.zuSpaet]).toEqual([jetzt, planeAbend(ohneSie(eingabe), jetzt).zuSpaet]);
      if (!plan.zuSpaet) expect(ihre(plan)?.von ?? jetzt).toBeGreaterThanOrEqual(jetzt);
    }
  });
});
