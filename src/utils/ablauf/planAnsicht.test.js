import { formatiereDauer, formatiereUhrzeit, formatiereZahl } from '../../i18n/format';
import { erstelleT } from '../../i18n/texte';
import ablaufTexte from '../../i18n/texte/ablauf';
import ablaufplanTexte from '../../i18n/texte/ablaufplan';
import { ab, uhr } from './__fixtures__/profil';
import { wildmenue } from './__fixtures__/testmenues';
import { baueEintraege } from './kalender';
import { terminName } from './kalenderTexte';
import { erstellePlan } from './menuePlan';
import { planeAbend } from './planeAbend';
import { baueBloecke, baueKarte, baueSchritte, ersterHandgriff, naechsterSchritt, offeneSchritte, ohneHakenDavor, verteileAufSpalten } from './planAnsicht';
import { blockText, gruppenText, hinweisText, mengenText, nebenbeiText, schrittText } from './planTexte';

function planVon(gaengeDesPlaners, namen, personen = 1) {
  const eingabe = { gaenge: gaengeDesPlaners, verlinkt: [], regeln: { personen } };
  const profile = new Map(gaengeDesPlaners.flatMap((gang) => gang.gerichte).map(({ id, abschnitte }) => [id, { teil: 'ki', abschnitte }]));
  const gaenge = gaengeDesPlaners.map((gang, i) => ({ id: gang.id, name: namen[i], beginn: gang.beginn, gerichte: gang.gerichte.map(({ id }) => ({ rezept: { id } })) }));
  const ergebnis = planeAbend(eingabe);
  expect(ergebnis.ok).toBe(true);
  return erstellePlan({ ergebnis, eingabe, gaenge, profile, inputHash: 'h', profilStand: 'p' });
}

const wild = planVon(wildmenue(), ['Vorspeise', 'Hauptspeise', 'Dessert']);
const TITEL = { maronensuppe: 'Maronensuppe', rehruecken: 'Rehrücken', faecherkartoffeln: 'Fächerkartoffeln', rotkohl: 'Rotkohl', 'creme-brulee': 'Crème Brûlée' };
const werkzeug = (sprache = 'de', titel = TITEL) => ({
  t: erstelleT(ablaufplanTexte, sprache),
  tProfil: erstelleT(ablaufTexte, sprache),
  uhr: (minuten) => `${formatiereUhrzeit(minuten, sprache)} Uhr`,
  dauer: (minuten) => formatiereDauer(minuten, sprache).replace(/\u00a0|\u202f/g, ' '),
  zahl: (wert) => formatiereZahl(wert, sprache),
  titelVon: (id) => titel[id] || null,
  kurz: (abschnitt) => abschnitt.kurz[sprache],
  gangName: (gang) => gang.name,
  anzahlGaenge: 3,
});
const schrittMit = (text, plan = wild) => baueSchritte(plan).filter(({ abschnitt }) => abschnitt.kurz.de === text);

describe('baueSchritte', () => {
  it('steht in der Reihenfolge des Abends, und jede Handarbeit kommt genau einmal vor', () => {
    const schritte = baueSchritte(wild);
    expect(schritte.map(({ um }) => um)).toEqual(schritte.map(({ um }) => um).sort((a, b) => a - b));
    const arbeiten = wildmenue().flatMap((gang) => gang.gerichte).flatMap(({ abschnitte }) => abschnitte).filter((a) => a.haende).map((a) => a.kurz.de);
    expect(schritte.filter(({ art }) => art === 'arbeit').map(({ abschnitt }) => abschnitt.kurz.de).sort()).toEqual(arbeiten.sort());
  });

  it('was im Ofen läuft, steht beim Hineinschieben mit seiner Dauer und beim Herausnehmen', () => {
    const braten = schrittMit('Reh braten, ab und zu begießen').filter(({ art }) => art !== 'vorheizen');
    expect(braten.map(({ art }) => art)).toEqual(['start', 'ende']);
    expect(braten[0].bis - braten[0].von).toBeGreaterThanOrEqual(38);
    // Der Plan hält fürs Herausnehmen die letzte Minute frei, dran steht aber, wann die Zeit um ist
    expect(braten[1]).toMatchObject({ von: braten[0].bis - 1, um: braten[0].bis });
  });

  it.each([1, 2])('nennt dieselben Uhrzeiten und Namen wie der Kalender (%i in der Küche)', (personen) => {
    const plan = planVon(wildmenue(), ['Vorspeise', 'Hauptspeise', 'Dessert'], personen);
    const eintraege = new Map(baueEintraege(plan).filter(({ art }) => art === 'schritt').map((eintrag) => [eintrag.id, eintrag]));
    const schritte = baueSchritte(plan).filter(({ aufwaermen }) => !aufwaermen);
    expect(schritte.filter(({ art }) => art === 'ende').length).toBeGreaterThan(3);
    for (const schritt of schritte) {
      const eintrag = eintraege.get(schritt.schluessel);
      if (schritt.art === 'ende') expect(schritt.um).toBe(eintrag.bis);
      else if (schritt.art === 'vorheizen') expect([schritt.um, schritt.bis]).toEqual([eintrag.vorheizen.von, eintrag.vorheizen.bis]);
      else {
        expect([schritt.um, schritt.bis]).toEqual([eintrag.von, eintrag.bis]);
        expect(schrittText(schritt, werkzeug()).titel).toBe(terminName(eintrag, werkzeug()));
      }
    }
  });

  it('hängt Hinweise an den Schritt, zu dem sie gehören', () => {
    const folie = baueSchritte(wild).filter(({ hinweise }) => hinweise.some(({ art }) => art === 'folie'));
    expect(folie).toHaveLength(1);
    expect(folie[0]).toMatchObject({ gericht: 'rehruecken', folie: true });
  });
});

