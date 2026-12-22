import { planeAblauf } from './planer';
import { pruefePlan } from './pruefer';
import { ab, gericht, uhr } from './__fixtures__/profil';
import { festmenue, festRezepte, pizzaabend, pizzaRezepte, wildmenue } from './__fixtures__/testmenues';

/** Plant und lässt den Prüfer auch im Test noch einmal schauen. */
const plane = (eingabe) => {
  const plan = planeAblauf(eingabe);
  if (plan.ok) expect(pruefePlan({ ...eingabe, zeilen: plan.zeilen, hinweise: plan.hinweise })).toEqual([]);
  return plan;
};
const abschnitt = (plan, gerichtId, id) => plan.zeilen.find((zeile) => zeile.art === 'abschnitt' && zeile.gericht === gerichtId && zeile.abschnitt === id);
const griffe = (plan, gerichtId, id) => plan.zeilen.filter((zeile) => zeile.art === 'griff' && zeile.gericht === gerichtId && zeile.abschnitt === id);
const hinweise = (plan, art) => plan.hinweise.filter((hinweis) => hinweis.art === art);
/** Was der Prüfer meldet, wenn eine Art von Hinweis fehlt */
const regelnOhne = (eingabe, plan, art) =>
  pruefePlan({ ...eingabe, zeilen: plan.zeilen, hinweise: plan.hinweise.filter((hinweis) => hinweis.art !== art) }).map(({ regel }) => regel);
const vorheizzeilen = (plan) => plan.zeilen.filter((zeile) => zeile.art === 'vorheizen').map(({ geraet, von, bis }) => [geraet, von, bis]);
const abend = (abschnitte, mehr = {}) => [{ id: 'g', art: 'hauptgang', beginn: uhr('20:00'), gerichte: [gericht('a', abschnitte)], ...mehr }];

describe('Testmenü Wild', () => {
  const plan = planeAblauf({ gaenge: wildmenue() });

  it('geht auf, und der Prüfer findet keinen Verstoß', () => {
    expect(plan.ok).toBe(true);
    expect(pruefePlan({ gaenge: wildmenue(), zeilen: plan.zeilen, hinweise: plan.hinweise })).toEqual([]);
  });

  it('beginnt am Vorabend vor 22 Uhr', () => {
    const erste = plan.zeilen[0];
    expect(erste).toMatchObject({ gericht: 'rehruecken', abschnitt: 'r1' });
    expect(erste.von).toBeGreaterThan(uhr('12:00') - 1440);
    expect(erste.bis).toBeLessThanOrEqual(uhr('22:00') - 1440);
  });

  it('hat alle drei Gerichte des Hauptgangs zwischen 19:55 und 20:15 fertig', () => {
    for (const [name, letzte] of [['rehruecken', ['r5', 'r6']], ['faecherkartoffeln', ['k7']], ['rotkohl', ['b4']]]) {
      const fertig = Math.max(...letzte.map((id) => abschnitt(plan, name, id).bis));
      expect(fertig).toBeGreaterThanOrEqual(uhr('19:55'));
      expect(fertig).toBeLessThanOrEqual(uhr('20:15'));
    }
  });

  it('legt das Reh in Folie und sagt, dass die Kartoffeln den Ofen bei 200 Grad brauchen', () => {
    expect(hinweise(plan, 'folie')).toEqual([{
      art: 'folie', gang: 'hauptgang', gericht: 'rehruecken', abschnitt: 'r5',
      wegen: [{ gang: 'hauptgang', gericht: 'faecherkartoffeln', abschnitt: 'k5', grad: 200 }],
    }]);
    expect(abschnitt(plan, 'rehruecken', 'r5').ersatz).toBe('folie');
    expect(hinweise(plan, 'warten')).toEqual([]);
  });

  it('erinnert am Tisch an das Begießen', () => {
    expect(hinweise(plan, 'betreuung_am_tisch')).toEqual([
      expect.objectContaining({ gericht: 'rehruecken', abschnitt: 'r4', amTisch: 'vorspeise', von: uhr('19:30') }),
    ]);
  });

  it('führt jeden kurzen Griff als eigene Zeile, auch wenn er etwas unterbricht', () => {
    expect(griffe(plan, 'faecherkartoffeln', 'k3').map(({ wann, griff }) => [wann, griff])).toEqual([['start', 'einschieben'], ['ende', 'herausnehmen']]);
    // Aus dem Ofen in die Folie ist ein einziger Griff
    expect(griffe(plan, 'rehruecken', 'r5').map(({ wann }) => wann)).toEqual(['ende']);
    for (const griff of plan.zeilen.filter((zeile) => zeile.unterbricht)) {
      const arbeit = abschnitt(plan, griff.unterbricht.gericht, griff.unterbricht.abschnitt);
      expect(griff.von).toBeGreaterThan(arbeit.von);
      expect(griff.bis).toBeLessThan(arbeit.bis);
    }
  });

  it('geht am selben Tag nicht auf und nennt den Grund', () => {
    const ergebnis = planeAblauf({ gaenge: wildmenue(), fruehestens: uhr('9:00') });
    expect(ergebnis).toMatchObject({ ok: false, bewiesen: true });
    expect(ergebnis.konflikte[0]).toMatchObject({ regeln: ['vorlauf'], gerichte: [{ gang: 'hauptgang', gericht: 'rehruecken' }] });
  });

  it('warnt ab der anderthalbfachen Menge vor Blechen und Garzeit', () => {
    const sechs = [{ ...wildmenue(6)[0] }];
    expect(hinweise(plane({ gaenge: sechs }), 'grosse_menge')).toEqual([{ art: 'grosse_menge', gang: 'vorspeise', gericht: 'maronensuppe', faktor: 1.5 }]);
    expect(hinweise(plane({ gaenge: [wildmenue(5)[0]] }), 'grosse_menge')).toEqual([]);
  });
});

