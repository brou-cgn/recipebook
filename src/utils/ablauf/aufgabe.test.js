/** Eigene Aufgaben „vor“ oder „nach“ etwas anderem: Sie wandern mit. Zufällig geprüft in aufgabenZufall.test.js. */
import { aendereAblauf } from './aendern';
import { findeZeiten, legeAufgabe } from './aufgabe';
import { haengenAn, wartetWegenBezug } from './bezug';
import { aendereDauer } from './dauer';
import { planeAbend } from './planeAbend';
import { planeAblauf } from './planer';
import { pruefePlan } from './pruefer';
import { planeMitFestem, spielraum, verschiebe } from './verschieben';
import { ab, gericht, uhr } from './__fixtures__/profil';

const gang = (id, art, zeit, gerichte, mehr) => ({ id, art, beginn: uhr(zeit), gerichte: Object.entries(gerichte).map(([name, abschnitte]) => gericht(name, abschnitte)), ...mehr });
const suppe = [ab('s1', 'Schneiden', 15, 'hand', [], 600), ab('s2', 'Kochen', 40, 'herd', ['s1'], 60), ab('s3', 'Anrichten', 5, 'hand', ['s2'], 5)];
const braten = [ab('b1', 'Würzen', 10, 'hand', [], 60), ab('b2', 'Braten', 60, 'ofen180', ['b1'], 10), ab('b3', 'Aufschneiden', 5, 'hand', ['b2'], 5)];
const abend = (mehr) => ({
  gaenge: [gang('g1', 'vorspeise', '19:00', { suppe }), gang('g2', 'hauptgang', '20:00', { braten })], regeln: { pufferAnteil: 0 }, fest: [], dauern: [], ereignisse: [], ...mehr,
});
const spaeter = (eingabe, um, ab_ = 'g1') => ({ ...eingabe, gaenge: eingabe.gaenge.map((x) => (x.id >= ab_ ? { ...x, beginn: x.beginn + um } : x)) });
const TISCH = { id: 'tisch', minuten: 15, personen: 1, von: null, bis: null, unterbrechbar: true };
const an = (lage, ziel, abstand = 0, mehr = {}) => ({ ...TISCH, ...mehr, bezug: { lage, abstand, ...ziel } });
const VOR_SUPPE = an('vor', { gang: 'g1' });
const S1 = { gang: 'g1', gericht: 'suppe', abschnitt: 's1' };
const S3 = { gang: 'g1', gericht: 'suppe', abschnitt: 's3' };

const zeile = (plan, id = 'tisch') => plan.zeilen.find((x) => x.art === 'ereignis' && x.ereignis === id);
const schritt = (plan, { gericht: name, abschnitt }) => plan.zeilen.find((x) => x.art === 'abschnitt' && x.gericht === name && x.abschnitt === abschnitt);
const gueltig = (eingabe, plan) => {
  expect(plan.ok).toBe(true);
  expect(pruefePlan({ ...eingabe, ...plan, gaenge: eingabe.gaenge.map((x) => ({ ...x, beginn: plan.gaenge?.find(({ id }) => id === x.id)?.beginn ?? x.beginn })) })).toEqual([]);
  return plan;
};
const mit = (...ereignisse) => abend({ ereignisse });
const plane = (eingabe) => gueltig(eingabe, planeAbend(eingabe));