describe('baueBloecke', () => {
  const bloecke = baueBloecke(wild);

  it('trennt Vortag, Kochen bis zum ersten Gang und jeden weiteren Gang', () => {
    expect(bloecke.map((block) => [block.tag, block.gaenge.map(({ name }) => name)])).toEqual([
      [-1, []], [0, ['Vorspeise']], [0, ['Hauptspeise']], [0, ['Dessert']],
    ]);
    expect(bloecke[1].gaenge[0].erster).toBe(true);
    expect(bloecke[2].gaenge[0].erster).toBe(false);
  });

  it('kein Schritt geht verloren', () => {
    expect(bloecke.flatMap((block) => block.schritte)).toHaveLength(baueSchritte(wild).length);
  });

  it('zählt die Handarbeit und das Aufstehen am Tisch', () => {
    expect(bloecke[0].arbeit).toBe(25);
    expect(bloecke[1].aufstehen).toBe(0);
    expect(bloecke[2].aufstehen).toBeGreaterThan(0);
  });

  it('nach einer Stunde ohne Handgriff beginnt ein neuer Block mit Pause davor', () => {
    const plan = {
      gaenge: [{ id: 'g1', name: 'Essen', beginn: 1200, tischBis: 1260, gerichte: ['a'] }],
      rezepte: { a: { abschnitte: { x: { kurz: { de: 'X' }, haende: true }, y: { kurz: { de: 'Y' }, haende: true } } } },
      zeilen: [
        { art: 'abschnitt', von: 900, bis: 930, gang: 'g1', gericht: 'a', abschnitt: 'x' },
        { art: 'abschnitt', von: 1100, bis: 1110, gang: 'g1', gericht: 'a', abschnitt: 'y' },
      ],
      hinweise: [],
    };
    expect(baueBloecke(plan).map(({ von, pause }) => [von, pause])).toEqual([[900, 170], [1100, null]]);
  });

  it('wo die Vorarbeit getan ist, beginnt ein neuer Block', () => {
    const haende = (text) => ({ kurz: { de: text }, haende: true });
    const plan = {
      gaenge: [{ id: 'g1', name: 'Essen', beginn: 1200, tischBis: 1220, gerichte: ['a'] }],
      rezepte: { a: { abschnitte: { x: haende('Schneiden'), y: haende('Braten') } } },
      zeilen: [
        { art: 'abschnitt', von: 1110, bis: 1130, gang: 'g1', gericht: 'a', abschnitt: 'x' },
        { art: 'abschnitt', von: 1180, bis: 1195, gang: 'g1', gericht: 'a', abschnitt: 'y' },
      ],
      hinweise: [],
    };
    const beginnt = (hinweise) => baueBloecke({ ...plan, hinweise }).map(({ von }) => von);
    expect(beginnt([])).toEqual([1110]);
    expect(beginnt([{ art: 'vorarbeit_fertig', bis: 1140 }])).toEqual([1110, 1180]);
  });

  it('was erst zum Servieren aus dem Ofen kommt, steht mit dieser Uhrzeit davor, nicht danach', () => {
    const OFEN = { haende: false, betreuung: 'keine', geraet: 'ofen', grad: 180, heizart: 'umluft' };
    const plan = planAus([
      ['gratin', 'Backen', '19:00', '19:30', OFEN],
      ['gratin', 'Backen', '19:29', '19:30', OFEN, griff('ende', 'herausnehmen')],
      ['salat', 'Anmachen', '19:29', '19:35'],
      ['creme', 'Abflämmen', '19:30', '19:40'],
    ], { gaenge: [['Hauptgang', '19:30']] });
    expect(baueBloecke(plan).map(({ von, schritte }) => [von, schritte.map(({ um, abschnitt }) => [um, abschnitt.kurz.de])])).toEqual([
      [uhr('19:00'), [[uhr('19:00'), 'Backen'], [uhr('19:29'), 'Anmachen'], [uhr('19:30'), 'Backen']]],
      [uhr('19:30'), [[uhr('19:30'), 'Abflämmen']]],
    ]);
  });

  it('ein Gang vor dem ersten Handgriff fehlt nicht', () => {
    const plan = planVon([
      { id: 'g1', art: 'vorspeise', beginn: uhr('12:00'), gerichte: [] },
      { id: 'g2', art: 'hauptgang', beginn: uhr('20:00'), gerichte: [{ id: 'k', abschnitte: [ab('a', 'Braten', 15, 'hand+herd', [], 2)], portionen: 4, portionenBasis: 4 }] },
    ], ['Brot', 'Hauptgang']);
    expect(baueBloecke(plan).flatMap((block) => block.gaenge.map(({ name }) => name))).toEqual(['Brot', 'Hauptgang']);
  });
});

describe('verteileAufSpalten', () => {
  it('Vorarbeit, bis zum ersten Gang, danach; leere Spalten fehlen', () => {
    const bloecke = baueBloecke(wild);
    expect(verteileAufSpalten(bloecke).map(({ art, bloecke: b }) => [art, b.length])).toEqual([['vorher', 1], ['bisErsterGang', 1], ['danach', 2]]);
    expect(verteileAufSpalten(bloecke.slice(1, 2)).map(({ art }) => art)).toEqual(['bisErsterGang']);
  });
});

describe('naechsterSchritt', () => {
  const schritte = baueSchritte(wild);
  const erster = schritte[0];

  it('nennt vorher den ersten Schritt, währenddessen den laufenden, danach nichts', () => {
    expect(naechsterSchritt(schritte, erster.von - 600)).toEqual({ laeuft: false, schritt: erster });
    expect(naechsterSchritt(schritte, erster.von + 1)).toEqual({ laeuft: true, schritt: erster });
    expect(naechsterSchritt(schritte, uhr('23:59'))).toBe(null);
  });

  it('zwischen zwei Handgriffen den nächsten', () => {
    const { laeuft, schritt } = naechsterSchritt(schritte, uhr('12:00'));
    expect(laeuft).toBe(false);
    expect(schritt.von).toBeGreaterThan(uhr('12:00'));
  });

  it('ohne Datum am Menü immer den ersten', () => {
    expect(naechsterSchritt(schritte, null)).toEqual({ laeuft: false, schritt: erster });
    expect(naechsterSchritt([], null)).toBe(null);
  });

  it('ein Handgriff bleibt ein paar Minuten „jetzt dran“, danach steht die Arbeit wieder da', () => {
    const [arbeit, griff, spaeter] = [
      { kennung: 'arbeit', art: 'arbeit', von: 600, bis: 620 },
      { kennung: 'griff', art: 'ende', von: 605, bis: 606 },
      { kennung: 'spaeter', art: 'start', von: 700, bis: 760 },
    ];
    const um = (jetzt, erledigt) => naechsterSchritt([arbeit, griff, spaeter], jetzt, erledigt)?.schritt.kennung;
    expect([604, 605, 609, 610, 620].map((jetzt) => um(jetzt))).toEqual(['arbeit', 'griff', 'griff', 'arbeit', 'spaeter']);
    expect(naechsterSchritt([arbeit, griff], 605).laeuft).toBe(true);
    expect(um(605, new Set(['griff']))).toBe('arbeit');
  });
});

