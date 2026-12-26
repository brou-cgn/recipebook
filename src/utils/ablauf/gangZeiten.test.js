import {
  SPAETESTENS,
  ergaenzeZeiten,
  gaengeMitUhrzeit,
  gangVorVorgaenger,
  minutenAusUhrzeit,
  mitZeitenAusPlan,
  setzeZeit,
  startZeiten,
  uhrzeitAusMinuten,
  zeitFuerSektion,
  zeitenAusAnkunft,
  zuSpeichern,
} from './gangZeiten';

const uhr = (text) => minutenAusUhrzeit(text);
const uhren = (zeiten) => zeiten.map(uhrzeitAusMinuten);

const menu = {
  sections: [
    { name: 'Vorspeise', recipeIds: ['a'] },
    { name: 'Hauptspeise', recipeIds: ['b', 'c'] },
    { name: 'Käse', recipeIds: [] },
    { name: 'Dessert', recipeIds: ['d'] },
    { name: 'drinks ', recipeIds: ['e'] },
  ],
};
const gaenge = gaengeMitUhrzeit(menu);

describe('Uhrzeit und Minuten', () => {
  it('rechnet hin und zurück, auch nach Mitternacht', () => {
    expect(uhr('19:30')).toBe(1170);
    expect(uhr('00:00')).toBe(0);
    expect(uhrzeitAusMinuten(1170)).toBe('19:30');
    expect(uhrzeitAusMinuten(1455)).toBe('00:15');
  });

  it('nimmt nur echte Uhrzeiten', () => {
    ['', '24:00', '19:60', '7:30', 'abends', null, undefined, 1170].forEach((wert) => expect(uhr(wert)).toBeNull());
    expect(uhrzeitAusMinuten(null)).toBe('');
    expect(uhrzeitAusMinuten(-5)).toBe('');
  });
});

describe('gaengeMitUhrzeit', () => {
  it('nimmt Abschnitte mit Rezepten, ohne Drinks', () => {
    expect(gaenge.map((gang) => gang.sektionName)).toEqual(['Vorspeise', 'Hauptspeise', 'Dessert']);
  });

  it('macht aus einem alten Menü ohne Abschnitte einen Gang', () => {
    expect(gaengeMitUhrzeit({ recipeIds: ['a'] })).toEqual([{ sektionName: 'Alle Rezepte' }]);
    expect(gaengeMitUhrzeit({ recipeIds: [] })).toEqual([]);
    expect(gaengeMitUhrzeit(null)).toEqual([]);
  });
});

describe('startZeiten', () => {
  it('schlägt aus dem Event vor: Ankunft plus 30 Minuten, dann 45 Minuten je Gang', () => {
    const { zeiten, ausEvent } = startZeiten(menu, gaenge, { startTime: '19:00' });
    expect(uhren(zeiten)).toEqual(['19:30', '20:15', '21:00']);
    expect(ausEvent).toBe(true);
  });

  it('bleibt ohne Event oder ohne Startzeit leer', () => {
    expect(startZeiten(menu, gaenge, null)).toEqual({ zeiten: [null, null, null], ausEvent: false });
    expect(startZeiten(menu, gaenge, {})).toEqual({ zeiten: [null, null, null], ausEvent: false });
  });

  it('gespeicherte Uhrzeiten gehen vor, auch nach Umsortieren; ein neuer Gang folgt auf den davor', () => {
    const gespeichert = { ...menu, gangZeiten: [{ sektionName: 'Dessert', beginn: uhr('21:30') }, { sektionName: 'Vorspeise', beginn: uhr('19:00') }] };
    const { zeiten, ausEvent } = startZeiten(gespeichert, gaenge, { startTime: '12:00' });
    expect(uhren(zeiten)).toEqual(['19:00', '19:45', '21:30']);
    expect(ausEvent).toBe(false);
  });

  it('übergeht kaputte Einträge', () => {
    const kaputt = { ...menu, gangZeiten: [{ sektionName: 'Dessert', beginn: '21:30' }, null, { sektionName: 'Vorspeise', beginn: -10 }] };
    expect(startZeiten(kaputt, gaenge, null).zeiten).toEqual([null, null, null]);
    expect(zeitFuerSektion({ gangZeiten: 'x' }, 'Dessert')).toBeNull();
  });
});

