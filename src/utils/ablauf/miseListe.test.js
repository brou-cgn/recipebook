/** Was bei der Mise en Place bereitstehen muss: Vorbereitetes und Zutaten je Gericht. */
import { anzahlBereit, bereitstellen, bereitZurMise, istMise } from './miseListe';
import { encodeRecipeLink } from '../recipeLinks';
import { ab, uhr } from './__fixtures__/profil';

/** Abschnitt zu einem Rezeptschritt, oder zu mehreren */
const teil = (id, text, schritte, nach = [], mehr = {}) => ab(id, text, 10, mehr.wo ?? 'hand', nach, 0, { schritte: [schritte].flat(), ...mehr });
const rezept = (id, ingredients, steps) => ({ id, portionen: 4, ingredients, steps });
/** @param {string} davor - Abschnitte, die getan sind: „s1 s2“ */
const liste = (gerichte, davor = '', laeuft = '') => bereitstellen(gerichte.map((eins) => ({ faktor: 1, serviert: true, ...eins })),
  ({ abschnitt }) => (davor.split(' ').includes(abschnitt) ? 'davor' : laeuft.split(' ').includes(abschnitt) ? 'laeuft' : 'danach'));
const zutat = ({ eigen, text, rest }) => eigen ?? `${text}${rest ? ' (Rest)' : ''}`;
const kurz = ({ gericht, teile, zutaten, offen }) => ({
  gericht,
  teile: teile.map(({ eigen, abschnitt }) => eigen ?? abschnitt.kurz.de),
  zutaten: zutaten.map(zutat),
  offen: offen.map(zutat),
});
const eine = (rezeptDaten, abschnitte, ...lage) => liste([{ id: 'a', rezept: rezeptDaten, abschnitte }], ...lage).map(kurz)[0];

const suppe = rezept('a', ['3 Schalotten', '2 EL Butter', '800 ml Brühe', '200 ml Sahne', 'Salz und Pfeffer', '1 Beet Kresse'],
  ['Schalotten hacken.', 'In der Butter andünsten, die Brühe angießen und kochen.', 'Pürieren, die Sahne zugeben und abschmecken.', 'Mit Kresse anrichten.']);
const suppenschritte = [
  teil('s1', 'Schalotten hacken', 1, [], { schneiden: true }), teil('s2', 'Andünsten und kochen', 2, ['s1']), teil('s3', 'Pürieren', 3, ['s2']), teil('s4', 'Anrichten', 4, ['s3']),
];

describe('Vorbereitetes', () => {
  it('nennt, was der nächste Schritt braucht, nicht die Schritte dahin', () => {
    expect(eine(suppe, suppenschritte, 's1')).toMatchObject({ teile: ['Schalotten hacken'] });
    expect(eine(suppe, suppenschritte, 's1 s2 s3')).toMatchObject({ teile: ['Pürieren'], zutaten: ['1 Beet Kresse'] });
  });

  it('mehrere Teile je mit ihrem letzten Schritt', () => {
    const zwei = [teil('s1', 'Kartoffeln schälen', 1), teil('s2', 'Butter schmelzen', 2), teil('s3', 'Backen', 3, ['s1', 's2'])];
    expect(eine(suppe, zwei, 's1 s2').teile).toEqual(['Kartoffeln schälen', 'Butter schmelzen']);
  });

  it('auch, was fertig ist und nur noch serviert wird', () => {
    expect(eine(suppe, suppenschritte, 's1 s2 s3 s4')).toEqual({ gericht: 'a', teile: ['Anrichten'], zutaten: [], offen: [] });
  });

  it('was noch auf dem Herd steht, holt niemand; auch seine Zutaten sind schon darin', () => {
    expect(eine(suppe, suppenschritte, 's1', 's2')).toMatchObject({ teile: [], zutaten: ['200 ml Sahne', 'Salz und Pfeffer', '1 Beet Kresse'] });
  });

  it('ein verlinktes Rezept ist ein Teil, wenn das andere erst kommt', () => {
    const fond = { id: 'fond', rezept: rezept('fond', ['1 kg Knochen'], ['Auskochen.']), serviert: false, abschnitte: [teil('f1', 'Fond auskochen', 1)] };
    const sauce = { id: 'a', rezept: rezept('a', [`400 ml ${encodeRecipeLink('fond', 'Kalbsfond')}`, '1 EL Stärke'], ['Den Fond mit Stärke binden.']), abschnitte: [teil('s1', 'Sauce binden', 1, [], { rezepte: ['fond'] })] };
    expect(liste([sauce, fond], 'f1').map(kurz)).toEqual([
      { gericht: 'a', teile: [], zutaten: ['1 EL Stärke'], offen: [] },
      { gericht: 'fond', teile: ['Fond auskochen'], zutaten: [], offen: [] },
    ]);
    // Ist auch die Sauce fertig, steckt der Fond darin
    expect(liste([sauce, fond], 'f1 s1').map(({ gericht }) => gericht)).toEqual(['a']);
    // Steht der Fond nicht im Plan, muss er selbst bereitstehen
    expect(liste([sauce]).map(kurz)[0].zutaten).toEqual(['400 ml Kalbsfond', '1 EL Stärke']);
  });
});