describe('Haken', () => {
  const schritte = baueSchritte(wild);
  const alle = new Set(schritte.map(({ kennung }) => kennung));
  const amTag = schritte.filter(({ von }) => von >= 0);

  it('jeder Schritt hat seine eigene Kennung, und sie bleibt, wenn anders gerechnet wird', () => {
    expect(alle.size).toBe(schritte.length);
    const spaeter = wildmenue().map((gang) => ({ ...gang, beginn: gang.beginn + 30 }));
    const zuZweit = baueSchritte(planVon(spaeter, ['Vorspeise', 'Hauptspeise', 'Dessert'], 2));
    expect(zuZweit.map(({ von }) => von)).not.toEqual(schritte.map(({ von }) => von));
    const kennungen = (x) => x.filter(({ aufwaermen }) => !aufwaermen).map(({ kennung }) => kennung).sort();
    expect(kennungen(zuZweit)).toEqual(kennungen(schritte));
  });

  it('Hineinstellen und Herausnehmen sind zwei Schritte; ob es fürs Hineinstellen eine eigene Zeile gibt, ist egal', () => {
    const [vorheizen, start, ende] = schrittMit('Reh braten, ab und zu begießen').map(({ kennung }) => kennung);
    expect(new Set([vorheizen, start, ende]).size).toBe(3);
    const ohneGriff = { ...wild, zeilen: wild.zeilen.filter(({ art, wann }) => art !== 'griff' || wann !== 'start') };
    expect(schrittMit('Reh braten, ab und zu begießen', ohneGriff).map(({ kennung }) => kennung)).toEqual([vorheizen, start, ende]);
  });

  it('ein neu geschätzter Ablauf mit anderem Text ist ein anderer Schritt', () => {
    const [{ gericht, kennung }] = schritte;
    const { abschnitte } = wild.rezepte[gericht];
    const neu = Object.fromEntries(Object.entries(abschnitte).map(([id, x]) => [id, { ...x, kurz: { ...x.kurz, de: `${x.kurz.de} (neu)` } }]));
    const danach = baueSchritte({ ...wild, rezepte: { ...wild.rezepte, [gericht]: { ...wild.rezepte[gericht], abschnitte: neu } } });
    expect(danach.map((schritt) => schritt.kennung)).not.toContain(kennung);
  });

  it('dasselbe Gericht in zwei Gängen wird je Gang abgehakt', () => {
    const brot = () => [{ id: 'brot', abschnitte: [ab('a', 'Brot aufschneiden', 5, 'hand', [], 30)], portionen: 4, portionenBasis: 4 }];
    const zweimal = baueSchritte(planVon([
      { id: 'g1', art: 'vorspeise', beginn: uhr('19:00'), gerichte: brot() }, { id: 'g2', art: 'hauptgang', beginn: uhr('20:30'), gerichte: brot() },
    ], ['Vorspeise', 'Hauptspeise']));
    expect(zweimal.map(({ kennung }) => kennung)).toEqual(['brot|a|arbeit|Brot aufschneiden', 'brot|a|arbeit|Brot aufschneiden|2']);
  });

  it('als Nächstes kommt, was noch keinen Haken hat', () => {
    expect(naechsterSchritt(schritte, null, new Set([schritte[0].kennung])).schritt).toBe(schritte[1]);
    expect(naechsterSchritt(schritte, schritte[0].von + 1, new Set([schritte[0].kennung]))).toEqual({ laeuft: false, schritt: schritte[1] });
    expect(naechsterSchritt(schritte, schritte[0].von, alle)).toBe(null);
  });

  it('wer nie abhakt, wird nicht gemahnt', () => {
    expect(offeneSchritte(schritte, uhr('19:00'), new Set())).toEqual([]);
    expect(offeneSchritte(schritte, null, new Set([schritte[0].kennung]))).toEqual([]);
  });

  it('offen ist, was nach dem ersten Haken dran war; was von selbst läuft, steht nie aus', () => {
    const jetzt = uhr('20:00');
    const offen = offeneSchritte(amTag, jetzt, new Set([amTag[2].kennung]));
    expect(offen.length).toBeGreaterThan(3);
    expect(offen.every(({ von, bis, art }) => von >= amTag[2].von && (art === 'arbeit' ? bis : von) <= jetzt && art !== 'laeuft')).toBe(true);
    expect(offen).not.toContain(amTag[2]);
    expect(offeneSchritte(amTag, jetzt, new Set(amTag.map(({ kennung }) => kennung)))).toEqual([]);
  });

  it('Arbeit steht erst nach ihrer Dauer aus, ein Handgriff sofort', () => {
    const liste = [
      { kennung: 'erledigt', art: 'arbeit', von: 590, bis: 600 },
      { kennung: 'arbeit', art: 'arbeit', von: 600, bis: 620 },
      { kennung: 'griff', art: 'start', von: 605, bis: 660 },
      { kennung: 'ruht', art: 'laeuft', von: 606, bis: 610 },
      { kennung: 'gaeste', art: 'ereignis', ereignis: { personen: 0 }, von: 607, bis: 612 },
      { kennung: 'decken', art: 'ereignis', ereignis: { personen: 1 }, von: 608, bis: 615 },
    ];
    const um = (jetzt) => offeneSchritte(liste, jetzt, new Set(['erledigt'])).map(({ kennung }) => kennung);
    expect([604, 605, 614, 615, 620].map(um)).toEqual([[], ['griff'], ['griff'], ['griff', 'decken'], ['arbeit', 'griff', 'decken']]);
  });

  it('der Vortag steht nur am Vortag aus, und am Tag nach dem Essen nichts mehr', () => {
    const vortag = schritte.filter(({ von }) => von < 0);
    expect(vortag.length).toBeGreaterThan(1);
    const einer = new Set([vortag[0].kennung]);
    expect(offeneSchritte(schritte, -1, einer).map(({ kennung }) => kennung)).toEqual(expect.arrayContaining([vortag[1].kennung]));
    expect(offeneSchritte(schritte, 0, einer)).toEqual([]);
    expect(offeneSchritte(schritte, uhr('23:59'), einer).every(({ von }) => von >= 0)).toBe(true);
    expect(offeneSchritte(schritte, 1440 + uhr('12:00'), einer)).toEqual([]);
  });

  /** Vier Schritte an zwei Tagen vor dem Essen, einer am Tag selbst */
  const mitZweiTagen = [[-2000, 'fond'], [-1980, 'marinade'], [-600, 'suppe'], [-500, 'kohl'], [900, 'sauce']]
    .map(([von, kennung]) => ({ kennung, art: 'arbeit', von, bis: von + 10 }));

  it('jeder Tag davor zählt für sich: Am zweiten mahnt niemand mehr, was am ersten dran war', () => {
    const um = (jetzt, ...erledigt) => offeneSchritte(mitZweiTagen, jetzt, new Set(erledigt)).map(({ kennung }) => kennung);
    expect(um(-1900, 'fond')).toEqual(['marinade']);
    expect(um(-1400, 'fond')).toEqual([]);
    expect(um(-400, 'fond')).toEqual(['suppe', 'kohl']);
    expect(um(-400, 'suppe')).toEqual(['kohl']);
    expect(um(1000, 'suppe')).toEqual(['sauce']);
  });

  it('zählt an den Tagen davor, was keinen Haken hat; hat dort niemand abgehakt, weiß man nichts', () => {
    const zuTun = schritte.filter(({ von, art }) => von < 0 && art !== 'laeuft');
    expect(ohneHakenDavor(schritte, new Set(), 0)).toBe(null);
    expect(ohneHakenDavor(schritte, new Set(amTag.map(({ kennung }) => kennung)), 0)).toBe(null);
    expect(ohneHakenDavor(schritte, new Set([zuTun[0].kennung]), 0)).toBe(zuTun.length - 1);
    expect(ohneHakenDavor(schritte, alle, 0)).toBe(0);
    expect(ohneHakenDavor(amTag, alle, 0)).toBe(null);
  });

  it('am zweiten von zwei Tagen zählt dabei nur der erste, ohne Uhr keiner', () => {
    const fehlen = (ab, ...erledigt) => ohneHakenDavor(mitZweiTagen, new Set(erledigt), ab);
    expect([-Infinity, -1440, 0].map((ab) => fehlen(ab, 'fond'))).toEqual([null, 1, 3]);
    expect([-1440, 0].map((ab) => fehlen(ab, 'suppe'))).toEqual([null, 3]);
  });
});