describe('Testmenü Festmenü (12 bis 16 Gäste)', () => {
  const zuZweit = { personen: 2 };

  it('ist allein nicht zu schaffen, und das ist bewiesen', () => {
    const ergebnis = planeAblauf({ gaenge: festmenue() });
    expect(ergebnis).toMatchObject({ ok: false, bewiesen: true });
    expect(ergebnis.konflikte.length).toBeGreaterThan(0);
  });

  it('geht zu zweit ohne die zweite Kartoffelbeilage ohne Verstoß auf', () => {
    const plan = plane({ gaenge: festmenue({ ohne: ['fondantkartoffeln'] }), regeln: zuZweit });
    expect(plan.ok).toBe(true);
    // Tatar, Karamell und Sirup sind eigene Rezepte und müssen vorher fertig sein.
    expect(hinweise(plan, 'verlinktes_rezept').map(({ rezept }) => rezept).sort()).toEqual(['karamell', 'sirup', 'tatar']);
    expect(hinweise(plan, 'grosse_menge')).toHaveLength(6);
  });

  it('geht zu zweit auch vollständig auf, wenn der Hauptgang eine Stunde später kommt', () => {
    // Findet die Suche nur mit mehreren Anläufen
    expect(plane({ gaenge: festmenue({ hauptgang: '21:30', dessert: '22:45' }), regeln: zuZweit }).ok).toBe(true);
  });
});

describe('Testmenü Pizza-Abend', () => {
  it('geht allein nicht auf, wenn alle Pizzen zugleich fertig sein sollen', () => {
    expect(planeAblauf({ gaenge: pizzaabend() })).toMatchObject({ ok: false, bewiesen: true });
  });

  it('geht in Runden ohne Verstoß auf: immer nur eine Sorte im Pizzaofen, einmal vorheizen', () => {
    const plan = plane({ gaenge: pizzaabend({ runden: true }) });
    expect(plan.ok).toBe(true);
    const gebacken = [['salame', 'p3'], ['burrata', 'p3'], ['formaggi', 'p4']].map(([sorte, id]) => abschnitt(plan, sorte, id));
    expect(gebacken[1].von).toBeGreaterThanOrEqual(gebacken[0].bis);
    expect(gebacken[2].von).toBeGreaterThanOrEqual(gebacken[1].bis);
    expect(vorheizzeilen(plan)).toEqual([['pizzaofen', gebacken[0].von - 20, gebacken[0].von]]);
    expect(hinweise(plan, 'verlinktes_rezept').filter(({ rezept }) => rezept === 'pizzateig')).toHaveLength(3);
  });
});

