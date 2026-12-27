/** Eigene Uhrzeiten und Ereignisse im Plan (Kalender im Abendplaner): lesen, an den Planer geben, in einen neuen Plan mitnehmen. */
import { ereignisseFuerPlaner, haltVergangenes, liesEigenes, nimmMit, ohnePlatz } from './eigenes';
import { ab, uhr } from './__fixtures__/profil';

const tisch = { id: 'x1', name: 'Tisch decken', minuten: 20, personen: 1, von: null, bis: uhr('18:30'), unterbrechbar: true };
const gaeste = { id: 'x2', name: 'Gäste kommen', minuten: 15, personen: 0, von: uhr('18:45'), bis: null, unterbrechbar: false };

describe('liesEigenes', () => {
  it('liest einen Plan ohne diese Felder als leer', () => {
    [undefined, null, {}, { fest: 'x', dauern: 'x', ereignisse: null, wer: 'x', vortag: 'x' }].forEach((ablauf) => {
      expect(liesEigenes(ablauf)).toEqual({ fest: [], dauern: [], ereignisse: [], wer: {}, vortag: [] });
    });
  });

  it('liest, woran eine Aufgabe hängt, und dann gilt keine Uhrzeit', () => {
    const lies = (bezug) => liesEigenes({ ereignisse: [{ ...tisch, von: 900, bezug }] }).ereignisse[0];
    const frei = { ...tisch, von: null, bis: null };
    expect(lies({ lage: 'vor', gang: 'g1', abstand: 10, neu: 1 })).toEqual({ ...frei, bezug: { lage: 'vor', gang: 'g1', abstand: 10 } });
    expect(lies({ lage: 'nach', ereignis: 'x2', abstand: -5 })).toEqual({ ...frei, bezug: { lage: 'nach', ereignis: 'x2', abstand: 0 } });
    expect(lies({ lage: 'nach', gericht: 'fond', abschnitt: 'f1' })).toEqual({ ...frei, bezug: { lage: 'nach', gang: null, gericht: 'fond', abschnitt: 'f1', abstand: 0 } });
    [null, 'g1', {}, { lage: 'waehrend', gang: 'g1' }, { lage: 'vor' }, { lage: 'vor', gericht: 'fond' }].forEach((bezug) => expect(lies(bezug)).toEqual({ ...tisch, von: 900 }));
    // Nach dem Kochbeginn kann nichts liegen
    expect(lies({ lage: 'vor', kochbeginn: true, abstand: 5, gang: 'g1' })).toEqual({ ...frei, bezug: { lage: 'vor', kochbeginn: true, abstand: 5 } });
    [{ lage: 'nach', kochbeginn: true }, { lage: 'vor', kochbeginn: 'ja' }].forEach((bezug) => expect(lies(bezug)).toEqual({ ...tisch, von: 900 }));
  });

  it('merkt sich, welche Aufgabe die App selbst angelegt hat', () => {
    const lies = (automatisch) => liesEigenes({ ereignisse: [{ ...tisch, automatisch }] }).ereignisse[0];
    expect(lies(true)).toEqual({ ...tisch, automatisch: true });
    [undefined, false, 'ja'].forEach((wert) => expect(lies(wert)).toEqual(tisch));
  });

  it('lässt weg, womit der Planer nichts anfangen kann, und ergänzt, was fehlt', () => {
    const fest = [{ gang: 'g1', gericht: 'suppe', abschnitt: 's1', von: 1000 }, { gang: 'g1', gericht: 'suppe', abschnitt: 's2' }, null];
    const ereignisse = [tisch, { id: 'x3', minuten: 10, personen: 7, von: 900 }, { id: 'x4', minuten: 0 }, { id: 'x5', minuten: 5000 }, { minuten: 10 }];
    const dauer = (minuten) => ({ gang: 'g1', gericht: 'suppe', abschnitt: 's1', minuten });
    expect(liesEigenes({ fest, dauern: [dauer(25), dauer(0), dauer(1441), dauer('30'), dauer(7.5), { minuten: 5 }, null], ereignisse, vortag: ['suppe', 3, null] })).toEqual({
      fest: [fest[0]],
      dauern: [dauer(25)],
      ereignisse: [tisch, { id: 'x3', name: '', minuten: 10, personen: 1, von: 900, bis: null, unterbrechbar: false }],
      wer: {},
      vortag: ['suppe'],
    });
  });
});