describe('Tisch decken „vor der Vorspeise“', () => {
  const eingabe = { ...mit(VOR_SUPPE), gaenge: abend().gaenge.slice(0, 1) };
  const plan = plane(eingabe);

  it('liegt ohne Uhrzeit so nah davor, wie es geht', () => {
    // Ab 18:55 Uhr richtet jemand an, eine Minute davor kommt der Topf vom Herd
    expect(schritt(plan, S3).von).toBe(uhr('18:55'));
    expect(zeile(plan)).toMatchObject({ von: uhr('18:35'), bis: uhr('18:50') });
  });

  it('wandert mit, wenn die Vorspeise später oder früher kommt', () => {
    for (const um of [30, -45]) expect(zeile(plane(spaeter(eingabe, um))).von).toBe(zeile(plan).von + um);
  });

  it('wandert mit, wenn ein Schritt so lange dauert, dass die Vorspeise später kommt', () => {
    const jetzt = schritt(plan, { ...S1, abschnitt: 's2' }).von + 5;
    const antwort = aendereDauer({ eingabe, bisher: plan, wen: { ...S1, abschnitt: 's2' }, minuten: 60, jetzt });
    const [weg] = antwort.statt;
    gueltig(eingabe, { ok: true, ...weg });
    expect(weg.um).toBeGreaterThan(0);
    expect(zeile(weg)).toMatchObject({ von: zeile(plan).von + weg.um });
    expect(weg.ereignisse).toEqual([VOR_SUPPE]);
  });

  it('geht für zwei Personen und ohne jemanden zu binden', () => {
    const zuZweit = { ...mit({ ...VOR_SUPPE, personen: 2 }), regeln: { personen: 2, pufferAnteil: 0 } };
    expect(zeile(plane(zuZweit)).personen).toBe(2);
    expect(zeile(plane(mit({ ...VOR_SUPPE, personen: 0 }))).bis).toBe(uhr('19:00'));
  });
});

describe('Woran eine Aufgabe hängen kann', () => {
  it('nach einem Gang erst, wenn alle fertig gegessen haben, auch nach dem letzten', () => {
    const plan = plane(mit(an('nach', { gang: 'g2' }), an('nach', { gang: 'g1' }, 0, { id: 'foto', minuten: 5 })));
    expect(zeile(plan).von).toBe(uhr('20:35'));
    expect(zeile(plan, 'foto').von).toBeGreaterThanOrEqual(uhr('19:20'));
    expect(zeile(plan, 'foto').bis).toBeLessThanOrEqual(uhr('20:00'));
  });

  it('an einem Schritt und in dem Abstand, den jemand gewählt hat', () => {
    const plan = plane(mit(an('vor', S1, 10), an('nach', S1, 5, { id: 'foto', minuten: 5 })));
    expect(schritt(plan, S1).von - zeile(plan).bis).toBe(10);
    expect(zeile(plan, 'foto').von - schritt(plan, S1).bis).toBe(5);
  });

  it('an einer anderen Aufgabe, in jeder Reihenfolge eingetragen', () => {
    const kerzen = an('nach', { ereignis: 'tisch' }, 0, { id: 'kerzen', minuten: 5 });
    for (const eingabe of [mit(kerzen, VOR_SUPPE), mit(VOR_SUPPE, kerzen), mit(kerzen, { ...TISCH, von: uhr('17:00') })]) {
      const plan = plane(eingabe);
      expect(zeile(plan, 'kerzen').von).toBeGreaterThanOrEqual(zeile(plan).bis);
      expect(plan.ereignisse).toHaveLength(2);
    }
  });

  it('am Vortag, wenn auch der Schritt dort liegt', () => {
    const kuchen = [ab('k1', 'Backen', 60, 'ofen180', [], 2880, { vorab: true })];
    const eingabe = { ...mit(an('nach', { gang: 'g3', gericht: 'kuchen', abschnitt: 'k1' })), fest: [{ gang: 'g3', gericht: 'kuchen', abschnitt: 'k1', von: uhr('17:00') - 1440 }] };
    eingabe.gaenge.push(gang('g3', 'dessert', '21:00', { kuchen }));
    expect(zeile(plane(eingabe)).von).toBe(uhr('18:00') - 1440);
  });
});