describe('Regeln', () => {
  const braten = (grad, heizart = 'ofen') => [ab('a', 'Garen', 40, `${heizart}${grad}`, [], 10)];
  const zwei = (a, b, mehr = {}) => [{ id: 'g', art: 'hauptgang', beginn: uhr('20:00'), gerichte: [gericht('a', a), gericht('b', b)], ...mehr }];
  const ofenkonflikt = { ok: false, bewiesen: true, konflikte: [{ regeln: ['ofen'], tisch: [], gerichte: [{ gang: 'g', gericht: 'a' }, { gang: 'g', gericht: 'b' }], verlinkt: [], abschnitte: expect.any(Array) }] };

  it('teilt den Ofen bis 10 Grad Unterschied, darüber nicht', () => {
    expect(plane({ gaenge: zwei(braten(180), braten(190)) }).ok).toBe(true);
    expect(plane({ gaenge: zwei(braten(180), braten(195)) })).toEqual(ofenkonflikt);
    expect(plane({ gaenge: zwei(braten(180), braten(195)), regeln: { ofenToleranzGrad: 15 } }).ok).toBe(true);
  });

  it('teilt den Ofen nicht zwischen Ober-/Unterhitze und Umluft und nie beim Grillen', () => {
    expect(plane({ gaenge: zwei(braten(180), braten(180, 'umluft')) })).toEqual(ofenkonflikt);
    expect(plane({ gaenge: zwei(braten(240, 'grill'), braten(240, 'grill')) })).toEqual(ofenkonflikt);
  });

  const auf = (geraet, minuten = 20, wartet = 5) => [ab('a', 'Garen', minuten, geraet, [], wartet)];

  it('gibt Grill und Pizzaofen eigene Plätze: Der Ofen bleibt daneben frei', () => {
    const drei = [{ id: 'g', art: 'hauptgang', beginn: uhr('20:00'), gerichte: [gericht('a', auf('grill')), gericht('b', auf('ofen200')), gericht('c', auf('pizzaofen'))] }];
    const plan = plane({ gaenge: drei, regeln: { ofenEbenen: 1, grillPlaetze: 1 } });
    expect(plan.ok).toBe(true);
    expect(vorheizzeilen(plan).map(([geraet, von, bis]) => [geraet, bis - von]).sort()).toEqual([['grill', 15], ['ofen', 15], ['pizzaofen', 20]]);
  });

  it('legt höchstens zwei Gerichte auf den Grill und eins in den Pizzaofen, und beides ist einstellbar', () => {
    const konflikt = (geraet) => ({ ok: false, bewiesen: true, konflikte: [{ regeln: [geraet] }] });
    const drei = (geraet) => zwei(auf(geraet), auf(geraet)).map((gang) => ({ ...gang, gerichte: [...gang.gerichte, gericht('c', auf(geraet))] }));
    const viele = { personen: 3 };
    expect(plane({ gaenge: zwei(auf('grill'), auf('grill')), regeln: viele }).ok).toBe(true);
    expect(plane({ gaenge: drei('grill'), regeln: viele })).toMatchObject(konflikt('grill'));
    expect(plane({ gaenge: drei('grill'), regeln: { ...viele, grillPlaetze: 3 } }).ok).toBe(true);
    expect(plane({ gaenge: zwei(auf('pizzaofen'), auf('pizzaofen')), regeln: viele })).toMatchObject(konflikt('pizzaofen'));
    expect(plane({ gaenge: zwei(auf('pizzaofen'), auf('pizzaofen')), regeln: { ...viele, pizzaofenPlaetze: 2 } }).ok).toBe(true);
  });

  it('heizt den Grill nur neu vor, wenn er inzwischen kalt ist', () => {
    const gaenge = (abstand) => [['v', 0], ['h', abstand]].map(([id, spaeter]) => (
      { id, art: 'hauptgang', tischMinuten: 0, beginn: uhr('19:00') + spaeter, gerichte: [gericht(id, auf('grill', 10, 0))] }));
    expect(vorheizzeilen(plane({ gaenge: gaenge(25) }))).toEqual([['grill', uhr('18:35'), uhr('18:50')]]);
    expect(vorheizzeilen(plane({ gaenge: gaenge(26) }))).toHaveLength(2);
    expect(vorheizzeilen(plane({ gaenge: gaenge(26), regeln: { grillVorheizMinuten: 16 } }))).toHaveLength(1);
    expect(vorheizzeilen(plane({ gaenge: gaenge(60), regeln: { grillVorheizMinuten: 0 } }))).toEqual([]);
  });

  it('rechnet das Vorheizen von Grill und Pizzaofen in Vorlauf und Nachtruhe ein', () => {
    const um = (geraet, beginn, mehr) => planeAblauf({ gaenge: abend(auf(geraet, 30, 0), { beginn: uhr(beginn) }), ...mehr });
    expect(um('pizzaofen', '20:00', { fruehestens: uhr('19:10') }).ok).toBe(true);
    expect(um('pizzaofen', '20:00', { fruehestens: uhr('19:11') })).toMatchObject({ ok: false, bewiesen: true, konflikte: [{ regeln: ['pizzaofen', 'vorlauf'] }] });
    expect(um('grill', '8:45').ok).toBe(true);
    expect(um('grill', '8:44')).toMatchObject({ ok: false, bewiesen: true });
  });

  it('nimmt vom Grill und legt zum Ruhen weg in einem Griff', () => {
    const steak = [ab('a', 'Grillen', 12, 'grill', [], 2), ab('b', 'In Folie ruhen', 5, 'ruht', ['a'], 5, { griffStart: 'herausnehmen' })];
    const plan = plane({ gaenge: abend(steak) });
    expect(griffe(plan, 'a', 'a').map(({ griff }) => griff)).toEqual(['einschieben', 'herausnehmen']);
    expect(griffe(plan, 'a', 'b')).toEqual([]);
  });

  it('hält beim Temperaturwechsel 10 Minuten Luft und 15 Minuten Vorheizen ein', () => {
    const wartet = [ab('a', 'Garen', 40, 'ofen180', [], 200)];
    const plan = plane({ gaenge: zwei(wartet, braten(220)) });
    expect(abschnitt(plan, 'b', 'a').von - abschnitt(plan, 'a', 'a').bis).toBeGreaterThanOrEqual(25);
    const vorheizen = plan.zeilen.filter((zeile) => zeile.art === 'vorheizen');
    expect(vorheizen.map(({ grad, von, bis }) => [grad, bis - von])).toEqual([[180, 15], [220, 15]]);
  });

  it('verlangt keinen Temperaturwechsel, den das Rezept selbst vorgibt', () => {
    const ente = [ab('a', 'Braten', 90, 'ofen160', [], 0), ab('b', 'Knusprig braten', 15, 'ofen220', ['a'], 5)];
    const plan = plane({ gaenge: abend(ente) });
    expect(plan.ok).toBe(true);
    expect(plan.zeilen.filter((zeile) => zeile.art === 'vorheizen')).toHaveLength(1);
  });

  it('macht zwischen 22 und 8 Uhr keine Handgriffe, am Abend selbst aber schon', () => {
    const spaet = plane({ gaenge: abend([ab('a', 'Anrichten', 10, 'hand', [], 0)], { beginn: uhr('22:30') }), regeln: { pufferAnteil: 0 } });
    expect(abschnitt(spaet, 'a', 'a')).toMatchObject({ von: uhr('22:20'), bis: uhr('22:30') });
    const frueh = planeAblauf({ gaenge: abend([ab('a', 'Anrichten', 10, 'hand', [], 0)], { beginn: uhr('8:05') }) });
    expect(frueh).toMatchObject({ ok: false, bewiesen: true, konflikte: [{ regeln: ['nacht'] }] });
    // Auch einschalten muss jemand: Backen ab 8:05 hieße Vorheizen ab 7:50.
    const backen = (beginn) => planeAblauf({ gaenge: abend([ab('a', 'Backen', 60, 'ofen180', [], 0)], { beginn }) });
    expect(backen(uhr('9:14'))).toMatchObject({ ok: false, bewiesen: true });
    expect(backen(uhr('9:15')).ok).toBe(true);
  });

  it('lässt am Tisch höchstens 5 Minuten Handarbeit je Abwesenheit zu', () => {
    const zweiGaenge = (minuten) => [
      { id: 'v', art: 'vorspeise', beginn: uhr('19:30'), gerichte: [gericht('v', [ab('a', 'Anrichten', 5, 'hand', [], 5)])] },
      { id: 'h', art: 'hauptgang', beginn: uhr('19:45'), gerichte: [gericht('h', [ab('a', 'Anrichten', minuten, 'hand', [], 0)])] },
    ];
    expect(plane({ gaenge: zweiGaenge(5) }).ok).toBe(true);
    expect(planeAblauf({ gaenge: zweiGaenge(6) })).toMatchObject({ ok: false, bewiesen: true, konflikte: [{ regeln: ['tisch'], tisch: ['v'], gerichte: [{ gericht: 'h' }] }] });
    expect(plane({ gaenge: zweiGaenge(6), regeln: { tischHaendeMinuten: 6 } }).ok).toBe(true);
    expect(plane({ gaenge: zweiGaenge(6).map((gang) => ({ ...gang, tischMinuten: 5 })) }).ok).toBe(true);
  });

  it('gibt einer Person nur eine Arbeit, zweien zwei', () => {
    const kochen = [ab('a', 'Rühren', 20, 'hand+herd', [], 2)];
    expect(planeAblauf({ gaenge: zwei(kochen, kochen) })).toMatchObject({ ok: false, bewiesen: true, konflikte: [{ regeln: ['haende'] }] });
    expect(plane({ gaenge: zwei(kochen, kochen), regeln: { personen: 2 } }).ok).toBe(true);
    expect(planeAblauf({ gaenge: zwei(kochen, kochen), regeln: { personen: 2, herdplatten: 1 } })).toMatchObject({ ok: false, konflikte: [{ regeln: ['herd'] }] });
  });

  it('behandelt „dauernd“ dabeibleiben wie Handarbeit', () => {
    const karamell = [ab('a', 'Karamell kochen', 8, 'herd', [], 0, { betreuung: 'dauernd' })];
    const ergebnis = planeAblauf({ gaenge: zwei(karamell, [ab('a', 'Rühren', 8, 'hand', [], 0)]) });
    expect(ergebnis).toMatchObject({ ok: false, konflikte: [{ regeln: ['haende'] }] });
  });
});

