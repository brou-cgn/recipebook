/** Wartestufen (Abendplaner Paket 6): was `stufe` und `heissWeiter` im Profil am Plan ändern, und dass der Prüfer es merkt. */
import { fuerPlanung } from '../ablaufprofil/bereinigen';
import { findeAuswege } from './auswege';
import { planeAblauf } from './planer';
import { pruefePlan } from './pruefer';
import { ab, gericht, uhr } from './__fixtures__/profil';

const VON_19_BIS_19_50 = [ab('b1', 'Braten vorbereiten', 50, 'hand', [], 5), ab('b2', 'Braten garen', 10, 'ofen200', ['b1'], 5)];
/** Hauptgang um 20 Uhr; der Braten belegt die Hände von etwa 19:00 bis 19:50 */
const abend = (gerichte, { regeln, ...mehr } = {}) => ({
  gaenge: [{ id: 'g', art: 'hauptgang', beginn: uhr('20:00'), gerichte: Object.entries(gerichte).map(([id, profil]) => (Array.isArray(profil) ? gericht(id, profil) : { ...gericht(id, profil.abschnitte), ...profil })) }],
  regeln: { pufferAnteil: 0, ...regeln },
  ...mehr,
});
const suppe = (mehr) => [ab('a1', 'Suppe kochen', 20, 'hand+herd', [], 5, mehr), ab('a2', 'Anrichten', 5, 'hand', ['a1'], 5)];
const plane = (eingabe) => {
  const plan = planeAblauf(eingabe);
  if (plan.ok) expect(pruefePlan({ ...eingabe, zeilen: plan.zeilen, hinweise: plan.hinweise })).toEqual([]);
  return plan;
};
const zeile = (plan, wen, art = 'abschnitt') => plan.zeilen.find((z) => z.art === art && `${z.gericht}.${z.abschnitt}` === wen);
const kalt = (plan) => plan.hinweise.filter(({ art }) => art === 'kalt_stellen').map(({ gericht: id, abschnitt }) => `${id}.${abschnitt}`);
/** Was der Prüfer zu einem Plan sagt, an dem etwas verstellt wurde */
const nachgeprueft = (eingabe, plan, aendern) => {
  const kopie = JSON.parse(JSON.stringify(plan));
  aendern(kopie);
  return [...new Set(pruefePlan({ ...eingabe, ...kopie }).map(({ regel }) => regel))].sort();
};
const schiebe = (z, minuten) => Object.assign(z, { von: z.von + minuten, bis: z.bis + minuten });

describe('Stufe statt Minuten', () => {
  it('zieht gekühlte Vorarbeit vor und sagt „kalt stellen“; ohne Hinweis ist der Plan ungültig', () => {
    const eingabe = abend({ a: suppe({ stufe: 'kuehl' }), b: VON_19_BIS_19_50 });
    const plan = plane(eingabe);
    expect(zeile(plan, 'a.a1').bis).toBeLessThanOrEqual(uhr('19:00'));
    expect(kalt(plan)).toEqual(['a.a1']);
    expect(nachgeprueft(eingabe, plan, (p) => { p.hinweise = []; })).toEqual(['kalt_stellen']);
  });

  it.each([['sofort', 5], ['kurz', 20]])('„%s“ wartet höchstens %i Minuten, mit Hinweis fünf mehr', (stufe, minuten) => {
    const eingabe = abend({ a: suppe({ stufe }) });
    const plan = plane(eingabe);
    const frueher = (um, hinweise = []) => nachgeprueft(eingabe, plan, (p) => {
      schiebe(zeile(p, 'a.a1'), -um);
      p.hinweise = hinweise;
    });
    const hinweis = [{ art: 'warten', gang: 'g', gericht: 'a', abschnitt: 'a1' }];
    expect(frueher(minuten)).toEqual([]);
    expect(frueher(minuten + 5)).toEqual(['warten']);
    expect(frueher(minuten + 5, hinweis)).toEqual([]);
    expect(frueher(minuten + 6, hinweis)).toEqual(['warten']);
  });

  it('hält ungekühlt weiter die Lebensmittelsicherheit ein: rohes Ei steht auch mit „sofort“ nicht', () => {
    const mousse = [ab('m1', 'Eier aufschlagen', 10, 'hand', [], 0, { stufe: 'sofort', empfindlich: ['ei'] }), ab('m2', 'Anrichten', 5, 'hand', ['m1'], 5)];
    const eingabe = abend({ m: mousse });
    const plan = plane(eingabe);
    expect(zeile(plan, 'm.m1').bis).toBe(zeile(plan, 'm.m2').von);
    expect(nachgeprueft(eingabe, plan, (p) => schiebe(zeile(p, 'm.m1'), -1))).toEqual(['warten']);
  });

  it('rechnet mit einer unbekannten Stufe wie ohne', () => {
    const [mit, ohne] = [{ stufe: 'ewig', heissWeiter: true }, {}].map((mehr) => planeAblauf(abend({ a: suppe(mehr), b: VON_19_BIS_19_50 })));
    expect(mit).toEqual(ohne);
  });

  it('nimmt andere Minuten je Stufe, wenn der Aufruf sie nennt, und lässt die übrigen stehen', () => {
    const mit = (kuehl) => planeAblauf(abend({ a: suppe({ stufe: 'kuehl' }), b: [ab('b1', 'Braten vorbereiten', 90, 'hand', [], 5)] }, { regeln: { stufenMinuten: { kuehl } } }));
    expect(mit(90).ok).toBe(true);
    expect(mit(60)).toMatchObject({ ok: false, bewiesen: true });
  });

  it('legt nichts früher in den Kühlschrank, nur weil es dürfte', () => {
    const plan = plane(abend({ a: [ab('a1', 'Kartoffeln kochen', 25, 'herd', [], 5, { stufe: 'kuehl' }), ab('a2', 'Salat mischen', 10, 'hand', ['a1'], 5)] }));
    expect(zeile(plan, 'a.a2').von - zeile(plan, 'a.a1').bis).toBeLessThanOrEqual(20);
    expect(kalt(plan)).toEqual([]);
  });
});

