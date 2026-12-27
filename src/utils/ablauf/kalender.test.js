/** Aus dem Plan am Menü werden die Einträge des Kalenders: Spalten, Personen, was nebeneinander steht. */
import { baueEintraege, baueSkala, istBeweglich, legeNebeneinander, merkeVerteilung, tagDerUhrzeit, verschobene, verteile, zeitraum } from './kalender';

const kurz = (de) => ({ de, en: de, fr: de });
const HAND = { haende: true, betreuung: 'dauernd', geraet: 'keins' };
const OFEN = { haende: false, betreuung: 'keine', geraet: 'ofen' };
const GRILLEN = { haende: false, betreuung: 'dauernd', geraet: 'grill' };
const schritt = (gericht, abschnitt, von, bis, mehr = {}) => ({ art: 'abschnitt', gang: 'g1', gericht, abschnitt, von, bis, ...mehr });
const plan = (mehr = {}) => ({
  gaenge: [{ id: 'g1', name: 'Hauptspeise', beginn: 1200, tischBis: 1235 }],
  rezepte: {
    reh: { gang: 'g1', abschnitte: { a: { ...HAND, kurz: kurz('Würzen') }, b: { ...OFEN, kurz: kurz('Braten') }, c: { ...GRILLEN, kurz: kurz('Grillen') } } },
    fond: { gang: 'g1', abschnitte: { f: { ...HAND, kurz: kurz('Fond ansetzen') } } },
  },
  zeilen: [], hinweise: [], ...mehr,
});
/** Einträge mit Händen, kurz: [id, von, bis, mehr] */
const haende = (...liste) => liste.map(([id, von, bis, mehr = {}]) => ({ id, von, bis, ab: von, haende: true, beide: false, gericht: id.split('.')[0], ...mehr }));
const alsText = (map) => Object.fromEntries(map);

describe('baueEintraege', () => {
  it('fasst Vorheizen mit dem zusammen, was in den Ofen kommt; Griffe stehen nicht einzeln da', () => {
    const eintraege = baueEintraege(plan({
      zeilen: [
        schritt('reh', 'a', 1080, 1090),
        { art: 'vorheizen', gang: 'g1', gericht: 'reh', abschnitt: 'b', von: 1085, bis: 1100 },
        { art: 'griff', wann: 'start', gang: 'g1', gericht: 'reh', abschnitt: 'b', von: 1100, bis: 1101 },
        schritt('reh', 'b', 1100, 1140),
      ],
      fest: [{ gang: 'g1', gericht: 'reh', abschnitt: 'b', von: 1100 }],
    }));
    expect(eintraege.map(({ id, art, haende: h, ab, von, bis, fest }) => ({ id, art, h, ab, von, bis, fest }))).toEqual([
      { id: 'g1|reh|a', art: 'schritt', h: true, ab: 1080, von: 1080, bis: 1090, fest: false },
      { id: 'g1|reh|b', art: 'schritt', h: false, ab: 1085, von: 1100, bis: 1140, fest: true },
    ]);
  });

  it('wo jemand am heißen Gerät steht, heizt es in der Spalte daneben vor', () => {
    const eintraege = baueEintraege(plan({ zeilen: [{ art: 'vorheizen', gang: 'g1', gericht: 'reh', abschnitt: 'c', von: 1080, bis: 1100 }, schritt('reh', 'c', 1100, 1110)] }));
    expect(eintraege.map(({ id, art, haende: h, ab }) => [id, art, h, ab])).toEqual([['g1|reh|c|vorheizen', 'vorheizen', false, 1080], ['g1|reh|c', 'schritt', true, 1100]]);
    expect(eintraege.map(istBeweglich)).toEqual([false, true]);
  });

  it('zählt mehrmaliges Aufwärmen und kennt den Gang verlinkter Rezepte', () => {
    const warm = (von) => ({ art: 'aufwaermen', gang: null, gericht: 'fond', abschnitt: 'f', von, bis: von + 10 });
    const eintraege = baueEintraege(plan({ zeilen: [schritt('fond', 'f', 900, 920, { gang: null }), warm(1100), warm(1180)] }));
    expect(eintraege.map(({ id, gang }) => [id, gang])).toEqual([['null|fond|f', 'g1'], ['null|fond|f|warm1', 'g1'], ['null|fond|f|warm2', 'g1']]);
  });

  it('eigene Ereignisse: für eine Person, für beide und als Merker; nur mit eigener Uhrzeit gelten sie als fest', () => {
    const zeile = (ereignis, von, bis, personen) => ({ art: 'ereignis', ereignis, von, bis, personen });
    const eintraege = baueEintraege(plan({
      ereignisse: [{ id: '1', von: null }, { id: '2', von: 1060 }, { id: '3', von: 1080 }],
      zeilen: [zeile('1', 1000, 1020, 1), zeile('2', 1060, 1070, 2), zeile('3', 1080, 1095, 0), zeile('weg', 1100, 1110, 1)],
    }));
    expect(eintraege.map(({ id, haende: h, beide, fest }) => [id, h, beide, fest])).toEqual([['e|1', true, false, false], ['e|2', true, true, true], ['e|3', false, false, true]]);
    expect(eintraege.every(istBeweglich)).toBe(true);
  });
});