describe('Ausnahmen', () => {
  // Zwei Dinge sollen im selben Moment fertig sein; eins muss warten.
  const knapp = (mehr) => [{
    id: 'g', art: 'hauptgang', beginn: uhr('20:00'),
    gerichte: [gericht('a', [ab('a', 'Anrichten', 5, 'hand', [], 0, mehr)]), gericht('b', [ab('a', 'Anrichten', 5, 'hand', [], 0, mehr)])],
  }];

  it('überzieht das Warten höchstens 5 Minuten, mit Hinweis', () => {
    const plan = plane({ gaenge: knapp() });
    expect(hinweise(plan, 'warten')).toEqual([expect.objectContaining({ art: 'warten', minuten: 5, profil: 0 })]);
    expect(planeAblauf({ gaenge: knapp(), regeln: { warteToleranzMinuten: 4 } })).toMatchObject({ ok: false, bewiesen: true });
  });

  it('überzieht nie, wenn es um Lebensmittelsicherheit geht', () => {
    expect(planeAblauf({ gaenge: knapp({ empfindlich: ['ei'] }) })).toMatchObject({ ok: false, bewiesen: true });
  });

  it('ersetzt nur den ausgeschalteten Ofen durch Folie, nicht das Garen bei wenig Grad', () => {
    const mitRuhe = (wo) => [{
      id: 'g', art: 'hauptgang', beginn: uhr('20:00'),
      gerichte: [
        gericht('a', [ab('a', 'Braten', 30, 'ofen200', [], 0), ab('b', 'Ruhen', 20, wo, ['a'], 3)]),
        gericht('b', [ab('a', 'Backen', 45, 'ofen200', [], 5)]),
      ],
    }];
    expect(hinweise(plane({ gaenge: mitRuhe('ofenaus') }), 'folie')).toHaveLength(1);
    expect(planeAblauf({ gaenge: mitRuhe('ofen80') })).toMatchObject({ ok: false, bewiesen: true, konflikte: [{ regeln: ['ofen'] }] });
  });

  it('nutzt den ausgeschalteten Ofen, wenn er frei ist', () => {
    const plan = plane({ gaenge: abend([ab('a', 'Braten', 30, 'ofen200', [], 0), ab('b', 'Ruhen', 20, 'ofenaus', ['a'], 3)]) });
    expect(plan.hinweise).toEqual([]);
    expect(abschnitt(plan, 'a', 'b').ersatz).toBeUndefined();
  });
});

describe('Puffer', () => {
  const puffer = (plan) => Object.fromEntries(plan.zeilen.filter((zeile) => zeile.puffer !== undefined).map((zeile) => [`${zeile.gericht}.${zeile.abschnitt}`, zeile.puffer]));

  it('lässt nach jeder Handarbeit 30 % Luft, aufgerundet', () => {
    const profil = [ab('a', 'Schneiden', 20, 'hand', [], 30), ab('b', 'Köcheln', 30, 'herd', ['a'], 5), ab('c', 'Anrichten', 5, 'hand', ['b'], 5)];
    const plan = plane({ gaenge: abend(profil) });
    expect(puffer(plan)).toEqual({ 'a.a': 6, 'a.c': 2 });
    expect(abschnitt(plan, 'a', 'c').bis).toBe(uhr('19:58'));
    expect(abschnitt(plan, 'a', 'b').von - abschnitt(plan, 'a', 'a').bis).toBeGreaterThanOrEqual(6);
  });

  it('gibt im Testmenü allen Handarbeiten Luft außer der Sauce, für die keine Zeit ist', () => {
    const plan = planeAblauf({ gaenge: wildmenue() });
    expect(Object.entries(puffer(plan)).filter(([, minuten]) => minuten === 0).map(([wer]) => wer)).toEqual(['rehruecken.r6']);
  });

  it('nimmt nie einen Plan weg: Was keinen Puffer verträgt, bekommt keinen', () => {
    const ohneLuft = [ab('a', 'Braten', 30, 'ofen200', [], 0), ab('b', 'Ruhen', 12, 'ruht', ['a'], 0), ab('c', 'Sauce', 12, 'hand+herd', ['a'], 0)];
    const plan = plane({ gaenge: abend(ohneLuft), regeln: { warteToleranzMinuten: 0 } });
    expect(puffer(plan)).toEqual({ 'a.c': 0 });
  });

  it('lässt sich abschalten', () => {
    const plan = plane({ gaenge: wildmenue(), regeln: { pufferAnteil: 0 } });
    expect(Object.values(puffer(plan)).every((minuten) => minuten === 0)).toBe(true);
  });

  it('dehnt damit nie die Grenze der Lebensmittelsicherheit', () => {
    // Rohes Ei darf nicht stehen: Der Puffer danach wäre Wartezeit.
    const profil = [ab('a', 'Ei aufschlagen', 10, 'hand', [], 0, { empfindlich: ['ei'] }), ab('b', 'Backen', 30, 'ofen180', ['a'], 5)];
    expect(puffer(plane({ gaenge: abend(profil) }))).toEqual({ 'a.a': 0 });
  });
});

describe('Vorher zubereitet', () => {
  const profil = [ab('a', 'Creme kochen', 20, 'hand+herd', [], 60, { vorab: true }), ab('b', 'Anrichten', 5, 'hand', ['a'], 0)];
  const nurVorabend = (mehr) => ({
    gaenge: abend(profil, { gerichte: [{ ...gericht('a', profil), ...mehr }] }),
    // Den ganzen Tag über steht niemand in der Küche: Nachtruhe bis kurz vor dem Essen
    regeln: { nachtBis: uhr('19:50') },
  });

  it('nutzt „vorab“ nur, wenn es für das Gericht verlangt ist, und sagt, was kalt gestellt wird', () => {
    expect(planeAblauf(nurVorabend())).toMatchObject({ ok: false, bewiesen: true });
    const plan = plane(nurVorabend({ vorher: true }));
    expect(abschnitt(plan, 'a', 'a').bis).toBeLessThanOrEqual(uhr('22:00') - 1440);
    expect(hinweise(plan, 'kalt_stellen')).toEqual([expect.objectContaining({ gericht: 'a', abschnitt: 'a' })]);
    expect(regelnOhne(nurVorabend({ vorher: true }), plan, 'kalt_stellen')).toEqual(['warten']);
  });

  it('ändert nichts, wenn das Profil es nicht erlaubt', () => {
    const { gaenge, regeln } = nurVorabend({ vorher: true });
    gaenge[0].gerichte[0].abschnitte = profil.map((x) => ({ ...x, vorab: false }));
    expect(planeAblauf({ gaenge, regeln })).toMatchObject({ ok: false, bewiesen: true });
  });
});

