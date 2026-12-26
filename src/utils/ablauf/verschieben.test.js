/** Was der Kalender fragt: Wie weit lässt sich ein Schritt ziehen, geht diese Uhrzeit, und wenn nicht, warum und wann sonst? */
import { planeAblauf } from './planer';
import { pruefePlan } from './pruefer';
import { planeMitFestem, spielraum, verschiebe } from './verschieben';
import { ab, gericht, uhr } from './__fixtures__/profil';
import { festmenue, festRezepte } from './__fixtures__/testmenues';

const gang = (id, art, zeit, gerichte) => ({ id, art, beginn: uhr(zeit), gerichte: Object.entries(gerichte).map(([name, abschnitte]) => gericht(name, abschnitte)) });
const wen = (kurz, gangId = 'g') => {
  const [name, abschnitt] = kurz.split('.');
  return { gang: gangId, gericht: name, abschnitt };
};
const zeile = (plan, kurz) => plan.zeilen.find((z) => z.art === 'abschnitt' && `${z.gericht}.${z.abschnitt}` === kurz);
const ereignis = (plan, id) => plan.zeilen.find((z) => z.art === 'ereignis' && z.ereignis === id);
const plane = (eingabe) => {
  const plan = planeAblauf(eingabe);
  expect(plan.ok).toBe(true);
  return plan;
};
/** Jeder Plan, den er liefert, auch jeder Ausweg, muss den Prüfer bestehen. */
const ziehe = (eingabe, bisher, wer, von, optionen) => {
  const ergebnis = verschiebe(eingabe, bisher, wer, von, optionen);
  for (const { fest, ereignisse, zeilen, hinweise } of ergebnis.ok ? [ergebnis] : ergebnis.stattdessen) {
    expect(pruefePlan({ ...eingabe, fest, ereignisse, zeilen, hinweise })).toEqual([]);
  }
  return ergebnis;
};
const zeiten = ({ stattdessen }) => stattdessen.map(({ von }) => von);

const salat = [ab('s1', 'Salat putzen', 15, 'hand', [], 600), ab('s2', 'Dressing rühren', 5, 'hand', [], 600), ab('s3', 'Anrichten', 5, 'hand', ['s1', 's2'], 5)];
const abend = (gerichte, mehr) => ({ gaenge: [gang('g', 'hauptgang', '20:00', gerichte)], regeln: { pufferAnteil: 0 }, ...mehr });

describe('Spielraum', () => {
  it('reicht, solange nichts zu lange steht und alles rechtzeitig fertig wird', () => {
    const eingabe = abend({ salat });
    const bisher = plane(eingabe);
    // Bis zum Anrichten um 19:55 Uhr; fünf Minuten länger warten geht mit Hinweis
    expect(spielraum(eingabe, bisher, wen('salat.s1'))).toEqual({ ab: uhr('19:50') - 610 - 15, bis: uhr('19:40'), abGrund: 'wartet', bisGrund: 'servieren' });
    expect(spielraum(eingabe, bisher, wen('salat.s1'), { jetzt: uhr('17:00') })).toMatchObject({ ab: uhr('17:00'), abGrund: 'jetzt' });
  });

  it('gibt einem Salat ohne Dressing 90 Minuten, einem mit Dressing 25', () => {
    const angerichtet = (stufe) => abend({ salat: [ab('s1', 'Salat anrichten', 10, 'hand', [], 5, { stufe })] });
    const grenzen = (stufe) => spielraum(angerichtet(stufe), plane(angerichtet(stufe)), wen('salat.s1'));
    expect(grenzen('bereit')).toEqual({ ab: uhr('18:20'), bis: uhr('19:50'), abGrund: 'wartet', bisGrund: 'servieren' });
    expect(grenzen('kurz')).toMatchObject({ ab: uhr('19:25'), abGrund: 'wartet' });
  });

  it('endet dort, wo sonst anderes in die Nacht oder in die Essenszeit rückt', () => {
    const vorher = gang('v', 'vorspeise', '19:00', { suppe: [ab('a1', 'Suppe erwärmen', 10, 'herd', [], 5)] });
    const braten = [ab('b1', 'Einreiben', 20, 'hand', [], 5), ab('b2', 'Garen', 120, 'ofen120', ['b1'], 600)];
    const eingabe = { gaenge: [vorher, gang('g', 'hauptgang', '21:30', { braten })], regeln: { pufferAnteil: 0 } };
    const bisher = plane(eingabe);
    // Einreiben dauert zu lange, um dafür vom Tisch aufzustehen: Es endet um 19 Uhr und wartet höchstens zehn Minuten
    expect(spielraum(eingabe, bisher, wen('braten.b2'))).toEqual({ ab: uhr('9:30'), bis: uhr('19:10'), abGrund: 'wartet', bisGrund: 'tisch' });
    expect(spielraum({ ...eingabe, regeln: { ...eingabe.regeln, nachtBis: uhr('10:00') } }, bisher, wen('braten.b2'))).toMatchObject({ ab: uhr('10:20'), abGrund: 'nacht' });
  });

  it('hält sich an das, was sonst noch von Hand feststeht', () => {
    const eingabe = abend({ salat }, { fest: [{ ...wen('salat.s3'), von: uhr('19:50') }] });
    expect(spielraum(eingabe, plane(eingabe), wen('salat.s1'))).toMatchObject({ bis: uhr('19:35'), bisGrund: 'fest' });
  });

  it('kennt keine Grenzen für eigene Ereignisse', () => {
    const eingabe = abend({ salat }, { ereignisse: [{ id: 'tisch', minuten: 20, von: uhr('18:00') }] });
    expect(spielraum(eingabe, plane(eingabe), { ereignis: 'tisch' })).toBe(null);
  });
});

