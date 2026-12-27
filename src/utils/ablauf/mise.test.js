/** Die Mise en Place: wie lange, in welchem Plan, und wo das Kochen beginnt, vor dem sie liegt. Zufällig geprüft in aufgabenZufall.test.js. */
import { ankerVon } from './bezug';
import { aendereDauer } from './dauer';
import { istMise, miseMinuten, mitMise } from './mise';
import { planeAbend } from './planeAbend';
import { planeAblauf } from './planer';
import { pruefePlan } from './pruefer';
import { REGEL_STAND } from './regeln';
import { planeMitFestem, verschiebe } from './verschieben';
import { fuerPlaner } from './vortag';
import { ab, gericht, uhr } from './__fixtures__/profil';

const KOCHBEGINN = { lage: 'vor', abstand: 0, kochbeginn: true };
const MISE = { id: 'mise', minuten: 20, personen: 1, von: null, bis: null, unterbrechbar: true, bezug: KOCHBEGINN };
const rezept = (id, zutaten, ...mehr) => ({ id, ingredients: [...Array(zutaten).fill('1 Ei'), ...mehr] });

describe('Wie lange sie dauert', () => {
  it('eine halbe Minute je Zutat, auf fünf Minuten aufgerundet, zu zweit die Hälfte', () => {
    expect([10, 11, 31].map((zutaten) => miseMinuten([rezept('a', zutaten)], 1))).toEqual([5, 10, 20]);
    expect(miseMinuten([rezept('a', 11), rezept('b', 20)], 2)).toBe(10);
  });

  it('mindestens fünf und höchstens dreißig Minuten; Überschriften und leere Zeilen sind keine Zutaten', () => {
    expect([[], [{ id: 'a' }], [rezept('a', 200)]].map((rezepte) => miseMinuten(rezepte, 1))).toEqual([5, 5, 30]);
    expect(miseMinuten([rezept('a', 10, { type: 'heading', text: 'Teig' }, '', { type: 'ingredient', text: ' ' }, null)], 1)).toBe(5);
    expect(miseMinuten([rezept('a', 10, { type: 'ingredient', text: '1 Prise Salz' })], 1)).toBe(10);
  });
});

describe('In welchem Plan sie steht', () => {
  const tisch = { id: 'x1', name: 'Tisch decken', minuten: 15, personen: 1, von: null, bis: 1100, unterbrechbar: true };
  const menue = (mehr) => ({ vorher: null, gaenge: [{ gerichte: [{ rezept: rezept('a', 20) }] }], verlinkt: [{ rezept: rezept('b', 11) }], personen: 1, ...mehr });
  const neue = { id: 'mise', name: 'Mise en Place', minuten: 20, personen: 1, von: null, bis: null, unterbrechbar: true, bezug: KOCHBEGINN, automatisch: true };

  it('jeder neue bekommt sie, und einer nach älteren Regeln, sobald neu gerechnet wird', () => {
    for (const vorher of [null, {}, { regelStand: REGEL_STAND - 1 }]) expect(mitMise([tisch], menue({ vorher }))).toEqual([neue, tisch]);
  });

  it('hat jemand sie gelöscht oder schon selbst eine angelegt, kommt keine dazu', () => {
    expect(mitMise([tisch], menue({ vorher: { regelStand: REGEL_STAND } }))).toEqual([tisch]);
    const eigene = { ...tisch, name: ' mise en place ' };
    expect(istMise(eigene)).toBe(true);
    expect(mitMise([eigene], menue())).toEqual([eigene]);
    expect([tisch, {}, { name: null }].some(istMise)).toBe(false);
  });

  it('solange niemand ihre Dauer geändert hat, richtet sie sich nach Rezepten und Personen', () => {
    const vorher = { regelStand: REGEL_STAND };
    expect(mitMise([neue], menue({ vorher, personen: 2 }))).toEqual([{ ...neue, minuten: 10, personen: 2 }]);
    const { automatisch, ...geaendert } = { ...neue, minuten: 45 };
    expect(mitMise([geaendert], menue({ vorher, personen: 2 }))).toEqual([geaendert]);
  });

  it('dasselbe Rezept in zwei Gängen zählt einmal, eines, das es nicht mehr gibt, gar nicht', () => {
    const gerichte = [{ rezept: rezept('a', 20) }, { rezept: null }];
    expect(mitMise([], menue({ gaenge: [{ gerichte }, { gerichte }], verlinkt: [] }))[0].minuten).toBe(10);
  });
});

