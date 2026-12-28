import { webcrypto } from 'crypto';
import { TextEncoder as NodeTextEncoder } from 'util';
import { ab, uhr } from './__fixtures__/profil';
import * as gerichte from './__fixtures__/testmenues';
import { ereignisseFuerPlaner, nimmMit } from './eigenes';
import { planeAblauf } from './planer';
import { planeAbend } from './planeAbend';
import { pruefePlan } from './pruefer';
import {
  PLAN_VERSION,
  aenderePlan,
  bauePlanEingabe,
  erstellePlan,
  gaengeDesMenues,
  gangArt,
  jetztImPlan,
  lesbarerPlan,
  menueAblaufHash,
  menueAblaufHashEingabe,
  minutenAmEssenstag,
  nachAelterenRegeln,
  ohneProfil,
  ohneTitel,
  profilHash,
  rechenTageMit,
  rezepteUnvollstaendig,
  verlinkteRezepte,
} from './menuePlan';
import { REGEL_STAND } from './regeln';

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

  it('zählt Löffel und ml wie die Einkaufsliste (Tech-Check P48)', () => {
    const karamell = { id: 'fond', title: 'Karamell', portionen: 500, portionUnitId: 'ml', ingredients: [], steps: ['Kochen'] };
    const fuerAcht = (menge, ziel) => finde(mitLink(suppe, `${menge} #recipe:fond:Fond`), ziel)[0].portionen;
    expect(['3 Esslöffel', '1 TL', '100 ml', '30'].map((menge) => fuerAcht(menge, karamell))).toEqual([90, 10, 200, 60]);
    // In Portionen angelegt: Wie viele Löffel eine Portion hat, weiß die App nicht, die Zahl zählt
    expect(fuerAcht('3 Esslöffel', { ...fond, portionen: 15 })).toBe(6);
    expect(['200 ml', '50 g', 'etwas'].map((menge) => fuerAcht(menge, fond))).toEqual([8, 8, 8]);
    expect(fuerAcht('4 Teile', karamell)).toBe(1000);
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
    expect(plan).toMatchObject({ version: PLAN_VERSION, berechnetAm: jetzt.getTime(), rechenTage: { '2026-12-22': 1 }, inputHash: 'h', profilHash: 'p', personen: 1, zuSpaet: false, wenigerVorher: false, vorbereitung: { tage: 0, amTag: [] }, ohne: ['x'] });
    expect(baue({ ergebnis: { ...planeAbend(eingabe), wenigerVorher: true } }).wenigerVorher).toBe(true);
    expect(plan.gaenge[0]).toEqual({ id: 'g1', name: 'Vorspeise', beginn: 1170, tischBis: expect.any(Number), gerichte: ['suppe'] });
    expect(plan.rezepte.kohl).toMatchObject({ portionen: 4, bestaetigt: true });
    expect(plan.rezepte.suppe).toMatchObject({ portionen: 8, bestaetigt: false, gang: 'g1' });
    expect(plan.rezepte.suppe.abschnitte.s1).toEqual({
      kurz: { de: 'Schalotten und Knoblauch hacken', en: 'Schalotten und Knoblauch hacken', fr: 'Schalotten und Knoblauch hacken' },
      minuten: 8, haende: true, betreuung: 'dauernd', geraet: 'keins', grad: null, heizart: null, schritte: [1], nach: [], rezepte: [], vorarbeit: true,
    });
    // Was sich nicht hält, ist keine Vorbereitung
    expect(plan.rezepte.suppe.abschnitte.s5).not.toHaveProperty('vorarbeit');
    const text = JSON.stringify(plan);
    recipes.forEach(({ title }) => expect(text).not.toContain(title));
    expect(lesbarerPlan(plan)).toBe(plan);
  });

  it('trägt, wie heißt, was nach einem Schritt daliegt; wo darin der Titel steht, nur einen Platzhalter', () => {
    const namen = (de) => ({ de, en: `${de} (en)`, fr: `${de} (fr)` });
    const benannt = new Map([...profile, ['suppe', {
      ...profile.get('suppe'), abschnitte: profile.get('suppe').abschnitte.map((x) => ({ ...x, ...({ s1: { ergebnis: namen('Schalottenwürfel') }, s5: { ergebnis: namen(suppe.title) } })[x.id] })),
    }]]);
    const { abschnitte } = baue({ profile: benannt }).rezepte.suppe;
    expect(abschnitte.s1.ergebnis).toEqual(namen('Schalottenwürfel'));
    expect(abschnitte.s5.ergebnis).toEqual({ de: '{gericht}', en: '{gericht}', fr: '{gericht}' });
    expect(abschnitte.s2).not.toHaveProperty('ergebnis');
    expect(JSON.stringify(baue({ profile: benannt }))).not.toContain(suppe.title);
    // Auch der eines verlinkten Rezepts, das selbst nicht auf dem Menü steht
    const fond = { id: 'fond', title: 'Wildfond', portionen: 4 };
    const mitFond = new Map([...profile, ['fond', { teil: 'ki', abschnitte: [{ ...ab('f1', 'Auskochen', 60, 'herd', [], 600), ergebnis: namen('Wildfond') }] }],
      ['suppe', { ...profile.get('suppe'), abschnitte: profile.get('suppe').abschnitte.map((x, i) => (i === 0 ? { ...x, rezepte: ['fond'] } : x)) }]]);
    const verlinkt = [{ id: 'fond', rezept: fond, portionen: 4 }];
    const mitVerlinktem = bauePlanEingabe({ gaenge, verlinkt, profile: mitFond, personen: 1 });
    expect(baue({ ergebnis: planeAbend(mitVerlinktem), eingabe: mitVerlinktem, verlinkt, profile: mitFond }).rezepte.fond.abschnitte.f1.ergebnis.de).toBe('{gericht}');

    const ohne = (de, titel) => ohneTitel(namen(de), titel).de;
    expect(ohne('Geschmortes Gulasch', 'Gulasch')).toBe('Geschmortes {gericht}');
    expect(ohne('Rumkuchenteig', ' Rumkuchen ')).toBe('{gericht}teig');
    expect(ohne('Hot-Honey-Ranch-Dressing', 'Hot Honey Ranch')).toBe('{gericht}-Dressing');
    expect(ohne('Weihnachtsbutter', 'Butter')).toBe('Weihnachtsbutter');
    expect(ohne('Suppensud', 'Rote Bete-Schaumsuppe (mit Tatar)')).toBe('Suppensud');
    expect(ohne('Suppensud', undefined)).toBe('Suppensud');
    expect(ohneTitel(namen('Geschmortes Gulasch'), 'Gulasch').en).toBe('Geschmortes Gulasch (en)');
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

  it('merkt sich, nach welchen Regeln gerechnet wurde; eine Änderung im Kalender ändert daran nichts', () => {
    const plan = baue();
    expect(plan.regelStand).toBe(REGEL_STAND);
    expect(nachAelterenRegeln(plan)).toBe(false);
    // Vor Regelstand 2 stand das Feld nicht am Plan
    const { regelStand: _weg, ...alt } = plan;
    expect(nachAelterenRegeln(alt)).toBe(true);
    expect(nachAelterenRegeln(aenderePlan(alt, { fest: [] }))).toBe(true);
    // Hat ein anderes Gerät schon eine neuere App, rät diese hier nicht zum Rückschritt
    expect(nachAelterenRegeln({ ...plan, regelStand: REGEL_STAND + 1 })).toBe(false);
    // Von Stand 3 an ging es um die Mise en Place; ohne sie bringt neu rechnen nichts
    const mise = { id: 'mise', bezug: { lage: 'vor', abstand: 0, kochbeginn: true } };
    expect([[], [{ id: 'x1' }], [mise]].map((ereignisse) => nachAelterenRegeln({ ...plan, regelStand: 3, ereignisse }))).toEqual([false, false, true]);
  });

  it('Pläne aus der Zeit vor dem Aufwärmen (Version 1), vor dem Kalender (2), vor dem Vortag (3), vor dem Regelstand (4), vor den Rezeptschritten (5), vor eigenen Dauern (6), vor mehreren Vortagen (9), vor der Liste zur Mise en Place (10) und vor den Namen darin (11) zeigt die App weiter', () => {
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].forEach((version) => {
      const alt = { ...baue(), version };
      expect(lesbarerPlan(alt)).toBe(alt);
    });
  });

  it('ein verlinktes Rezept gehört zum ersten Gang, der es braucht', () => {
    const fond = [ab('f1', 'Auskochen', 60, 'herd', [], 600)];
    const brauchtFond = (abschnitte) => abschnitte.map((abschnitt, i) => (i === 0 ? { ...abschnitt, rezepte: ['fond'] } : abschnitt));
    const mitFond = new Map([
      ['suppe', profile.get('suppe')], ['fond', { teil: 'ki', abschnitte: fond }],
      ['kohl', { teil: 'autor', abschnitte: brauchtFond(gerichte.rotkohl) }], ['creme', { teil: 'ki', abschnitte: brauchtFond(gerichte.cremeBrulee) }],
    ]);
    const alles = bauePlanEingabe({ gaenge, verlinkt: [{ id: 'fond', rezept: { id: 'fond', portionen: 4 }, portionen: 4 }], profile: mitFond, personen: 2 });
    const plan = baue({ ergebnis: planeAbend(alles), eingabe: alles, profile: mitFond });
    expect(Object.fromEntries(Object.entries(plan.rezepte).map(([id, { gang }]) => [id, gang]))).toEqual({ suppe: 'g1', kohl: 'g2', creme: 'g3', fond: 'g2' });
  });

  describe('Eigenes aus dem Kalender', () => {
    const tisch = { id: 'x1', name: 'Tisch decken', minuten: 20, personen: 1, von: null, bis: uhr('19:00'), unterbrechbar: true };
    const suppeSchneiden = { gang: 'g1', gericht: 'suppe', abschnitt: 's1' };

    it('steht samt Namen im Plan und kommt beim nächsten Rechnen wieder mit', () => {
      const fest = [{ ...suppeSchneiden, von: baue().zeilen.find(({ abschnitt }) => abschnitt === 's1').von - 5 }];
      const ergebnis = planeAbend({ ...eingabe, fest, ereignisse: [{ ...tisch, name: undefined }] });
      const plan = baue({ ergebnis, eingabe: { ...eingabe, fest }, eigenes: { ereignisse: [tisch], wer: { 'e|x1': { person: 0 } }, vorbereitung: { tage: 2, amTag: ['kohl'] }, verloren: [] } });
      expect(plan).toMatchObject({ version: PLAN_VERSION, fest, ereignisse: [tisch], wer: { 'e|x1': { person: 0 } }, vorbereitung: { tage: 2, amTag: ['kohl'] }, dauern: [], geloest: [] });
      expect(plan.vortag).toBeUndefined();
      expect(plan.zeilen.find(({ ereignis }) => ereignis === 'x1').bis).toBeLessThanOrEqual(uhr('19:00'));
      expect(nimmMit(plan, gaenge, profile)).toEqual({ fest, dauern: [], ereignisse: [tisch], wer: {}, vorbereitung: { tage: 2, amTag: ['kohl'] }, amVortag: [], verloren: [], bezugWeg: [] });
    });

    it('behält eine eigene Dauer beim nächsten Rechnen und nennt sie, wenn sie nicht mehr passt', () => {
      const dauern = [{ ...suppeSchneiden, minuten: 25 }];
      const plan = baue({ ergebnis: planeAbend({ ...eingabe, dauern }), eingabe: { ...eingabe, dauern } });
      expect(plan).toMatchObject({ dauern, geloest: [] });
      const { von, bis } = plan.zeilen.find(({ art, abschnitt }) => art === 'abschnitt' && abschnitt === 's1');
      expect(bis - von).toBeGreaterThanOrEqual(25);
      expect(nimmMit(plan, gaenge, profile).dauern).toEqual(dauern);

      const zuLang = [{ ...suppeSchneiden, minuten: 1440 }];
      const ohne = baue({ ergebnis: planeAbend({ ...eingabe, dauern: zuLang }), eingabe: { ...eingabe, dauern: zuLang }, vorher: plan });
      expect(ohne).toMatchObject({ dauern: [], geloest: [{ kurz: plan.rezepte.suppe.abschnitte.s1.kurz, minuten: 1440 }] });
    });

    it('behält den Bezug einer Aufgabe und sagt, wenn sie an nichts mehr hängt', () => {
      const vorSuppe = { ...tisch, bis: null, bezug: { lage: 'vor', abstand: 0, gang: 'g1' } };
      const ergebnis = planeAbend({ ...eingabe, ereignisse: ereignisseFuerPlaner([vorSuppe], 1) });
      const plan = baue({ ergebnis, eigenes: { ereignisse: [vorSuppe] } });
      expect(plan).toMatchObject({ ereignisse: [vorSuppe], geloest: [] });
      const { von, bis } = plan.zeilen.find(({ ereignis }) => ereignis === 'x1');
      expect(bis).toBeLessThanOrEqual(gaenge[0].beginn);
      expect(nimmMit(plan, gaenge, profile)).toMatchObject({ ereignisse: [vorSuppe], bezugWeg: [] });

      // Die Suppe steht nicht mehr im Menü: Der Tisch wird zur selben Zeit gedeckt wie bisher
      const ohneSuppe = nimmMit(plan, gaenge.slice(1), profile);
      expect(ohneSuppe).toMatchObject({ ereignisse: [{ id: 'x1', von }], bezugWeg: ['x1'] });
      expect(ohneSuppe.ereignisse[0].bezug).toBeUndefined();
      expect(baue({ eigenes: ohneSuppe, vorher: plan }).geloest).toEqual([{ ereignis: 'x1' }]);
    });

    it('nennt Uhrzeiten, die nicht mehr passen, mit dem Text von damals', () => {
      // Nach dem Servieren geht nicht, und der zweite Schritt heißt inzwischen anders
      const fest = [{ ...suppeSchneiden, von: uhr('20:00') }];
      const vorher = { ...baue(), fest };
      const plan = baue({ ergebnis: planeAbend({ ...eingabe, fest }), eingabe: { ...eingabe, fest }, vorher, eigenes: { verloren: [{ gang: 'g2', gericht: 'kohl', abschnitt: 'b1', von: 900 }] } });
      expect(plan.fest).toEqual([]);
      expect(plan.geloest).toEqual([
        { kurz: { de: 'Schalotten und Knoblauch hacken', en: 'Schalotten und Knoblauch hacken', fr: 'Schalotten und Knoblauch hacken' }, von: uhr('20:00') },
        { kurz: vorher.rezepte.kohl.abschnitte.b1.kurz, von: 900 },
      ]);
    });

    it('eine Änderung im Kalender macht den Plan neuer, zählt aber nicht als Rechnung', () => {
      const alt = { ...baue(), version: 2, vortag: ['kohl'], geloest: [{ kurz: {}, von: 1 }] };
      const zeilen = [{ ...alt.zeilen[0], unterbricht: { gang: 'g1' }, von: 5, puffer: undefined }];
      const neu = aenderePlan(alt, { zeilen, ereignisse: [tisch] }, new Date(jetzt.getTime() - 60000));
      expect(neu).toEqual({ ...alt, version: PLAN_VERSION, geloest: [], berechnetAm: alt.berechnetAm + 1, ereignisse: [tisch], zeilen: [{ ...JSON.parse(JSON.stringify(alt.zeilen[0])), von: 5, puffer: undefined, zwischendurch: true }] });
      expect(neu.rechenTage).toEqual(alt.rechenTage);
      expect(JSON.stringify(neu)).toBe(JSON.stringify(JSON.parse(JSON.stringify(neu))));
      expect(Object.keys(neu.zeilen[0])).not.toContain('puffer');
    });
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

  it('kennt Schneidearbeit, seit der Planer sie bündelt', async () => {
    const mit = (mehr) => profilHash(['suppe'], new Map([['suppe', { abschnitte: [ab('s1', 'Lauch schneiden', 20, 'hand', [], 10, mehr)] }]]), webcrypto);
    const [ohne, ja, nein] = await Promise.all([{}, { schneiden: true }, { schneiden: false }].map(mit));
    expect(ja).not.toBe(ohne);
    expect(nein).toBe(ohne);
  });

  it('kennt Wartestufe, Aufwärmen und das Einrichten von Geräten; ohne sie bleibt der Fingerabdruck, wie er war', async () => {
    const mit = (mehr) => profilHash(['suppe'], new Map([['suppe', { abschnitte: [ab('s1', 'Suppe kochen', 20, 'herd', [], 10, mehr)] }]]), webcrypto);
    const werte = await Promise.all([{}, { stufe: 'kuehl' }, { stufe: 'vortag' }, { stufe: 'kuehl', heissWeiter: true }, { nurGeraet: true }].map(mit));
    expect(new Set(werte).size).toBe(5);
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
    expect(planeAbend(kurz, uhr('12:00'))).toMatchObject(planeAblauf(kurz));
    expect(planeAbend(kurz, null)).toMatchObject(planeAblauf(kurz));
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
    expect(plan).toMatchObject({ ...ohneWunsch, zuSpaet: true });
  });

  describe('mit eigenen Uhrzeiten und Ereignissen', () => {
    const wen = { gang: 'g1', gericht: 'k', abschnitt: 'a' };
    const zeile = (plan, id) => plan.zeilen.find(({ ereignis, abschnitt }) => ereignis === id || abschnitt === id);
    const gaeste = { id: 'gaeste', minuten: 15, personen: 0, von: uhr('17:00'), bis: null, unterbrechbar: false };

    it('gelten sie, solange noch alles kommt', () => {
      const plan = planeAbend({ ...kurz, fest: [{ ...wen, von: uhr('17:30') }], ereignisse: [gaeste] }, uhr('12:00'));
      expect(plan).toMatchObject({ ok: true, fest: [{ ...wen, von: uhr('17:30') }], ereignisse: [gaeste], geloest: [] });
      expect([zeile(plan, 'a').von, zeile(plan, 'gaeste').von]).toEqual([uhr('17:30'), uhr('17:00')]);
    });

    it('ein Ereignis in der Vergangenheit macht den Plan nicht zu spät und bleibt stehen', () => {
      const plan = planeAbend({ ...kurz, ereignisse: [gaeste] }, uhr('18:00'));
      expect(plan.zuSpaet).toBeUndefined();
      expect(zeile(plan, 'gaeste')).toEqual({ art: 'ereignis', von: uhr('17:00'), bis: uhr('17:15'), ereignis: 'gaeste', personen: 0 });
    });

    it('hat der Abend begonnen, gilt eine vergangene Uhrzeit nicht mehr, was vorbei ist, bleibt trotzdem zu sehen', () => {
      const tisch = { id: 'tisch', minuten: 10, personen: 1, von: uhr('17:20'), bis: null, unterbrechbar: false };
      const fest = [{ ...wen, von: uhr('17:30') }];
      const plan = planeAbend({ ...kurz, fest, ereignisse: [gaeste, tisch] }, uhr('17:40'));
      expect(plan).toMatchObject({ ok: true, fest: [], ereignisse: [], geloest: [wen] });
      expect(plan.zuSpaet).toBeUndefined();
      expect(zeile(plan, 'a').von).toBeGreaterThanOrEqual(uhr('17:40'));
      expect([zeile(plan, 'gaeste').von, zeile(plan, 'tisch').von]).toEqual([uhr('17:00'), uhr('17:20')]);
      expect(plan.zeilen.map(({ von }) => von)).toEqual(plan.zeilen.map(({ von }) => von).sort((a, b) => a - b));
    });
  });
});

describe('jetztImPlan', () => {
  const gaenge = [{ beginn: uhr('19:30') }, { beginn: uhr('21:00') }];

  it('zählt bis zum letzten Gang, danach ist alles wie neu', () => {
    expect(jetztImPlan('2027-01-09', gaenge, new Date(2027, 0, 8, 12, 0))).toBe(uhr('12:00') - 1440);
    expect(jetztImPlan('2027-01-09', gaenge, new Date(2027, 0, 9, 20, 59))).toBe(uhr('20:59'));
    expect(jetztImPlan('2027-01-09', gaenge, new Date(2027, 0, 9, 21, 0))).toBe(null);
    expect(jetztImPlan(undefined, gaenge, new Date())).toBe(null);
  });
});