describe('Verlinkte Rezepte', () => {
  const belegen = (id, rezepte, minuten = 10) => gericht(id, [ab('a', 'Belegen', minuten, 'hand', [], 5, { rezepte })]);
  const abends = (...gerichte) => [{ id: 'g', art: 'hauptgang', beginn: uhr('20:00'), gerichte }];
  const teig = (mehr = {}) => ({ ...gericht('teig', [ab('a', 'Kneten', 20, 'hand', [], 5), ab('b', 'Gehen lassen', 60, 'ruht', ['a'], 30)]), ...mehr });

  it('kocht beim Pizza-Abend Teig und Sauce einmal, vor allen drei Pizzen', () => {
    const verlinkt = pizzaRezepte();
    const plan = plane({ gaenge: pizzaabend({ runden: true }), verlinkt });
    expect(plan.ok).toBe(true);
    expect(plan.zeilen.filter((zeile) => zeile.art === 'abschnitt' && zeile.gang === null)).toHaveLength(9);
    const belegt = [['salame', 'p2'], ['burrata', 'p2'], ['formaggi', 'p3']].map(([sorte, id]) => abschnitt(plan, sorte, id).von);
    for (const [rezept, id] of [['pizzateig', 't5'], ['pizzasauce', 's2']]) expect(abschnitt(plan, rezept, id).bis).toBeLessThanOrEqual(Math.min(...belegt));
    // 20 Stunden im Kühlschrank: geknetet wird am Vortag, vor der Nachtruhe
    expect(abschnitt(plan, 'pizzateig', 't1').bis).toBeLessThanOrEqual(uhr('22:00') - 1440);
    expect(hinweise(plan, 'verlinktes_rezept')).toEqual([]);
  });

  it('nennt als Grund den Teig, und zwar nur einmal', () => {
    const { konflikte } = planeAblauf({ gaenge: pizzaabend({ runden: true }), verlinkt: pizzaRezepte(), fruehestens: uhr('9:00') });
    expect(konflikte.map(({ regeln, verlinkt }) => [regeln, verlinkt])).toEqual([[['vorlauf'], ['pizzateig']]]);
  });

  it('lässt den Hinweis stehen, wo ein Rezept keinen eigenen Ablauf hat, und plant nur, was jemand braucht', () => {
    const plan = plane({ gaenge: abends(belegen('a', ['teig', 'sauce'])), verlinkt: [teig(), { ...teig(), id: 'brot' }] });
    expect(hinweise(plan, 'verlinktes_rezept')).toEqual([expect.objectContaining({ gericht: 'a', rezept: 'sauce' })]);
    expect(new Set(plan.zeilen.map((zeile) => zeile.gericht))).toEqual(new Set(['a', 'teig']));
  });

  it('plant auch ein Rezept, das nur ein anderes verlinktes braucht', () => {
    const sauce = gericht('sauce', [ab('a', 'Einkochen', 15, 'hand+herd', [], 60, { rezepte: ['fond'] })]);
    const fond = gericht('fond', [ab('a', 'Ansetzen', 10, 'hand+herd', [], 0), ab('b', 'Köcheln', 120, 'herd', ['a'], 60)]);
    const plan = plane({ gaenge: abends(belegen('a', ['sauce'])), verlinkt: [sauce, fond] });
    expect(abschnitt(plan, 'fond', 'b').bis).toBeLessThanOrEqual(abschnitt(plan, 'sauce', 'a').von);
    expect(abschnitt(plan, 'sauce', 'a').bis).toBeLessThanOrEqual(abschnitt(plan, 'a', 'a').von);
  });

  it('hält die Wartezeit bis zum letzten Gericht ein, das es braucht', () => {
    // Der Teig hält 30 Minuten; das zweite Gericht braucht ihn eine Stunde später.
    const gaenge = [...abends(belegen('a', ['teig'])), { id: 'h', art: 'hauptgang', beginn: uhr('21:00'), gerichte: [belegen('b', ['teig'])] }];
    expect(planeAblauf({ gaenge, verlinkt: [teig()] })).toMatchObject({ ok: false, bewiesen: true, konflikte: [{ verlinkt: ['teig'] }] });
    expect(plane({ gaenge: [gaenge[0], { ...gaenge[1], beginn: uhr('20:25') }].map((gang) => ({ ...gang, tischMinuten: 0 })), verlinkt: [teig()] }).ok).toBe(true);
  });

  it('plant das volle Festmenü zu zweit samt Tatar, Karamell und Sirup', () => {
    const plan = plane({ gaenge: festmenue({ hauptgang: '21:30', dessert: '22:45' }), verlinkt: festRezepte(), regeln: { personen: 2 } });
    expect(plan.ok).toBe(true);
    expect(abschnitt(plan, 'karamell', 'a').bis).toBeLessThanOrEqual(abschnitt(plan, 'orangencreme', 'd5').von);
  });

  it('fängt früh genug an, wenn das verlinkte Rezept Tage braucht', () => {
    const tag = (id, nach) => ab(id, 'Ziehen lassen', 1440, 'ruht', nach, 60);
    const likoer = gericht('likoer', [ab('a', 'Ansetzen', 10, 'hand', [], 60), tag('b', ['a']), tag('c', ['b']), tag('d', ['c']), tag('e', ['d']), tag('f', ['e'])]);
    const plan = plane({ gaenge: abends(belegen('a', ['likoer'])), verlinkt: [likoer] });
    expect(abschnitt(plan, 'likoer', 'a').bis).toBeLessThanOrEqual(uhr('20:00') - 5 * 1440);
  });

  it('rechnet mit den Portionen des verlinkten Rezepts und warnt bei großer Menge', () => {
    const plan = plane({ gaenge: abends(belegen('a', ['teig'])), verlinkt: [teig({ portionen: 8 })] });
    const { von, bis } = abschnitt(plan, 'teig', 'a');
    expect(bis - von).toBe(32);
    expect(hinweise(plan, 'grosse_menge')).toEqual([{ art: 'grosse_menge', gang: null, gericht: 'teig', faktor: 2 }]);
  });

  it('gibt dem Ofen zwischen zwei Rezepten die Pause, die im selben Rezept entfällt', () => {
    const boden = gericht('boden', [ab('a', 'Boden backen', 20, 'ofen180', [], 120)]);
    const torte = gericht('torte', [ab('a', 'Überbacken', 10, 'ofen230', [], 5, { rezepte: ['boden'] })]);
    const plan = plane({ gaenge: abends(torte), verlinkt: [boden] });
    expect(abschnitt(plan, 'torte', 'a').von - abschnitt(plan, 'boden', 'a').bis).toBeGreaterThanOrEqual(25);
    expect(vorheizzeilen(plan)).toHaveLength(2);
  });

  it.each([
    ['doppelt', [teig(), teig()], { fehler: 'gericht_doppelt', gang: null }],
    ['ohne Profil', [{ id: 'teig' }], { fehler: 'profil_fehlt', gang: null, gericht: 'teig' }],
    ['im Kreis verlinkt', [teig({ abschnitte: [ab('a', 'Kneten', 5, 'hand', [], 5, { rezepte: ['teig'] })] })], { fehler: 'verlinkt_im_kreis', gang: 'g', gericht: 'a' }],
  ])('meldet ein Rezept %s', (_name, verlinkt, fehler) => {
    expect(planeAblauf({ gaenge: abends(belegen('a', ['teig'])), verlinkt })).toEqual({ ok: false, ...fehler });
    // Braucht es niemand, stört nur das doppelte.
    expect(planeAblauf({ gaenge: abends(belegen('a', [])), verlinkt }).ok).toBe(fehler.fehler !== 'gericht_doppelt');
  });
});

