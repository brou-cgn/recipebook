/**
 * Gegenproben: Der Prüfer ist nur etwas wert, wenn er kaputte Pläne erkennt. Jeder Fall verletzt mit Absicht
 * genau eine Regel – mal in einem gerechneten Plan, mal in einem von Hand geschriebenen.
 */
import { planeAblauf } from './planer';
import { pruefePlan } from './pruefer';
import { ab, gericht, uhr } from './__fixtures__/profil';
import { pizzaabend, pizzaRezepte, wildmenue } from './__fixtures__/testmenues';

const regelnIn = (verstoesse) => [...new Set(verstoesse.map(({ regel }) => regel))].sort();

describe('Gegenproben am Testmenü', () => {
  const gaenge = wildmenue();
  const plan = planeAblauf({ gaenge });
  /** Kopie des Plans, in der `aendern` eine Zeile verstellt; `wen` ist „gericht.abschnitt“ */
  const mit = (art, wen, aendern, wann) => {
    const zeilen = plan.zeilen.map((zeile) => ({ ...zeile }));
    const zeile = zeilen.find((z) => z.art === art && `${z.gericht}.${z.abschnitt}` === wen && (!wann || z.wann === wann));
    aendern(zeile, zeilen);
    return pruefePlan({ gaenge, zeilen, hinweise: plan.hinweise });
  };
  const schiebe = (minuten) => (zeile) => {
    zeile.von += minuten;
    zeile.bis += minuten;
  };
  const entferne = (zeile, zeilen) => zeilen.splice(zeilen.indexOf(zeile), 1);

  it('lässt den unveränderten Plan durch', () => {
    expect(pruefePlan({ gaenge, zeilen: plan.zeilen, hinweise: plan.hinweise })).toEqual([]);
  });

  const FAELLE = [
    ['ein Abschnitt fehlt', 'vollstaendig', 'abschnitt', 'rotkohl.b4', entferne],
    ['ein Abschnitt steht doppelt da', 'vollstaendig', 'abschnitt', 'rotkohl.b4', (zeile, zeilen) => zeilen.push({ ...zeile })],
    ['ein Abschnitt ist zu kurz', 'dauer', 'abschnitt', 'faecherkartoffeln.k6', (zeile) => { zeile.bis -= 1; }],
    ['die Reihenfolge stimmt nicht', 'reihenfolge', 'abschnitt', 'maronensuppe.s2', schiebe(-30)],
    ['ein Ergebnis wartet zu lange', 'warten', 'abschnitt', 'faecherkartoffeln.k1', schiebe(-60)],
    ['ein Gericht ist zu spät fertig', 'servieren', 'abschnitt', 'creme-brulee.c5', schiebe(1)],
    ['zwei Arbeiten liegen übereinander', 'haende', 'abschnitt', 'faecherkartoffeln.k6', schiebe(5)],
    ['ein Griff fehlt', 'griff', 'griff', 'faecherkartoffeln.k5', entferne, 'start'],
    ['ein Griff kommt zu spät', 'griff', 'griff', 'faecherkartoffeln.k5', schiebe(1), 'start'],
    ['ein Griff heißt anders', 'griff', 'griff', 'rotkohl.b3', (zeile) => { zeile.griff = 'abseihen'; }, 'ende'],
    ['eine Unterbrechung wird nicht gezählt', 'dauer', 'griff', 'faecherkartoffeln.k3', (zeile) => { delete zeile.unterbricht; }, 'start'],
    ['das Vorheizen fehlt', 'vorheizen', 'vorheizen', 'creme-brulee.c3', entferne],
    ['das Vorheizen ist zu kurz', 'vorheizen', 'vorheizen', 'creme-brulee.c3', (zeile) => { zeile.von += 5; }],
    ['das Vorheizen hat die falsche Temperatur', 'vorheizen', 'vorheizen', 'creme-brulee.c3', (zeile) => { zeile.grad = 200; }],
    ['Folie ohne Ersatzvermerk', 'ofen', 'abschnitt', 'rehruecken.r5', (zeile) => { delete zeile.ersatz; }],
    ['Folie, wo sie nicht hilft', 'ersatz', 'abschnitt', 'rehruecken.r4', (zeile) => { zeile.ersatz = 'folie'; }],
    ['eine Zeile gehört zu nichts', 'unbekannt', 'abschnitt', 'rotkohl.b4', (zeile, zeilen) => zeilen.push({ ...zeile, abschnitt: 'b9' })],
    ['der Puffer reicht in die nächste Arbeit', 'puffer', 'abschnitt', 'faecherkartoffeln.k6', (zeile) => { zeile.puffer += 15; }],
    ['der Puffer reicht über das Servieren hinaus', 'servieren', 'abschnitt', 'creme-brulee.c5', (zeile) => { zeile.puffer += 1; }],
    ['Puffer steht an etwas, das allein läuft', 'puffer', 'abschnitt', 'rotkohl.b3', (zeile) => { zeile.puffer = 5; }],
    ['der Puffer ist negativ', 'puffer', 'abschnitt', 'rotkohl.b4', (zeile) => { zeile.puffer = -1; }],
    ['eine Uhrzeit ist keine', 'zeit', 'abschnitt', 'rotkohl.b4', (zeile) => { zeile.von = NaN; }],
  ];
  it.each(FAELLE.map((fall) => [fall[0], fall]))('%s', (_name, [, regel, art, wen, aendern, wann]) => {
    expect(regelnIn(mit(art, wen, aendern, wann))).toContain(regel);
  });

  it('verlangt zu jeder Ausnahme einen Hinweis', () => {
    const ohne = plan.hinweise.filter(({ art }) => art !== 'folie');
    expect(regelnIn(pruefePlan({ gaenge, zeilen: plan.zeilen, hinweise: ohne }))).toEqual(['ersatz']);
  });

  it('hält sich an geänderte Regeln', () => {
    const pruefe = (regeln, fruehestens) => regelnIn(pruefePlan({ gaenge, regeln, fruehestens, zeilen: plan.zeilen, hinweise: plan.hinweise }));
    expect(pruefe({ nachtVon: 21 * 60 })).toEqual(['nacht']);
    expect(pruefe({ tischHaendeMinuten: 4 })).toEqual(['tisch']);
    expect(pruefe({ herdplatten: 0 })).toEqual(['herd']);
    expect(pruefe({ ofenEbenen: 1 })).toEqual(['ofen']);
    expect(pruefe({}, uhr('9:00'))).toEqual(['vorlauf']);
  });
});