describe('Eigene Aufgaben', () => {
  const eigenes = (id, von, minuten, mehr = {}) => ({ id, name: id, minuten, personen: 1, von, bis: null, unterbrechbar: false, ...mehr });
  const mit = (...ereignisse) => ({
    ...wild,
    ereignisse,
    zeilen: [...wild.zeilen, ...ereignisse.map(({ id, von, minuten, personen }) => ({ art: 'ereignis', ereignis: id, von, bis: von + minuten, personen }))]
      .sort((a, b) => a.von - b.von || b.bis - a.bis),
  });
  const getraenke = eigenes('Getränke kalt stellen', uhr('8:00'), 10);
  const bescherung = eigenes('Bescherung', uhr('20:50'), 15, { personen: 2 });
  const gaeste = eigenes('Gäste kommen', uhr('19:00'), 15, { personen: 0 });

  it('stehen zwischen den Schritten, mit Dauer; für zwei steht „beide“ dabei', () => {
    const schritte = baueSchritte(mit(gaeste, bescherung));
    expect(schritte.map(({ von }) => von)).toEqual(schritte.map(({ von }) => von).sort((a, b) => a - b));
    const texte = schritte.filter(({ art }) => art === 'ereignis').map((schritt) => schrittText(schritt, werkzeug()));
    expect(texte).toEqual([
      { titel: 'Gäste kommen', dauer: '15 Min.', details: [], hinweise: [] },
      { titel: 'Bescherung', dauer: '15 Min.', details: ['beide'], hinweise: [] },
    ]);
    expect(schrittText(baueSchritte(mit(eigenes('x', 500, 5, { name: '' }))).find(({ art }) => art === 'ereignis'), werkzeug()).titel).toBe('Aufgabe');
  });

  it('sagen dazu, woran sie hängen, solange es das im Plan gibt', () => {
    const an = (bezug) => schrittText(baueSchritte(mit(getraenke, { ...bescherung, bezug })).find(({ kennung }) => kennung === 'e|Bescherung'), werkzeug()).details;
    const { gang, gericht, abschnitt } = wild.zeilen.find(({ art }) => art === 'abschnitt');
    const { kurz } = wild.rezepte[gericht].abschnitte[abschnitt];
    const [vorspeise] = wild.gaenge;
    expect(an({ lage: 'nach', abstand: 0, gang: vorspeise.id })).toEqual(['beide', `nach „${vorspeise.name}“`]);
    expect(an({ lage: 'nach', abstand: 5, gang, gericht, abschnitt })).toEqual(['beide', `nach „${kurz.de}“`]);
    expect(an({ lage: 'vor', abstand: 0, ereignis: 'Getränke kalt stellen' })).toEqual(['beide', 'vor „Getränke kalt stellen“']);
    expect(an({ lage: 'vor', abstand: 0, ereignis: 'weg' })).toEqual(['beide']);
    const inFolie = wild.zeilen.find(({ ersatz }) => ersatz === 'folie');
    expect(an({ lage: 'nach', abstand: 0, gang: inFolie.gang, gericht: inFolie.gericht, abschnitt: inFolie.abschnitt })).toEqual(['beide', 'nach „In Folie ruhen lassen“']);
  });

  it('haben eine eigene Kennung für ihren Haken', () => {
    expect(baueSchritte(mit(gaeste, bescherung)).filter(({ art }) => art === 'ereignis').map(({ kennung }) => kennung)).toEqual(['e|Gäste kommen', 'e|Bescherung']);
  });

  it('eine Zeile ohne ihr Ereignis fällt weg, statt die Ansicht umzuwerfen', () => {
    expect(baueSchritte({ ...mit(gaeste), ereignisse: undefined })).toHaveLength(baueSchritte(wild).length);
  });

  it('zählen nicht als Handarbeit, nicht als Aufstehen und nicht als erster Handgriff', () => {
    const summe = (plan, feld) => baueBloecke(plan).reduce((alles, block) => alles + block[feld], 0);
    const plan = mit(getraenke, bescherung, gaeste);
    expect([summe(plan, 'arbeit'), summe(plan, 'aufstehen')]).toEqual([summe(wild, 'arbeit'), summe(wild, 'aufstehen')]);
    expect(ersterHandgriff(plan)).toEqual(ersterHandgriff(wild));
  });

  it('die Mise en Place sagt in jeder Sprache, was zu tun ist, und mit ihr geht es in der Küche los', () => {
    const beginn = ersterHandgriff(wild).von;
    const plan = mit(eigenes('Duschen', beginn - 60, 15), eigenes('Mise en Place', beginn - 20, 20, { bezug: { lage: 'vor', abstand: 0, kochbeginn: true } }));
    const mise = baueSchritte(plan).find(({ kennung }) => kennung === 'e|Mise en Place');
    expect(schrittText(mise, werkzeug())).toEqual({
      titel: 'Mise en Place', dauer: '20 Min.', details: ['nach allen Vorbereitungen'], hinweise: ['Zutaten, Vorbereitetes und Geräte bereitstellen, abwiegen. Gekühltes bleibt im Kühlschrank.'],
    });
    expect(schrittText(mise, werkzeug('en'))).toMatchObject({ details: ['after all the prep'], hinweise: [expect.stringContaining('Get out your ingredients')] });
    expect(schrittText(mise, werkzeug('fr'))).toMatchObject({ details: ['après tous les préparatifs'], hinweise: [expect.stringContaining('Sors les ingrédients')] });
    expect(ersterHandgriff(plan)).toMatchObject({ ereignis: 'Mise en Place' });
    expect(ersterHandgriff(plan, beginn)).toEqual(ersterHandgriff(wild));
  });

  it('ohne Haken am Vortag fehlt nichts, was sich mit „Vorbereitung erledigt?“ nachholen ließe', () => {
    const amVortag = eigenes('Mise en Place', ersterHandgriff(wild).von - 20, 20);
    expect(amVortag.von).toBeLessThan(0);
    const abgehakt = new Set(baueSchritte(wild).map(({ kennung }) => kennung));
    expect(ohneHakenDavor(baueSchritte(mit(amVortag)), abgehakt, 0)).toBe(0);
    expect(ohneHakenDavor(baueSchritte(mit(amVortag)), new Set(['e|Mise en Place']), 0)).toBe(null);
  });

  it('ein Block nur aus Ereignissen heißt wie sie und behauptet keine Handarbeit', () => {
    const block = baueBloecke(mit(getraenke, eigenes('Duschen', uhr('8:20'), 30))).find(({ von }) => von === uhr('8:00'));
    expect(blockText(block, werkzeug())).toEqual({ titel: 'Getränke kalt stellen, Duschen', unterzeile: expect.stringMatching(/^danach .* Pause$/) });
  });

  it('wer damit beschäftigt ist, sieht es als „Jetzt dran“; was niemanden braucht, nicht', () => {
    const schritte = baueSchritte(mit(getraenke, eigenes('Post', uhr('8:30'), 20, { personen: 0 })));
    expect(naechsterSchritt(schritte, uhr('8:05'))).toMatchObject({ laeuft: true, schritt: { ereignis: { name: 'Getränke kalt stellen' } } });
    expect(naechsterSchritt(schritte, uhr('8:15'))).toMatchObject({ laeuft: false, schritt: { ereignis: { name: 'Post' } } });
    expect(naechsterSchritt(schritte, uhr('8:35'))).toMatchObject({ laeuft: false, schritt: { art: 'arbeit' } });
  });
});

