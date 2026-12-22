import { webcrypto } from 'crypto';
import { TextEncoder as NodeTextEncoder } from 'util';
import { ab, uhr } from './__fixtures__/profil';
import * as gerichte from './__fixtures__/testmenues';
import { planeAblauf } from './planer';
import { planeAbend } from './planeAbend';
import { pruefePlan } from './pruefer';
import {
  PLAN_VERSION,
  bauePlanEingabe,
  erstellePlan,
  gaengeDesMenues,
  gangArt,
  lesbarerPlan,
  menueAblaufHash,
  menueAblaufHashEingabe,
  minutenAmEssenstag,
  ohneProfil,
  profilHash,
  rechenTageMit,
  rezepteUnvollstaendig,
  verlinkteRezepte,
} from './menuePlan';

const suppe = { id: 'suppe', title: 'Maronensuppe', portionen: 4, ingredients: ['400 g Maronen'], steps: ['Kochen', 'Pürieren'] };
const kohl = { id: 'kohl', title: 'Kirsch-Rotkohl mit Vanille', portionen: 4, ingredients: ['1 Rotkohl'], steps: ['Hobeln', 'Köcheln'] };
const creme = { id: 'creme', title: 'Crème Brûlée', portionen: 2, ingredients: ['Sahne'], steps: ['Kochen'] };
const recipes = [suppe, kohl, creme];
const menu = {
  id: 'm1',
  menuDate: '2027-01-09',
  portionCounts: { suppe: 8 },
  sections: [
    { name: 'Vorspeise', recipeIds: ['suppe'] },
    { name: 'Leer', recipeIds: [] },
    { name: 'Hauptspeise', recipeIds: ['kohl', 'kohl', 'geloescht'] },
    { name: 'Dessert', recipeIds: ['creme'] },
  ],
  gangZeiten: [
    { sektionName: 'Vorspeise', beginn: uhr('19:30') },
    { sektionName: 'Hauptspeise', beginn: uhr('20:15') },
    { sektionName: 'Dessert', beginn: uhr('21:15') },
  ],
};
const profile = new Map([
  ['suppe', { teil: 'ki', abschnitte: gerichte.maronensuppe }],
  ['kohl', { teil: 'autor', abschnitte: gerichte.rotkohl }],
  ['creme', { teil: 'ki', abschnitte: gerichte.cremeBrulee }],
]);
const mitLink = (rezept, ...zutaten) => ({ ...rezept, ingredients: [...rezept.ingredients, ...zutaten] });

beforeAll(() => { global.TextEncoder = global.TextEncoder || NodeTextEncoder; });

describe('gangArt', () => {
  it('erkennt den Gang am Namen, in allen drei Sprachen', () => {
    expect(['Vorspeise', 'Suppe', 'Starter', 'Entrée'].map((name) => gangArt(name, 3))).toEqual(Array(4).fill('vorspeise'));
    expect(['Hauptspeise', 'Hauptgang', 'Main course', 'Plat principal'].map((name) => gangArt(name, 3))).toEqual(Array(4).fill('hauptgang'));
    expect(['Dessert', 'Käse', ''].map((name) => gangArt(name, 3))).toEqual(Array(3).fill('sonst'));
    expect(gangArt('Alles auf den Tisch', 1)).toBe('hauptgang');
  });
});

describe('gaengeDesMenues', () => {
  it('nimmt Portionen vom Menü, sonst vom Rezept; Doppeltes und Unbekanntes fällt weg', () => {
    const gaenge = gaengeDesMenues(menu, recipes);
    expect(gaenge.map(({ id, name, beginn }) => [id, name, beginn])).toEqual([
      ['g1', 'Vorspeise', 1170], ['g2', 'Hauptspeise', 1215], ['g3', 'Dessert', 1275],
    ]);
    expect(gaenge.map((gang) => gang.gerichte.map(({ rezept, portionen }) => [rezept.id, portionen]))).toEqual([
      [['suppe', 8]], [['kohl', 4]], [['creme', 2]],
    ]);
  });
});