describe('Gegenproben mit verlinkten Rezepten und Vortag', () => {
  const gaenge = pizzaabend({ runden: true });
  const verlinkt = pizzaRezepte();
  const plan = planeAblauf({ gaenge, verlinkt });
  const mit = (wen, aendern, mehr = {}) => {
    const zeilen = plan.zeilen.map((zeile) => ({ ...zeile })).filter((zeile) => !(wen && `${zeile.gericht}.${zeile.abschnitt}` === wen && aendern(zeile) === false));
    return regelnIn(pruefePlan({ gaenge, verlinkt, zeilen, hinweise: plan.hinweise, ...mehr }));
  };
  const schiebe = (minuten) => (zeile) => {
    zeile.von += minuten;
    zeile.bis += minuten;
  };

  it('lässt den unveränderten Plan durch', () => expect(mit()).toEqual([]));

  it('vermisst einen Abschnitt eines verlinkten Rezepts und kennt keine überflüssigen', () => {
    expect(mit('pizzateig.t4', () => false)).toEqual(['vollstaendig']);
    expect(mit(null, null, { verlinkt: verlinkt.filter(({ id }) => id !== 'pizzasauce') })).toEqual(['unbekannt']);
  });

  it('merkt, wenn der Teig nach der ersten Pizza kommt oder zu lange liegt', () => {
    expect(mit('pizzateig.t5', schiebe(30))).toContain('reihenfolge');
    expect(mit('pizzateig.t5', schiebe(-90))).toContain('warten');
  });

  it('merkt, wenn etwas mit rohem Ei länger als 24 Stunden im Kühlschrank liegt', () => {
    const vorgekocht = (empfindlich) => {
      const speise = gericht('speise', [ab('a', 'Rühren', 10, 'hand', [], 0, { vorab: true, empfindlich }), ab('b', 'Anrichten', 5, 'hand', ['a'], 5)]);
      const zeile = (abschnitt, von, bis) => ({ art: 'abschnitt', gang: 'g', gericht: 'speise', abschnitt, von, bis, puffer: 0 });
      const zeilen = [zeile('a', uhr('15:00') - 1440, uhr('15:10') - 1440), zeile('b', uhr('19:55'), uhr('20:00'))];
      return pruefePlan({ gaenge: [{ id: 'g', art: 'dessert', beginn: uhr('20:00'), gerichte: [{ ...speise, vortag: true }] }], zeilen, hinweise: [{ art: 'kalt_stellen', gang: 'g', gericht: 'speise', abschnitt: 'a', minuten: 1725 }] });
    };
    expect(vorgekocht([])).toEqual([]);
    expect(regelnIn(vorgekocht(['ei']))).toEqual(['warten']);
  });

  it('merkt, wenn etwas nicht am Vortag fertig ist', () => {
    expect(mit(null, null, { verlinkt: verlinkt.map((x) => ({ ...x, vortag: x.id === 'pizzasauce' })) })).toEqual(['vortag']);
  });
});