describe('Am selben Tag', () => {
  const creme = (stufe) => [
    ab('c1', 'Creme kochen', 20, 'hand+herd', [], 5, { stufe }),
    ab('c2', 'Creme kühlen', 120, 'kalt', ['c1'], 5, { stufe }),
    ab('c3', 'Creme abflämmen', 10, 'hand', ['c2'], 5, { stufe }),
  ];

  it.each(['kuehl', 'vortag', 'haltbar'])('wartet „%s“ über alle Abschnitte zusammen höchstens 12 Stunden, die Kühlzeit zählt nicht', (stufe) => {
    const eingabe = abend({ c: creme(stufe) });
    const plan = plane(eingabe);
    // Alles vorziehen: Bis 12 Stunden stört nur die Nachtruhe, eine Minute mehr ist zu viel.
    const frueher = (minuten) => nachgeprueft(eingabe, plan, (p) => {
      p.zeilen.forEach((z) => schiebe(z, -minuten));
      p.hinweise = ['c1', 'c2', 'c3'].map((abschnitt) => ({ art: 'kalt_stellen', gang: 'g', gericht: 'c', abschnitt }));
    });
    const wartet = uhr('20:00') - zeile(plan, 'c.c3').bis;
    expect(frueher(12 * 60 - wartet)).toEqual(['nacht']);
    expect(frueher(12 * 60 - wartet + 1)).toEqual(expect.arrayContaining(['selber_tag']));
  });

  it('plant nichts, was länger warten müsste', () => {
    const mit = (selberTagMinuten) => planeAblauf(abend({ a: suppe({ stufe: 'vortag' }), b: [ab('b1', 'Braten vorbereiten', 90, 'hand', [], 5)] }, { regeln: { selberTagMinuten } }));
    expect(mit(90).ok).toBe(true);
    expect(mit(60)).toMatchObject({ ok: false, bewiesen: true });
  });

  it('am Vortag gekocht darf „vortag“ 36 Stunden warten, mit Rohem 24, „kuehl“ gar nicht', () => {
    const amVortag = (mehr) => abend({ a: { abschnitte: suppe(mehr), vortag: true } });
    const plan = plane(amVortag({ stufe: 'vortag' }));
    expect(zeile(plan, 'a.a1').bis).toBeLessThanOrEqual(uhr('8:00'));
    expect(kalt(plan)).toEqual(['a.a1']);
    const frueher = (eingabe, stunden) => nachgeprueft(eingabe, plan, (p) => schiebe(zeile(p, 'a.a1'), uhr('19:55') - stunden * 60 - zeile(p, 'a.a1').bis));
    expect(frueher(amVortag({ stufe: 'vortag' }), 36)).toEqual(['nacht']);
    expect(frueher(amVortag({ stufe: 'vortag' }), 37)).toContain('warten');
    expect(frueher(amVortag({ stufe: 'vortag', geraet: 'keins', empfindlich: ['fisch'] }), 25)).toContain('warten');
    expect(zeile(plane(amVortag({ stufe: 'kuehl' })), 'a.a1').von).toBeGreaterThan(uhr('19:00'));
  });

  it('bietet „vorher zubereiten“ nur an, wo die Stufe es erlaubt', () => {
    const lang = (stufe) => abend({ a: [ab('a1', 'Fond ansetzen', 90, 'hand', [], 5, { stufe }), ab('a2', 'Abschmecken', 5, 'hand', ['a1'], 5)], b: [ab('b1', 'Braten vorbereiten', 90, 'hand', [], 5)] },
      { regeln: { stufenMinuten: { kuehl: 60 }, selberTagMinuten: 60 } });
    const vorher = (stufe) => findeAuswege(lang(stufe), planeAblauf(lang(stufe))).filter(({ schritte }) => schritte.some(({ art }) => art === 'vorher'));
    expect(planeAblauf(lang('vortag'))).toMatchObject({ ok: false, bewiesen: true });
    expect(vorher('vortag')).toHaveLength(1);
    expect(vorher('kuehl')).toEqual([]);
  });
});