describe('verlinkteRezepte', () => {
  const fond = { id: 'fond', title: 'Fond', portionen: 4, ingredients: ['Knochen'], steps: ['Auskochen'] };
  const finde = (gericht, ...weitere) => {
    const alle = [gericht, ...weitere];
    return verlinkteRezepte(gaengeDesMenues({ sections: [{ name: 'Suppe', recipeIds: ['suppe'] }], portionCounts: { suppe: 8 } }, alle), alle);
  };

  it('ohne Anzahl das ganze Rezept, im Verhältnis der Portionen am Menü', () => {
    expect(finde(mitLink(suppe, '1 l #recipe:fond:Fond'), fond).map(({ id, portionen }) => [id, portionen])).toEqual([['fond', 8]]);
  });

  it('eine nackte Zahl und „Portionen“ zählen Portionen', () => {
    expect(finde(mitLink(suppe, '2 #recipe:fond:Fond'), fond)[0].portionen).toBe(4);
    expect(finde(mitLink(suppe, { text: '3 Portionen #recipe:fond:Fond' }), fond)[0].portionen).toBe(6);
  });

  it('folgt Links über mehrere Rezepte, zählt zusammen und läuft nicht im Kreis', () => {
    const salz = { id: 'salz', title: 'Würzsalz', portionen: 4, ingredients: ['1 #recipe:suppe:Suppe'], steps: ['Mischen'] };
    const verlinkt = finde(mitLink(suppe, '#recipe:fond:Fond', '#recipe:salz:Würzsalz'), mitLink(fond, '#recipe:salz:Würzsalz'), salz);
    expect(verlinkt.map(({ id, portionen }) => [id, portionen])).toEqual([['fond', 8], ['salz', 16]]);
  });

  it('ein nicht lesbares Rezept steht ohne Inhalt in der Liste', () => {
    const verlinkt = finde(mitLink(suppe, '#recipe:fond:Fond'));
    expect(verlinkt).toEqual([{ id: 'fond', rezept: null, portionen: null }]);
    expect(rezepteUnvollstaendig({ sections: [{ name: 'Suppe', recipeIds: ['suppe'] }] }, [mitLink(suppe, '#recipe:fond:Fond')])).toBe(true);
    expect(rezepteUnvollstaendig({ sections: [{ name: 'Suppe', recipeIds: ['suppe'] }] }, [suppe])).toBe(false);
    expect(rezepteUnvollstaendig(menu, recipes)).toBe(true); // „geloescht“
  });
});