const menge = (gericht, faktor) => ({ art: 'grosse_menge', gericht, faktor });

describe('mengenText', () => {
  it('fasst alle Gerichte in einem Satz zusammen', () => {
    expect(mengenText([menge('rotkohl', 3), { art: 'folie' }, menge('rehruecken', 4)], werkzeug()))
      .toBe('Viel mehr als im Rezept: Rotkohl (3-fach), Rehrücken (4-fach). Diese Zeiten sind hochgerechnet, plane Reserve ein.');
  });

  it('nennt ab drei Gerichten nur ihre Zahl und die größte Menge', () => {
    const w = werkzeug('de', { ...TITEL, fond: 'Fond' });
    expect(mengenText([menge('rotkohl', 3), menge('rehruecken', 4), menge('fond', 2.5), menge('geheim', 9)], w))
      .toBe('3 Rezepte kochst du in viel größerer Menge, bis zu 4-fach. Diese Zeiten sind hochgerechnet, plane Reserve ein.');
  });

  it('schweigt ohne große Mengen und bei Rezepten, die der Betrachter nicht lesen darf', () => {
    expect(mengenText([{ art: 'folie' }], werkzeug())).toBe(null);
    expect(mengenText([menge('geheim', 3)], werkzeug())).toBe(null);
  });
});

describe('Texte', () => {
  it('Handarbeit, Hineinschieben, Herausnehmen und Vorheizen', () => {
    const [vorheizen] = baueSchritte(wild).filter(({ art }) => art === 'vorheizen');
    expect(schrittText(vorheizen, werkzeug()).titel).toBe('Ofen vorheizen');
    const [start, ende] = schrittMit('Reh braten, ab und zu begießen').filter(({ art }) => art !== 'vorheizen');
    expect(schrittText(start, werkzeug())).toMatchObject({ titel: 'Reh braten, ab und zu begießen', details: expect.arrayContaining(['ab und zu nachsehen', 'Rehrücken']) });
    expect(schrittText(start, werkzeug()).dauer).toMatch(/^läuft \d+ Min\.$/);
    // Bei zwei Töpfen desselben Rezepts sagt erst der Schritt, welcher gemeint ist
    expect(schrittText(ende, werkzeug())).toMatchObject({ titel: 'Aus dem Ofen nehmen', dauer: null, details: ['Reh braten, ab und zu begießen', 'Rehrücken'] });
    const [hacken] = schrittMit('Schalotten und Knoblauch hacken');
    expect(schrittText(hacken, werkzeug())).toEqual({ titel: 'Schalotten und Knoblauch hacken', dauer: '8 Min.', details: ['Maronensuppe'], hinweise: expect.any(Array) });
  });

  it('das Reh ruht in Folie, mit Grund', () => {
    const [folie] = baueSchritte(wild).filter((schritt) => schritt.folie && schritt.art !== 'ende');
    const text = schrittText(folie, werkzeug());
    expect(text.titel).toBe('In Folie ruhen lassen');
    expect(text.hinweise).toContain('Der Ofen ist dann für Fächerkartoffeln belegt, deshalb Folie statt Ofen.');
    const [ende] = baueSchritte(wild).filter((schritt) => schritt.folie && schritt.art === 'ende');
    expect(['de', 'en', 'fr'].map((sprache) => schrittText(ende, werkzeug(sprache)).titel)).toEqual(['Aus der Folie nehmen', 'Take out of the foil', 'Retirer le papier aluminium']);
  });

  it('Aufwärmen steht als eigener Schritt da, „kalt stellen“ beim Kochen davor', () => {
    const plan = planVon([{
      id: 'g', art: 'hauptgang', beginn: uhr('20:00'), gerichte: [
        { id: 'suppe', portionen: 4, portionenBasis: 4, abschnitte: [ab('a1', 'Suppe rösten', 20, 'hand+umluft180', [], 5, { stufe: 'kuehl', heissWeiter: true }), ab('a2', 'Anrichten', 5, 'hand', ['a1'], 5)] },
        { id: 'braten', portionen: 4, portionenBasis: 4, abschnitte: [ab('b1', 'Braten vorbereiten', 90, 'hand', [], 5)] },
      ],
    }, { id: 'd', art: 'dessert', beginn: uhr('21:00'), gerichte: [] }], ['Hauptspeise', 'Dessert']);
    const w = werkzeug('de', { suppe: 'Kürbissuppe', braten: 'Braten' });
    const schritte = schrittMit('Suppe rösten', plan).filter(({ art }) => art !== 'vorheizen');
    expect(schritte.map(({ art, aufwaermen }) => [art, aufwaermen])).toEqual([['arbeit', false], ['start', true], ['ende', true]]);
    const [arbeit, start, ende] = schritte.map((schritt) => schrittText(schritt, w));
    expect(arbeit).toMatchObject({ titel: 'Suppe rösten', hinweise: [expect.stringMatching(/^Danach .* in den Kühlschrank\.$/)] });
    expect(start).toEqual({ titel: 'Aufwärmen', dauer: 'läuft 10 Min.', details: expect.arrayContaining(['aus „Suppe rösten“', 'Umrühren', 'Kürbissuppe']), hinweise: [] });
    expect(start.details.join()).not.toContain('Ofen');
    expect(ende).toMatchObject({ titel: 'Vom Herd nehmen', details: ['aus „Suppe rösten“', 'Kürbissuppe'], hinweise: [] });
  });

  it('„abdecken“ steht beim Anrichten, nicht beim Servieren', () => {
    const plan = planVon([{
      id: 'g', art: 'hauptgang', beginn: uhr('20:00'), gerichte: [
        { id: 'salat', portionen: 4, portionenBasis: 4, abschnitte: [ab('a1', 'Salat anrichten', 10, 'hand', [], 5, { stufe: 'bereit' })] },
        { id: 'braten', portionen: 4, portionenBasis: 4, abschnitte: [ab('b1', 'Braten vorbereiten', 60, 'hand', [], 5)] },
      ],
    }, { id: 'd', art: 'dessert', beginn: uhr('21:00'), gerichte: [] }], ['Hauptspeise', 'Dessert']);
    const [anrichten] = schrittMit('Salat anrichten', plan);
    expect(schrittText(anrichten, werkzeug('de', { salat: 'Feldsalat' }))).toMatchObject({
      titel: 'Salat anrichten', details: ['Feldsalat'], hinweise: [expect.stringMatching(/^Danach .* abgedeckt stehen lassen\. Dressing erst beim Servieren\.$/)],
    });
  });

  it('ohne lesbares Rezept steht der Schritt da, nur ohne Titel des Rezepts', () => {
    const [hacken] = schrittMit('Schalotten und Knoblauch hacken');
    expect(schrittText(hacken, werkzeug('de', {})).details).toEqual([]);
    expect(blockText(baueBloecke(wild)[0], werkzeug('de', {})).titel).toBe('Enthäuten und in die Marinade legen');
  });

  it('Blöcke heißen nach dem, wozu sie führen', () => {
    expect(baueBloecke(wild).map((block) => blockText(block, werkzeug()).titel)).toEqual([
      'Rehrücken vorbereiten', 'Kochen bis zum ersten Gang', 'Hauptspeise fertig machen', 'Dessert fertig machen',
    ]);
    expect(blockText(baueBloecke(wild)[0], werkzeug()).unterzeile).toBe('25 Min. Handarbeit');
  });

  it('ab drei Rezepten zählt die Überschrift nur noch', () => {
    const titel = (...rezepte) => blockText({ schritte: rezepte.map((gericht) => ({ gericht })), arbeit: 20, aufstehen: 0, gaenge: [] }, werkzeug()).titel;
    expect(titel('rehruecken', 'rotkohl', 'rehruecken')).toBe('Rehrücken, Rotkohl vorbereiten');
    expect(titel('rehruecken', 'rotkohl', 'maronensuppe')).toBe('Vorarbeit für 3 Rezepte');
  });

  it.each(['de', 'en', 'fr'])('jeder Hinweis des Planers hat auf %s einen Satz ohne offene Platzhalter', (sprache) => {
    const w = werkzeug(sprache, { ...TITEL, fond: 'Fond' });
    const hinweise = [
      { art: 'folie', wegen: [{ gericht: 'rotkohl' }] },
      { art: 'warten', minuten: 30, profil: 10 },
      { art: 'warten', minuten: 30, profil: 0 },
      { art: 'kalt_stellen', minuten: 300, aufwaermen: true },
      { art: 'kalt_stellen', minuten: 300, aufwaermen: false },
      { art: 'abdecken', minuten: 60 },
      { art: 'betreuung_am_tisch', von: 1170, bis: 1190 },
      { art: 'verlinktes_rezept', rezept: 'fond', bis: 1000 },
      { art: 'vorarbeit_fertig', bis: 1110 },
    ];
    const mengen = [menge('rotkohl', 3), menge('rehruecken', 2.5), menge('fond', 2)];
    [mengenText(mengen.slice(0, 2), w), mengenText(mengen, w), ...hinweise.map((hinweis) => hinweisText(hinweis, w))].forEach((text) => {
      expect(text).toBeTruthy();
      expect(text).not.toMatch(/[{}]|undefined|null/);
    });
    expect(hinweisText({ art: 'etwas_neues' }, w)).toBe(null);
  });
});

