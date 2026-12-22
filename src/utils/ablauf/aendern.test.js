/** Einen fertigen Plan ändern (Kalender im Abendplaner): Was von Hand feststeht, gilt; der Rest bleibt, so gut es geht. */
import { aendereAblauf } from './aendern';
import { planeAblauf } from './planer';
import { pruefePlan } from './pruefer';
import { ab, gericht, uhr } from './__fixtures__/profil';
import { festmenue, festRezepte, wildmenue } from './__fixtures__/testmenues';

const gang = (id, art, zeit, gerichte) => ({ id, art, beginn: uhr(zeit), gerichte: Object.entries(gerichte).map(([name, abschnitte]) => gericht(name, abschnitte)) });
const wen = (kurz, gangId = 'g') => {
  const [name, abschnitt] = kurz.split('.');
  return { gang: gangId, gericht: name, abschnitt };
};
const zeile = (plan, kurz, art = 'abschnitt') => plan.zeilen.find((z) => z.art === art && `${z.gericht}.${z.abschnitt}` === kurz);
const plane = (eingabe) => {
  const plan = planeAblauf(eingabe);
  expect(plan.ok).toBe(true);
  return plan;
};
const aendere = (eingabe, bisher, optionen) => {
  const plan = aendereAblauf(eingabe, bisher, optionen);
  if (plan.ok) expect(pruefePlan({ ...eingabe, zeilen: plan.zeilen, hinweise: plan.hinweise })).toEqual([]);
  return plan;
};
/** Welche Schritte stehen im neuen Plan woanders, und um wie viele Minuten? */
const verschoben = (vorher, nachher) => Object.fromEntries(vorher.zeilen.filter(({ art }) => art === 'abschnitt')
  .map((z) => [`${z.gericht}.${z.abschnitt}`, zeile(nachher, `${z.gericht}.${z.abschnitt}`).von - z.von]).filter(([, minuten]) => minuten !== 0));

const salat = [ab('s1', 'Salat putzen', 15, 'hand', [], 600), ab('s2', 'Dressing rühren', 5, 'hand', [], 600), ab('s3', 'Anrichten', 5, 'hand', ['s1', 's2'], 5)];
const kuchen = [ab('k1', 'Teig rühren', 20, 'hand', [], 5), ab('k2', 'Backen', 40, 'ofen180', ['k1'], 600), ab('k3', 'Bestäuben', 5, 'hand', ['k2'], 60)];
const abend = (gerichte, mehr) => ({ gaenge: [gang('g', 'hauptgang', '20:00', gerichte)], ...mehr });

describe('Der Rest bleibt stehen', () => {
  const eingabe = { gaenge: festmenue({ hauptgang: '21:30', dessert: '22:45' }), verlinkt: festRezepte(), regeln: { personen: 2 } };
  const bisher = plane(eingabe);

  it('ändert nichts, wenn nichts zu ändern ist', () => {
    const { ok, ...plan } = aendere(eingabe, bisher);
    expect(ok).toBe(true);
    expect(verschoben(bisher, plan)).toEqual({});
    expect(plan.zeilen.filter(({ puffer }) => puffer).length).toBe(bisher.zeilen.filter(({ puffer }) => puffer).length);
  });

  it('verschiebt einen Schritt, für den Platz ist, und sonst nichts', () => {
    const plan = aendere({ ...eingabe, fest: [{ ...wen('orangencreme.d1', 'dessert'), von: uhr('11:00') }] }, bisher);
    expect(zeile(plan, 'orangencreme.d1').von).toBe(uhr('11:00'));
    expect(Object.keys(verschoben(bisher, plan))).toEqual(['orangencreme.d1']);
  });

  it('kommt mit dem Plan zurecht, wie er am Menü steht', () => {
    const neu = { ...eingabe, fest: [{ ...wen('suppe.s1', 'vorspeise'), von: uhr('17:00') }] };
    const gespeichert = { zeilen: bisher.zeilen.map(({ unterbricht, ...z }) => (unterbricht ? { ...z, zwischendurch: true } : z)), hinweise: bisher.hinweise };
    expect(aendere(neu, gespeichert)).toEqual(aendere(neu, bisher));
  });

  it('liefert zweimal dasselbe und verändert weder Eingabe noch Plan', () => {
    const neu = { ...eingabe, fest: [{ ...wen('suppe.s1', 'vorspeise'), von: uhr('15:00') }] };
    const vorher = JSON.stringify([neu, bisher]);
    expect(aendere(neu, bisher)).toEqual(aendere(neu, bisher));
    expect(JSON.stringify([neu, bisher])).toBe(vorher);
  });
});