describe('menueAblaufHash', () => {
  const eingabe = (menue = {}, rezepte = recipes) => menueAblaufHashEingabe({ ...menu, ...menue }, rezepte);

  it('ändert sich mit Rezept, Portionen, Gängen und Uhrzeiten', () => {
    const vorher = eingabe();
    const andere = {
      rezept: eingabe({}, [suppe, { ...kohl, steps: ['Hobeln', 'Länger köcheln'] }, creme]),
      zutat: eingabe({}, [suppe, mitLink(kohl, '1 Apfel'), creme]),
      portionenAmRezept: eingabe({}, [suppe, { ...kohl, portionen: 6 }, creme]),
      portionenAmMenue: eingabe({ portionCounts: { suppe: 6 } }),
      gang: eingabe({ sections: menu.sections.slice(0, 3) }),
      uhrzeit: eingabe({ gangZeiten: [{ sektionName: 'Vorspeise', beginn: 1140 }, ...menu.gangZeiten.slice(1)] }),
    };
    Object.values(andere).forEach((nachher) => expect(nachher).not.toBe(vorher));
  });

  it('ändert sich nicht mit Bild, Kategorie, Menüname, Datum oder einem Plan am Menü', () => {
    expect(eingabe({ name: 'Neu', menuDate: '2027-02-01', ablauf: { version: 1 } }, [{ ...suppe, image: 'x.jpg', speisekategorie: ['Suppe'] }, kohl, creme]))
      .toBe(eingabe());
  });

  it('ändert sich, wenn ein verlinktes Rezept sich ändert', () => {
    const fond = { id: 'fond', title: 'Fond', portionen: 4, ingredients: ['Knochen'], steps: ['Auskochen'] };
    const mitFond = (f) => eingabe({}, [mitLink(suppe, '#recipe:fond:Fond'), kohl, creme, f]);
    expect(mitFond(fond)).not.toBe(mitFond({ ...fond, steps: ['Lange auskochen'] }));
  });

  it('ist ein sha256', async () => {
    expect(await menueAblaufHash(menu, recipes, webcrypto)).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('ohneProfil', () => {
  const fond = { id: 'fond', title: 'Fond', portionen: 4, ingredients: ['Knochen'], steps: ['Auskochen'] };
  const deko = { id: 'deko', title: 'Deko', portionen: 4, ingredients: [], steps: ['Schneiden'] };
  const alle = [mitLink(suppe, '#recipe:fond:Fond', '#recipe:deko:Deko'), kohl, creme, fond, deko];
  const gaenge = gaengeDesMenues(menu, alle);
  const offen = (bekannt) => ohneProfil(gaenge, verlinkteRezepte(gaenge, alle), bekannt).map(({ id }) => id);

  it('nennt Gerichte ohne Ablauf samt der Rezepte, auf die sie verweisen', () => {
    expect(offen(new Map())).toEqual(['suppe', 'fond', 'deko', 'kohl', 'creme']);
  });

  it('verlinkte zählen nur, wenn das geltende Profil sie braucht', () => {
    expect(offen(profile)).toEqual([]);
    const brauchtFond = gerichte.maronensuppe.map((abschnitt, i) => (i === 2 ? { ...abschnitt, rezepte: ['fond', 'unbekannt'] } : abschnitt));
    expect(offen(new Map([...profile, ['suppe', { teil: 'ki', abschnitte: brauchtFond }]]))).toEqual(['fond']);
  });
});

describe('Plan aus dem Menü', () => {
  const gaenge = gaengeDesMenues(menu, recipes);
  const eingabe = bauePlanEingabe({ gaenge, verlinkt: [], profile, personen: 1 });
  const jetzt = new Date('2026-12-22T10:00:00Z');
  const baue = (mehr = {}) => erstellePlan({ ergebnis: planeAbend(eingabe), eingabe, gaenge, profile, inputHash: 'h', profilStand: 'p', jetzt, ...mehr });

  it('die Eingabe trägt Art, Uhrzeit und Portionen; ein Gang ohne Ablauf bleibt stehen', () => {
    const ohneSuppe = bauePlanEingabe({ gaenge, verlinkt: [], profile: new Map([...profile].filter(([id]) => id !== 'suppe')), personen: 2 });
    expect(ohneSuppe.gaenge.map(({ art, beginn, gerichte: g }) => [art, beginn, g.length])).toEqual([['vorspeise', 1170, 0], ['hauptgang', 1215, 1], ['sonst', 1275, 1]]);
    expect(ohneSuppe.regeln).toEqual({ personen: 2 });
    expect(eingabe.gaenge[0].gerichte[0]).toMatchObject({ id: 'suppe', portionen: 8, portionenBasis: 4 });
  });

  it('verlinkte Rezepte gehen mit ihren Portionen in die Eingabe', () => {
    const mitFond = bauePlanEingabe({
      gaenge, profile: new Map([...profile, ['fond', { teil: 'ki', abschnitte: [ab('f1', 'Auskochen', 60, 'herd', [], 600)] }]]),
      verlinkt: [{ id: 'fond', rezept: { id: 'fond', portionen: 2 }, portionen: 6 }, { id: 'weg', rezept: null, portionen: null }],
    });
    expect(mitFond.verlinkt).toEqual([expect.objectContaining({ id: 'fond', portionen: 6, portionenBasis: 2 })]);
  });

  it('der Plan hält den Prüfer aus', () => {
    const ergebnis = planeAbend(eingabe);
    expect(ergebnis.ok).toBe(true);
    expect(pruefePlan({ ...eingabe, ...ergebnis })).toEqual([]);
  });

  it('die Momentaufnahme trägt alles für die Anzeige, aber keine Rezepttitel', () => {
    const plan = baue({ ohne: ['x'] });
    expect(plan).toMatchObject({ version: PLAN_VERSION, berechnetAm: jetzt.getTime(), rechenTage: { '2026-12-22': 1 }, inputHash: 'h', profilHash: 'p', personen: 1, zuSpaet: false, ohne: ['x'] });
    expect(plan.gaenge[0]).toEqual({ id: 'g1', name: 'Vorspeise', beginn: 1170, tischBis: expect.any(Number), gerichte: ['suppe'] });
    expect(plan.rezepte.kohl).toMatchObject({ portionen: 4, bestaetigt: true });
    expect(plan.rezepte.suppe).toMatchObject({ portionen: 8, bestaetigt: false });
    expect(plan.rezepte.suppe.abschnitte.s1).toEqual({
      kurz: { de: 'Schalotten und Knoblauch hacken', en: 'Schalotten und Knoblauch hacken', fr: 'Schalotten und Knoblauch hacken' },
      minuten: 8, haende: true, betreuung: 'dauernd', geraet: 'keins', grad: null, heizart: null,
    });
    const text = JSON.stringify(plan);
    recipes.forEach(({ title }) => expect(text).not.toContain(title));
    expect(lesbarerPlan(plan)).toBe(plan);
  });

  it('gilt immer als neuer als der bisherige, auch wenn dessen Gerät eine vorgehende Uhr hatte', () => {
    expect(baue({ vorher: { berechnetAm: jetzt.getTime() + 60000, rechenTage: { '2026-12-22': 2 } } }))
      .toMatchObject({ berechnetAm: jetzt.getTime() + 60001, rechenTage: { '2026-12-22': 3 } });
  });

  it('enthält kein undefined, das Firestore ablehnen würde', () => {
    const pruefe = (wert) => {
      expect(wert).not.toBe(undefined);
      if (wert && typeof wert === 'object') Object.values(wert).forEach(pruefe);
    };
    pruefe(baue());
  });

  it('einen Plan aus der Zeit vor dem Aufwärmen (Version 1) zeigt die App weiter', () => {
    const alt = { ...baue(), version: 1 };
    expect(lesbarerPlan(alt)).toBe(alt);
  });

  it('einen Plan mit anderem Aufbau zeigt die App nicht', () => {
    [null, undefined, {}, { ...baue(), version: 99 }, { ...baue(), zeilen: [] }, { ...baue(), gaenge: null }].forEach((plan) => {
      expect(lesbarerPlan(plan)).toBe(null);
    });
  });
});

describe('profilHash', () => {
  it('ändert sich mit den Minuten, nicht mit der Reihenfolge der Felder oder Rezepte', async () => {
    const umgedreht = new Map([...profile].map(([id, teil]) => [id, { ...teil, abschnitte: teil.abschnitte.map((a) => Object.fromEntries(Object.entries(a).reverse())) }]));
    const vorher = await profilHash(['suppe', 'kohl'], profile, webcrypto);
    expect(await profilHash(['kohl', 'suppe'], umgedreht, webcrypto)).toBe(vorher);
    const laenger = new Map([...profile, ['kohl', { teil: 'autor', abschnitte: gerichte.rotkohl.map((a) => ({ ...a, minuten: a.minuten + 1 })) }]]);
    expect(await profilHash(['suppe', 'kohl'], laenger, webcrypto)).not.toBe(vorher);
  });

  it('kennt Wartestufe und Aufwärmen; ohne Stufe bleibt der Fingerabdruck, wie er war', async () => {
    const mit = (mehr) => profilHash(['suppe'], new Map([['suppe', { abschnitte: [ab('s1', 'Suppe kochen', 20, 'herd', [], 10, mehr)] }]]), webcrypto);
    const werte = await Promise.all([{}, { stufe: 'kuehl' }, { stufe: 'vortag' }, { stufe: 'kuehl', heissWeiter: true }].map(mit));
    expect(new Set(werte).size).toBe(4);
    // Aus der Fassung vor den Stufen: Ändert sich der Wert, gelten alle gespeicherten Pläne als veraltet.
    expect(werte[0]).toBe('a4caa7205ea449ad34d6ccb47ab2ed1a8c2c098619903517d6a1969b422eccb9');
  });
});

describe('rechenTageMit', () => {
  it('zählt je Berliner Tag und wirft weg, was der Nachtlauf nicht mehr braucht', () => {
    const jetzt = new Date('2026-12-22T23:30:00Z'); // in Berlin schon der 23.
    expect(rechenTageMit(null, jetzt)).toEqual({ '2026-12-23': 1 });
    expect(rechenTageMit({ '2026-12-23': 2, '2026-12-20': 1, '2026-12-01': 5, '2027-01-01': 3, '2026-12-22': 'x' }, jetzt))
      .toEqual({ '2026-12-23': 3, '2026-12-20': 1 });
  });
});

describe('minutenAmEssenstag', () => {
  it('rechnet in Minuten seit Mitternacht am Tag des Essens', () => {
    expect(minutenAmEssenstag('2027-01-09', new Date(2027, 0, 9, 15, 46))).toBe(uhr('15:46'));
    expect(minutenAmEssenstag('2027-01-09', new Date(2027, 0, 8, 21, 0))).toBe(uhr('21:00') - 1440);
    expect(minutenAmEssenstag('2027-01-09', new Date(2027, 0, 10, 0, 30))).toBe(1470);
    expect(minutenAmEssenstag('2027-03-28', new Date(2027, 2, 27, 12, 0))).toBe(-720); // Nacht der Zeitumstellung
  });

  it('ohne Datum am Menü null', () => {
    expect(minutenAmEssenstag(undefined, new Date())).toBe(null);
    expect(minutenAmEssenstag('', new Date())).toBe(null);
  });
});

describe('planeAbend', () => {
  const kurz = { gaenge: [{ id: 'g1', art: 'hauptgang', beginn: uhr('19:00'), gerichte: [{ id: 'k', abschnitte: [ab('a', 'Schneiden', 20, 'hand', [], 240), ab('b', 'Braten', 15, 'hand+herd', ['a'], 2)], portionen: 4, portionenBasis: 4 }] }], verlinkt: [], regeln: { personen: 1 } };

  it('rechnet ohne Rücksicht auf die Uhr, solange der erste Schritt noch kommt', () => {
    expect(planeAbend(kurz, uhr('12:00'))).toEqual(planeAblauf(kurz));
    expect(planeAbend(kurz, null)).toEqual(planeAblauf(kurz));
  });

  it('hat der Abend schon begonnen, rechnet er ab jetzt', () => {
    const kohlAbend = { gaenge: [{ id: 'g1', art: 'hauptgang', beginn: uhr('20:00'), gerichte: [{ id: 'k', abschnitte: gerichte.rotkohl, portionen: 4, portionenBasis: 4 }] }], verlinkt: [], regeln: { personen: 1 } };
    const start = planeAblauf(kohlAbend).zeilen[0].von;
    // Ein paar Minuten nach dem geplanten Start fängt es die Reserve zwischen den Schritten auf
    const spaeter = [1, 2, 3, 4, 5].map((minuten) => [start + minuten, planeAbend(kohlAbend, start + minuten)]);
    const geschafft = spaeter.filter(([, plan]) => !plan.zuSpaet);
    expect(geschafft.length).toBeGreaterThan(0);
    geschafft.forEach(([jetzt, plan]) => {
      expect(plan.zeilen[0].von).toBeGreaterThanOrEqual(jetzt);
      expect(pruefePlan({ ...kohlAbend, fruehestens: jetzt, ...plan })).toEqual([]);
    });
  });

  it('reicht die Zeit nicht mehr, kommt der Plan mit dem Kennzeichen zuSpaet', () => {
    const plan = planeAbend(kurz, uhr('18:50'));
    expect(plan).toMatchObject({ ok: true, zuSpaet: true });
    expect(plan.zeilen).toEqual(planeAblauf(kurz).zeilen);
  });

  it('zu spät: Der Plan zeigt den spätesten Beginn, nicht den mit früher Vorarbeit', () => {
    const salat = [ab('a', 'Salat putzen', 15, 'hand', [], 5, { stufe: 'kuehl' }), ab('b', 'Anmachen', 5, 'hand', ['a'], 5, { stufe: 'sofort' })];
    const zweiGaenge = { ...kurz, gaenge: [{ id: 'g0', art: 'vorspeise', beginn: uhr('18:00'), gerichte: [{ id: 's', abschnitte: salat, portionen: 4, portionenBasis: 4 }] }, ...kurz.gaenge] };
    const ohneWunsch = planeAblauf({ ...zweiGaenge, regeln: { ...zweiGaenge.regeln, vorarbeitFertigMinuten: 0 } });
    expect(planeAblauf(zweiGaenge).zeilen[0].von).toBeLessThan(ohneWunsch.zeilen[0].von);
    const plan = planeAbend(zweiGaenge, uhr('17:55'));
    expect(plan).toEqual({ ...ohneWunsch, zuSpaet: true });
  });
});
