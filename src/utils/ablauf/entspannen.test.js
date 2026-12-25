/** Paket B: Der Planer lässt vor den Gängen Ruhe, bündelt das Schneiden und fängt spät an. Alles Wünsche, nie Grenzen. */
import { planeAblauf } from './planer';
import { planeMitFestem, verschiebe } from './verschieben';
import { pruefePlan } from './pruefer';
import { ab, gericht, uhr } from './__fixtures__/profil';

const kuehl = { stufe: 'kuehl' };
const sofort = { stufe: 'sofort' };
const schneide = (id, text, minuten, mehr = {}) => ab(id, text, minuten, 'hand', [], 5, { ...kuehl, schneiden: true, ...mehr });

/** Suppe um 18:30, Hauptgang mit Fisch und Salat um 19:30, Dessert um 21:00 Uhr */
const GERICHTE = {
  suppe: [schneide('s1', 'Kürbis würfeln', 20), ab('s2', 'Köcheln', 60, 'herd', ['s1'], 5, { stufe: 'vortag', heissWeiter: true }), ab('s3', 'Anrichten', 5, 'hand', ['s2'], 5, sofort)],
  fisch: [
    schneide('f1', 'Lachs in Stücke schneiden', 20, { empfindlich: ['fisch'] }), schneide('f2', 'Zucchini schneiden', 15),
    ab('f3', 'Alles braten', 20, 'hand+herd', ['f1', 'f2'], 5, sofort),
  ],
  salat: [schneide('b1', 'Radieschen schneiden', 15), ab('b2', 'Salat anrichten', 10, 'hand', ['b1'], 5, { stufe: 'bereit' })],
  obst: [schneide('o1', 'Obst schneiden', 20), ab('o2', 'Anrichten', 5, 'hand', ['o1'], 5, sofort)],
};
const abend = ({ regeln, gerichte = GERICHTE, vortag = [], ...mehr } = {}) => {
  const auf = (...ids) => ids.map((id) => ({ ...gericht(id, gerichte[id]), ...(vortag.includes(id) ? { vortag: true } : {}) }));
  return {
    gaenge: [
      { id: 'v', art: 'vorspeise', beginn: uhr('18:30'), gerichte: auf('suppe') },
      { id: 'h', art: 'hauptgang', beginn: uhr('19:30'), gerichte: auf('fisch', 'salat') },
      { id: 'd', art: 'dessert', beginn: uhr('21:00'), gerichte: auf('obst') },
    ],
    regeln: { personen: 2, ...regeln },
    ...mehr,
  };
};
const verstoesse = (eingabe, plan) => [...new Set(pruefePlan({ ...eingabe, zeilen: plan.zeilen, hinweise: plan.hinweise }).map(({ regel }) => regel))];
const plane = (eingabe) => {
  const plan = planeAblauf(eingabe);
  expect(plan.ok).toBe(true);
  expect(verstoesse(eingabe, plan)).toEqual([]);
  return plan;
};
const zeile = (plan, wen) => plan.zeilen.find((z) => z.art === 'abschnitt' && `${z.gericht}.${z.abschnitt}` === wen);
const frei = (z) => z.bis + (z.puffer ?? 0);
const amStueck = (plan) => plan.hinweise.filter(({ art }) => art === 'schneiden');
const namen = ({ schritte }) => schritte.map((x) => `${x.gericht}.${x.abschnitt}`);
const OHNE = { entspannt: false };
const SCHNITTE = ['suppe.s1', 'fisch.f1', 'fisch.f2', 'salat.b1', 'obst.o1'];

describe('Ruhe vor dem Gang', () => {
  it('was stehen darf, ist fertig, bevor der Gang davor serviert wird', () => {
    const plan = plane(abend());
    expect(frei(zeile(plan, 'salat.b2'))).toBeLessThanOrEqual(uhr('18:30'));
    expect(frei(zeile(plan, 'obst.o1'))).toBeLessThanOrEqual(uhr('19:30'));
    // So spät wie möglich läge er mitten in den letzten Handgriffen
    expect(zeile(plane(abend({ regeln: OHNE })), 'salat.b2').von).toBeGreaterThan(uhr('18:30'));
  });

  it('reicht die Zeit dafür nicht, wenigstens bevor das Heiße dieses Gangs beginnt', () => {
    // Dürfte der Salat nur 45 Minuten stehen, ginge es vor der Suppe nicht mehr.
    const plan = plane(abend({ regeln: { stufenMinuten: { bereit: 45 } } }));
    expect(zeile(plan, 'salat.b2').von).toBeGreaterThan(uhr('18:30'));
    expect(frei(zeile(plan, 'salat.b2'))).toBeLessThanOrEqual(zeile(plan, 'fisch.f3').von);
  });
});