describe('Tage vorher', () => {
  const am = (tag, zeit) => uhr(zeit) - tag * 1440;

  it('gilt je Schritt: Handarbeit ist dort fertig, bevor die Nacht beginnt, was allein läuft, hat dann begonnen', () => {
    const abschnitte = [
      ab('a1', 'Krokant kochen', 20, 'hand+herd', [], 0, { stufe: 'haltbar' }),
      ab('a2', 'Teig gehen lassen', 720, 'kalt', [], 0, { stufe: 'haltbar' }),
      ab('a3', 'Anrichten', 5, 'hand', ['a1', 'a2'], 0, { stufe: 'sofort' }),
    ];
    const eingabe = abend({ a: { abschnitte, vorher: true, vortag: { a1: 2, a2: 1 } } });
    const plan = plane(eingabe);
    const [krokant, teig] = [zeile(plan, 'a.a1'), zeile(plan, 'a.a2')];
    expect(krokant.bis).toBe(am(2, '22:00'));
    expect(teig).toMatchObject({ von: am(1, '21:59'), bis: uhr('9:59') });
    const spaeter = (id, minuten) => nachgeprueft(eingabe, plan, (p) => p.zeilen.filter(({ abschnitt }) => abschnitt === id).forEach((z) => schiebe(z, minuten)));
    expect(spaeter('a1', am(1, '12:00') - krokant.bis)).toEqual(['vortag']);
    // Um 22 Uhr stünde dafür nachts jemand auf, eine Minute danach ist es auch zu spät begonnen
    expect([1, 2].map((minuten) => spaeter('a2', minuten).includes('vortag'))).toEqual([false, true]);
  });

  it('was allein läuft, rückt nicht auf einen früheren Tag, außer dort geht es gleich nach dem Schritt davor weiter', () => {
    const eingelegt = (nach, vortag, mehr) => plane(abend({ a: {
      abschnitte: [
        ab('a1', 'Zwiebeln schneiden', 20, 'hand', [], 0, { stufe: 'haltbar' }),
        ab('a2', 'Ziehen lassen', 120, 'kalt', nach, 0, { stufe: 'haltbar' }),
        ab('a3', 'Anrichten', 5, 'hand', ['a1', 'a2'], 0, { stufe: 'sofort' }),
      ],
      vorher: true,
      vortag,
    } }, mehr));
    expect(zeile(eingelegt([]), 'a.a2').von).toBeGreaterThan(0);
    expect(zeile(eingelegt([], { a1: 2, a2: 1 }), 'a.a2').von).toBeGreaterThan(-1440);
    const plan = eingelegt(['a1'], {}, { fest: [{ gang: 'g', gericht: 'a', abschnitt: 'a1', von: am(2, '20:00') }] });
    expect(zeile(plan, 'a.a2').von).toBe(am(2, '20:20'));
  });

  it('Gekühltes wird auch über mehrere Schritte nicht älter als vom Morgen des Vortags, außer es gart noch einmal', () => {
    const suppe = (wo, stufe = 'vortag') => abend({ a: {
      abschnitte: [
        ab('a1', 'Gemüse kochen', 20, 'hand+herd', [], 0, { stufe }),
        ab('a2', 'Suppe mixen', 10, wo, ['a1'], 0, { stufe }),
        ab('a3', 'Anrichten', 5, 'hand', ['a2'], 0, { stufe: 'sofort' }),
      ],
      vorher: true,
      vortag: { a1: 2, a2: 1 },
    } });
    const plan = plane(suppe('hand+herd'));
    expect([zeile(plan, 'a.a1').bis <= am(2, '22:00'), zeile(plan, 'a.a2').bis <= am(1, '22:00')]).toEqual([true, true]);
    // Kalt gemixt hielte jeder Schritt für sich noch lange genug, beide zusammen nicht mehr
    expect(planeAblauf(suppe('hand'))).toMatchObject({ ok: false, bewiesen: true });
    expect(nachgeprueft(suppe('hand'), plan, () => {})).toEqual(['vorgekocht']);
    // Trocken Haltbares altert nicht
    expect(plane(suppe('hand', 'haltbar')).ok).toBe(true);
  });

  it('Rohes wartet auch über mehrere Schritte zusammen höchstens 24 Stunden, bis es gart; das Marinieren selbst zählt nicht', () => {
    const reh = (tage, stufe, empfindlich = ['fleisch']) => abend({ a: {
      abschnitte: [
        ab('a1', 'Reh parieren', 20, 'hand', [], 0, { stufe, empfindlich }),
        ab('a2', 'Marinieren', 720, 'kalt', ['a1'], 0, { stufe: 'vortag' }),
        ab('a3', 'Braten', 60, 'ofen180', ['a2'], 0, { stufe: 'sofort' }),
      ],
      vorher: true,
      vortag: { a1: tage },
    } });
    for (const stufe of ['kuehl', 'vortag']) {
      expect(plane(reh(1, stufe)).ok).toBe(true);
      // Zwei Tage vorher pariert, wartete es vor und nach dem Marinieren zusammen über 30 Stunden
      expect(planeAblauf(reh(2, stufe))).toMatchObject({ ok: false, bewiesen: true });
    }
    // Der Prüfer rechnet es selbst nach, auch wenn jeder Schritt für sich noch warten dürfte
    const gemuese = plane(reh(2, 'vortag', []));
    expect(nachgeprueft(reh(2, 'vortag'), gemuese, (p) => {
      p.hinweise.push({ art: 'kalt_stellen', gang: 'g', gericht: 'a', abschnitt: 'a1' });
      p.zeilen.filter(({ abschnitt }) => abschnitt === 'a2').forEach((z) => schiebe(z, uhr('7:00') - 1440 - z.von));
    })).toContain('vorgekocht');
  });
});