describe('Ereignisse für den Planer', () => {
  it('bindet allein auch ein Ereignis für beide nur eine Person; der Name bleibt draußen', () => {
    const beide = { ...tisch, personen: 2 };
    expect(ereignisseFuerPlaner([beide, gaeste], 1)).toEqual([
      { id: 'x1', minuten: 20, personen: 1, von: null, bis: uhr('18:30'), unterbrechbar: true },
      { id: 'x2', minuten: 15, personen: 0, von: uhr('18:45'), bis: null, unterbrechbar: false },
    ]);
    expect(ereignisseFuerPlaner([beide], 2)[0].personen).toBe(2);
  });

  it('nennt, wofür im Plan kein Platz ist', () => {
    expect(ohnePlatz({ ereignisse: [tisch, gaeste], zeilen: [{ art: 'ereignis', ereignis: 'x2', von: 1125, bis: 1140 }] })).toEqual([tisch]);
    expect(ohnePlatz({ zeilen: [] })).toEqual([]);
  });

  it('was in einer Lücke lag und vorbei ist, sucht beim neuen Berechnen keine neue', () => {
    const plan = { zeilen: [{ art: 'ereignis', ereignis: 'x1', von: 1080, bis: 1100 }] };
    expect(haltVergangenes([tisch, gaeste], plan, 1100)).toEqual([{ ...tisch, von: 1080 }, gaeste]);
    expect(haltVergangenes([tisch], plan, 1099)).toEqual([tisch]);
    expect(haltVergangenes([tisch], plan, null)).toEqual([tisch]);
    expect(haltVergangenes([tisch], null, 1100)).toEqual([tisch]);
    // Vorbei ist sie, auch wenn der Gang danach noch einmal später kommt
    expect(haltVergangenes([{ ...tisch, bis: null, bezug: { lage: 'vor', gang: 'g1', abstand: 0 } }], plan, 1100)).toEqual([{ ...tisch, bis: null, von: 1080 }]);
  });

  it('fiel das Kochen aus, kommt auch die Mise en Place noch einmal', () => {
    const mise = { ...tisch, id: 'mise', bis: null, bezug: { lage: 'vor', abstand: 0, kochbeginn: true } };
    const vorbei = (von) => ({ ...tisch, id: 'mise', bis: null, von });
    const plan = (miseUm, kochenUm) => ({
      gaenge: [{ id: 'g1', beginn: 1140 }],
      zeilen: [{ art: 'ereignis', ereignis: 'mise', von: miseUm, bis: miseUm + 20 }, { art: 'abschnitt', gang: 'g1', gericht: 'suppe', abschnitt: 's1', von: kochenUm, bis: kochenUm + 30, puffer: 0 }],
    });
    const halte = (seiner, jetzt, stand) => haltVergangenes([mise], seiner, jetzt, stand)[0];
    // Heute: Wer schon kocht, hat sie hinter sich; wer erst jetzt anfängt, noch nicht
    expect(halte(plan(1000, 1020), 1030)).toEqual(vorbei(1000));
    expect(halte(plan(1000, 1020), 1030, { vonVorn: true })).toEqual(mise);
    expect(halte(plan(1000, 1020), 1010, { vonVorn: false })).toEqual(mise); // sie läuft noch
    // Am Vortag: Es zählt nur, ob dort etwas fertig wurde
    const gestern = plan(1000 - 1440, 1020 - 1440);
    expect(halte(gestern, 600, { vonVorn: true })).toEqual(vorbei(-440));
    expect(halte(gestern, 600, { vortagGetan: false })).toEqual(mise);
    // Für heute schon gestern bereitgestellt: Das bleibt getan
    expect(halte(plan(1000 - 1440, 1020), 1030, { vonVorn: true, vortagGetan: false })).toEqual(vorbei(-440));
  });
});