describe('Zutaten', () => {
  it('ist noch nichts getan, alle, in den Mengen des Abends; ohne Überschriften, Wasser und leere Zeilen', () => {
    const zutaten = ['200 g Mehl', { type: 'heading', text: 'Teig' }, { type: 'ingredient', text: '2 Eier' }, '', null, '500 ml Wasser', 'Salz'];
    expect(liste([{ id: 'a', rezept: rezept('a', zutaten, ['Kochen']), faktor: 1.5, abschnitte: suppenschritte }])[0].zutaten.map(({ text }) => text)).toEqual(['300 g Mehl', '3 Eier', 'Salz']);
  });

  it('sonst nur die für das, was noch kommt', () => {
    expect(eine(suppe, suppenschritte, 's1')).toMatchObject({ zutaten: ['2 EL Butter', '800 ml Brühe', '200 ml Sahne', 'Salz und Pfeffer', '1 Beet Kresse'], offen: [] });
    expect(eine(suppe, suppenschritte, 's1 s2').zutaten).toEqual(['200 ml Sahne', 'Salz und Pfeffer', '1 Beet Kresse']);
  });

  const zweimal = (zutaten, erst, dann, mehr = {}) => eine(rezept('a', zutaten, [erst, dann]), [teil('s1', erst, 1, [], mehr), teil('s2', dann, 2, ['s1'])], 's1');

  it('ist ein Teil davon schon verarbeitet, bleibt der Rest', () => {
    expect(zweimal(['80 g Butter'], 'Butter unterrühren', 'In Butter braten').zutaten).toEqual(['Butter (Rest)']);
    expect(zweimal(['4 Tomaten'], 'Tomaten würfeln', 'Die restlichen Tomaten zugeben').zutaten).toEqual(['Tomaten (Rest)']);
    // Ohne Menge gibt es keinen Rest
    expect(zweimal(['Salz und Pfeffer'], 'Salzen', 'Noch einmal abschmecken').zutaten).toEqual(['Salz und Pfeffer']);
  });

  it('nicht aber, wenn der Schritt nur weiterverarbeitet, was schon vorbereitet ist', () => {
    expect(zweimal(['800 g Rehrücken'], 'Rehrücken in Medaillons schneiden', 'Das Reh braten')).toMatchObject({ teile: ['Rehrücken in Medaillons schneiden'], zutaten: [] });
    expect(zweimal(['1 Bund Petersilie'], 'Petersilie hacken', 'Petersilie darüberstreuen', { schneiden: true }).zutaten).toEqual([]);
  });

  it('dieselbe Zutat in zwei Zeilen: Die beschriebene gehört nur zu ihrem Schritt', () => {
    expect(zweimal(['80 g Zucker', '4 EL brauner Zucker'], 'Mit dem Zucker aufkochen', 'Mit dem braunen Zucker bestreuen').zutaten).toEqual(['4 EL brauner Zucker']);
    expect(zweimal(['80 g Butter', '20 g Butter für die Form'], 'Butter in den Teig rühren', 'Butter in die Form geben').zutaten).toEqual(['Butter (Rest)', 'Butter für die Form (Rest)']);
  });

  it('teilen sich zwei Abschnitte einen Rezeptschritt, sagt ihr Name, was wohin gehört; sonst zählt es für den, der noch kommt', () => {
    const daten = rezept('a', ['2 Zwiebeln', '3 EL Öl', '1 Lorbeerblatt'], ['Die Zwiebeln würfeln und mit dem Lorbeer im Öl andünsten.']);
    expect(eine(daten, [teil('s1', 'Zwiebeln würfeln', 1), teil('s2', 'Im Öl andünsten', 1, ['s1'])], 's1').zutaten).toEqual(['3 EL Öl', '1 Lorbeerblatt']);
  });

  it('was kein Schritt nennt, steht eigens da, außer einer nimmt „alle Zutaten“', () => {
    expect(eine(rezept('a', ['4 Tomaten', '1 Lorbeerblatt'], ['Tomaten würfeln.', 'Die Tomaten kochen.']), [teil('s1', 'Tomaten würfeln', 1), teil('s2', 'Kochen', 2, ['s1'])], 's1').offen).toEqual(['1 Lorbeerblatt']);
    expect(eine(rezept('a', ['4 Tomaten', '1 Lorbeerblatt'], ['Tomaten würfeln.', 'Mit den übrigen Zutaten kochen.']), [teil('s1', 'Tomaten würfeln', 1), teil('s2', 'Kochen', 2, ['s1'])], 's1')).toMatchObject({ zutaten: ['1 Lorbeerblatt'], offen: [] });
    // Diesen Rezeptschritt kennt der Ablauf nicht
    expect(eine(rezept('a', ['4 Tomaten', '1 Bund Schnittlauch'], ['Tomaten würfeln.', 'Kochen.', 'Mit Schnittlauch servieren.']), [teil('s1', 'Tomaten würfeln', 1), teil('s2', 'Kochen', 2, ['s1'])], 's1').offen).toEqual(['1 Bund Schnittlauch']);
  });

  it('von einem Rezept, das jemand nicht lesen darf, nur das Vorbereitete', () => {
    expect(liste([{ id: 'a', rezept: null, abschnitte: suppenschritte }], 's1')).toMatchObject([{ teile: [{}], zutaten: [], offen: [], unlesbar: true }]);
    expect(liste([{ id: 'a', rezept: null, abschnitte: suppenschritte }], 's1 s2 s3 s4')[0]).not.toHaveProperty('unlesbar');
  });
});