describe('Kochbeginn', () => {
  const zeile = (zeit, minuten, haende = true) => ({ art: 'abschnitt', von: uhr(zeit), bis: uhr(zeit) + minuten, ...(haende ? { puffer: 0 } : {}) });
  const amVortag = (x) => ({ ...x, von: x.von - 1440, bis: x.bis - 1440 });
  const beginn = (...zeilen) => ankerVon({ gaenge: [{ id: 'g2', beginn: uhr('20:00') }, { id: 'g1', beginn: uhr('19:00') }], zeilen }, { kochbeginn: true }).von;

  it('ist, was zuerst auf den Herd kommt oder geschnitten wird; Vorheizen und Aufgaben zählen nicht', () => {
    expect(beginn(zeile('17:30', 10), zeile('17:00', 15), zeile('16:40', 30, false))).toBe(uhr('16:40'));
    expect(beginn({ ...zeile('16:00', 15), art: 'vorheizen' }, { ...zeile('16:10', 15), art: 'ereignis' }, zeile('17:00', 15))).toBe(uhr('17:00'));
  });

  it('nach zwei Stunden ohne Handarbeit zählt der Teil mit der meisten', () => {
    const creme = zeile('14:00', 10);
    expect(beginn(creme, zeile('16:09', 30))).toBe(uhr('14:00'));
    expect(beginn(creme, zeile('16:10', 30))).toBe(uhr('16:10'));
    expect(beginn({ ...creme, bis: uhr('14:40') }, zeile('17:00', 30))).toBe(uhr('14:00'));
    // Der Braten im Ofen überbrückt die Pause nicht
    expect(beginn(creme, zeile('14:10', 240, false), zeile('17:00', 30))).toBe(uhr('17:00'));
  });

  it('liegt am Vortag nur, wenn am Tag des Essens kaum etwas zu tun ist', () => {
    const gestern = amVortag(zeile('17:00', 60));
    expect(beginn(gestern, zeile('18:00', 15))).toBe(uhr('18:00'));
    expect(beginn(gestern, zeile('18:00', 14))).toBe(uhr('17:00') - 1440);
  });

  it('liegt nie in der Nacht und nie nach dem ersten Gang', () => {
    expect(beginn(zeile('06:00', 60), zeile('09:00', 5), amVortag(zeile('07:00', 60)))).toBe(uhr('09:00'));
    expect(beginn()).toBe(uhr('19:00'));
    expect(beginn(zeile('19:30', 30))).toBe(uhr('19:00'));
  });
});