describe('Rohes', () => {
  const tatar = (gruppe) => gericht('tatar', [
    ab('t1', 'Fleisch schneiden', 15, 'hand', [], 5, { stufe: 'kuehl', empfindlich: [gruppe] }),
    ab('t2', 'Tatar mischen', 5, 'hand', ['t1'], 5, { stufe: 'kuehl', empfindlich: [gruppe] }),
  ]);
  const mitTatar = (gruppe = 'fleisch') => abend({ suppe: [ab('s1', 'Suppe kochen', 20, 'hand+herd', [], 5, { stufe: 'kurz' }), ab('s2', 'Mit Tatar anrichten', 5, 'hand', ['s1'], 5, { rezepte: ['tatar'] })] }, { verlinkt: [tatar(gruppe)] });

  it.each(['fleisch', 'hackfleisch', 'fisch'])('roh gegessen (%s) vergehen vom ersten Schnitt bis zum Servieren höchstens 6 Stunden, auch im verlinkten Rezept', (gruppe) => {
    const eingabe = mitTatar(gruppe);
    const plan = plane(eingabe);
    const frueher = (minuten) => nachgeprueft(eingabe, plan, (p) => {
      const t1 = zeile(p, 'tatar.t1');
      schiebe(t1, uhr('20:00') - minuten - t1.von);
      p.hinweise.push({ art: 'kalt_stellen', gang: null, gericht: 'tatar', abschnitt: 't1' }, { art: 'kalt_stellen', gang: null, gericht: 'tatar', abschnitt: 't2' });
    });
    expect(frueher(6 * 60)).toEqual([]);
    expect(frueher(6 * 60 + 1)).toEqual(['roh']);
  });

  it('steht sofort kalt, nicht erst nach 20 Minuten', () => {
    const eingabe = mitTatar();
    const plan = plane(eingabe);
    expect(nachgeprueft(eingabe, plan, (p) => {
      p.hinweise = p.hinweise.filter(({ art }) => art !== 'kalt_stellen');
      schiebe(zeile(p, 'tatar.t1'), -10);
    })).toContain('kalt_stellen');
  });

  it('sagt es, wenn das Profil mehr verlangt, als Rohes darf', () => {
    const gebeizt = [ab('l1', 'Lachs beizen', 10, 'hand', [], 5, { stufe: 'kuehl', empfindlich: ['fisch'] }), ab('l2', 'Ziehen lassen', 355, 'kalt', ['l1'], 5, { stufe: 'kuehl' })];
    expect(planeAblauf(abend({ l: gebeizt }))).toMatchObject({ ok: false, bewiesen: true, konflikte: [{ regeln: [], abschnitte: [{ gang: 'g', gericht: 'l', abschnitt: 'l1' }] }] });
  });

  it('gilt für Hack auch, wenn es noch gart, für Fleisch und Fisch dann nicht', () => {
    const gegart = (gruppe) => abend({ f: [ab('f1', 'Formen', 10, 'hand', [], 5, { stufe: 'kuehl', empfindlich: [gruppe] }), ab('f2', 'Braten', 10, 'herd', ['f1'], 5, { stufe: 'sofort' })] });
    const frueher = (eingabe) => nachgeprueft(eingabe, plane(eingabe), (p) => {
      schiebe(zeile(p, 'f.f1'), -7 * 60);
      p.hinweise = [{ art: 'kalt_stellen', gang: 'g', gericht: 'f', abschnitt: 'f1' }];
    });
    expect(frueher(gegart('hackfleisch'))).toEqual(['roh']);
    expect(frueher(gegart('fleisch'))).toEqual([]);
  });
});