it('anzahlBereit zählt, was herauszustellen ist', () => {
  expect(anzahlBereit(liste([{ id: 'a', rezept: suppe, abschnitte: suppenschritte }], 's1 s2'))).toBe(4);
  expect(anzahlBereit([])).toBe(0);
});

it('istMise: am Namen, wie immer er geschrieben ist', () => {
  expect([{ name: 'Mise en Place' }, { name: ' mise en place ' }, { name: 'Tisch decken' }, { name: null }, {}].map(istMise)).toEqual([true, true, false, false, false]);
});

describe('Im gespeicherten Plan', () => {
  const zeile = (gericht, abschnitt, von, minuten = 10, gang = 'g1') => ({ art: 'abschnitt', gang, gericht, abschnitt, von: uhr(von), bis: uhr(von) + minuten });
  const aufgabe = (id, von, minuten = 20) => ({ art: 'ereignis', ereignis: id, von: uhr(von), bis: uhr(von) + minuten });
  const alsPlan = (abschnitte) => Object.fromEntries(abschnitte.map(({ id, ...felder }) => [id, felder]));
  const plan = (mehr = {}) => ({
    gaenge: [{ id: 'g1', beginn: uhr('19:00'), gerichte: ['a'] }],
    ereignisse: [{ id: 'mise', name: 'Mise en Place' }],
    rezepte: { a: { portionen: 8, gang: 'g1', abschnitte: alsPlan(suppenschritte) } },
    zeilen: [zeile('a', 's1', '16:00'), zeile('a', 's2', '16:10', 40), aufgabe('mise', '18:00'), zeile('a', 's3', '18:20'), zeile('a', 's4', '18:50')],
    hinweise: [], ...mehr,
  });
  const zur = (seiner, id = 'mise', recipes = [suppe]) => bereitZurMise(seiner, recipes, id);

  it('zählt, was vor ihr und nach ihr liegt, in den Portionen des Abends', () => {
    expect(zur(plan()).map(kurz)).toEqual([{ gericht: 'a', teile: ['Andünsten und kochen'], zutaten: ['400 ml Sahne', 'Salz und Pfeffer', '2 Beet Kresse'], offen: [] }]);
  });

  it('zieht jemand sie vor alles, stehen alle Zutaten da', () => {
    expect(zur(plan({ zeilen: [aufgabe('mise', '15:00'), zeile('a', 's1', '16:00'), zeile('a', 's2', '16:10', 40), zeile('a', 's3', '18:20'), zeile('a', 's4', '18:50')] })).map(kurz)[0])
      .toMatchObject({ teile: [], zutaten: ['6 Schalotten', '4 EL Butter', '1600 ml Brühe', '400 ml Sahne', 'Salz und Pfeffer', '2 Beet Kresse'] });
  });

  it('gibt es später noch eine, etwa am Tag des Essens, zählt für die erste nur das bis dahin', () => {
    const zwei = plan({ ereignisse: [{ id: 'mise', name: 'Mise en Place' }, { id: 'x1', name: 'mise en place' }], zeilen: [aufgabe('x1', '15:30'), ...plan().zeilen] });
    expect(zur(zwei, 'x1').map(kurz)[0]).toMatchObject({ teile: [], zutaten: ['6 Schalotten', '4 EL Butter', '1600 ml Brühe'] });
    expect(zur(zwei)).toEqual(zur(plan()));
  });

  it('sagt, was im Kühlschrank steht', () => {
    expect(zur(plan())[0].teile[0].kuehl).toBe(false);
    expect(zur(plan({ hinweise: [{ art: 'kalt_stellen', gang: 'g1', gericht: 'a', abschnitt: 's2', minuten: 70 }] }))[0].teile[0].kuehl).toBe(true);
    const mariniert = suppenschritte.map((x) => (x.id === 's2' ? { ...x, geraet: 'kuehlschrank' } : x));
    expect(zur(plan({ rezepte: { a: { portionen: 4, gang: 'g1', abschnitte: alsPlan(mariniert) } } }))[0].teile[0].kuehl).toBe(true);
  });

  it('nennt nicht, was dann noch im Ofen ist', () => {
    const imOfen = suppenschritte.map((x) => (x.id === 's2' ? { ...x, geraet: 'ofen' } : x));
    const zeilen = plan().zeilen.map((x) => (x.abschnitt === 's2' ? { ...x, bis: uhr('18:20') } : x));
    expect(zur(plan({ rezepte: { a: { portionen: 4, gang: 'g1', abschnitte: alsPlan(imOfen) } }, zeilen }))[0].teile).toEqual([]);
  });

  it('dasselbe Gericht in zwei Gängen zählt für den, der noch kommt; verlinkte stehen hinter ihrem Gericht', () => {
    const fond = [teil('f1', 'Fond auskochen', 1)];
    const seiner = plan({
      gaenge: [{ id: 'g1', beginn: uhr('17:00'), gerichte: ['a'] }, { id: 'g2', beginn: uhr('19:00'), gerichte: ['b', 'a'] }],
      rezepte: {
        a: { portionen: 4, gang: 'g1', abschnitte: alsPlan([teil('s1', 'Brot schneiden', 1)]) },
        b: { portionen: 4, gang: 'g2', abschnitte: alsPlan([teil('b1', 'Braten', 1, [], { rezepte: ['fond'] })]) },
        fond: { portionen: 4, gang: 'g2', abschnitte: alsPlan(fond) },
      },
      zeilen: [zeile('fond', 'f1', '15:00', 60, null), zeile('a', 's1', '16:50'), aufgabe('mise', '18:00'), zeile('b', 'b1', '18:20', 30, 'g2'), zeile('a', 's1', '18:50', 10, 'g2')],
    });
    const recipes = [rezept('a', ['1 Brot'], ['Schneiden']), rezept('b', ['1 kg Reh'], ['Braten'])];
    expect(zur(seiner, 'mise', recipes).map(({ gericht }) => gericht)).toEqual(['a', 'b', 'fond']);
    expect(zur(seiner, 'mise', recipes).map(kurz)[0].zutaten).toEqual(['1 Brot']);
  });

  it('ohne die Angaben aus Version 11 oder ohne Platz im Plan keine Liste', () => {
    const alt = plan();
    delete alt.rezepte.a.abschnitte.s3.nach;
    expect(zur(alt)).toBeNull();
    expect(zur(plan(), 'gibt es nicht')).toBeNull();
  });
});