describe('Verschieben', () => {
  const eingabe = abend({ salat });
  const bisher = plane(eingabe);

  it('liefert den neuen Plan samt dem, was jetzt von Hand feststeht', () => {
    const neu = ziehe(eingabe, bisher, wen('salat.s1'), uhr('12:00'));
    expect(neu).toMatchObject({ ok: true, fest: [{ ...wen('salat.s1'), von: uhr('12:00') }], ereignisse: [] });
    expect(zeile(neu, 'salat.s1').von).toBe(uhr('12:00'));
    // Zweimal gezogen steht nur die letzte Uhrzeit fest
    const nochmal = ziehe({ ...eingabe, fest: neu.fest }, neu, wen('salat.s1'), uhr('13:00'));
    expect(nochmal.fest).toEqual([{ ...wen('salat.s1'), von: uhr('13:00') }]);
  });

  it('lässt einen Schritt wieder frei, ohne dass sich etwas bewegt', () => {
    const neu = ziehe(eingabe, bisher, wen('salat.s1'), uhr('12:00'));
    const frei = ziehe({ ...eingabe, fest: neu.fest }, neu, wen('salat.s1'), null);
    expect(frei.fest).toEqual([]);
    expect(frei.zeilen).toEqual(neu.zeilen);
  });

  it('meldet, was an der Eingabe fehlt', () => {
    expect(verschiebe({ gaenge: [] }, bisher, wen('salat.s1'), uhr('12:00'))).toMatchObject({ ok: false, fehler: 'kein_gericht' });
  });
});

describe('Wenn es nicht geht', () => {
  it('sagt, dass etwas zu lange stünde oder nicht fertig würde, und nennt die nächste Zeit', () => {
    const suppe = [ab('a1', 'Suppe kochen', 20, 'hand+herd', [], 30), ab('a2', 'Anrichten', 5, 'hand', ['a1'], 5)];
    const eingabe = abend({ suppe });
    const bisher = plane(eingabe);
    const zuFrueh = ziehe(eingabe, bisher, wen('suppe.a1'), uhr('16:00'));
    expect(zuFrueh).toMatchObject({ ok: false, grund: 'wartet' });
    expect(zeiten(zuFrueh)).toEqual([spielraum(eingabe, bisher, wen('suppe.a1')).ab]);
    const zuSpaet = ziehe(eingabe, bisher, wen('suppe.a1'), uhr('19:50'));
    expect(zuSpaet).toMatchObject({ ok: false, grund: 'servieren' });
    expect(zeiten(zuSpaet)).toEqual([]); // Er steht schon so spät wie möglich
  });

  it('sagt, dass alle Hände belegt sind, und nennt die Zeit davor und danach', () => {
    const bescherung = { id: 'bescherung', minuten: 45, von: uhr('17:00') };
    const eingabe = abend({ salat }, { ereignisse: [bescherung] });
    const nein = ziehe(eingabe, plane(eingabe), wen('salat.s1'), uhr('17:10'));
    expect(nein).toMatchObject({ ok: false, grund: 'haende' });
    expect(zeiten(nein)).toEqual([uhr('16:45'), uhr('17:45')]);
    expect(nein.stattdessen[0].fest).toEqual([{ ...wen('salat.s1'), von: uhr('16:45') }]);
  });

  it('sagt, dass der Ofen belegt ist', () => {
    const brot = [ab('b1', 'Brot backen', 60, 'ofen230', [], 600)];
    const braten = [ab('c1', 'Braten garen', 180, 'ofen120', [], 5)];
    const eingabe = abend({ brot, braten });
    expect(ziehe(eingabe, plane(eingabe), wen('brot.b1'), uhr('18:00'))).toMatchObject({ ok: false, grund: 'geraet' });
  });

  it('schlägt nichts vor, was in der Vergangenheit liegt', () => {
    const eingabe = abend({ salat }, { ereignisse: [{ id: 'bescherung', minuten: 45, von: uhr('17:00') }] });
    expect(zeiten(ziehe(eingabe, plane(eingabe), wen('salat.s1'), uhr('17:10'), { jetzt: uhr('16:50') }))).toEqual([uhr('17:45')]);
  });
});