describe('Kein Platz oder kein Ziel', () => {
  const imKreis = [an('nach', { ereignis: 'b' }, 0, { id: 'a' }), an('nach', { ereignis: 'a' }, 0, { id: 'b' })];

  it('zwei, die aufeinander warten, plant niemand ein; der Rest des Plans steht', () => {
    expect(planeAblauf(mit(...imKreis))).toEqual({ ok: false, fehler: 'bezug', ereignis: 'a' });
    const plan = planeMitFestem(mit(...imKreis, VOR_SUPPE));
    expect(plan).toMatchObject({ ok: true, ereignisse: [VOR_SUPPE], geloest: [{ ereignis: 'a' }, { ereignis: 'b' }] });
    gueltig(abend(), plan);
  });

  it('der Prüfer findet sie selbst, und auch jede auf der falschen Seite', () => {
    const plan = plane(abend());
    const regeln = (ereignisse, ...zeiten) => pruefePlan({
      ...abend({ ereignisse }), zeilen: [...plan.zeilen, ...zeiten.map(([id, von, minuten = 15]) => ({ art: 'ereignis', ereignis: id, von, bis: von + minuten, personen: 0 }))], hinweise: plan.hinweise,
    }).map(({ regel, ereignis }) => `${regel} ${ereignis}`);
    const ohneHaende = (...liste) => liste.map((x) => ({ ...x, personen: 0 }));
    expect(regeln(ohneHaende(VOR_SUPPE), ['tisch', uhr('18:45')])).toEqual([]);
    expect(regeln(ohneHaende(VOR_SUPPE), ['tisch', uhr('18:46')])).toEqual(['bezug tisch']);
    expect(regeln(ohneHaende(an('nach', { gang: 'g1' })), ['tisch', uhr('19:20')])).toEqual([]);
    expect(regeln(ohneHaende(an('nach', { gang: 'g1' })), ['tisch', uhr('19:19')])).toEqual(['bezug tisch']);
    expect(regeln(ohneHaende(an('vor', S1)), ['tisch', schritt(plan, S1).von - 14])).toEqual(['bezug tisch']);
    expect(regeln(ohneHaende(an('nach', S1)), ['tisch', schritt(plan, S1).bis])).toEqual([]);
    expect(regeln(ohneHaende(an('nach', { gang: 'weg' })), ['tisch', uhr('17:00')])).toEqual(['bezug tisch']);
    // Zwei ohne Dauer dazwischen lägen sonst beide „richtig“
    const [a, b] = ohneHaende(...imKreis);
    expect(regeln([{ ...a, bezug: { ...a.bezug, lage: 'vor' } }, b], ['a', uhr('17:00')], ['b', uhr('17:15')])).toEqual(['bezug a', 'bezug b']);
    expect(regeln([{ ...VOR_SUPPE, personen: 0 }], ['tisch', uhr('18:00') - 1440])).toEqual(['ereignis tisch']);
  });

  it('ohne Platz bleibt nur die Aufgabe draußen und mit ihr, was an ihr hängt', () => {
    const eingabe = { ...mit(an('vor', { gang: 'g1' }, 0, { minuten: 300, id: 'lang' }), an('nach', { ereignis: 'lang' })), fruehestens: uhr('15:00') };
    expect(planeMitFestem(eingabe)).toMatchObject({ ok: true, ereignisse: [], geloest: [{ ereignis: 'lang' }, { ereignis: 'tisch' }] });
  });
});