/** Von Hand gebauter Plan: `[Gericht, Schritt, von, bis, mehr am Abschnitt, mehr an der Zeile]` */
function planAus(zeilen, { hinweise = [], gaenge = [['Vorspeise', '18:30'], ['Hauptgang', '19:30']], ...mehr } = {}) {
  const rezepte = {};
  for (const [gericht, text, , , abschnitt] of zeilen) {
    rezepte[gericht] ??= { abschnitte: {} };
    rezepte[gericht].abschnitte[text] = { kurz: { de: text, en: text, fr: text }, haende: true, betreuung: 'dauernd', geraet: 'keins', grad: null, heizart: null, ...abschnitt };
  }
  return {
    personen: 1,
    gaenge: gaenge.map(([name, beginn], i) => ({ id: `g${i}`, name, beginn: uhr(beginn), tischBis: uhr(beginn) + 30, gerichte: [] })),
    rezepte,
    zeilen: zeilen.map(([gericht, abschnitt, von, bis, , zeile]) => ({ art: 'abschnitt', von: uhr(von), bis: uhr(bis), gang: 'g1', gericht, abschnitt, ...zeile })),
    hinweise,
    ...mehr,
  };
}
const HERD = { haende: false, betreuung: 'ab_und_zu', geraet: 'herd' };
const KUEHL = { haende: false, betreuung: 'keine', geraet: 'kuehlschrank' };
const griff = (wann, art) => ({ art: 'griff', wann, griff: art });
const texte = (schritte) => schritte.map((schritt) => schrittText(schritt, werkzeug()).titel);