describe('nimmMit', () => {
  const gang = (id, name, ...gerichte) => ({ id, name, gerichte: gerichte.map((gericht) => ({ rezept: { id: gericht } })) });
  const profil = (...abschnitte) => ({ abschnitte });
  const profile = new Map([
    ['suppe', profil(ab('s1', 'Schneiden', 10, 'hand', [], 60))],
    ['reh', profil(ab('r1', 'Würzen', 10, 'hand', [], 60))],
    ['fond', profil(ab('f1', 'Auskochen', 60, 'herd', [], 60))],
  ]);
  const text = (de) => ({ kurz: { de, en: de, fr: de } });
  const vorher = {
    gaenge: [{ id: 'g1', name: 'Vorspeise' }, { id: 'g2', name: 'Hauptspeise' }],
    rezepte: { suppe: { abschnitte: { s1: text('Schneiden') } }, reh: { abschnitte: { r1: text('Würzen') } }, fond: { abschnitte: { f1: text('Auskochen') } } },
    fest: [{ gang: 'g1', gericht: 'suppe', abschnitt: 's1', von: 1000 }, { gang: 'g2', gericht: 'reh', abschnitt: 'r1', von: 1100 }, { gang: null, gericht: 'fond', abschnitt: 'f1', von: 900 }],
    ereignisse: [tisch],
    wer: { 'g1|suppe|s1': { person: 1, wunsch: 2 }, 'g2|reh|r1': { person: 0 }, 'e|x1': { person: 1, wunsch: 1 } },
  };

  it('behält alles, wenn sich am Menü nichts ändert; wer was macht, nur auf Wunsch', () => {
    const gaenge = [gang('g1', 'Vorspeise', 'suppe'), gang('g2', 'Hauptspeise', 'reh')];
    expect(nimmMit(vorher, gaenge, profile)).toEqual({
      fest: vorher.fest, dauern: [], ereignisse: [tisch], verloren: [], bezugWeg: [], vortag: [], amVortag: [], wer: { 'g1|suppe|s1': { person: 1, wunsch: 2 }, 'e|x1': { person: 1, wunsch: 1 } },
    });
  });

  it('folgt einem Gang, der im Menü weiter hinten steht', () => {
    const gaenge = [gang('g1', 'Gruß aus der Küche'), gang('g2', 'Vorspeise ', 'suppe'), gang('g3', 'Hauptspeise', 'reh')];
    const { fest, wer } = nimmMit(vorher, gaenge, profile);
    expect(fest.map((x) => [x.gang, x.gericht])).toEqual([['g2', 'suppe'], ['g3', 'reh'], [null, 'fond']]);
    expect(Object.keys(wer)).toEqual(['g2|suppe|s1', 'e|x1']);
  });

  it('folgt einem Gericht in einen anderen Gang und vergisst eines, das nicht mehr im Menü steht', () => {
    const { fest, verloren } = nimmMit(vorher, [gang('g1', 'Alles zusammen', 'suppe')], new Map([['suppe', profile.get('suppe')]]));
    expect(fest).toEqual([{ gang: 'g1', gericht: 'suppe', abschnitt: 's1', von: 1000 }]);
    expect(verloren).toEqual([]);
  });

  it('gibt eine Uhrzeit auf, wenn der Schritt nach einer neuen Schätzung anders heißt', () => {
    const neu = new Map([...profile, ['suppe', profil(ab('s1', 'Waschen', 10, 'hand', [], 60))]]);
    const { fest, verloren } = nimmMit(vorher, [gang('g1', 'Vorspeise', 'suppe'), gang('g2', 'Hauptspeise', 'reh')], neu);
    expect(fest.map(({ gericht }) => gericht)).toEqual(['reh', 'fond']);
    expect(verloren).toEqual([vorher.fest[0]]);
  });

  it('ohne bisherigen Plan ist nichts mitzunehmen', () => {
    expect(nimmMit(null, [gang('g1', 'Vorspeise', 'suppe')], profile)).toEqual({ fest: [], dauern: [], ereignisse: [], wer: {}, vortag: [], amVortag: [], verloren: [], bezugWeg: [] });
  });

  describe('Aufgaben, die an etwas hängen', () => {
    const an = (bezug, id = 'x1') => ({ ...tisch, id, bis: null, bezug: { lage: 'vor', abstand: 10, ...bezug } });
    const mit = (...ereignisse) => ({ ...vorher, ereignisse, zeilen: [{ art: 'ereignis', ereignis: 'x1', von: 1090, bis: 1110 }] });
    const vorspeise = gang('g1', 'Vorspeise', 'suppe');
    const hauptspeise = gang('g2', 'Hauptspeise', 'reh');
    const nimm = (aufgabe, gaenge, optionen) => nimmMit(mit(aufgabe, ...(aufgabe.bezug.ereignis === 'x2' ? [gaeste] : [])), gaenge, optionen?.profile ?? profile);

    it('gehen mit dem Gang, wenn die Gänge anders sortiert sind', () => {
      expect(nimm(an({ gang: 'g1' }), [hauptspeise, vorspeise].map((x, i) => ({ ...x, id: `g${i + 1}` }))).ereignisse).toEqual([an({ gang: 'g2' })]);
    });

    it('bleiben am Gang, wenn er anders heißt, aber noch ein Gericht von damals hat', () => {
      const gaenge = [{ ...vorspeise, name: 'Suppe' }, hauptspeise];
      const alt = { ...mit(an({ gang: 'g1' })), gaenge: [{ id: 'g1', name: 'Vorspeise', gerichte: ['suppe'] }] };
      expect(nimmMit(alt, gaenge, profile)).toMatchObject({ ereignisse: [an({ gang: 'g1' })], bezugWeg: [] });
      expect(nimmMit({ ...alt, gaenge: [{ id: 'g1', name: 'Vorspeise', gerichte: ['salat'] }] }, gaenge, profile).bezugWeg).toEqual(['x1']);
    });

    it('gehen mit dem Schritt in einen anderen Gang', () => {
      const bezug = { gang: 'g1', gericht: 'suppe', abschnitt: 's1' };
      expect(nimm(an(bezug), [gang('g1', 'Hauptspeise', 'reh', 'suppe')]).ereignisse).toEqual([an(bezug)]);
      expect(nimm(an({ gang: null, gericht: 'fond', abschnitt: 'f1' }), [vorspeise]).ereignisse).toEqual([an({ gang: null, gericht: 'fond', abschnitt: 'f1' })]);
    });

    it('bleiben auf ihrer letzten Uhrzeit, wenn es das nicht mehr gibt', () => {
      const allein = { bezugWeg: ['x1'], ereignisse: [{ ...tisch, bis: null, von: 1090 }] };
      expect(nimm(an({ gang: 'g1' }), [hauptspeise])).toMatchObject(allein);
      expect(nimm(an({ gang: 'g1', gericht: 'suppe', abschnitt: 's1' }), [hauptspeise])).toMatchObject(allein);
      const anders = new Map([...profile, ['suppe', profil(ab('s1', 'Anbraten', 10, 'hand', [], 60))]]);
      expect(nimm(an({ gang: 'g1', gericht: 'suppe', abschnitt: 's1' }), [vorspeise], { profile: anders })).toMatchObject(allein);
      expect(nimm(an({ ereignis: 'weg' }), [vorspeise])).toMatchObject(allein);
      expect(nimm(an({ ereignis: 'weg' }), [vorspeise]).ereignisse[0].bezug).toBeUndefined();
    });

    it('bleiben am Kochbeginn, egal was am Menü anders ist', () => {
      const mise = an({ kochbeginn: true });
      expect(nimm(mise, [gang('g1', 'Dessert', 'eis')], { profile: new Map() })).toMatchObject({ ereignisse: [mise], bezugWeg: [] });
    });

    it('bleiben an der anderen Aufgabe', () => {
      expect(nimm(an({ ereignis: 'x2' }), [vorspeise])).toMatchObject({ ereignisse: [an({ ereignis: 'x2' }), gaeste], bezugWeg: [] });
    });
  });

  describe('Eigene Dauern', () => {
    const wieLang = (g, gericht, abschnitt, minuten) => ({ gang: g, gericht, abschnitt, minuten });
    const mitDauern = {
      ...vorher,
      rezepte: Object.fromEntries(Object.entries(vorher.rezepte).map(([id, rezept]) => [id, { ...rezept, portionen: 4 }])),
      fest: [],
      dauern: [wieLang('g1', 'suppe', 's1', 20), wieLang(null, 'fond', 'f1', 90)],
    };
    const mitPortionen = (portionen) => [gang('g1', 'Gruß aus der Küche'), { id: 'g2', name: 'Vorspeise', gerichte: [{ rezept: { id: 'suppe' }, portionen }] }];
    const verlinkt = (portionen) => ({ verlinkt: [{ id: 'fond', rezept: { id: 'fond' }, portionen }] });

    it('bleiben, auch wenn ihr Gang weiter hinten steht', () => {
      const { dauern, verloren } = nimmMit(mitDauern, mitPortionen(4), profile, verlinkt(4));
      expect(dauern).toEqual([wieLang('g2', 'suppe', 's1', 20), wieLang(null, 'fond', 'f1', 90)]);
      expect(verloren).toEqual([]);
    });

    it('wachsen mit den Gästen, wo Hände gebraucht werden; der Topf kocht gleich lang', () => {
      expect(nimmMit(mitDauern, mitPortionen(8), profile, verlinkt(8)).dauern.map(({ minuten }) => minuten)).toEqual([32, 90]);
    });

    it('fallen weg und werden genannt, wenn der Schritt nach einer neuen Schätzung anders heißt', () => {
      const neu = new Map([...profile, ['suppe', profil(ab('s1', 'Waschen', 10, 'hand', [], 60))]]);
      const { dauern, verloren } = nimmMit(mitDauern, mitPortionen(4), neu, verlinkt(4));
      expect(dauern.map(({ gericht }) => gericht)).toEqual(['fond']);
      expect(verloren).toEqual([mitDauern.dauern[0]]);
    });
  });

  describe('Vortag', () => {
    const gaenge = [gang('g1', 'Gruß aus der Küche'), gang('g2', 'Vorspeise', 'suppe'), gang('g3', 'Hauptspeise', 'reh')];
    const zeile = (g, gericht, abschnitt, von, art = 'abschnitt') => ({ art, gang: g, gericht, abschnitt, von, bis: von + 10 });
    const mitVortag = {
      ...vorher,
      vortag: ['suppe', 'fond'],
      fest: [{ gang: 'g1', gericht: 'suppe', abschnitt: 's1', von: -200 }, { gang: 'g2', gericht: 'reh', abschnitt: 'r1', von: -150 }],
      zeilen: [zeile(null, 'fond', 'f1', -300), zeile(null, 'fond', 'f1', -300, 'griff'), zeile('g1', 'suppe', 's1', -200), zeile('g2', 'reh', 'r1', -150), { art: 'ereignis', ereignis: 'x1', von: -100, bis: -80 }],
    };
    const kurzform = (liste) => liste.map((x) => [x.gang, x.gericht, x.von]);

    it('nimmt die Auswahl mit und, was dort liegt, auch wenn der Gang weiter hinten steht', () => {
      const { vortag, amVortag, fest } = nimmMit(mitVortag, gaenge, profile);
      expect(vortag).toEqual(['suppe', 'fond']);
      expect(kurzform(amVortag)).toEqual([[null, 'fond', -300], [null, 'fond', -300], ['g2', 'suppe', -200], ['g3', 'reh', -150]]);
      expect(kurzform(fest)).toEqual([['g2', 'suppe', -200], ['g3', 'reh', -150]]);
    });

    it('eine neue Auswahl lässt stehen, was jemand von Hand dorthin gelegt hat', () => {
      const { vortag, amVortag, fest } = nimmMit(mitVortag, gaenge, profile, { vortag: ['fond'], weg: ['suppe'] });
      expect(vortag).toEqual(['fond']);
      expect(kurzform(amVortag)).toEqual([[null, 'fond', -300], [null, 'fond', -300], ['g3', 'reh', -150]]);
      expect(kurzform(fest)).toEqual([['g3', 'reh', -150]]);
    });

    it('wer ein Rezept vom Vortag nimmt, behält dessen Uhrzeiten am Tag selbst', () => {
      const amTag = { ...mitVortag, fest: [...mitVortag.fest, { gang: 'g2', gericht: 'reh', abschnitt: 'r1', von: 1000 }] };
      expect(kurzform(nimmMit(amTag, gaenge, profile, { weg: ['reh'] }).fest)).toEqual([['g2', 'suppe', -200], ['g3', 'reh', 1000]]);
    });

    it('vergisst, was nicht mehr im Menü steht oder nach einer neuen Schätzung anders heißt', () => {
      const neu = new Map([['suppe', profil(ab('s1', 'Waschen', 10, 'hand', [], 60))], ['reh', profile.get('reh')]]);
      const { vortag, amVortag } = nimmMit(mitVortag, gaenge, neu);
      expect(vortag).toEqual(['suppe']);
      expect(kurzform(amVortag)).toEqual([['g3', 'reh', -150]]);
    });
  });
});