describe('Im Kalender', () => {
  const eingabe = mit(an('vor', S1, 0));
  const bisher = plane(eingabe);
  const war = schritt(bisher, S1).von;

  it('geht mit, wenn jemand den Schritt verschiebt', () => {
    for (const um of [-60, -5]) {
      const plan = gueltig(eingabe, verschiebe(eingabe, bisher, S1, war + um));
      expect(zeile(plan).bis).toBe(war + um);
      expect(plan.ereignisse).toEqual(eingabe.ereignisse);
    }
  });

  it('selbst verschoben, ändert sich nur der Abstand', () => {
    const plan = gueltig(eingabe, verschiebe(eingabe, bisher, { ereignis: 'tisch' }, war - 45));
    expect(plan.ereignisse).toEqual([an('vor', S1, 30)]);
    const danach = gueltig(eingabe, verschiebe({ ...eingabe, ...plan }, plan, S1, war - 20));
    expect(zeile(danach).von).toBe(war - 65);
  });

  it('auf die andere Seite gezogen, gilt nur noch die Uhrzeit', () => {
    const plan = gueltig(eingabe, verschiebe(eingabe, bisher, { ereignis: 'tisch' }, war + 15));
    expect(plan.ereignisse).toEqual([{ ...TISCH, von: war + 15 }]);
  });

  it('während des Essens bleibt sie auf der Uhrzeit, die jemand gewählt hat', () => {
    const nach = mit(an('nach', { gang: 'g1' }));
    const plan = gueltig(nach, verschiebe(nach, plane(nach), { ereignis: 'tisch' }, uhr('20:05')));
    expect(plan.ereignisse).toEqual([{ ...TISCH, von: uhr('20:05') }]);
  });

  it('sagt, wenn ein Schritt wegen einer Aufgabe nicht weiter kommt', () => {
    const jetzt = war - 30;
    expect(spielraum(eingabe, bisher, S1, { jetzt })).toMatchObject({ ab: jetzt, abGrund: 'jetzt' });
    expect(verschiebe(eingabe, bisher, S1, jetzt + 5, { jetzt })).toMatchObject({ ok: false, grund: 'bezug' });
  });

  it('dauert die Aufgabe länger, beginnt sie früher und bleibt gleich weit weg', () => {
    for (const minuten of [25, 5]) {
      const plan = gueltig(eingabe, aendereDauer({ eingabe, bisher, wen: { ereignis: 'tisch' }, minuten }));
      expect(zeile(plan)).toMatchObject({ von: war - minuten, bis: war });
      expect(plan.ereignisse).toEqual([{ ...eingabe.ereignisse[0], minuten }]);
    }
  });

  it('mit neuer Uhrzeit und neuer Dauer behält sie den Bezug, solange sie davor liegt', () => {
    const mitBeidem = (von) => gueltig(eingabe, aendereDauer({ eingabe, bisher, wen: { ereignis: 'tisch' }, minuten: 20, von })).ereignisse;
    expect(mitBeidem(war - 50)).toEqual([{ ...an('vor', S1, 30), minuten: 20 }]);
    expect(mitBeidem(war + 15)).toEqual([{ ...TISCH, minuten: 20, von: war + 15 }]);
  });
});

describe('Während des Abends', () => {
  const eingabe = mit(an('nach', S1, 0));
  const bisher = plane(eingabe);
  const war = schritt(bisher, S1);

  it('wartet eine Aufgabe, wenn der Schritt davor noch dauert', () => {
    const jetzt = war.bis + 3;
    const auftrag = { eingabe, bisher, wen: S1, minuten: 25, jetzt };
    const [wartet] = aendereDauer({ ...auftrag, wartetNoch: ['e|tisch', 'g1|suppe|s2'] }).statt;
    gueltig(eingabe, { ok: true, ...wartet });
    expect(zeile(wartet).von).toBeGreaterThanOrEqual(war.von + 25);
    expect(wartet.ereignisse).toEqual(eingabe.ereignisse);
  });

  it('bleibt stehen, was schon begonnen hat, und hängt dann an nichts mehr', () => {
    const niemand = { ...eingabe, ereignisse: [{ ...eingabe.ereignisse[0], personen: 0 }] };
    const plan = plane(niemand);
    const { von, bis } = schritt(plan, S1);
    const [antwort] = aendereDauer({ eingabe: niemand, bisher: plan, wen: S1, minuten: 25, jetzt: bis + 3, wartetNoch: ['g1|suppe|s2'] }).statt;
    gueltig(niemand, { ok: true, ...antwort });
    expect(schritt(antwort, S1)).toMatchObject({ von, bis: von + 25 });
    expect(antwort.ereignisse).toEqual([{ ...TISCH, personen: 0, von: bis }]);
  });

  it('neu berechnet, wartet sie nur noch auf das Ende dessen, was schon läuft', () => {
    const gaeste = { ...TISCH, id: 'gaeste', personen: 0, von: uhr('17:30'), minuten: 60 };
    const seine = mit(gaeste, an('nach', { ereignis: 'gaeste' }, 0, { minuten: 5 }), an('vor', { ereignis: 'gaeste' }, 0, { id: 'zuSpaet' }));
    const plan = planeAbend(seine, uhr('17:40'));
    expect(plan.ok && !plan.zuSpaet).toBe(true);
    expect(zeile(plan).von).toBeGreaterThanOrEqual(uhr('18:30'));
    expect(zeile(plan, 'gaeste')).toMatchObject({ von: uhr('17:30'), bis: uhr('18:30') });
    expect(plan.geloest).toEqual([{ ereignis: 'zuSpaet' }]);
  });

  it('hängt sie an etwas, das im Plan fehlt, bleibt sie bei anderen Änderungen liegen', () => {
    const ohneZiel = mit(an('nach', { ereignis: 'weg' }));
    const plan = verschiebe(ohneZiel, bisher, { gang: 'g2', gericht: 'braten', abschnitt: 'b1' }, schritt(bisher, { gericht: 'braten', abschnitt: 'b1' }).von - 10);
    expect(plan.ok).toBe(true);
    expect(zeile(plan)).toEqual(zeile(bisher));
  });
});