describe('Am Vortag kochen', () => {
  const amVortag = (...namen) => wildmenue().map((gang) => ({ ...gang, gerichte: gang.gerichte.map((x) => (namen.includes(x.id) ? { ...x, vortag: true } : x)) }));
  const vortag22 = uhr('22:00') - 1440;

  it('legt den Rotkohl auf den Vorabend und wärmt ihn am Tag des Essens auf', () => {
    const plan = plane({ gaenge: amVortag('rotkohl') });
    expect(plan.ok).toBe(true);
    for (const id of ['b1', 'b2', 'b3']) expect(abschnitt(plan, 'rotkohl', id).bis).toBeLessThanOrEqual(vortag22);
    expect(abschnitt(plan, 'rotkohl', 'b4').von).toBeGreaterThan(uhr('19:00'));
    expect(abschnitt(planeAblauf({ gaenge: wildmenue() }), 'rotkohl', 'b1').von).toBeGreaterThan(uhr('12:00'));
  });

  it('lässt kühlen, was über Nacht kühlen darf, aber keinen Handgriff in der Nacht', () => {
    const plan = plane({ gaenge: amVortag('creme-brulee', 'rotkohl') });
    expect(abschnitt(plan, 'creme-brulee', 'c4').bis).toBeGreaterThan(0);
    expect(abschnitt(plan, 'creme-brulee', 'c4').bis).toBeLessThanOrEqual(uhr('8:00'));
    // Der Tag des Essens beginnt deutlich später als ohne.
    const los = (x) => Math.min(...x.zeilen.filter((zeile) => zeile.von >= uhr('8:00')).map((zeile) => zeile.von));
    expect(los(plan) - los(planeAblauf({ gaenge: wildmenue() }))).toBeGreaterThan(90);
  });

  it('hält Vorgekochtes 36 Stunden, solange nichts Rohes darin steckt', () => {
    // Bis 14 Uhr am Vortag fertig, Essen um 20 Uhr: 29 Stunden im Kühlschrank
    const nachmittags = (empfindlich) => {
      const suppe = [ab('a', 'Kochen', 30, 'hand+herd', [], 30), ab('b', 'Fertigstellen', 10, 'hand', ['a'], 30, { vorab: true, empfindlich }), ab('c', 'Anrichten', 5, 'hand', ['b'], 5)];
      return planeAblauf({ gaenge: abend(suppe, { gerichte: [{ ...gericht('a', suppe), vortag: true }] }), regeln: { nachtVon: uhr('14:00') } });
    };
    expect(nachmittags([]).ok).toBe(true);
    expect(nachmittags(['sahne']).ok).toBe(true);
    expect(nachmittags(['ei'])).toMatchObject({ ok: false, bewiesen: true });
    expect(nachmittags(['hackfleisch'])).toMatchObject({ ok: false, bewiesen: true });
  });

  it('ändert nichts, wenn das Profil nichts Vorbereitbares kennt', () => {
    expect(planeAblauf({ gaenge: amVortag('faecherkartoffeln') })).toEqual(planeAblauf({ gaenge: wildmenue() }));
  });

  it('sagt am Tag des Essens, dass der Vortag vorbei ist', () => {
    const nurKohl = amVortag('rotkohl').map((gang) => ({ ...gang, gerichte: gang.gerichte.filter(({ id }) => id === 'rotkohl') }));
    expect(planeAblauf({ gaenge: nurKohl, fruehestens: uhr('9:00') })).toMatchObject({
      ok: false, bewiesen: true, konflikte: [{ regeln: ['vortag', 'vorlauf'], gerichte: [{ gericht: 'rotkohl' }] }],
    });
  });

  it('kocht auch ein verlinktes Rezept am Vortag, kalt gestellt und mit Hinweis', () => {
    const verlinkt = pizzaRezepte().map((rezept) => (rezept.id === 'pizzasauce' ? { ...rezept, vortag: true } : rezept));
    const plan = plane({ gaenge: pizzaabend({ runden: true }), verlinkt });
    expect(abschnitt(plan, 'pizzasauce', 's2').bis).toBeLessThanOrEqual(vortag22);
    expect(hinweise(plan, 'kalt_stellen')).toEqual([{ art: 'kalt_stellen', gang: null, gericht: 'pizzasauce', abschnitt: 's2', minuten: expect.any(Number) }]);
  });

  it('erinnert ans Aufwärmen, wenn das Rezept keinen Schritt dafür hat', () => {
    const eintopf = [ab('a', 'Schneiden', 15, 'hand', [], 30), ab('b', 'Köcheln', 60, 'herd', ['a'], 30, { vorab: true })];
    const plan = plane({ gaenge: abend(eintopf, { gerichte: [{ ...gericht('a', eintopf), vortag: true }] }) });
    expect(hinweise(plan, 'kalt_stellen')).toEqual([expect.objectContaining({ abschnitt: 'b', aufwaermen: true })]);
  });
});