describe('Schneiden am Stück', () => {
  it('ohne die Wünsche liegt der Fisch mitten darin', () => {
    expect(amStueck(plane(abend({ regeln: OHNE })))[0].ordnung).toBeUndefined();
  });

  it('liegt beieinander: erst was roh gegessen wird, dann was noch gart, roher Fisch zuletzt; der Plan sagt es', () => {
    const plan = plane(abend());
    const [hinweis, ...weitere] = amStueck(plan);
    expect(weitere).toEqual([]);
    expect(hinweis.ordnung).toBe('nach_art');
    expect(namen(hinweis).sort()).toEqual([...SCHNITTE].sort());
    expect(hinweis.schritte.map(({ klasse }) => klasse)).toEqual(['frisch', 'frisch', 'garen', 'garen', 'roh']);
    const alle = SCHNITTE.map((wen) => zeile(plan, wen));
    expect([hinweis.von, hinweis.bis]).toEqual([Math.min(...alle.map(({ von }) => von)), Math.max(...alle.map(({ bis }) => bis))]);
    // 90 Minuten Arbeit und Puffer zu zweit, mit etwas Spiel
    expect(hinweis.bis - hinweis.von).toBeLessThanOrEqual(75);
  });

  it('die Reihenfolge fällt weg, wenn der Tag dafür früher beginnen müsste', () => {
    // Das Fleisch muss vor allem anderen klein sein, sonst wird das Gulasch nicht gar.
    const gulasch = [
      schneide('f1', 'Fleisch würfeln', 20, { empfindlich: ['fleisch'] }), schneide('f2', 'Zwiebeln schneiden', 15), ab('f3', 'Anbraten', 15, 'hand+herd', ['f1', 'f2'], 5, sofort),
      ab('f4', 'Schmoren', 90, 'herd', ['f3'], 5, { stufe: 'vortag', heissWeiter: true }), ab('f5', 'Abschmecken', 5, 'hand', ['f4'], 5, sofort),
    ];
    const gerichte = { ...GERICHTE, fisch: gulasch };
    const plan = plane(abend({ gerichte }));
    const [hinweis] = amStueck(plan);
    expect(hinweis.ordnung).toBeUndefined();
    expect(hinweis.bis - hinweis.von).toBeLessThanOrEqual(75);
    expect(plan.zeilen[0].von).toBeGreaterThanOrEqual(plane(abend({ gerichte, regeln: OHNE })).zeilen[0].von);
  });

  it('nicht dabei: was vorher kochen muss, was nicht liegen darf und was nur gerührt wird', () => {
    const gerichte = {
      ...GERICHTE,
      obst: [
        ...GERICHTE.obst.slice(0, 1), ab('o2', 'Biskuit backen', 20, 'ofen180', [], 5, kuehl), schneide('o3', 'Biskuit schneiden', 5, { nach: ['o2'] }),
        ab('o4', 'Creme rühren', 10, 'hand', [], 5, kuehl), schneide('o5', 'Minze schneiden', 3, sofort), ab('o6', 'Anrichten', 5, 'hand', ['o1', 'o3', 'o4', 'o5'], 5, sofort),
      ],
    };
    const [hinweis] = amStueck(plane(abend({ gerichte })));
    expect(namen(hinweis).sort()).toEqual([...SCHNITTE].sort());
  });

  it('ohne `schneiden` im Profil verspricht der Plan nichts', () => {
    const gerichte = Object.fromEntries(Object.entries(GERICHTE).map(([id, abschnitte]) => [id, abschnitte.map((x) => ({ ...x, schneiden: false }))]));
    expect(amStueck(plane(abend({ gerichte })))).toEqual([]);
  });

  it('am Vortag gibt es einen eigenen Block, und von sich aus legt der Planer nichts dorthin', () => {
    const haelt = { stufe: 'vortag' };
    const gerichte = { ...GERICHTE, suppe: [schneide('s1', 'Kürbis würfeln', 20, haelt), schneide('s0', 'Sellerie würfeln', 10, haelt), ...GERICHTE.suppe.slice(1).map((x) => (x.id === 's2' ? { ...x, nach: ['s0', 's1'] } : x))] };
    const plan = plane(abend({ gerichte, vortag: ['suppe'] }));
    const [gestern, heute] = amStueck(plan);
    expect([gestern.von < 0, namen(gestern).sort()]).toEqual([true, ['suppe.s0', 'suppe.s1']]);
    expect([heute.von > 0, namen(heute).sort()]).toEqual([true, SCHNITTE.filter((x) => x !== 'suppe.s1').sort()]);
    expect(plane(abend({ gerichte })).zeilen.every(({ von }) => von > 0)).toBe(true);
  });
});