describe('Freie Zeiten', () => {
  const eingabe = abend();
  const bisher = plane(eingabe);
  const finde = (aufgabe, mehr) => {
    const zeiten = findeZeiten({ eingabe, bisher, aufgabe, ...mehr });
    for (const { von, bis, abstand } of zeiten) {
      const seine = aufgabe.bezug ? { ...aufgabe, bezug: { ...aufgabe.bezug, abstand } } : aufgabe;
      if (!aufgabe.bezug && aufgabe.bis === null) continue;
      const plan = gueltig({ ...eingabe, ereignisse: [seine] }, legeAufgabe({ eingabe, bisher, aufgabe: seine, von, jetzt: mehr?.jetzt }));
      expect(zeile(plan)).toMatchObject({ von, bis });
    }
    return zeiten;
  };

  it('vor einem Gang zuerst direkt davor, höchstens drei', () => {
    const zeiten = finde({ ...VOR_SUPPE, personen: 0 });
    expect(zeiten).toEqual([
      { von: uhr('18:45'), bis: uhr('19:00'), laenger: 0, abstand: 0, anzahl: 0, weit: 0 },
      { von: uhr('18:25'), bis: uhr('18:40'), laenger: 0, abstand: 20, anzahl: 0, weit: 0 },
      { von: uhr('18:05'), bis: uhr('18:20'), laenger: 0, abstand: 40, anzahl: 0, weit: 0 },
    ]);
  });

  it('nennt auch eine nähere, wenn dafür andere nur wenig rücken', () => {
    const voll = [
      ab('v1', 'Rühren', 40, 'hand', [], 600), ab('v2', 'Formen', 40, 'hand', ['v1'], 600), ab('v3', 'Füllen', 40, 'hand', ['v2'], 600), ab('v4', 'Anrichten', 5, 'hand', ['v3'], 5),
    ];
    const enger = abend({ gaenge: [gang('g1', 'vorspeise', '19:00', { voll })] });
    const plan = plane(enger);
    const [erste] = findeZeiten({ eingabe: enger, bisher: plan, aufgabe: { ...VOR_SUPPE, minuten: 5 } });
    expect(erste).toMatchObject({ abstand: 0 });
    expect(erste.anzahl).toBeGreaterThan(0);
  });

  it('muss zwischendurch jemand an den Ofen, endet sie entsprechend später', () => {
    const nurBraten = abend({ gaenge: abend().gaenge.slice(1) });
    const plan = plane(nurBraten);
    const aufgabe = an('vor', { gang: 'g2' }, 0, { minuten: 60 });
    const [naechste] = findeZeiten({ eingabe: nurBraten, bisher: plan, aufgabe });
    expect(naechste).toMatchObject({ von: uhr('18:50'), bis: uhr('19:51'), laenger: 1, abstand: 10 });
    const seine = { ...aufgabe, bezug: { ...aufgabe.bezug, abstand: 10 } };
    expect(zeile(gueltig({ ...nurBraten, ereignisse: [seine] }, legeAufgabe({ eingabe: nurBraten, bisher: plan, aufgabe: seine, von: naechste.von })))).toMatchObject({ von: naechste.von, bis: naechste.bis });
  });

  it('„bis“ endet sie spätestens dann, „um“ liegt sie rund um die Uhrzeit, nie in der Vergangenheit', () => {
    expect(finde({ ...TISCH, bis: uhr('17:30') })[0]).toMatchObject({ von: uhr('17:15'), abstand: null });
    const rundum = finde(TISCH, { um: uhr('16:00') });
    expect(rundum.map(({ von }) => von)).toEqual([uhr('16:00'), uhr('15:40'), uhr('16:20')]);
    expect(finde(TISCH, { um: uhr('16:00'), jetzt: uhr('16:01') }).every(({ von }) => von > uhr('16:00'))).toBe(true);
  });

  it('beim Essen und in der Nacht schlägt sie nichts vor', () => {
    for (const { von, bis } of findeZeiten({ eingabe, bisher, aufgabe: TISCH, um: uhr('20:10') })) expect(bis <= uhr('20:00') || von >= uhr('20:30')).toBe(true);
  });

  it('ohne Ziel oder im Kreis gibt es keine', () => {
    expect(findeZeiten({ eingabe, bisher, aufgabe: an('vor', { gang: 'weg' }) })).toEqual([]);
    const mitKerzen = mit(VOR_SUPPE, an('nach', { ereignis: 'tisch' }, 0, { id: 'kerzen' }));
    const plan = plane(mitKerzen);
    const imKreis = an('nach', { ereignis: 'kerzen' });
    expect(findeZeiten({ eingabe: mitKerzen, bisher: plan, aufgabe: imKreis })).toEqual([]);
    expect(legeAufgabe({ eingabe: mitKerzen, bisher: plan, aufgabe: imKreis, von: uhr('16:00') })).toEqual({ ok: false });
  });

  it('eine geänderte Aufgabe nimmt mit, was an ihr hängt', () => {
    const mitKerzen = mit(VOR_SUPPE, an('nach', { ereignis: 'tisch' }, 0, { id: 'kerzen', minuten: 5 }));
    const plan = plane(mitKerzen);
    const neu = gueltig(
      { ...mitKerzen, ereignisse: [{ ...VOR_SUPPE, bezug: { ...VOR_SUPPE.bezug, abstand: 120 } }, mitKerzen.ereignisse[1]] },
      legeAufgabe({ eingabe: mitKerzen, bisher: plan, aufgabe: { ...VOR_SUPPE, bezug: { ...VOR_SUPPE.bezug, abstand: 120 } }, von: uhr('16:45') }),
    );
    expect(zeile(neu).von).toBe(uhr('16:45'));
    expect(zeile(neu, 'kerzen').von).toBe(uhr('17:00'));
  });
});