describe('Ein Ereignis ohne Uhrzeit', () => {
  const eingabe = { gaenge: festmenue({ hauptgang: '21:30', dessert: '22:45' }), verlinkt: festRezepte(), regeln: { personen: 2 } };
  const bisher = plane(eingabe);
  const suche = (mehr, optionen) => {
    const ereignisse = [{ id: 'tisch', minuten: 20, personen: 1, von: null, bis: uhr('18:00'), ...mehr }];
    return ziehe({ ...eingabe, ereignisse }, bisher, { ereignis: 'tisch' }, null, optionen);
  };

  it('kommt so spät wie möglich, bis es vorbei sein soll, und bleibt frei', () => {
    const plan = suche({});
    expect(plan.ok).toBe(true);
    expect(ereignis(plan, 'tisch').bis).toBeLessThanOrEqual(uhr('18:00'));
    expect(ereignis(plan, 'tisch').von).toBeGreaterThanOrEqual(uhr('16:30'));
    expect(plan.ereignisse[0].von).toBe(null);
  });

  it('findet auch Platz für zwei', () => {
    const plan = suche({ personen: 2, minuten: 10 });
    expect(ereignis(plan, 'tisch')).toMatchObject({ personen: 2 });
  });

  it('liegt nie von sich aus in der Essenszeit', () => {
    const { von, bis } = ereignis(suche({ bis: uhr('19:40') }), 'tisch');
    expect(bis <= uhr('19:15') || von >= uhr('19:35')).toBe(true);
  });

  it('sagt ab, wenn bis dahin keine Zeit mehr ist', () => {
    expect(suche({}, { jetzt: uhr('17:55') })).toEqual({ ok: false, grund: 'haende', stattdessen: [] });
  });

  it('lässt sich auf eine Uhrzeit legen und wieder lösen', () => {
    const plan = suche({});
    const { ereignisse } = plan;
    const fest = ziehe({ ...eingabe, ereignisse }, plan, { ereignis: 'tisch' }, uhr('12:00'));
    expect(ereignis(fest, 'tisch').von).toBe(uhr('12:00'));
    expect(fest.ereignisse[0].von).toBe(uhr('12:00'));
    const frei = ziehe({ ...eingabe, ereignisse: fest.ereignisse }, fest, { ereignis: 'tisch' }, null);
    expect(ereignis(frei, 'tisch').von).toBeGreaterThanOrEqual(uhr('16:30'));
  });
});