describe('Gegenproben mit festen Zeiten und eigenen Ereignissen', () => {
  const suppe = { id: 'v', art: 'vorspeise', beginn: uhr('19:00'), gerichte: [gericht('suppe', [ab('a1', 'Suppe kochen', 30, 'herd', [], 5)])] };
  const salat = { id: 'g', art: 'hauptgang', beginn: uhr('20:00'), gerichte: [gericht('salat', [ab('s1', 'Salat putzen', 10, 'hand', [], 600)])] };
  const gaenge = [suppe, salat];
  const wen = { gang: 'g', gericht: 'salat', abschnitt: 's1' };
  const topf = { gang: 'v', gericht: 'suppe', abschnitt: 'a1' };
  const griff = (von, wann, name, mehr) => ({ art: 'griff', von, bis: von + 1, ...topf, wann, griff: name, ...mehr });
  /** Suppe von 18:30 bis 19:00 Uhr auf dem Herd, `s1` um `von` */
  const plan = (von, mehr = [], ende = {}) => [
    { art: 'abschnitt', von, bis: von + 10, ...wen, puffer: 0 },
    { art: 'abschnitt', von: uhr('18:30'), bis: uhr('19:00'), ...topf },
    griff(uhr('18:30'), 'start', 'umruehren'), griff(uhr('18:59'), 'ende', 'vom_herd', ende), ...mehr,
  ];
  const tisch = { id: 'tisch', minuten: 20, von: uhr('18:00') };
  const zeile = (von, mehr) => ({ art: 'ereignis', ereignis: 'tisch', von, bis: von + 20, personen: 1, ...mehr });
  const pruefe = (zeilen, mehr) => regelnIn(pruefePlan({ gaenge, zeilen, ...mehr }));

  it('verlangt die Uhrzeit, die jemand festgelegt hat', () => {
    const fest = [{ ...wen, von: uhr('17:00') }];
    expect(pruefe(plan(uhr('17:00')), { fest })).toEqual([]);
    expect(pruefe(plan(uhr('17:01')), { fest })).toEqual(['fest']);
    expect(pruefe(plan(uhr('17:01')), { fest: [{ ...wen, abschnitt: 's9', von: uhr('17:00') }] })).toEqual([]);
  });

  it('lässt in der Nacht und während des Essens nur, was jemand selbst dorthin legt', () => {
    for (const [von, regel] of [[uhr('7:00'), 'warten'], [uhr('19:05'), 'tisch']]) {
      expect(pruefe(plan(von), { regeln: { nachtBis: 0 } })).toContain(regel);
    }
    expect(pruefe(plan(uhr('19:05')), { fest: [{ ...wen, von: uhr('19:05') }] })).toEqual([]);
    const nachts = { regeln: { nachtBis: uhr('12:00') } };
    expect(pruefe(plan(uhr('11:00')), nachts)).toEqual(['nacht']);
    expect(pruefe(plan(uhr('11:00')), { ...nachts, fest: [{ ...wen, von: uhr('11:00') }] })).toEqual([]);
  });

  it('kennt jedes Ereignis genau einmal, zur richtigen Zeit und so lang wie bestellt', () => {
    const mit = (...zeilen) => pruefe(plan(uhr('17:00'), zeilen), { ereignisse: [tisch] });
    expect(mit(zeile(uhr('18:00')))).toEqual([]);
    expect(mit()).toEqual(['ereignis']);
    expect(mit(zeile(uhr('18:00')), zeile(uhr('18:00')))).toEqual(['ereignis']);
    expect(mit(zeile(uhr('18:01')))).toEqual(['ereignis']);
    expect(mit(zeile(uhr('18:00'), { bis: uhr('18:21') }))).toEqual(['ereignis']);
    expect(mit(zeile(uhr('18:00'), { personen: 2 }))).toEqual(['ereignis']);
    expect(mit(zeile(uhr('18:00')), zeile(uhr('17:30'), { ereignis: 'anderes' }))).toEqual(['unbekannt']);
    const bis = (minute) => pruefe(plan(uhr('17:00'), [zeile(uhr('18:00'))]), { ereignisse: [{ id: 'tisch', minuten: 20, bis: minute }] });
    expect(bis(uhr('18:20'))).toEqual([]);
    expect(bis(uhr('18:19'))).toEqual(['ereignis']);
  });

  it('zählt seine Hände mit, für zwei doppelt', () => {
    const bei = (ereignis, personen, von = uhr('18:05')) => pruefe(plan(von, [zeile(uhr('18:00'), { personen: ereignis.personen ?? 1 })]), { ereignisse: [ereignis], regeln: { personen } });
    expect(bei(tisch, 1)).toContain('haende');
    expect(bei(tisch, 2)).toEqual([]);
    expect(bei({ ...tisch, personen: 2 }, 2)).toContain('haende');
    expect(bei({ ...tisch, personen: 2 }, 2, uhr('18:20'))).toEqual([]);
    expect(bei({ ...tisch, personen: 0 }, 1)).toEqual([]);
  });

  it('lässt es nur unterbrechen, wenn es das erlaubt, und zählt die Minute dazu', () => {
    const unterbrochen = (mehr, bis = 21) => pruefe(
      plan(uhr('17:00'), [zeile(uhr('18:45'), { bis: uhr('18:45') + bis })], { unterbricht: { ereignis: 'tisch' } }),
      { ereignisse: [{ ...tisch, von: uhr('18:45'), ...mehr }] },
    );
    expect(unterbrochen({ unterbrechbar: true })).toEqual([]);
    expect(unterbrochen({ unterbrechbar: true }, 20)).toEqual(['ereignis']);
    expect(unterbrochen({ unterbrechbar: false })).toEqual(['ereignis']);
  });

  it('verschont den Tisch, solange niemand dem Ereignis selbst eine Uhrzeit gibt', () => {
    const waehrend = (von) => pruefe(plan(uhr('17:00'), [zeile(uhr('19:05'), { bis: uhr('19:15') })]), { ereignisse: [{ id: 'tisch', minuten: 10, von }] });
    expect(waehrend(uhr('19:05'))).toEqual([]);
    expect(waehrend(null)).toEqual(['tisch']);
  });
});