describe('setzeZeit', () => {
  const abend = zeitenAusAnkunft(3, '19:00');

  it('füllt aus einer einzigen Uhrzeit alle Gänge', () => {
    expect(uhren(setzeZeit([null, null, null], 0, uhr('19:30')))).toEqual(['19:30', '20:15', '21:00']);
    expect(uhren(setzeZeit([null, null, null], 1, uhr('20:00')))).toEqual(['19:15', '20:00', '20:45']);
  });

  it('lässt spätere Gänge um denselben Abstand mitrücken, frühere nicht', () => {
    const mitPause = [uhr('19:30'), uhr('20:15'), uhr('21:30')];
    expect(uhren(setzeZeit(mitPause, 0, uhr('20:00')))).toEqual(['20:00', '20:45', '22:00']);
    expect(uhren(setzeZeit(mitPause, 1, uhr('20:30')))).toEqual(['19:30', '20:30', '21:45']);
    expect(uhren(setzeZeit(mitPause, 2, uhr('21:00')))).toEqual(['19:30', '20:15', '21:00']);
  });

  it('Zwischenstände beim Tippen verderben nichts, wenn vom Stand vor der Eingabe gerechnet wird', () => {
    setzeZeit(abend, 0, uhr('02:30'));
    expect(uhren(setzeZeit(abend, 0, uhr('20:30')))).toEqual(['20:30', '21:15', '22:00']);
  });

  it('legt eine Uhrzeit kurz nach Mitternacht auf den nächsten Tag', () => {
    expect(setzeZeit([uhr('22:45'), uhr('23:30'), null], 2, uhr('00:15'))).toEqual([1365, 1410, 1455]);
    expect(setzeZeit([uhr('23:00'), uhr('23:45'), null], 0, uhr('23:30'))).toEqual([1410, 1455, 1500]);
  });

  it('macht aus einem Gang vor dem vorigen keinen nächsten Tag, sondern meldet ihn', () => {
    const zeiten = setzeZeit(abend, 1, uhr('19:00'));
    expect(uhren(zeiten)).toEqual(['19:30', '19:00', '19:45']);
    expect(gangVorVorgaenger(zeiten)).toBe(1);
    expect(gangVorVorgaenger(abend)).toBe(-1);
  });

  it('leert nur den einen Gang', () => {
    expect(setzeZeit(abend, 1, null)).toEqual([1170, null, 1260]);
  });

  it('bleibt im Rahmen von zwei Tagen', () => {
    expect(ergaenzeZeiten([null, 20])).toEqual([0, 20]);
    expect(ergaenzeZeiten([SPAETESTENS, null])).toEqual([SPAETESTENS, SPAETESTENS]);
  });
});

describe('zuSpeichern', () => {
  it('schreibt Name und Minuten je Gang', () => {
    expect(zuSpeichern(gaenge, [1170, 1215, 1260])).toEqual([
      { sektionName: 'Vorspeise', beginn: 1170 },
      { sektionName: 'Hauptspeise', beginn: 1215 },
      { sektionName: 'Dessert', beginn: 1260 },
    ]);
  });

  it('ist ohne Uhrzeiten null, dann entfällt das Feld', () => {
    expect(zuSpeichern(gaenge, [null, null, null])).toBeNull();
  });
});

it('mitZeitenAusPlan übernimmt spätere Gänge aus dem Ablauf und lässt den Rest, wie er ist', () => {
  const zeiten = [{ sektionName: 'Vorspeise', beginn: 1170 }, { sektionName: 'Dessert', beginn: 1290 }, { sektionName: 'Käse', beginn: 1260 }];
  expect(mitZeitenAusPlan(zeiten, [{ name: 'Vorspeise', beginn: 1170 }, { name: ' Dessert', beginn: 1300 }])).toEqual([zeiten[0], { sektionName: 'Dessert', beginn: 1300 }, zeiten[2]]);
});
