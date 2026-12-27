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
    expect(regelnIn(vorgekocht(['ei']))).toEqual(['vorgekocht', 'warten']);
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

  it('lässt ein Ereignis ohne Uhrzeit nur dann am Vortag, wenn es dort fertig sein soll', () => {
    const amVortag = (mehr) => pruefe(plan(uhr('17:00'), [zeile(uhr('18:00') - 1440)]), { ereignisse: [{ id: 'tisch', minuten: 20, ...mehr }] });
    expect(amVortag({ bis: uhr('19:00') })).toEqual(['ereignis']);
    expect(amVortag({})).toEqual(['ereignis']);
    expect(amVortag({ bis: uhr('19:00') - 1440 })).toEqual([]);
    expect(amVortag({ von: uhr('18:00') - 1440 })).toEqual([]);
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

describe('Gegenproben mit eigenen Dauern', () => {
  const gaenge = [{ id: 'g', art: 'hauptgang', beginn: uhr('20:00'), gerichte: [gericht('a', [ab('a1', 'Braten', 30, 'herd', [], 10), ab('a2', 'Anrichten', 5, 'hand', ['a1'], 5)], 8)] }];
  const dauern = [{ gang: 'g', gericht: 'a', abschnitt: 'a1', minuten: 45 }];
  const plan = planeAblauf({ gaenge, dauern });
  const mit = (aendern, mehr) => {
    const zeilen = plan.zeilen.map((zeile) => ({ ...zeile }));
    aendern(zeilen.find(({ art, abschnitt }) => art === 'abschnitt' && abschnitt === 'a1'));
    return regelnIn(pruefePlan({ gaenge, dauern, zeilen, hinweise: plan.hinweise, ...mehr }));
  };

  it('verlangt die Minuten, die jemand bestimmt hat, nicht die aus dem Profil', () => {
    expect(mit(() => {})).toEqual([]);
    expect(mit(() => {}, { dauern: [] })).toContain('dauer');
    expect(mit((zeile) => { zeile.von += 15; })).toContain('dauer');
  });

  it('lässt nur warten, was vor der Ausnahme begonnen hat, nur mit Hinweis und nie über zwei Stunden', () => {
    const frueher = (minuten) => {
      const zeilen = plan.zeilen.map((zeile) => (zeile.abschnitt === 'a1' ? { ...zeile, von: zeile.von - minuten, bis: zeile.bis - minuten } : zeile));
      const [a1, a2] = ['a1', 'a2'].map((id) => zeilen.find(({ art, abschnitt }) => art === 'abschnitt' && abschnitt === id));
      const hinweise = [{ art: 'warten', gang: 'g', gericht: 'a', abschnitt: 'a1', minuten: a2.von - a1.bis, profil: 10 }];
      const pruefe = (mehr) => regelnIn(pruefePlan({ gaenge, dauern, zeilen, hinweise, ...mehr }));
      return { ohne: pruefe(), ausnahme: pruefe({ lockerVor: a1.von + 1 }), zuFrueh: pruefe({ lockerVor: a1.von }), ohneHinweis: pruefe({ lockerVor: a1.von + 1, hinweise: [] }) };
    };
    expect(frueher(50)).toEqual({ ohne: ['warten'], ausnahme: [], zuFrueh: ['warten'], ohneHinweis: [expect.stringMatching(/hinweis|warten/)] });
    expect(frueher(150).ausnahme).toEqual(['warten']);
  });
});

describe('Gegenproben mit dem, was am Vortag getan ist', () => {
  // Suppe am Vortag gekocht und püriert, am Tag selbst nur noch angerichtet; dazu ein Salat
  const suppe = (stufe = 'vortag') => gericht('suppe', [
    ab('s1', 'Schneiden', 20, 'hand', [], 0, { stufe: 'kuehl' }),
    ab('s2', 'Kochen', 30, 'herd', ['s1'], 0, { stufe }),
    ab('s3', 'Anrichten', 5, 'hand', ['s2'], 0, { stufe: 'sofort' }),
  ]);
  const gaenge = (mehr = {}, stufe) => [{ id: 'g', art: 'hauptgang', beginn: uhr('19:00'), gerichte: [{ ...suppe(stufe), vorher: true, ...mehr }] }];
  const zeile = (abschnitt, von, bis, mehr = {}) => ({ art: 'abschnitt', gang: 'g', gericht: 'suppe', abschnitt, von: uhr(von) - 1440, bis: uhr(bis) - 1440, ...mehr });
  const s1 = zeile('s1', '20:00', '20:20', { puffer: 0 });
  const s2 = zeile('s2', '20:30', '21:00');
  const griffe = [{ ...s2, art: 'griff', bis: s2.von + 1, wann: 'start', griff: 'umruehren' }, { ...s2, art: 'griff', von: s2.bis - 1, wann: 'ende', griff: 'vom_herd' }];
  const s3 = { art: 'abschnitt', gang: 'g', gericht: 'suppe', abschnitt: 's3', von: uhr('18:55'), bis: uhr('19:00'), puffer: 0 };
  const kennung = (abschnitt) => ({ gang: 'g', gericht: 'suppe', abschnitt });
  const getan = [{ ...kennung('s1'), laeuft: false, zeilen: [s1] }, { ...kennung('s2'), laeuft: false, zeilen: [s2, ...griffe] }];
  const kalt = [{ art: 'kalt_stellen', ...kennung('s2'), minuten: 1315 }];
  const pruefe = ({ zeilen = [s1, s2, ...griffe, s3], ...mehr } = {}) => regelnIn(pruefePlan({ gaenge: gaenge(), getan, zeilen, hinweise: kalt, fruehestens: uhr('10:00'), ...mehr }));

  it('lässt es stehen, wo es war, auch vor „jetzt“', () => {
    expect(pruefe()).toEqual([]);
    expect(pruefe({ getan: [] })).toEqual(['vorlauf']);
  });

  it('merkt, wenn eine Zeile davon fehlt, doppelt ist oder sich geändert hat', () => {
    expect(pruefe({ zeilen: [s1, s2, griffe[0], s3] })).toEqual(['getan']);
    expect(pruefe({ zeilen: [s1, s1, s2, ...griffe, s3] })).toEqual(['getan']);
    expect(pruefe({ zeilen: [{ ...s1, bis: s1.bis + 1 }, s2, ...griffe, s3] })).toContain('getan');
    expect(pruefe({ zeilen: [s2, ...griffe, s3] })).toEqual(['getan']);
  });

  it('hält es nicht für falsch, wenn es länger gedauert hat, als das Rezept heute sagt', () => {
    const laenger = { ...s1, von: s1.von - 15 };
    expect(pruefe({ getan: [{ ...getan[0], zeilen: [laenger] }, getan[1]], zeilen: [laenger, s2, ...griffe, s3] })).toEqual([]);
  });

  it('verlangt für einen Schritt, der getan ist, kein Aufwärmen mehr, für einen, der noch kommt, schon', () => {
    const heiss = gaenge();
    heiss[0].gerichte[0].abschnitte[1].heissWeiter = true;
    const amVorabend = zeile('s3', '21:50', '21:55', { puffer: 0 });
    expect(pruefe({ gaenge: heiss })).toEqual(['aufwaermen']);
    expect(pruefe({ gaenge: heiss, getan: [...getan, { ...kennung('s3'), laeuft: false, zeilen: [amVorabend] }], zeilen: [s1, s2, ...griffe, amVorabend] })).not.toContain('aufwaermen');
  });

  it('achtet weiter darauf, wie lange es hält, dass es kalt steht und in der richtigen Reihenfolge', () => {
    expect(pruefe({ gaenge: gaenge({}, 'kuehl') })).toContain('warten');
    expect(pruefe({ hinweise: [] })).toContain('kalt_stellen');
    const frueher = { ...s2, von: s1.von + 5, bis: s1.von + 35 };
    expect(pruefe({ getan: [getan[0], { ...getan[1], zeilen: [frueher] }], zeilen: [s1, frueher, s3] })).toContain('reihenfolge');
  });

  it('zählt Hände und Herd nur noch, solange es läuft', () => {
    const ereignis = { id: 'x', minuten: 10, von: s1.von + 5 };
    const dazu = [s1, s2, ...griffe, s3, { art: 'ereignis', ereignis: 'x', von: s1.von + 5, bis: s1.von + 15, personen: 1 }];
    expect(pruefe({ ereignisse: [ereignis], zeilen: dazu })).toEqual([]);
    expect(pruefe({ ereignisse: [ereignis], zeilen: dazu, getan: [{ ...getan[0], laeuft: true }, getan[1]] })).toContain('haende');
  });

  it('zählt das Warten erst nach der Reserve; beginnen darf der nächste Schritt schon vorher', () => {
    const alles = (von, puffer) => {
      const kurz = gaenge();
      kurz[0].gerichte[0].abschnitte[0].stufe = 'sofort';
      const zuerst = { ...s1, puffer };
      const danach = [s2, ...griffe].map((x) => ({ ...x, von: x.von + von, bis: x.bis + von }));
      return { gaenge: kurz, getan: [{ ...getan[0], zeilen: [zuerst] }, { ...getan[1], zeilen: danach }], zeilen: [zuerst, ...danach, s3] };
    };
    expect(pruefe(alles(0, 5))).toEqual([]);
    expect(pruefe(alles(0, 0))).toEqual(['warten']);
    expect(pruefe(alles(-8, 6))).toEqual([]);
  });

  it('warm bleibt etwas Getanes erst nach der Reserve höchstens 20 Minuten', () => {
    const heiss = [{ id: 'g', art: 'hauptgang', beginn: uhr('19:00'), gerichte: [{ ...gericht('suppe', [
      ab('s1', 'Rühren', 20, 'hand+herd', [], 0, { stufe: 'vortag', heissWeiter: true }), ab('s2', 'Pürieren', 10, 'hand', ['s1'], 0, { stufe: 'vortag' }),
    ]), vorher: true }] }];
    const mitReserve = { ...s1, puffer: 6 };
    const um = (minuten) => {
      const danach = zeile('s2', '20:00', '20:10', { puffer: 0 });
      const von = mitReserve.bis + minuten;
      return pruefe({ gaenge: heiss, getan: [{ ...getan[0], zeilen: [mitReserve] }], zeilen: [mitReserve, { ...danach, von, bis: von + 10 }], fruehestens: s1.bis + 1 });
    };
    expect([um(26), um(27)]).toEqual([[], ['aufwaermen', 'kalt_stellen']]);
  });

  it('verlangt von etwas, das noch läuft, den Griff am Ende, von etwas Getanem keinen mehr', () => {
    const [start, ende] = griffe;
    const laeuft = (ja) => ({ getan: [getan[0], { ...getan[1], laeuft: ja, zeilen: [s2, start] }], fruehestens: s2.von + 10 });
    expect(pruefe(laeuft(true))).toEqual([]);
    expect(pruefe({ ...laeuft(true), zeilen: [s1, s2, start, s3] })).toEqual(['griff']);
    expect(pruefe({ ...laeuft(false), zeilen: [s1, s2, start, s3] })).toEqual([]);
    expect(pruefe(laeuft(false))).toEqual(['griff']);
    expect(pruefe({ zeilen: [s1, s2, ...griffe, s3, { ...ende, von: ende.von - 5, bis: ende.bis - 5 }] })).toEqual(['griff']);
  });

  it('lässt eine laufende Arbeit kurz unterbrechen, aber nur mittendrin', () => {
    const mitTee = gaenge();
    mitTee[0].gerichte.push(gericht('tee', [ab('t', 'Ziehen', 30, 'ruht', [], 0, { stufe: 'haltbar', griffStart: 'ziehen' })]));
    mitTee[0].gerichte[1].vorher = true;
    const um = (von) => {
      const tee = { art: 'abschnitt', gang: 'g', gericht: 'tee', abschnitt: 't', von: s1.von + von, bis: s1.von + von + 30 };
      const griff = { ...tee, art: 'griff', bis: tee.von + 1, wann: 'start', griff: 'ziehen', unterbricht: kennung('s1') };
      return pruefe({ gaenge: mitTee, getan: [{ ...getan[0], laeuft: true }, getan[1]], zeilen: [s1, s2, ...griffe, s3, tee, griff], fruehestens: s1.von + 5 });
    };
    expect(um(8)).toEqual([]);
    expect(um(19)).toEqual(['griff']);
  });

  it('„am Vortag“ verlangt es weiter, außer jemand hat es selbst auf den Tag gelegt', () => {
    const heute = (abschnitt, von, minuten, mehr) => ({ art: 'abschnitt', ...kennung(abschnitt), von: uhr(von), bis: uhr(von) + minuten, ...mehr });
    const zeilen = [
      heute('s1', '17:00', 20, { puffer: 0 }), heute('s2', '18:00', 30), s3,
      { art: 'griff', ...kennung('s2'), von: uhr('18:00'), bis: uhr('18:01'), wann: 'start', griff: 'umruehren' },
      { art: 'griff', ...kennung('s2'), von: uhr('18:29'), bis: uhr('18:30'), wann: 'ende', griff: 'vom_herd' },
    ];
    const alles = { gaenge: gaenge({ vortag: true }), getan: [], zeilen, hinweise: [{ art: 'kalt_stellen', ...kennung('s1'), minuten: 40 }, { art: 'kalt_stellen', ...kennung('s2'), minuten: 25 }] };
    expect(pruefe(alles)).toEqual(['vortag']);
    expect(pruefe({ ...alles, fest: [{ ...kennung('s1'), von: uhr('17:00') }] })).toEqual([]);
    expect(pruefe({ ...alles, fest: [{ ...kennung('s3'), von: s3.von }] })).toEqual(['vortag']);
  });
});

describe('Gegenproben mit einem Ofen, der am Vorabend schon heiß ist', () => {
  const kuchen = (id, von, minuten = 40) => {
    const x = { art: 'abschnitt', gang: 'g', gericht: id, abschnitt: id, von: uhr(von) - 1440, bis: uhr(von) - 1440 + minuten };
    return [x, { ...x, art: 'griff', bis: x.von + 1, wann: 'start', griff: 'einschieben' }, { ...x, art: 'griff', von: x.bis - 1, wann: 'ende', griff: 'herausnehmen' }];
  };
  const gaenge = (grad = 180) => [{ id: 'g', art: 'dessert', beginn: uhr('19:00'), gerichte: [['a', 180], ['b', grad]].map(([id, hitze]) => (
    { ...gericht(id, [ab(id, 'Backen', 40, `ofen${hitze}`, [], 0, { stufe: 'haltbar' })]), vorher: true })) }];
  const an = { art: 'vorheizen', gang: 'g', gericht: 'a', abschnitt: 'a', von: uhr('20:00') - 1440, bis: uhr('20:15') - 1440, geraet: 'ofen', grad: 180, heizart: 'ober_unterhitze' };
  const um = (zeit) => uhr(zeit) - 1440;
  const pruefe = (mehr) => regelnIn(pruefePlan({ gaenge: gaenge(), zeilen: [an, ...kuchen('a', '20:15'), ...kuchen('b', '21:00')], fruehestens: um('20:05'), ...mehr }));

  it('darf er vor „jetzt“ angegangen sein, wenn er im bisherigen Plan schon heizt, mit derselben Temperatur', () => {
    expect(pruefe()).toEqual(['vorlauf']);
    expect(pruefe({ heizt: [an] })).toEqual([]);
    expect(pruefe({ heizt: [{ ...an, grad: 220 }] })).toEqual(['vorlauf']);
    expect(pruefe({ heizt: [{ ...an, von: an.von + 1 }] })).toEqual(['vorlauf']);
    expect(pruefe({ heizt: [{ ...an, geraet: 'grill', grad: null, heizart: null }] })).toEqual(['vorlauf']);
  });

  it('heizt auch, was schon getan ist, eine Viertelstunde lang nach', () => {
    const getan = (zeit) => [{ gang: 'g', gericht: 'a', abschnitt: 'a', laeuft: false, zeilen: [an, ...kuchen('a', zeit)] }];
    const danach = (zeit, mehr) => pruefe({ getan: getan(zeit), zeilen: [an, ...kuchen('a', zeit), ...kuchen('b', '21:00')], fruehestens: um('20:58'), ...mehr });
    expect(danach('20:15')).toEqual([]);
    expect(danach('20:04')).toEqual(['vorheizen']);
    expect(danach('20:15', { gaenge: gaenge(220) })).toEqual(['vorheizen']);
  });

  it('gilt das genauso für den Grill', () => {
    const grill = [{ ...gaenge()[0], gerichte: ['a', 'b'].map((id) => ({ ...gericht(id, [ab(id, 'Grillen', 40, 'grill', [], 0, { stufe: 'haltbar' })]), vorher: true })) }];
    const heizen = { ...an, geraet: 'grill', grad: null, heizart: null };
    const danach = (zeit) => pruefe({
      gaenge: grill, getan: [{ gang: 'g', gericht: 'a', abschnitt: 'a', laeuft: false, zeilen: [heizen, ...kuchen('a', zeit)] }],
      zeilen: [heizen, ...kuchen('a', zeit), ...kuchen('b', '21:00')], fruehestens: um('20:58'),
    });
    expect([danach('20:15'), danach('20:04')]).toEqual([[], ['vorheizen']]);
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