describe('Was jemand selbst festlegt', () => {
  const salat = [ab('s1', 'Salat putzen', 15, 'hand', [], 900), ab('s2', 'Dressing rühren', 5, 'hand', [], 900), ab('s3', 'Anrichten', 5, 'hand', ['s1', 's2'], 5)];
  const mit = (mehr) => ({ gaenge: abend(salat), ...mehr });
  const fest = (id, zeit) => ({ fest: [{ gang: 'g', gericht: 'a', abschnitt: id, von: uhr(zeit) }] });
  const eigenes = (mehr, regeln) => mit({ ereignisse: [{ id: 'tisch', minuten: 20, ...mehr }], regeln });
  const ereignisse = (plan) => plan.zeilen.filter(({ art }) => art === 'ereignis');

  it('beginnt genau dann, auch nachts oder während des Essens, und der Rest richtet sich danach', () => {
    expect(abschnitt(plane(mit(fest('s1', '7:00'))), 'a', 's1').von).toBe(uhr('7:00'));
    const plan = plane(mit(fest('s3', '19:50')));
    expect(abschnitt(plan, 'a', 's3').von).toBe(uhr('19:50'));
    expect(abschnitt(plan, 'a', 's1').bis).toBeLessThanOrEqual(uhr('19:50'));
    const gaenge = [{ id: 'v', art: 'vorspeise', beginn: uhr('19:00'), gerichte: [gericht('b', [ab('t', 'Suppe erwärmen', 10, 'herd', [], 5)])] }, ...abend(salat)];
    expect(plane({ gaenge, ...fest('s1', '19:00') }).ok).toBe(true);
  });

  it('sagt ohne Begründung ab, wenn es so nicht geht: Ob es daran liegt, zeigt nur eine Rechnung ohne', () => {
    expect(planeAblauf(mit(fest('s1', '19:55')))).toEqual({ ok: false, bewiesen: true, konflikte: [] });
    expect(planeAblauf(eigenes({ von: uhr('19:45') }))).toMatchObject({ ok: false, konflikte: [] });
  });

  it('übergeht, was es im Profil nicht mehr gibt', () => {
    expect(plane(mit(fest('s9', '12:00')))).toEqual(plane(mit()));
    expect(plane(mit({ fest: [], ereignisse: [] }))).toEqual(plane(mit()));
  });

  it('legt ein Ereignis auf seine Uhrzeit oder sucht eine, so spät es geht', () => {
    expect(ereignisse(plane(eigenes({ von: uhr('18:00') })))).toEqual([{ art: 'ereignis', ereignis: 'tisch', von: uhr('18:00'), bis: uhr('18:20'), personen: 1 }]);
    const [{ bis }] = ereignisse(plane(eigenes({ bis: uhr('18:30') })));
    expect(bis).toBe(uhr('18:30'));
    // Ohne beides ist der letzte Gang das Ende
    expect(ereignisse(plane(eigenes({})))[0].bis).toBeLessThanOrEqual(uhr('20:00'));
  });

  it('bindet so viele Hände, wie es braucht', () => {
    const belegt = { von: uhr('19:25'), minuten: 30 };
    expect(plane(eigenes(belegt)).ok).toBe(true);
    const zuZweit = plane(eigenes({ ...belegt, personen: 2 }, { personen: 2 }));
    expect(ereignisse(zuZweit)).toEqual([expect.objectContaining({ von: uhr('19:25'), personen: 2 })]);
    for (const { von, bis, art } of zuZweit.zeilen) if (art === 'abschnitt') expect(von >= uhr('19:55') || bis <= uhr('19:25')).toBe(true);
    // Die Gäste kommen, dafür muss niemand etwas tun
    const gaeste = plane(eigenes({ ...belegt, personen: 0 }));
    expect(ereignisse(gaeste)).toEqual([expect.objectContaining({ von: uhr('19:25'), personen: 0 })]);
    expect(gaeste.zeilen.filter(({ art }) => art === 'abschnitt')).toEqual(plane(mit()).zeilen);
  });

  it('lässt sich kurz unterbrechen, wenn es das erlaubt', () => {
    const backen = [ab('b1', 'Backen', 30, 'ofen180', [], 60)];
    const eingabe = (unterbrechbar) => ({ gaenge: abend(backen), ereignisse: [{ id: 'tisch', minuten: 60, von: uhr('19:00'), unterbrechbar }], ...fest('b1', '18:50') });
    const plan = plane(eingabe(true));
    expect(plan.zeilen.find(({ art, wann }) => art === 'griff' && wann === 'ende')).toMatchObject({ von: uhr('19:19'), unterbricht: { ereignis: 'tisch' } });
    expect(ereignisse(plan)[0].bis).toBe(uhr('20:01'));
    expect(planeAblauf(eingabe(false)).ok).toBe(false);
  });
});