describe('Gegenproben von Hand', () => {
  const zeile = (gerichtId, id, von, bis, mehr = {}) => ({ art: 'abschnitt', gang: 'g', gericht: gerichtId, abschnitt: id, von: uhr(von), bis: uhr(bis), ...mehr });
  const vorheizen = (gerichtId, von, bis, grad, heizart = 'ober_unterhitze') => zeile(gerichtId, 'a', von, bis, { art: 'vorheizen', geraet: 'ofen', grad, heizart });
  const mitGriffen = (x) => [
    x,
    { ...x, art: 'griff', wann: 'start', griff: 'einschieben', bis: x.von + 1 },
    { ...x, art: 'griff', wann: 'ende', griff: 'herausnehmen', von: x.bis - 1 },
  ];
  const zwei = (a, b) => [{ id: 'g', art: 'hauptgang', beginn: uhr('20:00'), gerichte: [gericht('a', [a]), gericht('b', [b])] }];
  const pruefe = (gaenge, zeilen, regeln) => regelnIn(pruefePlan({ gaenge, zeilen, regeln }));

  it('achtet auf die Pause beim Temperaturwechsel', () => {
    const gaenge = zwei(ab('a', 'Backen', 30, 'ofen180', [], 60), ab('a', 'Backen', 30, 'ofen220', [], 60));
    const plan = (ende) => [
      vorheizen('a', '18:15', '18:30', 180), ...mitGriffen(zeile('a', 'a', '18:30', '19:00')),
      vorheizen('b', '19:10', '19:25', 220), ...mitGriffen(zeile('b', 'a', '19:25', '19:55')),
    ].map((x) => (x.gericht === 'a' ? { ...x, von: x.von + ende, bis: x.bis + ende } : x));
    expect(pruefe(gaenge, plan(0))).toEqual([]);
    expect(pruefe(gaenge, plan(1))).toEqual(['ofen']);
  });

  it('zählt Plätze und Vorheizen bei Grill und Pizzaofen, getrennt vom Ofen', () => {
    const garen = (geraet) => ab('a', 'Garen', 30, geraet, [], 5);
    const heiz = (gerichtId, geraet, von) => zeile(gerichtId, 'a', von, '19:28', { art: 'vorheizen', geraet, grad: null, heizart: null });
    const beide = [...mitGriffen(zeile('a', 'a', '19:28', '19:58')), ...mitGriffen(zeile('b', 'a', '19:30', '20:00'))];
    const regeln = { personen: 2 };
    const grill = zwei(garen('grill'), garen('grill'));
    expect(pruefe(grill, [heiz('a', 'grill', '19:13'), ...beide], regeln)).toEqual([]);
    expect(pruefe(grill, [heiz('a', 'grill', '19:13'), ...beide], { ...regeln, grillPlaetze: 1 })).toEqual(['grill']);
    expect(pruefe(grill, [heiz('a', 'grill', '19:14'), ...beide], regeln)).toEqual(['vorheizen']);
    expect(pruefe(grill, beide, regeln)).toEqual(['vorheizen']);
    // Ein heißer Ofen macht den Grill nicht heiß
    expect(pruefe(grill, [heiz('a', 'ofen', '19:13'), ...beide], regeln)).toEqual(['vorheizen']);
    const pizza = zwei(garen('pizzaofen'), garen('pizzaofen'));
    expect(pruefe(pizza, [heiz('a', 'pizzaofen', '19:08'), ...beide], regeln)).toEqual(['pizzaofen']);
    expect(pruefe(pizza, [heiz('a', 'pizzaofen', '19:08'), ...beide], { ...regeln, pizzaofenPlaetze: 2 })).toEqual([]);
    expect(pruefe(zwei(garen('grill'), garen('pizzaofen')), [heiz('a', 'grill', '19:13'), ...beide], regeln)).toEqual(['vorheizen']);
  });

  it('erkennt Grill neben einem anderen Gericht', () => {
    const gaenge = zwei(ab('a', 'Überbacken', 30, 'grill220', [], 0), ab('a', 'Überbacken', 32, 'grill220', [], 0));
    const zeilen = [
      vorheizen('a', '19:15', '19:30', 220, 'grill'), ...mitGriffen(zeile('a', 'a', '19:30', '20:00')),
      vorheizen('b', '19:13', '19:28', 220, 'grill'), ...mitGriffen(zeile('b', 'a', '19:28', '20:00')),
    ];
    expect(pruefe(gaenge, zeilen, { personen: 2 })).toEqual(['ofen', 'vorheizen']);
  });

  it('zählt am Tisch die Minuten je Abwesenheit, auch mit kurzen Pausen dazwischen', () => {
    const gaenge = [
      { id: 'v', art: 'vorspeise', beginn: uhr('19:30'), tischMinuten: 25, gerichte: [] },
      ...zwei(ab('a', 'Anrichten', 3, 'hand', [], 30), ab('a', 'Anrichten', 3, 'hand', [], 30)),
    ];
    const mitPause = (von, bis) => [zeile('a', 'a', '19:35', '19:38'), zeile('b', 'a', von, bis)];
    expect(pruefe(gaenge, mitPause('19:43', '19:46'))).toEqual([]);
    expect(pruefe(gaenge, mitPause('19:42', '19:45'))).toEqual(['tisch']);
  });

  it('lässt nachts weder Handgriffe noch Einschalten zu', () => {
    const gaenge = [{ id: 'g', art: 'hauptgang', beginn: uhr('9:30'), gerichte: [gericht('a', [ab('a', 'Backen', 60, 'ofen180', [], 30)])] }];
    const plan = (an, von, bis) => [vorheizen('a', an, von, 180), ...mitGriffen(zeile('a', 'a', von, bis))];
    expect(pruefe(gaenge, plan('8:00', '8:15', '9:15'))).toEqual([]);
    expect(pruefe(gaenge, plan('7:55', '8:10', '9:10'))).toEqual(['nacht']);
  });

  it('lässt rohes Ei auch mit Hinweis nicht länger warten', () => {
    const gaenge = (empfindlich) => [{ id: 'g', art: 'hauptgang', beginn: uhr('20:00'), gerichte: [gericht('a', [ab('a', 'Rühren', 10, 'hand', [], 0, { empfindlich })])] }];
    const zeilen = [zeile('a', 'a', '19:47', '19:57')];
    const hinweise = [{ art: 'warten', gang: 'g', gericht: 'a', abschnitt: 'a' }];
    expect(pruefePlan({ gaenge: gaenge([]), zeilen, hinweise })).toEqual([]);
    expect(regelnIn(pruefePlan({ gaenge: gaenge(['ei']), zeilen, hinweise }))).toEqual(['warten']);
    expect(regelnIn(pruefePlan({ gaenge: gaenge([]), zeilen, hinweise: [] }))).toEqual(['warten']);
  });
});