describe('Bereit: angerichteter Salat ohne Dressing', () => {
  const salat = (mehr) => [ab('s1', 'Salat anrichten', 15, 'hand', [], 5, { stufe: 'bereit', ...mehr })];
  /** Bindet die Hände bis höchstens zehn Minuten vor dem Servieren: Der Salat muss vorher fertig sein. */
  const braten = (minuten = 60) => [ab('b1', 'Braten begießen', minuten, 'hand', [], 5)];
  /** Was der Prüfer sagt, wenn der Salat so viele Minuten vor dem Servieren fertig ist */
  const steht = (eingabe, minuten, { hinweise = ['abdecken'], puffer = 0 } = {}) => nachgeprueft(eingabe, plane(eingabe), (p) => {
    const z = zeile(p, 's.s1');
    Object.assign(schiebe(z, uhr('20:00') - minuten - z.bis), { puffer });
    p.hinweise = hinweise.map((art) => ({ art, gang: 'g', gericht: 's', abschnitt: 's1' }));
  });

  it('darf warten, während jemand anderes kocht, und der Plan sagt „abdecken“ statt „kalt stellen“', () => {
    const eingabe = abend({ s: salat(), b: braten() });
    const plan = plane(eingabe);
    const minuten = uhr('20:00') - zeile(plan, 's.s1').bis;
    expect(minuten).toBeGreaterThanOrEqual(60);
    expect(plan.hinweise).toEqual([{ art: 'abdecken', gang: 'g', gericht: 's', abschnitt: 's1', minuten }]);
    expect(nachgeprueft(eingabe, plan, (p) => { p.hinweise = []; })).toEqual(['abdecken']);
    // Mit Dressing (`kurz`) geht dieser Abend weiter nicht auf.
    expect(planeAblauf(abend({ s: salat({ stufe: 'kurz' }), b: braten() }))).toMatchObject({ ok: false, bewiesen: true });
  });

  it('steht höchstens 90 Minuten, die Reserve mitgezählt und auch mit Hinweis keine Minute länger', () => {
    const eingabe = abend({ s: salat() });
    expect(steht(eingabe, 90)).toEqual([]);
    expect(steht(eingabe, 91)).toEqual(['warten']);
    expect(steht(eingabe, 91, { hinweise: ['abdecken', 'warten'] })).toEqual(['warten']);
    expect(steht(eingabe, 90, { puffer: 5 })).toEqual([]);
    expect(steht(eingabe, 91, { puffer: 5 })).toEqual(['warten']);
    // Der Planer rechnet genauso.
    const danach = (minuten) => planeAblauf(abend({ s: salat(), b: braten(minuten) }));
    expect(danach(90).ok).toBe(true);
    expect(danach(91)).toMatchObject({ ok: false, bewiesen: true });
  });

  it('braucht bis 20 Minuten keinen Hinweis', () => {
    const eingabe = abend({ s: salat() });
    expect(steht(eingabe, 20, { hinweise: [] })).toEqual([]);
    expect(steht(eingabe, 21, { hinweise: [] })).toEqual(['abdecken']);
  });

  it('mit Rohem darin steht er nicht länger als vorher, auch wenn es aus einem verlinkten Rezept kommt', () => {
    const tatar = gericht('tatar', [ab('t1', 'Lachs würfeln', 10, 'hand', [], 5, { stufe: 'kuehl', empfindlich: ['fisch'] })]);
    for (const eingabe of [abend({ s: salat({ empfindlich: ['fisch'] }) }), abend({ s: salat({ rezepte: ['tatar'] }) }, { verlinkt: [tatar] })]) {
      const kaltStellen = eingabe.verlinkt ? [{ art: 'kalt_stellen', gang: null, gericht: 'tatar', abschnitt: 't1' }] : [];
      const mit = (minuten) => nachgeprueft(eingabe, plane(eingabe), (p) => {
        p.zeilen.forEach((z) => schiebe(z, uhr('20:00') - minuten - zeile(plane(eingabe), 's.s1').bis));
        p.hinweise = [{ art: 'abdecken', gang: 'g', gericht: 's', abschnitt: 's1' }, ...kaltStellen];
      });
      expect(mit(20)).toEqual([]);
      expect(mit(21)).toEqual(['warten']);
      const belegt = { ...eingabe, gaenge: [{ ...eingabe.gaenge[0], gerichte: [...eingabe.gaenge[0].gerichte, gericht('b', braten())] }] };
      expect(planeAblauf(belegt)).toMatchObject({ ok: false, bewiesen: true });
    }
    expect(steht(abend({ s: salat({ empfindlich: ['ei'] }) }), 1)).toEqual(['warten']);
  });

  it('ist keine Vorarbeit und kommt nicht mit auf den Vortag', () => {
    const vorbereitet = [ab('s0', 'Salat putzen', 10, 'hand', [], 5, { stufe: 'kuehl' }), { ...salat()[0], nach: ['s0'] }];
    const eingabe = {
      gaenge: [
        { id: 'v', art: 'vorspeise', beginn: uhr('19:00'), gerichte: [gericht('s', vorbereitet)] },
        { id: 'g', art: 'hauptgang', beginn: uhr('20:00'), gerichte: [gericht('b', [ab('b1', 'Braten', 10, 'hand+herd', [], 5, { stufe: 'sofort' })])] },
      ],
      regeln: { pufferAnteil: 0 },
    };
    const plan = plane(eingabe);
    expect(plan.hinweise).toContainEqual({ art: 'vorarbeit_fertig', bis: uhr('18:00') });
    expect(zeile(plan, 's.s1').bis).toBeGreaterThan(uhr('18:00'));
    const amVortag = plane(abend({ s: { abschnitte: salat(), vortag: true } }));
    expect(zeile(amVortag, 's.s1').von).toBeGreaterThan(uhr('18:00'));
  });
});