describe('Ein unveränderter Plan bleibt auf die Minute stehen', () => {
  const starts = (plan) => plan.zeilen.filter(({ art }) => art === 'abschnitt').map((z) => [z.gericht, z.abschnitt, z.von]).sort();

  it.each([1, 2])('auch wenn ein Handgriff in den Puffer eines anderen Schritts fällt (%i in der Küche)', (personen) => {
    const eingabe = { gaenge: wildmenue(), regeln: { personen } };
    const bisher = plane(eingabe);
    const plan = aendere(eingabe, bisher);
    expect(starts(plan)).toEqual(starts(bisher));
  });

  it('und auch ein Ereignis, für das niemand gebraucht wird, verschiebt nichts', () => {
    for (const personen of [1, 2]) {
      const eingabe = { gaenge: wildmenue(), regeln: { personen } };
      const bisher = plane(eingabe);
      const ereignisse = [{ id: 'gaeste', minuten: 15, personen: 0, von: uhr('19:00'), bis: null, unterbrechbar: false }];
      const plan = aendere({ ...eingabe, ereignisse }, bisher);
      expect(starts(plan)).toEqual(starts(bisher));
      expect(plan.zeilen).toContainEqual(expect.objectContaining({ art: 'ereignis', ereignis: 'gaeste', von: uhr('19:00') }));
    }
  });
});

it('nimmt mit, was dazugehört: Wer morgens backt, rührt auch morgens', () => {
  const eingabe = abend({ kuchen, salat });
  const bisher = plane(eingabe);
  const plan = aendere({ ...eingabe, fest: [{ ...wen('kuchen.k2'), von: uhr('11:00') }] }, bisher);
  expect(zeile(plan, 'kuchen.k2').von).toBe(uhr('11:00'));
  expect(zeile(plan, 'kuchen.k1').bis).toBeLessThanOrEqual(uhr('11:00'));
  expect(zeile(plan, 'kuchen.k1').bis).toBeGreaterThan(uhr('10:45'));
  expect(Object.keys(verschoben(bisher, plan)).sort()).toEqual(['kuchen.k1', 'kuchen.k2']);
});

it('macht Platz, wo es eng ist, und rückt andere nur so weit wie nötig', () => {
  const eingabe = abend({ kuchen, salat });
  const bisher = plane(eingabe);
  const { von } = zeile(bisher, 'salat.s1');
  const plan = aendere({ ...eingabe, fest: [{ ...wen('salat.s2'), von }] }, bisher);
  expect(zeile(plan, 'salat.s2').von).toBe(von);
  const bewegt = verschoben(bisher, plan);
  expect(bewegt['salat.s1']).not.toBe(undefined);
  expect(Math.max(...Object.entries(bewegt).filter(([kurz]) => kurz !== 'salat.s2').map(([, minuten]) => Math.abs(minuten)))).toBeLessThanOrEqual(30);
});

it('sagt ab, wenn es nicht geht', () => {
  const eingabe = abend({ kuchen, salat });
  const bisher = plane(eingabe);
  expect(aendere({ ...eingabe, fest: [{ ...wen('salat.s1'), von: uhr('19:58') }] }, bisher)).toEqual({ ok: false });
  expect(aendere({ gaenge: [] }, bisher)).toMatchObject({ ok: false, fehler: 'kein_gericht' });
});

describe('Während gekocht wird', () => {
  const eingabe = { gaenge: wildmenue(), regeln: { personen: 2 } };
  const bisher = plane(eingabe);
  const jetzt = uhr('17:30');

  it('lässt Begonnenes stehen und legt nichts in die Vergangenheit', () => {
    const offen = bisher.zeilen.filter((z) => z.art === 'abschnitt' && z.von >= jetzt);
    let gezogen = 0;
    for (const z of offen) {
      const plan = aendere({ ...eingabe, fest: [{ gang: z.gang, gericht: z.gericht, abschnitt: z.abschnitt, von: z.von - 10 < jetzt ? jetzt : z.von - 10 }] }, bisher, { jetzt });
      if (!plan.ok) continue;
      gezogen++;
      for (const alt of bisher.zeilen.filter(({ art }) => art === 'abschnitt')) {
        const neu = zeile(plan, `${alt.gericht}.${alt.abschnitt}`);
        if (alt.von < jetzt) expect(neu.von).toBe(alt.von);
        else expect(neu.von).toBeGreaterThanOrEqual(jetzt);
      }
    }
    expect(gezogen).toBeGreaterThan(5);
  });

  it('eigene Ereignisse, die vorbei sind, stören dabei nicht und bleiben stehen', () => {
    const tisch = { id: 'tisch', minuten: 20, personen: 1, von: uhr('14:00'), bis: null, unterbrechbar: true };
    const gaeste = { id: 'gaeste', minuten: 15, personen: 0, von: uhr('17:20'), bis: null, unterbrechbar: false };
    const mit = { ...eingabe, ereignisse: [tisch, gaeste] };
    const vorher = aendere(mit, bisher);
    expect(vorher.ok).toBe(true);
    const offen = vorher.zeilen.filter((z) => z.art === 'abschnitt' && z.von >= jetzt + 10);
    const wohin = offen.map((z) => aendere({ ...mit, fest: [{ gang: z.gang, gericht: z.gericht, abschnitt: z.abschnitt, von: z.von - 5 }] }, vorher, { jetzt })).filter(({ ok }) => ok);
    expect(wohin.length).toBeGreaterThan(5);
    wohin.forEach((plan) => expect(plan.zeilen.filter(({ art }) => art === 'ereignis').map(({ ereignis, von }) => [ereignis, von])).toEqual([['tisch', tisch.von], ['gaeste', gaeste.von]]));
  });
});