describe('Eigene Zeilen (miseZeilen am Rezept)', () => {
  const mit = (miseZeilen, daten = suppe) => ({ ...daten, miseZeilen });
  const beide = (daten, ...lage) => liste([{ id: 'a', rezept: daten, abschnitte: suppenschritte }], ...lage)[0];

  it('jede Zeile hat einen Schlüssel, der ohne Menge und ohne die Stelle im Ablauf auskommt', () => {
    const { teile, zutaten } = beide(suppe, 's1');
    expect([...teile, ...zutaten].map(({ schluessel }) => schluessel))
      .toEqual(['teil|schalotten hacken', 'zutat|butter', 'zutat|brühe', 'zutat|sahne', 'zutat|salz und pfeffer', 'zutat|beet kresse']);
  });

  it('Umbenanntes heißt so, wie es jemand genannt hat, in den Mengen des Abends', () => {
    const daten = mit({ 'teil|schalotten hacken': { text: 'Schalottenwürfel' }, 'zutat|butter': { text: 'weiche Butter' } });
    expect(kurz(beide(daten, 's1'))).toMatchObject({ teile: ['Schalottenwürfel'], zutaten: ['2 EL weiche Butter', '800 ml Brühe', '200 ml Sahne', 'Salz und Pfeffer', '1 Beet Kresse'] });
    expect(liste([{ id: 'a', rezept: daten, abschnitte: suppenschritte, faktor: 2 }], 's1').map(kurz)[0].zutaten[0]).toBe('4 EL weiche Butter');
  });

  it('Entferntes fehlt, zählt nicht mit und lässt sich zurückholen, auch wenn sonst nichts dasteht', () => {
    const eins = beide(mit({ 'zutat|sahne': { weg: true }, 'zutat|beet kresse': { weg: true } }), 's1 s2');
    expect(kurz(eins)).toMatchObject({ teile: ['Andünsten und kochen'], zutaten: ['Salz und Pfeffer'] });
    expect(eins.geloescht).toEqual(['zutat|sahne', 'zutat|beet kresse']);
    expect(anzahlBereit([eins])).toBe(2);
    expect(beide(mit({ 'teil|anrichten': { weg: true } }), 's1 s2 s3 s4')).toMatchObject({ teile: [], zutaten: [], offen: [], geloescht: ['teil|anrichten'] });
  });

  it('gilt auch für Zutaten, die kein Schritt nennt', () => {
    const daten = rezept('a', ['4 Tomaten', '1 Lorbeerblatt', '2 Zimtstangen'], ['Tomaten würfeln.', 'Die Tomaten kochen.']);
    const schritte = [teil('s1', 'Tomaten würfeln', 1), teil('s2', 'Kochen', 2, ['s1'])];
    expect(eine(mit({ 'zutat|lorbeerblatt': { weg: true }, 'zutat|zimtstangen': { text: 'Zimt' } }, daten), schritte, 's1').offen).toEqual(['2 Zimt']);
  });

  it('ein Rest hat seinen eigenen Namen, sonst den der Zutat; entfernt ist beides', () => {
    const daten = rezept('a', ['80 g Butter', '20 g Butter'], ['Butter unterrühren', 'In Butter braten']);
    const schritte = [teil('s1', 'Butter unterrühren', 1), teil('s2', 'In Butter braten', 2, ['s1'])];
    const zeilen = (miseZeilen, ...lage) => eine(mit(miseZeilen, daten), schritte, ...lage).zutaten;
    expect(zeilen({ 'zutat|butter': { text: 'weiche Butter' } }, 's1')).toEqual(['weiche Butter (Rest)']);
    expect(zeilen({ 'zutat|butter': { text: 'weiche Butter', rest: 'Butter zum Braten' } }, 's1')).toEqual(['Butter zum Braten']);
    expect(zeilen({ 'zutat|butter': { text: 'weiche Butter', rest: 'Butter zum Braten' } })).toEqual(['80 g weiche Butter', '20 g Butter']);
    expect(zeilen({ 'zutat|butter': { weg: true } }, 's1')).toEqual([]);
    expect(zeilen({ 'zutat|butter': { weg: true } })).toEqual(['20 g Butter']);
  });
});