describe('Aufwärmen', () => {
  const heiss = { stufe: 'kuehl', heissWeiter: true };
  const eingabe = abend({ a: suppe(heiss), b: VON_19_BIS_19_50 });
  const plan = plane(eingabe);
  const warm = zeile(plan, 'a.a1', 'aufwaermen');

  it('plant zehn Minuten Herd mit zwei Griffen, kurz bevor es weitergeht', () => {
    expect(warm.bis - warm.von).toBe(10);
    expect(zeile(plan, 'a.a2').von - warm.bis).toBeLessThanOrEqual(20);
    expect(plan.zeilen.filter((z) => z.aufwaermen).map(({ art, griff, von }) => [art, griff, von])).toEqual([['griff', 'umruehren', warm.von], ['griff', 'vom_herd', warm.bis - 1]]);
    expect(kalt(plan)).toEqual(['a.a1']);
  });

  it.each([
    ['es fehlt', ['aufwaermen'], (p) => { p.zeilen = p.zeilen.filter((z) => z !== zeile(p, 'a.a1', 'aufwaermen') && !z.aufwaermen); }, true],
    ['es ist zu kurz', ['aufwaermen'], (p) => { zeile(p, 'a.a1', 'aufwaermen').von += 1; }],
    ['es ist zu früh vorbei', ['aufwaermen'], (p) => { p.zeilen.filter((z) => z.art === 'aufwaermen' || z.aufwaermen).forEach((z) => schiebe(z, -25)); }],
    ['ein Griff fehlt', ['griff'], (p) => { p.zeilen = p.zeilen.filter((z) => !z.aufwaermen || z.wann === 'start'); }],
    ['es gilt etwas, das nicht heiß weiter muss', ['aufwaermen'], (p) => { zeile(p, 'a.a1', 'aufwaermen').abschnitt = 'a2'; }],
  ])('der Prüfer merkt: %s', (_name, regeln, aendern) => {
    expect(nachgeprueft(eingabe, plan, aendern)).toEqual(expect.arrayContaining(regeln));
  });

  it('entfällt, wo nichts kalt wird', () => {
    const allein = plane(abend({ a: suppe(heiss) }));
    expect(allein.zeilen.some(({ art }) => art === 'aufwaermen')).toBe(false);
    expect(allein.hinweise).toEqual([]);
  });

  it('bleibt stehen, wo sein Griff eine Arbeit unterbricht, deren Ergebnis keine Minute warten darf', () => {
    // Fiele der Griff weg, stünde der Teig mit rohem Ei eine Minute vor dem Ofen: Der Prüfer lehnte den Plan ab.
    const teig = [ab('t1', 'Teig mit Ei rühren', 10, 'hand', [], 0, { stufe: 'sofort', empfindlich: ['ei'] }), ab('t2', 'Backen', 10, 'ofen200', ['t1'], 5, { stufe: 'sofort' })];
    const mitTeig = plane(abend({ a: suppe(heiss), t: teig }));
    expect(mitTeig.ok).toBe(true);
    expect(zeile(mitTeig, 't.t1').bis).toBe(zeile(mitTeig, 't.t2').von);
  });

  it('entfällt, wo der nächste Abschnitt selbst auf dem Herd steht', () => {
    const weiter = [ab('a1', 'Suppe kochen', 20, 'hand+herd', [], 5, heiss), ab('a2', 'Aufkochen', 5, 'hand+herd', ['a1'], 5)];
    expect(plane(abend({ a: weiter, b: VON_19_BIS_19_50 })).zeilen.some(({ art }) => art === 'aufwaermen')).toBe(false);
  });

  it('gilt auch direkt vor dem Servieren', () => {
    const plan2 = plane(abend({ a: [ab('a1', 'Eintopf kochen', 20, 'hand+herd', [], 5, heiss)], b: VON_19_BIS_19_50 }));
    expect(uhr('20:00') - zeile(plan2, 'a.a1', 'aufwaermen').bis).toBeLessThanOrEqual(20);
  });

  it('fehlt die Zeit dafür, bleibt es warm', () => {
    const knapp = plane({ ...abend({ a: suppe(heiss) }), fruehestens: uhr('19:34') });
    expect(knapp.ok).toBe(true);
    expect(knapp.zeilen.some(({ art }) => art === 'aufwaermen')).toBe(false);
    expect(planeAblauf({ ...abend({ a: suppe(heiss) }), fruehestens: uhr('19:36') })).toMatchObject({ ok: false, bewiesen: true, konflikte: [{ regeln: ['vorlauf'] }] });
  });

  it('braucht einen Platz auf dem Herd', () => {
    const voll = abend({ a: suppe(heiss), b: VON_19_BIS_19_50, c: [ab('c1', 'Reis kochen', 60, 'herd', [], 0)] }, { regeln: { herdplatten: 1 } });
    const plan3 = planeAblauf(voll);
    expect(plan3.ok && plan3.zeilen.some(({ art }) => art === 'aufwaermen')).toBe(false);
    expect(nachgeprueft({ ...eingabe, regeln: { ...eingabe.regeln, herdplatten: 0 } }, plan, () => {})).toContain('herd');
  });
});