it('nennt alle Aufgaben, die an einer hängen, auch über andere', () => {
  const kette = [TISCH, an('nach', { ereignis: 'tisch' }, 0, { id: 'a' }), an('vor', { ereignis: 'a' }, 0, { id: 'b' }), an('vor', { gang: 'g1' }, 0, { id: 'c' })];
  expect([...haengenAn(kette, 'tisch')]).toEqual(['tisch', 'a', 'b']);
  expect([...haengenAn(kette, 'c')]).toEqual(['c']);
});

it('weiß, was am Herd aufeinander wartet', () => {
  const eintrag = (aufgabe) => ({ id: `e|${aufgabe.id}`, ereignis: aufgabe });
  const putzen = { id: 'g1|suppe|s1' };
  expect(wartetWegenBezug(eintrag(an('nach', S1)), putzen)).toBe(true);
  expect(wartetWegenBezug(putzen, eintrag(an('vor', S1)))).toBe(true);
  expect(wartetWegenBezug(putzen, eintrag(an('nach', S1)))).toBe(false);
  expect(wartetWegenBezug(eintrag(an('nach', { gang: 'g1' })), { ...putzen, gang: 'g1' })).toBe(true);
  expect(wartetWegenBezug(eintrag(an('nach', { gang: 'g2' })), { ...putzen, gang: 'g1' })).toBe(false);
  expect(wartetWegenBezug(eintrag(an('vor', { gang: 'g1' })), { ...putzen, gang: 'g1' })).toBe(false);
  expect(wartetWegenBezug(eintrag(an('nach', { ereignis: 'gaeste' })), eintrag({ ...TISCH, id: 'gaeste' }))).toBe(true);
});

it('gelöscht, bleibt alles andere stehen', () => {
  const eingabe = mit(VOR_SUPPE);
  const plan = plane(eingabe);
  const ohne = aendereAblauf(abend(), plan);
  expect(ohne.ok).toBe(true);
  expect(ohne.zeilen).toEqual(plan.zeilen.filter(({ art }) => art !== 'ereignis'));
});