describe('Neu berechnen', () => {
  const tisch = { id: 'tisch', minuten: 20, von: null, bis: uhr('18:00') };
  const gueltig = (eingabe, { fest, ereignisse, zeilen, hinweise }) => expect(pruefePlan({ ...eingabe, fest, ereignisse, zeilen, hinweise })).toEqual([]);

  it('behält alles, was jemand selbst festgelegt hat', () => {
    const eigenes = { fest: [{ ...wen('salat.s1'), von: uhr('11:00') }], ereignisse: [tisch] };
    const plan = planeMitFestem(abend({ salat }, eigenes));
    expect(plan).toMatchObject({ ok: true, ...eigenes, geloest: [] });
    expect(zeile(plan, 'salat.s1').von).toBe(uhr('11:00'));
  });

  it('legt ein Ereignis ohne Uhrzeit so spät wie beim Eintragen im Kalender', () => {
    const fertig = festmenue({ hauptgang: '21:30', dessert: '22:45' });
    const eingabe = { gaenge: fertig, verlinkt: festRezepte(), regeln: { personen: 2 } };
    const neu = planeMitFestem({ ...eingabe, ereignisse: [{ ...tisch, personen: 1 }] });
    const bisher = plane(eingabe);
    const eingetragen = verschiebe({ ...eingabe, ereignisse: [{ ...tisch, personen: 1 }] }, bisher, { ereignis: 'tisch' }, null);
    expect(ereignis(neu, 'tisch')).toEqual(ereignis(eingetragen, 'tisch'));
    gueltig(eingabe, neu);
  });

  it('legt nichts von sich aus auf den Vortag, auch wenn der Tag voll ist', () => {
    const brunch = (bis) => planeMitFestem({
      gaenge: [gang('g', 'hauptgang', '10:00', { teig: [ab('t1', 'Backen', 120, 'hand', [], 0)] })], regeln: { pufferAnteil: 0 }, ereignisse: [{ ...tisch, bis }],
    });
    expect(brunch(uhr('10:00'))).toMatchObject({ ok: true, ereignisse: [], geloest: [{ ereignis: 'tisch' }] });
    // Es soll am Abend davor fertig sein: Das hat jemand so gewählt
    expect(ereignis(brunch(uhr('20:00') - 1440), 'tisch').bis).toBe(uhr('20:00') - 1440);
  });

  describe('Eigene Dauern', () => {
    const laenger = (minuten) => ({ ...wen('salat.s1'), minuten });

    it('stehen im Plan, auch neben einer Uhrzeit, die nicht mehr passt', () => {
      const dauern = [laenger(40)];
      const eingabe = abend({ salat }, { dauern, fest: [{ ...wen('salat.s2'), von: uhr('19:58') }] });
      const plan = planeMitFestem(eingabe);
      expect(plan).toMatchObject({ ok: true, dauern, geloesteDauern: [], geloest: [wen('salat.s2')] });
      expect(zeile(plan, 'salat.s1').bis - zeile(plan, 'salat.s1').von).toBe(40);
      expect(pruefePlan({ ...eingabe, ...plan })).toEqual([]);
    });

    it('fällt nur die weg, mit der es nicht aufgeht, außer sie sollen alle bleiben', () => {
      const kurz = { ...wen('salat.s2'), minuten: 9 };
      const eingabe = abend({ salat }, { dauern: [laenger(1440), kurz] });
      const plan = planeMitFestem(eingabe);
      expect(plan).toMatchObject({ ok: true, dauern: [kurz], geloesteDauern: [laenger(1440)] });
      expect(pruefePlan({ ...eingabe, ...plan })).toEqual([]);
      expect(planeMitFestem(eingabe, { dauernBleiben: true }).ok).toBe(false);
    });
  });

  it('rechnet alles zusammen, wenn eins nach dem anderen keinen Platz findet', () => {
    // Frei ist nur von 14:00 bis 14:20 und von 18:00 bis 18:30 Uhr. „kurz“ kommt zuerst dran und nähme „lang“ den einzigen Platz
    const eingabe = { gaenge: [gang('g', 'hauptgang', '19:00', { steak: [ab('s1', 'Braten', 30, 'hand', [], 0)] })], regeln: { pufferAnteil: 0 } };
    const ereignisse = [
      { id: 'vormittag', minuten: 360, von: uhr('8:00') }, { id: 'nachmittag', minuten: 220, von: uhr('14:20') },
      { id: 'kurz', minuten: 20, von: null, bis: uhr('18:30') }, { id: 'lang', minuten: 30, von: null, bis: uhr('18:30') },
    ];
    const plan = planeMitFestem({ ...eingabe, ereignisse });
    expect(plan).toMatchObject({ ok: true, ereignisse, geloest: [] });
    expect([ereignis(plan, 'kurz').von, ereignis(plan, 'lang').von]).toEqual([uhr('14:00'), uhr('18:00')]);
    gueltig(eingabe, plan);
  });

  it('löst nur, was nicht mehr passt, und sagt, was das ist', () => {
    const passt = { ...wen('salat.s2'), von: uhr('12:00') };
    const eingabe = abend({ salat }, {
      fest: [{ ...wen('salat.s1'), von: uhr('19:58') }, passt],
      ereignisse: [tisch, { id: 'bescherung', minuten: 30, von: uhr('17:30') }, { id: 'zuspaet', minuten: 30, von: uhr('19:40') }],
    });
    const plan = planeMitFestem(eingabe);
    expect(plan.geloest).toEqual([{ ereignis: 'zuspaet' }, wen('salat.s1')]);
    expect(plan.fest).toEqual([passt]);
    expect(plan.ereignisse.map(({ id }) => id)).toEqual(['bescherung', 'tisch']);
    expect(ereignis(plan, 'tisch').bis).toBeLessThanOrEqual(uhr('17:30'));
    gueltig(eingabe, plan);
  });

  it('sagt mit Begründung ab, wenn es auch ohne nicht aufgeht', () => {
    const braten = [ab('b1', 'Garen', 60, 'ofen120', [], 5)];
    const plan = planeMitFestem(abend({ braten }, { ereignisse: [tisch], fruehestens: uhr('19:30') }));
    expect(plan).toMatchObject({ ok: false, bewiesen: true });
    expect(plan.konflikte.length).toBeGreaterThan(0);
    expect(planeMitFestem(abend({ braten }, { fruehestens: uhr('19:30') }))).toEqual(plan);
  });
});