describe('verteile', () => {
  it('was sich überschneidet, machen zwei verschiedene', () => {
    const wer = verteile(haende(['a.1', 0, 10], ['b.1', 5, 20], ['c.1', 10, 15], ['d.1', 30, 40], ['e.1', 35, 45]));
    [['a.1', 'b.1'], ['b.1', 'c.1'], ['d.1', 'e.1']].forEach(([x, y]) => expect(wer.get(x)).not.toBe(wer.get(y)));
  });

  it('bleibt beim selben Gericht, sonst fängt an, wer länger frei ist', () => {
    expect(alsText(verteile(haende(['a.1', 0, 10], ['b.1', 5, 20], ['b.2', 30, 40], ['a.2', 50, 60])))).toEqual({ 'a.1': 0, 'b.1': 1, 'b.2': 1, 'a.2': 0 });
    expect(alsText(verteile(haende(['a.1', 0, 10], ['b.1', 20, 30], ['c.1', 40, 50])))).toEqual({ 'a.1': 0, 'b.1': 1, 'c.1': 0 });
  });

  it('folgt dem jüngsten Wunsch und tauscht alles mit, was daran hängt', () => {
    const eintraege = haende(['a.1', 0, 10], ['b.1', 5, 20], ['c.1', 15, 25]);
    expect(alsText(verteile(eintraege, { 'a.1': { person: 1, wunsch: 1 } }))).toEqual({ 'a.1': 1, 'b.1': 0, 'c.1': 1 });
    expect(alsText(verteile(eintraege, { 'a.1': { person: 1, wunsch: 1 }, 'b.1': { person: 1, wunsch: 2 } }))).toEqual({ 'a.1': 0, 'b.1': 1, 'c.1': 0 });
  });

  it('lässt sonst möglichst jeden bei dem, was er schon hatte', () => {
    const eintraege = haende(['a.1', 0, 10], ['b.1', 5, 40], ['c.1', 50, 60]);
    expect(alsText(verteile(eintraege, { 'a.1': { person: 0 }, 'b.1': { person: 0 }, 'c.1': { person: 1 } }))).toEqual({ 'a.1': 1, 'b.1': 0, 'c.1': 1 });
  });

  it('ein Ereignis für beide steht vorn, und danach sind beide gleich lange frei', () => {
    const wer = verteile(haende(['a.1', 0, 10], ['e|x', 10, 30, { beide: true, gericht: undefined }], ['b.1', 30, 40]));
    expect(wer.get('e|x')).toBe(0);
    expect(wer.get('b.1')).toBe(0);
  });

  it('merkt sich für den Plan, wer was macht, und welche Wünsche es gab', () => {
    const eintraege = [...haende(['a.1', 0, 10], ['b.1', 5, 20]), { id: 'ofen', haende: false, von: 0, bis: 30 }];
    expect(merkeVerteilung(eintraege, { 'b.1': { person: 0, wunsch: 3 }, weg: { person: 1, wunsch: 4 } })).toEqual({ 'a.1': { person: 1 }, 'b.1': { person: 0, wunsch: 3 } });
  });
});

describe('legeNebeneinander', () => {
  const lege = (...liste) => alsText(legeNebeneinander(liste.map(([id, ab, bis]) => ({ id, ab, bis }))));

  it('was nacheinander läuft, nimmt die ganze Breite', () => {
    expect(lege(['a', 0, 10], ['b', 10, 20])).toEqual({ a: { bahn: 0, bahnen: 1, breit: 1 }, b: { bahn: 0, bahnen: 1, breit: 1 } });
  });

  it('was zugleich läuft, steht nebeneinander; wo rechts frei ist, wird es breiter', () => {
    expect(lege(['lang', 0, 100], ['a', 10, 30], ['b', 20, 40], ['c', 50, 60])).toEqual({
      lang: { bahn: 0, bahnen: 3, breit: 1 }, a: { bahn: 1, bahnen: 3, breit: 1 }, b: { bahn: 2, bahnen: 3, breit: 1 }, c: { bahn: 1, bahnen: 3, breit: 2 },
    });
  });

  it('ohne Einträge gibt es nichts zu legen', () => {
    expect(lege()).toEqual({});
  });
});