describe('spät anfangen', () => {
  it('beginnt später, wenn alles andere aufgeht, und nie früher', () => {
    const beginn = (regeln) => plane(abend({ regeln })).zeilen[0].von;
    expect(beginn({})).toBeGreaterThan(beginn(OHNE));
    for (const personen of [1, 2]) expect(beginn({ personen })).toBeGreaterThanOrEqual(beginn({ personen, ...OHNE }));
  });

  it('„Vorarbeit fertig“ geht vor', () => {
    const fertig = { art: 'vorarbeit_fertig', bis: uhr('17:30') };
    expect(plane(abend({ regeln: OHNE })).hinweise).toContainEqual(fertig);
    expect(plane(abend()).hinweise).toContainEqual(fertig);
  });
});

describe('was von Hand feststeht', () => {
  const fest = [{ gang: 'd', gericht: 'obst', abschnitt: 'o1', von: uhr('12:00') }];

  it('bleibt, wo es ist, und zieht den Block nicht mit', () => {
    const plan = plane(abend({ fest }));
    expect(zeile(plan, 'obst.o1').von).toBe(uhr('12:00'));
    const [hinweis] = amStueck(plan);
    expect(namen(hinweis)).not.toContain('obst.o1');
    expect(hinweis.von).toBeGreaterThan(uhr('14:00'));
  });

  it('liegt es im Block, gehört es dazu', () => {
    const { von } = zeile(plane(abend()), 'obst.o1');
    const [hinweis] = amStueck(plane(abend({ fest: [{ ...fest[0], von }] })));
    expect(namen(hinweis).sort()).toEqual([...SCHNITTE].sort());
  });

  it('nach dem Verschieben im Kalender gilt der Hinweis nur noch für den Rest', () => {
    const eingabe = abend();
    const plan = plane(eingabe);
    const wen = { gang: 'd', gericht: 'obst', abschnitt: 'o1' };
    const { ok, fest: neu, zeilen, hinweise } = verschiebe(eingabe, plan, wen, uhr('12:00'));
    expect(ok).toBe(true);
    const geaendert = { ...eingabe, fest: neu };
    expect(verstoesse(geaendert, { zeilen, hinweise })).toEqual([]);
    expect(namen(amStueck({ hinweise })[0])).not.toContain('obst.o1');
    // „Neu berechnen“ lässt es dort und bildet den Rest wieder als Block
    const wieder = planeMitFestem(geaendert);
    expect(zeile(wieder, 'obst.o1').von).toBe(uhr('12:00'));
    expect(namen(amStueck(wieder)[0]).sort()).toEqual(SCHNITTE.filter((x) => x !== 'obst.o1').sort());
  });
});

describe('Der Prüfer glaubt den Hinweis nur, wenn er stimmt', () => {
  const eingabe = abend();
  const plan = planeAblauf(eingabe);
  const geaendert = (aendern) => {
    const kopie = JSON.parse(JSON.stringify(plan));
    aendern(kopie.hinweise.find(({ art }) => art === 'schneiden'), kopie);
    return verstoesse(eingabe, kopie);
  };

  it.each([
    ['ein Schritt fehlt in der Liste', (h) => { h.schritte.pop(); }],
    ['ein Schritt steht doppelt darin', (h) => { h.schritte.push(h.schritte[0]); }],
    ['ein Schritt schneidet nichts', (h) => { h.schritte.push({ gang: 'h', gericht: 'salat', abschnitt: 'b2', klasse: 'frisch' }); }],
    ['roher Fisch als Rohkost', (h) => { h.schritte.find(({ klasse }) => klasse === 'roh').klasse = 'frisch'; }],
    ['falscher Beginn', (h) => { h.von -= 5; }],
    ['falsches Ende', (h) => { h.bis += 5; }],
    ['unbekannte Reihenfolge', (h) => { h.ordnung = 'nach_laune'; }],
    ['zweimal derselbe Tag', (h, p) => { p.hinweise.push(h); }],
  ])('%s', (_was, aendern) => {
    expect(geaendert(aendern)).toEqual(['schneiden']);
  });

  it('eine falsche Reihenfolge und ein auseinandergezogener Block fallen auf; ohne den Hinweis ist derselbe Plan gültig', () => {
    const verschoben = (wen, von) => (h, p) => {
      const z = zeile(p, wen);
      Object.assign(z, { von, bis: von + z.bis - z.von });
      h.von = Math.min(...SCHNITTE.map((x) => zeile(p, x).von));
      h.bis = Math.max(...SCHNITTE.map((x) => zeile(p, x).bis));
    };
    const vorDemBlock = amStueck(plan)[0].von - 30;
    expect(geaendert(verschoben('fisch.f1', vorDemBlock))).toEqual(['schneiden']);
    expect(geaendert(verschoben('obst.o1', uhr('10:00')))).toEqual(['schneiden']);
    expect(geaendert((h, p) => { verschoben('obst.o1', uhr('10:00'))(h, p); p.hinweise.splice(p.hinweise.indexOf(h), 1); })).toEqual([]);
  });
});