describe('Schneiden am Stück', () => {
  const kalt = (gericht, abschnitt) => ({ art: 'kalt_stellen', gang: 'g1', gericht, abschnitt, minuten: 120 });
  const schritt = (gericht, abschnitt, klasse) => ({ gang: 'g1', gericht, abschnitt, klasse });
  const ZEILEN = [
    ['suppe', 'Brühe ansetzen', '13:00', '13:10'],
    ['salat', 'Radieschen schneiden', '14:00', '14:20'],
    ['kohl', 'Kohl hobeln', '14:20', '14:40'],
    ['creme', 'Vom Herd nehmen', '14:30', '14:30', HERD, griff('ende', 'vom_herd')],
    ['lachs', 'Lachs schneiden', '14:40', '15:00'],
    ['kohl', 'Kohl anbraten', '15:10', '15:25'],
    ['kohl', 'Kohl anrichten', '18:15', '18:25'],
    ['lachs', 'Lachs braten', '19:10', '19:25'],
  ];
  const amStueck = (mehr) => ({
    art: 'schneiden', von: uhr('14:00'), bis: uhr('15:00'), ordnung: 'nach_art',
    schritte: [schritt('salat', 'Radieschen schneiden', 'frisch'), schritt('kohl', 'Kohl hobeln', 'garen'), schritt('lachs', 'Lachs schneiden', 'roh')], ...mehr,
  });
  const plan = (mehr, weitere = [kalt('lachs', 'Lachs schneiden')]) => planAus(ZEILEN, { hinweise: [amStueck(mehr), ...weitere] });
  const block = (x) => baueBloecke(x).find(({ schneiden }) => schneiden);

  it('ist ein eigener Block zwischen der übrigen Vorarbeit, samt dem, was nebenbei anliegt', () => {
    const bloecke = baueBloecke(plan());
    expect(bloecke.map(({ von, schneiden }) => [von, Boolean(schneiden)])).toEqual([
      [uhr('13:00'), false], [uhr('14:00'), true], [uhr('15:10'), false], [uhr('18:15'), false], [uhr('19:10'), false],
    ]);
    const { schneiden } = bloecke[1];
    expect(schneiden.gruppen.map(({ art, schritte }) => [art, texte(schritte)])).toEqual([
      ['frisch', ['Radieschen schneiden']], ['garen', ['Kohl hobeln']], ['roh', ['Lachs schneiden']],
    ]);
    expect(texte(schneiden.neben)).toEqual(['Vom Herd nehmen']);
    expect(schneiden).toMatchObject({ kuehlen: true, rohes: true });
    expect(blockText(bloecke[1], werkzeug())).toEqual({ titel: 'Schneiden', unterzeile: '3 Aufgaben für 3 Rezepte, bis 15:00 Uhr' });
    // Kein Schritt geht verloren
    expect(bloecke.flatMap(({ schritte }) => schritte)).toHaveLength(ZEILEN.length);
  });

  it('nennt die Reihenfolge nur, soweit der Plan sie einhält', () => {
    const titel = (x) => block(x).schneiden.gruppen.map((_gruppe, i) => gruppenText(block(x).schneiden, i, werkzeug().t).titel);
    expect(titel(plan())).toEqual(['Zuerst Salat, Kräuter und Obst', 'Dann, was noch gegart wird', 'Zuletzt rohes Fleisch und roher Fisch']);
    expect(titel(plan({ ordnung: 'rohes_zuletzt' }))).toEqual(['Zuerst alles andere', 'Zuletzt rohes Fleisch und roher Fisch']);
    expect(titel(plan({ ordnung: undefined }))).toEqual([null]);
    expect(titel(plan({ schritte: amStueck().schritte.slice(1) }))).toEqual(['Zuerst, was noch gegart wird', 'Zuletzt rohes Fleisch und roher Fisch']);
    expect(gruppenText(block(plan()).schneiden, 2, werkzeug().t).text).toBe('Für Fleisch und Fisch je ein eigenes Brett und Messer, danach heiß abwaschen.');
  });

  it('auf der Karte steht an Rohem das eigene Brett', () => {
    const [lachs] = baueSchritte(plan()).filter(({ klasse }) => klasse === 'roh');
    expect(schrittText(lachs, werkzeug()).hinweise).toEqual(['Eigenes Brett und Messer, danach heiß abwaschen.', 'Danach 2 Std. in den Kühlschrank.']);
  });

  it('ohne den Hinweis oder wenn mittendrin serviert wird, gibt es keinen Block', () => {
    expect(block(planAus(ZEILEN))).toBeUndefined();
    const mittendrin = planAus(ZEILEN, { hinweise: [amStueck()], gaenge: [['Mittagessen', '14:30'], ['Hauptgang', '19:30']] });
    expect(block(mittendrin)).toBeUndefined();
    expect(baueBloecke(mittendrin).flatMap(({ gaenge }) => gaenge.map(({ name }) => name))).toEqual(['Mittagessen', 'Hauptgang']);
  });

  it('auf dem Tablet steht die Vorarbeit danach in der zweiten Spalte', () => {
    expect(verteileAufSpalten(baueBloecke(plan())).map(({ art, bloecke }) => [art, bloecke.map(({ von }) => von)])).toEqual([
      ['vorher', [uhr('13:00'), uhr('14:00')]], ['bisErsterGang', [uhr('15:10'), uhr('18:15')]], ['danach', [uhr('19:10')]],
    ]);
  });

  it('auf Englisch und Französisch steht kein deutsches Wort', () => {
    for (const sprache of ['en', 'fr']) {
      const w = werkzeug(sprache);
      const { schneiden } = block(plan());
      const alles = [blockText(block(plan()), w).titel, ...schneiden.gruppen.flatMap((_gruppe, i) => Object.values(gruppenText(schneiden, i, w.t))), w.t('kuehlenRoh'), w.t('eigenesBrett')].join(' ');
      expect(alles).not.toMatch(/schneid|Zuerst|Dann,|roh(es|er)|Brett|Kühl/i);
    }
  });
});