describe('tagDerUhrzeit', () => {
  const tage = (von, bis, ...uhrzeiten) => uhrzeiten.map((uhrzeit) => tagDerUhrzeit({ von, bis }, uhrzeit));

  it('kurz nach Mitternacht gehört zum Abend, der frühe Morgen zum Tag des Essens', () => {
    expect(tage(360, 1380, 30, 239, 240, 420, 1110, 1439)).toEqual([1, 1, 0, 0, 0, 0]);
    expect(tage(360, 1560, 90)).toEqual([1]);
  });

  it('beginnt der Kalender früh, zählt sein Anfang', () => {
    expect(tage(180, 720, 120, 200)).toEqual([1, 0]);
  });

  it('steht der Vortag dabei, meint eine Uhrzeit trotzdem den Tag des Essens; dorthin kommt nur, wer ihn wählt', () => {
    expect(tage(-1080, 1380, 30, 239, 240, 1140, 1350)).toEqual([1, 1, 0, 0, 0]);
  });

  it('kommt die Uhrzeit nach dem Essen noch einmal vor, entscheidet, wer sie eingibt', () => {
    expect(tage(180, 1740, 30, 1350)).toEqual([null, null]);
    expect(tage(-1080, 1740, 30, 1350)).toEqual([null, null]);
  });
});

describe('zeitraum', () => {
  it('reicht in vollen Stunden mindestens von 6 bis 23 Uhr', () => {
    expect(zeitraum(plan({ zeilen: [schritt('reh', 'a', 1080, 1090)] }))).toEqual({ von: 360, bis: 1380 });
  });

  it('beginnt am Vortag, wenn dort schon etwas zu tun ist, und geht notfalls über Mitternacht', () => {
    expect(zeitraum(plan({ zeilen: [schritt('reh', 'a', -154, -130), schritt('reh', 'a', 1400, 1450)] }))).toEqual({ von: -1080, bis: 1560 });
  });

  it('zeigt auf Wunsch so viele Tage davor, auch wenn dort noch nichts liegt', () => {
    const ab = (tageDavor, von = 1080) => zeitraum(plan({ zeilen: [schritt('reh', 'a', von, von + 10)] }), tageDavor);
    expect([0, 1, 2, 3].map((tageDavor) => ab(tageDavor).von)).toEqual([360, -1080, -2520, -3960]);
    expect(ab(2)).toEqual({ von: -2520, bis: 1380 });
    // Liegt schon etwas weiter vorn, beginnt es dort
    expect(ab(1, -2000).von).toBe(-2520);
  });

  it('lässt vor einem sehr frühen Schritt noch eine Stunde Platz', () => {
    expect(zeitraum(plan({ zeilen: [schritt('reh', 'a', 330, 340)] })).von).toBe(240);
  });
});

describe('baueSkala', () => {
  const block = (von, bis, haende = true) => ({ von, bis, haende });
  const TAG = { von: -1080, bis: 1380 };

  it('klappt nur die Nacht vor dem Tag des Essens zusammen, von 22 bis 6 Uhr auf eine Stunde', () => {
    const { naechte, hoehe } = baueSkala(TAG, [block(-200, -180), block(700, 720)]);
    expect(naechte).toEqual([{ von: -120, bis: 360 }]);
    expect([-1080, -180, -120, 120, 360, 1380].map(hoehe)).toEqual([0, 900, 960, 990, 1020, 2040]);
    expect(baueSkala({ von: 360, bis: 1560 }, []).naechte).toEqual([]);
    expect(baueSkala({ von: 360, bis: 1560 }, []).hoehe(1500)).toBe(1140);
  });

  it('jede Höhe führt zurück zu ihrer Uhrzeit, auch über zwei Nächte', () => {
    const { naechte, hoehe, minute } = baueSkala({ von: -2520, bis: 1380 }, []);
    expect(naechte.map(({ von }) => von)).toEqual([-1560, -120]);
    for (let minuten = -2520; minuten <= 1380; minuten += 5) expect(minute(hoehe(minuten))).toBeCloseTo(minuten, 6);
    for (let hoch = 0, vorher = -Infinity; hoch <= hoehe(1380); hoch += 7, vorher = minute(hoch - 7)) expect(minute(hoch)).toBeGreaterThan(vorher);
  });

  it('bleibt offen, wo nachts jemand zu tun hat; was allein läuft, stört nicht', () => {
    expect(baueSkala(TAG, [block(-130, -110)]).naechte).toEqual([]);
    expect(baueSkala(TAG, [block(340, 370)]).naechte).toEqual([]);
    expect(baueSkala(TAG, [block(-140, -120), block(360, 380), block(-130, 400, false)]).naechte).toHaveLength(1);
  });

  it('eine Nacht, die nur zum Teil im Kalender steht, bleibt, wie sie ist', () => {
    expect(baueSkala({ von: -60, bis: 1380 }, []).naechte).toEqual([]);
  });
});

describe('verschobene', () => {
  it('nennt, was durch eine Änderung gerückt ist, aber nicht, was jemand selbst bewegt hat', () => {
    const vorher = plan({ zeilen: [schritt('reh', 'a', 1000, 1010), schritt('reh', 'b', 1020, 1050), schritt('fond', 'f', 1060, 1070)] });
    const nachher = plan({ zeilen: [schritt('reh', 'a', 990, 1000), schritt('reh', 'b', 1015, 1045), schritt('fond', 'f', 1060, 1070)] });
    expect([...verschobene(vorher, nachher, 'g1|reh|a')]).toEqual([['g1|reh|b', -5]]);
  });
});