const gang = (id, art, zeit, gerichte) => ({ id, art, beginn: uhr(zeit), gerichte: Object.entries(gerichte).map(([name, abschnitte]) => gericht(name, abschnitte)) });
const suppe = [ab('s1', 'Schneiden', 15, 'hand', [], 600), ab('s2', 'Kochen', 40, 'herd', ['s1'], 60), ab('s3', 'Anrichten', 5, 'hand', ['s2'], 5)];
const braten = [ab('b1', 'Würzen', 10, 'hand', [], 60), ab('b2', 'Braten', 60, 'ofen180', ['b1'], 10), ab('b3', 'Aufschneiden', 5, 'hand', ['b2'], 5)];
const S1 = { gang: 'g1', gericht: 'suppe', abschnitt: 's1' };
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
  it('liegt direkt vor dem Kochen, und sonst bleibt alles gleich', () => {
    const plan = plane(abend());
    expect(ihre(plan)).toMatchObject({ von: uhr('17:39'), bis: uhr('17:59') });
    expect(schritt(plan, 's1').von).toBe(uhr('17:59'));
    expect(gerichte(plan)).toEqual(gerichte(plane(ohneSie(abend()))));
    expect(plan.ereignisse).toEqual([MISE]);
  });

  it('bindet zu zweit beide', () => {
    const plan = plane(abend({ ereignisse: [{ ...MISE, personen: 2 }], regeln: { personen: 2, pufferAnteil: 0 } }));
    expect(ihre(plan)).toMatchObject({ personen: 2, bis: schritt(plan, 's1').von });
  });

  it('beginnt der Tag mit dem Kochen, geht es danach etwas später los', () => {
    const schmorbraten = [ab('b1', 'Anbraten', 10, 'hand+herd', [], 60), ab('b2', 'Schmoren', 540, 'ofen100', ['b1'], 60), ab('b3', 'Aufschneiden', 5, 'hand', ['b2'], 5)];
    const eingabe = abend({ gaenge: [gang('g1', 'hauptgang', '18:00', { schmorbraten })], fest: [] });
    const fest = [{ gang: 'g1', gericht: 'schmorbraten', abschnitt: 'b2', von: uhr('08:35') }];
    expect(schritt(plane(ohneSie({ ...eingabe, fest })), 'b1').von).toBeLessThan(uhr('08:30'));
    const plan = plane({ ...eingabe, fest });
    expect(ihre(plan).von).toBeGreaterThanOrEqual(uhr('08:00'));
    expect(ihre(plan).bis).toBeLessThanOrEqual(schritt(plan, 'b1').von);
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

  it('ist alles am Vortag dran, liegt auch sie dort', () => {
    const eingabe = amVortag(null);
    const plan = plane(eingabe);
    expect(ihre(plan).bis).toBe(schritt(plan, 's1').von);
    expect(ihre(plan).von).toBeLessThan(0);
    // Der Prüfer lässt sie nur bis zum ersten Gang zu
    const um = (von) => pruefePlan({ ...eingabe, ...plan, ereignisse: [{ ...MISE, personen: 0 }], zeilen: [...gerichte(plan), { ...ihre(plan), personen: 0, von, bis: von + 20 }] });
    expect(um(uhr('18:40'))).toEqual([]);
    expect(um(uhr('18:41'))).toEqual([{ regel: 'bezug', ereignis: 'mise' }]);
  });

  it('reicht der Vorabend nur noch für die Vorarbeit, fällt sie weg, statt dass alles auf den Tag selbst rückt', () => {
    const beginn = schritt(plane(amVortag(null)), 's1').von;
    const plan = plane(amVortag(beginn - 5), beginn - 5);
    expect(plan).toMatchObject({ ereignisse: [], geloest: [{ ereignis: 'mise' }] });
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
  const war = schritt(bisher, 's1').von;

  it('geht mit, wenn der erste Handgriff früher kommt', () => {
    const plan = gueltig(eingabe, verschiebe(eingabe, bisher, S1, war - 60));
    expect(ihre(plan).bis).toBe(war - 60);
    expect(plan.ereignisse).toEqual([MISE]);
  });

  it('hält den ersten Handgriff nie fest: Ist davor kein Platz mehr, kommt sie danach', () => {
    const plan = gueltig(eingabe, verschiebe(eingabe, bisher, S1, war - 25, { jetzt: war - 30 }));
    expect(schritt(plan, 's1').von).toBe(war - 25);
    expect(ihre(plan).von).toBeGreaterThanOrEqual(schritt(plan, 's1').bis);
    expect(plan.ereignisse).toEqual([MISE]);
  });

  it('auch wenn sie erst danach kommt und länger dauert, hängt sie weiter am Kochbeginn', () => {
    const danach = gueltig(eingabe, verschiebe(eingabe, bisher, S1, war - 25, { jetzt: war - 30 }));
    const seine = { ...eingabe, fest: danach.fest };
    const plan = gueltig(seine, aendereDauer({ eingabe: seine, bisher: danach, wen: { ereignis: 'mise' }, minuten: 25, jetzt: war - 5 }));
    expect(ihre(plan)).toMatchObject({ von: ihre(danach).von, bis: ihre(danach).von + 25 });
    expect(plan.ereignisse).toEqual([{ ...MISE, minuten: 25 }]);
  });

  it('selbst verschoben, ändert sich nur der Abstand; hinter den Kochbeginn gezogen, gilt die Uhrzeit', () => {
    expect(gueltig(eingabe, verschiebe(eingabe, bisher, { ereignis: 'mise' }, war - 45)).ereignisse).toEqual([{ ...MISE, bezug: { ...KOCHBEGINN, abstand: 25 } }]);
    const { bezug, ...frei } = MISE;
    expect(gueltig(eingabe, verschiebe(eingabe, bisher, { ereignis: 'mise' }, war + 15)).ereignisse).toEqual([{ ...frei, von: war + 15 }]);
  });

  it('dauert sie länger, fängt sie früher an, und das Kochen bleibt, wo es ist', () => {
    for (const minuten of [10, 30, 60]) {
      const plan = gueltig(eingabe, aendereDauer({ eingabe, bisher, wen: { ereignis: 'mise' }, minuten }));
      expect(ihre(plan)).toMatchObject({ von: war - minuten, bis: war });
      expect(gerichte(plan)).toEqual(gerichte(bisher));
      expect(plan.ereignisse).toEqual([{ ...MISE, minuten }]);
    }
  });

  it('hat sie schon begonnen, bleibt ihr Beginn, und das Kochen wartet auf sie', () => {
    const jetzt = war + 2;
    const { ok, statt: [weg] } = aendereDauer({ eingabe, bisher, wen: { ereignis: 'mise' }, minuten: 32, jetzt, wartetNoch: ['g1|suppe|s1'] });
    expect(ok).toBe(false);
    expect(weg).toMatchObject({ gang: 'g1', um: 15 });
    expect(ihre(weg)).toMatchObject({ von: war - 20, bis: war + 12 });
    expect(schritt(weg, 's1').von).toBeGreaterThanOrEqual(war + 12);
    expect(weg.ereignisse).toEqual([{ ...MISE, minuten: 32 }]);
  });
});

describe('Kurz vor dem Kochen geplant', () => {
  const eingabe = abend();

  it('beginnt sie sofort, und das Kochen gibt dafür seine Reserve her', () => {
    const mitReserve = { ...eingabe, regeln: {} };
    const beginn = schritt(plane(ohneSie(mitReserve)), 's1').von;
    const plan = plane(mitReserve, beginn - 15);
    expect(ihre(plan).von).toBe(beginn - 15);
    expect(schritt(plan, 's1')).toMatchObject({ von: beginn + 5, puffer: 0 });
  });

  it('reicht die Zeit nur noch für das Kochen, fällt sie weg', () => {
    const plan = plane(eingabe, uhr('17:49'));
    expect(plan).toMatchObject({ ereignisse: [], geloest: [{ ereignis: 'mise' }] });
    expect(plan.zuSpaet).toBe(undefined);
    expect(schritt(plan, 's1').von).toBe(uhr('17:59'));
  });

  it('liegt nie in der Vergangenheit, und ihretwegen ist es nie zu spät', () => {
    for (let jetzt = uhr('17:20'); jetzt <= uhr('18:10'); jetzt += 5) {
      const plan = planeAbend(eingabe, jetzt);
      expect([jetzt, plan.zuSpaet]).toEqual([jetzt, planeAbend(ohneSie(eingabe), jetzt).zuSpaet]);
      if (!plan.zuSpaet) expect(ihre(plan)?.von ?? jetzt).toBeGreaterThanOrEqual(jetzt);
    }
  });
});