describe('Aufwärmen', () => {
  const suppe = [ab('a1', 'Suppe kochen', 20, 'hand+herd', [], 5, { stufe: 'vortag', heissWeiter: true }), ab('a2', 'Anrichten', 5, 'hand', ['a1'], 5, { stufe: 'sofort' })];
  const eingabe = abend({ suppe }, { regeln: { pufferAnteil: 0 } });
  const mit = (von) => ({ ...eingabe, fest: [{ ...wen('suppe.a1'), von }] });

  it('kommt dazu, wenn etwas durch die neue Uhrzeit kalt wird, und fällt wieder weg', () => {
    const bisher = plane(eingabe);
    expect(zeile(bisher, 'suppe.a1', 'aufwaermen')).toBe(undefined);
    const mittags = aendere(mit(uhr('13:00')), bisher);
    expect(zeile(mittags, 'suppe.a1', 'aufwaermen')).toMatchObject({ bis: zeile(mittags, 'suppe.a2').von });
    expect(mittags.hinweise).toContainEqual(expect.objectContaining({ art: 'kalt_stellen', abschnitt: 'a1' }));
    const abends = aendere(mit(uhr('19:30')), mittags);
    expect(zeile(abends, 'suppe.a1', 'aufwaermen')).toBe(undefined);
    expect(zeile(abends, 'suppe.a2').von).toBe(zeile(bisher, 'suppe.a2').von);
  });
});

describe('Eigene Ereignisse', () => {
  const eingabe = abend({ kuchen, salat });
  const tisch = { id: 'tisch', minuten: 20, von: uhr('18:00'), bis: null, unterbrechbar: true };
  const ereignis = (plan) => plan.zeilen.filter(({ art }) => art === 'ereignis');

  it('bindet Hände: Was dort lag, rückt', () => {
    const bisher = plane(eingabe);
    const mitten = zeile(bisher, 'salat.s1').von + 5;
    const plan = aendere({ ...eingabe, ereignisse: [{ ...tisch, von: mitten }] }, bisher);
    expect(ereignis(plan)).toEqual([expect.objectContaining({ ereignis: 'tisch', von: mitten, personen: 1 })]);
    expect(Object.keys(verschoben(bisher, plan))).toContain('salat.s1');
  });

  it('bleibt liegen, wenn anderes verschoben wird; ohne feste Uhrzeit darf es rücken', () => {
    const mit = { ...eingabe, ereignisse: [{ ...tisch, von: null, bis: uhr('18:30') }] };
    const bisher = plane(mit);
    const [{ von }] = ereignis(bisher);
    const fern = aendere({ ...mit, fest: [{ ...wen('salat.s2'), von: uhr('12:00') }] }, bisher);
    expect(ereignis(fern)[0].von).toBe(von);
    const drauf = aendere({ ...mit, fest: [{ ...wen('salat.s2'), von }] }, bisher);
    expect(ereignis(drauf)[0].von).not.toBe(von);
    expect(ereignis(drauf)[0].bis).toBeLessThanOrEqual(uhr('18:30'));
  });

  it('gibt die Hände wieder frei, wenn es wegfällt', () => {
    const waehrend = { ...eingabe, ereignisse: [{ ...tisch, minuten: 60, von: uhr('17:30') }], fest: [{ ...wen('kuchen.k2'), von: uhr('17:00') }] };
    const bisher = plane(waehrend);
    expect(bisher.zeilen.filter((z) => z.unterbricht?.ereignis === 'tisch')).toHaveLength(1);
    const plan = aendere({ ...waehrend, ereignisse: [] }, bisher);
    expect(ereignis(plan)).toEqual([]);
    expect(plan.zeilen.filter((z) => z.unterbricht?.ereignis)).toEqual([]);
    expect(verschoben(bisher, plan)).toEqual({});
  });
});