describe('Vorarbeit fertig', () => {
  const kuehl = { stufe: 'kuehl' };
  const sofort = { stufe: 'sofort' };
  const salat = [ab('s1', 'Salat putzen', 15, 'hand', [], 5, kuehl), ab('s2', 'Anmachen', 5, 'hand', ['s1'], 5, sofort)];
  const curry = [ab('c1', 'Gemüse schneiden', 20, 'hand', [], 5, kuehl), ab('c2', 'Braten', 10, 'hand+herd', ['c1'], 5, sofort)];
  /** Vorspeise um 19, Hauptgang um 20 Uhr: Bis 18 Uhr soll alles vorbereitet sein. */
  const menue = ({ hauptgang = curry, beginn = '19:00', regeln, ...mehr } = {}) => ({
    gaenge: [
      { id: 'v', art: 'vorspeise', beginn: uhr(beginn), gerichte: [gericht('salat', salat)] },
      { id: 'h', art: 'hauptgang', beginn: uhr('20:00'), gerichte: [gericht('curry', hauptgang)] },
    ],
    regeln: { pufferAnteil: 0, ...regeln },
    ...mehr,
  });
  const OHNE = { regeln: { vorarbeitFertigMinuten: 0 } };
  const FERTIG = { art: 'vorarbeit_fertig', bis: uhr('18:00') };
  const fertig = (plan) => plan.hinweise.filter(({ art }) => art === 'vorarbeit_fertig');

  it('eine Stunde vor dem ersten Gang ist alles vorbereitet, und der Plan sagt es', () => {
    const plan = plane(menue());
    expect(['salat.s1', 'curry.c1'].map((wen) => zeile(plan, wen).bis <= uhr('18:00'))).toEqual([true, true]);
    expect(fertig(plan)).toEqual([FERTIG]);
    const ohne = plane(menue(OHNE));
    expect(zeile(ohne, 'salat.s1').bis).toBeGreaterThan(uhr('18:00'));
    expect(fertig(ohne)).toEqual([]);
  });

  it('auch der Puffer ist dann vorbei', () => {
    const plan = plane(menue({ regeln: { pufferAnteil: 0.3 } }));
    const arbeiten = ['salat.s1', 'curry.c1'].map((wen) => zeile(plan, wen));
    expect(arbeiten.map(({ puffer }) => puffer)).toEqual([5, 6]);
    expect(arbeiten.every(({ bis, puffer }) => bis + puffer <= uhr('18:00'))).toBe(true);
    expect(fertig(plan)).toEqual([FERTIG]);
  });

  it('was allein läuft, hat dann nur begonnen', () => {
    const plan = plane(menue({ hauptgang: [ab('c1', 'Schmoren', 90, 'ofen150', [], 5, { stufe: 'vortag' }), ab('c2', 'Aufschneiden', 5, 'hand', ['c1'], 5, sofort)] }));
    expect(zeile(plan, 'curry.c1').von).toBeLessThan(uhr('18:00'));
    expect(zeile(plan, 'curry.c1').bis).toBeGreaterThan(uhr('18:00'));
    expect(fertig(plan)).toEqual([FERTIG]);
  });

  it('geht es so nicht auf, plant er wie ohne die Regel', () => {
    const spaet = { fruehestens: uhr('17:50') };
    const plan = plane(menue(spaet));
    expect(plan.ok).toBe(true);
    expect(plan).toEqual(planeAblauf(menue({ ...spaet, ...OHNE })));
  });

  it('gilt nicht, wenn nur einmal serviert wird: Das kommt frisch auf den Tisch', () => {
    const zusammen = { beginn: '20:00' };
    expect(plane(menue(zusammen))).toEqual(planeAblauf(menue({ ...zusammen, ...OHNE })));
  });

  it('fehlt irgendwo die Stufe, verspricht der Plan nichts', () => {
    const plan = plane(menue({ hauptgang: [curry[0], { ...curry[1], stufe: undefined }] }));
    expect(zeile(plan, 'curry.c1').bis).toBeLessThanOrEqual(uhr('18:00'));
    expect(fertig(plan)).toEqual([]);
  });

  it('der Prüfer glaubt es nur, wenn es stimmt', () => {
    const eingabe = menue();
    const plan = plane(eingabe);
    const spaeter = (p) => schiebe(zeile(p, 'curry.c1'), uhr('18:20') - zeile(p, 'curry.c1').von);
    expect(nachgeprueft(eingabe, plan, spaeter)).toEqual(['vorarbeit']);
    // Ohne das Versprechen ist derselbe Plan gültig: Die Regel ist ein Wunsch.
    expect(nachgeprueft(eingabe, plan, (p) => { spaeter(p); p.hinweise = p.hinweise.filter(({ art }) => art !== 'vorarbeit_fertig'); })).toEqual([]);
    expect(nachgeprueft(eingabe, plan, (p) => { p.hinweise.find(({ art }) => art === 'vorarbeit_fertig').bis += 30; })).toEqual(['vorarbeit']);
    expect(nachgeprueft(menue({ hauptgang: [curry[0], { ...curry[1], stufe: undefined }] }), plan, () => {})).toEqual(['vorarbeit']);
  });
});