describe('baueKarte', () => {
  // Zwei Personen: A schneidet und brät, B rührt und hat danach frei; der Fond köchelt, die Creme kühlt
  const ZEILEN = [
    ['fond', 'Ofen', '13:50', '14:00', { haende: false, betreuung: 'keine', geraet: 'ofen', grad: 180, heizart: 'umluft' }, { art: 'vorheizen' }],
    ['creme', 'Kühlen', '13:50', '18:00', KUEHL],
    ['kohl', 'Kohl hobeln', '14:00', '14:30'],
    ['creme', 'Creme rühren', '14:00', '14:20'],
    ['fond', 'Fond köcheln', '14:05', '15:05', HERD, griff('start', 'aufsetzen')],
    ['fond', 'Fond köcheln', '14:05', '15:05', HERD],
    ['kohl', 'Kohl anbraten', '14:30', '14:45'],
    ['fond', 'Fond köcheln', '15:05', '15:05', HERD, griff('ende', 'abseihen')],
    ['salat', 'Salat anrichten', '16:00', '16:10'],
  ];
  const plan = planAus(ZEILEN, { personen: 2 });
  const schritte = baueSchritte(plan);
  const personen = new Map([['kohl|Kohl hobeln', 0], ['kohl|Kohl anbraten', 0], ['creme|Creme rühren', 1], ['salat|Salat anrichten', 1]].map(([x, person]) => [`g1|${x}`, person]));
  const kennung = (text) => schritte.find((x) => schrittText(x, werkzeug()).titel === text).kennung;
  const karte = (jetzt, { fertig = [], ...mehr } = {}) => {
    const { plaetze, nebenbei } = baueKarte(schritte, jetzt === null ? null : uhr(jetzt), new Set(fertig.map(kennung)), { personen, ...mehr });
    return {
      plaetze: plaetze.map(({ person, laeuft, schritt }) => [person, laeuft, texte([schritt])[0]]),
      nebenbei: nebenbei.map((zeile) => [zeile.art, zeile.um, texte([zeile.schritt])[0]]),
    };
  };

  it('zeigt je Person ihren Schritt; wer frei hat, sieht den nächsten', () => {
    expect(karte('14:10').plaetze).toEqual([[0, true, 'Kohl hobeln'], [1, true, 'Creme rühren']]);
    expect(karte('14:25').plaetze).toEqual([[0, true, 'Kohl hobeln'], [1, false, 'Salat anrichten']]);
    expect(karte('15:30').plaetze).toEqual([[1, false, 'Salat anrichten']]);
  });

  it('wer fertig ist, rückt auf seinem Platz weiter, der andere bleibt stehen', () => {
    expect(karte('14:10', { fertig: ['Kohl hobeln'] }).plaetze).toEqual([[0, false, 'Kohl anbraten'], [1, true, 'Creme rühren']]);
  });

  it('darunter: was jetzt anliegt, dann was läuft, mit Ende; was lange kühlt, erst kurz vorher', () => {
    expect(karte('14:06').nebenbei).toEqual([['jetzt', uhr('14:05'), 'Fond köcheln']]);
    expect(karte('14:12').nebenbei).toEqual([['laeuft', uhr('15:05'), 'Fond köcheln']]);
    expect(karte('14:06', { fertig: ['Fond köcheln'] }).nebenbei).toEqual([['laeuft', uhr('15:05'), 'Fond köcheln']]);
    expect(karte('15:06').nebenbei).toEqual([['jetzt', uhr('15:05'), 'Abseihen']]);
    expect(karte('17:40').plaetze).toEqual([]);
    expect(karte('15:58', { fertig: ['Abseihen'] }).nebenbei).toEqual([]);
  });

  it('das Herausnehmen nennt die Uhrzeit, zu der die Zeit um ist, und ist eine Minute vorher dran', () => {
    const brot = ['brot', 'Rösten', '14:00', '14:10', HERD];
    const roesten = baueSchritte(planAus([[...brot, griff('start', 'aufsetzen')], brot, ['brot', 'Rösten', '14:09', '14:10', HERD, griff('ende', 'vom_herd')], ['salat', 'Salat anrichten', '14:00', '14:25']], { personen: 2 }));
    const um = (jetzt) => baueKarte(roesten, uhr(jetzt), new Set([roesten[0].kennung]), { personen }).nebenbei.map((zeile) => [zeile.art, zeile.um, zeile.schritt.art]);
    expect(um('14:08')).toEqual([['laeuft', uhr('14:10'), 'start']]);
    expect(um('14:09')).toEqual([['jetzt', uhr('14:10'), 'ende']]);
  });

  it('kündigt den nächsten Handgriff an, wenn er bald kommt oder vor allem anderen', () => {
    expect(karte('13:55').nebenbei).toEqual([['laeuft', uhr('14:00'), 'Ofen vorheizen'], ['gleich', uhr('14:05'), 'Fond köcheln']]);
    expect(karte('10:00').nebenbei).toEqual([['gleich', uhr('13:50'), 'Ofen vorheizen']]);
    expect(karte(null)).toEqual({ plaetze: [[0, false, 'Kohl hobeln'], [1, false, 'Creme rühren']], nebenbei: [['gleich', uhr('13:50'), 'Ofen vorheizen']] });
  });

  it('nennt nicht schon das Ende von etwas, das gerade erst anzufangen ist', () => {
    const kurz = baueSchritte(planAus([['brot', 'Rösten', '14:00', '14:10', HERD, griff('start', 'aufsetzen')], ['brot', 'Rösten', '14:00', '14:10', HERD],
      ['brot', 'Rösten', '14:10', '14:10', HERD, griff('ende', 'vom_herd')], ['salat', 'Salat anrichten', '14:20', '14:25']], { personen: 2 }));
    const zeilen = (fertig) => baueKarte(kurz, uhr('14:01'), fertig, { personen }).nebenbei.map(({ art, schritt }) => [art, schritt.art]);
    expect(zeilen(new Set())).toEqual([['jetzt', 'start']]);
    expect(zeilen(new Set([kurz[0].kennung]))).toEqual([['laeuft', 'start']]);
  });

  it('was schon unter „Davor noch offen“ steht, läuft nicht noch einmal darunter', () => {
    const offene = schritte.filter(({ art }) => art === 'start');
    expect(karte('14:12', { offene }).nebenbei).toEqual([]);
  });

  it('allein ist ein fälliger Handgriff selbst der Schritt', () => {
    expect(karte('14:06', { personen: null })).toEqual({ plaetze: [[null, true, 'Fond köcheln']], nebenbei: [] });
    expect(karte('14:12', { personen: null, fertig: ['Kohl hobeln'] })).toEqual({ plaetze: [[null, true, 'Creme rühren']], nebenbei: [['laeuft', uhr('15:05'), 'Fond köcheln']] });
  });

  it('nur noch ein Handgriff übrig: Er steht auch zu zweit oben', () => {
    const fertig = ['Kohl hobeln', 'Creme rühren', 'Kohl anbraten', 'Salat anrichten'];
    expect(karte('14:30', { fertig }).plaetze).toEqual([[null, false, 'Abseihen']]);
  });

  it('was beide brauchen, steht einmal da; der Vortag nennt nicht schon den nächsten Tag', () => {
    const bescherung = { id: 'x', name: 'Bescherung', minuten: 30, personen: 2, von: uhr('17:00'), bis: null, unterbrechbar: false };
    const mit = baueSchritte({ ...plan, ereignisse: [bescherung], zeilen: [...plan.zeilen, { art: 'ereignis', ereignis: 'x', von: uhr('17:00'), bis: uhr('17:30'), personen: 2 }] });
    expect(baueKarte(mit, uhr('17:10'), new Set(), { personen }).plaetze).toEqual([expect.objectContaining({ person: null, laeuft: true })]);
    // Ist nur eine Person noch an etwas, steht daneben schon, was danach beide tun
    expect(baueKarte(mit, uhr('15:30'), new Set(), { personen }).plaetze.map(({ person, schritt }) => [person, texte([schritt])[0]])).toContainEqual([null, 'Bescherung']);
    const vorabend = baueSchritte(planAus([['kohl', 'Kohl hobeln', '14:00', '14:30'], ['creme', 'Creme rühren', '14:00', '14:20']], { personen: 2 }))
      .map((x) => (x.gericht === 'creme' ? { ...x, von: x.von - 1440, bis: x.bis - 1440 } : x)).sort((a, b) => a.von - b.von);
    expect(texte(baueKarte(vorabend, uhr('14:10') - 1440, new Set(), { personen }).plaetze.map((x) => x.schritt))).toEqual(['Creme rühren']);
  });

  it('sagt, wie lange es noch läuft und was dann zu tun ist', () => {
    const zeilen = (jetzt) => baueKarte(schritte, uhr(jetzt), new Set(), { personen }).nebenbei.map((zeile) => nebenbeiText(zeile, uhr(jetzt), werkzeug('de', { fond: 'Fond' })));
    expect(zeilen('14:20')).toEqual([{ titel: 'Fond köcheln', dauer: null, details: ['Fond'], hinweise: ['Noch 45 Min., dann: Abseihen.', 'Ab und zu nachsehen.'] }]);
    expect(zeilen('15:06')).toEqual([{ titel: 'Abseihen', dauer: null, details: ['jetzt', 'Fond köcheln', 'Fond'], hinweise: [] }]);
  });
});
