import { formatiereDauer, formatiereUhrzeit, formatiereZahl } from '../../i18n/format';
import { erstelleT } from '../../i18n/texte';
import ablaufTexte from '../../i18n/texte/ablauf';
import ablaufplanTexte from '../../i18n/texte/ablaufplan';
import { ab, uhr } from './__fixtures__/profil';
import { wildmenue } from './__fixtures__/testmenues';
import { erstellePlan } from './menuePlan';
import { planeAbend } from './planeAbend';
import { baueBloecke, baueSchritte, ersterHandgriff, naechsterSchritt, verteileAufSpalten } from './planAnsicht';
import { blockText, hinweisText, mengenText, schrittText } from './planTexte';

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
    expect(schritte.map(({ von }) => von)).toEqual(schritte.map(({ von }) => von).sort((a, b) => a - b));
    const arbeiten = wildmenue().flatMap((gang) => gang.gerichte).flatMap(({ abschnitte }) => abschnitte).filter((a) => a.haende).map((a) => a.kurz.de);
    expect(schritte.filter(({ art }) => art === 'arbeit').map(({ abschnitt }) => abschnitt.kurz.de).sort()).toEqual(arbeiten.sort());
  });

  it('was im Ofen läuft, steht beim Hineinschieben mit seiner Dauer und beim Herausnehmen', () => {
    const braten = schrittMit('Reh braten, ab und zu begießen').filter(({ art }) => art !== 'vorheizen');
    expect(braten.map(({ art }) => art)).toEqual(['start', 'ende']);
    expect(braten[0].bis - braten[0].von).toBeGreaterThanOrEqual(38);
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
});

describe('Eigene Ereignisse', () => {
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
    expect(schrittText(baueSchritte(mit(eigenes('x', 500, 5, { name: '' }))).find(({ art }) => art === 'ereignis'), werkzeug()).titel).toBe('Ereignis');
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
    expect(schrittText(ende, werkzeug())).toMatchObject({ titel: 'Aus dem Ofen nehmen', dauer: null });
    const [hacken] = schrittMit('Schalotten und Knoblauch hacken');
    expect(schrittText(hacken, werkzeug())).toEqual({ titel: 'Schalotten und Knoblauch hacken', dauer: '8 Min.', details: ['Maronensuppe'], hinweise: expect.any(Array) });
  });

  it('das Reh ruht in Folie, mit Grund', () => {
    const [folie] = baueSchritte(wild).filter((schritt) => schritt.folie && schritt.art !== 'ende');
    const text = schrittText(folie, werkzeug());
    expect(text.titel).toBe('In Folie ruhen lassen');
    expect(text.hinweise).toContain('Der Ofen ist dann für Fächerkartoffeln belegt, deshalb Folie statt Ofen.');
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
    expect(ende).toMatchObject({ titel: 'Vom Herd nehmen', hinweise: [] });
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