describe('Ein Gerät einrichten', () => {
  const fisch = [
    ab('f1', 'Grill einrichten', 15, 'hand+grill', [], 30, { stufe: 'kurz' }),
    ab('f2', 'Fisch salzen', 10, 'hand', [], 5, { stufe: 'kuehl' }),
    ab('f3', 'Fisch grillen', 10, 'grill', ['f1', 'f2'], 5, { stufe: 'sofort' }),
    ab('f4', 'Anrichten', 5, 'hand', ['f3'], 5, { stufe: 'sofort' }),
  ];
  const suppe2 = [ab('s1', 'Gemüse schneiden', 60, 'hand', [], 5, { stufe: 'kuehl' }), ab('s2', 'Suppe kochen', 30, 'herd', ['s1'], 5, { stufe: 'kurz' })];
  /** Suppe um 18:30 Uhr, Fisch für 16 statt 4: Bis 17:30 Uhr soll alles vorbereitet sein. */
  const menue = ({ profil = fuerPlanung(fisch), beginn = '20:00', gericht: mehr, regeln, ...rest } = {}) => ({
    gaenge: [
      { id: 'v', art: 'vorspeise', beginn: uhr('18:30'), gerichte: [gericht('suppe', suppe2)] },
      { id: 'h', art: 'hauptgang', beginn: uhr(beginn), gerichte: [{ ...gericht('fisch', profil, 16), ...mehr }] },
    ],
    regeln: { pufferAnteil: 0, ...regeln },
    ...rest,
  });
  const wann = (plan, wen, art) => plan.zeilen.filter((z) => z.art === art && `${z.gericht}.${z.abschnitt}` === wen).map(({ von, bis }) => [von, bis]);

  it('wächst nicht mit den Portionen, ist vor dem ersten Gang getan, und heiß wird der Grill nur einmal', () => {
    const plan = plane(menue());
    const [[von, bis]] = wann(plan, 'fisch.f1', 'abschnitt');
    expect(bis - von).toBe(15);
    expect(bis).toBeLessThanOrEqual(uhr('17:30'));
    expect(wann(plan, 'fisch.f1', 'vorheizen')).toEqual([]);
    expect(wann(plan, 'fisch.f3', 'vorheizen')).toEqual([[zeile(plan, 'fisch.f3').von - 15, zeile(plan, 'fisch.f3').von]]);
    expect(kalt(plan)).not.toContain('fisch.f1');
    // So wie es gespeichert ist, wären es 40 Minuten, und die passten nicht mehr vor die Suppe.
    const [[vonAlt, bisAlt]] = wann(plane(menue({ profil: fisch })), 'fisch.f1', 'abschnitt');
    expect(bisAlt - vonAlt).toBe(40);
    expect(vonAlt).toBeGreaterThan(uhr('18:30'));
  });

  it('gehört ans Ende der Vorarbeit, nicht an den Anfang des Tages', () => {
    expect(wann(plane(menue()), 'fisch.f1', 'abschnitt')).toEqual([[uhr('17:15'), uhr('17:30')]]);
    const [[von]] = wann(plane(menue({ regeln: { geraetVorherMinuten: 1440 } })), 'fisch.f1', 'abschnitt');
    expect(von).toBeLessThan(uhr('17:00'));
    // Passt es dort nicht, weil ihr erst später anfangt, bleibt der Plan trotzdem.
    expect(plane(menue({ fruehestens: uhr('17:00') })).ok).toBe(true);
  });

  it('muss es dafür zu früh heiß sein, geht das vor, und die übrige Vorarbeit wird trotzdem rechtzeitig fertig', () => {
    const langsam = (minuten) => menue({ profil: fuerPlanung([
      ab('f1', 'Smoker vorbereiten', 15, 'hand+grill', [], 30, { stufe: 'kurz' }),
      ab('f2', 'Räuchern', minuten, 'grill', ['f1'], 5, { stufe: 'kuehl' }),
      ab('f3', 'Zupfen', 20, 'hand', ['f2'], 5, { stufe: 'kuehl' }),
    ]) });
    const plan = plane(langsam(480));
    expect(zeile(plan, 'fisch.f1').von).toBeLessThan(uhr('9:15'));
    expect(plan.hinweise).toContainEqual({ art: 'vorarbeit_fertig', bis: uhr('17:30') });
    // Vierzehn Stunden laufen über Nacht.
    expect(zeile(plane(langsam(840)), 'fisch.f1').von).toBeLessThan(0);
  });

  it('kommt nicht von selbst auf den Vortag, auch wenn das Gericht dafür ausgewählt ist; von Hand geht es', () => {
    const amVortag = { gericht: { vorher: true, vortag: true } };
    const gestern = (p) => schiebe(zeile(p, 'fisch.f1'), -1440);
    expect(zeile(plane(menue(amVortag)), 'fisch.f1').von).toBe(uhr('17:15'));
    expect(nachgeprueft(menue(amVortag), plane(menue(amVortag)), gestern)).toEqual([]);
    expect(nachgeprueft(menue(), plane(menue()), gestern)).toEqual(['selber_tag', 'warten']);
    // Auch nicht, wenn der Wunsch nicht gilt, weil nur einmal serviert wird
    const einmal = menue(amVortag);
    einmal.gaenge = einmal.gaenge.slice(1);
    expect(zeile(plane(einmal), 'fisch.f1').von).toBeGreaterThan(uhr('19:00'));
  });

  it('der Prüfer kennt die Dauer auch: vierzig Minuten sind zu viel', () => {
    const plan = plane(menue());
    const mittags = (minuten) => nachgeprueft(menue(), plan, (p) => Object.assign(zeile(p, 'fisch.f1'), { von: uhr('12:00'), bis: uhr('12:00') + minuten }));
    expect([mittags(15), mittags(40)]).toEqual([[], ['dauer']]);
  });
});