describe('Plan im Einzelnen', () => {
  it('legt, was allein läuft, so früh wie das Profil erlaubt', () => {
    const plan = plane({ gaenge: abend([ab('a', 'Rühren', 10, 'hand', [], 5), ab('b', 'Kühlen', 60, 'kalt', ['a'], 120), ab('c', 'Anrichten', 5, 'hand', ['b'], 0)]) });
    const ruehren = abschnitt(plan, 'a', 'a');
    expect(abschnitt(plan, 'a', 'b').von).toBe(ruehren.bis + ruehren.puffer);
  });

  it('rechnet Handarbeit auf die Portionen um, Ofenzeit nicht', () => {
    const profil = [ab('a', 'Schneiden', 20, 'hand', [], 30), ab('b', 'Backen', 40, 'ofen180', ['a'], 5)];
    const plan = plane({ gaenge: abend(profil, { gerichte: [gericht('a', profil, 8)] }) });
    const dauer = (id) => abschnitt(plan, 'a', id).bis - abschnitt(plan, 'a', id).von;
    expect([dauer('a'), dauer('b')]).toEqual([32, 40]);
  });

  it('sagt, bis wann ein verlinktes Rezept fertig sein muss', () => {
    const plan = plane({ gaenge: abend([ab('a', 'Belegen', 10, 'hand', [], 0, { rezepte: ['teig01'] })]), regeln: { pufferAnteil: 0 } });
    expect(hinweise(plan, 'verlinktes_rezept')).toEqual([{ art: 'verlinktes_rezept', gang: 'g', gericht: 'a', abschnitt: 'a', rezept: 'teig01', bis: uhr('19:50') }]);
  });

  it('kommt mit demselben Rezept in zwei Gängen zurecht', () => {
    const brot = [ab('a', 'Schneiden', 5, 'hand', [], 5)];
    const gaenge = [abend(brot)[0], { ...abend(brot)[0], id: 'spaeter', beginn: uhr('21:00') }];
    expect(plane({ gaenge }).zeilen).toHaveLength(2);
  });

  it('verändert die Eingabe nicht und liefert zweimal dasselbe', () => {
    const gaenge = wildmenue();
    const vorher = JSON.stringify(gaenge);
    expect(planeAblauf({ gaenge })).toEqual(planeAblauf({ gaenge }));
    expect(JSON.stringify(gaenge)).toBe(vorher);
  });
});

describe('Begründung', () => {
  it('sagt nicht wegen eines Gerichts ab, dem ein anderes hilft', () => {
    // Allein fehlt dem Risotto eine Minute. Nimmt man beim Anrichten den Reis vom Herd, dauert das Anrichten eine länger.
    const risotto = gericht('risotto', [ab('r1', 'Rühren', 20, 'hand+herd', [], 5), ab('r2', 'Ruhen', 5, 'ruht', ['r1'], 5), ab('r3', 'Anrichten', 10, 'hand', ['r2'], 5)]);
    const reis = gericht('reis', [ab('k', 'Reis kochen', 15, 'herd', [], 20)]);
    const mit = (...gerichte) => ({
      gaenge: [{ id: 'v', art: 'vorspeise', beginn: uhr('19:30'), gerichte: [] }, { id: 'h', art: 'hauptgang', beginn: uhr('20:16'), gerichte }],
      regeln: { pufferAnteil: 0 },
    });
    expect(plane(mit(risotto))).toMatchObject({ ok: false, bewiesen: true, konflikte: [{ regeln: ['tisch'] }] });
    const plan = plane(mit(risotto, reis));
    expect(plan.ok).toBe(true);
    expect(griffe(plan, 'reis', 'k').map(({ unterbricht }) => unterbricht?.abschnitt)).toContain('r3');
  });

  it('nennt mehrere Gründe, die nichts miteinander zu tun haben', () => {
    const gaenge = [
      { id: 'v', art: 'vorspeise', beginn: uhr('18:00'), gerichte: [gericht('a', [ab('a', 'Backen', 40, 'ofen180', [], 5)]), gericht('b', [ab('a', 'Backen', 40, 'ofen220', [], 5)])] },
      { id: 'd', art: 'dessert', beginn: uhr('21:00'), gerichte: [gericht('c', [ab('a', 'Kühlen', 800, 'kalt', [], 5)])] },
    ];
    const { konflikte } = planeAblauf({ gaenge, fruehestens: uhr('12:00') });
    expect(konflikte.map(({ regeln, gerichte }) => [regeln, gerichte.map((x) => x.gericht)])).toEqual([[['vorlauf'], ['c']], [['ofen'], ['a', 'b']]]);
  });

  it('erkennt Zeiten, die sich im Profil selbst widersprechen', () => {
    const profil = [ab('a', 'Braten', 30, 'ofen200', [], 0), ab('b', 'Ruhen', 10, 'ruht', ['a'], 2), ab('c', 'Sauce', 40, 'hand+herd', ['a'], 5)];
    expect(planeAblauf({ gaenge: abend(profil) }).konflikte).toEqual([{
      regeln: [], tisch: [], gerichte: [{ gang: 'g', gericht: 'a' }], verlinkt: [],
      abschnitte: [{ gang: 'g', gericht: 'a', abschnitt: 'a' }, { gang: 'g', gericht: 'a', abschnitt: 'b' }],
    }]);
  });
});

describe('Eingabe', () => {
  const gut = ab('a', 'Rühren', 10, 'hand', [], 5);
  it.each([
    ['ohne Gericht', [{ id: 'g', art: 'hauptgang', beginn: 1200, gerichte: [] }], { fehler: 'kein_gericht' }],
    ['ohne Uhrzeit', abend([gut], { beginn: undefined }), { fehler: 'uhrzeit_fehlt', gang: 'g' }],
    ['ohne Profil', abend(undefined), { fehler: 'profil_fehlt', gang: 'g', gericht: 'a' }],
    ['mit unbekanntem Vorgänger', abend([{ ...gut, nach: ['x'] }]), { fehler: 'profil_ungueltig', gang: 'g', gericht: 'a' }],
    ['mit einer Schleife', abend([{ ...gut, nach: ['b'] }, { ...gut, id: 'b', nach: ['a'] }]), { fehler: 'profil_ungueltig', gang: 'g', gericht: 'a' }],
    ['mit doppeltem Gericht', abend([gut], { gerichte: [gericht('a', [gut]), gericht('a', [gut])] }), { fehler: 'gericht_doppelt', gang: 'g' }],
    ['mit doppeltem Gang', [...abend([gut]), ...abend([gut])], { fehler: 'gang_doppelt' }],
  ])('%s', (_name, gaenge, fehler) => {
    expect(planeAblauf({ gaenge })).toEqual({ ok: false, ...fehler });
  });
});
